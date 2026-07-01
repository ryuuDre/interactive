import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { deriveNavLinks, resolveActiveSection } from './navigation';
import type {
  PortfolioData,
  Project,
  SectionId,
  SkillNode,
  TimelineEntry,
} from '@/types';

const SECTION_IDS: readonly SectionId[] = [
  'hero',
  'about',
  'skills',
  'projects',
  'experience',
  'contact',
];

const sectionIdArb = fc.constantFrom(...SECTION_IDS);

// ---------------------------------------------------------------------------
// deriveNavLinks — Property 4
// ---------------------------------------------------------------------------

// Minimal, always-valid stub values for the portfolio fields that Property 4
// does not exercise (profile, projects, timeline). Only `skills` varies.
const stubProfile: PortfolioData['profile'] = {
  name: 'Test Developer',
  title: 'Full-Stack Software Engineer',
  bio: 'A short bio used only as a fixed stub for this test.',
  profileImage: { src: '/stub.jpg', alt: 'Portrait of Test Developer' },
  links: {
    github: 'https://github.com/test',
    linkedin: 'https://www.linkedin.com/in/test',
    resumeUrl: '/stub-resume.pdf',
    resumeFilename: 'stub-resume.pdf',
  },
};

const stubProjects: Project[] = [
  {
    id: 'p1',
    title: 'Project One',
    description: 'Stub project.',
    techTags: ['TypeScript'],
    demoUrl: null,
    repoUrl: null,
  },
];

const stubTimeline: TimelineEntry[] = [
  {
    id: 't1',
    kind: 'work',
    title: 'Engineer',
    organization: 'Stub Co',
    startDate: '2020-01',
    endDate: null,
    description: 'Stub entry.',
    details: [],
  },
];

/** Arbitrary for a single skill node; only shape matters, not content validity. */
const skillNodeArbitrary: fc.Arbitrary<SkillNode> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 10 }),
  name: fc.string({ minLength: 1, maxLength: 20 }),
  category: fc.constantFrom('Frontend', 'Backend', 'DevOps', 'Databases'),
  proficiency: fc.integer({ min: 0, max: 100 }),
});

/** Arbitrary PortfolioData with an arbitrary (including empty) skills array. */
const portfolioDataArbitrary: fc.Arbitrary<PortfolioData> = fc
  .array(skillNodeArbitrary, { maxLength: 15 })
  .map((skills) => ({
    profile: stubProfile,
    skills,
    projects: stubProjects,
    timeline: stubTimeline,
  }));

describe('deriveNavLinks', () => {
  // Feature: interactive-developer-portfolio, Property 4: Navigation model reflects visible sections
  it('lists exactly the visible sections in canonical order, with the Skills link present iff a skill node exists', () => {
    fc.assert(
      fc.property(portfolioDataArbitrary, (data) => {
        const links = deriveNavLinks(data);

        // Expected: canonical order filtered to visible sections (skills is
        // visible iff data.skills.length > 0; all other sections are always
        // visible).
        const expectedIds = SECTION_IDS.filter(
          (id) => id !== 'skills' || data.skills.length > 0,
        );

        // 1. Links match exactly the visible sections, in canonical order.
        expect(links.map((link) => link.id)).toEqual(expectedIds);

        // 2. Every returned link is marked visible; none are hidden entries.
        expect(links.every((link) => link.visible)).toBe(true);

        // 3. The 'skills' link is present iff there is at least one skill node.
        const hasSkillsLink = links.some((link) => link.id === 'skills');
        expect(hasSkillsLink).toBe(data.skills.length > 0);

        // 4. Returned links preserve canonical relative order (no reordering):
        // each link's index in SECTION_IDS must be strictly increasing across
        // the returned array.
        const canonicalIndices = links.map((link) =>
          SECTION_IDS.indexOf(link.id),
        );
        for (let i = 1; i < canonicalIndices.length; i += 1) {
          expect(canonicalIndices[i]).toBeGreaterThan(canonicalIndices[i - 1]);
        }
      }),
      { numRuns: 100 },
    );
  });
});

// ---------------------------------------------------------------------------
// resolveActiveSection — Property 11
// ---------------------------------------------------------------------------

// Arbitrary array of {id, top} pairs with unique ids drawn from the 6 valid
// SectionIds, each with an arbitrary top offset.
const sectionsArb = fc
  .uniqueArray(sectionIdArb, { minLength: 0, maxLength: SECTION_IDS.length })
  .chain((ids) =>
    fc.tuple(
      ...ids.map((id) =>
        fc
          .integer({ min: -10_000, max: 10_000 })
          .map((top) => ({ id, top })),
      ),
    ),
  );

// Feature: interactive-developer-portfolio, Property 11: Active section resolution picks the nearest top edge or retains the previous
describe('resolveActiveSection', () => {
  it('picks the nearest in-view top edge, else retains the previous active section', () => {
    fc.assert(
      fc.property(
        sectionsArb,
        fc.integer({ min: -10_000, max: 10_000 }),
        sectionIdArb,
        (sections, viewportTop, previousActive) => {
          const result = resolveActiveSection(
            sections,
            viewportTop,
            previousActive,
          );

          const qualifying = sections.filter(
            (section) => section.top - viewportTop >= 0,
          );

          if (qualifying.length > 0) {
            const expected = qualifying.reduce((best, current) =>
              current.top - viewportTop < best.top - viewportTop
                ? current
                : best,
            );
            expect(result).toBe(expected.id);
          } else {
            expect(result).toBe(previousActive);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
