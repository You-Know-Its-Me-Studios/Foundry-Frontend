---
title: "Amity AI"
description: "What Alloy's assistant can help with, where to open it, how Studio Memory and saved prompts work, what it can see, and how Amity AI credits and packs work."
keywords: [amity, amity ai, ai assistant, credits, credit pack, fast mode, deep mode, /amity, coding agent prompt, studio memory, saved prompts, usage]
---

Amity AI is Alloy's assistant. It answers questions about your conversations, your work, and your own Foundry account, finds people and projects on Foundry, and drafts handoffs for coding agents. It runs on Amity AI credits included with your plan or purchased in credit packs.

## What You Can Ask

Amity AI handles six kinds of request:

- **Recall what was decided.** Ask about earlier discussions and get an answer linked to the messages and Contributions it came from. It separates suggestions, decisions, conflicts, and open questions.
- **Find creators, projects, and listings.** Describe who or what you need. Amity AI searches eligible Foundry profiles, projects, assets, and learning resources, and applies the filters you give it, such as skills, availability, compensation, or interests.
- **Prepare a coding-agent handoff.** Turn a discussion into a brief you can paste into a coding assistant, with the objective, constraints, decisions made, and what counts as done.
- **Work through a development problem.** Share an error, a log, or some code and get an explanation that separates what was observed from what is still a guess.
- **Ask about your own account.** In your private conversation, ask about your games, listings, stores, projects, courses, purchases, sales, and inbox across Foundry, Learning, and Glint.
- **Make a change you approve.** In your private conversation, ask Amity AI to update something such as a listing, a game's details, a post, or a Kanban card. Amity AI proposes at most one change per reply, shows the exact change under its reply, and asks for your explicit confirmation before applying anything. Nothing changes until you choose **Confirm**; **Cancel** drops it.

Alloy's drafting tools also offer **Draft with Amity AI**: **Draft Coding-Agent Prompt** on a Kanban card, and **Draft Decision Anchor** and **Extract Tasks from Thread** on a thread. The tools work without Amity AI, and an Amity AI draft only fills in the form for you to edit. Nothing is created until you confirm it, for example with **Add Tasks to Backlog**.

## What Amity AI Doesn't Do

Amity AI does not browse the web, run code, generate images, edit repositories, make payments, or change security or account settings. For those, it gives you a link to the right page on Foundry. It writes briefs for coding agents but does not launch them, and it does not claim that code ran or a fix worked. Feedback it summarizes does not count as approval of contracts, contributions, or payments.

## Where You Can Use It

- **In-browser Amity AI panel.** Open the Amity AI panel from the **Amity AI** button in the top bar across signed-in Foundry pages, Alloy, and [Glint Studio](/glint/studio). It keeps your private conversation open in the panel without switching pages. Amity AI is not shown on player-facing Glint browse or game pages.
- **Hub Rooms.** A Hub owner can allow Amity AI in a Room when creating the Room or later in its settings. Rooms where it is enabled show the Amity AI icon to everyone who can see them. Start a message with `/amity` to ask there. The reply is shared with the whole Room, and only the person who asked uses credits.

Amity AI takes text only, up to 10,000 characters per request. It does not answer in direct messages or group conversations with other people.

## Studio Memory and Saved Prompts

Included with **Alloy Suite** and **Foundry Complete**, **Studio Memory** and **Saved Prompts** keep Amity AI aligned with how your team works:

- **Studio Memory** stores your studio name, brand voice, tech stack, and persistent instructions so Amity AI remembers your preferences across private conversations without repeating them every time.
- **Saved Prompts** let you create and reuse up to 25 saved prompt presets for recurring workflows such as devlog drafts, playtest summaries, or sprint handoffs.

Configure Studio Memory and Saved Prompts in Foundry **AI Agents** settings ([/workspace/agents](/workspace/agents)).

## What Amity AI Can See

Amity AI reads only what you are allowed to read, and checks access again before it answers.

- In your private conversation, it can use the Alloy conversations you can open, eligible Foundry listings, your Studio Memory (when enabled), and your own account records.
- In a Room, it uses only that Room and public Foundry listings, never your private Amity AI history, Studio Memory, or other Rooms.
- It never sees private customer or payment details, and it does not read the contents of paid files.

If a source it relied on is deleted, or you lose access to it, while an answer is being written, that answer is not published. Amity AI's processing provider is named in the [Privacy Policy](/privacy).

## How Credits Work

- Your plan adds included credits each month. Monthly included credits refresh each billing period, and the **Usage** page shows when your current cycle resets.
- When you send a request, Amity AI sets credits aside up to that request's maximum. When the reply finishes, it keeps only what the reply used and returns the rest.
- If a request fails due to a technical error or you cancel it before Amity AI starts, your reserved credits are returned. Blocked requests use no credits.
- **Credit packs** are one-time top-up purchases of **250 or 600 credits** from [Pricing](/pricing) or [Foundry Billing](/workspace/billing). Pack credits never expire and are spent after your monthly included credits. Packs are non-refundable except where required by law, or if you were charged twice or your credits never arrived.
- If a membership payment is refunded, the credits it paid for are reduced. Credits you had already used beyond that show as owed on the Usage page.

## Fast and Deep Modes

**Fast** runs on a smaller model and sets aside fewer credits per request. **Deep** runs on a larger model and sets aside more. The Usage page shows the usual and maximum credits for each. If your membership includes both, choose one in the composer before sending.

## Which Memberships Include It

| Plan | Amity AI Allowance |
| --- | --- |
| Free | 25 credits/month once your account email is verified (Fast mode only) |
| Creator Suite or Live Suite (standalone) | 25 credits/month (Fast mode only, unless paired with Alloy Suite, Foundry Complete, or credit packs) |
| Alloy Suite | 400 credits/month, Fast and Deep modes, plus Studio Memory and up to 25 saved prompts |
| Foundry Complete | 1,000 credits/month, Fast and Deep modes, plus Studio Memory and up to 25 saved prompts |

If more than one Foundry account uses the same email inbox, only the oldest one gets the Free allowance. See [Pricing](/pricing) for current membership and credit pack pricing, and [Memberships and Storage](/help/foundry/memberships-and-storage) for everything else each plan includes.

## Checking Your Usage

Select your credit balance at the top of the **Amity AI** panel to open **Usage**, where you can see your available credits, your included and pack credits, credits set aside for replies in progress, your monthly allowance, and your recent credit activity. **Manage Membership** opens [Foundry Billing](/workspace/billing), where you can also buy a credit pack.

Under **Monthly Spending Cap** you can set a monthly credit limit with **Save Cap**. Amity AI alerts you at 80% of the cap and pauses new requests at 100%, keeping your unsent draft. **Remove Cap** clears it.
