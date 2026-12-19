---
title: "Glint Game Jams and Telemetry"
description: "Host or join Glint Game Jams, inspect 30-day retention and crash logs with Telemetry, run scheduled sales with wishlister alerts, upload PDF manuals, and promote Alloy builds."
keywords: [game jams, glint jams, jam voting, telemetry, crash logs, retention, scheduled sales, discounts, wishlist alerts, pdf manuals, promote to glint, alloy workbench]
---

Glint Studio gives creators community events, runtime diagnostics, promotional tools, and direct publishing workflows alongside core game hosting. Browse public events at [/glint/jams](/glint/jams) and manage creator tools inside [/glint/studio](/glint/studio).

## Glint Game Jams

Verified creators in good standing can host and run browser-playable game jams for free from [/glint/studio/jams](/glint/studio/jams), and players can browse and vote on public jams at [/glint/jams](/glint/jams).

| Jam Setting | Options and Behavior |
| --- | --- |
| Hosting eligibility | Free for verified creators in good standing. |
| Formats | **Solo Compo** (solo), **Teams Only** (teams), or **Solo or Teams** (open). |
| Submission window | **48 hours** (2 days), **7 days**, or **14 days**. |
| Theme | Optional theme (leave blank for an open theme). Turn on **Hide theme until scheduled kickoff** to keep the theme concealed until the jam starts. |
| Community voting | Runs for **7 days** after submissions close on playable browser galleries, scored across **Fun**, **Theme**, **Innovation**, and **Presentation**. |
| Custom jam URL | Hosted at `/glint/jams/<slug>` with your custom title, accent color, description, and rules. |
| Profile badges | Entrant and finisher badges appear on participants' Foundry profiles. |

Participants submit published Glint games directly from the jam's page so players and voters can launch every entry in the browser without downloads.

## Glint Telemetry and Crash Logs

**Telemetry & Crash Logs** is available in the **SDK & Features** tab of any game in [Glint Studio](/glint/studio) on **Creator Suite** and **Foundry Complete** plans (see [Pricing](/pricing)). It extends baseline Glint Analytics with deeper 30-day diagnostics:

- **30-day session funnel:** Shows the share of sessions reaching 1 minute and 5 minutes of active play so you can see where new players drop off.
- **Retention:** Tracks **Day-1** and **Day-7** player return rates across your 30-day window.
- **Browser, GPU, and device breakdown:** Highlights which browsers, graphics hardware, and device classes play your game so you can spot compatibility bottlenecks.
- **Grouped runtime crash logs:** Deduplicates runtime errors into grouped crash entries with occurrence counts so you can prioritize high-impact fixes.

For core plays, active playtime, unique players, demo conversion, and sales metrics included on every plan, see [Analytics and Payouts](/help/glint/analytics-and-payouts).

## Scheduled Sales and Wishlister Alerts

Paid games can run temporary promotional discounts from the **Listing & Price** tab in [Glint Studio](/glint/studio):

- **Discount and price limits:** Choose a discount between **5% and 90%**, as long as the resulting sale price stays at least **$0.50**.
- **Schedule control:** Pick start and end dates and times. You can update an active or scheduled sale or choose **End sale now** at any time.
- **Break-even preview:** Before launching a sale, Glint Studio shows the sale price, estimated seller net payout, and the **break-even unit-lift** percentage needed to match regular-price revenue.
- **Automatic wishlister alerts:** When a sale goes live, signed-in players who have the game on their Wishlist receive a sale notification automatically.

## Game Manuals and Promoting Builds from Alloy Workbench

Two additional studio tools help you document releases and move faster from team prototypes to Glint:

- **PDF Game Manuals:** In the **SDK & Features** tab, upload up to **10 PDF manuals** (up to **10 MB** each) for control guides, lore booklets, or strategy notes shown directly on your game's page. Manuals count toward your shared Foundry storage.
- **Promote from Alloy Workbench:** Once a playable web build ZIP passes inspection on an Alloy Workbench, choose **Promote to Glint Studio** in the Workbench build player to create a new Glint Studio draft or upload it as a build update for an existing game. Workbench playable builds are capped at 10 MB, whereas Glint Studio supports builds up to 500 MB. See [Workbench and Shared Builds](/help/alloy/workbench-and-shared-builds) and [Upload a Build](/help/glint/upload-a-build).
