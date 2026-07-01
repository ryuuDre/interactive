import { expect, test } from '@playwright/test';

/**
 * Responsive layout E2E checks (Req 10.3) and nav-fixed-on-scroll (Req 8.1).
 */

const WIDTHS = [320, 375, 768, 1024, 1440, 1920, 2560];

test.describe('No horizontal scroll across 320px-2560px (Req 10.3)', () => {
  for (const width of WIDTHS) {
    test(`no horizontal scrollbar at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');

      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    });
  }
});

test.describe('Key interactive elements remain visible/usable at extreme widths (Req 10.3)', () => {
  test('narrow viewport (320px): hamburger and contact submit button are visible and clickable', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');

    const hamburger = page.getByRole('button', { name: 'Open navigation menu' });
    await expect(hamburger).toBeVisible();
    await expect(hamburger).toBeInViewport();

    const submitButton = page.getByRole('button', { name: 'Send Message' });
    await submitButton.scrollIntoViewIfNeeded();
    await expect(submitButton).toBeVisible();
    // "Clickable" here means not clipped/covered — Playwright's `click()`
    // itself performs an actionability check (visible, stable, receives
    // events, not obscured) before dispatching, so a successful click is a
    // strong signal the element isn't clipped or unreachable.
    await submitButton.click({ trial: true });
  });

  test('wide viewport (2560px): nav links and contact submit button are visible and clickable', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 2560, height: 1200 });
    await page.goto('/');

    // Above the 768px mobile breakpoint, the full link list renders instead
    // of the hamburger.
    const navList = page.getByRole('navigation', { name: 'Primary' });
    await expect(navList).toBeVisible();
    const contactLink = navList.getByRole('link', { name: /contact/i });
    await expect(contactLink).toBeVisible();
    await contactLink.click({ trial: true });

    const submitButton = page.getByRole('button', { name: 'Send Message' });
    await submitButton.scrollIntoViewIfNeeded();
    await expect(submitButton).toBeVisible();
    await submitButton.click({ trial: true });
  });
});

test.describe('Navigation bar remains fixed while scrolling (Req 8.1)', () => {
  test('nav stays visible in the viewport after scrolling down', async ({ page }) => {
    await page.goto('/');

    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav).toBeVisible();

    await page.evaluate(() => window.scrollTo(0, 2000));
    // Give the `position: fixed` layout a moment to settle/re-paint.
    await page.waitForTimeout(100);

    await expect(nav).toBeInViewport();
    const box = await nav.boundingBox();
    expect(box?.y).toBeLessThanOrEqual(5);
  });
});
