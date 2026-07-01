# Implementation Plan: Interactive Developer Portfolio

## Overview

This plan builds the portfolio bottom-up: project scaffold and shared types first, then the framework-agnostic **pure logic layer** (the primary target of property-based tests against the 13 correctness properties), then the environment/capability providers, the Scene Manager lifecycle, the presentation components (WebGL + Fallback variants), the contact relay integration, and finally cross-cutting accessibility, theming, reduced-motion, and end-to-end wiring. Each step builds on the previous so there is no orphaned code: pure functions are written and tested, then consumed by providers and components, then assembled into the App shell.

Implementation language: **TypeScript** (React 18 + Vite), as specified in the design.

## Tasks

- [x] 1. Set up project structure, tooling, and shared types
  - [x] 1.1 Scaffold the Vite + React 18 + TypeScript project and test tooling
    - Initialize Vite React-TS project; configure path aliases and strict TypeScript
    - Add and configure Vitest + React Testing Library, fast-check, Playwright + axe-core
    - Create the directory layout: `src/logic/` (pure layer), `src/env/`, `src/scene/`, `src/components/`, `src/data/`, `api/`
    - _Requirements: 10.1_

  - [x] 1.2 Define shared domain types and the static portfolio data module
    - Write TypeScript interfaces: `SkillNode`, `SkillCategory`, `Project`, `TimelineEntry`, `PortfolioData`, `ContactInput`, `ContactRequest`, `ContactResponse`, `DeviceCapability`, `EnvironmentState`, `RenderMode`, `NavLink`, `SectionId`, `ProjectLinkState`, `ValidationResult`
    - Author the typed static `PortfolioData` content module (profile with bio ≥50 words, profile image alt naming the developer, GitHub/LinkedIn/résumé links, ≥10 skills spanning frontend+backend, ≥3 projects, ≥1 work + ≥1 education timeline entries)
    - _Requirements: 6.1, 6.2, 6.3, 3.4, 4.1, 5.5_

- [x] 2. Implement the pure logic layer (hero, particles, navigation)
  - [x] 2.1 Implement `computeHeroYRotation`
    - Map pointer horizontal offset from viewport center to a Y rotation clamped to ±15°, returning 0 at center
    - _Requirements: 1.2_

  - [x] 2.2 Write property test for hero rotation
    - **Property 1: Hero rotation is clamped and proportional**
    - **Validates: Requirements 1.2**
    - Assert output is within [−15°, +15°], equals 0 at center, and is monotonic in horizontal offset; minimum 100 iterations

  - [x] 2.3 Implement `resolveParticleCount`
    - Return device-tiered counts: ≥500 for ≤2 cores, ≥1500 for 3–7 cores, ≥3000 for ≥8 cores, never exceeding 3000; handle 0 and very large core counts
    - _Requirements: 2.1_

  - [x] 2.4 Write property test for particle count
    - **Property 2: Particle count respects device tiers and the hard cap**
    - **Validates: Requirements 2.1**
    - Cover boundaries 0/2/3/7/8 and large values; minimum 100 iterations

  - [x] 2.5 Implement `clampDisplacement`
    - Clamp displacement vector magnitude to ≤80px while preserving direction for non-zero inputs
    - _Requirements: 2.3_

  - [x] 2.6 Write property test for displacement clamping
    - **Property 3: Interaction displacement magnitude is bounded**
    - **Validates: Requirements 2.3**
    - Assert magnitude ≤80px and collinearity with input when input is non-zero; minimum 100 iterations

  - [x] 2.7 Implement navigation-model derivation and `resolveActiveSection`
    - Derive ordered nav links (Hero, About, Skills?, Projects, Experience, Contact) including Skills iff ≥1 skill node, with the Skills visibility flag equal to Skills-link presence
    - Implement `resolveActiveSection` selecting the section whose top edge is nearest the viewport top, otherwise retaining the previous active section
    - _Requirements: 3.1, 8.3, 8.4_

  - [x] 2.8 Write property test for navigation model
    - **Property 4: Navigation model reflects visible sections**
    - **Validates: Requirements 3.1, 8.4**
    - Assert links match visible sections in canonical order and Skills link presence equals skill-node presence; minimum 100 iterations

  - [x] 2.9 Write property test for active section resolution
    - **Property 11: Active section resolution picks the nearest top edge or retains the previous**
    - **Validates: Requirements 8.3**
    - Assert nearest-edge selection when an edge is in view, else previous active; minimum 100 iterations

