---
title: "Create a Game"
description: "Start a game in Glint Studio and configure its Build & Playtest, Listing & Price, and SDK & Features tabs, storefront visibility, pricing, manuals, and rights."
keywords: [glint studio, share a game, new game, cover image, screenshots, genres, price, paid game, ai disclosure, address, slug, pdf manuals, playtesters]
---

Glint Studio is where you create and manage browser games on Foundry. Open it from **Studio & SDK** under **Glint** in the navigation, or go directly to [/glint/studio](/glint/studio) (`joinfoundry.xyz/glint/studio`). Set up your game's listing here, then see [Upload a Build](/help/glint/upload-a-build) to upload your build files.

## Before You Start

- **Your storefront.** Your games belong to your Foundry storefront. When you create your first draft, Glint makes a private default storefront for you if you do not already have one. When you publish your first Glint game (whether free or paid), **Release Review** asks you to confirm that your storefront (`/stores/<handle>`) will become public and pick a storefront contact email. Your personal profile visibility stays unchanged, and Glint games are not listed in the Foundry Marketplace.
- **Paid games** also require seller details, payout setup, and the same paid-selling requirements as the Marketplace. See [Rate and Publish Your Game](/help/glint/ratings-and-publishing#before-you-publish).

## Create the Game

1. In [Glint Studio](/glint/studio), on **Releases**, enter a title of 2 to 120 characters under **New game title**.
2. Choose **Create draft game**.

New games start as a **Private draft** on their own Glint Studio page, organized into three tabs and a right **Action Rail**:

| Tab or Area | What Lives There |
| --- | --- |
| **Build & Playtest** | Build & X-Ray upload, Release Pre-Flight, and the optional paid-game Demo build. |
| **Listing & Price** | Title, address, About text, cover and screenshots, genres, controls, device support, free or paid pricing, refund policy, Scheduled Sales, seller details, content rating, and AI disclosure. |
| **SDK & Features** | SDK Inspector, Analytics, Telemetry & Crash Logs, Achievements, Leaderboards, and PDF Game Manuals. |
| **Action Rail** (right side) | Rights confirmation checkbox (**I have rights to publish this game**), **Save draft changes**, **Publish** / **Unpublish**, **Private preview**, **Request Playtesters**, and **Delete game**. |

Choose **Save draft changes** in the Action Rail when you finish editing.

## Title, Address and About

In the **Listing & Price** tab:

- **Title**: 2 to 120 characters.
- **Address**: made from your title, and used in the game's link as `/glint/games/your-address`. Use 3 to 48 lowercase letters, numbers, and single hyphens. Another game cannot already use it, and a few words are reserved. You can change it until the game is first published, and never after.
- **About**: up to 8,000 characters. Publishing needs at least 20. Glint's search looks at titles and About text, and the start of About appears on checkout and receipts for paid games.

Describe the game honestly. The Community Guidelines require a game's title, description, screenshots, and price to match what players receive.

## Cover and Screenshots

| Image | Rules |
| --- | --- |
| Cover | Required to publish. 16:10, at least 640 by 400 pixels. Shown on tiles, on the game's page before play, and when Glint features the game. |
| Screenshots | Optional, up to 8. Shown on the game's page. |

Images can be PNG, JPEG, WebP, or GIF. Each one passes Foundry's file inspection when you upload it, and becomes public once the game is published. Keep covers, screenshots, and titles free of sexually explicit material and full nudity, even in a game rated Adult.

## How It Plays

In the **Listing & Price** tab:

- **Genres**: choose up to 3 from Action, Adventure, Arcade, Platformer, Puzzle, Strategy, Simulation, RPG, Racing, Sports, Shooter, Horror, Card & Board, Rhythm & Music, Idle & Clicker, Casual, Educational, and Sandbox. Publishing requires at least one.
- **Controls**: Keyboard, Controller, and Touch. Choose every one the game supports.
- **Orientation**: Landscape, Portrait, or Any orientation.
- **Where It Plays**: choose one.
  - **Desktop Only**: built for desktop computers. It is hidden on phones, tablets, and the mobile app, and a direct link opened there asks visitors to open the game on a desktop computer.
  - **Desktop and Mobile**: works on desktop and touch devices. It adds the **Optimized for Mobile** tag and appears on desktop, mobile web, and the mobile app.
  - **Mobile Only**: built for phones and tablets. It is hidden on desktop computers, where its page asks visitors to open it on a phone or tablet. You and your store's team can still test it on any screen.
- **Needs advanced browser features**: tick this if the game needs threads or `SharedArrayBuffer`, as Godot 4 and some Unity builds do. The game then opens in Glint's full-screen player.

If your build includes a `glint.json` manifest, Glint fills in the controls, orientation, Optimized for Mobile tag, and advanced setting from it while the game is still a draft. Mobile Only is chosen in Glint Studio and a manifest never changes it. See [Manifest](/help/developers/glint-sdk-manifest).

## Free or Paid

In the **Listing & Price** tab, games are free unless you choose **Paid**:

- **Free games** can be played by anyone. Signed-out guests and unverified accounts get 15 minutes a month to try games, free verified accounts get 5 hours a month, and Player Pass subscribers play without a limit. You cannot exempt your game from the monthly limit.
- **Paid games** are one-time purchases priced in US dollars, with a $0.50 minimum price. Choose a refund policy from the standard Marketplace options (shown before checkout) and handle refund requests in Orders. Foundry's standard platform fee tier for your plan applies (see [Pricing](/pricing)). Paid games are not included in Player Pass.
- **Scheduled Sales**: run temporary 5% to 90% discounts on paid games (minimum $0.50 sale price) right from **Listing & Price**, with automatic notifications to players who wishlisted your game. See [Glint Game Jams and Telemetry](/help/glint/game-jams-and-telemetry).
- **Demo**: a paid game gets a **Demo build** section in the **Build & Playtest** tab, where you can upload an optional demo that players can try for 15 minutes.

To switch a published game between free and paid, unpublish it first.

## AI Disclosure

AI disclosure is in the **Listing & Price** tab, in two places:

- **Content rating**: answer "Did AI generate any part of it?" Answering **Yes** adds the **AI-generated** tag to your game.
- **AI authorship disclosure**: for **Visuals / Art**, **Audio / Voice**, and **Text / Code**, choose **No AI used**, **AI-assisted, human-edited**, or **AI-generated in shipped work**. You can also indicate whether the game generates AI content live, or whether you used AI only during development, and describe your human review. Your game's page shows this as **Creator-declared**.

Disclosure is required by the Community Guidelines, which also prohibit harassing creators over disclosures. See [Rate Your Game](/help/glint/ratings-and-publishing#rate-your-game).

## Game Manuals and Playtesting

- **PDF Manuals:** In the **SDK & Features** tab, you can upload up to 10 PDF manuals (up to 10 MB each) for controls, guides, or lore.
- **Request Playtesters:** Choose **Request Playtesters** in the right **Action Rail** to start a structured playtest session on Foundry for either a draft or a published game. See [UX Testing](/help/foundry/ux-testing).

## Rights, Saving, Unpublishing and Deleting

- Tick **I have rights to publish this game** in the right **Action Rail** before you publish. Creators are responsible for their games and everything in them.
- If a new build goes live or a teammate saves changes while you are editing, Glint Studio blocks saving until you reload the page and reapply your edits.
- **Unpublish** hides a published game from everyone except you and your store team (including buyers) until you publish it again.
- **Delete game** (at the bottom of the Action Rail) permanently removes a draft or game that no player has bought or claimed, along with its achievements and leaderboards. You can choose whether to permanently delete uploaded build files too or keep them in **My Files**. Games that players have bought or claimed cannot be deleted and can only be unpublished.

## Next Steps

1. [Upload a Build](/help/glint/upload-a-build).
2. [Rate and Publish Your Game](/help/glint/ratings-and-publishing).
3. Add [Achievements and Leaderboards](/help/glint/achievements-and-leaderboards) or explore [Glint Game Jams and Telemetry](/help/glint/game-jams-and-telemetry).

For integrating the browser SDK (`@foundry-ykims/foundry/glint`), start with the [Glint SDK quickstart](/help/developers/glint-sdk).
