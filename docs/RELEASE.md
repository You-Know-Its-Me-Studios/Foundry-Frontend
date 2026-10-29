# Alloy Messages, Flux and application branding, 2026-10-29

The production build includes personal-inbox classification, topic-free first-message DM creation, Flux recipient/credit controls and owner-only Room opt-in. Flux purchasing and generation are enabled through the backend's ordinary operational checks. Supported usage settles within the authorized ceiling; answers remain available while incomplete accounting is reconciled or assigned to platform expense. No provider generation or Flux tests were run.

Flux has a persistent navigation entry above the Alloy account footer. Messages keeps its DM-only list and groups New conversation and Search messages in one action row. Server-resolved Full access appears across Flux, Plus, introductions and applicable seller features while preserving actual balances, subscriptions and billing management. No account entitlement properties are modified by this release.

Initial HTML and client navigation use exact `Foundry` / `Alloy` tab titles with each application's existing symbol favicon. Page titles no longer override browser branding. Existing page headings, Foundry appearance and live commercial behavior remain unchanged.

Production compilation/bundling completed, including the Cloudflare Worker. No screenshots, browser automation, new tests or manual test suites were used. Main is pushed normally after Backend deployment. Cloudflare's deployment/version API provides release evidence; final identifiers are retained in the delivery report and Backend `artifacts/flux/release.json`. No Netlify deployment, new hosting, branch or PR is introduced.

---

## Split Front Door correction, 2026-10-28

The owner authorized a direct normal push to `main` and the existing Cloudflare production deployment. This presentation-only release sets Foundry's accent to amber `#FFBF00`, aligns the 68px header and equal-column homepage with concept 5, adds locally bundled Bodoni Moda, retains the real-project spotlight, and uses the outline decoration only when the eligible project result is empty. The homepage retains compact news, learning and footer content with existing data and source permissions. Alloy's separate theme and layout, authentication, payment behavior and runtime settings are unchanged.

Only the production compilation/build is run locally. No tests, new tests, browser automation, screenshots or separate QA are part of this correction; existing automatic CI and repository protections remain unchanged. Deployment completion is established from the Cloudflare build/deployment record tied to the pushed commit. The pre-correction frontend is `792d8b41728913fc621dedc5449322e4f1126186`, Cloudflare deployment `2e37825c-4351-4ea2-a831-b89fdd0e8e9c`, version `3e992dff-367b-49da-9331-c9e94cb49c5d`. Roll back by restoring that Worker version and reverting the correction through normal Git history, without changing backend configuration or financial records.

## Scheduled Payment Runtime Correction, 2026-10-28

The first actual production Cron invocation failed before the backend request. Cloudflare Workers rejects fetch redirect=error, although Node accepts it. The edge trace reported four TypeErrors; no maintenance record was falsely marked complete. The coordinator now uses redirect=manual and treats every3xx as a configuration error without following it or forwarding its HMAC. Five focused tests cover signing, bounded retries, redirects and configuration rejection; typechecks passed. Running the actual corrected function on Cloudflare remote preview with the existing secret returned completed/live on the first request. This is provider-runtime/manual-trigger evidence; the later automatic Cron receipt remains separately recorded in Backend/artifacts/stripe/launch/.

# Live Stripe Launch, 2026-10-28

The owner authorized live release and activation after checks, with a $0 new-service budget. Backend deployment precedes these controls. Per-item tax-classification selections use backend-provided options, preserving item-specific prices and existing shared field/action spacing. No homepage, navigation, authentication or MFA redesign.

The existing Cloudflare Worker schedules every15 minutes and signs a fixed backend maintenance request with a server-only secret. Four bounded attempts handle Render cold starts; invalid readiness/protocol/HTML cannot confirm success. MongoDB leases and existing financial idempotency own durable state. No browser polling, public command runner, paid service or always-on personal machine. Free-plan evaluation:96 scheduled invocations/day, at most four fetches each, eight-minute bounded I/O wait within15-minute Cron duration;10ms CPU allowance is distinct from network wait. Actual trigger receipt is required after deployment before claiming operational scheduling.

Local frontend/Worker typechecks,236 tests, production build and16 Worker routing checks passed. Existing chunk-size advisory remains. No visual audit or live transaction was performed. New downloadable Marketplace file publication remains blocked by the unconfigured genuine private scanner, rather than disabling independent payment paths.