- [x] 3. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implement the pure logic layer (skills, timeline, projects)
  - [x] 4.1 Implement skill helpers and the focus-toggle reducer
    - Implement `shouldRenderSkills`, `groupByCategory`, and a focus reducer where toggling a category isolates it and re-toggling returns to default (origin-agnostic for pointer and keyboard)
    - _Requirements: 3.1, 3.3, 3.6_

  - [x] 4.2 Write property test for skill focus toggle
    - **Property 5: Skill category focus toggle is its own inverse**
    - **Validates: Requirements 3.3, 3.6**
    - Assert double-toggle returns to start state and single toggle isolates the targeted group; minimum 100 iterations

  - [x] 4.3 Implement the timeline accordion reducer
    - Reduce expand/collapse actions so at most one entry is expanded; expanding then re-toggling collapses fully
    - _Requirements: 5.4, 5.6, 5.7_

  - [x] 4.4 Write property test for the accordion reducer
    - **Property 6: Timeline accordion keeps at most one entry expanded**
    - **Validates: Requirements 5.4, 5.6, 5.7**
    - Apply arbitrary action sequences; assert invariant (≤1 expanded) and full-collapse round trip; minimum 100 iterations

  - [x] 4.5 Implement `sortTimeline`
    - Produce a reverse-chronological permutation treating a null end date (present) as most recent
    - _Requirements: 5.1_

  - [x] 4.6 Write property test for timeline sort
    - **Property 7: Timeline is ordered reverse-chronologically**
    - **Validates: Requirements 5.1**
    - Assert output is a permutation of the input with non-increasing effective dates; minimum 100 iterations

  - [x] 4.7 Implement `resolveProjectLinks`
    - Map (demoUrl, repoUrl) — including null, empty, and whitespace-only — to `both` / `repo-only` / `demo-only` / `none`
    - _Requirements: 4.5_

  - [x] 4.8 Write property test for project link resolution
    - **Property 8: Project link resolution is exhaustive and correct**
    - **Validates: Requirements 4.5**
    - Assert demo/repo exposure iff non-empty and `none` iff both absent; minimum 100 iterations

- [x] 5. Implement the pure logic layer (contact, theme)
  - [x] 5.1 Implement `validateContact` and `isCooldownActive`
    - Validate required/length/email rules and honeypot rejection; compute cooldown from timestamps (≥30s window)
    - _Requirements: 7.1, 7.2, 7.3, 7.7_

  - [x] 5.2 Write property test for contact validation
    - **Property 9: Contact validation accepts only well-formed input**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.7**
    - Assert per-field empty/length errors, email pattern enforcement, honeypot rejection, and valid iff all rules satisfied; minimum 100 iterations

  - [x] 5.3 Write property test for submission cooldown
    - **Property 10: Submission cooldown is enforced for the full window**
    - **Validates: Requirements 7.7**
    - Assert active iff elapsed < cooldown window; minimum 100 iterations

  - [x] 5.4 Implement `resolveInitialTheme`
    - Return stored preference when present, else system preference (the localStorage-unavailable case)
    - _Requirements: 12.1, 12.4, 12.5_

  - [x] 5.5 Write property test for theme resolution
    - **Property 12: Theme resolution prefers stored value over system**
    - **Validates: Requirements 12.1, 12.4, 12.5**
    - Assert stored value wins when present and system value used when stored is null; minimum 100 iterations

- [x] 6. Checkpoint - Ensure all pure-logic tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement environment and capability providers
  - [x] 7.1 Implement device capability and WebGL detection
    - Detect `logicalCores` (hardwareConcurrency, fallback 4), `hasDedicatedGpu` (UNMASKED_RENDERER_WEBGL heuristic + software-renderer denylist), and `webglSupported` (context probe); cache at startup
    - _Requirements: 2.1, 2.2, 9.1_

  - [x] 7.2 Implement reactive Environment, Theme, Motion, and Render Mode providers
    - Expose viewport width, `prefers-reduced-motion`, and `prefers-color-scheme` via matchMedia `change` listeners; provide RenderMode (webgl/fallback) with runtime switch on context loss; persist theme to localStorage with silent degradation
    - _Requirements: 8.5, 9.1, 9.2, 12.3, 12.4, 12.5, 13.3_

  - [x] 7.3 Write unit tests for providers
    - Test localStorage-unavailable degradation, reactive matchMedia updates for reduced-motion/color-scheme/width, and context-loss → fallback switch
    - _Requirements: 9.2, 12.5, 13.3_

- [x] 8. Implement the Scene Manager and render loop
  - [x] 8.1 Implement `SceneManager` with disposal registry and lifecycle controls
    - Implement `register`, `disposeAll` (idempotent, once per resource), `setRunning`, `onFrame`, and `getRollingFps` (1s window); pause on `visibilitychange` hidden and resume on visible; resize canvases within one frame
    - _Requirements: 10.2, 10.4, 10.5, 10.6, 10.7, 2.2_

  - [x] 8.2 Write property test for resource disposal
    - **Property 13: Resource disposal is complete and idempotent**
    - **Validates: Requirements 10.4, 10.5**
    - Register arbitrary mock disposables in arbitrary order; assert `dispose` called exactly once each and zero live resources; minimum 100 iterations

  - [x] 8.3 Write unit tests for render-loop lifecycle
    - Test visibility pause/resume round trip and canvas resize within one frame using fake timers
    - _Requirements: 10.2, 10.6, 10.7_

