import { expect, test } from '@playwright/test';
import { portfolioData } from '../src/data/portfolio';

/**
 * FPS floor check (Req 2.2, task 16.3, design.md "Performance Tests (CI)").
 *
 * Requirement 2.2 asks for the Particle System's 1-second rolling-average
 * FPS to stay >= 30 on a device with a dedicated GPU, and >= 20 on a device
 * without one. `SceneManager.getRollingFps()` (src/scene/SceneManager.ts)
 * already computes exactly that rolling average.
 *
 * Simplification (documented per task instructions): reliably detecting
 * whether the *actual machine running this test* has a dedicated GPU from
 * inside a headless-Chromium Playwright test is not practical — the
 * portfolio's own `hasDedicatedGpu` heuristic (src/env) runs *inside* the
 * page and reflects the browser's WebGL renderer string, which in a
 * headless CI container is frequently a software rasterizer (SwiftShader)
 * regardless of the host's real hardware. Rather than assert a floor that
 * doesn't match the host, this test always asserts against the LOWER
 * (non-dGPU) floor of 20fps as a reasonable baseline CI check, and treats
 * the page's own `hasDedicatedGpu` read only as a way to *skip* — not
 * tighten — the assertion when the environment is a known-software-only
 * renderer (see `isLikelySoftwareRenderer` below).
 *
 * This test can be flaky on constrained/shared CI hardware where headless
 * Chromium falls back to a software GL rasterizer that can't sustain even
 * 20fps for a WebGL particle scene. If that turns out to be the case for a
 * given CI runner, prefer skipping this spec there (e.g. gate on a
 * `CI_SOFTWARE_RENDERING=1` env var) over leaving a perpetually-red,
 * non-actionable check in the pipeline.
 */

const NON_DGPU_FPS_FLOOR = 20;
const SETTLE_MS = 2000;

test('particle scene sustains the non-dGPU rolling-average FPS floor (Req 2.2)', async ({
  page,
}) => {
  test.skip(
    process.env.CI_SOFTWARE_RENDERING === '1',
    'Known software-rendering CI runner: headless Chromium cannot sustain a real FPS floor here.'
  );

  // Opt in to the test-only SceneManager registry (see src/App.tsx module
  // docs) *before* any of the page's own scripts run, so the App's effect
  // picks up the flag on first render.
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).__ENABLE_SCENE_MANAGER_DEBUG_HOOK__ = true;
  });

  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: portfolioData.profile.name }),
  ).toBeVisible();

  // Let the Hero/Skills WebGL scenes mount and animate for a couple of
  // seconds so the 1-second rolling FPS window has real samples in it.
  await page.waitForTimeout(SETTLE_MS);

  const isLikelySoftwareRenderer = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') ??
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) {
      return true; // No WebGL at all -> definitely not a real GPU path.
    }
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugInfo
      ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    return /swiftshader|llvmpipe|software/i.test(renderer);
  });

  const rollingFps = await page.evaluate(() => {
    const managers = window.__sceneManagers ?? [];
    if (managers.length === 0) {
      return null;
    }
    // Report the lowest rolling FPS across all registered managers — the
    // requirement is that the scene as a whole sustains the floor, not
    // just its fastest canvas.
    return Math.min(...managers.map((manager) => manager.getRollingFps()));
  });

  expect(rollingFps, 'Expected the test-only SceneManager registry to be populated').not.toBeNull();

  if (isLikelySoftwareRenderer) {
    // Documented simplification: don't fail the build over a software
    // rasterizer's performance, but still surface the measurement.
    console.warn(
      `[performance.spec] Software WebGL renderer detected; skipping the ${NON_DGPU_FPS_FLOOR}fps ` +
        `assertion. Measured rolling FPS: ${rollingFps}`
    );
    return;
  }

  expect(rollingFps).toBeGreaterThanOrEqual(NON_DGPU_FPS_FLOOR);
});
