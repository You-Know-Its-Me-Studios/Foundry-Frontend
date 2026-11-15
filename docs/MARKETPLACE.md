Current UX, explicit private storefront creation, contextual support and staff controls: [User Journeys](UX-JOURNEYS.md). Read [Product Status](PRODUCT-STATUS.md) for actual activation requirements.

# Marketplace

`/workspace/commercial-onboarding` accepts explicit `capabilities=commercial,marketplace` (or either capability alone) and a local `returnTo` path. It uses the same Selling Requirements workflow as paid publication, with independent agreement controls, the account's shared Didit result and applicable Stripe onboarding. Seller Agreement acceptance is permitted before identity verification; free-only users and draft preparation do not require it. Completion refreshes server-authoritative requirements before returning to the original action.

Marketplace extends the existing React/TypeScript frontend and typed API services. It replaces the public Tools directory; Learning retains Resources and Sessions & Challenges. Historical tool records are retained privately, rather than converted into invented products. No existing Learning resource or identity-backed agreement is replaced.

## Route Checklist

- `/marketplace`: published catalog and URL filters.
- `/marketplace/products/:id`: previews, license/price choices, builds, rights, policies, reviews and support.
- `/stores/:id`: creator storefront, catalog and follows.
- `/marketplace/cart`: seller groups, immediate purchases and later-charge commitments.
- `/workspace/storefront`: identity, seller agreement, setup, staff, billing and allowances.
- `/workspace/marketplace/products/:id`: product draft, publication and releases.
- `/workspace/library`: acquired products, covered versions, download/play and order receipts.
- `/workspace/marketplace-support`: seller-first support, refund requests and escalation.
- `/administration/marketplace`: moderation, transaction investigation, policy/limit controls and reconciliation.

Legacy product routes redirect to Marketplace. Creator Studio links to the same seller/product management routes. Public directories never expose drafts to their author or an administrator.

Backend `docs/MARKETPLACE.md` contains the requirement matrix, accounting defaults, activation dependencies and acceptance record. No frontend component accesses database collections, storage credentials or fixture arrays. Financial and seller eligibility are server-authoritative. Demo behavior remains explicitly isolated from live payments, identity providers and outreach.

## Local Checks and Evidence

Use Node 22.23.4 and `npm ci --legacy-peer-deps`. Start the API normally for development, or use `npm run test:marketplace` for an ephemeral MongoDB replica set, the real Express API, Vite, and a local workerd delivery Worker. Its simulated identity, payments and scanner are isolated test adapters; they never authorize production access.

The four browser journeys cover catalog filters and empty results, a free claim/download/review/support request, persistent seller drafts and validation, owner/admin views, paid demo checkout, subscriptions, extra slots, partial refunds, and a full upload/validation/release/publication. Screenshots are saved under `artifacts/marketplace/screenshots/` at 375, 768, 1280 and 1440 pixels. The separate five-test Learning browser suite verifies the preserved publishing/session flows and retired Tools redirect. Unit tests include delivery-grant authentication, path scoping, demo isolation, backend acknowledgment failures and currency/storage labels.

`npm run typecheck`, `npm test`, `npm run build`, `npm run test:worker`, `npm run test:learning`, and `npm run test:marketplace` are the relevant commands. No repository lint command exists. Build output reports a large application chunk; this is not a failed build.

## Availability

Live Foundry uses real accounts and the live database. Paid controls reflect the API capability configuration and never simulate financial success. Free-only sellers do not need Stripe; publication still requires verified identity, the separate seller agreement, validated files and meaningful listing details.

The separate demo database contains three labeled sample products with actual sample Markdown downloads. Demo purchases, seller onboarding, plans, slots and refunds are explicit local simulations. No real identity check, payment, seller payout or email is performed. Demo uploads are limited to 8 MiB; production release limits are 5 GB total and 500 MB extracted browser content (decimal units).

The isolated production delivery Worker and browser-upload CORS are activated. Real headless-Chrome multipart uploads from both site origins passed ETag and byte-for-byte readback checks. The real malware scanner and Stripe remain separate activation dependencies; pending or failed scans stay quarantined.

Identity is shared private account state, refreshed automatically on return/focus and pending verification. Seller Setup retains entered form values, removes Check Verification and enables consent only when the server confirms eligibility. Consent stays unchecked until selected. See the backend [Identity State](../../Backend/docs/IDENTITY-STATE.md) for reconciliation and evidence. Local screenshots are in `artifacts/identity/`.

## Service Boundaries

`src/services/marketplace.ts` is the replaceable typed HTTP interface; `src/domain/marketplace.ts` mirrors backend domain types. Pages consume those services through existing state/hooks. Private file URLs are freshly authorized per action. Uploaded browser builds use an isolated Worker origin with a sandboxed frame, restrictive CSP and no Foundry cookies or application storage.

`wrangler.delivery.jsonc` configures that separate delivery Worker using the existing private R2 bucket. It does not alter the existing frontend Worker, DNS, Render, or database configuration. Its secret is backend/deployment-only. Normal frontend builds need only the existing `VITE_API_BASE_URL=https://api.joinfoundry.xyz/api` and `VITE_DATA_SOURCE=api`.
