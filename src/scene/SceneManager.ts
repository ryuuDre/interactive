/**
 * Scene Manager — owns the shared Three.js render loop lifecycle for a
 * canvas-bearing Section: a disposal registry, a running/paused gate driven
 * by page visibility, a per-frame callback bus with a 1-second rolling FPS
 * sample, and a debounced resize hook that fires within one animation frame
 * of a viewport resize.
 *
 * Framework-agnostic by design: no React or Three.js imports. Any object
 * with a `dispose(): void` method can be registered, which keeps this module
 * unit-testable with plain mock disposables.
 *
 * Validates: Requirements 10.2, 10.4, 10.5, 10.6, 10.7, 2.2
 * Design: Property 13 — Resource disposal is complete and idempotent.
 */

/** Anything that owns GPU/DOM resources that must be released exactly once. */
export interface Disposable {
  dispose(): void;
}

/** Invoked once per animation frame while the manager is running. */
export type FrameCallback = (deltaMs: number) => void;

/** Invoked after a viewport resize settles, with the new dimensions. */
export type ResizeCallback = (width: number, height: number) => void;

/** Unsubscribe function returned by `onFrame` / `onResize`. */
export type Unsubscribe = () => void;

export interface SceneManager {
  /** Track `resource` so `disposeAll` releases it later. */
  register(resource: Disposable): void;
  /**
   * Call `dispose()` exactly once on every registered resource, then clear
   * the registry. Safe to call multiple times or with resources that were
   * already disposed elsewhere — never double-disposes.
   */
  disposeAll(): void;
  /** Gate the frame loop: while `running` is false, `onFrame` callbacks do not fire. */
  setRunning(running: boolean): void;
  /** Whether the frame loop is currently running. */
  isRunning(): boolean;
  /** Subscribe to per-frame ticks (delta time in ms). Returns an unsubscribe function. */
  onFrame(cb: FrameCallback): Unsubscribe;
  /** 1-second rolling average FPS based on recent frame timings. */
  getRollingFps(): number;
  /**
   * Subscribe to viewport resize settlement (fired within one animation
   * frame of one or more `resize` events). Returns an unsubscribe function.
   */
  onResize(cb: ResizeCallback): Unsubscribe;
  /**
   * Tear down this manager's own listeners (`visibilitychange`, `resize`)
   * and stop the internal loop. Does not dispose registered resources —
   * call `disposeAll()` separately if that is also desired.
   */
  destroy(): void;
}

/** Minimal shape of the scheduler needed for the loop; swappable for tests. */
interface FrameScheduler {
  now(): number;
  request(cb: (time: number) => void): number;
  cancel(handle: number): void;
}

function resolveScheduler(): FrameScheduler {
  const hasRaf =
    typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function';
  const hasNow = typeof performance !== 'undefined' && typeof performance.now === 'function';

  return {
    now: hasNow ? () => performance.now() : () => Date.now(),
    request: hasRaf
      ? (cb) => window.requestAnimationFrame(cb)
      : (cb) => window.setTimeout(() => cb(hasNow ? performance.now() : Date.now()), 16),
    cancel: hasRaf
      ? (handle) => window.cancelAnimationFrame(handle)
      : (handle) => window.clearTimeout(handle),
  };
}

const ROLLING_WINDOW_MS = 1000;

/**
 * Create a fresh `SceneManager`. Intended to be instantiated once per
 * canvas/section (or once per test) rather than shared as a singleton.
 */
