import { render, screen } from '@testing-library/react';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { portfolioData } from '@data/portfolio';
import { App } from './App';

// jsdom has no WebGL support, so `useRenderMode()` resolves to `'fallback'`
// for every Section that would otherwise mount an `@react-three/fiber`
// `<Canvas>` (HeroSection, SkillsSection) — no R3F mocking is needed here,
// unlike the per-Section tests that force `'webgl'` mode directly.
//
// This smoke test was updated from the scaffold placeholder (task 1.1) to
// exercise the *real* assembled App tree from task 16.1: providers,
// Navigation, and every Section mounted together, with no orphaned module.
describe('App shell (task 16.1)', () => {
  it('renders the real App tree: nav, hero heading, and all Sections', () => {
    render(<App />);

    // NavigationBar (Req 8.1) is present and fixed.
    expect(screen.getByRole('navigation', { name: /primary/i })).toBeInTheDocument();

    // Hero Section overlay content (Req 1.1, 1.3), sourced from portfolio data.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      portfolioData.profile.name,
    );
    expect(document.querySelector('.hero-title')).toHaveTextContent(
      /Full-Stack Software Engineer/i,
    );

    // Every canonical Section is mounted and reachable (no orphaned modules).
    expect(document.getElementById('hero')).not.toBeNull();
    expect(document.getElementById('about')).not.toBeNull();
    expect(document.getElementById('projects')).not.toBeNull();
    expect(document.getElementById('experience')).not.toBeNull();
    expect(document.getElementById('contact')).not.toBeNull();

    // Theme toggle is reachable and operable.
    expect(screen.getByRole('button', { name: /switch to (dark|light) mode/i })).toBeInTheDocument();
  });

  it('runs fast-check property tests', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), (a, b) => {
        return a + b === b + a;
      }),
      { numRuns: 100 },
    );
  });
});
