/**
 * Unit tests for `HeroSection` — overlay content and CTA scroll behavior.
 *
 * Validates: Requirements 1.3, 1.4, 13.2.
 *
 * jsdom has no WebGL support, so `@react-three/fiber`'s `Canvas` is mocked
 * with a passthrough `<div>` and `useFrame` with a no-op, matching the
 * pattern this task introduces for R3F-backed components under jsdom.
 */

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EnvironmentState } from '@/types';
import { HeroSection, PROJECTS_SECTION_ID } from './HeroSection';

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useFrame: () => {},
}));

const baseEnvironment: EnvironmentState = {
  capability: { logicalCores: 4, hasDedicatedGpu: false, webglSupported: true },
  viewportWidth: 1024,
  prefersReducedMotion: false,
  prefersColorScheme: 'light',
};

let mockEnvironment: EnvironmentState = baseEnvironment;

vi.mock('@env/index', () => ({
  useEnvironment: () => mockEnvironment,
  useRenderMode: () => ({ renderMode: 'webgl', reportContextLoss: vi.fn() }),
}));

// jsdom does not implement `scrollIntoView`; define a no-op stand-in so it
// can be spied on below.
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// The mocked `Canvas` above has no real R3F reconciler, so lowercase
// Three.js tags (`<mesh>`, ...) render as plain unrecognized HTML elements
// rather than actual Three.js objects. `HeroMesh` mutates
// `meshRef.current.rotation.y`, so stub a `.rotation` object on the DOM
// element the ref ends up pointing to — just enough for that effect to run
// without a full Three.js/WebGL pipeline in jsdom.
if (!Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'rotation')) {
  Object.defineProperty(HTMLElement.prototype, 'rotation', {
    configurable: true,
    get() {
      if (!this.__rotation) {
        this.__rotation = { x: 0, y: 0, z: 0 };
      }
      return this.__rotation;
    },
  });
}

describe('HeroSection overlay content (Req 1.3)', () => {
  afterEach(() => {
    mockEnvironment = baseEnvironment;
  });

  it('renders the developer name, a title containing "Full-Stack Software Engineer", and a CTA', () => {
    render(<HeroSection />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Avery Stone');
    expect(screen.getByText(/Full-Stack Software Engineer/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /view my work/i })).toBeInTheDocument();
  });
});

describe('HeroSection CTA scroll behavior (Req 1.4, 13.2)', () => {
  afterEach(() => {
    mockEnvironment = baseEnvironment;
    vi.restoreAllMocks();
  });

  it('smooth-scrolls to the Projects Section when motion is not reduced', () => {
    mockEnvironment = { ...baseEnvironment, prefersReducedMotion: false };

    const target = document.createElement('div');
    target.id = PROJECTS_SECTION_ID;
    document.body.appendChild(target);
    const scrollIntoViewSpy = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(() => {});

    render(<HeroSection />);
    screen.getByRole('button', { name: /view my work/i }).click();

    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'smooth' });

    target.remove();
  });

  it('instant-jumps to the Projects Section when motion is reduced', () => {
    mockEnvironment = { ...baseEnvironment, prefersReducedMotion: true };

    const target = document.createElement('div');
    target.id = PROJECTS_SECTION_ID;
    document.body.appendChild(target);
    const scrollIntoViewSpy = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(() => {});

    render(<HeroSection />);
    screen.getByRole('button', { name: /view my work/i }).click();

    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'auto' });

    target.remove();
  });
});
