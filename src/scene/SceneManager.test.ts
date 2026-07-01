import fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSceneManager, type SceneManager } from './SceneManager';

/**
 * Unit tests for the SceneManager render-loop lifecycle:
 * - Pausing/resuming the frame loop in response to `document.visibilitychange`.
 * - Coalescing bursts of `window.resize` events into a single `onResize`
 *   dispatch within one animation frame.
 *
 * Validates: Requirements 10.2, 10.6, 10.7
 * Design: Render Loop & Lifecycle Strategy / Scene Manager
 */
describe('SceneManager render-loop lifecycle', () => {
  let manager: SceneManager | null = null;
  const originalVisibilityDescriptor = Object.getOwnPropertyDescriptor(
    document,
    'visibilityState'
  );

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'],
    });
  });

  afterEach(() => {
    manager?.destroy();
    manager = null;

    if (originalVisibilityDescriptor) {
      Object.defineProperty(document, 'visibilityState', originalVisibilityDescriptor);
    }

    vi.useRealTimers();
  });

  /** Override the read-only `document.visibilityState` getter and dispatch the change event. */
  function setVisibilityState(state: DocumentVisibilityState): void {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => state,
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }

  it('pauses the frame loop when the tab is hidden, and resumes it when visible again (Req 10.6, 10.7)', () => {
    manager = createSceneManager();
    const onFrameSpy = vi.fn();
    manager.onFrame(onFrameSpy);

    // Advance a few frames while visible: the loop should be running and
    // ticking the frame callback.
    vi.advanceTimersByTime(50);
    expect(manager.isRunning()).toBe(true);
    expect(onFrameSpy).toHaveBeenCalled();

    // Tab becomes hidden -> loop must pause immediately.
    setVisibilityState('hidden');
    expect(manager.isRunning()).toBe(false);

    onFrameSpy.mockClear();
    vi.advanceTimersByTime(200);
    expect(onFrameSpy).not.toHaveBeenCalled();
    expect(manager.isRunning()).toBe(false);

    // Tab becomes visible again -> loop must resume.
    setVisibilityState('visible');
    expect(manager.isRunning()).toBe(true);

    vi.advanceTimersByTime(50);
    expect(onFrameSpy).toHaveBeenCalled();
  });

  it('round-trips pause/resume across multiple hidden<->visible transitions (Req 10.6, 10.7)', () => {
    manager = createSceneManager();
    const onFrameSpy = vi.fn();
    manager.onFrame(onFrameSpy);

    for (let i = 0; i < 3; i += 1) {
      setVisibilityState('hidden');
      expect(manager.isRunning()).toBe(false);

      onFrameSpy.mockClear();
      vi.advanceTimersByTime(100);
      expect(onFrameSpy).not.toHaveBeenCalled();

      setVisibilityState('visible');
      expect(manager.isRunning()).toBe(true);

      onFrameSpy.mockClear();
      vi.advanceTimersByTime(50);
      expect(onFrameSpy).toHaveBeenCalled();
    }
  });

  it('resizes canvases within one animation frame and coalesces bursts into a single dispatch (Req 10.2)', () => {
    manager = createSceneManager();
    const onResizeSpy = vi.fn();
    manager.onResize(onResizeSpy);

    // A burst of resize events fired synchronously (as a drag-resize would
    // produce) must not each trigger their own dispatch.
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));

    // Nothing should fire before the next animation frame runs.
    expect(onResizeSpy).not.toHaveBeenCalled();

    // Advance exactly one animation frame worth of time.
    vi.advanceTimersByTime(20);

    expect(onResizeSpy).toHaveBeenCalledTimes(1);
    expect(onResizeSpy).toHaveBeenCalledWith(window.innerWidth, window.innerHeight);
  });

  it('schedules a fresh dispatch for a subsequent resize burst after the previous one settled (Req 10.2)', () => {
    manager = createSceneManager();
    const onResizeSpy = vi.fn();
    manager.onResize(onResizeSpy);

    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(20);
    expect(onResizeSpy).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
    vi.advanceTimersByTime(20);
    expect(onResizeSpy).toHaveBeenCalledTimes(2);
  });
});

// Feature: interactive-developer-portfolio, Property 13: Resource disposal is complete and idempotent
describe('SceneManager disposal registry', () => {
  let disposalManager: SceneManager | null = null;

  afterEach(() => {
    // Tear down the manager's own internal listeners/loop after every test
    // (including each fast-check iteration) so no rAF handles or
    // visibilitychange/resize listeners leak across test runs. destroy()
    // does not dispose registered resources — that is asserted separately.
    disposalManager?.destroy();
    disposalManager = null;
  });

  it('disposes every registered resource exactly once, in any registration order, and leaves zero live resources', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 20 }), fc.boolean(), (count, reverseOrder) => {
        // Fresh manager per iteration: register() mutates a Set living
        // inside the manager, so state must not leak between runs.
        disposalManager?.destroy();
        disposalManager = createSceneManager();

        // Build fresh mock disposables imperatively inside the property
        // callback (arbitraries themselves stay pure).
        const mocks = Array.from({ length: count }, () => ({ dispose: vi.fn() }));

        // Registration order shouldn't matter for the invariant — flip it
        // on a coin flip drawn from the arbitrary itself.
        const registrationOrder = reverseOrder ? [...mocks].reverse() : mocks;
        registrationOrder.forEach((mock) => disposalManager!.register(mock));

        // First disposeAll: every mock's dispose must fire exactly once.
        disposalManager.disposeAll();
        mocks.forEach((mock) => {
          expect(mock.dispose).toHaveBeenCalledTimes(1);
        });

        // Second disposeAll (idempotency): the registry was cleared by the
        // first call, so nothing should be live to dispose again — dispose
        // call counts must remain exactly 1, proving zero live resources.
        disposalManager.disposeAll();
        mocks.forEach((mock) => {
          expect(mock.dispose).toHaveBeenCalledTimes(1);
        });
      }),
      { numRuns: 100 },
    );
  });
});
