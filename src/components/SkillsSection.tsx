/**
 * Skills Section — 3D Skill Visualization grouped by category, with an HTML
 * overlay for accessible hover/focus tooltips and keyboard-activatable
 * category focus toggling. See design "Skills Visualization" and
 * Requirements 3.1, 3.2, 3.3, 3.5, 3.6, 13.1.
 *
 * Architecture choice: like the Hero Section, this component layers an R3F
 * `<Canvas>` decorative background (one ambient-rotating mesh per present
 * category, satisfying "3D Skill Visualization using Three.js") underneath
 * an HTML overlay that renders the actual interactive skill nodes as
 * natively focusable `<button>` elements. Individually tab-focusable nodes,
 * live tooltips, and Enter/Space category toggling are all far simpler to
 * make correct and accessible as HTML than as pure WebGL text/hit-testing,
 * so all interaction (hover, focus, click, keyboard activation) lives in the
 * overlay, while the canvas is purely decorative and never intercepts
 * pointer/keyboard events.
 *
 * - Req 3.1: renders nothing when `shouldRenderSkills` is false (no skill
 *   nodes). Present skills are grouped into categories via `groupByCategory`;
 *   categories with no nodes are not rendered.
 * - Req 3.2 / 3.6: hovering OR focusing a skill node shows a tooltip with the
 *   skill's name and proficiency. The tooltip element is always present in
 *   the DOM (for stable `aria-describedby` wiring) and toggled visible via
 *   React state set synchronously in `onMouseEnter`/`onFocus` (cleared on
 *   `onMouseLeave`/`onBlur`) — no artificial delay, so it is inherently
 *   within 100ms.
 * - Req 3.3 / 3.6: each category header is a `<button>`, so both a pointer
 *   click and an Enter/Space keyboard activation fire the same `onClick`
 *   handler, which dispatches the single, origin-agnostic
 *   `toggleCategoryFocus(category)` action through `skillFocusReducer`.
 *   Toggling the focused category returns to the default view (reducer's
 *   own inverse behavior); toggling a different category isolates it.
 * - Req 3.5: leaving the whole section with the pointer (`onPointerLeave`)
 *   dispatches a return-to-default toggle when a category is focused. The
 *   *visual* isolation/return is driven by a CSS `transition` on opacity/
 *   transform capped at 1000ms, so the return-to-default view is a real
 *   bounded transition rather than an instant snap.
 * - Req 13.1: under `prefersReducedMotion`, the transition duration is
 *   pinned to 0ms (no focus/return animation) and the canvas's ambient
 *   rotation loop is never applied (`useFrame` is gated on
 *   `!prefersReducedMotion`).
 * - Req 9.1 / 9.3: when `useRenderMode().renderMode` is `'fallback'`, the
 *   decorative R3F `<Canvas>` background is swapped for a purely decorative
 *   CSS `@keyframes`-animated gradient (`.skills-fallback-bg` in
 *   `SkillsSection.css`). The HTML overlay (grouped skill nodes, tooltips,
 *   category focus toggling) is unchanged in both modes since it already
 *   lives outside the canvas.
 */

import { useReducer, useRef, useState } from 'react';
import { Canvas, useFrame, type RootState } from '@react-three/fiber';
import type { Group } from 'three';
import type { SkillCategory, SkillNode } from '@/types';
import {
  SKILL_CATEGORIES,
  groupByCategory,
  initialSkillFocusState,
  shouldRenderSkills,
  skillFocusReducer,
  toggleCategoryFocus,
} from '@logic/skills';
import { useEnvironment, useRenderMode } from '@env/index';
import { portfolioData } from '@data/portfolio';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import './SkillsSection.css';

/** Transition duration (ms) for the "return to default" / focus-isolate view. */
const RETURN_TRANSITION_MS = 1000;
/** No transition under reduced motion (Req 13.1). */
const REDUCED_MOTION_TRANSITION_MS = 0;

/** Deterministic layout position (radians) for each category on the ring. */
const CATEGORY_ANGLE_RAD: Record<SkillCategory, number> = {
  Frontend: 0,
  Backend: Math.PI / 2,
  DevOps: Math.PI,
  Databases: (3 * Math.PI) / 2,
};

/**
 * Purely decorative R3F scene: one mesh per present category, arranged on a
 * ring. Ambient-rotates the whole group when motion is not reduced (Req
 * 13.1). Renders no HTML and never receives focus/pointer interaction —
 * all accessible interaction lives in the HTML overlay below.
 */
function SkillsScene({
  categories,
  prefersReducedMotion,
}: {
  categories: SkillCategory[];
  prefersReducedMotion: boolean;
}): JSX.Element {
  const groupRef = useRef<Group>(null);

  useFrame((_state, delta) => {
    // Req 13.1: no ambient rotation animation under reduced motion.
    if (prefersReducedMotion) {
      return;
    }
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.15;
    }
  });

  return (
    <group ref={groupRef}>
      {categories.map((category) => {
        const angle = CATEGORY_ANGLE_RAD[category];
        const radius = 2.5;
        return (
          <mesh
            key={category}
            position={[Math.cos(angle) * radius, 0, Math.sin(angle) * radius]}
          >
            <icosahedronGeometry args={[0.6, 0]} />
            <meshNormalMaterial />
          </mesh>
        );
      })}
    </group>
  );
}

