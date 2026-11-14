# Foundry

Current readiness and external activation: [Product Status](docs/PRODUCT-STATUS.md). Current journeys, routes, service contracts and acceptance evidence: [User Journeys](docs/UX-JOURNEYS.md). The browser-local description below is historical baseline context; it does not describe the connected application’s full capabilities.

Marketplace browsing, storefront management, buyer access and current activation limits: [Marketplace](docs/MARKETPLACE.md).

Learning directories, publishing rules and isolated browser checks: [Learning](docs/LEARNING.md).

Structured Course authoring, immutable updates, learner assessments and enrollment contracts are documented there. Alloy Workbench return context and rules-based Hub Briefing are in [Alloy](docs/ALLOY.md).

Cloudflare Workers setup, static routing, portfolio metadata, and cutover limits: [Cloudflare](docs/CLOUDFLARE.md).

Current public-page changes: [Public Pages](docs/PUBLIC-PAGES.md). Native communication: [Alloy backend contracts](../Backend/docs/ALLOY.md). Identity and agreement evidence: [Signing](../Backend/docs/IDENTITY-SIGNING.md).

Current live deployment, evidence and verification: [Release](docs/RELEASE.md).

A React, TypeScript, and Vite frontend for finding collaborators on AI-led software and game projects. **Foundry** is the platform; **hivecoding** describes people developing together with AI.

This directory is the independent frontend Git repository. The sibling `Backend/` directory has its own repository; there is no shared parent repository.

The default adapter connects to the authenticated live API. See [Product Status](docs/PRODUCT-STATUS.md) for current availability.

## Run locally

Run these commands from the `Frontend/` directory. Requires the pinned Node.js 22.23.4 and npm.

```sh
npm ci --legacy-peer-deps
npm run dev
```

Open **http://localhost:5173/**. Start the sibling backend separately at localhost:3000. The existing ignored frontend environment supplies `VITE_API_BASE_URL`, including `/api`. Direct routes, reload, and browser history use SPA fallback. The older `npm run dev:demo` adapter runs at **http://127.0.0.1:4175/** for baseline tests.

