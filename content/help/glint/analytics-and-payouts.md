---
title: "Analytics and Payouts"
description: "Read your game's plays, active playtime, players, demo conversion and sales in Glint Studio, set up payouts for paid games, and handle orders, refunds and storage."
keywords: [analytics, stats, plays, playtime, unique players, demo conversion, sales, payouts, stripe, orders, refunds, platform fee, storage]
---

Glint Studio shows how each game is played and sold, and is where you set up payouts and handle orders for paid games. Analytics are on each game's page. **Orders**, **Payouts** and **Storage** each have their own page in Glint Studio's menu.

## Game Analytics

Open a game in Glint Studio, choose the **Features & Manuals** tab and find **Analytics**. Choose a period: the last 7, 30 or 90 days, counted in UTC days.

| Number | What it counts |
| --- | --- |
| Plays | Times someone started the full game and played it. Each launch counts once. |
| Active playtime | Active seconds of play, including demos, counted the same way as free hours. |
| Unique players | Different players in the period. |
| Demo plays | Times someone started the demo and played it. |
| Demo to purchase | The share of signed-in demo players in the period who own the game. |
| Sales | Orders paid in the period, their gross amount, and how many were refunded in full. |

The game's public page also shows its total plays, and the **Trending Now** row on Glint's home page ranks games by real playtime over the last seven days.

### What Never Counts

Only real play counts, so the numbers leave out:

- you and your store's staff, including previews;
- automated visits;
- any browser where someone who manages the game turned on "Don't count my visits on this browser" in Foundry's creator analytics.

Playtime counts at most 4 hours per player per game per day. Players are counted under one-way codes, so you see totals, never who played. Nothing is paid based on plays or playtime. Glint games' numbers appear here, not in Foundry's creator analytics.

## Set Up Payouts

You need payouts set up before you can publish a paid game. Free games don't need them. Only your store's owner can set them up.

1. In Glint Studio, open **Payouts**.
2. If the page asks, read the Marketplace Seller Agreement, tick the box and choose **Accept Seller Agreement**.
3. If the page asks, choose **Verify identity** to verify with a government ID on Foundry, then come back and choose **Check status**.
4. Choose your country if Glint Studio asks, then choose **Set up payouts**.
5. Complete Stripe's setup, the same one Marketplace sellers use. It returns you to Glint Studio.

Once Stripe confirms your account, the Payouts page says "Payouts are set up. Paid games can be published." If Stripe needs more details, choose **Finish payout setup**. If paid selling is temporarily paused, the page says "Payouts aren't available right now."

A paid game also needs seller details before you publish it. See [Rate and Publish Your Game](/help/glint/ratings-and-publishing#before-you-publish).

### How Money Reaches You

Sales are charged on your own connected Stripe account, the same account Marketplace sales use, so you're the seller of record. Foundry's platform fee for your membership is taken from each sale, as on other sales on Foundry. Current fees are on [Pricing](/pricing). For payout timing and refunds in more detail, see [Payouts and Refunds](/help/foundry/payouts-and-refunds). The legal terms are in the [Marketplace Seller Agreement](/marketplace/seller-agreement).

## Orders and Refunds

**Orders** in Glint Studio lists sales of your paid games: the game, the buyer's name, the date, the amount, and whether it was refunded or partly refunded. Buyers' refund and support requests appear under each order.

- **Messages** opens the conversation, where you can reply.
- **Mark resolved** closes a request.
- **Issue a refund** is for the store owner only. Enter an amount up to what's left on the order and a reason of at least 10 characters, which is kept with the order, then choose **Refund**. The buyer is refunded through Stripe.

When you refund, Foundry's fee is returned in proportion. A buyer who gets the full price back no longer owns the game.

Buyers ask for refunds under the refund policy you chose in **Price & refund policy** on the game's **Pricing & Payouts** tab. They see it before they pay. If a request goes seven days without your answer, the buyer can ask Foundry support to step in.

## Storage Use

**Storage** in Glint Studio shows how much you've used of your limit, across everything you store on Foundry. Game builds and demos count with everything else. See [Memberships and Storage](/help/foundry/memberships-and-storage).
