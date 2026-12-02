import type { Locator } from '@playwright/test';
import { BasePage, WAIT } from '../base';

/**
 * Edit Profile page for the default theme. Path `?action=user_profile_edit`
 * renders the same `#user-register` form id as the register page; shop.tpl
 * dispatches on `action`. Backed by
 * `includes/templates/default/web/user_profile_edit.tpl`.
 *
 * The server redirects to `?action=user_profile` on a successful save
 * (see shop.tpl's `user_profile_edit` branch), so submitDetails() waits for
 * that URL change as its success signal.
 */
export class DefaultEditProfilePage extends BasePage {
  readonly path    = '/?action=user_profile_edit';
  readonly pwdPath = '/?action=user_change_pwd';

  readonly form:                 Locator = this.page.locator('#user-register');
  readonly firstNameInput:       Locator = this.page.locator('#user-register input[name="user_firstname"]');
  readonly submitDetailsBtn:     Locator = this.page.locator('#user-register button[name="submit_info"][value="save"]');
  readonly tokenInput:           Locator = this.page.locator('#user-register input[name^="___userupdate"]').first();
  readonly oldPasswordInput:     Locator = this.page.locator('#user-register input[name="old_password"]');
  readonly newPasswordInput:     Locator = this.page.locator('#user-register input[name="password1"]');
  readonly confirmPasswordInput: Locator = this.page.locator('#user-register input[name="password2"]');

  async open(): Promise<void> {
    await this.page.goto(this.path);
    await this.waitReady();
  }

  async openPasswordMode(): Promise<void> {
    await this.page.goto(this.pwdPath);
    await this.waitReady();
  }

  async fillFirstname(value: string): Promise<void> {
    await this.firstNameInput.fill(value);
  }

  async fillPasswordChange(oldPwd: string, newPwd: string): Promise<void> {
    await this.oldPasswordInput.fill(oldPwd);
    await this.newPasswordInput.fill(newPwd);
    await this.confirmPasswordInput.fill(newPwd);
  }

  async submitDetails(): Promise<void> {
    const nav = this.page.waitForURL(
      u => /action=user_profile(?!_edit|_change)/.test(u.href),
      { timeout: WAIT.MEDIUM },
    );
    await this.form.evaluate(f => (f as HTMLFormElement).submit());
    await nav;
  }

  async submitPasswordChange(): Promise<void> {
    const nav = this.page.waitForURL(
      u => /action=user_profile(?!_edit|_change)/.test(u.href),
      { timeout: WAIT.MEDIUM },
    );
    await this.form.evaluate(f => (f as HTMLFormElement).submit());
    await nav;
  }

  // Hidden input `name` whose prefix is the ShowFormToken contract (`___userupdate_<hash>`). 
  async tokenInputName(): Promise<string | null> {
    return this.tokenInput.getAttribute('name');
  }

  async tokenInputValue(): Promise<string | null> {
    return this.tokenInput.getAttribute('value');
  }
 
  async readFormData(): Promise<Record<string, string>> {
    return this.form.evaluate((form) => {
      const data: Record<string, string> = {};
      form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
        'input, select, textarea',
      ).forEach(el => {
        if (!el.name) return;
        if (el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')) {
          if (!el.checked) return;
        }
        data[el.name] = el.value;
      });
      return data;
    });
  }

  // The hidden input key whose prefix is the ShowFormToken contract
  async readTokenKey(): Promise<string | null> {
    if (await this.tokenInput.count() === 0) return null;
    return this.tokenInput.getAttribute('name');
  }
}
