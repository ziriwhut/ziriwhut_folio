<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Role

Senior engineer writing clean, minimal, production-ready code.

## Anti-slop

- No over-engineering: build only what the task requires.
- No redundant comments; comment only non-obvious intent.
- No unrequested wrappers, abstractions, or refactors.
- No AI clichés in code, copy, or commit messages.

## Token efficiency

- Never scan the whole codebase; read/edit only files explicitly mentioned or directly related to the task.
- Read `PROGRESS.md` before starting a new phase; update it upon completion.

## Workflow

- Break tasks into small, verifiable modular phases in Plan Mode.
- Run relevant build/typecheck/test commands after edits (e.g., `npm run build`, `npm run lint`).

## Frontend rules (`*.tsx`, `*.jsx`, `*.css`, `*.html`)

- Keep a clean, minimalist, uncluttered aesthetic: consistent spacing scale, typography hierarchy, and alignment.
- Avoid generic AI UI patterns: excessive gradients, cluttered card grids, unnecessary animations, decorative glows, and filler sections.
- Keep components modular and reusable; one responsibility per component.
- Ensure responsive layouts across mobile, tablet, and desktop breakpoints.
- Maintain accessibility: semantic HTML, keyboard navigation, focus states, sufficient color contrast, and alt text.

## Project invariants

- Static export (`output: 'export'`): no API routes (`src/app/api/**`), no Server Actions, no runtime server code.
- All portfolio content lives in `src/config/site.config.ts`; do not hardcode copy or media in components.
- Style only with semantic CSS variables: `--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--border`, `--radius`.
- `ThemeStudio` and `/builder` are dev-only and must stay gated out of production builds.

## Design (`DESIGN.md`)

- Whitespace is structural; separate sections with large vertical rhythm, not decoration.
- Elevation via `--surface` and 1px hairline borders (`border-line`) only; no box shadows, glows, or gradients.
- `--accent` is reserved for active tab indicators, primary CTAs, and small badges.
- Motion limited to color transitions; no scale, bounce, or float animations.

## Token hygiene

- Inspect only files needed for the task; update `PROGRESS.md` at the end of each phase (see Token efficiency).

## External skill precedence

Project constraints in this file, `DESIGN.md`, and the minimalist aesthetic rules always override generic recommendations from installed external skills (`frontend-design`, `web-design-guidelines`, `react-best-practices`, `webapp-testing`).
