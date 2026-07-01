/**
 * Sanity tests for `SectionErrorBoundary` (Req 9.2): a thrown error in a
 * child during render is caught, logged to the console, and replaced with a
 * fallback UI instead of crashing the test/app.
 */

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SectionErrorBoundary } from './SectionErrorBoundary';

function Bomb(): JSX.Element {
  throw new Error('boom');
}

describe('SectionErrorBoundary (Req 9.2)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the default fallback and logs the error when a child throws', () => {
    const consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <SectionErrorBoundary>
        <Bomb />
      </SectionErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('This section failed to load.');
    expect(consoleErrorSpy).toHaveBeenCalled();
  });

  it('renders a custom fallback when provided', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});

    render(
      <SectionErrorBoundary fallback={<div role="alert">Custom fallback</div>}>
        <Bomb />
      </SectionErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Custom fallback');
  });

  it('renders children normally when nothing throws', () => {
    render(
      <SectionErrorBoundary>
        <div>All good</div>
      </SectionErrorBoundary>,
    );

    expect(screen.getByText('All good')).toBeInTheDocument();
  });
});
