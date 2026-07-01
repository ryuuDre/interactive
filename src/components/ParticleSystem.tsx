/**
 * Particle System — a renderable R3F subtree (`<points>`), not a page-level
 * component. It is designed to be mounted as a child inside an existing
 * `@react-three/fiber` `<Canvas>` (e.g. the Hero Section's canvas, wired up
 * in a later task) rather than owning its own `<Canvas>`.
 *
 * See design.md "Particle System" and Requirements 2.1, 2.3, 2.4.
 *
 * - Req 2.1: particle count is device-scaled via `resolveParticleCount`,
 *   applied to `capability.logicalCores` from `useEnvironment()`. Device
 *   capability is read once at startup (see design "Research Notes"), so
 *   `particleCount` is effectively fixed for the component's lifetime.
 * - Req 2.3: while NOT under reduced motion, pointer/touch interaction
 *   (tracked via `pointermove`/`pointerdown` on `window`, matching the
 *   pattern used by `HeroSection`'s `HeroMesh`) displaces nearby particles
 *   with a repulsion effect. The desired (pre-clamp) displacement is
 *   computed per-particle from proximity to the interaction point and then
 *   bounded via `clampDisplacement(dx, dy, MAX_DISPLACEMENT_PX)` so no
 *   particle ever moves more than 80px from its rest position. Displacement
 *   is applied via exponential smoothing each `useFrame` tick (see
 *   `DISPLACEMENT_TIME_CONSTANT_MS`) so it becomes visible well within
 *   `INTERACTION_APPLY_WINDOW_MS` (150ms) of the input event, and decays
 *   back toward the rest position within `INTERACTION_RETURN_WINDOW_MS`
 *   (500ms) after the interaction ends (pointer up/cancel/leave, or the
 *   window loses focus).
 * - Req 2.4: while `prefersReducedMotion` is true, no pointer listeners are
 *   attached and the `useFrame` callback is a no-op — the geometry's
 *   position attribute is written once to the rest positions and never
 *   mutated again, i.e. a static arrangement with no continuous animation.
 *   If reduced motion becomes active *while* particles are mid-displacement,
 *   an effect immediately snaps every particle back to its exact rest
 *   position so the static arrangement is clean, not a frozen mid-animation
 *   frame.
 *
 * Coordinate space notes: interaction math is done in a "pixel space"
 * centered on the viewport (matching the literal pixel units in Req 2.3 and
 * `clampDisplacement`'s `maxPx` parameter), and only converted to Three.js
 * world units (`WORLD_PER_PIXEL`) when writing into the `BufferGeometry`
 * position attribute. This keeps the 80px interaction bound exact
 * regardless of the render scale chosen for the points themselves.
 */

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { resolveParticleCount } from '@logic/resolveParticleCount';
import { clampDisplacement } from '@logic/clampDisplacement';
import { useEnvironment } from '@env/index';

/** Maximum interaction displacement, in pixels (Req 2.3, hard bound). */
export const MAX_DISPLACEMENT_PX = 80;

/** Uncapped desired displacement magnitude at the pointer's exact position,
 * in pixels, before `clampDisplacement` bounds it to `MAX_DISPLACEMENT_PX`.
 * Kept larger than the cap so the clamp is meaningfully exercised near the
 * interaction point rather than being a no-op. */
export const RAW_MAX_DISPLACEMENT_PX = 200;

/** Radius, in pixels, within which particles are affected by the pointer. */
export const INFLUENCE_RADIUS_PX = 240;

/** Requirement 2.3: displacement SHALL be visible within this many ms of the input event. */
export const INTERACTION_APPLY_WINDOW_MS = 150;

/** Requirement 2.3: displaced particles SHALL return to rest within this many ms of interaction end. */
export const INTERACTION_RETURN_WINDOW_MS = 500;

/**
 * Exponential smoothing time constant (ms) used both to ramp displacement
 * in and to decay it back to zero. With this time constant, ~70% of the
 * target displacement is reached within `INTERACTION_APPLY_WINDOW_MS` and
 * ~98% of the decay back to rest completes within
 * `INTERACTION_RETURN_WINDOW_MS`, satisfying Req 2.3's timing windows.
 */
export const DISPLACEMENT_TIME_CONSTANT_MS = 125;

/** Scale factor converting centered pixel-space rest coordinates to Three.js world units. */
export const WORLD_PER_PIXEL = 0.01;

