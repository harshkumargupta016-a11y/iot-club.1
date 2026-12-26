# Testing

| Suite | Command | Notes |
| :--- | :--- | :--- |
| All unit & integration | `pnpm -r test` | Vitest across `shared`, `api`, `web` |
| API integration | `pnpm --filter api test` | Isolated `MongoMemoryReplSet`; Cloudinary & Brevo stubbed |
| Web unit/component | `pnpm --filter web test` | Vitest + React Testing Library (`jsdom`) |
| Playwright E2E | `pnpm --filter web test:e2e` | Isolated E2E server (`:4100`) + Vite (`:5174`), desktop & mobile |

First-time Playwright browser install: `pnpm --filter web exec playwright install chromium`
