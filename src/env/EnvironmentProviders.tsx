/**
 * `EnvironmentProviders` — composes the Environment/Capability provider
 * with its three sibling providers (Theme, Motion, Render Mode) per the
 * design's architecture diagram:
 *
 *   Capability + Environment Providers
 *     -> Theme Provider
 *     -> Motion Provider
 *     -> Render Mode Provider
 *
 * `Theme`, `Motion`, and `RenderMode` are nested *inside* `Environment`
 * because both `MotionProvider` and `RenderModeProvider` read from
 * `useEnvironment()` (reduced-motion preference and WebGL capability,
 * respectively). Nesting order between Theme/Motion/RenderMode themselves
 * doesn't matter since none of them depend on each other.
 *
 * This is the single entry point a later task (16.1, App shell assembly)
 * will wrap the App tree in.
 */

import type { ReactNode } from 'react';
import { EnvironmentProvider } from './EnvironmentContext';
import { ThemeProvider } from './ThemeContext';
import { MotionProvider } from './MotionContext';
import { RenderModeProvider } from './RenderModeContext';

export interface EnvironmentProvidersProps {
  children: ReactNode;
}

/** Nests Environment -> Theme -> Motion -> RenderMode around `children`. */
export function EnvironmentProviders({ children }: EnvironmentProvidersProps): JSX.Element {
  return (
    <EnvironmentProvider>
      <ThemeProvider>
        <MotionProvider>
          <RenderModeProvider>{children}</RenderModeProvider>
        </MotionProvider>
      </ThemeProvider>
    </EnvironmentProvider>
  );
}
