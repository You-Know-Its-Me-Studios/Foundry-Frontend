# API and Production Verification

Verified on 2026-10-24. Application: https://joinfoundry.xyz. API readiness: https://api.joinfoundry.xyz/ready.

## Results

| Check | Result |
| --- | --- |
| Frontend TypeScript and production build | Passed |
| Frontend unit tests | 66 passed |
| Existing browser-local Playwright suite | 22 passed |
| API-backed Playwright journeys | 2 passed |
| Backend TypeScript and production build | Passed |
| Backend API, authorization, transition and demo-data tests | 14 passed |

The API browser harness used an isolated MongoDB replica set and test-only mailbox, not the live Foundry database. It exercised signup and verification links, two users, profile/portfolio persistence, draft reload and publication validation, project publication/discovery, applications, owner review, invalid hybrid terms, offer revisions, stale acceptance prevention, team membership, notifications, message failure/retry and cross-user delivery. A second journey covered professional experience editing, real private R2 upload/display/replacement/deletion, invitations without automatic membership, saved items, follows, public updates and paused recruitment. QA objects were removed.

The backend suite additionally covers CSRF, unauthorized users, duplicate/concurrent requests, expiry, recovery token reuse and session revocation, media ownership, moderation permissions, provider cancellation/state failures, email-provider failure, and safe demo seeding/removal. The local-adapter suite retains expanded taxonomy, migration, filters, compensation and responsive recruitment coverage.

## Public Showcase

The owner authorized sample data in MongoDB for the current showcase. The seed inserted 12 projects, 16 profiles, 16 roles and related records; the private sample moderator profile is excluded from public discovery. Every inserted entity carries `demo: true` and `demoBatch: foundry-showcase-v1`. There are zero sample login accounts. Repeated seeding is idempotent. Cleanup was inspected as a dry run only; the public sample data remains in place.

The homepage again uses the original featured-project composition: Afterlight, Threadline and Relay previews, and Avery/Morgan profiles. The empty-database replacement hero was removed. Cards and detail pages mark sample content Demo, and a restrained site strip links to Help. The Software category badge retains its image-overlay placement. Netlify's injected branding badge is disabled.

All 12 public project detail URLs were loaded in Chrome at 1440 pixels; every assigned cover loaded, project names agreed, no horizontal overflow occurred and no browser exceptions were recorded. Home was captured at 375, 768, 1280, 1440 and 1886 pixels. Discovery, profile, project and role routes were captured at 375 and 1440. The home captures at 375/1440/1886 and Threadline detail at 1440 were opened and visually inspected; the restored composition, heading separation, category placement and distinct product artwork were retained. Automated checks are not a claim of a new full-resolution artwork audit.

## Evidence

Selected captures are committed in [`screenshots/api-integration`](../screenshots/api-integration) relative to the repository root. The full local run, including diagnostics, remains in ignored `artifacts/backend-integration`. Relevant files:

- `production-home-before-1886.png`: empty-database layout before restoration.
- `production-home-demo-1886-viewport.png`: comparable restored desktop viewport.
- `production-home-demo-1440.png`, `production-home-demo-375.png`: restored desktop/mobile homepage.
- `production-home-demo-768.png`, `production-home-demo-1280.png`: intermediate widths.
- `production-demo-threadline-1440.png`, `production-demo-threadline-375.png`: actual API-backed project placement.
- `api-project-1440.png`, `api-project-375.png`: a project published through the isolated real-API journey.
- `api-notifications-1440.png`, `api-uploads-1440.png`: workflow and storage evidence.
- `api-professional-profile-1440.png`, `api-professional-profile-375.png`: saved professional profile.

## Deployment and Boundaries

Both repositories are private and independent. Frontend pushes to `main` run checks and deploy prebuilt `dist` to the existing Netlify project using GitHub Actions. The build receives the public API URL; deployment credentials are scoped to the deploy step. Backend pushes deploy through the private Render integration. No environment file is tracked.

The live frontend's credentialed session initialization, public view and catalog requests returned 200. The API set a host-only Secure/HTTP-only/SameSite=Lax cookie. Exact production CORS and rejection of an unrelated origin passed. API readiness confirmed MongoDB access. HTTPS, deep SPA links and the www-to-apex redirect passed.

Real Google and GitHub authorization routes reached their provider sign-in pages without client/redirect errors. No human consent was completed and provider-console Testing/callback settings were not inspected. Resend accepted a real send to its test address; human receipt of account verification or reset email remains unverified. R2 was exercised with actual isolated objects, including browser display. Safari, Firefox and assistive technology remain untested. Current server snapshot/filtering scale limits are documented in the backend architecture.

Run commands and harness setup are in [API Integration](API-INTEGRATION.md). Historical concept-only results remain in [Verification](VERIFICATION.md).
