import type { Page, Locator } from '@playwright/test';

// Drives the admin form that edits a POS user at
// /admin/users.php?tab=1&action=edit&user_id=<id>. Toggling `store_now` on
// save fires two setcookie() calls in view.spoints.php (test<id> + use<id>)
// and surfaces a "POS registration Cookie placed: Yes" notice.
export class AdminPosPage {
  readonly storeNowYes: Locator;
  readonly storeNowNo:  Locator;
  readonly strictYes:   Locator;
  readonly strictNo:    Locator;
  readonly saveButton:  Locator;
  readonly notice:      Locator;

  constructor(private page: Page) {
    this.storeNowYes = page.locator('#user_prefs_store_now-yes');
    this.storeNowNo  = page.locator('#user_prefs_store_now-no');
    this.strictYes   = page.locator('#user_prefs_strict-yes');
    this.strictNo    = page.locator('#user_prefs_strict-no');
    this.saveButton  = page.locator('button[type="submit"], input[type="submit"]').first();
    this.notice      = page.locator('#messagebar .notify_notice');
  }

  async open(userId: number): Promise<void> {
    await this.page.goto(`/admin/users.php?tab=1&action=edit&user_id=${userId}`);
    await this.page.waitForLoadState('domcontentloaded');
  }

  async setStoreNow(on: boolean): Promise<void> {
    await (on ? this.storeNowYes : this.storeNowNo).click();
  }

  async setStrict(on: boolean): Promise<void> {
    await (on ? this.strictYes : this.strictNo).click();
  }

  async save(): Promise<void> {
    await this.saveButton.click();
    await this.page.waitForLoadState('networkidle');
  }

  async posRegistrationNoticeText(): Promise<string | null> {
    if (await this.notice.count() === 0) return null;
    return (await this.notice.textContent())?.trim() ?? null;
  }
}
