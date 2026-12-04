---
title: "Create a Game"
description: "Start a game in Glint Studio and fill in its page: title, address, About text, a 16:10 cover, screenshots, genres, controls, free or paid, AI disclosure and rights confirmation."
keywords: [play studio, share a game, new game, cover image, screenshots, genres, price, paid game, ai disclosure, address, slug]
---

Glint Studio is where you create and manage games on Glint. Open it from **Glint Studio** in the account menu or footer, or go directly to `https://glint.joinfoundry.xyz/studio`. Set up your game's store page here, then see [Upload a Build](/help/play/upload-a-build) to upload your game files.

## Before You Start

- **Your Foundry setup.** Publishing games requires a completed Foundry creator profile. If yours isn't finished yet, Glint Studio prompts you to complete it first.
- **Your store.** Your games belong to your Foundry store. If you don't have one, Play makes a private one for you with your first game. It doesn't list your games in the Marketplace.
- **Paid games** need a few more steps before they can be published: seller details, payout setup and the same paid-selling requirements as the Marketplace. See [Rate and Publish Your Game](/help/play/ratings-and-publishing#before-you-publish).

## Create the Game

1. In Glint Studio, on **Releases**, enter a title of 2 to 120 characters under **New game title**.
2. Choose **Create draft game**.

New games start as a **Private draft** on their own Glint Studio page. Choose **Save draft changes** when you finish editing.

## Title, Address and About

- **Title**: 2 to 120 characters.
- **Address**: made from your title, and used in the game's link as /games/your-address. Use 3 to 48 lowercase letters, numbers and single hyphens. Another game can't already use it, and a few words are reserved. You can change it until the game is first published, and never after.
- **About**: up to 8,000 characters. Publishing needs at least 20. Play's search looks at titles and About text, and the start of About appears on checkout and receipts for paid games.

Describe the game honestly. The Community Guidelines say a game's title, description, screenshots and price must match what players get.

## Cover and Screenshots

| Image | Rules |
| --- | --- |
| Cover | Required to publish. 16:10, at least 640 by 400 pixels. Shown on tiles, on the game's page before play, and when Play features the game. |
| Screenshots | Optional, up to 8. Shown on the game's page. |

Images can be PNG, JPEG, WebP or GIF. Each one passes Foundry's file inspection when you upload it, and becomes public once the game is published. Keep covers, screenshots and titles free of sexually explicit material, even in a game rated Adult.

## How It Plays

- **Genres**: choose up to 3 from Action, Adventure, Arcade, Platformer, Puzzle, Strategy, Simulation, RPG, Racing, Sports, Shooter, Horror, Card & Board, Rhythm & Music, Idle & Clicker, Casual, Educational and Sandbox. Publishing needs at least one.
- **Controls**: Keyboard, Controller and Touch. Choose every one the game supports.
- **Orientation**: Landscape, Portrait or Any orientation.
- **Where It Plays**: choose one.
  - **Desktop Only**: built for desktop computers. It appears in browse, search, Library, and shelves and can be played or bought only on desktop screens (hidden on phones, tablets, and the mobile app; direct links on mobile prompt visitors to open it on a desktop computer).
  - **Desktop and Mobile**: supports desktop, mobile screens, and touch controls. Adds the **Optimized for Mobile** tag and appears on desktop, mobile web, and the mobile app.
  - **Mobile Only**: built for phones and tablets. It appears in browse and search and can be played or bought only on screens up to 1024 pixels wide (direct links on larger screens prompt visitors to switch to mobile). You and your store's team can still test it on any screen.
- **Advanced browser features**: tick this if the game needs threads or SharedArrayBuffer, as Godot 4 and some Unity builds do. The game then opens in Play's full-screen player.

If your build includes a foundry-play.json manifest, Play fills in the controls, orientation, Optimized for Mobile tag and advanced setting from it while the game is still a draft. Mobile Only is chosen here in Glint Studio and a manifest never changes it. See [Manifest](/help/developers/play-sdk-manifest).

## Free or Paid

Games are free unless you choose **Paid**.

- **Free games** can be played by anyone. Signed-out guests get 30 minutes a month to try games instantly, free verified accounts get 5 hours a month, and Glint Pass subscribers play without a limit. You can't exempt your game from the monthly limit.
- **Paid games** are one-time purchases priced in US dollars. Choose a refund policy from the standard Marketplace options (shown before checkout) and handle refund requests in Orders. Foundry's standard platform fee for your membership applies (see [Pricing](/pricing)). Paid games aren't included in Glint Pass.
- **Demo**: a paid game gets a Demo section, where you can upload an optional demo that players can play for 15 minutes.

To switch a published game between free and paid, unpublish it first.

## AI Disclosure

There's no separate AI field. Disclose AI-generated art, music, voices, text, or code by answering "Did AI generate any part of it?" in the content rating questionnaire, which adds the **AI-generated** tag to your game. Disclosure is required by the Community Guidelines, which also prohibit harassing creators over disclosures. See [Rate Your Game](/help/play/ratings-and-publishing#rate-your-game).

## Rights and Saving

Tick **I have the rights to publish this game and everything in it** before you publish. Creators are responsible for their games and everything in them.

If a new build goes live or a teammate saves changes while you're editing, Glint Studio blocks saving until you reload the page and reapply your edits.

## Next Steps

1. [Upload a Build](/help/play/upload-a-build).
2. [Rate and Publish Your Game](/help/play/ratings-and-publishing).
3. Add [Achievements and Leaderboards](/help/play/achievements-and-leaderboards) if your game uses them.

For building the game itself, start with the [Glint SDK quickstart](/help/developers/play-sdk).
