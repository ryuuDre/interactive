/**
 * Unit tests for `SkillsSection` — tooltip content, focus-toggle return to
 * default, reduced-motion transition timing, and the no-skills render gate.
 *
 * Validates: Requirements 3.2, 3.5, 13.1 (and the render-gate half of 3.1).
 *
 * jsdom has no WebGL support, so `@react-three/fiber`'s `Canvas` is mocked
 * with a passthrough `<div>` and `useFrame` with a no-op, matching the
 * pattern established in `HeroSection.test.tsx` for R3F-backed components.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EnvironmentState } from '@/types';
import { SkillsSection } from './SkillsSection';

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
  useFrame: () => {},
}));

const baseEnvironment: EnvironmentState = {
  capability: { logicalCores: 4, hasDedicatedGpu: false, webglSupported: true },
  viewportWidth: 1024,
  prefersReducedMotion: false,
  prefersColorScheme: 'light',
};

let mockEnvironment: EnvironmentState = baseEnvironment;

vi.mock('@env/index', () => ({
  useEnvironment: () => mockEnvironment,
  useRenderMode: () => ({ renderMode: 'webgl', reportContextLoss: vi.fn() }),
}));

describe('SkillsSection tooltip content (Req 3.2)', () => {
  afterEach(() => {
    mockEnvironment = baseEnvironment;
  });

  it('shows a tooltip with the skill name and proficiency on hover', () => {
    render(<SkillsSection />);

    const button = screen.getByRole('button', { name: 'React' });
    const tooltipId = button.getAttribute('aria-describedby');
    expect(tooltipId).not.toBeNull();
    const tooltip = document.getElementById(tooltipId as string) as HTMLElement;

    expect(tooltip).not.toHaveClass('skills-tooltip--visible');

    fireEvent.mouseEnter(button);
    expect(tooltip).toHaveClass('skills-tooltip--visible');
    expect(tooltip).toHaveTextContent('React: 95%');

    fireEvent.mouseLeave(button);
    expect(tooltip).not.toHaveClass('skills-tooltip--visible');
  });

  it('shows the same tooltip content on focus', () => {
    render(<SkillsSection />);

    const button = screen.getByRole('button', { name: 'React' });
    const tooltipId = button.getAttribute('aria-describedby');
    const tooltip = document.getElementById(tooltipId as string) as HTMLElement;

    fireEvent.focus(button);
    expect(tooltip).toHaveClass('skills-tooltip--visible');
    expect(tooltip).toHaveTextContent('React: 95%');

    fireEvent.blur(button);
    expect(tooltip).not.toHaveClass('skills-tooltip--visible');
  });
});

describe('SkillsSection category focus return-to-default (Req 3.5)', () => {
  afterEach(() => {
    mockEnvironment = baseEnvironment;
  });

  it('returns a focused category to the default view when the pointer leaves the section', () => {
    render(<SkillsSection />);

    const header = screen.getByRole('button', { name: 'Frontend' });
    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-pressed', 'true');

    const section = screen.getByRole('region', { name: 'Skills' });
    fireEvent.pointerLeave(section);

    expect(header).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('SkillsSection reduced-motion transition timing (Req 13.1)', () => {
  afterEach(() => {
    mockEnvironment = baseEnvironment;
  });

  it('pins the category group transition duration to 0ms under reduced motion', () => {
    mockEnvironment = { ...baseEnvironment, prefersReducedMotion: true };
    render(<SkillsSection />);

    const header = screen.getByRole('button', { name: 'Frontend' });
    const group = header.closest('.skills-category') as HTMLElement;

    expect(group).toHaveStyle({ transitionDuration: '0ms' });
  });

  it('uses a non-zero transition duration when motion is not reduced', () => {
    mockEnvironment = { ...baseEnvironment, prefersReducedMotion: false };
    render(<SkillsSection />);

    const header = screen.getByRole('button', { name: 'Frontend' });
    const group = header.closest('.skills-category') as HTMLElement;

    expect(group).toHaveStyle({ transitionDuration: '1000ms' });
  });
});

describe('SkillsSection render gate with no skills (Req 3.1)', () => {
  afterEach(() => {
    mockEnvironment = baseEnvironment;
    vi.resetModules();
  });

  it('renders nothing when there are no skill nodes', async () => {
    vi.resetModules();
    vi.doMock('@data/portfolio', async () => {
      const actual =
        await vi.importActual<typeof import('@data/portfolio')>('@data/portfolio');
      return {
        ...actual,
        portfolioData: { ...actual.portfolioData, skills: [] },
      };
    });

    const { SkillsSection: SkillsSectionWithNoSkills } = await import('./SkillsSection');
    const { container } = render(<SkillsSectionWithNoSkills />);

    expect(container).toBeEmptyDOMElement();
  });
});
