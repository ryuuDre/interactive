# Design Document

## Overview

The Interactive Developer Portfolio is a single-page web application that presents a full-stack software engineer's profile through immersive Three.js/WebGL visuals. It is built as a component-driven front-end app with a thin serverless contact endpoint. The design prioritizes three cross-cutting concerns that appear in nearly every requirement: **graceful degradation** (WebGL fallback, asset-load timeouts, localStorage unavailability), **performance discipline** (device-scaled particle counts, frame-rate floors, resource disposal, visibility-based pausing), and **accessibility** (keyboard parity, ARIA labeling, reduced-motion, WCAG AA contrast).

### Technology Decisions

| Concern | Choice | Rationale |
|---|---|---|
| Framework | React 18 + TypeScript + Vite | Component model maps cleanly to Sections; Vite gives fast builds and good code-splitting for the Lighthouse targets (Req 10.1). TypeScript makes the data models and pure logic functions testable. |
| 3D rendering | Three.js via `@react-three/fiber` + `@react-three/drei` | R3F provides a declarative React binding to Three.js, automatic renderer/resource lifecycle hooks (`useThree`, `dispose`), and integrates cleanly with the fallback toggle. |
| Animation | Framer Motion (DOM) + GSAP/`maath` (scene tweens) | Framer Motion respects `prefers-reduced-motion` and handles overlay/entrance animations; scene-level tweens use lightweight interpolation. |
| Styling/Theming | CSS custom properties (design tokens) + CSS Modules | Theme switching by swapping a `data-theme` attribute updates all tokens within one frame (Req 12.3) without re-rendering React. |
| Contact backend | Serverless function (e.g., Vercel/Netlify function) calling an email API (e.g., Resend/SendGrid) | Keeps API credentials off the client; provides a single integration point for Req 7. |
| Testing | Vitest + React Testing Library + fast-check (PBT) + Playwright (E2E/a11y) | fast-check covers pure-logic properties; Playwright + axe covers rendered accessibility and keyboard flows. |

### Research Notes

- **Device capability detection**: `navigator.hardwareConcurrency` reports logical CPU cores and is the signal used for particle scaling (Req 2.1). GPU presence is approximated via the `WEBGL_debug_renderer_info` extension (`UNMASKED_RENDERER_WEBGL`) and a software-renderer denylist (e.g., SwiftShader, "llvmpipe"); this feeds the FPS-floor target (Req 2.2). Both signals are read once at startup and cached.
- **WebGL detection**: Attempt to acquire a `webgl2`/`webgl` context from a throwaway canvas; absence or a thrown error selects the Fallback layout (Req 9.1, 9.2). R3F also exposes a context-lost event used to switch to fallback at runtime.
- **Reduced motion is dynamic**: `window.matchMedia('(prefers-reduced-motion: reduce)')` exposes a `change` event, so motion behavior must be reactive, not read-once (Req 13.3). The same applies to `prefers-color-scheme` (Req 12) and the viewport-width breakpoint (Req 8.5).
- **Smooth scroll with reduced motion**: native `scrollIntoView({ behavior })` where `behavior` resolves to `'auto'` (instant) under reduced motion and `'smooth'` otherwise (Req 13.2). Durations are validated against the 300–800ms / ≤600ms windows via a controlled tween rather than relying on the browser's uncontrolled smooth-scroll timing.

## Architecture

The application is a layered SPA. The key architectural decision is a strict separation between **pure logic** (framework-agnostic, fully unit/property-testable) and **rendering** (React components + Three.js scenes), so that correctness can be verified without a DOM or GPU.

