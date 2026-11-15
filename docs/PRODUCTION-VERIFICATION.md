# API and Production Verification

Verified on 2026-10-24. Application: https://joinfoundry.xyz. API readiness: https://api.joinfoundry.xyz/ready.

## Results

| Check | Result |
| --- | --- |
| Frontend TypeScript and production build | Passed |
| Frontend unit tests | 66 passed |
| API-backed Playwright journeys | 2 passed |
| Backend TypeScript and production build | Passed |
| Backend API, authorization and transition checks | Historical results described below |

The API browser harness used an isolated MongoDB replica set and test-only mailbox, not the live Foundry database. It exercised signup and verification links, two users, profile/portfolio persistence, draft reload and publication validation, project publication/discovery, applications, owner review, invalid hybrid terms, offer revisions, stale acceptance prevention, team membership, notifications, message failure/retry and cross-user delivery. A second journey covered professional experience editing, real private R2 upload/display/replacement/deletion, invitations without automatic membership, saved items, follows, public updates and paused recruitment. QA objects were removed.

The backend suite additionally covers CSRF, unauthorized users, duplicate/concurrent requests, expiry, recovery token reuse and session revocation, media ownership, moderation permissions, provider cancellation/state failures and email-provider failure.

## Evidence

Selected captures are committed in [`screenshots/api-integration`](../screenshots/api-integration) relative to the repository root. The full local run, including diagnostics, remains in ignored `artifacts/backend-integration`. Relevant files:

- `api-project-1440.png`, `api-project-375.png`: a project published through the isolated real-API journey.
- `api-notifications-1440.png`, `api-uploads-1440.png`: workflow and storage evidence.
- `api-professional-profile-1440.png`, `api-professional-profile-375.png`: saved professional profile.

## Deployment and Boundaries

The live frontend's credentialed session initialization, public view and catalog requests returned 200. The API set a host-only Secure/HTTP-only/SameSite=Lax cookie. Exact production CORS and rejection of an unrelated origin passed. API readiness confirmed MongoDB access. HTTPS, deep SPA links and the www-to-apex redirect passed.

Real Google and GitHub authorization routes reached their provider sign-in pages without client/redirect errors. No human consent was completed and provider-console Testing/callback settings were not inspected. Resend accepted a real send to its test address; human receipt of account verification or reset email remains unverified. R2 was exercised with actual isolated objects, including browser display. Safari, Firefox and assistive technology remain untested. Current server snapshot/filtering scale limits are documented in the backend architecture.

Run commands and harness setup are in [API Integration](API-INTEGRATION.md). Other dated results remain in [Verification](VERIFICATION.md). No tests, lint, typechecks, builds or browser QA were run for the current implementation pass.
