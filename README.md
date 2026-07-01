# Interactive Developer Portfolio

An interactive portfolio for a full-stack software engineer, built with React 18, TypeScript, Vite, and Three.js (`@react-three/fiber`). It features a WebGL hero scene and particle system, a 3D skills visualization, project showcase, experience timeline, and a working contact form — all with a CSS-based fallback for browsers/devices without WebGL support, full keyboard accessibility, reduced-motion support, and light/dark theming.

## Tech stack

- **Framework:** React 18 + TypeScript + Vite
- **3D rendering:** Three.js via `@react-three/fiber` / `@react-three/drei`
- **Animation:** Framer Motion
- **Testing:** Vitest + React Testing Library + fast-check (property-based tests) + Playwright + axe-core (E2E & accessibility)
- **Contact backend:** Serverless function (`api/contact.ts`) relaying to an email service

See [`.kiro/specs/interactive-developer-portfolio/`](.kiro/specs/interactive-developer-portfolio/) for the full requirements, design, and implementation task plan behind this project.

## Getting started

```bash
npm ci
npm run dev
```

Copy `.env.example` to `.env` and set `EMAIL_SERVICE_API_KEY` (and optionally `CONTACT_FROM_ADDRESS` / `CONTACT_TO_ADDRESS`) to enable the contact form relay locally.

## Scripts

| Command              | Description                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------ |
| `npm run dev`        | Start the Vite dev server                                                                        |
| `npm run build`      | Type-check and build the production bundle                                                       |
| `npm run preview`    | Preview the production build locally                                                             |
| `npm run typecheck`  | Run `tsc --noEmit`                                                                               |
| `npm test`           | Run unit/property tests (Vitest)                                                                 |
| `npm run test:watch` | Run tests in watch mode                                                                          |
| `npm run test:e2e`   | Run Playwright E2E/accessibility tests (run `npx playwright install --with-deps chromium` first) |
| `npm run lighthouse` | Run the Lighthouse performance gate against a production build                                   |

## Project structure

```
src/logic/       pure, framework-agnostic logic (property-tested with fast-check)
src/env/         device capability, environment, theme, and motion providers
src/scene/       Three.js SceneManager and render-loop lifecycle
src/components/  React components (WebGL + CSS fallback variants)
src/data/        static, typed portfolio content
api/             serverless contact form relay
e2e/             Playwright end-to-end and accessibility specs
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, workflow, and code style guidelines. Please also review the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

See [SECURITY.md](SECURITY.md) for how to report a vulnerability.

## License

[MIT](LICENSE)
