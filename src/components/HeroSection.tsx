/**
 * Hero Section — full-viewport R3F canvas with a pointer-driven 3D scene and
 * an HTML overlay (name, title, CTA). See design "Hero Section" and
 * Requirements 1.1, 1.2, 1.3, 1.4, 13.1, 13.2.
 *
 * - Req 1.1: renders a full-viewport Three.js Canvas with an animated scene.
 * - Req 1.2 / 13.1: the scene's Y rotation is driven by `computeHeroYRotation`
 *   from the pointer's horizontal offset from the viewport center, clamped to
 *   ±15°. Under `prefers-reduced-motion`, the pointer listener is never
 *   attached and rotation is pinned to a neutral resting value (0), so no
 *   pointer-driven motion occurs at all.
 * - Req 1.3: the developer's name and title (from `portfolioData.profile`,
 *   whose title includes "Full-Stack Software Engineer") plus a CTA are
 *   rendered as an HTML overlay absolutely positioned on top of the canvas.
 * - Req 1.4 / 13.2: the CTA smooth-scrolls to `#projects` via native
 *   `scrollIntoView({ behavior })`, where `behavior` is `'auto'` (instant)
 *   under reduced motion and `'smooth'` otherwise. Native smooth-scroll
 *   timing is browser-controlled; task 9.4 covers timing verification.
 *
 * Note (Req 11.4): R3F's `<Canvas>` spreads unrecognized props (including
 * `aria-label`) onto its outer wrapper `<div>`, not the underlying
 * `<canvas>` element itself. The `aria-label` prop below labels that
 * wrapper as a best-effort convenience, but the requirement is satisfied
 * by `handleCanvasCreated` setting the attribute directly on
 * `state.gl.domElement` — the literal `<canvas>` DOM node — identifying
 * both the subject (an animated 3D scene) and purpose (reacts to pointer
 * movement) of the visual content.
 *
 * - Req 9.1 / 9.3: when `useRenderMode().renderMode` is `'fallback'` (no
 *   WebGL support, or a runtime context loss reported via
 *   `reportContextLoss`), the `<Canvas>` scene is swapped for a purely
 *   decorative CSS `@keyframes`-animated gradient background
 *   (`.hero-fallback-bg` in `HeroSection.css`). The HTML overlay (name,
 *   title, CTA) is identical in both modes since it already lives outside
 *   the canvas — only the background layer changes.
 */

import { useEffect, useRef } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import type { Mesh } from 'three';
import { computeHeroYRotation } from '@logic/heroRotation';
import { useEnvironment, useRenderMode } from '@env/index';
import { portfolioData } from '@data/portfolio';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import './HeroSection.css';

/** DOM id of the Projects Section, targeted by the Hero CTA (Req 1.4). */
export const PROJECTS_SECTION_ID = 'projects';

/** Neutral resting Y rotation (radians) used when motion is reduced. */
const NEUTRAL_ROTATION_RAD = 0;

/**
 * The rotating mesh whose `rotation.y` is driven by pointer position via
 * `computeHeroYRotation`. Kept internal to `HeroSection` since it has no
 * reuse outside this scene.
 */
function HeroMesh({ prefersReducedMotion }: { prefersReducedMotion: boolean }): JSX.Element {
  const meshRef = useRef<Mesh>(null);

  useEffect(() => {
    // Req 13.1: under reduced motion, skip the pointer listener entirely and
    // pin rotation to a neutral value — no continuous or discrete
    // pointer-driven motion is produced.
    if (prefersReducedMotion) {
      if (meshRef.current) {
        meshRef.current.rotation.y = NEUTRAL_ROTATION_RAD;
      }
      return;
    }

    const handlePointerMove = (event: PointerEvent) => {
      const viewportWidth = window.innerWidth;
      const viewportCenterX = viewportWidth / 2;
      const rotationY = computeHeroYRotation(
        event.clientX,
        viewportCenterX,
        viewportWidth,
      );
      if (meshRef.current) {
        meshRef.current.rotation.y = rotationY;
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    return () => window.removeEventListener('pointermove', handlePointerMove);
  }, [prefersReducedMotion]);

  return (
    <mesh ref={meshRef}>
      <torusKnotGeometry args={[1, 0.35, 128, 32]} />
      <meshNormalMaterial />
    </mesh>
  );
}

/**
 * Smooth-scrolls (or instant-jumps under reduced motion) to the Projects
 * Section. No-ops gracefully if the target isn't in the DOM yet (Req 1.4,
 * 13.2).
 */
function scrollToProjects(prefersReducedMotion: boolean): void {
  const behavior: ScrollBehavior = prefersReducedMotion ? 'auto' : 'smooth';
  document.getElementById(PROJECTS_SECTION_ID)?.scrollIntoView({ behavior });
}

/**
 * Full-viewport Hero Section: WebGL scene + HTML overlay + CTA.
 *
 * Self-contained — reads profile content from `portfolioData` and motion
 * preference from `useEnvironment()`, so it takes no props.
 */
export function HeroSection(): JSX.Element {
  const { prefersReducedMotion } = useEnvironment();
  const { renderMode, reportContextLoss } = useRenderMode();
  const { name, title } = portfolioData.profile;

  const handleCtaClick = () => {
    scrollToProjects(prefersReducedMotion);
  };

  // Req 9.2: if the WebGL context is lost at runtime, catch it, log it, and
  // switch Render Mode to 'fallback' instead of letting the render loop
  // throw an uncaught exception. See design "Error Handling" table.
  //
  // Req 11.4: R3F spreads `aria-label` onto its outer wrapper `<div>`, not
  // the literal `<canvas>` DOM element, so the label is set directly on
  // `state.gl.domElement` here to satisfy the requirement precisely.
  const handleCanvasCreated = (state: RootState): void => {
    state.gl.domElement.setAttribute(
      'aria-label',
      'Animated 3D scene reacting to pointer movement',
    );
    state.gl.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      console.error('WebGL context lost in HeroSection', event);
      reportContextLoss();
    });
  };

  return (
    <section id="hero" className="hero-section" aria-label="Hero introduction">
      <div className="hero-canvas">
        {renderMode === 'fallback' ? (
          <div
            className={`hero-fallback-bg${
              prefersReducedMotion ? ' hero-fallback-bg--no-motion' : ''
            }`}
            aria-label="Animated decorative background"
          />
        ) : (
          <Canvas
            camera={{ position: [0, 0, 4], fov: 50 }}
            aria-label="Animated 3D scene reacting to pointer movement"
            onCreated={handleCanvasCreated}
          >
            <ambientLight intensity={0.6} />
            <directionalLight position={[3, 3, 3]} intensity={0.8} />
            <HeroMesh prefersReducedMotion={prefersReducedMotion} />
          </Canvas>
        )}
      </div>

      <div className="hero-overlay">
        <h1 className="hero-name">{name}</h1>
        <p className="hero-title">{title}</p>
        <button type="button" className="hero-cta" onClick={handleCtaClick}>
          View My Work
        </button>
      </div>
    </section>
  );
}

/**
 * `HeroSection` pre-wrapped in a {@link SectionErrorBoundary} (Req 9.2) so a
 * render fault in this Section can't blank the rest of the portfolio when
 * assembled into the App shell (task 16.1). This is the default export;
 * existing unit tests import the raw, unwrapped `HeroSection` named export
 * above directly, so they are unaffected by this wrapping.
 */
function HeroSectionWithErrorBoundary(): JSX.Element {
  return (
    <SectionErrorBoundary>
      <HeroSection />
    </SectionErrorBoundary>
  );
}

export default HeroSectionWithErrorBoundary;
