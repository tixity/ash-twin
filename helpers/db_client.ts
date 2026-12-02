import mysql, { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { TenantDb } from '../types/tenant';
import type {
  CreditOrderRow,
  OrderPaymentStatus,
  OrderRow,
  OrderStatus,
  OrderTicketsInfo,
} from '../types/order';
import type { AddonSeatRow } from '../types/seat';

/**
 * Thin wrapper around a mysql2 connection pool for one tenant's DB.
 * The mysql2-specific types (RowDataPacket) stay internal — callers pass
 * plain object interfaces as the generic T.
 */
export class DbClient {
  private pool: Pool;

  constructor(cfg: TenantDb) {
    this.pool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }

  async query<T extends object = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const [rows] = await this.pool.query<(T & RowDataPacket)[]>(sql, params);
    return rows as T[];
  }

  async one<T extends object = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const rows = await this.query<T>(sql, params);
    return rows[0] ?? null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {

    await this.pool.query(sql, params);
  }

  async insert(sql: string, params: unknown[] = []): Promise<number> {
    const [result] = await this.pool.query<ResultSetHeader>(sql, params);
    return result.insertId;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  // ── configuration overrides ─────────────────────────────────────────────

  async overrideConfig(field: string, value: string | number | boolean): Promise<string | null> {
    const row = await this.one<{ config_value: string }>(
      'SELECT config_value FROM configuration WHERE config_field = ?',
      [field],
    );
    await this.execute(
      'UPDATE configuration SET config_value = ? WHERE config_field = ?',
      [phpSerialize(value), field],
    );
    return row?.config_value ?? null;
  }

  /**
   * Writes a flat array of strings PHP-serialized into `configuration.config_value`.
   * Matches how `area`-type fields (e.g. `web_access_control_allow_origin`) hydrate
   * into `$_SHOP->*` as arrays once Config::applyConfig() unserialize()s the value.
   */
  async overrideConfigArray(field: string, values: string[]): Promise<string | null> {
    const row = await this.one<{ config_value: string }>(
      'SELECT config_value FROM configuration WHERE config_field = ?',
      [field],
    );
    await this.execute(
      'INSERT INTO configuration (config_field, config_value) VALUES (?, ?) ' +
      'ON DUPLICATE KEY UPDATE config_value = VALUES(config_value)',
      [field, phpSerializeStringArray(values)],
    );
    return row?.config_value ?? null;
  }

  /**
   * Write a raw PHP-serialized value back to `configuration` — the companion
   * to `overrideConfig` when restoring across fixture scopes.
   */
  async restoreConfig(field: string, previous: string | null): Promise<void> {
    if (previous === null) return;
    await this.execute(
      'UPDATE configuration SET config_value = ? WHERE config_field = ?',
      [previous, field],
    );
  }

  // ── row-field toggles for visibility gating tests ───────────────────────

  async setEventField(eventId: number, field: string, value: unknown): Promise<unknown> {
    const row = await this.one<Record<string, unknown>>(
      `SELECT \`${field}\` AS v FROM event WHERE event_id = ?`,
      [eventId],
    );
    const previous = row?.v ?? null;
    await this.execute(
      `UPDATE event SET \`${field}\` = ? WHERE event_id = ?`,
      [value, eventId],
    );
    return previous;
  }

  async setCategoryField(categoryId: number, field: string, value: unknown): Promise<unknown> {
    const row = await this.one<Record<string, unknown>>(
      `SELECT \`${field}\` AS v FROM category WHERE category_id = ?`,
      [categoryId],
    );
    const previous = row?.v ?? null;
    await this.execute(
      `UPDATE category SET \`${field}\` = ? WHERE category_id = ?`,
      [value, categoryId],
    );
    return previous;
  }

  // ── user + auth: for the signup vitality test ───────────────────────────


  //Build the activation URL for a just-registered user.
  async activationUrlFor(email: string): Promise<string> {
    // Read-after-write can race on staging (commit lag + potential replica
    // fan-out), so retry up to ~1.5s before giving up. Happy path is one query.
    const row = await withRetry(() =>
      this.one<{ user_id: number; active: string | null }>(
        `SELECT u.user_id, a.active
         FROM user u
         JOIN auth a ON a.user_id = u.user_id
         WHERE u.user_email = ?
         LIMIT 1`,
        [email],
      ),
      r => !!r && !!r.active,
    );
    if (!row) throw new Error(`No user found with email ${email} after retries`);
    if (!row.active) throw new Error(`User ${email} has no pending activation (auth.active is NULL)`);
    const token = Buffer.from(`${row.user_id}|activate|${row.active}`).toString('base64');
    return `/activation.php?uar=${encodeURIComponent(token)}`;
  }

  // True once activation cleared auth.active (NULL) and user.user_active flipped to 1.
  async isUserActive(email: string): Promise<boolean> {
    // Same race window as activationUrlFor — retry until the activation write
    // (user.user_active = 1 AND auth.active = NULL) is visible.
    const row = await withRetry(() =>
      this.one<{ user_active: number; active: string | null }>(
        `SELECT u.user_active, a.active
         FROM user u
         JOIN auth a ON a.user_id = u.user_id
         WHERE u.user_email = ?
         LIMIT 1`,
        [email],
      ),
      r => !!r && r.user_active === 1 && r.active === null,
    );
    return !!row && row.user_active === 1 && row.active === null;
  }

  // ── orders: DB-side verification for purchase specs ────────────────────

  async orderById(orderRef: string | number): Promise<OrderRow | null> {
    const id = Number(orderRef);
    if (!Number.isFinite(id) || id <= 0) return null;
    const row = await this.one<{
      order_id: number;
      order_status: OrderStatus;
      order_payment_status: OrderPaymentStatus;
    }>(
      'SELECT order_id, order_status, order_payment_status FROM `order` WHERE order_id = ? LIMIT 1',
      [id],
    );
    return row
      ? { orderId: row.order_id, status: row.order_status, paymentStatus: row.order_payment_status }
      : null;
  }

  async orderTicketsInfo(orderId: number): Promise<OrderTicketsInfo | null> {
    const row = await this.one<{
      order_tickets_nr:     number;
      order_old_tickets_nr: number;
    }>(
      'SELECT order_tickets_nr, order_old_tickets_nr FROM `order` WHERE order_id = ? LIMIT 1',
      [orderId],
    );
    return row
      ? { ticketsNr: row.order_tickets_nr, oldTicketsNr: row.order_old_tickets_nr }
      : null;
  }

  async creditOrdersFor(originalOrderId: number): Promise<CreditOrderRow[]> {
    const rows = await this.query<{
      order_id:             number;
      order_original_id:    number;
      order_status:         OrderStatus;
      order_payment_status: OrderPaymentStatus;
      order_total_price:    number;
      order_response:       string | null;
    }>(
      `SELECT order_id, order_original_id, order_status, order_payment_status,
              order_total_price, order_response
       FROM \`order\`
       WHERE order_original_id = ? AND order_status = 'credit'
       ORDER BY order_id ASC`,
      [originalOrderId],
    );
    return rows.map(r => ({
      orderId:       r.order_id,
      originalId:    r.order_original_id,
      status:        r.order_status,
      paymentStatus: r.order_payment_status,
      totalPrice:    Number(r.order_total_price),
      response:      r.order_response,
    }));
  }

  // ── addon seat probes ──────────────────────────────────────────────────

  async addonSeatsInCart(addonId: number, sourceEventId: number): Promise<AddonSeatRow[]> {
    return this.loadAddonSeats(addonId, sourceEventId, 'res');
  }

  async paidAddonSeats(addonId: number, sourceEventId: number): Promise<AddonSeatRow[]> {
    return this.loadAddonSeats(addonId, sourceEventId, 'com');
  }

  private async loadAddonSeats(addonId: number, sourceEventId: number, status: string): Promise<AddonSeatRow[]> {
    type Row = { seat_id: number; seat_price: string | null; seat_discount_id: number | null; seat_promo_id: number | null; seat_status: string };
    const rows = await this.query<Row>(
      `SELECT seat_id, seat_price, seat_discount_id, seat_promo_id, seat_status
         FROM seat
         WHERE seat_event_id = ? AND seat_source_id = ? AND seat_status = ?
         ORDER BY seat_id DESC`,
      [addonId, sourceEventId, status],
    );
    return rows.map(r => ({
      seatId:     r.seat_id,
      price:      r.seat_price != null ? Number(r.seat_price) : null,
      discountId: r.seat_discount_id,
      promoId:    r.seat_promo_id,
      status:     r.seat_status,
    }));
  }

  /** Remove the test-created user + its auth row. Safe to call even if the user was never created. */
  async deleteUserByEmail(email: string): Promise<void> {
    await this.execute(
      'DELETE FROM auth WHERE user_id IN (SELECT user_id FROM (SELECT user_id FROM user WHERE user_email = ?) AS t)',
      [email],
    );
    await this.execute('DELETE FROM user WHERE user_email = ?', [email]);
  }

  async cartSeatDiscountId(eventId: number, categoryId: number): Promise<number | null> {
    const row = await this.one<{ seat_discount_id: number | null }>(
      `SELECT seat_discount_id FROM seat
       WHERE seat_event_id = ? AND seat_category_id = ? AND seat_status = 'res'
       ORDER BY seat_id DESC
       LIMIT 1`,
      [eventId, categoryId],
    );
    return row?.seat_discount_id ?? null;
  }

  async userId(email: string): Promise<number | null> {
    const row = await this.one<{ user_id: number }>(
      'SELECT user_id FROM user WHERE user_email = ? LIMIT 1',
      [email],
    );
    return row?.user_id ?? null;
  }

  async userFirstname(email: string): Promise<string | null> {
    const row = await this.one<{ user_firstname: string | null }>(
      'SELECT user_firstname FROM user WHERE user_email = ? LIMIT 1',
      [email],
    );
    return row?.user_firstname ?? null;
  }

  async setUserFirstname(email: string, value: string): Promise<void> {
    await this.execute('UPDATE user SET user_firstname = ? WHERE user_email = ?', [value, email]);
  }

  async userPasswordHash(email: string): Promise<string | null> {
    const row = await this.one<{ password: string | null }>(
      `SELECT a.password
       FROM auth a
       JOIN user u ON u.user_id = a.user_id
       WHERE u.user_email = ?
       LIMIT 1`,
      [email],
    );
    return row?.password ?? null;
  }

  async setUserPasswordHash(email: string, hash: string): Promise<void> {
    await this.execute(
      `UPDATE auth a
       JOIN user u ON u.user_id = a.user_id
       SET a.password = ?
       WHERE u.user_email = ?`,
      [hash, email],
    );
  }

  async userMaillist(email: string): Promise<number | null> {
    const row = await this.one<{ user_maillist: number }>(
      'SELECT user_maillist FROM user WHERE user_email = ? LIMIT 1',
      [email],
    );
    return row?.user_maillist ?? null;
  }

  async setUserMaillist(email: string, value: number): Promise<void> {
    await this.execute('UPDATE user SET user_maillist = ? WHERE user_email = ?', [value, email]);
  }
}

/** PHP `serialize()` for the scalar types we override — matches how `configuration.config_value` is stored. */
function phpSerialize(value: string | number | boolean): string {
  const s = String(value);
  return `s:${s.length}:"${s}";`;
}

/**
 * PHP `serialize()` for a flat `string[]` (numerically-indexed). SquareMaze stores
 * `area`-type config this way after Config.save() runs it through PHP's native
 * serialize(). Byte length (not char length) is what PHP writes, so UTF-8 strings
 * need the byte count — we encode via TextEncoder.
 */
function phpSerializeStringArray(values: string[]): string {
  const encoder = new TextEncoder();
  const parts = values.map((v, i) => `i:${i};s:${encoder.encode(v).length}:"${v}";`);
  return `a:${values.length}:{${parts.join('')}}`;
}

async function withRetry<T>(
  read: () => Promise<T | null>,
  ready: (row: T | null) => boolean,
  attempts = 5,
  gapMs = 300,
): Promise<T | null> {
  let row = await read();
  for (let i = 1; i < attempts && !ready(row); i++) {
    await new Promise(r => setTimeout(r, gapMs));
    row = await read();
  }
  return row;
}
