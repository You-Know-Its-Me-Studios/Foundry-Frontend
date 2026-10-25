# API Integration and Deployment

`src/services/index.ts` constructs `HttpFoundry` by default. `src/services/api.ts` owns credentialed requests, CSRF initialization, session expiry, errors, uploads, and endpoint mapping. Components retain their existing typed service contracts. There is no fallback to fixtures when an API request fails.

`VITE_API_BASE_URL` includes `/api`. Local development uses the existing ignored `.env` value, normally `http://localhost:3000/api`. `npm run dev` starts Vite at `http://localhost:5173`. The backend starts separately from the independent Backend repository.

`npm run dev:demo` explicitly selects the browser-local fixture adapter at port 4175. Production builds exclude that adapter. The owner has also authorized the backend to seed tagged fictional records into MongoDB for the current public showcase. These are read through the real API, labeled Demo, and removable as a batch. No sample login accounts are created. Existing browser-local changes remain untouched.

## Account and Workflow Routes

Public discovery and detail routes remain unchanged. Real account screens are `/sign-in`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, and `/workspace/account`. The intended relative destination survives sign-in. `/onboarding` and profile settings use the authenticated profile service. Preview/persona/reset controls are available only in explicit demo mode.

Every existing project editor, recruitment, offer, conversation, saved item, follow, notification, report, and moderator interaction calls its API service. Uploaded files use the media contract; attachment links obtain a fresh authorized URL when opened. Private account email/provider settings are separate from public profiles.

## GitHub Actions / Netlify

`.github/workflows/deploy.yml` verifies, tests, and builds each push to `main`, then deploys `dist` to the existing `joinfoundry-xyz` project. Pull requests verify without deployment credentials. `VITE_API_BASE_URL=https://api.joinfoundry.xyz/api` is supplied only to the build step. Netlify credentials are supplied only to the deploy step through the existing `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID` Actions secrets. The CLI is pinned by the lockfile and uses `--no-build` to avoid a second build.

`netlify.toml` supplies SPA fallback routing, a canonical www redirect, and basic response headers. There is no backend credential in the frontend environment. Both repositories remain private and independent.

## Verification Commands

```
npm ci --legacy-peer-deps
npm run typecheck
npm test
npm run build
npm run test:e2e
```

The existing Playwright suite runs explicit demo mode at 4175. The API browser suite is separate to prevent fixture and real-account state from mixing:

1. In Backend: `npx tsx tests/browser-server.ts` (isolated MongoDB replica set, API 3001, test-only mailbox 3002).
2. Start Vite at 5174 with `VITE_API_BASE_URL=http://localhost:3001/api`.
3. Run `npx playwright test --config playwright.api.config.ts`.

The test mailbox exists only in the separate harness, never in the application build. It does not establish real email delivery or OAuth success. Production policy drafts remain clearly marked pending operator/legal decisions.
