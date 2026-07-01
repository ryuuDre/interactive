/**
 * Device capability and WebGL detection (Requirements 2.1, 2.2, 9.1).
 *
 * Detects three signals used elsewhere in the app to scale the particle
 * count, target an appropriate FPS floor, and decide between the WebGL and
 * CSS fallback layouts:
 *
 *   - `logicalCores`: `navigator.hardwareConcurrency`, falling back to 4
 *     when unavailable or non-finite.
 *   - `hasDedicatedGpu`: a heuristic built on the `WEBGL_debug_renderer_info`
 *     extension's `UNMASKED_RENDERER_WEBGL` string, denylisting known
 *     software renderers (SwiftShader, llvmpipe, "software", Mesa
 *     offscreen renderers, etc).
 *   - `webglSupported`: whether a `webgl2` or `webgl` context can be
 *     created at all.
 *
 * All browser API access is guarded so this module never throws in
 * non-browser environments (SSR, jsdom under test) - it simply falls back
 * to conservative defaults. Per the design ("read once at startup and
 * cached"), `getDeviceCapability` memoizes the result for the session;
 * `detectDeviceCapability` always recomputes and is exposed for testing
 * and for callers that explicitly want a fresh read.
 */

import type { DeviceCapability } from '@/types';

const DEFAULT_LOGICAL_CORES = 4;

/** Case-insensitive substrings identifying known software renderers. */
const SOFTWARE_RENDERER_DENYLIST = [
  'swiftshader',
  'llvmpipe',
  'software',
  'mesa offscreen',
];

/**
 * Reads `navigator.hardwareConcurrency`, falling back to
 * {@link DEFAULT_LOGICAL_CORES} when the API is unavailable or reports a
 * non-finite value.
 */
export function detectLogicalCores(): number {
  try {
    const cores = globalThis.navigator?.hardwareConcurrency;
    if (typeof cores === 'number' && Number.isFinite(cores) && cores > 0) {
      return cores;
    }
  } catch {
    // Fall through to the default below.
  }
  return DEFAULT_LOGICAL_CORES;
}

/**
 * Creates a throwaway `<canvas>` and attempts to acquire a WebGL rendering
 * context (`webgl2` preferred, then `webgl`). Returns `null` if canvases or
 * WebGL are unavailable, if context creation fails, or if it throws.
 */
function tryGetWebGLContext(): WebGLRenderingContext | WebGL2RenderingContext | null {
  try {
    if (typeof document === 'undefined') {
      return null;
    }
    const canvas = document.createElement('canvas');
    const context =
      canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    return (context as WebGLRenderingContext | WebGL2RenderingContext | null) ?? null;
  } catch {
    return null;
  }
}

/**
 * Probes whether a WebGL context (`webgl2` or `webgl`) can be created.
 */
export function detectWebglSupported(): boolean {
  return tryGetWebGLContext() !== null;
}

/**
 * Heuristically determines whether the device has a dedicated GPU, using
 * the `WEBGL_debug_renderer_info` extension's `UNMASKED_RENDERER_WEBGL`
 * string and a software-renderer denylist. Treats an unavailable extension,
 * an unreadable renderer string, or any failure as "unknown" (`false`)
 * rather than throwing.
 */
export function detectHasDedicatedGpu(): boolean {
  const gl = tryGetWebGLContext();
  if (!gl) {
    return false;
  }

  try {
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (!debugInfo) {
      return false;
    }

    const renderer = gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
    if (typeof renderer !== 'string' || renderer.length === 0) {
      return false;
    }

    const normalized = renderer.toLowerCase();
    const isSoftwareRenderer = SOFTWARE_RENDERER_DENYLIST.some((needle) =>
      normalized.includes(needle),
    );
    return !isSoftwareRenderer;
  } catch {
    return false;
  }
}

/**
 * Computes all three device capability signals from scratch. Prefer
 * {@link getDeviceCapability} in application code so the (relatively
 * expensive) WebGL probe only runs once per session.
 */
export function detectDeviceCapability(): DeviceCapability {
  return {
    logicalCores: detectLogicalCores(),
    hasDedicatedGpu: detectHasDedicatedGpu(),
    webglSupported: detectWebglSupported(),
  };
}

let cachedCapability: DeviceCapability | null = null;

/**
 * Lazily computes the device capability on first call and caches it for
 * the remainder of the session (per design: "read once at startup and
 * cached").
 */
export function getDeviceCapability(): DeviceCapability {
  if (cachedCapability === null) {
    cachedCapability = detectDeviceCapability();
  }
  return cachedCapability;
}

/**
 * Test-only escape hatch to clear the memoized capability so tests can
 * re-run detection under different mocked conditions.
 */
export function resetDeviceCapabilityCache(): void {
  cachedCapability = null;
}
