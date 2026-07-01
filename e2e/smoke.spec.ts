import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { portfolioData } from '../src/data/portfolio';

// Scaffold smoke E2E: confirms Playwright + axe-core are wired against the
// real, assembled app (task 16.1). The full keyboard/responsive/accessibility
// suites live in keyboard.spec.ts, responsive.spec.ts, and accessibility.spec.ts
// (task 16.2). This file just verifies the app boots and is broadly clean.
test('home page loads and has no critical axe violations', async ({ page }) => {
  await page.goto('/');
  // Real app's Hero Section renders the developer's name as an <h1>
  // (see HeroSection.tsx), not a generic "developer portfolio" heading.
  await expect(
    page.getByRole('heading', { level: 1, name: portfolioData.profile.name }),
  ).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
