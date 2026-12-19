---
title: "Playing Games"
description: "How free play works on Glint: monthly hours for guests, unverified accounts, and verified accounts, active playtime counting, 15-minute paid-game demos, cloud saves, and multiplayer."
keywords: [free hours, free time, playtime, meter, time left, reset, library, continue playing, star rating, demo, cloud saves, display name, game jams]
---

Glint ([/glint](/glint)) runs games directly in your browser with free monthly playtime, optional unlimited free play through [Player Pass](/glint/glint-pass), and 15-minute demos of paid games.

## Free Hours Each Month

Playtime on free games is shared across all free games and resets on the 1st of each calendar month at midnight UTC:

- **Signed out (guest):** 15 minutes of free play each month with no account required, tracked in your browser. Your saves and achievements carry over when you sign in.
- **Signed in (unverified email):** 15 minutes of free play each month until you verify your account email in Foundry [Settings](/workspace/settings).
- **Free verified account:** 5 hours of free play every month across any device you sign in on, plus persistent cloud saves, achievements, leaderboards, and a custom **Glint Display Name** ([/glint/account#profile](/glint/account#profile)).
- **Player Pass:** Unlimited time on every free game, ad-free games and live streams, and live chat perks.

## Where to See Your Time

- **At the top of Glint**, a pill such as "4h 12m free" or "30m free" shows what is left this month. It highlights when time runs low and links to your [Library](/glint/library).
- **In your Library** ([/glint/library](/glint/library)), a bar shows the free play left and the date it resets.
- **While you play a free game**, the bar above the game shows your free time left. Choose **When does this refill?** to see the reset date.
- **Signed in**, you receive an in-app notification once a month when your free time drops below 30 minutes. To manage which Foundry alerts are also sent by email, open Foundry [Notification Preferences](/workspace/notifications/preferences).

## How Time Is Counted

Most games play inline right on the game's page, with a fullscreen toggle in the player bar. Games that require advanced browser features open in Glint's fullscreen player in a new tab.

Only active play counts. A second counts only while all of these are true:

| Condition | What Happens |
| --- | --- |
| The game's tab is visible | A background or minimized tab does not count. |
| The game has focus | If you clicked somewhere else on the page, time stops. Click the game to continue. |
| You used the keyboard, mouse, touch, or a controller in the last minute | Leaving a game open while you step away stops counting within a minute. |

Your browser reports your active time at most once a minute.

## What Doesn't Use Free Hours

- **Player Pass.** With Player Pass, every free game is unlimited. See [Player Pass](/help/glint/glint-pass-and-buying#player-pass).
- **Games you own.** Once you buy a paid game, playing it never uses free hours, even if it later becomes free.
- **Demos.** A demo has its own 15 minutes, separate from free hours.
- **Your own games.** When you make games in [Glint Studio](/glint/studio), playing your own games, or games of a store you work on, is a preview and is not timed.

A creator cannot make a free game unlimited for everyone. Only Player Pass removes the limit.

## When Your Free Hours Run Out

When your time runs out, the game pauses briefly to sync your cloud saves, then closes:

- **Signed out (15 minutes used):** Sign in with a free verified Foundry account for 5 hours every month (your guest saves and achievements carry over), or get Player Pass for unlimited play.
- **Unverified account (15 minutes used):** Verify your email address in Foundry [Settings](/workspace/settings) to unlock 5 hours every month, or get Player Pass.
- **Verified account (5 hours used):** Get Player Pass for unlimited free play, or wait for your hours to reset on the 1st.

## Demos of Paid Games

A paid game can include a demo. Choose **Play 15-minute demo** on the game's page. **15-minute paid-game demos work signed out** with no account required, except games rated Adult (18+), which require a signed-in account with a verified adult identity.

- Each demo gives you 15 minutes of total playtime. That limit never resets, even if the creator uploads a new demo build.
- Demo time is separate from your free hours, and Player Pass does not extend it. When signed out, demo time is tracked for your browser.
- While you play, the bar above the game shows a countdown such as "Demo 12:34". Your Library shows the demo time left on each game.
- Some demos end on their own at a point the creator chose, with "You've reached the end of this 15-minute demo."
- When the time is up, Glint offers to sell you the full game, and the game's page says "You've used this game's 15-minute demo."

To buy a game after trying it, see [Buying a Game](/help/glint/glint-pass-and-buying#buying-a-game).

## Glint Display Name and Cloud Saves

- **Glint Display Name:** Set the player name shown on leaderboards and in multiplayer rooms in **Glint Settings** ([/glint/account#profile](/glint/account#profile)).
- **Cloud Saves and conflict choice:** Games using Glint's cloud saves sync your progress to your Foundry account across devices. If you play signed out and later sign in to an account that already has a different save in the same slot, Glint asks you to choose **Keep guest save** or **Keep account save** (showing each save's timestamp) rather than silently overwriting your progress.

## Desktop Only and Mobile Only Games

Games built only for desktop computers are marked **Desktop Only** and are hidden on phones, tablets, and the mobile app (direct links on mobile prompt you to open them on a desktop computer).

Games built only for phones and tablets are marked **Mobile Only** and appear in browse and search only on phones and tablets. On a desktop computer, you can open their pages from a link, but you need a phone or tablet to play or buy them.

## Your Library and Alerts

Your [Library](/glint/library) has four views: **All**, **Owned**, **Recently Played**, and **Wishlist**. Games you played recently also appear in **Continue Playing** on Glint's home page. Sign in to keep the games you buy and wishlist.

Signed in, you can follow creators from their pages and wishlist paid games. Foundry sends in-app notifications when a creator you follow releases a game, when a game you own receives a new version, and when a game on your Wishlist goes on sale. Choose which alerts are also emailed in Foundry [Notification Preferences](/workspace/notifications/preferences).

## Glint Game Jams

Browse playable community game jam entries, vote during open voting windows, or host a jam of your own on [Glint Game Jams](/glint/jams). See [Glint Game Jams and Telemetry](/help/glint/game-jams-and-telemetry).

## Multiplayer Rooms, Text Chat, and Voice

**Rooms** ([/glint/rooms](/glint/rooms)) lists online games with public rooms that have an open seat right now. Choose **Join** to open that game's page with the room selected, then **Join room**. To open a room of your own, pick a game under **Start a room**.

Online multiplayer games on Glint open with a docked **Room & Chat** sidebar on the right side of the fullscreen player:

- **Accounts and guests:** Both signed-in players and guests can use text and voice chat. Guests get a temporary display name (such as `CobaltFox-42`) for the session.
- **Hide the sidebar:** Collapse the Room & Chat sidebar from its top-right button to play at full width, and reopen it from the top-right **Room Chat** button (which also shows unread counts).
- **Text chat:** Online rooms include text chat, quick-chat presets (`GG!`, `Ready!`, `Nice!`, `Rematch?`), per-player mute, and message reporting. Press `Esc` while typing to return focus to the game.
- **Voice chat:** Click **Join Voice** in a room to talk with other players. Audio routes through Foundry's relay so your IP address stays private. You can mute your mic, deafen room audio, or mute individual players.

## Controllers and Button Mapping

Games that support controllers work with USB and Bluetooth gamepads, including Xbox, PlayStation, Nintendo Switch, and generic controllers:

- **In-game remapping:** Click the **Controller** icon in the player bar to pause and rebind actions, adjust stick deadzone, or invert the Y-axis.
- **Any controller layout:** In **Glint Settings** ([/glint/account#controller](/glint/account#controller)) or the **Controller layout & settings** tab in-game, you can test buttons and sticks live, calibrate sticks, pick Xbox, PlayStation, Nintendo, or generic button prompts, and remap any physical button on non-standard controllers.
- **Synced across devices:** When signed in, your controller profiles and per-game button bindings save to your Foundry account automatically. Signed-out players keep mappings in their browser.

## Rating a Game

You can rate a free game once you have played it while signed in, and a paid game once you have bought it. Choose one to five stars and write at least 10 characters about it. Creators and their staff cannot rate their own games.

Rate only games you have played yourself, about your own experience. The Community Guidelines prohibit fake ratings, incentivized ratings, and review bombing.
