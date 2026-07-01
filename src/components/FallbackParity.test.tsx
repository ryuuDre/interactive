/**
 * Integration tests for Fallback parity (Task 14.3).
 *
 * Validates: Requirements 9.1, 9.2, 9.3, 9.4.
 * Design: "Integration Tests" — "Fallback parity: with WebGL disabled, all
 * content, navigation, and a working contact form render (9.1, 9.3, 9.4)."
 * "Error Handling" table row: WebGL context lost at runtime -> catch,
 * console.error, switch Render Mode to fallback, keep app interactive, no
 * uncaught exception (9.2).
 *
 * This file forces `useRenderMode()` to `'fallback'` (simulating either
 * Req 9.1's init-time detection or Req 9.2's runtime context-loss switch)
 * and re-asserts, per Section, that content/navigation/contact still render
 * and behave exactly as they do in the dedicated per-Section unit tests
 * (tasks 9.4/10.4/12.4/13.3) written against `'webgl'` mode — proving
 * parity rather than re-deriving new behavior.
 *
 * `HeroSection`/`SkillsSection` are the only two Sections that consume
 * `useRenderMode()` (they swap a decorative `<Canvas>` for a CSS fallback
 * background). `ProjectsSection`, `ExperienceTimeline`, `AboutSection`,
 * `ContactForm`, and `NavigationBar` have no WebGL dependency at all and do
 * not import `useRenderMode`/`useEnvironment` from `@env/index` in a way
 * that's affected by render mode — confirmed by reading each component
 * directly — so their tests here simply reaffirm their existing behavior
 * renders correctly regardless of the app-wide render mode, without needing
 * to mock `useRenderMode` for them individually.
 *
 * The `@react-three/fiber` `Canvas`/`useFrame` mock reuses the pattern from
 * `HeroSection.test.tsx`/`SkillsSection.test.tsx`, extended to invoke
 * `onCreated` with a fake R3F `RootState` so the `webglcontextlost` wiring
 * (Req 9.2) can be exercised against a real DOM element.
 */

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EnvironmentState } from '@/types';
import { HeroSection, PROJECTS_SECTION_ID } from './HeroSection';
import { SkillsSection } from './SkillsSection';
import { ProjectsSection } from './ProjectsSection';
import { ExperienceTimeline } from './ExperienceTimeline';
import { AboutSection } from './AboutSection';
import { ContactForm } from './ContactForm';
import { NavigationBar } from './NavigationBar';
import { portfolioData } from '@data/portfolio';

// Reuse the R3F mock pattern from HeroSection.test.tsx / SkillsSection.test.tsx,
// extended to invoke `onCreated` with a fake RootState so the
// `webglcontextlost` listener wiring can be exercised (Req 9.2 point 5).
vi.mock('@react-three/fiber', () => {
  const React: typeof import('react') = require('react');
  return {
    Canvas: ({
      children,
      onCreated,
    }: {
      children?: React.ReactNode;
      onCreated?: (state: { gl: { domElement: HTMLElement } }) => void;
    }) => {
      const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

      React.useEffect(() => {
        if (onCreated && canvasRef.current) {
          onCreated({ gl: { domElement: canvasRef.current } });
        }
        // Only wire up once per mount, matching real R3F's single `onCreated` call.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, []);

      return (
        <div data-testid="mock-canvas">
          <canvas ref={canvasRef} data-testid="mock-canvas-element" />
          {children}
        </div>
      );
    },
    useFrame: () => {},
  };
});

const baseEnvironment: EnvironmentState = {
  capability: { logicalCores: 4, hasDedicatedGpu: false, webglSupported: true },
  viewportWidth: 1024,
  prefersReducedMotion: false,
  prefersColorScheme: 'light',
};

let mockEnvironment: EnvironmentState = baseEnvironment;
let mockRenderMode: 'webgl' | 'fallback' = 'fallback';
let mockReportContextLoss = vi.fn();

vi.mock('@env/index', () => ({
  useEnvironment: () => mockEnvironment,
  useRenderMode: () => ({
    renderMode: mockRenderMode,
    reportContextLoss: mockReportContextLoss,
  }),
}));

// jsdom does not implement `scrollIntoView`; define a no-op stand-in so it
// can be spied on below (mirrors HeroSection.test.tsx / NavigationBar.test.tsx).
if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

// `HeroMesh` in webgl mode mutates `meshRef.current.rotation.y`; stub a
// `.rotation` object on the DOM element the ref ends up pointing to, matching
// HeroSection.test.tsx's setup (only exercised by the context-loss test that
// renders HeroSection in 'webgl' mode).
if (!Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'rotation')) {
  Object.defineProperty(HTMLElement.prototype, 'rotation', {
    configurable: true,
    get() {
      if (!this.__rotation) {
        this.__rotation = { x: 0, y: 0, z: 0 };
      }
      return this.__rotation;
    },
  });
}

function resetMocks(): void {
  mockEnvironment = baseEnvironment;
  mockRenderMode = 'fallback';
  mockReportContextLoss = vi.fn();
}

describe('Fallback parity — Hero Section (Req 9.1, 9.3)', () => {
  afterEach(resetMocks);

  it('renders the fallback background instead of the Canvas, with identical overlay content', () => {
    render(<HeroSection />);

    // No R3F Canvas mock should be mounted in fallback mode.
    expect(screen.queryByTestId('mock-canvas')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Animated decorative background')).toBeInTheDocument();
    expect(
      document.querySelector('.hero-fallback-bg'),
    ).toBeInTheDocument();

    // Overlay content identical to webgl mode (Req 1.3 assertions, Req 9.3).
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      portfolioData.profile.name,
    );
    expect(screen.getByText(/Full-Stack Software Engineer/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /view my work/i })).toBeInTheDocument();
  });

  it('the CTA still scrolls to the Projects Section in fallback mode', () => {
    const target = document.createElement('div');
    target.id = PROJECTS_SECTION_ID;
    document.body.appendChild(target);
    const scrollIntoViewSpy = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockImplementation(() => {});

    render(<HeroSection />);
    screen.getByRole('button', { name: /view my work/i }).click();

    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'smooth' });

    target.remove();
    vi.restoreAllMocks();
  });
});

