# Ash Twin

Automated regression testing platform for SquareMaze. Playwright + TypeScript.

Runs the same functional flows every cycle against every tenant, detects deviation, replaces manual QA.

## Quick start

```bash
npm install
npx playwright install chromium
cp .env.example .env    # fill in credentials
TENANT=cca ENV=local npx playwright test
```

## Web UI

Local dashboard for picking a project, selecting tests from the registry, firing them, and watching the live log.

```bash
npm run ui              # dev: api :4321 + vite :5173, open http://localhost:5173
npm run ui:build        # bundle the frontend to ui/dist
npm run ui:serve        # production: fastify serves api + bundled ui on :4321
```

Brand artwork lives in `assets/brand/`. Drop the official SVG lockup over `logo.svg` and the mark over `logo-mark.svg` — the UI reads from the repo, no code change.

## Layout

- `actors/` — user roles (Admin, Customer, Cashier, Scanner, Organizer)
- `pages/` — page objects: one class per page, owns selectors
- `fixtures/` — dependency injection: tenant, auth, db, actors
- `helpers/` — utilities (db client, factories, unique data)
- `tenants/` — one JSON per (tenant × env)
- `types/` — shared TypeScript contracts
- `specs/` — the actual tests

## Design docs

See `docs/design.md` in the SquareMaze repo (spec: `docs/specs/2026-06-14-playwright-e2e-testing-framework-design.md`, plan: `docs/plans/2026-06-14-playwright-e2e-testing-framework.md`).
