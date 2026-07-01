/**
 * Unit tests for `RenderModeProvider` context-loss -> fallback switching.
 *
 * Validates: Requirements 9.2.
 * Design: Error Handling ("WebGL context lost at runtime" -> switch Render
 * Mode to `fallback`, keep app interactive, no uncaught exception).
 */

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DeviceCapability } from '@/types';
import { EnvironmentProvider } from './EnvironmentContext';
import { RenderModeProvider, useRenderMode } from './RenderModeContext';

// `EnvironmentProvider` sources `capability` from `getDeviceCapability()`
// (memoized, real WebGL probing). Mock it so tests can deterministically
// control `webglSupported` without depending on the jsdom WebGL probe.
vi.mock('./deviceCapability', () => ({
  getDeviceCapability: vi.fn(
    (): DeviceCapability => ({
      logicalCores: 4,
      hasDedicatedGpu: false,
      webglSupported: true,
    }),
  ),
}));

import { getDeviceCapability } from './deviceCapability';

function renderRenderMode() {
  return renderHook(() => useRenderMode(), {
    wrapper: ({ children }) => (
      <EnvironmentProvider>
        <RenderModeProvider>{children}</RenderModeProvider>
      </EnvironmentProvider>
    ),
  });
}

describe('RenderModeProvider context-loss -> fallback switch (Req 9.2)', () => {
  afterEach(() => {
    vi.mocked(getDeviceCapability).mockReturnValue({
      logicalCores: 4,
      hasDedicatedGpu: false,
      webglSupported: true,
    });
  });

  it('starts in webgl mode when the device supports WebGL', () => {
    const { result } = renderRenderMode();
    expect(result.current.renderMode).toBe('webgl');
  });

  it('starts in fallback mode when the device does not support WebGL (Req 9.1)', () => {
    vi.mocked(getDeviceCapability).mockReturnValue({
      logicalCores: 4,
      hasDedicatedGpu: false,
      webglSupported: false,
    });

    const { result } = renderRenderMode();
    expect(result.current.renderMode).toBe('fallback');
  });

  it('switches from webgl to fallback when reportContextLoss is called, without throwing', () => {
    const { result } = renderRenderMode();
    expect(result.current.renderMode).toBe('webgl');

    expect(() => {
      act(() => {
        result.current.reportContextLoss();
      });
    }).not.toThrow();

    expect(result.current.renderMode).toBe('fallback');
  });

  it('is idempotent: a second reportContextLoss call stays in fallback and does not throw', () => {
    const { result } = renderRenderMode();

    act(() => {
      result.current.reportContextLoss();
    });
    expect(result.current.renderMode).toBe('fallback');

    expect(() => {
      act(() => {
        result.current.reportContextLoss();
      });
    }).not.toThrow();

    expect(result.current.renderMode).toBe('fallback');
  });
});
