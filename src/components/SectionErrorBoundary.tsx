/**
 * SectionErrorBoundary — a reusable React error boundary that wraps a single
 * Section so a rendering failure in one visual section cannot blank the
 * whole portfolio. See design "Error Handling" table (WebGL context lost /
 * render-loop fault row) and Requirement 9.2.
 *
 * React error boundaries must be class components (there is no Hooks
 * equivalent of `componentDidCatch/getDerivedStateFromError`).
 *
 * - `getDerivedStateFromError` flips internal state to `hasError: true` as
 *   soon as a descendant throws during render, so the next `render()` call
 *   swaps in the fallback UI instead of letting the error propagate and
 *   crash the page (Req 9.2: "remain interactive with no uncaught exception
 *   propagated to the Visitor").
 * - `componentDidCatch` logs the error (and React's component stack info) to
 *   the browser console (Req 9.2: "log it to the browser console"). This is
 *   the React-render-tree half of Req 9.2; the WebGL-context-loss half is
 *   handled separately by each canvas-bearing Section's `onCreated` /
 *   `webglcontextlost` wiring, which calls `reportContextLoss()` on the
 *   Render Mode context — that path never throws, so it doesn't route
 *   through this boundary at all.
 * - `fallback` is an optional prop so each usage can customize the fallback
 *   UI; it defaults to a minimal `role="alert"` message.
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface SectionErrorBoundaryProps {
  /** The Section (or any subtree) being guarded. */
  children: ReactNode;
  /** Optional custom fallback UI, shown in place of `children` after a caught error. */
  fallback?: ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

/** Default fallback UI shown when no custom `fallback` prop is provided. */
const DEFAULT_FALLBACK: ReactNode = (
  <div role="alert">This section failed to load.</div>
);

/**
 * Wraps a single Section so a render/runtime fault inside it is caught,
 * logged to the console, and replaced with a fallback UI — the rest of the
 * portfolio (other Sections, navigation, etc.) keeps working (Req 9.2).
 */
export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  override state: SectionErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Req 9.2: log the caught error to the browser console rather than
    // letting it propagate as an uncaught exception.
    console.error('SectionErrorBoundary caught an error:', error, errorInfo);
  }

  override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback ?? DEFAULT_FALLBACK;
    }
    return this.props.children;
  }
}

export default SectionErrorBoundary;
