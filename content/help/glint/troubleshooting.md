---
title: "Troubleshooting"
description: "Fix common problems on Glint: games that won't start, controls that don't respond, slow loading, lost progress, purchases still confirming, and how to report a broken game."
keywords: [not working, not loading, black screen, error, controls, keyboard, focus, fullscreen, saves, progress, lost signal, report a problem, support]
---

Games on Glint run in your browser. Most problems come from the game not having focus, a time limit being reached, or an old browser. Start here before you report a game.

## Use a Current Browser

Use a current version of Chrome, Edge, Firefox or Safari, and allow the page to use full screen when the game asks. Games run in a sandboxed frame on a separate site, games.joinfoundry.xyz, which can't use your Foundry session.

## The Game Won't Start

| What you see | What it means | What to do |
| --- | --- | --- |
| "No build yet" | The creator hasn't uploaded a playable version. | Check back later. |
| "This game is unavailable." | The game isn't published right now, or the address is wrong. | Search for it on Glint. |
| "Buy this game to play it." | You haven't bought this paid game yet. | Sign in to buy it or try its demo. |
| A Rated Adult panel | The game is rated Adult (18+) and needs a verified adult identity. | See [Content Ratings and Identity Checks](/help/glint/content-ratings-and-identity). |
| "Your 15 minutes of guest play are used up." | You reached this month's 15-minute guest limit. | Sign in with a free verified account for 5 hours a month, or get Player Pass for unlimited play. |
| "Your free hours for this month are used up." | You've used this month's 5 hours on free games. | Get Player Pass, or wait for the reset on the 1st. |
| "Sign in with a free account to play this 15-minute demo." | Paid-game demos require a free verified Foundry account. | Sign in (and verify your email if needed) to play the demo. |
| "You've played this demo's 15 minutes." or "You've used this game's 15-minute demo." | Your one-time 15-minute demo limit is over and does not reset. | Buy the full game to keep playing. |
| "Could not load" | Glint couldn't load the page. | Choose **Try again** and check your connection. |
| "Your game session couldn't be renewed. Press Play to continue." | Your play session expired or lost its connection. | Choose **Play game** to start a new session, or check your connection if it repeats. |

## The Game Doesn't Respond to Controls

Click inside the game. A game only receives your keyboard and controller input while it has focus, and your playtime only counts while it does. If you selected something else on the page, such as the search box, click the game again.

Touch and controller support depends on the game. Its page lists the controls it supports, such as Keyboard, Controller or Touch, and its orientation.

## Loading Takes a Long Time

Large games take longer on the first launch while your browser downloads their files. After that, your browser caches them so later launches start faster. Games marked **Loads Fast** have a small initial download.

## Full Screen, Sound and Stopping

The bar above a running game has buttons to mute it, show it full screen and stop playing. Glint remembers whether you muted games on this browser.

Games marked **Opens full screen** need browser features that only work in Glint's full-screen player, which opens in a new tab. Choose **Return to game page** to go back.

## Saves and Progress

- Games that use Glint's cloud saves keep your progress with your account when you're signed in, so it follows you to other devices. If you played signed out, that progress is kept for your browser and moves to your account when you sign in and open the game again.
- Other games may keep progress only in your browser. Clearing your browser's site data, using a private window, or switching browser or device can lose it.
- All games on Glint share one site's browser storage, so data one game saves in your browser may be readable by another game. Only enter personal information in a game you trust.

## Purchases and Player Pass

- **"Your payment is still being confirmed."** The page updates when the payment lands. You can also refresh it.
- **Player Pass still not active after paying.** The Player Pass page says "Finishing your subscription…" until Stripe confirms the payment, then updates.
- **"Your last payment didn't go through."** Open **Player Pass** in your Foundry account settings (`/glint/account`) and choose **Change card**.

For buying, refunds and cancelling, see [Player Pass, Demos and Buying](/help/glint/glint-pass-and-buying).

## Multiplayer Invites

Open your friend's invite link and choose **Join room** on the game page to enter their match.

## Report a Broken Game

If a game is broken, report it so Foundry's moderators can look into it:

1. Sign in and open the game's page.
2. Choose **Report a problem**.
3. Choose **The game is broken**, describe what went wrong in at least 10 characters, and choose **Send report**.

> [!TIP]
> Say what you did, what happened, and which browser and device you used. It helps moderators reproduce the problem.

For anything else, email [support@joinfoundry.xyz](mailto:support@joinfoundry.xyz). See [Reporting and Moderation](/help/foundry/reporting-and-moderation) for what happens after you report.