Pre-launch main9e5d36c47cc27dfff3c7dfcd0baae4a3bf6bc23e; Cloudflare version a1eb2f6b-3cd2-402a-840e-0ee38c9b682f. Disable backend payment gates first for rollback, preserve secrets/data, restore that Cloudflare version and the backend commit recorded in Backend/docs/RELEASE.md. The feature is deployed as Frontend **4a33a111c5d331295c128d58ea9c219152fa26d4**, Cloudflare deployment e5e974c4-ff0c-41b2-96bc-b355e3e3ad1c / version2bcacfa5-ffab-4845-a6dc-a1c91fa54561. Backend **90ac2184af819da8c881d17d7c55ed59ebdb02fc** deployed first, then loaded the authorized live configuration. Both main CI checks passed. Five served JS/CSS assets matched the explicit production-API build bytes; seven route HTTP checks returned the application. These are technical checks, not visual or owner-authenticated journey approval.

Production APIs confirm live mode, approved pricing-2 at the unchanged prices and paid Marketplace availability. Author-selected per-item tax classification and all identity/agreement/ownership rules remain. The approved weekly schedule is Monday09:00 America/New_York. The Worker cron */15 * * * * is registered; its first automatic invocation is recorded separately from manual protocol proof in Backend/artifacts/stripe/launch/final.json. A genuine unpaid live expired-session event reached both platform consumers with one receipt each after duplicate resends; no order, benefit or real transaction was created.

New downloadable Marketplace files remain quarantined because no compatible genuine private scanner is available on existing free compute. Dashboard-only support/receipt preferences remain unverified; no financial agreement was accepted by the agent. Subsequent documentation commits may advance production without changing feature bytes. Actual final deployment revisions,13-offer matrix and capability limits are in Backend/docs/RELEASE.md, Backend/docs/COMMERCIAL.md and Backend/artifacts/stripe/launch/.

---

# Payment Dashboard Release, 2026-10-28

The authorized release includes refund-intent retry preservation, shared field/action spacing and the owner-only Store Payouts dashboard through `e79cd11`. The backend is deployed first. All payment gates stay disabled; deployment is not live-payment activation. No sandbox data, test account IDs, catalog IDs or credentials are bundled.

The existing main/Cloudflare Workers Builds workflow is retained. Before this release production was `010f7006a33ea3382b18d8cc3c19bcf7b44b8f95` at Cloudflare version `5112a108-6e9b-4f10-9407-8536b5f91e45`. Roll back to that version if necessary while keeping backend payments disabled, then revert main through normal history. Preserve database records and the owner's MFA key. The detailed backend migration/rollback and configuration record is Backend/docs/RELEASE.md.

Local frontend/Worker typechecks,232 tests, production build and16 local Worker routing checks passed. Existing chunk-size advisory remains. These checks are technical evidence, not visual approval. Production builds must explicitly use `VITE_DATA_SOURCE=api` and `VITE_API_BASE_URL=https://api.joinfoundry.xyz/api`; only public API settings belong in the bundle. The initial payment dashboard deployment completed as `ad543ae7c7dcafa2fe9845d6769247d4465a67cb`: production build a6650239-76fc-4bf0-8c5c-696ab72c9831, version8b65af8f-09e9-4a44-b59f-0a8317735fb4 at100%. Backend `3a0c90ec9a37f071543c6aef58972dda5ffdc82e` was live first. Both main CI checks passed, and all five served JS/CSS assets matched the production candidate bytes.

Actual read-only browser checks passed for protected store/Billing routes, preserved sign-in return paths, Back/reload, cross-origin session initialization and disabled payment configuration. Anonymous Payouts APIs return401. No production storefront exists, so populated owner/staff histories remain isolated-test evidence; no live sample data or transaction was created. No screenshot or visual audit was performed. Subsequent documentation-only deployment revisions are recorded in Backend/artifacts/stripe/release/final.json. The consolidated activation requirements are Backend/docs/COMMERCIAL.md; payments remain disabled.

---

# Live and Demo Release

Verified October 25, 2026. Feature commits: Backend `86d943718c16a9609089fbebb2dd5463ff9730f0`; Frontend `a94c63e27f990bcf758ea5aac286682d322fec23`. Both were pushed to the correct private repositories on main, remote hashes matched, and their GitHub checks passed. Render deployed the backend commit; the frontend Action deployed the prebuilt Vite bundle and portfolio metadata Edge Function to the existing Netlify project.

