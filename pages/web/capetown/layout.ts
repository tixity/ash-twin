import type { Locator } from '@playwright/test';
import { BasePage, WAIT } from '../base';

/**
 * Capetown theme global-layout widgets — the header user menu and cart badge
 * that render on every route. DOM shape mirrors the default theme's Smarty
 * header template.
 */
export class CapetownLayout extends BasePage {
  readonly userWidget: Locator = this.page.locator('#user.signedin').first();
  readonly cartBadge:  Locator = this.page.locator('#cart .cart-count').first();

  async isSignedIn(timeout: number = WAIT.MEDIUM): Promise<boolean> {
    return this.isVisibleSoon(this.userWidget, timeout);
  }

  async logout(): Promise<void> {
    await this.userWidget.locator('> a').first().hover();
    const link = this.userWidget.locator('a[href*="action=logout"]').first();
    await link.waitFor({ state: 'visible' });
    await link.click();
    await this.page.waitForLoadState('domcontentloaded');
  }

  async cartItemCount(): Promise<number> {
    if ((await this.cartBadge.count()) === 0) return 0;
    const text = (await this.cartBadge.textContent()) ?? '0';
    return parseInt(text.trim(), 10) || 0;
  }
}
