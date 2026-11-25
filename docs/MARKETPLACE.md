Current UX, explicit private storefront creation, contextual support and staff controls: [User Journeys](UX-JOURNEYS.md). Read [Product Status](PRODUCT-STATUS.md) for actual activation requirements.

# Marketplace

`/workspace/commercial-onboarding` accepts explicit `capabilities=commercial,marketplace` (or either capability alone) and a local `returnTo` path. It uses the same Selling Requirements workflow as paid publication, with independent agreement controls, the account's shared Didit result and applicable Stripe onboarding. Seller Agreement acceptance is permitted before identity verification; free-only users and draft preparation do not require it. Completion refreshes server-authoritative requirements before returning to the original action.

Marketplace extends the existing React/TypeScript frontend and typed API services. Storefront products live in Marketplace. Partner tools are separate: Learning › Tools lists curated partner offers once the `partner-tools` feature flag is on, and administrators manage them in the local Admin app. No existing Learning resource or identity-backed agreement is replaced.

## Route Checklist

- `/marketplace`: published catalog and URL filters. A quick-category row above the results links to real `categories` values and `pricing=free`; each link replaces only those two parameters. When fewer than three products match, a creator prompt follows the results: it links to Start Selling (or New Product for a storefront owner), or to Founding Creators when the person cannot publish during a controlled rollout (`/creator-program/me` `canPublish` for members, `/creator-program/status` for visitors).
- `/marketplace/products/:id`: previews, license/price choices, builds, rights, policies, reviews and support.
- `/stores/:id`: creator storefront, catalog and follows.
- `/marketplace/cart`: seller groups, immediate purchases and later-charge commitments.
- `/workspace/storefront`: identity, seller agreement, setup, staff, billing and allowances.
- `/workspace/marketplace/products/:id`: product draft, publication and releases.
- `/workspace/library`: acquired products, covered versions, download/play and order receipts.
- `/workspace/marketplace-support`: seller-first support, refund requests and escalation.

Legacy product routes redirect to Marketplace. Creator Studio links to the same seller/product management routes. Public directories never expose drafts to their author or an administrator.

Backend `docs/MARKETPLACE.md` contains the requirement matrix, accounting defaults, activation dependencies and acceptance record. No frontend component accesses database collections, storage credentials or fixture arrays. Financial and seller eligibility are server-authoritative.

## Local Checks and Evidence

Use Node 22.23.4 and `npm ci --legacy-peer-deps`. Start the API separately for development. Isolated verification harnesses and their simulated identity, payment and scanner adapters never authorize production access.

Historical browser journeys cover catalog filters and empty results, a free claim/download/review/support request, persistent seller drafts and validation, owner/admin views, isolated checkout, subscriptions, partial refunds and upload/validation/release/publication. Their screenshots are under `artifacts/marketplace/screenshots/` at 375, 768, 1280 and 1440 pixels. Those historical results do not verify the current revision or a real payment provider.

No tests, lint, typechecks, builds or browser QA were run for the current implementation pass. Source inspection and diff review do not establish runtime success.

## Availability

Foundry uses authenticated accounts and server persistence. Paid controls reflect the API capability configuration and never simulate financial success. Draft preparation and genuinely free publishing do not require Didit government-ID verification, Stripe seller onboarding or the Marketplace Seller Agreement solely for distributing free resources. Paid publication checks the applicable separate agreements, commercial permissions, reusable valid identity verification and Stripe seller readiness. File validation and meaningful listing requirements still apply.

The isolated production delivery Worker and browser-upload CORS are activated. Real headless-Chrome multipart uploads from both site origins passed ETag and byte-for-byte readback checks. The real malware scanner and Stripe remain separate activation dependencies; pending or failed scans stay quarantined.

Identity is shared private account state, refreshed automatically on return/focus and pending verification. Seller Setup retains entered form values and presents only the missing server-authoritative requirements. Independent agreement controls stay unchecked until selected. See the backend [Identity State](../../Backend/docs/IDENTITY-STATE.md) for reconciliation and evidence. Historical local screenshots are in `artifacts/identity/`.

## Service Boundaries

`src/services/marketplace.ts` is the replaceable typed HTTP interface; `src/domain/marketplace.ts` mirrors backend domain types. Pages consume those services through existing state/hooks. Private file URLs are freshly authorized per action. Uploaded browser builds use an isolated Worker origin with a sandboxed frame, restrictive CSP and no Foundry cookies or application storage.

`wrangler.delivery.jsonc` configures that separate delivery Worker using the existing private R2 bucket. It does not alter the existing frontend Worker, DNS, backend host, or database configuration. Its secret is backend/deployment-only. Normal frontend builds use the existing `VITE_API_BASE_URL=https://api.joinfoundry.xyz/api`.

## Exploring a ZIP package

**Explore Contents** on a ZIP file in the library opens `components/PackageExplorer.tsx`. It shows a folder tree beside the open file:

- **README:** opened first and rendered as Markdown.
- **Code and text:** shown in a monospaced view.
- **Images:** loaded as blobs and shown inline.
- **Other files:** listed without a preview.

Download Package hands off to the usual download flow. Paid packages ask for immediate-delivery consent first. Store managers get the same Explore Contents in the release manager to preview their own packages.

## Marketplace trust on the page

`src/components/MarketTrust.tsx`: `UsedInProjects` (product Overview tab) and `WhatsInside` (product Deliverables tab, file types first and the file list and README on request), `PackagePreviewToggle` (release manager, ZIP full-product files), `BuiltWithSection` (project page) and `BuiltWithEditor` (project editor evidence step, choosing from the owner's Marketplace purchases), and `CourseGraduates` (course page, with the graduate's own opt-in). The API client is `src/services/trust.ts`.

## Project Team License on the page

`src/components/TeamLicense.tsx`: `TeamTierEditor` in the product editor (fixed-price license options, starting at 2.5 times the single price for five seats), `TeamPurchaseChoice` on the product page ("Just Me" or "A Project Team", choosing from projects the buyer owns; team licenses use Buy Now, not the cart), and `TeamLibraryInfo` in the library (seats in use, why files are unavailable without a seat, and the owner's Manage Seats).
