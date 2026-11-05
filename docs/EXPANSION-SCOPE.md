# Product and Commercial Expansion

Started 2026-10-24 after completing the integrated-backend/showcase deployment. Baselines: Backend `30e0f31`, Frontend `5ca2948`; both private repositories were clean and pushed, both Actions checks passed, Render was live and the restored homepage was checked in Chrome. Preserve the authorized `foundry-showcase-v1` batch.

The routes, API contracts, persistence and connected UI in this matrix are implemented. Live financial activation remains disabled. Verification coverage and provider-dependent limits are recorded in VERIFICATION.md and COMMERCIAL.md; implementation is not a claim of verified real charges or payouts.

Latest steering: the main domain serves the full live application with real persistence; payment activation remains disabled. `demo.joinfoundry.xyz` uses the same application/routes/features with working demo adapters. The owner configured its CNAME and the existing Netlify project now includes the hostname; HTTPS resolves successfully and preserves the demo hostname. Use separate databases in the same Atlas cluster: `Foundry` for live records and sessions; `Foundry_Demo` for all sample records, demo sessions and simulated commerce. Migrate only the original tagged showcase batch after reference checks. Do not copy real accounts, credentials or provider identities. Demo payments use a deterministic provider and never send real email, make charges or initiate payouts. Keep both sites on the same codebase for feature parity.

| Capability | Routes / API Boundary | Storage | Required Verification | External Dependency |
| --- | --- | --- | --- | --- |
| Learning and free/paid resources | `/learning`, resource detail/editor; community services | Resources, contents and file versions | Search, publication, private access | Paid checkout activation only |
| Credits and confirmed contributions | Project/profile work panels; community services | Contribution submissions, confirmations, corrections | Actual collaborators, withdrawal, moderation | None |
| Breakdowns, review requests and practice | Learning and member workspace | Breakdowns, reviews, practice submissions/feedback | Explicit publication, visibility, paid review access | Connect for paid reviews |
| Mentored openings and working setup | Role detail and recruitment settings | Role plans linked to existing roles/milestones | Mentorship separate from compensation, first deliverable | None |
| Owner references | Project/profile context | Collaboration references and responses | Membership eligibility, visibility, reports | None |
| Crews/studios | `/crews`, workspace | Crews, consented memberships, project links | Owner/manager/member permissions | None |
| Sessions | Learning/session detail, workspace | Timed Sessions, registrations, submissions | External links, capacity, eligibility, feedback | Checkout for paid places |
| Challenges | Learning/challenge directory, existing detail URLs, workspace | Evergreen materials, file versions, access grants | Publication, inspection, free/paid downloads | One-time material checkout |
| Fit, feedback, comparison and freshness | Role/profile/recruitment/saved views | Role plans, feedback, reconfirmation dates | Explainable differences, same-role criteria | None |
| Wrap-ups | Project management and public project | Outcomes, lessons, explicitly linked credits/resources | Preserve paused/ended contributions | None |
| A: Outreach purchases | Contextual introduction quote; Billing | Allowance grants, purchases, spends, reversals, relationships | Atomic creation/debit, concurrency, demo exclusion | Stripe Checkout for packs |
| B: Free / Plus | `/pricing`, Billing | Versioned pricing, subscriptions, entitlements | Monthly grants including annual plans, downgrade, cancellation | Stripe Checkout/Billing/Portal |
| C: Paid work/services | Offer/engagement detail, Billing | Accepted quotes, orders, deliveries, disputes/refunds | Cash-only fee basis, permissions, settlement idempotency | Stripe Checkout/Connect |
| D: Premium resources | Resource preview/access | Orders, file versions, access grants | Author access, Plus eligibility, secure downloads | Stripe for purchases |
| E: Member products | Direct product URL, creator management | Products, versions, licenses, purchases | Seller review, downloads, refunds/revocation | Stripe Connect |
| F: Portfolio publishing | Public portfolio, publishing settings | Curated sites, domain claims, aggregate engagement | Plus gating, ownership TXT, routing conflicts | Optional hosting API for custom domains |
| G: Partners/deals | Learning-linked directory, administration | Verified offers, click and confirmed conversion records | Disclosure, expiry, eligibility, no click-as-revenue | Actual partner agreements |
| H: Promotions | Contextual sponsored slot, campaign editor/admin | Inventory, campaigns, prepaid orders, event ledger | Approval, self/invalid exclusion, dedupe, budget limits | Stripe; actual approved inventory |
| I: Sponsorship | Session proposal/admin | Sponsor proposals, invoices, fulfillment | Real sponsor confirmation, controlled publication | Real sponsor; Stripe for payment |
| J: Project support | Project support panel | Support purposes, orders, donor privacy, refunds | Actual successful totals only, no investment claims | Stripe Connect |
| Owner administration/reporting | `/administration` and typed admin API | Pricing revisions, audit log, financial/event aggregates | Explicit admin grant, private records, demo exclusion | None for controls |
| Provider safety | Raw signed webhook, reconciliation job | Provider events, checkout attempts, audit trail | Disabled/test/live, duplicates/order, no redirect fulfillment | Stripe credentials absent at inspection |
| Additive migration and existing journeys | Existing auth/discovery/recruitment/messages | Existing collections preserved | Baseline 66 + 14 unit/API and 22 + 2 browser tests | Existing providers retained |

## Configuration and Activation

Existing `.env` files are ignored and were not printed. A names-only check found no Stripe secret, webhook secret or payment-mode configuration. Production financial activation must remain disabled. Proposed development prices are not approved live prices. No paid inventory, partner discount, sponsor or financial transaction may be invented or seeded into production.

## Working Notes

Use the established service construction points and API/session middleware. New collections use additive idempotent indexes/migrations. Preserve typed IDs linking to existing people/projects/roles/milestones. Isolated tests use replica sets and captured email. Real financial calls must never be used as tests without explicit test-mode configuration.