export function createSceneManager(): SceneManager {
  const scheduler = resolveScheduler();

  const resources = new Set<Disposable>();
  const frameCallbacks = new Set<FrameCallback>();
  const resizeCallbacks = new Set<ResizeCallback>();

  let running = true;
  let loopHandle: number | null = null;
  let lastTickTime: number | null = null;
  let resizeHandle: number | null = null;

  // Rolling window of recent frame deltas, each stamped with the tick time
  // it was observed at, so entries older than ROLLING_WINDOW_MS can be
  // pruned for a true 1-second rolling average.
  const recentDeltas: { time: number; delta: number }[] = [];

  function recordDelta(time: number, delta: number): void {
    if (delta > 0) {
      recentDeltas.push({ time, delta });
    }
    const cutoff = time - ROLLING_WINDOW_MS;
    while (recentDeltas.length > 0 && recentDeltas[0].time < cutoff) {
      recentDeltas.shift();
    }
  }

  function tick(time: number): void {
    loopHandle = null;

    if (lastTickTime !== null) {
      const deltaMs = time - lastTickTime;
      recordDelta(time, deltaMs);
      frameCallbacks.forEach((cb) => cb(deltaMs));
    }
    lastTickTime = time;

    if (running) {
      scheduleTick();
    }
  }

  function scheduleTick(): void {
    if (loopHandle !== null) {
      return;
    }
    loopHandle = scheduler.request(tick);
  }

  function stopTick(): void {
    if (loopHandle !== null) {
      scheduler.cancel(loopHandle);
      loopHandle = null;
    }
  }

  function handleVisibilityChange(): void {
    if (typeof document === 'undefined') {
      return;
    }
    setRunningInternal(document.visibilityState !== 'hidden');
  }

  function setRunningInternal(next: boolean): void {
    if (running === next) {
      return;
    }
    running = next;

    if (running) {
      // Drop the stale anchor so the resumed loop's first delta isn't the
      // full duration of the pause.
      lastTickTime = null;
      scheduleTick();
    } else {
      stopTick();
    }
  }

  function dispatchResize(): void {
    resizeHandle = null;
    const width = typeof window !== 'undefined' ? window.innerWidth : 0;
    const height = typeof window !== 'undefined' ? window.innerHeight : 0;
    resizeCallbacks.forEach((cb) => cb(width, height));
  }

  function handleWindowResize(): void {
    // Coalesce bursts of `resize` events into a single dispatch within the
    // next animation frame (Req 10.2).
    if (resizeHandle !== null) {
      return;
    }
    resizeHandle = scheduler.request(dispatchResize);
  }

  const hasDocument = typeof document !== 'undefined';
  const hasWindow = typeof window !== 'undefined';

  if (hasDocument) {
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  if (hasWindow) {
    window.addEventListener('resize', handleWindowResize);
  }

  // Start the loop immediately; `running` defaults to true.
  scheduleTick();

  function register(resource: Disposable): void {
    resources.add(resource);
  }

  function disposeAll(): void {
    resources.forEach((resource) => {
      try {
        resource.dispose();
      } catch (err) {
        // A faulty disposable must not prevent the others from being
        // released, nor crash the caller (page unload / unmount path).
        console.error('SceneManager: error disposing resource', err);
      }
    });
    resources.clear();
  }

  function setRunning(next: boolean): void {
    setRunningInternal(next);
  }

  function isRunning(): boolean {
    return running;
  }

  function onFrame(cb: FrameCallback): Unsubscribe {
    frameCallbacks.add(cb);
    return () => frameCallbacks.delete(cb);
  }

  function getRollingFps(): number {
    if (recentDeltas.length === 0) {
      return 0;
    }
    const totalDelta = recentDeltas.reduce((sum, entry) => sum + entry.delta, 0);
    const avgDelta = totalDelta / recentDeltas.length;
    return avgDelta > 0 ? 1000 / avgDelta : 0;
  }

  function onResize(cb: ResizeCallback): Unsubscribe {
    resizeCallbacks.add(cb);
    return () => resizeCallbacks.delete(cb);
  }

  function destroy(): void {
    stopTick();
    if (resizeHandle !== null) {
      scheduler.cancel(resizeHandle);
      resizeHandle = null;
    }
    if (hasDocument) {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    if (hasWindow) {
      window.removeEventListener('resize', handleWindowResize);
    }
    frameCallbacks.clear();
    resizeCallbacks.clear();
    recentDeltas.length = 0;
  }

  return {
    register,
    disposeAll,
    setRunning,
    isRunning,
    onFrame,
    getRollingFps,
    onResize,
    destroy,
  };
}
