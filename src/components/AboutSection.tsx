/**
 * About Section — bio, profile image, and labeled GitHub / LinkedIn / résumé
 * links. See design "About Section" (`PortfolioData.profile`) and
 * Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6.
 *
 * - Req 6.1: the bio is rendered unconditionally from `portfolioData.profile.bio`
 *   (already guaranteed >= 50 words by the data layer).
 * - Req 6.2: the profile image is rendered with `alt` sourced directly from
 *   `profileImage.alt`, which is guaranteed non-empty and names the developer.
 * - Req 6.3: GitHub, LinkedIn, and résumé links are each rendered with a
 *   visible, non-empty text label ("GitHub", "LinkedIn", "Download Résumé")
 *   rather than icon-only links.
 * - Req 6.4: the résumé `<a>` uses the native `download` attribute set to
 *   `resumeFilename` (guaranteed non-empty), which causes the browser to
 *   save the file under that name rather than navigating to it.
 * - Req 6.5: a native `<a download>` has no JS-observable "download failed"
 *   event — the browser either downloads the resource or silently follows
 *   its own error handling (e.g. for a 404). To make failure detectable and
 *   testable, `handleResumeClick` performs a `fetch(resumeUrl, { method:
 *   'HEAD' })` availability check at click time:
 *     - If the request throws (network error) or resolves with a non-`ok`
 *       status, the click's default action is prevented via
 *       `event.preventDefault()` and an inline error message
 *       (`role="alert"`) is shown instead of the download proceeding.
 *     - If the request resolves `ok`, `preventDefault` is never called and
 *       the browser's native download proceeds normally.
 *   This is a deliberate best-effort simulation of "download failed" for a
 *   static PDF asset; task 12.4 can mock `global.fetch` to exercise both
 *   branches.
 * - Req 6.6: GitHub and LinkedIn links use `target="_blank"` with
 *   `rel="noopener noreferrer"` so they open in a new tab without exposing
 *   the opener or referrer.
 */

import { useState } from 'react';
import { portfolioData } from '@data/portfolio';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import './AboutSection.css';

/** Inline error shown when the résumé availability check fails (Req 6.5). */
const RESUME_DOWNLOAD_ERROR_MESSAGE =
  'Sorry, the résumé could not be downloaded right now. Please try again later.';

/**
 * Self-contained About Section — reads profile content from
 * `portfolioData` directly, so it takes no props.
 */
export function AboutSection(): JSX.Element {
  const { bio, profileImage, links } = portfolioData.profile;
  const [resumeError, setResumeError] = useState(false);

  const handleResumeClick = async (
    event: React.MouseEvent<HTMLAnchorElement>,
  ): Promise<void> => {
    try {
      const response = await fetch(links.resumeUrl, { method: 'HEAD' });
      if (!response.ok) {
        event.preventDefault();
        setResumeError(true);
        return;
      }
      setResumeError(false);
    } catch {
      event.preventDefault();
      setResumeError(true);
    }
  };

  return (
    <section id="about" className="about-section" aria-label="About the developer">
      <p className="about-bio">{bio}</p>

      <img
        className="about-profile-image"
        src={profileImage.src}
        alt={profileImage.alt}
      />

      <ul className="about-links">
        <li>
          <a href={links.github} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>
        </li>
        <li>
          <a href={links.linkedin} target="_blank" rel="noopener noreferrer">
            LinkedIn
          </a>
        </li>
        <li>
          <a
            href={links.resumeUrl}
            download={links.resumeFilename}
            onClick={handleResumeClick}
          >
            Download Résumé
          </a>
        </li>
      </ul>

      {resumeError && (
        <p className="about-resume-error" role="alert">
          <span aria-hidden="true">⚠ </span>
          {RESUME_DOWNLOAD_ERROR_MESSAGE}
        </p>
      )}
    </section>
  );
}

/**
 * `AboutSection` pre-wrapped in a {@link SectionErrorBoundary} (Req 9.2) so
 * a render fault in this Section can't blank the rest of the portfolio when
 * assembled into the App shell (task 16.1). This is the default export; any
 * test importing the raw `AboutSection` named export above directly is
 * unaffected by this wrapping.
 */
function AboutSectionWithErrorBoundary(): JSX.Element {
  return (
    <SectionErrorBoundary>
      <AboutSection />
    </SectionErrorBoundary>
  );
}

export default AboutSectionWithErrorBoundary;
