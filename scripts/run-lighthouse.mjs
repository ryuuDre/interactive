#!/usr/bin/env node
/**
 * Lighthouse performance gate for CI (Req 10.1).
 *
 * Builds the production bundle, serves it via `vite preview`, then runs
 * Lighthouse against it twice — once with the desktop preset, once with
 * Lighthouse's default mobile emulation — and asserts the Performance
 * category score meets the thresholds from Requirement 10.1:
 *
 *   - desktop: >= 0.80
 *   - mobile:  >= 0.70
 *
 * Exits non-zero (and prints which threshold failed) if either check
 * fails, so this can be wired into a CI job as a plain `npm run lighthouse`
 * step. Intended to run on a CI runner with a real Chrome/Chromium binary
 * available (e.g. GitHub Actions' default Ubuntu runners ship Chrome, or
 * use `browser-actions/setup-chrome`).
 *
 * Usage: node scripts/run-lighthouse.mjs
 * Env:
 *   LHCI_SKIP_BUILD=1   Skip the `npm run build` step (assumes dist/ is fresh).
 *   PREVIEW_PORT        Override the preview port (default 4173, matches
 *                        playwright.config.ts / `vite preview` default).
 */

import { spawn } from 'node:child_process';
import process from 'node:process';
import lighthouse from 'lighthouse';
import { launch } from 'chrome-launcher';

const PREVIEW_PORT = process.env.PREVIEW_PORT ?? '4173';
const PREVIEW_URL = `http://localhost:${PREVIEW_PORT}`;
const DESKTOP_THRESHOLD = 0.8;
const MOBILE_THRESHOLD = 0.7;

/** Run a command to completion, streaming its output, rejecting on non-zero exit. */
function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit', shell: false });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(' ')} exited with code ${code}`));
      }
    });
  });
}

/** Start `vite preview` and resolve once it is responding, or reject on timeout. */
function startPreviewServer() {
  // Invoke the local `vite` binary directly rather than `npm run preview`:
  // npm's wrapper process doesn't reliably forward SIGTERM to the actual
  // `vite` child it spawns, which left orphaned preview servers running
  // after this script exited. Running `vite` directly, in its own process
  // group (`detached: true`), lets us kill the whole group deterministically.
  const child = spawn(
    'node',
    ['node_modules/vite/bin/vite.js', 'preview', '--port', PREVIEW_PORT, '--strictPort'],
    {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
      detached: true,
    }
  );

  let output = '';
  child.stdout.on('data', (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on('data', (chunk) => {
    output += chunk.toString();
  });

  return {
    child,
    ready: waitForServer(PREVIEW_URL, 60_000).catch((err) => {
      throw new Error(`Preview server did not become ready: ${err.message}\n---\n${output}`);
    }),
  };
}

/** Kill a `detached: true` child and its whole process group. */
function killProcessGroup(child) {
  if (child.pid === undefined) {
    return;
  }
  try {
    // Negative PID signals the whole process group on POSIX systems.
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    // Process (group) may have already exited; nothing left to clean up.
  }
}

async function waitForServer(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) {
        return;
      }
    } catch {
      // Not up yet; retry.
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`Timed out after ${timeoutMs}ms waiting for ${url}`);
}

/**
 * Run Lighthouse once against `url` with the given form-factor config, and
 * return the Performance category score (0-1).
 */
async function runLighthouseCheck(url, chromePort, formFactor) {
  const isDesktop = formFactor === 'desktop';

  const flags = {
    port: chromePort,
    onlyCategories: ['performance'],
    output: 'json',
    logLevel: 'error',
    formFactor: isDesktop ? 'desktop' : 'mobile',
    screenEmulation: isDesktop
      ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false }
      : { mobile: true, width: 412, height: 823, deviceScaleFactor: 2.625, disabled: false },
    // 'simulate' rather than 'devtools': the Particle System keeps a
    // continuous requestAnimationFrame loop running (Req 2.2), so the main
    // thread never reaches the idle period devtools-throttling's
    // Time-to-Interactive detection requires, which makes that mode report
    // a null performance score (NO_TTI_CPU_IDLE_PERIOD). 'simulate' is also
    // what Lighthouse CI itself defaults to, and doesn't require a real
    // network-throttled load, which makes it more reproducible.
    throttlingMethod: 'simulate',
    maxWaitForLoad: 90_000,
  };

  const runnerResult = await lighthouse(url, flags);
  if (!runnerResult) {
    throw new Error(`Lighthouse produced no result for ${formFactor} run`);
  }

  const score = runnerResult.lhr.categories.performance?.score;
  if (typeof score !== 'number') {
    throw new Error(`Lighthouse ${formFactor} run had no performance score`);
  }
  return score;
}

async function main() {
  if (process.env.LHCI_SKIP_BUILD !== '1') {
    console.log('[lighthouse] Building production bundle...');
    await run('npm', ['run', 'build']);
  } else {
    console.log('[lighthouse] Skipping build (LHCI_SKIP_BUILD=1)');
  }

  console.log(`[lighthouse] Starting preview server on ${PREVIEW_URL}...`);
  const { child: previewProcess, ready } = startPreviewServer();

  let chrome;
  const failures = [];

  try {
    await ready;

    console.log('[lighthouse] Launching Chrome...');
    chrome = await launch({
      chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
    });

    console.log('[lighthouse] Running desktop audit...');
    const desktopScore = await runLighthouseCheck(PREVIEW_URL, chrome.port, 'desktop');
    const desktopPct = Math.round(desktopScore * 100);
    console.log(`[lighthouse] Desktop performance score: ${desktopPct} (threshold: 80)`);
    if (desktopScore < DESKTOP_THRESHOLD) {
      failures.push(`Desktop score ${desktopPct} is below the required 80.`);
    }

    console.log('[lighthouse] Running mobile audit...');
    const mobileScore = await runLighthouseCheck(PREVIEW_URL, chrome.port, 'mobile');
    const mobilePct = Math.round(mobileScore * 100);
    console.log(`[lighthouse] Mobile performance score: ${mobilePct} (threshold: 70)`);
    if (mobileScore < MOBILE_THRESHOLD) {
      failures.push(`Mobile score ${mobilePct} is below the required 70.`);
    }
  } finally {
    if (chrome) {
      await chrome.kill();
    }
    killProcessGroup(previewProcess);
  }

  if (failures.length > 0) {
    console.error('\n[lighthouse] FAILED:');
    failures.forEach((f) => console.error(`  - ${f}`));
    process.exitCode = 1;
    return;
  }

  console.log('\n[lighthouse] PASSED: desktop >= 80 and mobile >= 70.');
}

main().catch((err) => {
  console.error('[lighthouse] Error running Lighthouse checks:', err);
  process.exitCode = 1;
});
