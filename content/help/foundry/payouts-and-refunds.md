---
title: "Payouts and Refunds"
description: "How unified Stripe Connect payouts work across Marketplace, Courses, Glint, Live, and UX Testing, what Foundry deducts, and how refunds are requested and issued."
keywords: [payout, stripe, refund, dispute, chargeback, platform fee, tax, merchant of record, escalate, refund policy, preorder cancellation, course refund]
---

One verified identity, one [Foundry Creator Payout Agreement](/marketplace/seller-agreement), and one Stripe Connect account cover paid monetization across the Marketplace, Courses, Glint games, Foundry Live, and UX Testing. Complete setup once in [Commercial Onboarding](/workspace/commercial-onboarding).

## How Paid Sales Work

- **Direct charges**: Each paid Marketplace, Course, or Glint sale charges directly on your connected Stripe account in US dollars, making you the merchant of record.
- **Platform fee**: Foundry deducts its percentage fee from the product amount after discounts and before tax (including pay-what-you-want amounts above minimum). Your rate depends on your active membership; check [Pricing](/pricing) for current rates.
- **Locked fee rate**: Each sale keeps the fee rate in effect at checkout. Preorders record the rate active when payment is collected at release.
- **Stripe processing**: Stripe's processing fees apply on your Stripe account. Foundry adds no buyer fee at checkout.

For surface-specific payout details, see [Glint Analytics and Payouts](/help/glint/analytics-and-payouts), [Foundry Live and Creator Channels](/help/foundry/live-and-creator-channels), and [UX Testing and Playtests](/help/foundry/ux-testing).

## Payouts and Co-Creator Accounting

Stripe transfers settled funds to your bank on the payout schedule configured in your Stripe Dashboard. Foundry does not hold your proceeds or control your payout cadence, subject to Stripe's own account requirements. Full terms appear in the [Foundry Creator Payout Agreement](/marketplace/seller-agreement).

Only the storefront owner manages the connected payout account under **Store Settings** in **Payouts & Legal** (or via [Commercial Onboarding](/workspace/commercial-onboarding)). Your storefront's **Orders** tab lists each transaction's Foundry platform fee, Stripe processing cost, and net seller proceeds (marked pending until Stripe confirms settlement).

While Stripe pays out directly to the storefront owner's account rather than splitting bank transfers automatically, teams can track percentage shares and export settlement ledgers using **Co-Creator Revenue Splits & Net Ledger**. See [Storefront Tools and Analytics](/help/foundry/storefront-tools-and-analytics).

## Taxes

Checkout calculates tax automatically through Stripe when Stripe Tax is enabled on your connected Stripe account. Every paid product requires a **Product Tax Classification** before purchase. Review your tax obligations in the [Foundry Creator Payout Agreement](/marketplace/seller-agreement).

## Marketplace Refund Policies

Every paid Marketplace product uses one of two Foundry refund policies shown on the listing and at checkout. Your order keeps the policy accepted at purchase, visible under **Accepted Refund Policy** in [Your Library](/workspace/library).

| Policy | Change-of-mind refunds |
| --- | --- |
| 14-day window, before download or play | Available within 14 calendar days after full release, provided you have not downloaded or played the product. |
| 14 Days With Reviewed Exceptions | Same 14-day window; after access, the seller may review individual requests without guaranteed approval. |

Under both policies, waiting for a preorder does not consume the 14-day window, and a demo or preview does not count as full delivery. Remedies for nondelivery, faults, material misrepresentation, duplicate charges, and statutory consumer rights apply separately.

Before downloading a paid file, you confirm immediate digital delivery. Where permitted by law, starting delivery after that confirmation waives the change-of-mind withdrawal window without affecting fault, nondelivery, or misrepresentation remedies.

## Request a Refund

### Marketplace Products

1. Open [Your Library](/workspace/library), go to **Orders & Preorders**, and choose **Support or Refund Request** on the order.
2. Select **Refund Request** as the **Request Type**, add a subject and details, and choose **Submit Request**.

The request goes first to the seller. If the seller has not provided a substantive response within 7 calendar days of your last message, choose **Escalate to Foundry**. Fraud, safety, security, rights, and wrong-rating reports can go directly to Foundry; see [Reporting and Moderation](/help/foundry/reporting-and-moderation).

To cancel a preorder before release, choose **Cancel Preorder** on the order. Uncharged preorders are voided, and any collected charge is refunded.

### Paid Courses

1. Open [Billing & plans](/workspace/billing) and find the course under **Purchase History**.
2. Open **Purchase & Refund Details** and choose **Request Refund**.

Foundry reviews and decides course refund requests directly. The course creator may add evidence, but cannot approve or deny the request. You retain course access while the request is pending; a confirmed full refund ends access.

### Refund Completion

A refund finishes once Stripe confirms it. A full refund revokes access to the refunded product or course; a partial refund leaves access in place.

## Issue a Marketplace Refund

Only the storefront owner can issue Marketplace refunds:

1. Open the buyer's ticket in **Product Support**, or choose **Order Support & Refunds** on an order in your storefront's **Orders** tab.
2. Choose **Review Product Refund**, enter the refund amount per item (up to the remaining balance), and enter a **Refund Decision and Reason**.
3. Choose **Submit Refund**.

Foundry applies the corresponding tax adjustment and returns its platform fee proportionally. Stripe processing fees may not be returned by Stripe. If a refund request is interrupted, reopen it in the same browser session and choose **Retry Refund** to resume the same refund rather than creating a duplicate. Refunds issued directly inside your Stripe Dashboard are reconciled by Foundry against the order.

Seller obligations for refunds, disputes, and chargebacks are defined in the [Foundry Creator Payout Agreement](/marketplace/seller-agreement).

## Disputes

Payment disputes and chargebacks are managed in your Stripe Dashboard. While a dispute is active, Foundry may suspend buyer access to the affected product, and dispute outcomes are decided through the card network and Stripe process.