/** World-space depth (z) range particles are scattered across, behind the Hero mesh. */
export const PARTICLE_DEPTH_MIN = -4;
export const PARTICLE_DEPTH_MAX = -1;

/** Fallback viewport dimensions used when `window` is unavailable (SSR/tests). */
const DEFAULT_VIEWPORT_WIDTH = 1024;
const DEFAULT_VIEWPORT_HEIGHT = 768;

/** Ignore proximity math at near-zero distance to avoid a divide-by-zero. */
const MIN_DISTANCE_PX = 1e-6;

interface ParticleBuffers {
  /** Live, mutable world-space positions backing the `BufferGeometry` (x,y,z per particle). */
  positions: Float32Array;
  /** Pristine rest positions in centered pixel space (x,y per particle). */
  restPositionsPx: Float32Array;
  /** Pristine rest depth (world units) per particle. */
  restZ: Float32Array;
  /** Current interaction displacement in centered pixel space (dx,dy per particle). */
  displacementPx: Float32Array;
}

function readViewportSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: DEFAULT_VIEWPORT_WIDTH, height: DEFAULT_VIEWPORT_HEIGHT };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

/** Writes particle `i`'s current (rest + displacement) position into the live buffer. */
function writeParticlePosition(
  buffers: ParticleBuffers,
  i: number,
): void {
  const rx = buffers.restPositionsPx[i * 2];
  const ry = buffers.restPositionsPx[i * 2 + 1];
  const dx = buffers.displacementPx[i * 2];
  const dy = buffers.displacementPx[i * 2 + 1];

  buffers.positions[i * 3] = (rx + dx) * WORLD_PER_PIXEL;
  buffers.positions[i * 3 + 1] = -(ry + dy) * WORLD_PER_PIXEL;
  buffers.positions[i * 3 + 2] = buffers.restZ[i];
}

/**
 * Generates `particleCount` random rest positions once (per `particleCount`
 * value) and the buffers used to track and render interaction displacement.
 */
function useParticleBuffers(particleCount: number): ParticleBuffers {
  return useMemo(() => {
    const { width: viewportWidth, height: viewportHeight } = readViewportSize();

    const restPositionsPx = new Float32Array(particleCount * 2);
    const restZ = new Float32Array(particleCount);
    const positions = new Float32Array(particleCount * 3);
    const displacementPx = new Float32Array(particleCount * 2);

    for (let i = 0; i < particleCount; i++) {
      const px = (Math.random() - 0.5) * viewportWidth;
      const py = (Math.random() - 0.5) * viewportHeight;
      const z =
        PARTICLE_DEPTH_MIN + Math.random() * (PARTICLE_DEPTH_MAX - PARTICLE_DEPTH_MIN);

      restPositionsPx[i * 2] = px;
      restPositionsPx[i * 2 + 1] = py;
      restZ[i] = z;
    }

    const buffers: ParticleBuffers = { positions, restPositionsPx, restZ, displacementPx };
    for (let i = 0; i < particleCount; i++) {
      writeParticlePosition(buffers, i);
    }
    return buffers;
  }, [particleCount]);
}

/**
 * Particle System — background ambient points, device-scaled and
 * interaction-responsive. Self-contained: reads device capability and
 * `prefersReducedMotion` from `useEnvironment()`, so it takes no props.
 *
 * Renders a Three.js `<points>` element and must be mounted inside an
 * existing R3F `<Canvas>` (it does not create its own).
 */
