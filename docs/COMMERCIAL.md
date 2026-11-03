# Commercial Services and Activation

The owner authorized the live Stripe launch after checks on October28,2026. Production availability follows the backend runtime and approved immutable pricing version; actual deployment/activation evidence is in Backend/docs/RELEASE.md and Backend/artifacts/stripe/launch/. The demo remains isolated in Foundry_Demo. Missing credentials never select simulated success. The $0 new-service budget is preserved.

## Implemented Channels

| Channel | Member Interface | Server Authority |
| --- | --- | --- |
| Introductions | Invitation/interest/crew cost, Billing, packs | Transactional allowance ledger, relationship deduplication, debit only with successful creation, refunds/reservations/reversals |
| Membership | Pricing, monthly/annual Checkout, Billing/Portal, cancellation | Canonical subscriptions, monthly anniversary allowances even for annual billing, entitlements and downgrade |
| Paid Work and Services | Accepted offer/review to scoped engagement, agreement, payment, delivery/review | Immutable accepted financials, party permissions, payment state, refunds/disputes, provider-managed payouts |
| Premium Learning | Resource preview, contents, author, price/Plus, private downloads | Review/publication rules, purchases and active Plus eligibility; funded creator bundle requires explicit consent |
| Creator Products | Public direct URL, license, preview, versions, creator management | Seller readiness, commission, retained file versions and purchased update policy, authorized download, refunds |
| Portfolio Publishing | Curated work, themes, publishing settings, custom-domain verification | Plus gating, unique ownership claims, DNS proof and hosting adapter; free profile survives downgrade |
| Tools and Deals | Learning-linked directory and disclosures | Actual confirmed offers only, eligibility/expiry, clicks distinct from confirmed conversions |
| Promotions | Available inventory, creative/dates/targeting/budget, approval, reporting | Prepaid funding, atomic budget limits, signed actor-bound events, daily deduplication, invalid/self exclusion |
| Sponsorships | Proposal, sponsor confirmation, invoice checkout and fulfillment | Controlled approval, confirmed sponsor, payment and fulfillment records; no invented inventory or sponsors |
| Project Support | Purpose, amount, donor privacy, funding history | Successful payments less refunds/tax, cash-only fee, seller readiness, no investment claim |

Free registration needs no card. Browsing, applications, replies and existing collaboration conversations remain free. A paid plan does not certify competence. Compensation preferences, role/offer terms and paid engagement financials remain separate.

## Pricing and Money

`src/expansion/pricing.ts` supplies the initial **unapproved development defaults**. Revisions are server-owned, immutable versions managed through Administration. Defaults: Free 10 introductions/month; pack 20/$4.99; Plus 50/month including Free, $9.99/month or $99/year; eligible seller transactions 10%; support 5%. The owner approved these existing fixed amounts for live use; the runtime still requires an approved pricing version rather than treating development defaults as activation. No invented paid catalog, discount, sponsor, partner or promotional inventory is automatically published in Foundry.

Money uses integer USD cents. Quotes expire after 15 minutes and snapshot the accepted price, fee, seller proceeds, policy, version and update access. Customer tax is disclosed before payment and, when configured, calculated at Checkout. For new third-party sales Foundry centrally collects payment, separately records tax and seller liabilities, deducts the approved commission and actual seller-attributed costs, and initiates eligible weekly distributions/bank payouts Monday09:00 America/New_York. Foundry bears its own offer costs. No new surcharge or reserve is introduced. Historical orders retain their original payment/accounting flow. Backend/docs/SELLER-PAYOUTS.md is authoritative.

The indicative US cost defaults are 2.9% + 30 cents for card processing, 0.7% for Billing, and Connect platform-set pricing of $2/month per active seller plus 0.25% + 25 cents per payout. Administration shows conservative one-transaction/one-payout allocations. A $5 cash transaction at 10% yields a roughly **-$2.21** margin under that conservative allocation; a $1 support payment at 5% yields roughly **-$2.53**. These are historical cost illustrations, not a profitability claim or a purchase floor. The owner requires no Foundry minimum purchase price and selected seller-borne actual costs with weekly distribution. Actual account, country, card, tax-service and dispute fees may differ. Known provider costs and estimated margins are labeled separately; marketplace volume and platform fees are never labeled net profit.

