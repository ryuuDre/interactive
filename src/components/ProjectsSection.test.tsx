/**
 * Unit tests for `ProjectsSection` — link target/rel, native keyboard
 * focusability of links, and the `resolveProjectLinks` render branches
 * against the real portfolio data.
 *
 * Validates: Requirements 4.3, 4.4, 4.6 (and the demo-only/repo-only branch
 * coverage supporting 4.5).
 */

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProjectsSection } from './ProjectsSection';

describe('ProjectsSection link target/rel (Req 4.3, 4.4)', () => {
  it('renders both demo and repo links with target=_blank and rel=noopener noreferrer', () => {
    render(<ProjectsSection />);

    const heading = screen.getByRole('heading', { name: 'Nebula Analytics' });
    const card = heading.closest('.project-card') as HTMLElement;

    const demoLink = within(card).getByRole('link', { name: /live demo/i });
    const repoLink = within(card).getByRole('link', { name: /source code/i });

    for (const link of [demoLink, repoLink]) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});

describe('ProjectsSection keyboard focusability (Req 4.6)', () => {
  it('renders links as native, tabbable anchor elements', () => {
    render(<ProjectsSection />);

    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);

    for (const link of links) {
      expect(link.tagName).toBe('A');
      expect(link).not.toHaveAttribute('tabindex', '-1');
    }
  });
});

describe('ProjectsSection resolveProjectLinks render branches (Req 4.5)', () => {
  it('renders only the Source Code link when a project has no demoUrl', () => {
    render(<ProjectsSection />);

    const heading = screen.getByRole('heading', { name: 'Pinemail' });
    const card = heading.closest('.project-card') as HTMLElement;

    expect(within(card).getByRole('link', { name: /source code/i })).toBeInTheDocument();
    expect(within(card).queryByRole('link', { name: /live demo/i })).not.toBeInTheDocument();
  });

  it('renders both links for a project with both demoUrl and repoUrl', () => {
    render(<ProjectsSection />);

    const heading = screen.getByRole('heading', { name: 'Atlas 3D Portfolio Kit' });
    const card = heading.closest('.project-card') as HTMLElement;

    expect(within(card).getByRole('link', { name: /live demo/i })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: /source code/i })).toBeInTheDocument();
  });
});
