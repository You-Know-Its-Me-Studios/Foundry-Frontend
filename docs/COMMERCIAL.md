# Commercial Services and Activation

## Implemented Channels

| Channel                | Member Interface                                                                | Server Authority                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Project bids           | Project/role proposal cost, Billing                                             | Transactional allowance ledger, proposal idempotency, debit only with successful submission                                 |
| Membership             | Pricing, monthly/annual Checkout, Billing/Portal, cancellation                  | Canonical subscriptions, monthly anniversary allowances even for annual billing, entitlements and downgrade                 |
| Paid Work and Services | Accepted offer/review to scoped engagement, agreement, payment, delivery/review | Immutable accepted financials, party permissions, payment state, refunds/disputes, provider-managed payouts                 |
| Premium Learning       | Resource preview, contents, author, price/Plus, private downloads               | Review/publication rules, purchases and active Plus eligibility; funded creator bundle requires explicit consent            |
| Creator Products       | Public direct URL, license, preview, versions, creator management               | Seller readiness, commission, retained file versions and purchased update policy, authorized download, refunds              |
| Portfolio Publishing   | Curated work, themes, publishing settings, custom-domain verification           | Plus gating, unique ownership claims, DNS proof and hosting adapter; free profile survives downgrade                        |
| Tools and Deals        | Learning-linked directory and disclosures                                       | Actual confirmed offers only, eligibility/expiry, clicks distinct from confirmed conversions                                |
| Promotions             | Available inventory, creative/dates/targeting/budget, approval, reporting       | Prepaid funding, atomic budget limits, signed actor-bound events, daily deduplication, invalid/self exclusion               |
| Sponsorships           | Proposal, sponsor confirmation, invoice checkout and fulfillment                | Controlled approval, confirmed sponsor, payment and fulfillment records; no invented inventory or sponsors                  |

Free registration needs no card. Browsing, interest messages, replies and existing conversations remain free; new successful proposals use the monthly or purchased project-bid allowance. A paid plan does not certify competence. Compensation preferences, role/offer terms and paid engagement financials remain separate.

## Pricing and Money

`src/expansion/pricing.ts` supplies the initial **unapproved development defaults**. Revisions are server-owned, immutable versions managed through Administration. Defaults: Free 10 project bids/month; Plus 50/month, $19/month or $190/year; Pro 150/month, $39/month or $390/year; eligible seller transactions 10%; project contributions are retired. The owner approved these existing fixed amounts for live use; the runtime still requires an approved pricing version rather than treating development defaults as activation. No invented paid catalog, discount, sponsor, partner or promotional inventory is automatically published in Foundry.

Money uses integer USD cents. Quotes expire after 15 minutes and snapshot the accepted price, fee, seller proceeds, policy, version and update access. Customer tax is disclosed before payment and, when configured, calculated at Checkout. Seller sales are direct charges on the seller's own Stripe account; Foundry takes its fee as the application fee and Stripe pays the seller on the seller's own schedule. Backend/docs/COMMERCIAL.md is authoritative.

**Seller net preview.** `src/components/SellerNetPreview.tsx` is the one breakdown shown wherever a seller sets a price: Marketplace products (each license price and the Project Team License price), paid courses and course sales, resources, sessions, challenges, and Glint Studio (the game price and a sale). It lists the price, Foundry's fee at the seller's own rate, card processing estimated from the server's `processingBps` and `processingFixed` (2.9% + $0.30), and what the seller keeps, then says actual card fees depend on the seller's own Stripe account and that taxes are separate. Every rate comes from the server: the store allowance's `commissionBps` for Marketplace products, and `membership.platformFeeBps` in the `/commerce/pricing` response elsewhere. It shows nothing for a free item, never compares plans and never prompts an upgrade. A store's fee is sent only to the store's owner, so store staff do not see the breakdown. Glint Studio's sale break-even figure uses the same calculation (`sellerNet`).

The indicative US cost defaults are 2.9% + 30 cents for card processing, 0.7% for Billing, and Connect platform-set pricing of $2/month per active seller plus 0.25% + 25 cents per payout. Administration shows conservative one-transaction/one-payout allocations. A $5 cash transaction at 10% yields a roughly **-$2.21** margin under that conservative allocation. These are historical cost illustrations, not a profitability claim or a purchase floor. The owner requires no Foundry minimum purchase price and selected seller-borne actual costs with weekly distribution. Actual account, country, card, tax-service and dispute fees may differ. Known provider costs and estimated margins are labeled separately; marketplace volume and platform fees are never labeled net profit.

