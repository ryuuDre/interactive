/**
 * Barrel export for the environment/capability provider layer.
 */

export {
  detectDeviceCapability,
  detectHasDedicatedGpu,
  detectLogicalCores,
  detectWebglSupported,
  getDeviceCapability,
  resetDeviceCapabilityCache,
} from './deviceCapability';

export {
  EnvironmentProvider,
  useEnvironment,
  readPrefersReducedMotion,
  readSystemColorScheme,
} from './EnvironmentContext';
export type { EnvironmentProviderProps } from './EnvironmentContext';

export { ThemeProvider, useTheme, readStoredTheme } from './ThemeContext';
export type { ThemeContextValue, ThemeProviderProps } from './ThemeContext';

export { MotionProvider, useMotion } from './MotionContext';
export type { MotionContextValue, MotionProviderProps } from './MotionContext';

export { RenderModeProvider, useRenderMode } from './RenderModeContext';
export type {
  RenderModeContextValue,
  RenderModeProviderProps,
} from './RenderModeContext';

export { EnvironmentProviders } from './EnvironmentProviders';
export type { EnvironmentProvidersProps } from './EnvironmentProviders';
