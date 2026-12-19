---
title: "Storefront Tools, Licenses, Webhooks, and Analytics"
description: "Complete Commercial Onboarding, run bundles, sales, license keys, interactive previews, fraud protection, revenue split ledgers, signed webhooks, analytics, and B2B invoices."
keywords: [commercial onboarding, bundles, discount codes, scheduled sales, license key api, release channels, interactive previews, fraud protection, revenue splits, webhooks, hmac, analytics, csv export, b2b invoices, vat]
---

Foundry gives sellers and creators unified payout onboarding, storefront promotion and fulfillment tools, checkout security, signed webhooks, analytics, and B2B invoicing. Core protections and accounting tools are included for every account, while advanced promotion, licensing, webhook, and multi-month reporting tools come with Creator Suite, Live Suite, or Foundry Complete.

## Commercial Onboarding

Set up payouts once through [Commercial Onboarding](/workspace/commercial-onboarding). This single flow covers:

1. Verifying your identity ([Identity Verification](/help/foundry/identity-verification)).
2. Accepting the **Foundry Creator Payout Agreement**.
3. Connecting one Stripe Connect account for direct payouts across the Marketplace, Courses, Glint, and Foundry Live.

Free products and free project collaboration do not require Commercial Onboarding. For storefront setup and payout timing details, see [Selling and Storefronts](/help/foundry/selling-and-storefronts) and [Payouts and Refunds](/help/foundry/payouts-and-refunds).

## Storefront Tools by Plan

| Feature | Where to Manage | Plan Availability |
| --- | --- | --- |
| **Checkout Fraud Protection** | [My Store](/workspace/store) | Included for all sellers |
| **Co-Creator Revenue Splits & Net Ledger** | Product management tools | Included for all sellers |
| **B2B Business & Tax Invoice Details** | [Billing & Usage](/workspace/billing) | Included for all accounts |
| **Product Bundles (Complete-the-Collection)** | [My Store](/workspace/store) | Creator Suite & Foundry Complete |
| **Discount Codes & Scheduled Sales** | [My Store](/workspace/store) | Creator Suite & Foundry Complete |
| **License Key API & Release Channels** | Product management tools | Creator Suite & Foundry Complete |
| **Interactive Browser Previews** | Product listing editor | Creator Suite & Foundry Complete |
| **Signed Outbound Webhooks** | [Developers & AI](/workspace/agents) -> **Webhooks** | Creator Suite & Foundry Complete |
| **Creator Analytics (366-Day & CSV)** | [Analytics](/workspace/analytics) | Basic inline stats on Free; full reporting on Creator Suite, Live Suite & Foundry Complete |

See [Pricing](/pricing) for current suite pricing and platform fee tiers.

## Product Bundles (Complete-the-Collection)

Available on **Creator Suite** and **Foundry Complete** in [My Store](/workspace/store). Group multiple products from your storefront into a single fixed-price bundle. When a signed-in buyer already owns one or more items in the bundle, checkout automatically applies proportional credit so they pay only for the remaining items.

## Discount Codes and Scheduled Sales

Available on **Creator Suite** and **Foundry Complete** in [My Store](/workspace/store).

- **Discount Types**: Create custom **Discount Codes** or storewide/product-specific **Scheduled Sales** with percentage reductions from **1% to 100%**.
- **Caps and Targeting**: Optionally set a maximum total number of uses, limit uses per buyer, restrict the promotion to selected products (or leave clear to apply to all products), and schedule start and end timestamps in **UTC**.
- **Stacking Rule**: Discount codes and scheduled sales do not stack. When multiple promotions apply to an item, the largest eligible discount applies automatically.

## License Key API and Release Channels

Available on **Creator Suite** and **Foundry Complete** inside each product's management tools.