- [x] 9. Implement Hero, Loading Screen, and Particle System
  - [x] 9.1 Implement the Hero Section (WebGL scene + HTML overlay + CTA)
    - Render full-viewport R3F canvas wired to `computeHeroYRotation`; overlay name, title incl. "Full-Stack Software Engineer", and CTA that smooth-scrolls to Projects within 300–800ms (instant under reduced motion)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 13.1, 13.2_

  - [x] 9.2 Implement the Particle System
    - Render particles using `resolveParticleCount`; apply interaction repulsion/attraction via `clampDisplacement` (≤80px within 150ms, return within 500ms); static arrangement under reduced motion
    - _Requirements: 2.1, 2.3, 2.4_

  - [x] 9.3 Implement the Loading Screen
    - Animated progress indicator updating ≥10 Hz, blocking interaction; 300ms fade-out with 500ms hard cap; 10s global timeout removes overlay and falls back for unloaded assets
    - _Requirements: 1.5, 1.6, 1.7_

  - [x] 9.4 Write unit/timing tests for Hero, Particles, and Loading Screen
    - Use fake timers for loader cadence/blocking (1.5), fade-out cap (1.6), 10s timeout (1.7), CTA scroll window and instant-under-reduced-motion (1.4, 13.2); assert overlay content (1.3) and reduced-motion static particles (2.4)
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.7, 2.4, 13.2_

- [x] 10. Implement Skills, Projects, and Experience sections
  - [x] 10.1 Implement the Skills Section (WebGL visualization)
    - Render grouped skill nodes via `shouldRenderSkills`/`groupByCategory`; hover/focus tooltip within 100ms; category focus toggle (click + Enter/Space) via the focus reducer; return to default rotation within 1000ms on pointer leave; hidden + nav link dropped when no skills; reduced-motion disables rotation/focus animations
    - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.6, 13.1_

  - [x] 10.2 Implement the Projects Section
    - Render ≥3 Project Cards with title/description/tech tags; 3D tilt on hover; links via `resolveProjectLinks` opening in new tabs with proper rel; placeholder when no links; full keyboard navigation with visible focus and Enter activation
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

  - [x] 10.3 Implement the Experience Timeline
    - Render entries sorted by `sortTimeline`; scroll-triggered entrance ≤400ms (disabled under reduced motion); expand/collapse via the accordion reducer (click + Enter/Space) showing/hiding detail
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.6, 5.7, 13.1_

  - [x] 10.4 Write unit tests for Skills, Projects, and Timeline
    - Tooltip content (3.2), link target/rel (4.3, 4.4), keyboard focus indicators (4.6), entrance timing (5.2), skills return timing (3.5), expanded detail render (5.3), reduced-motion disabling (13.1)
    - _Requirements: 3.2, 3.5, 4.3, 4.4, 4.6, 5.2, 5.3, 13.1_

- [x] 11. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Implement About Section and Contact Form
  - [x] 12.1 Implement the About Section
    - Render bio, profile image with descriptive alt, and labeled GitHub/LinkedIn/résumé links; résumé download with non-empty filename; GitHub/LinkedIn open in new tabs; inline error when résumé download fails
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6_

  - [x] 12.2 Implement the Contact Form UI and submission flow
    - Wire `validateContact` inline errors and `isCooldownActive`; on valid submit disable button + show loader, POST to relay, confirm within 5s; on error preserve field values and re-enable; reset fields on success; honeypot + ≥30s cooldown
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_

  - [x] 12.3 Implement the serverless contact relay
    - Add `POST /api/contact` serverless function validating the request and calling the email service; return `{ok:true}` on success, 4xx on validation, 5xx on upstream failure; keep credentials server-side
    - _Requirements: 7.4, 7.5_

  - [x] 12.4 Write unit and integration tests for About and Contact
    - Résumé download attribute (6.4) and failure message (6.5), link target/rel (6.6); contact valid-submit disables/loads/confirms within 5s (7.4), error preserves values (7.5), success resets (7.6) against a mocked relay
    - _Requirements: 6.4, 6.5, 6.6, 7.4, 7.5, 7.6_

