/**
 * Pure logic for the Projects showcase.
 *
 * Framework-agnostic helper (no React / Three.js / DOM) that resolves a
 * project's (demoUrl, repoUrl) pair into a discriminated {@link ProjectLinkState}
 * describing which links should be exposed (Req 4.5).
 *
 * A URL counts as *present* if and only if it is non-empty after trimming
 * surrounding whitespace; `null`, the empty string, and whitespace-only strings
 * are all treated as absent. The trimmed value is carried into the returned
 * state so consumers render clean URLs.
 *
 * This function is the target of Property 8 (project link resolution is
 * exhaustive and correct) and supporting unit tests.
 */

import type { ProjectLinkState } from '@/types';

/**
 * Normalize a raw URL into a present value or `null`.
 *
 * Returns the trimmed URL when it contains non-whitespace characters, and
 * `null` otherwise (covering `null`, empty, and whitespace-only inputs).
 */
function normalizeUrl(url: string | null): string | null {
  if (url === null) {
    return null;
  }
  const trimmed = url.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Resolve the set of links to expose for a project from its (demoUrl, repoUrl)
 * pair (Req 4.5).
 *
 * - Both present  → `{ kind: 'both' }` with the trimmed demo and repo URLs.
 * - Only repo     → `{ kind: 'repo-only' }` with the trimmed repo URL.
 * - Only demo     → `{ kind: 'demo-only' }` with the trimmed demo URL.
 * - Neither       → `{ kind: 'none' }` (the no-links placeholder state).
 *
 * Presence is decided by {@link normalizeUrl}: a URL is present iff it is
 * non-empty after trimming, so `null`, empty, and whitespace-only strings all
 * count as absent. The inputs are never mutated.
 */
export function resolveProjectLinks(
  demoUrl: string | null,
  repoUrl: string | null,
): ProjectLinkState {
  const demo = normalizeUrl(demoUrl);
  const repo = normalizeUrl(repoUrl);

  if (demo !== null && repo !== null) {
    return { kind: 'both', demoUrl: demo, repoUrl: repo };
  }
  if (repo !== null) {
    return { kind: 'repo-only', repoUrl: repo };
  }
  if (demo !== null) {
    return { kind: 'demo-only', demoUrl: demo };
  }
  return { kind: 'none' };
}
