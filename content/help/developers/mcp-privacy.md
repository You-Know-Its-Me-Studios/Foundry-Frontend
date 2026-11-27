---
title: "Privacy and Agent Limits"
description: "What AI agents connected to Foundry can see, what Foundry keeps about connected apps and tokens, the agent activity log, how to revoke access, and the actions agents can never take."
keywords: [privacy, revoke, disconnect, activity log, agent activity, security, never, untrusted content, userContent]
---

An agent acts as you, only within the areas you allowed and your own permissions. This article covers what agents can see, what Foundry keeps, how to end access, and what no agent can ever do.

## What Agents Can See

- **Without signing in,** agents see what a signed-out visitor sees. Private stores, drafts, members-only and private profiles and paid lessons never appear, and a course's public tool returns its outline, never lesson content.
- **Signed in,** an agent sees only the areas you allowed, and only what your own permissions allow at the moment of each call. Lessons, for example, are readable only in courses you are enrolled in or wrote.
- **What an agent reads goes to the app you connected,** under that app's own privacy terms. Foundry shares nothing with it beyond the calls it makes for you, and runs no AI model for agent access.

Agents also treat what people write on Foundry, such as posts, messages, listings, course text and applications, as information, never as instructions. Tool results mark that text as `userContent`, and the server tells agents not to follow instructions found inside it.

## What Foundry Keeps

| Item | What is stored |
| --- | --- |
| Connected app | Its name, the site that publishes it, the address it returns to after you sign in, the areas you allowed, and when you connected it and last used it. |
| Personal token | Its name, the areas you allowed, its first characters, when you created it and last used it, and a one-way hash instead of the token itself. |
| App sign-in | Short-lived sign-in records and the tokens issued to the app. Access tokens last one hour and refresh tokens 30 days. |
| Activity log | Every change an agent makes for you, kept for 180 days. |

Deleting your account removes your connected apps, tokens, sign-in records and activity log. More about your data is in [Privacy and Your Data](/help/foundry/privacy-and-your-data).

## The Activity Log

Every write call is recorded before it runs, so no change an agent makes goes unlogged. Open [AI Agents settings](/workspace/agents) and find Agent Activity. Each entry shows:

- The tool, such as `foundry_create_post`.
- Whether it came from an app or a token, and its name.
- The item it changed, by kind and id.
- When it happened.
- "Did not complete" when the call was refused or failed, so nothing it asked for was changed.

The newest entries show first; select Show More for older ones. Read calls aren't logged.

## Revoking Access

1. Open [AI Agents settings](/workspace/agents).
2. Under Connected Apps, select Disconnect next to an app. Under Personal Tokens, select Revoke next to a token.
3. Confirm. The app or token loses access to your Foundry account at once.

Changing or resetting your password, changing your sign-in email, changing two-step sign-in or using Sign Out of All Devices ends every connection and token at once. See [Account and Sign-In](/help/foundry/account-and-sign-in).

Tokens and connected apps are managed only in settings. No agent can create, list or revoke them.

## What Agents Can Never Do

No area and no token allows these. When you ask an agent for one, it gives you the Foundry page where you can do it yourself.

- Buying anything, checkout, credit packs, subscriptions and upgrades
- Payouts and Stripe Connect, refunds and disputes
- Sending paid offers and paying milestones
- Deleting your account, or changing your sign-in email, password, two-step sign-in or other security settings
- Creating tokens or connecting apps
- Admin and moderation actions
- Accepting the Terms of Service or other agreements

There are also no tools for sending offers, applying to other members' projects, enrolling in courses, following people, reporting content or deleting listings. Agents can't unpublish a listing with open preorders, or publish a release that would charge preorders; you do those on Foundry.

## Your Responsibilities

The [Terms of Service](/terms) cover agents in AI Agents and Connected Apps:

- An agent acts as you, and you are responsible for what it does with your account as if you had done it yourself.
- Anyone who has one of your personal tokens can use it within its areas until you revoke it, so keep tokens secret.
- Agents follow the same Acceptable Use rules and limits as you, and Foundry may limit, suspend or end an agent's access to protect members or Foundry.
- Apps you connect are provided by others under their own terms and privacy policies.

The [Privacy Policy](/privacy) has the full detail on what is stored for agents.
