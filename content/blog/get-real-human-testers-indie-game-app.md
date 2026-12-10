---
title: "How to Get Real Human Testers for Your Indie Game or App (Without Agency Markups or Fake Swaps)"
description: "Why friends, fake test-swap threads, and $50+ QA sessions fail indie builders, and how to set up structured human testing that actually catches bugs."
publishedAt: 2026-12-10
tags: [playtesting, qa, indie-games, android, workflow]
author: leviathanisi
---

Most indie games and apps ship broken for the same reason: the only person who ever really used the build was the person who wrote it.

When you know where every button is and what order to click things, you unconsciously route around every broken flow. Getting real humans to touch your build before launch is the fastest way to catch crashes, dead ends, and confusing onboarding, yet almost every common way indie devs try to get testers fails.

## Why the usual options waste your time

- **Friends and family:** They want to be supportive, so they say "looks great!" and skip the part where they got stuck for two minutes.
- **Test-for-test swap groups (especially for Google Play's 12-tester rule):** Half the group installs the APK, opens it for five seconds, leaves a one-line ChatGPT comment, and never touches it again. You end up with zero usable bug reports, and Google still flags low-engagement closed tests.
- **Enterprise QA agencies and big usability platforms:** Many charge $50 to $100+ per session, lock features behind annual contracts, or mark up tester payouts heavily. Most solo devs and small studios cannot burn $1,000 just to check an early build.

You do not need an agency to get sharp feedback. You need a tighter test brief, proof that the tester actually ran the build, and a way to filter out low-effort filler.

## Stop asking "tell me what you think"

Vague prompts produce vague answers. If you hand someone a link and ask for "general feedback," they will either wander around for 30 seconds or paste a generic checklist back at you.

Give every tester 2 to 6 concrete tasks with a clear goal and an expected result:

```markdown
## Task 1: First-run onboarding (Required)
- Start a brand-new session without reading the docs.
- Create your first project and reach the main dashboard.
- Expected: You finish in under 2 minutes with no dead clicks.
- Report: Pass / Fail / Blocked + specific notes on where you hesitated.

## Task 2: Break the save flow (Required)
- Edit an item, close the tab mid-edit, and reopen the page.
- Expected: Either your draft recovers or you get a clear warning before leaving.
- Report: What actually happened, plus a screenshot if data disappeared.
```

Also list your **Known Issues** upfront. If you already know the settings modal clips on small screens, tell testers before they start so they spend their time finding bugs you have not seen yet.

## Require proof of work, not just text

Text-only bug forms are easy to fake with an LLM. Real human testing requires evidence tied to the actual build:

- **Full-session screen + mic recording:** Watching someone hesitate on a button while talking through what they expected to happen tells you ten times more than a written paragraph. Even a 5-minute clip with timestamps for each task exposes UX friction immediately.
- **Annotated screenshots:** A circled UI element with one arrow saves twenty minutes of back-and-forth trying to figure out which screen broke.
- **Device enforcement for web apps:** If your app breaks on phones, make sure testers are actually on a mobile browser instead of resizing a desktop window.
- **Verified playtime for browser games:** For HTML5/WebGL builds, track real active playtime and capture runtime crashes automatically so nobody submits a review without playing past the title screen.

## Make strangers feel safe running your APK or Desktop ZIP

If you want real testers outside your friend group to install an Android APK or a Windows/macOS ZIP build, you have a trust problem. Smart developers and testers will not run an opaque binary from a stranger on the internet.

Before you ask anyone to download a test build, show them what is inside it statically:
- Full file tree and binary count
- Any outbound network hosts referenced in the package
- Sensitive system touchpoints (shell execution, credential paths, filesystem writes)
- The exact SHA-256 checksum

You can run any ZIP (up to 15 MB) through [Package X-Ray](/try/package-xray) with no login required to inspect what a package touches before anyone runs it.

## Free peer tests vs. paying testers directly

Not every test run needs a budget, and when you do pay, your money should go to the person doing the work instead of a middleman.

- **Early prototypes and peer critiques:** Run $0 community or invite-only tests with classmates, fellow indies, or early followers. Structured tasks and session recordings still turn a casual favor into a real QA pass.
- **Pre-launch passes and harder builds:** Offering $5 to $25 per report attracts sharper testers who will actually walk through multi-step flows, test on specific hardware, and write reproducible bug steps. Just make sure you only pay for real work, and never withhold pay from someone who delivered a genuine test pass just because their feedback was blunt.

## How we built this into Foundry Testing

We built [Foundry Testing](/testing) to fix these exact problems for indie devs, game makers, and small teams:

- **Five build targets:** Unpublished or live [Glint](https://glint.joinfoundry.xyz) HTML5/WebGL games (with server-verified playtime and automatic crash attachment), Web URLs (with enforced Mobile, Desktop, or Either device checks), TestFlight links, and Android APKs or Desktop ZIPs quarantined until Package X-Ray static inspection passes.
- **Dev-curated tasks and anti-slop checks:** Set 2 to 12 tasks (required or optional), custom answer-length minimums, response types (Pass/Fail/Blocked, rating, or Yes/No), pre-claim screener questions, per-slot test credentials, minimum time-on-test gates, prompt-echo blocking, and duplicate screenshot detection.
- **Full-session recordings and 1-click bug export:** Testers record full-session screen and mic walkthroughs (with task chapter timestamps) directly in the browser, annotate screenshots, and log structured bugs you can export into an [Alloy](https://alloy.joinfoundry.xyz) Kanban board in one click.
- **0% platform fee and honest payouts:** Unpaid community and invite-only tests cost $0 on the Free account (5 GB storage cap). Paid tests ($3 to $500 per report) pay merit-ranked Proven+ testers directly via Stripe Hosted Checkout at a **0% Foundry fee**. Creators get a randomized ~50% partial preview before paying to unlock the full report and video, and refusing to pay or ghosting past 72 hours triggers a permanent ban from posting paid tests.

Foundry is a creator platform with a Free account and optional Pro ($19/mo) and Studio ($39/mo) memberships for larger storage, lower Marketplace fees, and studio tools. See the full breakdown on the [Pricing page](/pricing), or post your first test request at [Foundry Testing](/testing).
