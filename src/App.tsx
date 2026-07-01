/**
 * App shell — composes the provider layers and mounts Navigation, the
 * Loading Screen, the Theme toggle, and every Section in canonical order.
 * See design.md "Architecture" (Mermaid diagram: App Shell -> Capability +
 * Environment Providers -> Theme/Motion/RenderMode Providers -> Navigation
 * + Section Container with all Sections) and Requirements 1.1, 8.1, 8.4,
 * 10.2, 13.3.
 *
 * Provider composition:
 *   <EnvironmentProviders>            (Environment -> Theme -> Motion -> RenderMode)
 *     <LoadingScreen />               (self-manages its own removal)
 *     <NavigationBar />               (fixed, Req 8.1; nav links per Req 8.4)
 *     <ThemeToggle />                 (fixed corner control, see below)
 *     <main>
 *       <HeroSection />
 *       <AboutSection />
 *       <SkillsSection />             (renders null when there are no skills, Req 3.1)
 *       <ProjectsSection />
 *       <ExperienceTimeline />
 *       <ContactForm />
 *     </main>
 *
 * Each Section import above is that Section's *default* export, which is
 * already wrapped in a `SectionErrorBoundary` (task 14.2) — a render fault
 * in one Section cannot blank the rest of the page (Req 9.2).
 *
 * Reactivity to motion/theme/width changes (Req 13.3) requires no extra
 * wiring here: `EnvironmentProvider` listens for `matchMedia` `change`
 * events and window `resize`, and every consumer (`NavigationBar`,
 * `ThemeToggle`, each Section) re-renders via context when those values
 * change.
 *
 * Loading state (Req 1.5-1.7): there is no asset-preloading mechanism yet
 * elsewhere in the codebase (no image/font preloader has been built), so
 * `isAppLoading` is a placeholder signal that flips to `false` shortly
 * after mount (a `requestAnimationFrame` tick, letting first layout
 * settle) rather than waiting on any real asset promise. `LoadingScreen`
 * itself already implements the full 300ms fade / 500ms hard-cap / 10s
 * global-timeout behavior — this is just the hook point a future
 * real asset-preloading task should replace with an actual load signal.
 *
 * Theme toggle placement: `NavigationBar` renders its own `<nav>` markup
 * (task 13.1) with no child slot for extra controls, and modifying it to
 * accept one would risk that already-tested component. The lowest-risk
 * placement is a small `position: fixed` wrapper rendered as a sibling of
 * the nav, in the opposite top corner, so it never overlaps the nav's own
 * links/hamburger at any viewport width.
 *
 * Shared SceneManager (Req 10.2, 10.6, 10.7): the design's Architecture
 * diagram shows one "Three.js Scene Manager" node shared by the Hero,
 * Skills, and Projects sections. Today those sections each own their own
 * R3F `<Canvas>` and let R3F manage its own internal frame loop; routing
 * every canvas's frame loop through one shared `SceneManager` instance
 * would mean refactoring each Section's internals (HeroMesh's pointer-driven
 * rotation, the Skills ambient rotation, etc.) to subscribe to an injected
 * manager instead of `useFrame` — a much larger, riskier change to already
 *-tested components than this task's scope. The pragmatic middle ground
 * taken here: instantiate exactly one `SceneManager` at the App level via
 * `useMemo`, and `destroy()` it on unmount. This gives the app a single
 * shared instance of the visibility-pause/resize-coalescing infrastructure
 * described in the design (Req 10.2, 10.6, 10.7) without forcing a deep
 * refactor of working, tested Sections — R3F's own per-canvas loop already
 * reasonably pauses/throttles off-screen or hidden canvases. A later task
 * can route individual Sections' `useFrame` callbacks through this shared
 * manager's `onFrame`/`onResize` if deeper centralization becomes
 * necessary.
 *
 * Test-only SceneManager registry (Req 2.2, task 16.3): Playwright cannot
 * reach into React component state, but it needs a way to read
 * `SceneManager.getRollingFps()` from `e2e/performance.spec.ts` to verify
 * the continuous-FPS floor. Rather than always exposing internals on
 * `window` (a real production risk), the hook below is a no-op unless the
 * test harness has already set `window.__ENABLE_SCENE_MANAGER_DEBUG_HOOK__
 * = true` via `page.addInitScript` *before* the page's own scripts run —
 * see `e2e/performance.spec.ts` for the opt-in. On a normal visitor's page
 * load that flag is never set, so `window.__sceneManagers` is never
 * created and nothing is exposed.
 */

import { useEffect, useMemo, useState } from 'react';
import { EnvironmentProviders } from '@env/index';
import { createSceneManager } from '@scene/SceneManager';
import { LoadingScreen } from '@components/LoadingScreen';
import NavigationBar from '@components/NavigationBar';
import { ThemeToggle } from '@components/ThemeToggle';
import HeroSection from '@components/HeroSection';
import AboutSection from '@components/AboutSection';
import SkillsSection from '@components/SkillsSection';
import ProjectsSection from '@components/ProjectsSection';
import ExperienceTimeline from '@components/ExperienceTimeline';
import ContactForm from '@components/ContactForm';

export function App(): JSX.Element {
  const [isAppLoading, setIsAppLoading] = useState(true);

  // Placeholder load signal (see module docs above): flips off shortly
  // after mount rather than tracking real asset promises, since no
  // asset-preloading mechanism exists yet elsewhere in the codebase.
  useEffect(() => {
    const handle = requestAnimationFrame(() => setIsAppLoading(false));
    return () => cancelAnimationFrame(handle);
  }, []);

  // One shared SceneManager instance for the app's lifetime (Req 10.2,
  // 10.6, 10.7) — see module docs above for why individual Canvases still
  // manage their own R3F frame loops rather than being refactored onto
  // this instance's `onFrame`.
  const sceneManager = useMemo(() => createSceneManager(), []);
  useEffect(() => () => sceneManager.destroy(), [sceneManager]);

  // Test-only opt-in hook (see module docs above): only touches `window`
  // when the E2E harness has explicitly requested it, so no production
  // page load is affected.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.__ENABLE_SCENE_MANAGER_DEBUG_HOOK__) {
      return;
    }
    window.__sceneManagers ??= [];
    window.__sceneManagers.push(sceneManager);
    return () => {
      const index = window.__sceneManagers?.indexOf(sceneManager) ?? -1;
      if (index >= 0) {
        window.__sceneManagers?.splice(index, 1);
      }
    };
  }, [sceneManager]);

  return (
    <EnvironmentProviders>
      <LoadingScreen
        isLoading={isAppLoading}
        onDismissed={() => {
          /* Overlay fully removed; nothing else to do yet. */
        }}
        onTimeout={() => {
          // Req 1.7: the 10s global timeout fired while still "loading".
          // With no real asset promises today, this just ensures the
          // overlay doesn't block interaction indefinitely.
          setIsAppLoading(false);
        }}
      />
      <NavigationBar />
      <div className="app-theme-toggle">
        <ThemeToggle />
      </div>
      <main>
        <HeroSection />
        <AboutSection />
        <SkillsSection />
        <ProjectsSection />
        <ExperienceTimeline />
        <ContactForm />
      </main>
    </EnvironmentProviders>
  );
}

export default App;
