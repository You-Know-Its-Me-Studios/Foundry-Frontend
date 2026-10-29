# Verification — 2026-10-25

This is a historical verification record. Current 2026-10-28 horizontal Foundry and Alloy layout checks, captures and limitations are recorded in [EDITORIAL.md](EDITORIAL.md) and [ALLOY.md](ALLOY.md). Those layout changes are local and **not deployed**; the older orange/Anton presentation and retired inbox coverage below do not describe the current UI.

## Local Automated Checks

- Backend type checks and production build: passed.
- Backend: **35 tests passed** across account/domain, demo-data and expansion suites.
- Frontend type checks and production build: passed. Vite reports a non-blocking main-chunk size advisory.
- Frontend: **72 unit tests passed**, including labels/currency inputs and escaped portfolio metadata.
- Original browser suite: **22/22 passed** in installed Chrome. Includes discovery/filtering, categories/stages/hours, migrations, full recruitment/offer revisions, team/notifications, invitations, drafts/evidence/publication, updates, paused recruitment, saves, messaging failures/retry, reports/reset, professional profiles and every project image placement.
- API browser journeys: **2/2 passed** with isolated MongoDB, captured mail and an explicit unique R2 QA prefix. Two real test accounts exercised signup/verification, profile and project persistence, recruitment, invalid/revised terms, membership, messages, invitations, uploads/replacement/deletion, progress and saved items. QA objects were cleaned.
- Expansion browser suite: **4/4 passed** with isolated live/demo stores. Covered namespace isolation, widths 375/768/1280/1440, Learning/empty states, payment decline/retry, credit pack, Plus, product download/refund/revocation, cancellation, screening customization, resource publication, portfolio editing/publishing and domain simulation, preserved profile input after a targeted error, reload and the other side of a conversation.

Expansion service tests include concurrent checkout/debit idempotency, included-before-purchased spending, reversals, annual monthly grants, renewal failure/cancellation/downgrade, file access/refunds, fee/margin calculations, private engagement delivery/review, contribution confirmation/correction, practice publication, seller readiness, seats, promotion budgets/deduplication, canonical duplicate/stale events, Stripe signature checks using the real SDK with a local test secret, support totals/privacy, bundle consent/funding, full sample-profile saves, migration blocking and reset isolation. Refund tests reserve unused credits across a provider failure and restore suspended credits exactly once after won disputes.

All database tests use ephemeral replica sets and unique test databases. Neither Foundry nor Foundry_Demo is reset by automated tests. Stripe adapter scenarios are deterministic local tests, not real Stripe sandbox charges. Resend outbound test mail is captured. The R2 browser test uses actual private object storage only under its unique cleanup prefix.

## Rendered Inspection

Actual saved browser captures were opened for the home at desktop/mobile, Learning at desktop/mobile, live pricing, checkout pending/error, Plus billing, administration, screening plan, portfolio and the other-persona message thread. The dark/orange identity, loaded Anton font, heading separation, project artwork and responsive composition were inspected. No horizontal overflow was detected at representative widths. Legacy browser checks also verify all project assets load consistently.

Selected evidence is in Frontend `screenshots/expansion/`. Temporary captures/traces remain under ignored `artifacts/expansion` and `test-results-api`. A capture existing on disk is not by itself a claim it was visually reviewed.

## Atlas Migration

A dry run found no real references to the authorized batch. Applying the transaction moved the original 12 projects, 16 profiles and linked records into Foundry_Demo. Count verification confirmed no showcase profiles/projects/roles/orders remained in Foundry, and anonymous live sessions were preserved. The command only touched the exact tagged batch. No live account, credential or provider identity was copied.

## Deployment Verification

Release checks are performed after the feature commits reach the existing Render/Netlify projects: matching remote commit hashes, CI status, `/ready`, main/demo API namespaces and modes, production cookies/CORS, direct routes, HTTPS, and actual rendered hosts. Final release results are recorded in RELEASE.md.

## Unverified or Limited

Human Google/GitHub consent and provider-console Publishing/Testing-mode settings, human email receipt, real Stripe network test/live mode, and actual user-owned custom-domain binding are not claimed verified. Safari, Firefox, screen readers, penetration testing and load testing were not performed. Existing aggregate domain reads/global revisions are suitable for this initial deployment but need query-level scaling work before high traffic. Pricing/minimums/tax/policies and real commercial inventory need owner approval; see COMMERCIAL.md.
