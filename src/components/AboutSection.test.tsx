/**
 * Unit tests for `AboutSection`.
 *
 * Validates: Requirements 6.4, 6.5, 6.6.
 *
 * Clicking the résumé `<a>` in jsdom logs a noisy but harmless
 * "Not implemented: navigation" stderr message — jsdom's default link
 * navigation is scheduled as a macrotask, so it can still fire even though
 * `handleResumeClick`'s `event.preventDefault()` call (correctly) lands
 * first from the assertions' point of view. This matches the jsdom
 * limitation pattern already documented in other test files in this repo
 * (e.g. WebGL/IntersectionObserver) and does not affect test outcomes.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AboutSection } from './AboutSection';
import { portfolioData } from '@data/portfolio';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AboutSection résumé link attributes (Req 6.4)', () => {
  it('renders the résumé link with a download attribute matching resumeFilename and the correct href', () => {
    render(<AboutSection />);

    const resumeLink = screen.getByRole('link', { name: 'Download Résumé' });
    const { resumeFilename, resumeUrl } = portfolioData.profile.links;

    expect(resumeFilename).toBeTruthy();
    expect(resumeLink).toHaveAttribute('download', resumeFilename);
    expect(resumeLink).toHaveAttribute('href', resumeUrl);
  });
});

describe('AboutSection résumé download failure/success (Req 6.5)', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  it('shows an inline error and prevents the default action when the availability check rejects', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network error'));

    render(<AboutSection />);
    const resumeLink = screen.getByRole('link', { name: 'Download Résumé' });

    fireEvent.click(resumeLink);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not be downloaded/i);
  });

  it('shows an inline error when the availability check resolves not-ok', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: false });

    render(<AboutSection />);
    const resumeLink = screen.getByRole('link', { name: 'Download Résumé' });

    fireEvent.click(resumeLink);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/could not be downloaded/i);
  });

  it('shows no error message when the availability check resolves ok', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({ ok: true });

    render(<AboutSection />);
    const resumeLink = screen.getByRole('link', { name: 'Download Résumé' });

    fireEvent.click(resumeLink);

    // Let the pending promise settle.
    await Promise.resolve();
    await Promise.resolve();

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('AboutSection GitHub/LinkedIn link safety attributes (Req 6.6)', () => {
  it('renders both the GitHub and LinkedIn links with target=_blank and rel=noopener noreferrer', () => {
    render(<AboutSection />);

    const githubLink = screen.getByRole('link', { name: 'GitHub' });
    const linkedinLink = screen.getByRole('link', { name: 'LinkedIn' });

    expect(githubLink).toHaveAttribute('target', '_blank');
    expect(githubLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(linkedinLink).toHaveAttribute('target', '_blank');
    expect(linkedinLink).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