Primary references checked during implementation: [Connect pricing](https://stripe.com/connect/pricing), [Payments pricing](https://stripe.com/pricing), [Billing pricing](https://stripe.com/billing/pricing).

## Selected Stripe Flow

Seller sales (Marketplace products, courses, resources, sessions, challenges and paid work) are direct charges on the seller's Standard connected account: full Stripe dashboard, with Stripe collecting its fees and covering losses. The seller is the merchant of record, handles refunds, disputes and sales tax, and receives Stripe's 1099-K. Foundry's fee is the Checkout `application_fee_amount` from the Pricing tiers, and refunds use `refund_application_fee=true`. Automatic tax runs on a seller checkout only when the seller's own Stripe Tax settings are active. Partnership royalties are paid with one Stripe transfer per statement to the creator's connected account. Plus and Pro memberships stay on Foundry's account with Stripe Tax. The weekly payout system (seller-finance ledger, distributions, repayments and fee restrictions) was deleted on 2026-11-21; its old collections remain in the database as historical records.

The raw webhook endpoint is `/api/payments/webhook`. Signatures, mode and canonical provider state are checked. Checkout redirects never grant access. Stable idempotency keys, unique database records, wallet transactions and reconciliation leases handle retries/duplicates. Delayed events re-read canonical state. Included allowances expire at the end of each allowance month. Refunds pause campaign spending before contacting the provider. Won disputes restore unused suspended credits once per dispute cycle.

Refund requests are distinct from provider-confirmed refunds. Provider failures leave a recoverable pending request, not a fake success. Purchased access is revoked on confirmed full refund/dispute; prior paid file versions remain available while entitled. Failed renewal removes Plus benefits while preserving profiles, projects, messages and purchases. Subscription invoices/payment methods are managed through the provider Billing Portal; the app also retains its accepted checkout/order history.

Provider guidance: [Connect](https://docs.stripe.com/connect), [Destination charges](https://docs.stripe.com/connect/destination-charges), [Checkout fulfillment](https://docs.stripe.com/checkout/fulfillment), [Subscriptions](https://docs.stripe.com/billing/subscriptions/overview), [Webhooks](https://docs.stripe.com/webhooks).

## Consolidated Activation Checklist

5. Optional portfolio domains use Cloudflare custom hostnames after DNS ownership proof. Configure PORTFOLIO_CLOUDFLARE_TOKEN, PORTFOLIO_CLOUDFLARE_ZONE_ID, the existing Worker fallback origin, and PORTFOLIO_CNAME_TARGET. Connections remain pending until hostname and HTTPS validation are active. The application does not enable a paid service and refuses new hostname creation when the included 100-hostname capacity is unavailable or exhausted.

Google/GitHub human consent and provider-console access, human email receipt, actual custom-domain attachment and Stripe network test-mode flows remain unverified unless separately recorded in Verification. Existing authentication, Resend, R2 and MongoDB integrations are preserved.

## Live Launch Limits

Fixed offers resolve the existing live catalog Prices, with exclusive tax. Variable paid resources, sessions, engagements require their actual item tax classification; Marketplace items retain their explicit classification. Terms consent, no-charge preorder setup and exact-amount debt repayment preserve the approved compatibility rules. Provider promotion codes remain disabled to prevent quote mismatch.

New downloadable Marketplace files remain quarantined until genuine private scanning is available; no compatible automatic scanner was established within existing free compute. Independent payment paths are not blocked by that infrastructure limit. The owner completes any real identity/signature or provider-only financial acknowledgement; none is fabricated. No completed live charge or bank payout is claimed from configuration checks.

## Course Commerce (2026-10-31)

Structured Course purchases use the existing seller/tax/consent/quote/confirmed-payment flow, separately from Plus. Initial regular price/free-paid status is locked; temporary sales display the backend's current price. Future published updates are included. Billing links to Course content and purchase/refund status. Pending refunds retain access; confirmed full refunds revoke protected lessons while preserving public preview, history and eligible reviews.

Refund eligibility/timing remains an owner policy decision; no automatic Course refund policy was invented. Creators provide evidence, while Foundry controls financial decisions. The Course catalog product and real provider/scanner boundaries are documented in Backend `docs/COURSE-SDK-IMPLEMENTATION.md`; source implementation is not evidence of live Course payment activation. Existing Plus/Amity/catalog pricing and entitlement behavior are unchanged.

## Shared Usage-Limit Dialog

`src/usage/UsageLimitNotice.tsx` handles typed backend allowance errors in Foundry and Alloy. It adapts the supplied Paywall 4 hierarchy to existing charcoal/amber styling: relevant limit heading, explanation, real usage/balance information and a separate options card. It is an in-context native dialog with Close, Escape/focus behavior inherited from the shared Modal, responsive sizing and bounded viewport scrolling. Wallet balances have no percentage meter; unlimited/zero grants and confirmed reset times have explicit representations.

The API layer announces only validated `USAGE_LIMIT` payloads for its captured app/account. The dialog clears with account/session changes and fences obsolete refreshes. It never stores composer drafts, submits the blocked action, automatically retries, or purchases anything. Billing/management links open real existing destinations in another tab, preserving the original page and its in-memory work with a validated internal return context. Returning focus, an actual reset boundary, or Check Availability refreshes only this limit. The user explicitly retries afterward.

Connected workflows include project bids on successful proposals, Amity credit quote/reservation, Marketplace release slots/cart/discounts, Plus portfolio/domain tools and alerts/analytics, Sessions, test attempts, exercise feedback and promotion limits. Client-side allowance disabling was removed where it prevented the authoritative action from producing this notice. Permission checks and normal validation remain. Pricing components and purchase behavior are retained. No global quota load was added.

Source implementation/review only before the authorized main push. No local tests, builds, type checks, browser checks, screenshots, benchmarks or QA were run. Runtime, visual and device acceptance remain unverified; provider deployment status is recorded separately.