- **Automatic and Manual Keys**: Completed purchases automatically issue a cryptographic license key to the buyer's Library while your plan is active. You can also generate manual keys (with an optional recipient email), choose a maximum device activation limit (**1**, **3**, **5**, or **10** devices), and revoke keys at any time.
- **Public Verification Endpoint**: Verify and activate keys from your application, game, or backend with a `POST` request to `/api/public/licenses/verify`:

```json
{
  "key": "YOUR-LICENSE-KEY",
  "productId": "YOUR-PRODUCT-ID",
  "machineId": "device-01",
  "activate": true
}
```

- **Release Channels and Buyer Notifications**: Target releases to the `stable` or `beta` channel and send versioned changelog email announcements to existing buyers from the product tools panel.

## Interactive Browser Previews

Available on **Creator Suite** and **Foundry Complete** for supported Marketplace listings. Buyers can inspect assets directly on the product page before purchasing or downloading:

- **3D Models**: Interactive `.glb` and `.gltf` model turntables.
- **Audio**: Waveform audio players with pitch and speed auditioning.
- **Textures and Sprites**: Tileable texture and sprite-sheet inspectors.

## Checkout Fraud Protection

Included for all sellers under [My Store](/workspace/store). Checkout Fraud Protection screens suspicious bursts before payment sessions reach your connected Stripe account:

- **Hourly IP Velocity Cap**: Limit checkout attempts per IP per hour (configurable from 2 to 100).
- **Concurrent Pending Limit**: Cap open pending checkouts per buyer (configurable from 1 to 20).
- **Automatic Cooldown**: Automatically pauses new checkout sessions temporarily after repeated abandoned payment attempts.
- **30-Day Summary**: View the rolling 30-day count of blocked checkout attempts directly in your store settings.

## Co-Creator Revenue Splits and Net Ledger

Included for all sellers inside each product's management tools.

- Add collaborators by Foundry `@handle`, assign a role and percentage share of settled net proceeds (after Stripe processing fees and the Foundry platform fee), and save the split schedule.
- Each listed collaborator confirms their assigned percentage in Foundry so every party shares the same record.
- View settled sales totals, gross revenue, net proceeds, owner retained balance, and per-collaborator owed amounts, then click **Export Ledger CSV** for cent-accurate bookkeeping.

> [!NOTE]
> Foundry records collaborator agreements and calculates settled net split amounts, but does not automatically disburse payouts to co-creators. Store owners pay collaborators directly using the exported net ledger.

## Signed Outbound Webhooks

Configure webhooks under [Developers & AI](/workspace/agents) -> **Webhooks** tab (**Creator Suite** and **Foundry Complete**).

- Add one or more HTTPS endpoint URLs and subscribe to any combination of four events:
  - `order.completed`
  - `license.activated`
  - `playtest.feedback`
  - `milestone.shipped`
- Every delivery is signed with **HMAC-SHA256** using the endpoint's signing secret so your server can verify authenticity.
- Verify connectivity with **Send Test Ping**, inspect status codes and retry attempts under **Deliveries & Replay**, and trigger a manual **Replay** on any recorded delivery.

## Creator Analytics

Track performance from [Analytics](/workspace/analytics).

- **Free**: View an inline summary of total views across your profile, published projects, storefront, and courses, plus a browser toggle to exclude your own visits.
- **Creator Suite, Live Suite, and Foundry Complete**:
  - Select custom date ranges up to **366 days** grouped by day, week, or month.
  - Review conversion funnels and customizable chart widgets across audience, content, storefront, recruitment, and learning views.
  - Toggle off your own visits in the browser so personal checks do not skew counts.
  - Download a bookkeeping CSV export (`foundry-report.csv`).

## B2B Business and Tax Invoice Details

Included for all accounts under [Billing & plans](/workspace/billing). Save your business billing profile once so it carries onto Foundry, Marketplace, Course, and Glint invoices:

- Company or studio name
- VAT, GST, or Tax ID
- Default PO number
- Accounting email address
- Structured billing address (street lines, city, state or province, postal code, and country)