describe('Fallback parity — Skills Section (Req 9.1, 9.3)', () => {
  afterEach(resetMocks);

  it('renders the fallback background instead of the Canvas', () => {
    render(<SkillsSection />);

    expect(screen.queryByTestId('mock-canvas')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Decorative animated background')).toBeInTheDocument();
    expect(document.querySelector('.skills-fallback-bg')).toBeInTheDocument();
  });

  it('skill node tooltips still show on hover/focus in fallback mode (Req 3.2 parity)', () => {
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

  it('category focus toggling via aria-pressed still works in fallback mode (Req 3.3 parity)', () => {
    render(<SkillsSection />);

    const header = screen.getByRole('button', { name: 'Frontend' });
    expect(header).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Fallback parity — Projects Section (Req 9.3)', () => {
  it('renders project cards with working demo/repo links regardless of render mode', () => {
    render(<ProjectsSection />);

    expect(screen.getByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});

describe('Fallback parity — Experience Timeline (Req 9.3)', () => {
  it('accordion expand/collapse still works regardless of render mode', () => {
    render(<ExperienceTimeline />);

    const header = screen.getByRole('button', { name: /senior software engineer/i });
    expect(header).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(header);
    expect(header).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('Fallback parity — About Section (Req 9.3)', () => {
  it('renders bio and labeled links regardless of render mode', () => {
    render(<AboutSection />);

    expect(screen.getByText(portfolioData.profile.bio)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download Résumé' })).toBeInTheDocument();
  });
});

describe('Fallback parity — Contact Form (Req 9.3)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates, submits, and confirms via a mocked fetch regardless of render mode', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) }),
    );

    render(<ContactForm />);

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } });
    fireEvent.change(screen.getByLabelText('Email'), {
      target: { value: 'ada@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Message'), {
      target: { value: 'Hello, I would like to get in touch about a project.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    const confirmation = await screen.findByRole('status');
    expect(confirmation).toHaveTextContent(/message sent/i);
  });

  it('blocks submit and shows inline errors on invalid input regardless of render mode', () => {
    vi.stubGlobal('fetch', vi.fn());

    render(<ContactForm />);
    fireEvent.click(screen.getByRole('button', { name: /send message/i }));

    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('Fallback parity — Navigation (Req 9.4)', () => {
  it('clicking a nav link scrolls to the target Section regardless of render mode', () => {
    render(
      <>
        <NavigationBar />
        <div id="hero" />
        <div id="about" />
        <div id="skills" />
        <div id="projects" />
        <div id="experience" />
        <div id="contact" />
      </>,
    );

    const scrollIntoViewSpy = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewSpy;

    fireEvent.click(screen.getByRole('link', { name: 'About' }));

    expect(scrollIntoViewSpy).toHaveBeenCalledWith({ behavior: 'smooth' });
  });
});

describe('Fallback parity — WebGL context-loss wiring (Req 9.2)', () => {
  afterEach(resetMocks);

  it('HeroSection: dispatching webglcontextlost on the canvas domElement calls reportContextLoss without throwing', () => {
    mockRenderMode = 'webgl';
    const reportContextLossSpy = vi.fn();
    mockReportContextLoss = reportContextLossSpy;

    render(<HeroSection />);

    const canvasMock = screen.getByTestId('mock-canvas');
    const domElement = canvasMock.querySelector('canvas') ?? canvasMock;

    expect(() => {
      fireEvent(domElement, new Event('webglcontextlost'));
    }).not.toThrow();

    expect(reportContextLossSpy).toHaveBeenCalledTimes(1);
  });

  it('SkillsSection: dispatching webglcontextlost on the canvas domElement calls reportContextLoss without throwing', () => {
    mockRenderMode = 'webgl';
    const reportContextLossSpy = vi.fn();
    mockReportContextLoss = reportContextLossSpy;

    render(<SkillsSection />);

    const canvasMock = screen.getByTestId('mock-canvas');
    const domElement = canvasMock.querySelector('canvas') ?? canvasMock;

    expect(() => {
      fireEvent(domElement, new Event('webglcontextlost'));
    }).not.toThrow();

    expect(reportContextLossSpy).toHaveBeenCalledTimes(1);
  });
});
