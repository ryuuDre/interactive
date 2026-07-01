/**
 * Unit tests for `ParticleSystem`.
 *
 * Validates: Requirement 2.4 (static arrangement under reduced motion).
 *
 * `ParticleSystem` renders raw Three.js elements (`<points>`) meant to be
 * mounted inside an R3F `<Canvas>`, and jsdom has no WebGL support, so full
 * rendering + pixel-displacement assertions aren't practical here (that math
 * is already covered directly by `clampDisplacement`'s own property tests).
 * Approach taken: mock `@react-three/fiber`'s `Canvas` (passthrough) and
 * `useFrame` (captured, not auto-invoked) and `@env/index`'s
 * `useEnvironment`, then assert the *listener-attachment* behavior that
 * distinguishes "static" (reduced motion) from "interactive" (normal)
 * arrangements — since Req 2.4 specifically requires that no pointer-driven
 * animation can occur at all under reduced motion, and this component's own
 * mechanism for that is simply never attaching the listeners.
 */

import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EnvironmentState } from '@/types';
import {
  INTERACTION_APPLY_WINDOW_MS,
  INTERACTION_RETURN_WINDOW_MS,
  MAX_DISPLACEMENT_PX,
  ParticleSystem,
} from './ParticleSystem';

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useFrame: () => {},
}));

// The mocked `Canvas` above has no real R3F reconciler behind it, so
// lowercase Three.js tags (`<points>`, `<bufferGeometry>`, ...) render as
// plain unrecognized HTML elements rather than actual Three.js objects. The
// component reads `pointsRef.current.geometry.getAttribute(...)` from an
// effect that runs whenever `prefersReducedMotion` is true, so stub a
// `.geometry` getter on the DOM element the ref ends up pointing to — just
// enough to let that effect run without crashing, without needing a full
// Three.js/WebGL rendering pipeline in jsdom.
if (!Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'geometry')) {
  Object.defineProperty(HTMLElement.prototype, 'geometry', {
    configurable: true,
    get() {
      return { getAttribute: () => undefined };
    },
  });
}

const baseEnvironment: EnvironmentState = {
  capability: { logicalCores: 4, hasDedicatedGpu: false, webglSupported: true },
  viewportWidth: 1024,
  prefersReducedMotion: false,
  prefersColorScheme: 'light',
};

let mockEnvironment: EnvironmentState = baseEnvironment;

vi.mock('@env/index', () => ({
  useEnvironment: () => mockEnvironment,
}));

describe('ParticleSystem static arrangement under reduced motion (Req 2.4)', () => {
  afterEach(() => {
    mockEnvironment = baseEnvironment;
    vi.restoreAllMocks();
  });

  it('does not attach pointermove/pointerdown listeners when prefersReducedMotion is true', () => {
    mockEnvironment = { ...baseEnvironment, prefersReducedMotion: true };
    const addEventListenerSpy = vi.spyOn(window, 'addEventListener');

    render(<ParticleSystem />);

    const registeredEvents = addEventListenerSpy.mock.calls.map(([eventName]) => eventName);
    expect(registeredEvents).not.toContain('pointermove');
    expect(registeredEvents).not.toContain('pointerdown');
  });

  it('attaches pointermove/pointerdown listeners when prefersReducedMotion is false', () => {
    mockEnvironment = { ...baseEnvironment, prefersReducedMotion: false };
    const addEventListenerSpy = vi.spyOn(window, 'addEventListener');

    render(<ParticleSystem />);

    const registeredEvents = addEventListenerSpy.mock.calls.map(([eventName]) => eventName);
    expect(registeredEvents).toContain('pointermove');
    expect(registeredEvents).toContain('pointerdown');
  });
});

describe('ParticleSystem interaction bounds documentation (Req 2.3 sanity check)', () => {
  it('exposes the literal bound constants required by the spec', () => {
    expect(MAX_DISPLACEMENT_PX).toBe(80);
    expect(INTERACTION_APPLY_WINDOW_MS).toBe(150);
    expect(INTERACTION_RETURN_WINDOW_MS).toBe(500);
  });
});
