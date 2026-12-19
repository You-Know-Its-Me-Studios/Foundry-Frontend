---
title: "Analytics and Payouts"
description: "Read your game's plays, active playtime, players, demo conversion, and sales in Glint Studio, set up payouts for paid games, and handle orders, refunds, and storage."
keywords: [analytics, stats, plays, playtime, unique players, demo conversion, sales, payouts, stripe, orders, refunds, platform fee, storage]
---

[Glint Studio](/glint/studio) shows how each game is played and sold, and is where you set up payouts and handle orders for paid games. Analytics are on each game's page in the **SDK & Features** tab. **Orders**, **Payouts**, and **Storage** each have their own page in Glint Studio's menu.

## Game Analytics

Open a game in Glint Studio, choose the **SDK & Features** tab, and find **Analytics**. Choose a period: the last 7, 30, or 90 days, counted in UTC days.

| Metric | What It Counts |
| --- | --- |
| Plays | Times someone started the full game and played it. Each launch counts once. |
| Active playtime | Active seconds of play, including demos, counted the same way as free hours. |
| Unique players | Different players in the period. |
| Demo plays | Times someone started the demo and played it. |
| Demo to purchase | The share of signed-in demo players in the period who own the game. |
| Sales | Orders paid in the period, their gross amount, and how many were refunded in full. |

The game's public page also shows its total plays, and the **Trending Now** row on Glint's home page ranks games by real playtime over the last seven days.

For deeper 30-day session drop-off funnels, Day-1 and Day-7 retention, device breakdowns, and grouped runtime crash logs, see **Glint Telemetry & Crash Logs** (included with Creator Suite and Foundry Complete) in [Glint Game Jams and Telemetry](/help/glint/game-jams-and-telemetry).

### What Never Counts

Only real play counts, so the numbers leave out:

- you and your store's staff, including previews;
- automated visits;
- any browser where someone who manages the game turned on "Don't count my visits on this browser" in Foundry's creator analytics.

Playtime is capped per player per day to prevent inflation, and analytics are anonymized so you only see aggregate totals. Nothing is paid based on plays or playtime. Glint games' numbers appear here, not in Foundry's creator analytics.

## Set Up Payouts

You need payouts set up before you can publish a paid game. Free games do not need them. Only your store's owner can set them up.

1. In Glint Studio, open **Payouts**.
2. If the page asks, read the [Foundry Creator Payout Agreement](/marketplace/seller-agreement), tick the box, and accept it.
3. If the page asks, choose **Verify identity** to verify with a government ID on Foundry, then come back and choose **Check status**.
4. Choose your country if Glint Studio asks, then choose **Set up payouts**.
5. Complete Stripe's setup, the same one Marketplace sellers use. It returns you to Glint Studio.

Once Stripe confirms your account, the Payouts page says "Payouts are set up. Paid games can be published." If Stripe needs more details, choose **Finish payout setup**. If paid selling is temporarily paused, the page says "Payouts aren't available right now."

A paid game also needs seller details before you publish it. See [Rate and Publish Your Game](/help/glint/ratings-and-publishing#before-you-publish).

### How Money Reaches You

Sales are charged on your own connected Stripe account, the same account Marketplace sales use, so you are the seller of record. Foundry's platform fee for your plan is taken from each sale, as on other sales on Foundry. Current fees are on [Pricing](/pricing). For payout timing and refunds in more detail, see [Payouts and Refunds](/help/foundry/payouts-and-refunds). The legal terms are in the [Foundry Creator Payout Agreement](/marketplace/seller-agreement).

## Scheduled Sales

You can run temporary percentage discounts (5% to 90%, minimum $0.50 sale price) on any paid game from its **Listing & Price** tab, complete with a break-even unit-lift preview and automatic wishlist sale alerts. See [Glint Game Jams and Telemetry](/help/glint/game-jams-and-telemetry).

## Orders and Refunds

**Orders** in Glint Studio lists sales of your paid games: the game, the buyer's name, the date, the amount, and whether it was refunded or partly refunded. Buyers' refund and support requests appear under each order.

- **Messages** opens the conversation, where you can reply.
- **Mark resolved** closes a request.
- **Issue a refund** is for the store owner only. Enter an amount up to what is left on the order and a reason of at least 10 characters, which is kept with the order, then choose **Refund**. The buyer is refunded through Stripe.

When you refund, Foundry's fee is returned in proportion. A buyer who gets the full price back no longer owns the game.

Buyers ask for refunds under the refund policy you chose in **Price & refund policy** on the game's **Listing & Price** tab. They see it before they pay. If a request goes seven days without your answer, or if the buyer appeals a denial, the buyer can ask Foundry support to step in.

## Storage Use

**Storage** in Glint Studio shows how much you have used of your limit across everything you store on Foundry. Game builds, demos, and PDF manuals count with everything else. See [Memberships and Storage](/help/foundry/memberships-and-storage).
