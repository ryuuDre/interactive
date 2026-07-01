import { expect, test } from '@playwright/test';
import { portfolioData } from '../src/data/portfolio';

/**
 * Keyboard parity E2E flows (Req 3.6, 4.6, 5.7, 8.6, 8.7, 11.3).
 *
 * These run against the real preview build in Chromium, so real focus,
 * real CSS visibility/opacity, and real Tab-order semantics apply — this
 * is a genuine browser check, not a jsdom simulation.
 */

test.describe('Skills keyboard parity (Req 3.6)', () => {
  test('a skill node shows its tooltip on focus, and category header toggles aria-pressed via Enter', async ({
    page,
  }) => {
    await page.goto('/');

    const firstSkill = portfolioData.skills[0];
    const skillButton = page.getByRole('button', { name: firstSkill.name, exact: true });
    await skillButton.scrollIntoViewIfNeeded();
    await skillButton.focus();
    await expect(skillButton).toBeFocused();

    // Req 3.2/3.6: focusing a skill node reveals its tooltip within 100ms.
    const tooltip = page.locator(`#skill-tooltip-${firstSkill.id}`);
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText(firstSkill.name);

    // Req 3.3/3.6: Enter on a category header toggles aria-pressed, and
    // toggling again (already-focused) returns it to "false".
    const categoryHeader = page.getByRole('button', { name: firstSkill.category, exact: true });
    await categoryHeader.focus();
    await expect(categoryHeader).toHaveAttribute('aria-pressed', 'false');

    await page.keyboard.press('Enter');
    await expect(categoryHeader).toHaveAttribute('aria-pressed', 'true');

    await page.keyboard.press('Enter');
    await expect(categoryHeader).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Projects keyboard parity (Req 4.6)', () => {
  test('a project link is reachable by keyboard, visibly focused, and opens in a new tab', async ({
    page,
    context,
  }) => {
    await page.goto('/');

    // "Nebula Analytics" has both a demo and repo link (see portfolio.ts).
    const demoLink = page.getByRole('link', { name: 'Live Demo' }).first();
    await demoLink.scrollIntoViewIfNeeded();
    await demoLink.focus();
    await expect(demoLink).toBeFocused();

    // Req 4.6 / 11.6: a visible focus indicator is present (an outline is
    // applied via :focus-visible in ProjectsSection.css). We assert the
    // computed outline is not "none"/0px, which is a robust, deterministic
    // signal without depending on exact color values.
    const outlineStyle = await demoLink.evaluate((el) => {
      const style = window.getComputedStyle(el);
      return { outlineStyle: style.outlineStyle, outlineWidth: style.outlineWidth };
    });
    expect(outlineStyle.outlineStyle).not.toBe('none');
    expect(parseFloat(outlineStyle.outlineWidth)).toBeGreaterThan(0);

    // Req 4.3/4.6: link opens in a new tab via target="_blank" and Enter
    // activates it natively. We verify both the attribute contract and (as
    // a best-effort, non-flaky check) that activating it opens a popup.
    await expect(demoLink).toHaveAttribute('target', '_blank');
    await expect(demoLink).toHaveAttribute('rel', /noopener/);

    const [popup] = await Promise.all([
      context.waitForEvent('page', { timeout: 5000 }).catch(() => null),
      page.keyboard.press('Enter'),
    ]);
    if (popup) {
      await popup.close();
    }
    // No hard assertion on `popup` beyond attempting the wait: demo URLs are
    // external (example.com) and may fail to resolve in a sandboxed CI
    // network, which would make a strict "popup must open" assertion flaky.
    // The `target="_blank"`/`rel` attribute checks above are the
    // deterministic guarantee that Enter-activation opens a new tab.
  });
});

test.describe('Timeline keyboard parity (Req 5.7)', () => {
  test('Enter expands a timeline entry, Space collapses it', async ({ page }) => {
    await page.goto('/');

    const header = page.getByRole('button', { name: /senior software engineer/i });
    await header.scrollIntoViewIfNeeded();
    await header.focus();
    await expect(header).toHaveAttribute('aria-expanded', 'false');

    await page.keyboard.press('Enter');
    await expect(header).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText(/lead engineer on a real-time collaboration platform/i)).toBeVisible();

    await page.keyboard.press('Space');
    await expect(header).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('Mobile navigation overlay keyboard parity (Req 8.6, 8.7)', () => {
  test.use({ viewport: { width: 375, height: 800 } });

  test('opens with focus trapped, Escape closes and returns focus to the hamburger', async ({
    page,
  }) => {
    await page.goto('/');

    const hamburger = page.getByRole('button', { name: 'Open navigation menu' });
    await expect(hamburger).toBeVisible();
    await hamburger.click();

    const dialog = page.getByRole('dialog', { name: 'Navigation menu' });
    await expect(dialog).toBeVisible();

    // Req 8.6: focus moves into the panel (to its close button) on open.
    const closeButton = page.getByRole('button', { name: 'Close navigation menu' });
    await expect(closeButton).toBeFocused();

    // Req 8.6: Tab repeatedly and assert focus never escapes the panel.
    const focusableCount = await dialog.locator('a, button').count();
    for (let i = 0; i < focusableCount + 2; i += 1) {
      await page.keyboard.press('Tab');
      const isInsideDialog = await page.evaluate(() => {
        const active = document.activeElement;
        const dialogEl = document.querySelector('[role="dialog"]');
        return !!dialogEl && !!active && dialogEl.contains(active);
      });
      expect(isInsideDialog).toBe(true);
    }

    // Req 8.7: Escape closes the panel and returns focus to the hamburger.
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(hamburger).toBeFocused();
  });

  test('clicking a nav link inside the panel closes it and returns focus to the hamburger', async ({
    page,
  }) => {
    await page.goto('/');

    const hamburger = page.getByRole('button', { name: 'Open navigation menu' });
    await hamburger.click();

    const dialog = page.getByRole('dialog', { name: 'Navigation menu' });
    await expect(dialog).toBeVisible();

    await dialog.getByRole('link', { name: /contact/i }).click();

    await expect(dialog).not.toBeVisible();
    await expect(hamburger).toBeFocused();
  });

  test('clicking the backdrop outside the panel closes it and returns focus to the hamburger', async ({
    page,
  }) => {
    await page.goto('/');

    const hamburger = page.getByRole('button', { name: 'Open navigation menu' });
    await hamburger.click();

    const dialog = page.getByRole('dialog', { name: 'Navigation menu' });
    await expect(dialog).toBeVisible();

    // Click near the top-left corner of the viewport, outside the centered
    // dialog panel content but within the fixed backdrop.
    await page.mouse.click(5, 5);

    await expect(dialog).not.toBeVisible();
    await expect(hamburger).toBeFocused();
  });
});

test.describe('Global tab order (Req 11.3)', () => {
  test('Tabbing from the top of the page visits each Section in top-to-bottom document order', async ({
    page,
  }) => {
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 0));

    // Documented simplification: a naive "every focused element's y
    // coordinate must be non-decreasing" check is too strict for this page.
    // The Skills Section legitimately lays out multiple category groups
    // side-by-side (a flex-wrap row of columns), so tab order visits each
    // column's header *then* its nodes before moving to the next column —
    // e.g. "Backend" header (top of row) is tabbed to *after* "Frontend"'s
    // skill nodes (bottom of row), which have a larger y. That is still
    // consistent with the page's reading order (each self-contained
    // category column is read top-to-bottom, then the reader moves to the
    // next column) — it just isn't a monotonic sequence of raw y
    // coordinates. A coarser, more robust and still meaningful check for
    // Req 11.3 is: which top-level Section (by DOM id, in canonical
    // hero/about/skills/projects/experience/contact order) each focused
    // element belongs to must never move backwards. This catches real tab-
    // order bugs (e.g. a control from a later Section becoming focusable
    // before an earlier Section's controls) without false-flagging a
    // legitimate multi-column layout within a single Section.
    const CANONICAL_SECTION_ORDER = [
      'hero',
      'about',
      'skills',
      'projects',
      'experience',
      'contact',
    ];

    // Count of real, reachable focusable elements on the page (mirrors the
    // browser's own tab-stop selection: focusable tags, not disabled, and
    // not explicitly removed from the tab order via `tabIndex="-1"` — e.g.
    // the contact honeypot field). Used as an exact loop bound so the walk
    // stops right at the last element instead of Tab-cycling past it: one
    // press beyond the last focusable element wraps focus back to the top
    // of the page (standard browser behavior), which would look like a
    // tab-order regression to this check but is really just end-of-page
    // wraparound.
    const focusableCount = await page.evaluate(() => {
      const selector =
        'a[href], button, input, textarea, select, [tabindex]';
      const candidates = Array.from(document.querySelectorAll<HTMLElement>(selector));
      return candidates.filter((el) => {
        if (el.hasAttribute('disabled')) {
          return false;
        }
        const tabIndexAttr = el.getAttribute('tabindex');
        if (tabIndexAttr !== null && Number(tabIndexAttr) < 0) {
          return false;
        }
        return true;
      }).length;
    });
    expect(focusableCount).toBeGreaterThan(0);

    const sectionIndexSequence: number[] = [];
    for (let i = 0; i < focusableCount; i += 1) {
      await page.keyboard.press('Tab');
      const sectionId = await page.evaluate(() => {
        const active = document.activeElement;
        if (!active || active === document.body) {
          return null;
        }
        const section = active.closest('section[id]');
        return section ? section.id : null;
      });
      if (sectionId !== null) {
        const index = CANONICAL_SECTION_ORDER.indexOf(sectionId);
        if (index !== -1) {
          sectionIndexSequence.push(index);
        }
      }
    }

    expect(sectionIndexSequence.length).toBeGreaterThan(0);

    let violations = 0;
    for (let i = 1; i < sectionIndexSequence.length; i += 1) {
      if (sectionIndexSequence[i] < sectionIndexSequence[i - 1]) {
        violations += 1;
      }
    }
    expect(violations).toBe(0);
    // Sanity check: the walk should have reached more than one Section,
    // otherwise the check above would trivially pass without exercising
    // anything meaningful.
    expect(new Set(sectionIndexSequence).size).toBeGreaterThan(1);
  });
});