- [x] 13. Implement Navigation and Theme toggle
  - [x] 13.1 Implement the Navigation Bar
    - Fixed top nav driven by the navigation model and `resolveActiveSection` highlighting; animated scroll ≤600ms (instant under reduced motion); collapse to hamburger below 768px; focus-trapped mobile overlay closeable via link tap, outside tap, or Escape returning focus to the toggle
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 13.2_

  - [x] 13.2 Implement the Theme toggle control
    - Pointer + keyboard operable toggle with accessible state label; swap `data-theme` updating tokens and scene lighting within 16ms; persist via the theme provider
    - _Requirements: 12.2, 12.3_

  - [x] 13.3 Write unit/timing tests for Navigation and Theme
    - Active-link highlight, scroll window and instant-under-reduced-motion (8.2, 13.2), hamburger boundary at 768px (8.5), theme update within a frame (12.3), toggle label reflects state (12.2)
    - _Requirements: 8.2, 8.5, 12.2, 12.3, 13.2_

- [x] 14. Implement Fallback layouts and error boundaries
  - [x] 14.1 Implement CSS Fallback variants for all visual Sections
    - Provide CSS-animation Fallback layouts for Hero, Skills, Projects, Experience selected by the Render Mode Provider; full content + navigation + working contact form in fallback; same animated scroll behavior
    - _Requirements: 9.1, 9.3, 9.4_

  - [x] 14.2 Add React error boundaries and guarded render loops
    - Wrap each Section in an error boundary; guard render-loop code so a GPU/runtime fault logs and degrades to fallback with no uncaught exception
    - _Requirements: 9.2_

  - [x] 14.3 Write integration tests for fallback parity
    - With WebGL disabled, assert all content/navigation/contact render and work (9.1, 9.3, 9.4); context-loss → fallback with no throw (9.2)
    - _Requirements: 9.1, 9.2, 9.3, 9.4_

- [x] 15. Apply accessibility cross-cutting concerns
  - [x] 15.1 Implement ARIA labeling, focus indicators, and non-color state cues
    - Add `aria-label`s on icon-only controls and each Three.js canvas (subject + purpose); ensure tab order matches reading order; visible focus indicators (≥3:1); non-color cues for active nav, validation errors, and focus; WCAG AA token contrast in both themes
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

- [ ] 16. Integration and wiring
  - [x] 16.1 Assemble the App shell and wire all providers and sections
    - Compose Capability/Environment → Theme/Motion/RenderMode providers → Navigation + Section Container with all sections and the shared SceneManager; ensure no orphaned modules and reactive responses to motion/theme/width changes
    - _Requirements: 1.1, 8.1, 8.4, 10.2, 13.3_

  - [x] 16.2 Write end-to-end and accessibility tests (Playwright + axe-core)
    - Keyboard parity (skills 3.6, projects 4.6, timeline 5.7, mobile overlay 8.6/8.7, global tab order 11.3); responsive 320–2560px with no horizontal scroll (10.3); nav fixed on scroll (8.1); axe audits for ARIA/contrast/focus (11.1, 11.2, 11.4, 11.5, 11.6)
    - _Requirements: 3.6, 4.6, 5.7, 8.1, 8.6, 8.7, 10.3, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_

  - [x] 16.3 Add performance verification to CI
    - Lighthouse on the production build asserting ≥80 desktop / ≥70 mobile (10.1); continuous 1s rolling-average FPS sampling against dGPU/non-dGPU floors (2.2)
    - _Requirements: 2.2, 10.1_

- [x] 17. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional test sub-tasks and can be skipped for a faster MVP; core implementation tasks are never optional.
- Each task references specific granular requirements for traceability.
- The 13 property-based tests target the pure logic layer and the SceneManager disposal registry, each implemented as a single fast-check property running ≥100 iterations and tagged with its design property number.
- Rendering, timing, async, accessibility-audit, and performance criteria are covered by unit, integration, and E2E tests rather than property tests, per the design's Testing Strategy.
- Checkpoints ensure incremental validation at natural boundaries.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1", "2.3", "2.5", "2.7", "4.1", "4.3", "4.5", "4.7", "5.1", "5.4", "8.1", "7.1"] },
    { "id": 3, "tasks": ["2.2", "2.4", "2.6", "2.8", "2.9", "4.2", "4.4", "4.6", "4.8", "5.2", "5.3", "5.5", "8.2", "8.3", "7.2"] },
    { "id": 4, "tasks": ["7.3", "9.1", "9.2", "9.3", "10.1", "10.2", "10.3", "12.1", "12.2", "12.3", "13.1", "13.2"] },
    { "id": 5, "tasks": ["9.4", "10.4", "12.4", "13.3", "14.1", "14.2"] },
    { "id": 6, "tasks": ["14.3", "15.1", "16.1"] },
    { "id": 7, "tasks": ["16.2", "16.3"] }
  ]
}
```