Primary references checked during implementation: [Connect pricing](https://stripe.com/connect/pricing), [Payments pricing](https://stripe.com/pricing), [Billing pricing](https://stripe.com/billing/pricing).

## Selected Stripe Flow

The adapter uses Checkout, Billing and Express Connect with destination charges for seller transactions. A platform application fee is retained and the remainder transfers to the onboarded seller account. Stripe controls payout timing/readiness; Foundry does not hold milestone funds in escrow. The platform is responsible for its charges, processing costs, refunds and disputes under this selected flow. Stripe is not assumed to be merchant of record.

The raw webhook endpoint is `/api/payments/webhook`. Signatures, mode and canonical provider state are checked. Checkout redirects never grant access. Stable idempotency keys, unique database records, wallet transactions and reconciliation leases handle retries/duplicates. Delayed events re-read canonical state. Purchased credits do not expire; included allowances expire and are spent first. Refunds reserve unused pack credits and pause campaign spending before contacting the provider. Used packs require individual review. Won disputes restore unused suspended credits once per dispute cycle.

Refund requests are distinct from provider-confirmed refunds. Provider failures leave a recoverable pending request, not a fake success. Purchased access is revoked on confirmed full refund/dispute; prior paid file versions remain available while entitled. Failed renewal removes Plus benefits while preserving profiles, projects, messages, purchases and unused purchased credits. Subscription invoices/payment methods are managed through the provider Billing Portal; the app also retains its accepted checkout/order history.

Provider guidance: [Connect](https://docs.stripe.com/connect), [Destination charges](https://docs.stripe.com/connect/destination-charges), [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment), [Subscriptions](https://docs.stripe.com/billing/subscriptions/overview), [Webhooks](https://docs.stripe.com/webhooks).

## Consolidated Activation Checklist

1. Keep using the existing ignored Backend `.env`. Add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `PAYMENTS_MODE=test` when the Stripe account/test environment is ready. No separate credentials file is needed. The frontend never receives these keys.
2. Configure the Stripe webhook at `https://api.joinfoundry.xyz/api/payments/webhook` for Checkout completion/async outcomes, subscription/invoice changes, charge refunds/disputes, connected-account updates and payouts. Enable the matching connected-account events. Configure Billing Portal cancellation, payment methods and invoice history; complete Express Connect platform and seller requirements.
3. Run real provider **test-mode** checkout, renewal/failure, refund, dispute and onboarding checks. Current automated provider tests are isolated deterministic adapters plus local Stripe signature verification; they are not evidence of a Stripe test charge. Never use live charges, refunds or payouts as tests.
4. Approve actual prices, minima, refund/dispute policy, fee payer, tax handling/registrations, seller eligibility and consumer terms. Confirm real account/country fees, including tax-service and cross-border costs. Set the reviewed pricing version approved and configure tax before selecting `PAYMENTS_MODE=live` and `STRIPE_LIVE_APPROVED=true`. The server rejects live checkout without all these gates.
5. Optional real portfolio domains require a dedicated runtime `PORTFOLIO_NETLIFY_TOKEN` and `PORTFOLIO_NETLIFY_SITE_ID`, plus owner DNS proof. They deliberately do not reuse a deployment token. Without them, DNS verification can finish and hosting remains pending. `PORTFOLIO_CNAME_TARGET` defaults to the existing Netlify target. No domains or paid hosting plans are purchased automatically.
6. Publish actual creator products/resources, partner agreements, promotional inventory and sponsor arrangements through Administration. Drafts and demo examples do not establish real offers or revenue. Resource bundles require creator acceptance and an operator-recorded existing funding reference; recording one does not initiate a payment.
7. Create/verify the owner's live account, then explicitly grant its handle with `npm run administrator -- handle grant`. No first-user administrator rule exists. Moderator grants remain a separate operator command.

Google/GitHub human consent and provider-console access, human email receipt, actual custom-domain attachment and Stripe network test-mode flows remain unverified unless separately recorded in Verification. Existing authentication, Resend, R2 and MongoDB integrations are preserved.

## Live Launch Limits

Fixed offers resolve the existing live catalog Prices, with exclusive tax. Variable paid resources, sessions, engagements and project support require their actual item tax classification; Marketplace items retain their explicit classification. Terms consent, no-charge preorder setup and exact-amount debt repayment preserve the approved compatibility rules. Provider promotion codes remain disabled to prevent quote mismatch.

New downloadable Marketplace files remain quarantined until genuine private scanning is available; no compatible automatic scanner was established within existing free compute. Independent payment paths are not blocked by that infrastructure limit. The owner completes any real identity/signature or provider-only financial acknowledgement; none is fabricated. No completed live charge or bank payout is claimed from configuration checks.

## Course Commerce (2026-10-31)

Structured Course purchases use the existing seller/tax/consent/quote/confirmed-payment flow, separately from Flux and Plus. Initial regular price/free-paid status is locked; temporary sales display the backend's current price. Future published updates are included. Billing links to Course content and purchase/refund status. Pending refunds retain access; confirmed full refunds revoke protected lessons while preserving public preview, history and eligible reviews.

Refund eligibility/timing remains an owner policy decision; no automatic Course refund policy was invented. Creators provide evidence, while Foundry controls financial decisions. The Course catalog product and real provider/scanner boundaries are documented in Backend `docs/COURSE-SDK-IMPLEMENTATION.md`; source implementation is not evidence of live Course payment activation. Existing Plus/Flux/catalog pricing and entitlement behavior are unchanged.
## Shared Usage-Limit Dialog

`src/usage/UsageLimitNotice.tsx` handles typed backend allowance errors in Foundry and Alloy. It adapts the supplied Paywall 4 hierarchy to existing charcoal/amber styling: relevant limit heading, explanation, real usage/balance information and a separate options card. It is an in-context native dialog with Close, Escape/focus behavior inherited from the shared Modal, responsive sizing and bounded viewport scrolling. Wallet balances have no percentage meter; unlimited/zero grants and confirmed reset times have explicit representations.

The API layer announces only validated `USAGE_LIMIT` payloads for its captured app/account. The dialog clears with account/session changes and fences obsolete refreshes. It never stores composer drafts, submits the blocked action, automatically retries, or purchases anything. Billing/management links open real existing destinations in another tab, preserving the original page and its in-memory work with a validated internal return context. Returning focus, an actual reset boundary, or Check Availability refreshes only this limit. The user explicitly retries afterward.

Connected workflows include introductions, Flux credit quote/reservation, Marketplace release slots/cart/discounts, Plus portfolio/domain tools and alerts/analytics, Sessions, test attempts, exercise feedback and promotion limits. Client-side allowance disabling was removed where it prevented the authoritative action from producing this notice. Permission checks and normal validation remain. Pricing components and purchase behavior are retained. No global quota load was added.

Source implementation/review only before the authorized main push. No local tests, builds, type checks, browser checks, screenshots, benchmarks or QA were run. Runtime, visual and device acceptance remain unverified; provider deployment status is recorded separately.

