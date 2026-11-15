# Expansion Routes and Completion

The React/TypeScript/Vite application uses Foundry's authenticated API. The design, image assignments and category-badge placement are preserved. API failures remain visible rather than substituting fictional records.

| Routes | Implemented Experience |
| --- | --- |
| `/`, `/projects`, `/projects/:id`, `/projects/:id/roles/:roleId`, `/people`, `/people/:id` | Existing discovery, evidence, profiles, applications and invitations; fit, freshness and linked learning/work/products |
| `/learning`, `/learning/:id` | Search/filter/pagination, Resource authoring, worked content, premium previews and downloads |
| `/learning/sessions`, `/learning/sessions/:id`, `/learning/tools`, `/crews`, `/crews/:id` | Workshops/challenges, registration/submission/feedback, actual partner disclosures, persistent crew permissions |
| `/community/:kind/:id` | Credits/confirmations/corrections, practice work, references, contribution plans, wrap-ups, engagements, campaigns, sponsorship and support |
| `/products/:id` | Direct public product preview, license, price, versioned delivery and purchase flow |
| `/pricing`, `/workspace/billing` | Server-owned plans/prices, included and purchased credits, checkout/receipts, subscription management/cancellation and refunds |
| `/workspace/learning`, `/workspace/creator`, `/workspace/editor/:kind/:id` | Connected member/creator management, draft/save/edit/preview/publication and workflow-specific controls |
| `/portfolio/:personId`, `/workspace/publishing`, custom portfolio root | Curated profile work, presentation, metadata/social previews, domain claims/verification and downgrade fallback |
| `/workspace/compare`, `/workspace/analytics` | Saved role comparison and actual signed-in member engagement |
| `/manage/:projectId/:tab` | Existing team/recruitment/progress/terms/settings plus screening, first deliverable, mentoring/setup and wrap-up entry points |
| `/moderation`, `/administration` | Existing and community reports, pricing/policies, content/product review, orders/refunds, credits, partners, inventory and fulfillment |
| Existing auth/onboarding/settings/help/about/guidelines/terms/privacy routes | API-backed account workflows and public information/policies |

Shared display labels remain explicit; no CSS capitalization rule is used. New forms preserve input after errors, protect unsaved edits and retain saved draft IDs when publication validation fails. Central UI dialogs provide keyboard focus and Escape behavior. Screens consume typed async services; no fixture/storage imports were added to presentation components.

## Verification

Existing verification workflows cover the API application. API browser harnesses use isolated MongoDB and a temporary private R2 prefix. Earlier expansion records cover responsive layouts, payment decline/retry, credit/Plus/product/refund/cancellation, recruitment editing, resource publication, portfolio publishing, error-preserved profile editing and conversations between accounts. These historical records do not establish the current revision's runtime behavior. No tests, builds, lint, typechecks or browser QA were run for the current implementation pass.

Representative widths: 375, 768, 1280 and 1440 pixels. Selected actual captures are retained in `screenshots/expansion/`; [Verification](VERIFICATION.md) records final results. Local provider simulations and real deployed read checks are identified separately. No live financial transaction is used as a test.
