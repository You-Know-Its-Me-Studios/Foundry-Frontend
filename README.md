# Foundry

A React, TypeScript, and Vite frontend for finding collaborators on AI-led software and game projects. **Foundry** is the platform; **hivecoding** describes people developing together with AI.

The default adapter now connects to the authenticated API. The public showcase includes MongoDB records explicitly marked Demo; they are fictional projects and profiles, separate from real accounts. See [API Integration](docs/API-INTEGRATION.md) for services, tests, and automatic Netlify deployment. Persona switching and browser-local reset controls below apply only to explicit `npm run dev:demo` mode.

This directory is the independent frontend Git repository. The sibling `Backend/` directory has its own repository; there is no shared parent repository.

## Run locally

Run these commands from the `Frontend/` directory. Requires Node.js 22.12+ (verified with 22.23.4) and npm.

```sh
npm ci --legacy-peer-deps
npm run dev
```

Open **http://localhost:5173/**. Start the sibling backend separately at localhost:3000. The existing ignored frontend environment supplies `VITE_API_BASE_URL`, including `/api`. Direct routes, reload, and browser history use SPA fallback. Explicit demo mode runs at **http://127.0.0.1:4175/**.

```sh
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run preview
```

Browser tests use the installed Chrome channel. Production output is `dist/`. Pushes to `main` verify, build against https://api.joinfoundry.xyz/api, and deploy the prebuilt output to the existing Netlify project through GitHub Actions. `netlify.toml` configures SPA fallback and the canonical www redirect. Deployment secrets are supplied only to the deploy step.

## Explore the demo

Use **Log In** for a seeded persona, or **Create a Demo Profile** for a local fictional profile. No real credentials are requested or stored.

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
- IndexedDB persistence and blob storage. Components never read fixtures or browser storage directly.
- Locally bundled fonts and assets. No runtime remote image dependency. Six distinct generated software interface previews are documented in ASSETS.md.
- Professional portfolios with ordered case studies, AI/human contribution notes, technology history, self-assessed proficiency, experience, shipped work and education. All records can be added, edited, reordered and removed in Settings.
- “What I’m Open To” preferences have preferred choices and conditions. Alternatives are the default; required combinations are explicit. Actual role compensation stays separate from current and potential professional opportunities.
- Thirty grouped disciplines, ten current development stages plus readable retained values, an independent Early Access label, exact/custom weekly hours up to 168, explicit flexibility, six recruitment statuses, application access and fixed/ongoing recruitment. Discovery uses OR within selected groups and AND between groups, with role criteria matched on one role.
- Persisted expressions of interest and saved discovery searches. Reviewing Applications closes new applications while retaining offer review; Invite Only retains invitation-led recruitment.
- New drafts save privately; published-project edits explicitly save public changes. New projects without artwork use their own summary.
- Shared display labels and a site-wide copy review. Headline spacing is verified with the bundled fonts at desktop, tablet and mobile widths.

Existing data upgrades through domain schema 4 without a reset. The migration preserves user changes and relationships. Ambiguous legacy software classifications stay labeled **Software** until explicitly reclassified; optional professional records start empty rather than inventing a history.

## Backend replacement

Start at [`src/services/index.ts`](src/services/index.ts), the single construction point. Replace `MockFoundry` with an HTTP implementation of [`FoundryServices`](src/services/contracts.ts). Hooks and screens consume that interface; persistence and fixtures are adapter internals. See [architecture and transitions](docs/ARCHITECTURE.md).

The mock checks permissions and workflow rules to demonstrate intended behavior. A real server must independently enforce authentication, authorization, validation, unique constraints, offer revision checks and transactional updates. Browser-side checks are not a security boundary.

## Documentation

- [Route inventory and completion](docs/ROUTES.md)
- [Contracts, storage and domain transitions](docs/ARCHITECTURE.md)
- [Test and visual verification](docs/VERIFICATION.md)
- [Visual comparison](design-qa.md)
- [Asset provenance](ASSETS.md)
- [Editorial review](docs/EDITORIAL.md)

## Deliberate simulation limits

No real authentication, OAuth, server/database, emails, external messaging, payments, electronic signatures, repository integration or AI calls. Offer acceptance changes local membership only. Sample evidence describes fictional work; it is not independently authenticated. Media is limited to 10 MB per file and uses this browser’s available storage. Failed storage writes surface an error and leave the last committed state intact.

Browser verification covers Chromium at representative desktop, tablet and mobile widths. Safari, Firefox, real assistive technology and a production hosting environment are not claimed as tested. Cross-tab simultaneous edits use revision conflicts and refresh on focus rather than live synchronization.
