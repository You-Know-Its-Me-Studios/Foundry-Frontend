# Foundry

[![mcptry](https://mcptry.com/badge/xyz.joinfoundry/foundry)](https://mcptry.com/servers/xyz.joinfoundry/foundry)

Foundry is a React, TypeScript and Vite application for finding collaborators, developing software and game projects, recruiting contributors, learning and sharing resources. Alloy is its communication and collaboration application, with direct conversations, Hubs, Rooms, Workbench and Kanban tools.

This directory is the independent frontend Git repository. The sibling `Backend/` directory has its own repository. Current availability and external activation requirements are recorded in [Product Status](docs/PRODUCT-STATUS.md); implemented capabilities do not establish that every provider or deployment is currently available.

## Run locally

Run these commands from `Frontend/` using the pinned Node.js 22.23.4 and npm:

```sh
npm ci --legacy-peer-deps
npm run dev
```

Open **http://localhost:5173/**. Start the sibling backend separately at localhost:3000. The ignored local environment supplies `VITE_API_BASE_URL`, including `/api`, normally `http://localhost:3000/api`. The frontend uses the authenticated HTTP API; a failed request exposes its error and never substitutes sample records.

For local marketplace file downloads, the backend needs its existing local `BACKEND_URL=http://localhost:3000` configuration. Signed downloads are authorized by the backend and streamed from private R2 storage. Browser-play builds require their separate isolated delivery origin. `npm run dev` starts only the frontend.

## Application boundaries

[`src/services/index.ts`](src/services/index.ts) constructs `HttpFoundry`. [`src/services/api.ts`](src/services/api.ts) maps the typed [`FoundryServices`](src/services/contracts.ts) contract to credentialed HTTP requests. The backend owns authentication, authorization, visibility, publication, agreement evidence, financial operations and persistence. Browser validation presents those rules without replacing server enforcement.

Public discovery and detail pages respect publication and profile visibility. Account and workspace data require their existing server permissions. Foundry and Alloy maintain application-scoped sessions while using the same central account identity. Uploads use the existing authenticated media pipeline and private storage.

The frontend includes project and role editing, applications and offers, profiles and portfolios, saved discovery, marketplace and learning workflows, account security, commercial onboarding and Alloy collaboration. Payment, identity, signing and AI features depend on their configured backend services and operational availability; see the current status and domain documentation for their exact limits.

## Delivery and verification

Pushes to `main` use the existing GitHub verification and Cloudflare Workers Git integration. `wrangler.jsonc` and the Worker provide application-host routing, public rendering, security headers and portfolio metadata. Production frontend configuration uses `VITE_API_BASE_URL=https://api.joinfoundry.xyz/api`; secrets belong in the backend or deployment environment.

The owner has prohibited local tests, lint, typechecks, builds and browser QA for the current implementation pass. Source inspection and diff review are the checks performed for this pass. Older dated verification records describe their original revisions and do not establish current runtime behavior.

## Documentation

- [Product status and external activation](docs/PRODUCT-STATUS.md)
- [User journeys](docs/UX-JOURNEYS.md) and [route inventory](docs/ROUTES.md)
- [Architecture](docs/ARCHITECTURE.md) and [API integration](docs/API-INTEGRATION.md)
- [Public pages](docs/PUBLIC-PAGES.md) and [Cloudflare](docs/CLOUDFLARE.md)
- [Marketplace](docs/MARKETPLACE.md), [Learning](docs/LEARNING.md) and [Alloy](docs/ALLOY.md)
- [Identity and signing](../Backend/docs/IDENTITY-SIGNING.md)
- [Release evidence](docs/RELEASE.md) and [asset provenance](ASSETS.md)

Existing fictional sample media and evidence are labeled as samples. They do not establish real projects, identities, credentials or completed work.