/** A single skill node rendered as a focusable/hoverable button with a tooltip. */
function SkillNodeButton({
  node,
  isActive,
  onActivate,
  onDeactivate,
}: {
  node: SkillNode;
  isActive: boolean;
  onActivate: () => void;
  onDeactivate: () => void;
}): JSX.Element {
  const tooltipId = `skill-tooltip-${node.id}`;

  return (
    <span className="skills-node-wrapper">
      <button
        type="button"
        className="skills-node"
        aria-describedby={tooltipId}
        onMouseEnter={onActivate}
        onMouseLeave={onDeactivate}
        onFocus={onActivate}
        onBlur={onDeactivate}
      >
        {node.name}
      </button>
      <span
        role="tooltip"
        id={tooltipId}
        className={`skills-tooltip${isActive ? ' skills-tooltip--visible' : ''}`}
      >
        {node.name}: {node.proficiency}%
      </span>
    </span>
  );
}

/** A category group: a clickable/keyboard-activatable header plus its skill nodes. */
function CategoryGroup({
  category,
  nodes,
  isFocused,
  isDimmed,
  transitionMs,
  activeNodeId,
  onToggleFocus,
  onActivateNode,
  onDeactivateNode,
}: {
  category: SkillCategory;
  nodes: SkillNode[];
  isFocused: boolean;
  isDimmed: boolean;
  transitionMs: number;
  activeNodeId: string | null;
  onToggleFocus: () => void;
  onActivateNode: (id: string) => void;
  onDeactivateNode: (id: string) => void;
}): JSX.Element {
  const className = [
    'skills-category',
    isFocused ? 'skills-category--focused' : '',
    isDimmed ? 'skills-category--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={className}
      style={{ transitionDuration: `${transitionMs}ms` }}
    >
      <button
        type="button"
        className="skills-category-header"
        aria-pressed={isFocused}
        onClick={onToggleFocus}
      >
        {category}
      </button>
      <div className="skills-category-nodes">
        {nodes.map((node) => (
          <SkillNodeButton
            key={node.id}
            node={node}
            isActive={activeNodeId === node.id}
            onActivate={() => onActivateNode(node.id)}
            onDeactivate={() => onDeactivateNode(node.id)}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Skills Section: 3D visualization + HTML overlay of grouped, focusable
 * skill nodes.
 *
 * Self-contained — reads skill nodes from `portfolioData` and motion
 * preference from `useEnvironment()`, so it takes no props. Renders nothing
 * when there are no skill nodes (Req 3.1).
 */
export function SkillsSection(): JSX.Element | null {
  const { prefersReducedMotion } = useEnvironment();
  const { renderMode, reportContextLoss } = useRenderMode();
  const [focusState, dispatch] = useReducer(
    skillFocusReducer,
    initialSkillFocusState,
  );
  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);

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
      'Decorative 3D skill category visualization',
    );
    state.gl.domElement.addEventListener('webglcontextlost', (event) => {
      event.preventDefault();
      console.error('WebGL context lost in SkillsSection', event);
      reportContextLoss();
    });
  };

  if (!shouldRenderSkills(portfolioData.skills)) {
    return null;
  }

  const grouped = groupByCategory(portfolioData.skills);
  const presentCategories = SKILL_CATEGORIES.filter(
    (category) => grouped[category].length > 0,
  );

  const transitionMs = prefersReducedMotion
    ? REDUCED_MOTION_TRANSITION_MS
    : RETURN_TRANSITION_MS;

  const handlePointerLeave = () => {
    // Req 3.5: leaving the section returns any focused category to default.
    if (focusState.focused !== null) {
      dispatch(toggleCategoryFocus(focusState.focused));
    }
  };

  return (
    <section
      id="skills"
      className="skills-section"
      aria-label="Skills"
      onPointerLeave={handlePointerLeave}
    >
      <div className="skills-canvas">
        {renderMode === 'fallback' ? (
          <div
            className={`skills-fallback-bg${
              prefersReducedMotion ? ' skills-fallback-bg--no-motion' : ''
            }`}
            aria-label="Decorative animated background"
          />
        ) : (
          <Canvas
            camera={{ position: [0, 4, 8], fov: 50 }}
            aria-label="Decorative 3D skill category visualization"
            onCreated={handleCanvasCreated}
          >
            <ambientLight intensity={0.6} />
            <directionalLight position={[3, 3, 3]} intensity={0.8} />
            <SkillsScene
              categories={presentCategories}
              prefersReducedMotion={prefersReducedMotion}
            />
          </Canvas>
        )}
      </div>

      <div className="skills-overlay">
        <h2 className="skills-heading">Skills</h2>
        <div className="skills-groups">
          {presentCategories.map((category) => (
            <CategoryGroup
              key={category}
              category={category}
              nodes={grouped[category]}
              isFocused={focusState.focused === category}
              isDimmed={
                focusState.focused !== null && focusState.focused !== category
              }
              transitionMs={transitionMs}
              activeNodeId={activeNodeId}
              onToggleFocus={() => dispatch(toggleCategoryFocus(category))}
              onActivateNode={setActiveNodeId}
              onDeactivateNode={(id) =>
                setActiveNodeId((current) => (current === id ? null : current))
              }
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * `SkillsSection` pre-wrapped in a {@link SectionErrorBoundary} (Req 9.2) so
 * a render fault in this Section can't blank the rest of the portfolio when
 * assembled into the App shell (task 16.1). This is the default export; any
 * test importing the raw `SkillsSection` named export above directly is
 * unaffected by this wrapping.
 */
function SkillsSectionWithErrorBoundary(): JSX.Element {
  return (
    <SectionErrorBoundary>
      <SkillsSection />
    </SectionErrorBoundary>
  );
}

export default SkillsSectionWithErrorBoundary;