export function ParticleSystem(): JSX.Element {
  const { capability, prefersReducedMotion } = useEnvironment();

  const particleCount = useMemo(
    () => resolveParticleCount(capability.logicalCores),
    [capability.logicalCores],
  );

  const buffers = useParticleBuffers(particleCount);
  const pointsRef = useRef<THREE.Points>(null);
  const pointerPxRef = useRef<{ x: number; y: number } | null>(null);
  const activeRef = useRef(false);

  // Req 2.3: track pointer/touch interaction via window-level listeners
  // (mirrors HeroSection's HeroMesh pattern) — attached only while motion
  // is not reduced. Req 2.4: never attached under reduced motion, so no
  // interaction-driven displacement can occur at all in that mode.
  useEffect(() => {
    if (prefersReducedMotion) {
      return;
    }

    const toCentered = (clientX: number, clientY: number) => ({
      x: clientX - window.innerWidth / 2,
      y: clientY - window.innerHeight / 2,
    });

    const handlePointerActive = (event: PointerEvent) => {
      pointerPxRef.current = toCentered(event.clientX, event.clientY);
      activeRef.current = true;
    };

    const endInteraction = () => {
      activeRef.current = false;
    };

    window.addEventListener('pointermove', handlePointerActive);
    window.addEventListener('pointerdown', handlePointerActive);
    window.addEventListener('pointerup', endInteraction);
    window.addEventListener('pointercancel', endInteraction);
    window.addEventListener('pointerleave', endInteraction);
    window.addEventListener('blur', endInteraction);

    return () => {
      window.removeEventListener('pointermove', handlePointerActive);
      window.removeEventListener('pointerdown', handlePointerActive);
      window.removeEventListener('pointerup', endInteraction);
      window.removeEventListener('pointercancel', endInteraction);
      window.removeEventListener('pointerleave', endInteraction);
      window.removeEventListener('blur', endInteraction);
    };
  }, [prefersReducedMotion]);

  // Req 2.4: if reduced motion becomes active while particles are
  // mid-displacement, snap immediately back to the exact static rest
  // arrangement rather than freezing on a displaced frame.
  useEffect(() => {
    if (!prefersReducedMotion) {
      return;
    }
    activeRef.current = false;
    pointerPxRef.current = null;
    buffers.displacementPx.fill(0);
    for (let i = 0; i < particleCount; i++) {
      writeParticlePosition(buffers, i);
    }
    const posAttr = pointsRef.current?.geometry.getAttribute('position') as
      | THREE.BufferAttribute
      | undefined;
    if (posAttr) {
      posAttr.needsUpdate = true;
    }
  }, [prefersReducedMotion, buffers, particleCount]);

  useFrame((_state, deltaSeconds) => {
    // Req 2.4: static arrangement, no per-frame mutation under reduced motion.
    if (prefersReducedMotion) {
      return;
    }

    const posAttr = pointsRef.current?.geometry.getAttribute('position') as
      | THREE.BufferAttribute
      | undefined;
    if (!posAttr) {
      return;
    }

    const pointer = activeRef.current ? pointerPxRef.current : null;
    const timeConstantSeconds = DISPLACEMENT_TIME_CONSTANT_MS / 1000;
    // Exponential smoothing rate for this frame's delta time; used both to
    // ramp displacement toward the target and to decay it back to zero.
    const rate = 1 - Math.exp(-deltaSeconds / timeConstantSeconds);

    for (let i = 0; i < particleCount; i++) {
      let targetDx = 0;
      let targetDy = 0;

      if (pointer) {
        const rx = buffers.restPositionsPx[i * 2];
        const ry = buffers.restPositionsPx[i * 2 + 1];
        const dxPx = rx - pointer.x;
        const dyPx = ry - pointer.y;
        const distPx = Math.hypot(dxPx, dyPx);

        if (distPx > MIN_DISTANCE_PX && distPx < INFLUENCE_RADIUS_PX) {
          // Repulsion: particles are pushed away from the interaction point,
          // stronger the closer they are. Req 2.3 allows repulsion OR
          // attraction; repulsion was chosen here (flip the sign of
          // (dxPx, dyPx) below to switch to attraction).
          const strength = 1 - distPx / INFLUENCE_RADIUS_PX;
          const rawMagnitude = strength * RAW_MAX_DISPLACEMENT_PX;
          const rawX = (dxPx / distPx) * rawMagnitude;
          const rawY = (dyPx / distPx) * rawMagnitude;

          // Req 2.3 / Property 3: bound the displacement to <= 80px.
          const clamped = clampDisplacement(rawX, rawY, MAX_DISPLACEMENT_PX);
          targetDx = clamped.dx;
          targetDy = clamped.dy;
        }
      }

      const curDx = buffers.displacementPx[i * 2];
      const curDy = buffers.displacementPx[i * 2 + 1];
      buffers.displacementPx[i * 2] = curDx + (targetDx - curDx) * rate;
      buffers.displacementPx[i * 2 + 1] = curDy + (targetDy - curDy) * rate;

      writeParticlePosition(buffers, i);
    }

    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[buffers.positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={0.045}
        sizeAttenuation
        color="#8fd3ff"
        transparent
        opacity={0.75}
        depthWrite={false}
      />
    </points>
  );
}

export default ParticleSystem;
