import type { DbClient } from '../helpers/db_client';
import type { Category, CategoryFactoryInput } from '../types/category';
import { nonce } from './nonce';

//  Default category configuration
const DEFAULT_PRICE = 100;
const DEFAULT_SIZE  = 100;

export class CategoryFactory {
  constructor(private db: DbClient) {}

  async build(eventId: number, input: CategoryFactoryInput): Promise<Category> {
    const numbering = input.numbering ?? 'none';
    if (numbering !== 'none') {
      throw new Error(
        `CategoryFactory v1 builds GA categories only (numbering: 'none'). ` +
        `Requested numbering: '${numbering}' — seated categories require a seeded place map.`,
      );
    }

    const name  = input.name  ?? `ash-twin-category-${nonce()}`;
    const price = input.price ?? DEFAULT_PRICE;
    const size  = input.size  ?? DEFAULT_SIZE;
    const free  = input.soldout === true ? 0 : size;
    const mode  = input.mode ?? 'ticket';

    const id = await this.db.insert(
      `INSERT INTO category (
        category_event_id, category_name, category_mode,
        category_price, category_numbering, category_size, category_free,
        category_web, category_pos, category_b2b
      ) VALUES (?, ?, ?, ?, 'none', ?, ?, ?, ?, ?)`,
      [
        eventId, name, mode,
        price, size, free,
        input.webPublished === false ? 0 : 1,
        input.posPublished === false ? 0 : 1,
        input.b2bPublished === true  ? 1 : 0,
      ],
    );

    if (free > 0) await this.insertFreeSeats(eventId, id, free);

    return {
      id,
      eventId,
      name,
      price,
      size,
      free,
      numbering: 'none',
      isSeated: false,
      mode,
      webStatus: input.webPublished === false ? 0 : 1,
      posStatus: input.posPublished === false ? 0 : 1,
      b2bStatus: input.b2bPublished === true  ? 1 : 0,
    };
  }

  /**
   * Top up a GA category with more `free` seats. Used by the resolver when a
   * matched row's real reservable headroom is below floor — `category_free`
   * counts `free`+`res` (in-cart) seats, but `model.seat::reservate()` only
   * grabs rows where `seat_status='free' AND seat_sid IS NULL`, so a counter
   * of 19 can map to 0 reservable rows under parallel load.
   */
  async expand(categoryId: number, additionalSize: number = DEFAULT_SIZE): Promise<void> {
    if (additionalSize <= 0) return;

    const row = await this.db.one<{ eventId: number; numbering: string | null }>(
      `SELECT category_event_id AS eventId, category_numbering AS numbering
       FROM category WHERE category_id = ?`,
      [categoryId],
    );
    if (!row) throw new Error(`Category ${categoryId} not found, cannot expand`);
    if (row.numbering && row.numbering !== 'none') {
      throw new Error(`CategoryFactory.expand is GA-only; category ${categoryId} is seated ('${row.numbering}')`);
    }

    await this.insertFreeSeats(row.eventId, categoryId, additionalSize);

    await this.db.execute(
      `UPDATE category SET category_size = category_size + ?, category_free = category_free + ?
       WHERE category_id = ?`,
      [additionalSize, additionalSize, categoryId],
    );
    await this.db.execute(
      `UPDATE event SET event_total = event_total + ?, event_free = event_free + ?
       WHERE event_id = ?`,
      [additionalSize, additionalSize, row.eventId],
    );
  }

  private async insertFreeSeats(eventId: number, categoryId: number, count: number): Promise<void> {
    const rows = Array.from({ length: count }, () => `(${eventId}, ${categoryId}, 'free')`).join(',');
    await this.db.execute(
      `INSERT INTO seat (seat_event_id, seat_category_id, seat_status) VALUES ${rows}`,
    );
  }
}
