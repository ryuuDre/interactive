/**
 * Shared domain types for the Interactive Developer Portfolio.
 *
 * These interfaces are the single source of truth for the data models and the
 * pure logic layer described in the design document. They are intentionally
 * framework-agnostic (no React/Three.js imports) so the pure logic and static
 * content can be type-checked and unit/property-tested in isolation.
 */

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

/** Identifier for each addressable Section of the portfolio. */
export type SectionId =
  | 'hero'
  | 'about'
  | 'skills'
  | 'projects'
  | 'experience'
  | 'contact';

/** A single entry in the navigation model. */
export interface NavLink {
  id: SectionId;
  label: string;
  visible: boolean;
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------

/** The category buckets used to group skill nodes in the visualization. */
export type SkillCategory = 'Frontend' | 'Backend' | 'DevOps' | 'Databases';

/** A single skill rendered as a node in the Skills visualization. */
export interface SkillNode {
  id: string;
  name: string;
  category: SkillCategory;
  /** Proficiency expressed on a 0..100 scale. */
  proficiency: number;
}

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

/** A single project shown as a Project Card. */
export interface Project {
  id: string;
  title: string;
  description: string;
  techTags: string[];
  demoUrl: string | null;
  repoUrl: string | null;
}

/**
 * The resolved set of links to expose for a project, derived from its
 * (demoUrl, repoUrl) pair by `resolveProjectLinks`.
 */
export type ProjectLinkState =
  | { kind: 'both'; demoUrl: string; repoUrl: string }
  | { kind: 'repo-only'; repoUrl: string }
  | { kind: 'demo-only'; demoUrl: string }
  | { kind: 'none' };

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

/** A work-experience or education entry shown in the Timeline. */
export interface TimelineEntry {
  id: string;
  kind: 'work' | 'education';
  title: string;
  organization: string;
  /** ISO `yyyy-mm` or `yyyy-mm-dd`. */
  startDate: string;
  /** ISO date, or `null` to mean "present". */
  endDate: string | null;
  description: string;
  /** Technologies / achievements shown when the entry is expanded. */
  details: string[];
}

// ---------------------------------------------------------------------------
// Portfolio content
// ---------------------------------------------------------------------------

/** The full statically-authored content model bundled at build time. */
export interface PortfolioData {
  profile: {
    name: string;
    /** Includes at minimum "Full-Stack Software Engineer". */
    title: string;
    /** Developer bio; at least 50 words. */
    bio: string;
    /** Profile image with a non-empty alt that names the developer. */
    profileImage: { src: string; alt: string };
    links: {
      github: string;
      linkedin: string;
      resumeUrl: string;
      resumeFilename: string;
    };
  };
  /** May be empty, which hides the Skills Section and drops its nav link. */
  skills: SkillNode[];
  /** At least 3 projects. */
  projects: Project[];
  /** At least one work entry and one education entry. */
  timeline: TimelineEntry[];
}

// ---------------------------------------------------------------------------
// Contact
// ---------------------------------------------------------------------------

/** Raw contact form input, including the anti-spam honeypot field. */
export interface ContactInput {
  name: string;
  email: string;
  message: string;
  honeypot: string;
}

/** Payload posted to the serverless contact relay (`POST /api/contact`). */
export interface ContactRequest {
  name: string;
  email: string;
  message: string;
  honeypot: string;
}

/** Response returned by the serverless contact relay. */
export interface ContactResponse {
  ok: boolean;
  error?: string;
}

/** Result of validating contact form input. */
export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<'name' | 'email' | 'message', string>>;
}

// ---------------------------------------------------------------------------
// Environment & capability
// ---------------------------------------------------------------------------

/** Device capabilities detected once at startup and cached. */
export interface DeviceCapability {
  /** `navigator.hardwareConcurrency`, falling back to 4 when unavailable. */
  logicalCores: number;
  /** Heuristic from the `UNMASKED_RENDERER_WEBGL` debug info. */
  hasDedicatedGpu: boolean;
  webglSupported: boolean;
}

/** Reactive environment state exposed to consumers via React context. */
export interface EnvironmentState {
  capability: DeviceCapability;
  /** Reactive: updates on viewport resize. */
  viewportWidth: number;
  /** Reactive: updates on `matchMedia` change. */
  prefersReducedMotion: boolean;
  /** Reactive: updates on `matchMedia` change. */
  prefersColorScheme: 'light' | 'dark';
}

/** Which rendering path the portfolio is currently using. */
export type RenderMode = 'webgl' | 'fallback';
