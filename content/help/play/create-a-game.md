---
title: "Create a Game"
description: "Start a game in Play Studio and fill in its page: title, address, About text, a 16:10 cover, screenshots, genres, controls, free or paid, AI disclosure and rights confirmation."
keywords: [play studio, share a game, new game, cover image, screenshots, genres, price, paid game, ai disclosure, address, slug]
---

Play Studio is where you make and manage games on Foundry Play. Open it from **Play Studio** in the account menu or the footer on Play, or directly at `https://play.joinfoundry.xyz/studio`. It opens on **Releases**, a list of your games with the most recently changed first, under a **New game title** field. This article covers creating a game and filling in its page. Uploading the game itself is in [Upload a Build](/help/play/upload-a-build).

## Before You Start

- **Your Foundry setup.** Playing needs only an account, but publishing games uses your Foundry creator profile. If you haven't finished Foundry's setup, Play Studio shows "Finish your Foundry setup to share games" with a **Finish setup** button.
- **Your store.** Your games belong to your Foundry store. If you don't have one, Play makes a private one for you with your first game. It doesn't list your games in the Marketplace.
- **Paid games** need a few more steps before they can be published: seller details, payout setup and the same paid-selling requirements as the Marketplace. See [Rate and Publish Your Game](/help/play/ratings-and-publishing#before-you-publish).

## Create the Game

1. In Play Studio, on **Releases**, enter a title of 2 to 120 characters under **New game title**.
2. Choose **Create draft game**.

The game opens on its own page in Play Studio as a **Private draft**. Releases shows each game's visibility (Private draft, Public, or Removed by Foundry), its price, and "No build" until one is uploaded. Each section below is a numbered entry on that page. Choose **Save draft changes** when you're done editing.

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
  - **Desktop**: built for desktop browsers. It still opens on phones and tablets.
  - **Desktop and Mobile**: also runs great on mobile screens and touch controls. The game gets the **Optimized for Mobile** tag, so mobile players can spot and filter for it.
  - **Mobile Only**: built for phones and tablets. Players find it in Play's lists and search only on a phone or tablet-size screen (up to 1024 pixels wide), and can play and buy it only there. On a larger screen its page still opens from a link, with a note to open it on a phone or tablet. You and your store's team can still play it on any screen to test it.
- **Advanced browser features**: tick this if the game needs threads or SharedArrayBuffer, as Godot 4 and some Unity builds do. The game then opens in Play's full-screen player.

If your build includes a foundry-play.json manifest, Play fills in the controls, orientation, Optimized for Mobile tag and advanced setting from it while the game is still a draft. Mobile Only is chosen here in Play Studio and a manifest never changes it. See [Manifest](/help/developers/play-sdk-manifest).

## Free or Paid

Games are free unless you choose **Paid**.

- **Free games** can be played by anyone. Signed-out guests get 30 minutes a month to try games instantly, free verified accounts get 5 hours a month, and Play Pass subscribers play without a limit. You can't exempt your game from the monthly limit.
- **Paid games** are bought once and kept. Enter a price in US dollars. Players see it on the game's page. Choose a refund policy from the same options Marketplace sellers get. Buyers see it before they pay, and you handle their requests in Orders. Foundry's platform fee for your membership applies, as on other sales on Foundry. See [Pricing](/pricing) for current fees. Paid games aren't part of Play Pass.
- **Demo**: a paid game gets a Demo section, where you can upload an optional demo that players can play for 15 minutes.

To switch a published game between free and paid, unpublish it first.

## AI Disclosure

There's no separate AI field. Disclose AI use by answering the rating questions' AI question, "Did AI generate any part of it?", truthfully. It covers art, music, voices, text or code made with an AI tool. Foundry adds the **AI-generated** tag to your game from your answer. The Community Guidelines require this disclosure, and also say a disclosure is never a reason for anyone to attack you. See [Rate Your Game](/help/play/ratings-and-publishing#rate-your-game).

## Rights and Saving

Tick **I have the rights to publish this game and everything in it** before you publish. Creators are responsible for their games and everything in them.

If the game changed while you were editing, for example because a new build went live or someone on your store's staff saved it, Play Studio says "This game changed. Reload it before saving." Reload the page, then make your changes again.

## Next Steps

1. [Upload a Build](/help/play/upload-a-build).
2. [Rate and Publish Your Game](/help/play/ratings-and-publishing).
3. Add [Achievements and Leaderboards](/help/play/achievements-and-leaderboards) if your game uses them.

For building the game itself, start with the [Foundry Play SDK quickstart](/help/developers/play-sdk).
