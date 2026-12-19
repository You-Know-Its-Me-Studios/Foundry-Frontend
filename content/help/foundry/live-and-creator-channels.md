---
title: "Foundry Live and Creator Channels"
description: "Watch and broadcast live dev streams, upload videos, run Showdowns, Build Together rooms, Episodic Series, and Micro-Sprints, and manage channel monetization."
keywords: [foundry live, watch, creator channel, streaming, obs, rtmp, code with me, showdowns, build together, episodic series, micro-sprints, tips, channel memberships, gifted subs, workshop tickets, spotlight boosts, player pass]
---

Foundry Live brings together developer livestreams, uploaded videos, head-to-head build arenas, collaborative browser rooms, episodic devlogs, and multi-day sprints under one creator channel. Creators can broadcast from OBS, publish free or ticketed videos, and accept direct support through Stripe Connect.

> [!NOTE]
> Foundry Live formats carry an **In Development** badge while streaming, playback, and interactive features continue to expand.

## Watch Hub and Creator Channels

Discover live and recorded programming across three public surfaces:

- **[Watch Hub](/watch)** and **[Creator Hub](/creator)**: Browse active live streams, uploaded videos, Showdowns, Build Together rooms, Episodic Series, and Micro-Sprints, filtered by category, search query, or sort order.
- **Public Creator Channels** (`/channel/<handle>`): View a creator's bio, pinned project, game, or Marketplace item, live broadcast status, uploaded videos, channel membership perks, and support controls.

Uploaded videos can be published in three access modes:

- **Free**: Watchable by any visitor.
- **Workshop Ticket**: One-time paid video access priced from $3 to $500.
- **Members-Only**: Unlocked for active monthly members of your channel.

## My Channel Studio

Signed-in creators manage uploads, broadcasts, monetization, and channel appearance from [My Channel](/workspace/channel). The studio is organized into four tabs:

| Tab | What You Manage |
| --- | --- |
| **Videos & Upload** | Upload new videos, set title, category, description, and access level (free, Workshop Ticket, or members-only), and edit or remove existing uploads. |
| **Go Live (OBS Setup)** | Provision your private RTMPS server URL and stream key, reveal or rotate your stream key, monitor broadcast status, and route a live OBS feed to **Code with Me** or an invited **Showdown**. |
| **Earnings & Membership** | Connect Stripe payouts, track tips, memberships, gifted subs, live boosts, ticket sales, and sprint backing, configure your Channel Membership plan, and launch **Spotlight Boosts**. |
| **Channel Settings** | Set your channel name and bio, and pin a Glint game, Marketplace item, or Foundry project to your public channel page. |

### Video and Stream Limits by Plan

Stored video minutes, single-upload duration, maximum stream duration, and stream replay retention scale with your active membership. See [Pricing](/pricing) and [Memberships and Storage](/help/foundry/memberships-and-storage) for current plan rates and fee details.

| Plan | Stored Video Minutes | Max Single Upload | Max Live Stream | Stream Replay Retention |
| --- | --- | --- | --- | --- |
| Free | 120 min | 20 min | 3 hours | 14 days |
| Live Suite | 1,200 min | 120 min | 8 hours | 90 days |
| Foundry Complete | 3,600 min | 240 min | 12 hours | Permanent |

## Live Formats

Foundry Live supports five interactive programming formats:

| Format | Route | Summary |
| --- | --- | --- |
| **Code with Me** | [/live](/live) | Live development streams with chat, `/pitch` viewer queue, voting, Pitch Boosts, and shipped checkpoints. |
| **Showdowns** | [/showdowns](/showdowns) | Timed 4-station live head-to-head build arenas with match beats, host controls, Twist Pitches, and Station Backing. |
| **Build Together** | [/build-together](/build-together) | Marked **In Development**. Turn-based collaborative rooms where viewers iterate on a shared browser build with snapshots and revision history. |
| **Weekly Episodes / Episodic Series** | [/series](/series) | Multi-episode devlog tracks with a Theory Board and community discussion rail. |
| **Micro-Sprints** | [/sprints](/sprints) | Multi-day build sprints with daily progress segments and optional backing pledges. |

### Code with Me

Start or schedule a live build stream on [Live](/live), then route your OBS broadcast from **Go Live (OBS Setup)** in [My Channel](/workspace/channel). Viewers follow along in chat, submit feature or direction ideas into the `/pitch` queue, vote on queued pitches, boost pitches ($1 to $500), and browse shipped checkpoints posted during the session.

### Showdowns

[Showdowns](/showdowns) run timed 4-station head-to-head build competitions. Hosts manage invited builders, match beats, and arena controls while viewers submit paid **Twist Pitches** ($2 to $50) to introduce challenges and support individual builders with **Station Backing** ($2 to $500). Invited builders accept invitations and route their OBS stream directly to their arena station from [My Channel](/workspace/channel).

### Build Together (In Development)

[Build Together](/build-together) hosts turn-based collaborative rooms around a shared browser build. Viewers claim turns within the room's turn timer and submit prompts to iterate on the build, with saved build snapshots and revision history so participants can inspect changes step by step.

### Weekly Episodes and Episodic Series

[Episodic Series](/series) organize multi-part devlogs and tutorials into segmented episode tracks. Each series includes a **Theory Board** and a community discussion rail for viewers tracking progress between episodes.

### Micro-Sprints

[Micro-Sprints](/sprints) structure focused multi-day build challenges with daily progress segments. Supporters can back a sprint with optional pledges from $1 to $500 when the creator has payouts enabled.

## Creator Monetization and Spotlight Boosts

### Prerequisites for Receiving Payouts

Before accepting paid viewer support or selling ticketed videos, you need to:

1. Complete [Commercial Onboarding](/workspace/commercial-onboarding).
2. Verify your identity ([Identity Verification](/help/foundry/identity-verification)).
3. Accept the Foundry Creator Payout Agreement.
4. Connect a Stripe Connect account for direct payouts.

Payments go straight to your connected Stripe account. Foundry's platform fee on Live monetization depends on your active plan; see [Pricing](/pricing) for current rates.

### Monetization Options

| Option | Range or Quantities | Details |
| --- | --- | --- |
| **Tips** | $2 to $500 | One-time viewer tips on channels, videos, or streams with an optional message. |
| **Channel Memberships** | $3 to $100/month | Recurring monthly channel subscription with up to 6 perks, members-only videos, and a member chat badge. |
| **Gifted Channel Subs** | 1, 5, or 10 subs | Viewers gift channel memberships to other community members in bundles of 1, 5, or 10. |
| **Workshop Video Tickets** | $3 to $500 | One-time paid access to individual uploaded workshops or videos. |
| **Live Format Support** | $1 to $500 | Code with Me Pitch Boosts ($1 to $500), Showdown Twist Pitches ($2 to $50), Showdown Station Backing ($2 to $500), and Micro-Sprint backing pledges ($1 to $500). |

### Spotlight Boosts

From the **Earnings & Membership** tab in [My Channel](/workspace/channel), creators with a published project, Glint game, Marketplace item, or public video can book self-serve **Spotlight Boosts** for **3-day**, **7-day**, or **14-day** runs. Spotlight placements appear across Foundry discovery surfaces (Discover Projects, Marketplace, Live, and Courses & Learning), carry a clear Sponsored label, and report live impressions and clicks.

### Player Pass Viewer Perks

Viewers with **Player Pass** (standalone or included in Foundry Complete) get ad-free viewing across Glint browser games and Foundry Live streams, plus the `PASS` badge in live chat. See [Pricing](/pricing) and [Player Pass and Buying Games](/help/glint/glint-pass-and-buying).