For local marketplace file downloads, keep `Backend/.env` pointed at the local API (`BACKEND_URL=http://localhost:3000`) and restart the backend. The existing backend checks signed grants and streams downloads from R2; `npm run dev` starts only the frontend. Browser-play builds still require an isolated delivery origin and do not run through the local API. Production delivery remains on the separate downloads domain.

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run preview
```

Browser tests use the installed Chrome channel. Production output is `dist/`. Pushes to `main` run GitHub verification and the existing Cloudflare Workers Git build, using https://api.joinfoundry.xyz/api. `wrangler.jsonc` preserves SPA routing, live/demo host selection, security headers and portfolio metadata.

The `authenticated-journeys` CI job uses the sibling Backend's loopback-only identity harness, an isolated MongoDB replica set, captured test email, and Chromium. It covers sign-in, account-scoped report persistence, reload, and sign-out without production credentials or provider calls. Configure the Frontend repository secret `FOUNDRY_BACKEND_READ_TOKEN` with Contents read access to the private `You-Know-Its-Me-Studios/Foundry-Backend` repository. The job fails explicitly if that access is unavailable. Run its journey locally with `npx playwright test --config playwright.identity.config.ts authenticated.spec.ts` when ports 3003, 3004, and 5179 are free.

## Explore the browser-local demo

| Persona     | Purpose                                                                                 |
| ----------- | --------------------------------------------------------------------------------------- |
| Morgan Vale | Owner of Afterlight, Threadline and Relay; reviews applications and manages recruitment |
| Avery Chen  | Contributor; applies, reviews invitations and accepts offer revisions                   |
| Jules Reed  | Moderator; reviews the report queue at `/moderation`                                    |

The **Concept Preview** strip opens `/preview`. Switch among sample personas, adjust latency, arm a named one-shot failure, sign out, or confirm **Reset Demo Data**. Reset clears domain changes, local registrations, session state, configuration and uploaded blobs, then restores the seed. Tabs in the same browser profile share this data.

Dara owns Tidemark, the Open to Interest example; select Dara in Preview to review introductions. Orbit Salvage demonstrates Reviewing Applications, Palinode is Invite Only, and Fieldnotes uses Ongoing Recruitment.

A useful recruitment example is **Afterlight → Interface designer**. Apply as Avery, switch to Morgan to review and send an offer, then switch back to accept. To try an invitation, Morgan can open Avery’s profile and choose an eligible role. Accepting an invitation opens a conversation and does not create membership.

## Implementation

- React, TypeScript, Vite and React Router with real routes.
- 12 fictional projects, 16 profiles, 16 roles and connected recruitment, progress, conversation and moderation data. Projects can select multiple categories from Games, Web Apps, Mobile Apps, Desktop Apps, Websites, Developer Tools, Plugins & Extensions, AI Tools & Agents, Automation, and Libraries & Frameworks.
- Responsive public discovery, detailed profiles/projects/roles, demo registration and onboarding, an eight-step persistent project editor and publication checklist.
- A member workspace for both owned and joined projects, applications, invitations, offer revisions, team, updates, milestones, messages, saves, follows and preferences.
- Structured cash, revenue/profit shares, equity, deferred cash, unpaid work, skill exchange and hybrids. Every conditional category has its own required fields.
- Production domain data and sessions persist through the API in MongoDB; uploads use private R2 storage. Explicit browser-local demo mode uses IndexedDB and blob storage. Components never read fixtures or browser storage directly.
- Locally bundled fonts and assets. No runtime remote image dependency. Six distinct generated software interface previews are documented in ASSETS.md.
- Professional portfolios with ordered case studies, AI/human contribution notes, technology history, self-assessed proficiency, experience, shipped work and education. All records can be added, edited, reordered and removed in Settings.
- “What I’m Open To” saves and displays selected arrangements. Role compensation and current or potential professional opportunities remain separate.
- Thirty grouped disciplines, ten current development stages plus readable retained values, an independent Early Access label, exact/custom weekly hours up to 168, explicit flexibility, six recruitment statuses, application access and fixed/ongoing recruitment. Discovery uses OR within selected groups and AND between groups, with role criteria matched on one role.
- Persisted expressions of interest and saved discovery searches. Reviewing Applications closes new applications while retaining offer review; Invite Only retains invitation-led recruitment.
- New drafts save privately; published-project edits explicitly save public changes. New projects without artwork use their own summary.
- Shared display labels and a site-wide copy review. Headline spacing is verified with the bundled fonts at desktop, tablet and mobile widths.

Existing data upgrades through domain schema 4 without a reset. The migration preserves user changes and relationships. Ambiguous legacy software classifications stay labeled **Software** until explicitly reclassified; optional professional records start empty rather than inventing a history.

## Service boundary

[`src/services/index.ts`](src/services/index.ts) constructs `HttpFoundry` by default and selects `MockFoundry` only for explicit demo mode. [`src/services/api.ts`](src/services/api.ts) maps the typed [`FoundryServices`](src/services/contracts.ts) contract to credentialed HTTP requests. Hooks and screens consume that interface. Requests never silently fall back to fixtures.

The independent backend enforces authentication, authorization, validation, unique constraints, offer revision checks and transactional updates. Browser-side checks remain presentation behavior. See [API Integration](docs/API-INTEGRATION.md) for authentication, media, configuration and deployment. The original [concept architecture](docs/ARCHITECTURE.md) documents the retained local adapter.

## Documentation

- [Route inventory and completion](docs/ROUTES.md)
- [Contracts, storage and domain transitions](docs/ARCHITECTURE.md)
- [Test and visual verification](docs/VERIFICATION.md)
- [API and production verification](docs/PRODUCTION-VERIFICATION.md)
- [Visual comparison](design-qa.md)
- [Asset provenance](ASSETS.md)
- [Editorial review](docs/EDITORIAL.md)

## Current limits

Public sample records are fictional, marked Demo, and have no login accounts. Sample roles do not accept real applications or introductions, and sample people do not accept invitations. Real accounts and their projects use persisted API workflows. Full sample-persona recruitment remains available in explicit browser-local demo mode.

Payment processing, electronic signatures, repository integrations and AI model calls are outside the implementation. Uploads are limited to 10 MB. Policy drafts are labeled. Human completion of Google/GitHub consent and receipt of verification/reset email remain unverified; provider authorization pages and Resend test acceptance were checked separately. Browser verification covers installed Chrome at desktop, tablet and mobile widths; Safari, Firefox and assistive technology remain untested. See the current verification report for precise scope.
