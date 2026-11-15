# Verification — 2026-10-25

This is a historical verification record. Current 2026-10-28 horizontal Foundry and Alloy layout checks, captures and limitations are recorded in [EDITORIAL.md](EDITORIAL.md) and [ALLOY.md](ALLOY.md). Those layout changes are local and **not deployed**; the older orange/Anton presentation and retired inbox coverage below do not describe the current UI.

## Local Automated Checks

- Backend type checks and production build: passed.
- Backend account/domain and expansion checks were recorded as passing at this historical revision.
- Frontend type checks and production build: passed. Vite reports a non-blocking main-chunk size advisory.
- Frontend: **72 unit tests passed**, including labels/currency inputs and escaped portfolio metadata.
- API browser journeys: **2/2 passed** with isolated MongoDB, captured mail and an explicit unique R2 QA prefix. Two real test accounts exercised signup/verification, profile and project persistence, recruitment, invalid/revised terms, membership, messages, invitations, uploads/replacement/deletion, progress and saved items. QA objects were cleaned.
- Expansion browser journeys recorded Learning/empty states, payment decline/retry, credit pack, Plus, product download/refund/revocation, cancellation, screening customization, resource publication, portfolio editing/publishing, preserved profile input after a targeted error, reload and conversations between accounts at widths 375/768/1280/1440.

Expansion service checks include concurrent checkout/debit idempotency, included-before-purchased spending, reversals, annual monthly grants, renewal failure/cancellation/downgrade, file access/refunds, fee/margin calculations, private engagement delivery/review, contribution confirmation/correction, practice publication, seller readiness, seats, promotion budgets/deduplication, canonical duplicate/stale events, Stripe signature checks using the real SDK with a local test secret, support totals/privacy and bundle consent/funding. Refund checks reserve unused credits across a provider failure and restore suspended credits exactly once after won disputes.

## Rendered Inspection

Actual saved browser captures were opened for the home at desktop/mobile, Learning at desktop/mobile, pricing, checkout pending/error, Plus billing, administration, screening plan, portfolio and a conversation between accounts. The then-current dark/orange identity, Anton font, heading separation, project artwork and responsive composition were inspected. No horizontal overflow was detected at representative widths during that historical inspection.

Selected evidence is in Frontend `screenshots/expansion/`. Temporary captures/traces remain under ignored `artifacts/expansion` and `test-results-api`. A capture existing on disk is not by itself a claim it was visually reviewed.

## Deployment Verification

Release evidence distinguishes matching remote commit hashes, CI status, `/ready`, production cookies/CORS, direct routes, HTTPS and actual rendered hosts. Final release results are recorded in RELEASE.md. No tests, lint, typechecks, builds or browser QA were run for the current implementation pass.

## Unverified or Limited

Human Google/GitHub consent and provider-console Publishing/Testing-mode settings, human email receipt, real Stripe network test/live mode, and actual user-owned custom-domain binding are not claimed verified. Safari, Firefox, screen readers, penetration testing and load testing were not performed. Existing aggregate domain reads/global revisions are suitable for this initial deployment but need query-level scaling work before high traffic. Pricing/minimums/tax/policies and real commercial inventory need owner approval; see COMMERCIAL.md.