```mermaid
graph TD
    subgraph Client
        A[App Shell] --> B[Capability + Environment Providers]
        B --> C[Theme Provider]
        B --> D[Motion Provider]
        B --> E[Render Mode Provider WebGL/Fallback]
        A --> F[Navigation Bar]
        A --> G[Section Container]
        G --> H[Hero Section]
        G --> I[About Section]
        G --> J[Skills Section conditional]
        G --> K[Projects Section]
        G --> L[Experience Timeline]
        G --> M[Contact Section]
        H --> N[Three.js Scene Manager]
        J --> N
        K --> N
        N --> O[Particle System]
        H -.fallback.-> P[CSS Fallback Layout]
    end
    subgraph PureLogic[Pure Logic Layer - testable]
        Q[particle scaling]
        R[hero rotation clamp]
        S[email + form validation]
        T[timeline sort]
        U[active-section resolver]
        V[project link resolver]
        W[theme resolver]
    end
    M --> X[Contact API client]
    X --> Y[Serverless Function]
    Y --> Z[Email Service API]
    B -.reads.-> Q
    H -.uses.-> R
    M -.uses.-> S
    L -.uses.-> T
    F -.uses.-> U
    K -.uses.-> V
    C -.uses.-> W
```

### Layered Responsibilities

1. **Environment/Capability layer** — Detects WebGL support, GPU class, CPU cores, viewport width, `prefers-color-scheme`, and `prefers-reduced-motion`. Exposes reactive values through React context so any consumer re-renders on change.
2. **Pure logic layer** — Stateless functions (no DOM, no Three.js) covering particle scaling, rotation clamping, validation, sorting, active-section resolution, link resolution, and theme resolution. This is the primary target of property-based tests.
3. **Scene layer** — A `SceneManager` abstraction wrapping R3F canvases. Owns the render loop, registers disposables, pauses on `visibilitychange`, and resizes on viewport change. One canvas per visual section, each created lazily and disposed when unmounted.
4. **Presentation layer** — React components for each Section plus Navigation, Loading Screen, and Theme toggle. Each visual Section has a WebGL variant and a CSS Fallback variant selected by the Render Mode Provider.
5. **Integration layer** — Contact API client and serverless email relay.

### Render Loop & Lifecycle Strategy

