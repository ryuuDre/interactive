/**
 * Projects Section — a grid of Project Cards with a pointer-driven 3D tilt
 * effect and resolved demo/repo links. See design "Projects Showcase" and
 * Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6.
 *
 * - Req 4.1: renders one Project Card per entry in `portfolioData.projects`
 *   (guaranteed >= 3 by the data layer), each with a title (`<h3>`),
 *   description (`<p>`), and a list of technology tag badges.
 * - Req 4.2: `handleMouseMove` reads the card's `getBoundingClientRect()` and
 *   the pointer position within it to compute a rotateX/rotateY pair, applied
 *   via an inline `transform: perspective(...) rotateX(...) rotateY(...)`.
 *   The rotation is proportional to how far the pointer is from the card's
 *   center (0 at center, maxed at the edges), so the tilt responds
 *   continuously to pointer position within the card bounds.
 *   `handleMouseLeave` resets the transform back to flat.
 * - Req 4.3 / 4.4: demo and repo links are real `<a>` elements with
 *   `target="_blank" rel="noopener noreferrer"`, which opens them in a new
 *   tab without exposing the opener or referrer.
 * - Req 4.5: `resolveProjectLinks(project.demoUrl, project.repoUrl)` decides
 *   which links to render per card:
 *     - `both`: demo link + repo link.
 *     - `demo-only`: demo link only.
 *     - `repo-only`: repo link only.
 *     - `none`: a "No links available" placeholder (no anchor rendered).
 * - Req 4.6: links are native `<a>` tags, so they are tabbable in document
 *   order and the Enter key activates them natively — no extra JS is needed
 *   for keyboard activation. An explicit `:focus-visible` outline rule in
 *   `ProjectsSection.css` guarantees a clearly visible focus indicator on
 *   every focusable element in the section (cards and links) regardless of
 *   browser/theme default styles.
 */

import { useRef } from 'react';
import { portfolioData } from '@data/portfolio';
import { resolveProjectLinks } from '@logic/resolveProjectLinks';
import type { Project } from '@/types';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import './ProjectsSection.css';

/** Maximum rotation (degrees) applied at the edge of a card (Req 4.2). */
const MAX_TILT_DEGREES = 12;

/** Placeholder text shown when a project has neither a demo nor a repo link (Req 4.5). */
const NO_LINKS_LABEL = 'No links available';

interface ProjectCardProps {
  project: Project;
}

/**
 * A single Project Card: title, description, tech tags, a pointer-driven 3D
 * tilt effect, and resolved demo/repo links (or a "no links" placeholder).
 */
function ProjectCard({ project }: ProjectCardProps): JSX.Element {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const linkState = resolveProjectLinks(project.demoUrl, project.repoUrl);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>): void => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    const rect = card.getBoundingClientRect();
    // Pointer position within the card, normalized to -0.5..0.5 on each axis
    // (0 = center, +/-0.5 = edge) so the tilt responds to where within the
    // card bounds the pointer currently is (Req 4.2).
    const offsetX = (event.clientX - rect.left) / rect.width - 0.5;
    const offsetY = (event.clientY - rect.top) / rect.height - 0.5;

    // Moving the pointer right/down should tilt the top edge away from the
    // viewer on that side: rotateY follows horizontal offset, rotateX follows
    // the inverse of vertical offset.
    const rotateY = offsetX * MAX_TILT_DEGREES * 2;
    const rotateX = offsetY * MAX_TILT_DEGREES * -2;

    card.style.transform = `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
  };

  const handleMouseLeave = (): void => {
    const card = cardRef.current;
    if (!card) {
      return;
    }
    card.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg)';
  };

  return (
    <div
      ref={cardRef}
      className="project-card"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <h3 className="project-card-title">{project.title}</h3>
      <p className="project-card-description">{project.description}</p>

      <ul className="project-card-tags">
        {project.techTags.map((tag) => (
          <li key={tag} className="project-card-tag">
            {tag}
          </li>
        ))}
      </ul>

      <div className="project-card-links">
        {linkState.kind === 'both' && (
          <>
            <a
              href={linkState.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="project-card-link"
            >
              Live Demo
            </a>
            <a
              href={linkState.repoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="project-card-link"
            >
              Source Code
            </a>
          </>
        )}
        {linkState.kind === 'demo-only' && (
          <a
            href={linkState.demoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="project-card-link"
          >
            Live Demo
          </a>
        )}
        {linkState.kind === 'repo-only' && (
          <a
            href={linkState.repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="project-card-link"
          >
            Source Code
          </a>
        )}
        {linkState.kind === 'none' && (
          <span className="project-card-no-links">{NO_LINKS_LABEL}</span>
        )}
      </div>
    </div>
  );
}

/**
 * Self-contained Projects Section — reads projects from `portfolioData`
 * directly, so it takes no props.
 */
export function ProjectsSection(): JSX.Element {
  return (
    <section id="projects" className="projects-section" aria-label="Projects">
      <h2 className="projects-heading">Projects</h2>
      <div className="projects-grid">
        {portfolioData.projects.map((project) => (
          <ProjectCard key={project.id} project={project} />
        ))}
      </div>
    </section>
  );
}

/**
 * `ProjectsSection` pre-wrapped in a {@link SectionErrorBoundary} (Req 9.2)
 * so a render fault in this Section can't blank the rest of the portfolio
 * when assembled into the App shell (task 16.1). This is the default
 * export; any test importing the raw `ProjectsSection` named export above
 * directly is unaffected by this wrapping.
 */
function ProjectsSectionWithErrorBoundary(): JSX.Element {
  return (
    <SectionErrorBoundary>
      <ProjectsSection />
    </SectionErrorBoundary>
  );
}

export default ProjectsSectionWithErrorBoundary;
