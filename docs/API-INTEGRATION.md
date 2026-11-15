# API Integration and Deployment

`src/services/index.ts` constructs `HttpFoundry`. `src/services/api.ts` owns credentialed requests, CSRF initialization, session expiry, errors, uploads, and endpoint mapping. Components retain their existing typed service contracts. There is no fallback to fixtures when an API request fails.

`VITE_API_BASE_URL` includes `/api`. Local development uses the existing ignored `.env` value, normally `http://localhost:3000/api`. `npm run dev` starts Vite at `http://localhost:5173`. The backend starts separately from the independent Backend repository.

## Account and Workflow Routes

Public discovery and detail routes remain unchanged. Account screens are `/sign-in`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, and `/workspace/account`. The intended relative destination survives sign-in. `/onboarding` and profile settings use the authenticated profile service.

Every existing project editor, recruitment, offer, conversation, saved item, follow, notification, report, and moderator interaction calls its API service. Uploaded files use the media contract; attachment links obtain a fresh authorized URL when opened. Private account email/provider settings are separate from public profiles.

## GitHub Actions / Cloudflare

`.github/workflows/deploy.yml` runs type checks, tests, the production build, and local Cloudflare routing checks. The existing Cloudflare Workers Git integration deploys `main`; the verification workflow does not deploy. `VITE_API_BASE_URL=https://api.joinfoundry.xyz/api` is supplied to the production build step.

The Cloudflare configuration correction on `2026-11-15T20:05:32.122Z` removed the obsolete adapter selector from all 41 inspected settings/environment/trigger scopes with one Worker settings update. The Git build trigger now supplies only `VITE_API_BASE_URL`. The API URL, other configuration, preview settings, secrets and trigger fields were preserved; this correction did not start a build or deployment.

`wrangler.jsonc` and the Worker define current assets, application-host routing, security headers, and portfolio metadata. The frontend contains no backend deployment credentials.

## Verification Commands

```
npm ci --legacy-peer-deps
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The API browser suite uses isolated accounts and storage:

1. In Backend: `npx tsx tests/browser-server.ts` (isolated MongoDB replica set, API 3001, test-only mailbox 3002).
2. Start Vite at 5174 with `VITE_API_BASE_URL=http://localhost:3001/api`.
3. Run `npx playwright test --config playwright.api.config.ts`.

The test mailbox exists only in the separate harness, never in the application build. It does not establish real email delivery or OAuth success. Public policies load their published versions from the existing backend publication service. These commands document the harness; none were run for the current source-only implementation pass.
