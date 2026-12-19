---
title: "Achievements and Leaderboards"
description: "Define achievements and leaderboards in Glint Studio, call the Glint SDK from @foundry-ykims/foundry/glint, submit scores with metadata, and moderate flagged outliers."
keywords: [achievements, leaderboards, high score, scores, unlock, trophy, ranking, weekly, daily, flagged outliers, metadata, sdk]
---

Define achievements and leaderboards in [Glint Studio](/glint/studio), then unlock achievements and submit scores from your game through the Glint SDK.

## Before You Start

Your game needs the Glint SDK (`@foundry-ykims/foundry/glint`). Start with the [SDK quickstart](/help/developers/glint-sdk), and see the [SDK API reference](/help/developers/glint-sdk-api) for every signature. Both sections described below are in the **SDK & Features** tab of your game's page in Glint Studio.

```js
import { Glint } from "@foundry-ykims/foundry/glint";

const sdk = await Glint.init();
```

## Achievements

### Add an Achievement

In the **SDK & Features** tab under **Achievements**, fill in the form and choose **Save achievement**.

| Field | Rules |
| --- | --- |
| Key | 2 to 48 letters, numbers, hyphens, or underscores, starting with a letter or number, such as `first_win`. Saved in lowercase, and used by your game to unlock the achievement. |
| Title | 2 to 80 characters, such as First Victory. Players see it when they unlock the achievement. |
| Description | Optional, up to 240 characters. Players see it with the title. |
| Hidden until unlocked | Tick it to mark a secret achievement. |

A game can have up to 100 achievements. Saving with a key that already exists updates that achievement instead of adding a new one.

### How Players Unlock Them

Your game unlocks an achievement with `sdk.achievements.unlock("key")`. Glint then shows an **Achievement unlocked** notice over the game, with its title and description.

- Only keys you defined in Glint Studio can be unlocked.
- Each player unlocks each achievement once. Unlocking it again does nothing.
- A signed-out player's unlocks are kept for their browser, and move to their account when they sign in and play the game again.
- Your game's page lists its achievements, showing which ones the player has unlocked and the share of players who have each one. A hidden achievement shows as "Hidden achievement" until the player unlocks it.

**Delete** removes an achievement. Your game cannot unlock it after that.

## Leaderboards

### Add a Leaderboard

In the **SDK & Features** tab under **Leaderboards**, fill in the form and choose **Save leaderboard**.

| Field | Rules |
| --- | --- |
| Key | 2 to 48 letters, numbers, hyphens, or underscores, starting with a letter or number, such as `high_score`. Saved in lowercase. |
| Name | 2 to 80 characters, such as High Score. |
| Sort | **Highest score first**, or **Lowest score / fastest time first**. |
| Min score and Max score | Scores outside this range are rejected. Defaults are 0 and 1,000,000. |
| Max / min | Submissions allowed per player per minute, from 1 to 60. Default 10. |
| Min play (sec) | Scores count only once the player has played your game for this many seconds in all, up to 86,400. Default 0, which turns it off. |

A game can have up to 20 leaderboards. Saving with a key that already exists updates that leaderboard.

### How Scores Are Kept

Your game submits a score with `sdk.leaderboards.submit("key", score, metadata)` (the third `metadata` object is optional, for extra run context such as `{ level: 3 }`):

```js
await sdk.leaderboards.submit("high_score", score);
await sdk.leaderboards.submit("high_score", score, { level: 3, character: "scout" });
```

- Each leaderboard keeps three lists: all time, this week (weeks start on Monday, UTC), and today (UTC).
- Each player has one entry per list. A new score replaces it only when it is better, by the leaderboard's sort.
- Only signed-in players with a verified email can post scores.
- A score is rejected when it is outside your range, or when the player has not reached the minimum play time yet. Play time is counted like free hours, so only active play with recent input counts.
- Submissions over the per-minute limit are refused for the rest of that minute.
- Entries show the player's Glint Display Name.

Your game's page shows each leaderboard's top scores for all time, this week, and today. Your game can also read the top scores, up to 100 at a time, and the player's own rank through the SDK, and draw them however you like.

> [!WARNING]
> Deleting a leaderboard also deletes all of its scores, and cannot be undone.

## Inspect, Moderate and Test Scores

Use **Private preview** on your game's page in Glint Studio to play the game before it is published. Unlocks and scores from a preview are recorded like anyone else's.

Choose **Inspect scores** on any leaderboard in **SDK & Features** to review and moderate submitted entries:

- Switch the **Period** filter between **All-time**, **Weekly**, and **Daily**.
- Turn on **Flagged outliers only** to filter directly to scores flagged for unusual behavior or outliers.
- Choose **Remove** next to any test score or invalid entry to remove it.

> [!TIP]
> To clear all test scores before launch, delete the leaderboard and add it again with the same key. Your game keeps working because the key has not changed.

To test without uploading, the SDK's local emulator can stand in for Glint. See [CLI](/help/developers/glint-sdk-cli).

For how achievements and scores fit with publishing, see [Rate and Publish Your Game](/help/glint/ratings-and-publishing).
