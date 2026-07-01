/// <reference types="vite/client" />

// Test-only debug hook (task 16.3, Req 2.2): see `src/App.tsx` module docs.
// Only ever populated when an E2E harness opts in via `page.addInitScript`
// before the app's own scripts run — never touched during a normal visit.
interface Window {
  __ENABLE_SCENE_MANAGER_DEBUG_HOOK__?: boolean;
  __sceneManagers?: import('@scene/SceneManager').SceneManager[];
}
