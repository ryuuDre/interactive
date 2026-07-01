/**
 * Unit/timing tests for `LoadingScreen`.
 *
 * Validates: Requirements 1.5, 1.6, 1.7.
 *
 * Uses fake timers throughout to deterministically control the fade-out
 * (300ms), hard cap (500ms), and global timeout (10s) without waiting in
 * real time.
 */

import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FADE_HARD_CAP_MS,
  FADE_OUT_DURATION_MS,
  GLOBAL_TIMEOUT_MS,
  LoadingScreen,
} from './LoadingScreen';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('LoadingScreen overlay + blocking (Req 1.5)', () => {
  it('renders an alert overlay with aria-busy and a spinner while loading', () => {
    render(<LoadingScreen isLoading />);

    const overlay = screen.getByRole('alert');
    expect(overlay).toHaveAttribute('aria-busy', 'true');
    expect(overlay.querySelector('[aria-hidden="true"]')).toBeInTheDocument();
  });
});

describe('LoadingScreen fade-out and hard cap (Req 1.6)', () => {
  it('calls onDismissed after the 300ms fade-out once isLoading becomes false', () => {
    const onDismissed = vi.fn();
    const { rerender } = render(
      <LoadingScreen isLoading onDismissed={onDismissed} />,
    );

    rerender(<LoadingScreen isLoading={false} onDismissed={onDismissed} />);
    expect(onDismissed).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(FADE_OUT_DURATION_MS);
    });
    expect(onDismissed).toHaveBeenCalledTimes(1);
  });

  it('force-dismisses by the 500ms hard cap even if the fade path is delayed', () => {
    const onDismissed = vi.fn();
    const { rerender } = render(
      <LoadingScreen isLoading onDismissed={onDismissed} />,
    );

    rerender(<LoadingScreen isLoading={false} onDismissed={onDismissed} />);

    act(() => {
      vi.advanceTimersByTime(FADE_HARD_CAP_MS);
    });
    expect(onDismissed).toHaveBeenCalledTimes(1);
  });

  it('calls onDismissed exactly once even though both timers are scheduled', () => {
    const onDismissed = vi.fn();
    const { rerender } = render(
      <LoadingScreen isLoading onDismissed={onDismissed} />,
    );

    rerender(<LoadingScreen isLoading={false} onDismissed={onDismissed} />);

    act(() => {
      vi.advanceTimersByTime(FADE_HARD_CAP_MS + 1000);
    });
    expect(onDismissed).toHaveBeenCalledTimes(1);
  });
});

describe('LoadingScreen global timeout (Req 1.7)', () => {
  it('calls onTimeout and onDismissed after 10s if still loading', () => {
    const onDismissed = vi.fn();
    const onTimeout = vi.fn();
    render(<LoadingScreen isLoading onDismissed={onDismissed} onTimeout={onTimeout} />);

    act(() => {
      vi.advanceTimersByTime(GLOBAL_TIMEOUT_MS);
    });

    expect(onTimeout).toHaveBeenCalledTimes(1);
    expect(onDismissed).toHaveBeenCalledTimes(1);
  });
});