A single shared animation driver (via R3F's `useFrame` within each canvas, gated by a global "running" flag) ensures:
- Loops pause when `document.visibilityState === 'hidden'` and resume on `visible` (Req 10.6, 10.7).
- A rolling FPS sampler (1-second window) feeds an adaptive quality controller that can reduce particle effects if the floor is threatened (Req 2.2).
- On unmount or page unload, every registered geometry, material, texture, and renderer is disposed (Req 10.4, 10.5).

## Components and Interfaces

### Environment & Providers

```typescript
interface DeviceCapability {
  logicalCores: number;          // navigator.hardwareConcurrency (fallback 4)
  hasDedicatedGpu: boolean;      // heuristic from UNMASKED_RENDERER_WEBGL
  webglSupported: boolean;
}

interface EnvironmentState {
  capability: DeviceCapability;
  viewportWidth: number;         // reactive
  prefersReducedMotion: boolean; // reactive (matchMedia change)
  prefersColorScheme: 'light' | 'dark';
}

type RenderMode = 'webgl' | 'fallback';
```

### Scene Manager

```typescript
interface Disposable { dispose(): void; }

interface SceneManager {
  register(resource: Disposable): void;   // tracked for cleanup
  disposeAll(): void;                      // Req 10.4, 10.5
  setRunning(running: boolean): void;      // Req 10.6, 10.7
  onFrame(cb: (deltaMs: number) => void): () => void;
  getRollingFps(): number;                 // 1s rolling average (Req 2.2)
}
```

### Navigation

```typescript
interface NavLink { id: SectionId; label: string; visible: boolean; }

// Pure: choose active link from section top-edge offsets relative to viewport top.
function resolveActiveSection(
  sections: { id: SectionId; top: number }[],
  viewportTop: number,
  previousActive: SectionId
): SectionId;                              // Req 8.3
```

The Navigation Bar is fixed (Req 8.1), collapses below 768px into a hamburger (Req 8.5), and its mobile overlay is a focus-trapped panel closeable via link tap, outside tap, or Escape (Req 8.6, 8.7).

### Hero Section

```typescript
// Pure: map pointer horizontal offset to a clamped Y rotation in radians.
function computeHeroYRotation(
  pointerX: number, viewportCenterX: number, viewportWidth: number
): number;                                  // clamp to ±15° (Req 1.2)
```

Hero renders an HTML overlay (name, title incl. "Full-Stack Software Engineer", CTA) above the canvas (Req 1.3). CTA smooth-scrolls to Projects within 300–800ms (Req 1.4).

### Loading Screen

Displays an animated progress indicator updating ≥10 Hz and blocks interaction (Req 1.5). On completion, fades out over 300ms with a 500ms hard cap (Req 1.6). A 10-second global timeout forces removal and falls back for unloaded assets (Req 1.7).

### Particle System

```typescript
// Pure: device-scaled particle count.
function resolveParticleCount(logicalCores: number): number; // Req 2.1

// Pure: clamp interaction displacement magnitude to <= 80px.
function clampDisplacement(dx: number, dy: number, maxPx: number): { dx: number; dy: number }; // Req 2.3
```

### Skills Visualization

```typescript
interface SkillNode { id: string; name: string; category: SkillCategory; proficiency: number; } // 0..100
type SkillCategory = 'Frontend' | 'Backend' | 'DevOps' | 'Databases';

// Section visibility decision (Req 3.1)
function shouldRenderSkills(nodes: SkillNode[]): boolean;     // false => hide + drop nav link
function groupByCategory(nodes: SkillNode[]): Record<SkillCategory, SkillNode[]>;
```

Hover/focus shows a tooltip (name + proficiency) within 100ms (Req 3.2); category click/Enter/Space focuses or unfocuses a group (Req 3.3, 3.6); pointer-leave returns to default rotation within 1000ms (Req 3.5).

### Projects Showcase

```typescript
type ProjectLinkState =
  | { kind: 'both'; demoUrl: string; repoUrl: string }
  | { kind: 'repo-only'; repoUrl: string }
  | { kind: 'demo-only'; demoUrl: string }
  | { kind: 'none' };                       // placeholder label (Req 4.5)

function resolveProjectLinks(demoUrl: string | null, repoUrl: string | null): ProjectLinkState;
```

Cards tilt on hover (Req 4.2), open links in new tabs (Req 4.3, 4.4), and support full keyboard navigation with visible focus (Req 4.6).

### Experience Timeline

```typescript
interface TimelineEntry {
  id: string; kind: 'work' | 'education';
  title: string; organization: string;
  startDate: string;     // ISO yyyy-mm or yyyy-mm-dd
  endDate: string | null; // null => present
  description: string;
  details: string[];     // technologies/achievements
}

function sortTimeline(entries: TimelineEntry[]): TimelineEntry[]; // reverse chronological (Req 5.1)
```

Entries animate in on scroll within 400ms (Req 5.2), expand/collapse on click or Enter/Space (Req 5.3, 5.4, 5.7), and accordion behavior collapses a previously expanded entry (Req 5.6).

### Contact Form

```typescript
interface ContactInput { name: string; email: string; message: string; honeypot: string; }
interface ValidationResult { valid: boolean; errors: Partial<Record<'name'|'email'|'message', string>>; }

function validateContact(input: ContactInput): ValidationResult; // Req 7.1, 7.2, 7.3, 7.7
function isCooldownActive(lastSubmitMs: number, nowMs: number, cooldownMs: number): boolean; // Req 7.7
```

Submission disables the button, shows a loader, posts to the serverless relay, and confirms within 5s (Req 7.4); errors preserve field values and allow resubmit (Req 7.5); success resets fields (Req 7.6) and starts a ≥30s cooldown with a honeypot anti-spam check (Req 7.7).

### Theme

```typescript
function resolveInitialTheme(
  stored: 'light' | 'dark' | null,
  systemPreference: 'light' | 'dark'
): 'light' | 'dark';                        // Req 12.1, 12.4, 12.5
```

Toggling swaps `data-theme` and updates tokens + scene lighting within 16ms (Req 12.3); preference persists to localStorage when available (Req 12.4) and degrades silently when not (Req 12.5).

## Data Models

```typescript
interface PortfolioData {
  profile: {
    name: string;
    title: string;              // includes "Full-Stack Software Engineer"
    bio: string;                // >= 50 words (Req 6.1)
    profileImage: { src: string; alt: string }; // alt non-empty, names developer (Req 6.2)
    links: { github: string; linkedin: string; resumeUrl: string; resumeFilename: string };
  };
  skills: SkillNode[];          // may be empty => Skills Section hidden (Req 3.1)
  projects: Project[];          // >= 3 (Req 4.1)
  timeline: TimelineEntry[];    // >= 1 work + >= 1 education (Req 5.5)
}

interface Project {
  id: string;
  title: string;
  description: string;
  techTags: string[];
  demoUrl: string | null;
  repoUrl: string | null;
}
```

Content is statically authored (typed data module bundled at build time); only the contact submission is dynamic. This keeps the site fast (Req 10.1) and content edits type-checked against the models above.

### Contact Relay Contract

```typescript
// POST /api/contact
interface ContactRequest { name: string; email: string; message: string; honeypot: string; }
interface ContactResponse { ok: boolean; error?: string; }
// 200 {ok:true} | 4xx validation | 5xx upstream/email failure
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

These properties target the **pure logic layer** described in the Architecture section. Rendering, timing, async I/O, performance, and accessibility-audit criteria are intentionally excluded from property-based testing and are covered by unit, integration, and end-to-end tests (see Testing Strategy). After reflection, overlapping criteria were consolidated so that each property below provides unique validation value.

### Property 1: Hero rotation is clamped and proportional

*For any* pointer X position, viewport center, and viewport width, `computeHeroYRotation` SHALL return a rotation in the range [−15°, +15°], SHALL be 0 when the pointer is at the viewport center, and SHALL be monotonic with respect to the pointer's horizontal offset from center.

**Validates: Requirements 1.2**

### Property 2: Particle count respects device tiers and the hard cap

*For any* logical CPU core count (including 0, boundary values 2/3/7/8, and very large values), `resolveParticleCount` SHALL return at least 500 for ≤2 cores, at least 1500 for 3–7 cores, at least 3000 for ≥8 cores, and SHALL never exceed 3000.

**Validates: Requirements 2.1**

### Property 3: Interaction displacement magnitude is bounded

*For any* displacement vector (dx, dy), `clampDisplacement` SHALL return a vector whose magnitude is no greater than 80px and whose direction is preserved (collinear with the input) whenever the input magnitude is non-zero.

**Validates: Requirements 2.3**

### Property 4: Navigation model reflects visible sections

*For any* portfolio data, the derived navigation model SHALL list links for exactly the visible Sections in the canonical order (Hero, About, Skills, Projects, Experience, Contact), SHALL include the Skills link if and only if at least one skill node is defined, and the Skills Section's visibility flag SHALL equal the presence of the Skills link.

**Validates: Requirements 3.1, 8.4**

### Property 5: Skill category focus toggle is its own inverse

*For any* skill category group and any starting focus state, dispatching the same focus-toggle action twice (whether originated by pointer click or by Enter/Space keyboard activation) SHALL return the visualization to its starting focus state, and a single toggle from the default view SHALL isolate exactly the targeted group.

**Validates: Requirements 3.3, 3.6**

### Property 6: Timeline accordion keeps at most one entry expanded

*For any* sequence of expand/collapse actions (from pointer or keyboard) applied to any set of timeline entries, the accordion reducer SHALL leave at most one entry expanded at any time, and expanding an entry then toggling it again SHALL return to a fully collapsed state.

**Validates: Requirements 5.4, 5.6, 5.7**

### Property 7: Timeline is ordered reverse-chronologically

*For any* list of timeline entries, `sortTimeline` SHALL produce a permutation of the input whose effective dates are non-increasing, treating a null end date (present) as the most recent.

**Validates: Requirements 5.1**

### Property 8: Project link resolution is exhaustive and correct

*For any* pair of (demoUrl, repoUrl) values — including null, empty, and whitespace-only strings — `resolveProjectLinks` SHALL expose the demo link if and only if a non-empty demo URL is present, expose the repository link if and only if a non-empty repository URL is present, and yield the no-links placeholder state if and only if both are absent.

**Validates: Requirements 4.5**

### Property 9: Contact validation accepts only well-formed input

*For any* contact input, `validateContact` SHALL report an error for each required field (name, email, message) that is empty or whitespace-only, SHALL report an error for any field exceeding its maximum length (name 100, email 254, message 2000), SHALL report an email error for any email not matching `[local]@[domain].[tld]`, SHALL reject (mark invalid) any submission whose honeypot field is non-empty, and SHALL report `valid: true` if and only if all required fields are present, within length, the email is well-formed, and the honeypot is empty.

**Validates: Requirements 7.1, 7.2, 7.3, 7.7**

### Property 10: Submission cooldown is enforced for the full window

*For any* last-submit timestamp and current time, `isCooldownActive` SHALL return true if and only if the elapsed time is less than the cooldown window (at least 30 seconds).

**Validates: Requirements 7.7**

### Property 11: Active section resolution picks the nearest top edge or retains the previous

*For any* set of section top-edge offsets, viewport top position, and previously active section, `resolveActiveSection` SHALL select the section whose top edge is closest to the top of the viewport when at least one section edge is within the viewport, and SHALL otherwise return the previously active section.

**Validates: Requirements 8.3**

### Property 12: Theme resolution prefers stored value over system

*For any* stored preference in {`light`, `dark`, `null`} and any system preference in {`light`, `dark`}, `resolveInitialTheme` SHALL return the stored preference when present and the system preference when the stored value is null (the case used when localStorage is unavailable).

**Validates: Requirements 12.1, 12.4, 12.5**

### Property 13: Resource disposal is complete and idempotent

*For any* set of registered Three.js disposables, calling `disposeAll` (on canvas unmount or page unload) SHALL invoke `dispose` exactly once on every registered resource and leave zero live tracked resources, regardless of registration order.

**Validates: Requirements 10.4, 10.5**

## Error Handling

| Scenario | Detection | Handling | Requirement |
|---|---|---|---|
| WebGL unsupported at init | Context probe fails on startup | Select Fallback render mode before first paint; render all sections with CSS layout | 9.1 |
| WebGL context lost at runtime | R3F `contextlost` / thrown error in render loop | Catch, `console.error` the cause, switch Render Mode to `fallback`, keep app interactive, no uncaught exception | 9.2 |
| Asset load exceeds 10s | Global load timer | Remove Loading Screen, show ready sections, fallback-render assets that failed | 1.7 |
| Fade-out stalls | 500ms cap timer after load completes | Force-remove overlay | 1.6 |
| Résumé PDF missing / download fails | Failed fetch/HEAD or download error | Show inline error message that the résumé could not be downloaded | 6.5 |
| Contact API returns error | Non-2xx response or network failure | Show descriptive error, preserve entered field values, re-enable submit for retry | 7.5 |
| Honeypot filled / cooldown active | Pure validation + cooldown check | Silently reject honeypot submissions; block resubmit during cooldown with a visible cooldown state | 7.7 |
| localStorage unavailable | try/catch around access | Fall back to system color scheme, no visitor-facing error | 12.5 |
| Reduced-motion / color-scheme / width changes | `matchMedia` `change` listeners | Apply new behavior reactively without reload | 12.x, 13.3 |

All Three.js render-loop code runs inside guarded boundaries so a GPU/runtime fault degrades to fallback rather than crashing the page. React error boundaries wrap each Section so a failure in one visual section cannot blank the whole portfolio.

## Testing Strategy

The portfolio mixes pure logic (ideal for property-based testing) with rendering, timing, async, and accessibility concerns (better served by example, integration, and E2E tests). The strategy uses all four layers.

### Property-Based Tests (fast-check + Vitest)

- Library: **fast-check** with Vitest. Property tests are NOT hand-rolled.
- Each of the 13 correctness properties above is implemented as a **single** property-based test running a **minimum of 100 iterations**.
- Each test is tagged with a comment referencing its design property in the format:
  `// Feature: interactive-developer-portfolio, Property {number}: {property_text}`
- Targets: `computeHeroYRotation`, `resolveParticleCount`, `clampDisplacement`, navigation-model derivation, skill focus reducer, accordion reducer, `sortTimeline`, `resolveProjectLinks`, `validateContact`, `isCooldownActive`, `resolveActiveSection`, `resolveInitialTheme`, and the `SceneManager` disposal registry (with mock disposables).

### Unit & Example Tests (Vitest + React Testing Library)

- Content/data validation: bio ≥50 words (6.1), profile alt names developer (6.2), ≥3 project cards with required fields (4.1), ≥10 skills spanning frontend+backend (3.4), ≥1 work + ≥1 education entry (5.5), three labeled About links (6.3).
- Presence/interaction: hero overlay content incl. "Full-Stack Software Engineer" (1.3), tooltip content on hover/focus (3.2), link `target=_blank`/`rel` (4.3, 4.4, 6.6), résumé download attribute (6.4), theme toggle label reflects state (12.2).
- Timing with fake timers: loader cadence ≥10Hz and interaction blocking (1.5), fade-out + 500ms cap (1.6), CTA/nav scroll duration windows and instant-under-reduced-motion (1.4, 8.2, 13.2), entrance ≤400ms (5.2), skills return ≤1000ms (3.5), theme/scene update within a frame (12.3), canvas resize within one frame (10.2).
- State edges: visibility pause/resume round trip (10.6, 10.7), reduced-motion disables hero/skills/timeline animations (13.1, 2.4) and applies live on change (13.3), accordion render of expanded detail (5.3).
- Error edges: résumé failure message (6.5), contact API error preserves values (7.5), success resets fields (7.6), WebGL context-loss → fallback with no throw (9.2), 10s load timeout (1.7), localStorage throwing → system default no error (12.5).

### Integration Tests

- Contact flow against a mocked email relay: valid submit disables button, shows loader, confirms within 5s (7.4); error path (7.5).
- Fallback parity: with WebGL disabled, all content, navigation, and a working contact form render (9.1, 9.3, 9.4).

### End-to-End & Accessibility Tests (Playwright + axe-core)

- Keyboard parity flows: skills nodes/groups (3.6), project cards + Enter activation (4.6), timeline entries (5.7), mobile overlay focus trap/open/close/Escape (8.6, 8.7), global tab order matches reading order (11.3).
- Responsive: usable 320px–2560px with no horizontal scrollbar, nothing clipped/unreachable (10.3); hamburger boundary at 768px (8.5); nav fixed on scroll (8.1).
- Accessibility audits: axe scans for ARIA labels on interactive/canvas elements (11.2, 11.4), WCAG AA contrast for token pairs in both themes (11.1), focus-indicator contrast ≥3:1 (11.6), non-color state cues (11.5).

### Performance Tests (CI)

- Continuous FPS sampling of the 1-second rolling average against the dGPU/non-dGPU floors on representative hardware (2.2).
- Lighthouse run on the production build asserting ≥80 desktop / ≥70 mobile (10.1).

These are integration/environment checks by nature — they verify real GPU and bundle behavior, not input-varying logic, so they are deliberately outside the property-based suite.
