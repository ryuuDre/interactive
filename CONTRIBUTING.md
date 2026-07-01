# Contributing

Thanks for taking the time to contribute.

## Getting started

```bash
npm ci
npm run dev
```

The app runs on Vite's default dev server port. Copy `.env.example` to `.env` if you need to configure contact-form/email service credentials locally (see `api/contact.ts`).

## Project structure

- `src/logic/` — framework-agnostic pure functions (the primary target of property-based tests)
- `src/env/` — device capability, environment, theme, and motion providers
- `src/scene/` — Three.js `SceneManager` and render-loop lifecycle
- `src/components/` — React components, each with a WebGL variant and a CSS fallback variant
- `src/data/` — static, typed portfolio content
- `api/` — serverless contact form relay
- `e2e/` — Playwright end-to-end and accessibility (axe-core) specs

See `.kiro/specs/interactive-developer-portfolio/` for the full requirements, design, and task plan behind this project.

## Development workflow

1. Create a branch off `main`.
2. Make your change. Match existing code style and conventions in the file(s) you're editing.
3. Add or update tests for any behavior change (unit tests in Vitest for logic/components, Playwright specs for cross-cutting/E2E behavior).
4. Run the full check suite locally before opening a PR:

   ```bash
   npm run typecheck
   npm test
   npm run build
   npm run test:e2e   # requires: npx playwright install --with-deps chromium
   ```

5. Open a pull request using the PR template and link any related issue.

## Commit style

Keep commits focused and descriptive. Conventional prefixes (`fix:`, `feat:`, `chore:`, `test:`, `docs:`) are welcome but not required.

## Code style

- TypeScript strict mode is enabled; avoid `any` where a real type is available.
- Pure logic in `src/logic/` must stay framework- and DOM-free so it can be property-tested with `fast-check`.
- Respect `prefers-reduced-motion` and keyboard parity for any new interactive UI.

## Reporting bugs / requesting features

Please use the issue templates under "New issue" so we get the context needed to help (repro steps, environment, expected vs. actual behavior).
