import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Accessibility audits (Req 11.1, 11.2, 11.4, 11.5, 11.6) using axe-core via
 * `@axe-core/playwright`'s `AxeBuilder`, run against the real browser-rendered
 * app (so real computed contrast/focus styles are evaluated, unlike the
 * jsdom-based unit tests).
 */

/** Toggles the theme via the real ThemeToggle control (Req 12.2). */
async function switchToDarkMode(page: Page): Promise<void> {
  const toggle = page.getByRole('button', { name: 'Switch to dark mode' });
  await toggle.click();
}

test.describe('Full-page axe audits (Req 11.1, 11.2, 11.4, 11.5, 11.6)', () => {
  test('light theme (default): no accessibility violations', async ({ page }) => {
    await page.goto('/');
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('dark theme: no accessibility violations', async ({ page }) => {
    await page.goto('/');
    await switchToDarkMode(page);
    // Req 12.3: theme changes apply within 16ms; give the page a brief
    // moment to settle before auditing.
    await page.waitForTimeout(50);

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});

test.describe('Mobile nav overlay axe audit (Req 11.1, 11.2, 11.4, 11.5, 11.6)', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('open dialog has no accessibility violations', async ({ page }) => {
    await page.goto('/');

    const hamburger = page.getByRole('button', { name: 'Open navigation menu' });
    await hamburger.click();

    const dialog = page.getByRole('dialog', { name: 'Navigation menu' });
    await expect(dialog).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });

  test('open dialog in dark theme has no accessibility violations', async ({ page }) => {
    await page.goto('/');
    await switchToDarkMode(page);

    const hamburger = page.getByRole('button', { name: 'Open navigation menu' });
    await hamburger.click();

    const dialog = page.getByRole('dialog', { name: 'Navigation menu' });
    await expect(dialog).toBeVisible();

    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
});
