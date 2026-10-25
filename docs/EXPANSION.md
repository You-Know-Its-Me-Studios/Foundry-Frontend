# Expansion Routes and Completion

The same React/TypeScript/Vite app serves live Foundry and its demo subdomain. The design, image assignments and category-badge placement are preserved. The live API is selected on the main domain; the demo hostname selects a separate API namespace/database and deterministic adapters. There is no silent mock fallback.

| Routes | Implemented Experience |
| --- | --- |
| `/`, `/projects`, `/projects/:id`, `/projects/:id/roles/:roleId`, `/people`, `/people/:id` | Existing discovery, evidence, profiles, applications and invitations; fit, freshness and linked learning/work/products |
| `/learning`, `/learning/:id` | Search/filter/pagination, seven substantive Foundry-authored starter resources, screening templates, worked content, premium previews and downloads |
| `/learning/reviews`, `/learning/sessions`, `/learning/sessions/:id`, `/learning/tools`, `/crews`, `/crews/:id` | Reviews, workshops/challenges, registration/submission/feedback, actual partner disclosures, persistent crew permissions |
| `/community/:kind/:id` | Credits/confirmations/corrections, practice work, references, contribution plans, wrap-ups, engagements, campaigns, sponsorship and support |
| `/products/:id` | Direct public product preview, license, price, versioned delivery and purchase flow |
| `/pricing`, `/workspace/billing` | Server-owned plans/prices, included and purchased credits, checkout/receipts, subscription management/cancellation and refunds |
| `/workspace/learning`, `/workspace/creator`, `/workspace/editor/:kind/:id` | Connected member/creator management, draft/save/edit/preview/publication and workflow-specific controls |
| `/portfolio/:personId`, `/workspace/publishing`, custom portfolio root | Curated profile work, presentation, metadata/social previews, domain claims/verification and downgrade fallback |
| `/workspace/compare`, `/workspace/analytics` | Saved role comparison and actual signed-in member engagement |
| `/manage/:projectId/:tab` | Existing team/recruitment/progress/terms/settings plus screening, first deliverable, mentoring/setup and wrap-up entry points |
| `/moderation`, `/administration` | Existing and community reports, pricing/policies, content/product review, orders/refunds, credits, partners, inventory and fulfillment |
| `/demo/checkout/:id`, `/demo/billing-portal`, `/demo/seller-onboarding`, `/demo/seller-dashboard`, `/demo/controls`, `/demo/inbox`, `/demo/identity/:provider` | Explicit hosted-demo provider/scenario screens; no real payment, identity verification or email |
| Existing auth/onboarding/settings/help/about/guidelines/terms/privacy routes | Preserved; live versus demo behavior and concise copy updated |

Shared display labels remain explicit; no CSS capitalization rule is used. New forms preserve input after errors, protect unsaved edits and retain saved draft IDs when publication validation fails. Central UI dialogs provide keyboard focus and Escape behavior. Screens consume typed async services; no fixture/storage imports were added to presentation components.

Live and demo persistence details are in [Data Isolation](DEMO-DATA.md). Domain/API ownership and transitions are in [Contracts](EXPANSION-CONTRACTS.md). Provider-dependent financial/domain activation and owner pricing choices are in [Commercial Activation](COMMERCIAL.md). The paid plan never represents verified professional competence.

## Verification

Frontend type checks, unit tests and production build are run before deployment. The baseline 22 browser tests cover the original discovery, recruitment, compensation, profiles, categories/stages/hours, persistence, media and moderation journeys. API browser tests additionally use isolated MongoDB and a temporary private R2 prefix. Expansion browser tests cover live/demo isolation, responsive layouts, payment decline/retry, credit/Plus/product/refund/cancellation, screening customization, resource publication, portfolio publishing, domain simulation, error-preserved profile editing and cross-persona messages.

Representative widths: 375, 768, 1280 and 1440 pixels. Selected actual captures are retained in `screenshots/expansion/`; [Verification](VERIFICATION.md) records final results. Local provider simulations and real deployed read checks are identified separately. No live financial transaction is used as a test.

## Genuine Limits

Live financial activation, real Stripe network tests and actual custom-domain attachment need provider setup. Confirmed partners, sellers, sponsor arrangements and promotional inventory must exist before their live offers are published. Human OAuth consent and human email receipt are not inferred from unit tests. The optional browser-local legacy adapter covers original frontend journeys; use the connected demo for the expansion.