| Environment | Website | MongoDB | Financial Behavior |
| --- | --- | --- | --- |
| Live | https://joinfoundry.xyz | Foundry | Real persisted workflows; payments disabled |
| Demo | https://demo.joinfoundry.xyz | Foundry_Demo | Same application; persistent simulated providers/personas |
| API | https://api.joinfoundry.xyz | Explicit store per namespace | Live `/api`; demo `/api/showcase/domain` |

The authorized original batch moved transactionally: 12 projects, 16 profiles and their linked recruitment/messages. No real accounts or credentials were copied. Live has no showcase members, projects, orders or credit transactions. Demo has 16 explicitly fictional accounts/profiles and 12 projects; 15 profiles are publicly discoverable because the moderator is excluded. Financial, session, upload and activity collections also remain separate. No production database was reset. Original artwork and category-badge placement were preserved.

Connected scope includes Learning/screening, contributions and confirmations, breakdowns, reviews/practice, mentoring, references, crews, sessions/challenges, contribution plans, fit/feedback/comparison/freshness/wrap-ups, all ten commercial channels, author/seller administration, reporting, private delivery and explicit provider activation gates. See [Scope](EXPANSION-SCOPE.md) and [Contracts](EXPANSION-CONTRACTS.md).

## Verification

- Backend: 35 tests, type checks and production build passed. Frontend: 72 unit tests, type checks and production build passed.
- Browser: original 22 journeys passed; two connected-account/R2 journeys and four expansion journeys passed against isolated MongoDB and captured email. The two purchase/publication browser journeys passed again after final interface changes.
- Actual deployed main/demo pages were opened in installed Chrome at 375, 768, 1280 and 1440 pixels. Checked home, discovery, Learning, pricing, Help, Threadline detail, demo product/resource, public portfolio and demo billing. Saved captures include populated, empty, pending and disabled states; isolated captures additionally show successful and failed checkout, refund/cancellation, preserved form input and cross-persona messages.
- Main returned seven authored free resources and no demo records. Demo returned its sample projects, people and eight resources. Its sign-in selected Avery while the live session stayed signed out in the same browser context.
- Both API cookies were host-only, Secure, HTTP-only and SameSite=Lax, with distinct names. Unrelated origins received 403. HTTPS, the www canonical redirect, direct SPA routes and server-rendered portfolio social metadata passed. No browser exceptions or failed image/font/script/style requests occurred in the deployed route check.
- A tablet-header spacing issue found in the screenshots was corrected; keyboard Enter, Escape and focus return were checked at 768 pixels. No horizontal overflow was detected at representative widths.
- The corrected frontend commit `82f1d31` and backend release `5f5101a` passed their subsequent checks and deployments. The full hosted route check passed again after that frontend deployment, including tablet menu keyboard operation.
- Hosted demo checkout was exercised through the real interface: decline, retry, credit-pack payment, reload and Plus activation. Exactly two simulated orders and their tagged credit ledger records were created in Foundry_Demo. Atlas confirmed zero orders or credit ledger records in live Foundry afterward. No Stripe charge occurred. The Contributor persona now has demo Plus and 20 purchased demo credits for showcasing the account.
- Actual isolated R2 QA uploads were cleaned. Hosted checks did not create live test users, publish fake live commercial inventory, reset the shared demo or initiate real financial transactions.

Frontend `scripts/verify-release.mjs` repeats the non-destructive hosted checks and writes `artifacts/release/checks.json` plus captures. Curated, opened evidence is retained in Frontend `screenshots/expansion/production/`; broader local-flow evidence is in `screenshots/expansion/`.

## Activation and Limits

Live Stripe configuration is absent and payments remain disabled. Current provider test results are deterministic adapters and local SDK signature checks, not real Stripe network transactions. [Commercial Activation](COMMERCIAL.md) provides the consolidated checklist for test keys/webhooks, Billing/Connect setup, actual pricing/minima/tax/refund policy approval, seller and inventory review, and optional real portfolio-domain binding. The owner must create and verify a live account before an explicit administrator grant; no first-user admin rule exists.

Human Google/GitHub consent, provider-console Testing-mode settings, human email receipt, real custom-domain attachment, Safari/Firefox, screen readers, penetration tests and load tests remain unverified. Aggregate domain reads/global revisions need query-level scaling before high traffic. The frontend build reports a non-blocking chunk-size advisory. Existing core provider integrations are retained; none of these limitations is presented as completed verification.
