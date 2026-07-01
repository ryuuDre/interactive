import type { PortfolioData } from '@/types';

/**
 * Statically authored portfolio content, bundled at build time and type-checked
 * against the {@link PortfolioData} model. Only the contact submission is
 * dynamic; everything here ships with the app for fast first paint.
 *
 * Content guarantees enforced by the spec:
 * - `profile.bio` contains at least 50 words.
 * - `profile.profileImage.alt` is non-empty and names the developer.
 * - GitHub, LinkedIn, and résumé links are present.
 * - `skills` has at least 10 nodes spanning both Frontend and Backend.
 * - `projects` has at least 3 entries.
 * - `timeline` has at least one `work` and one `education` entry.
 */
export const portfolioData: PortfolioData = {
  profile: {
    name: 'Avery Stone',
    title: 'Full-Stack Software Engineer',
    bio: "Avery Stone is a full-stack software engineer who builds fast, accessible, and resilient web applications from the database all the way to the browser. Over the past eight years she has shipped products across fintech, developer tooling, and real-time collaboration, pairing thoughtful system design with a deep respect for the people who use what she builds. She cares about performance budgets, graceful degradation, and code that teammates actually enjoy maintaining. When she is away from the keyboard you will find her bouldering, restoring film cameras, and mentoring early-career developers who are breaking into the industry.",
    profileImage: {
      src: '/assets/avery-stone.jpg',
      alt: 'Portrait of Avery Stone, full-stack software engineer',
    },
    links: {
      github: 'https://github.com/averystone',
      linkedin: 'https://www.linkedin.com/in/averystone',
      resumeUrl: '/assets/avery-stone-resume.pdf',
      resumeFilename: 'avery-stone-resume.pdf',
    },
  },

  skills: [
    // Frontend
    { id: 'react', name: 'React', category: 'Frontend', proficiency: 95 },
    { id: 'typescript', name: 'TypeScript', category: 'Frontend', proficiency: 92 },
    { id: 'threejs', name: 'Three.js', category: 'Frontend', proficiency: 80 },
    { id: 'css', name: 'CSS / Tailwind', category: 'Frontend', proficiency: 88 },
    // Backend
    { id: 'nodejs', name: 'Node.js', category: 'Backend', proficiency: 90 },
    { id: 'python', name: 'Python', category: 'Backend', proficiency: 85 },
    { id: 'go', name: 'Go', category: 'Backend', proficiency: 75 },
    { id: 'graphql', name: 'GraphQL', category: 'Backend', proficiency: 82 },
    // Databases
    { id: 'postgres', name: 'PostgreSQL', category: 'Databases', proficiency: 87 },
    { id: 'redis', name: 'Redis', category: 'Databases', proficiency: 78 },
    // DevOps
    { id: 'docker', name: 'Docker', category: 'DevOps', proficiency: 84 },
    { id: 'aws', name: 'AWS', category: 'DevOps', proficiency: 80 },
  ],

  projects: [
    {
      id: 'nebula-analytics',
      title: 'Nebula Analytics',
      description:
        'A real-time product analytics dashboard streaming millions of events per day with sub-second query latency and live, collaborative funnels.',
      techTags: ['React', 'TypeScript', 'Go', 'ClickHouse', 'WebSocket'],
      demoUrl: 'https://nebula-analytics.example.com',
      repoUrl: 'https://github.com/averystone/nebula-analytics',
    },
    {
      id: 'pinemail',
      title: 'Pinemail',
      description:
        'A privacy-first transactional email API with per-tenant rate limiting, templating, and a deliverability scoring engine.',
      techTags: ['Node.js', 'PostgreSQL', 'Redis', 'Docker'],
      demoUrl: null,
      repoUrl: 'https://github.com/averystone/pinemail',
    },
    {
      id: 'atlas-portfolio',
      title: 'Atlas 3D Portfolio Kit',
      description:
        'An open-source toolkit for building accessible WebGL portfolios with automatic reduced-motion and non-WebGL fallbacks.',
      techTags: ['React', 'Three.js', 'Vite', 'fast-check'],
      demoUrl: 'https://atlas-kit.example.com',
      repoUrl: 'https://github.com/averystone/atlas-portfolio-kit',
    },
  ],

  timeline: [
    {
      id: 'senior-engineer-lumen',
      kind: 'work',
      title: 'Senior Software Engineer',
      organization: 'Lumen Labs',
      startDate: '2021-03',
      endDate: null,
      description:
        'Lead engineer on a real-time collaboration platform, owning frontend architecture, the WebSocket gateway, and performance.',
      details: [
        'Cut p95 page load by 45% through code-splitting and asset budgets',
        'Introduced fast-check property testing across the core logic layer',
        'Mentored four engineers from mid to senior level',
      ],
    },
    {
      id: 'engineer-finch',
      kind: 'work',
      title: 'Software Engineer',
      organization: 'Finch Payments',
      startDate: '2017-06',
      endDate: '2021-02',
      description:
        'Built and scaled payment orchestration services handling regulated financial transactions across multiple regions.',
      details: [
        'Designed an idempotent ledger service processing $2B+ annually',
        'Reduced settlement reconciliation errors to near zero',
      ],
    },
    {
      id: 'bsc-cs-state',
      kind: 'education',
      title: 'B.Sc. in Computer Science',
      organization: 'State University',
      startDate: '2013-09',
      endDate: '2017-05',
      description:
        'Focused on distributed systems and human-computer interaction, graduating with honors.',
      details: ['Graduated magna cum laude', 'Teaching assistant for Algorithms'],
    },
  ],
};

export default portfolioData;
