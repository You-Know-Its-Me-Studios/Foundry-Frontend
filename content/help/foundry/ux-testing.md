---
title: "UX Testing and Playtests"
description: "Run free or paid human playtests on Glint builds, web apps, TestFlight links, APKs, and desktop ZIPs, earn Tester Ranks, and upload CLI playtest reports and Build Diffs."
keywords: [ux testing, playtest, playtesters, beta testing, tester rank, probation, trusted, verified, bounty, feedback, bug report, one-strike rule, cli playtest]
---

Foundry UX Testing connects creators with structured human playtesters and automated CLI playtest diagnostics. Browse open tests in [UX Testing](/testing), launch campaigns from [Create a UX Testing Campaign](/testing/new), and manage your campaigns and claimed tests in [Workspace UX Testing](/workspace/testing).

## Supported Build Targets

Each campaign targets one of five build formats:

| Target | Details |
| --- | --- |
| **Glint Build** | Draft or published Glint HTML5/WebGL game with verified playtime tracking. |
| **Web URL** | Staging or production web app with enforced device targeting (**Mobile**, **Desktop**, or **Either**). |
| **TestFlight URL** | Public iOS TestFlight link for mobile playtesting. |
| **Android APK** | Uploaded `.apk` package (up to 100 MB), statically scanned by [Package X-Ray](/help/foundry/package-xray) before testers can download it. |
| **Desktop ZIP** | Uploaded Windows, macOS, or Linux `.zip` archive (up to 100 MB), statically scanned by [Package X-Ray](/help/foundry/package-xray) before delivery. |

Campaigns can also link directly to a Foundry project or Alloy Hub from the campaign editor so findings stay connected to your team's workspace.

## Designing a Test Campaign (Creators)

Configure clear scope before publishing so testers deliver actionable evidence:

- **Curated Tasks (2 to 12 tasks)**: Mark each task required or optional, select its response format (**Pass / Fail / Blocked + Notes**, **1-5 Rating + Why**, or **Yes / No + Explanation**), set minimum character floors, and require per-task proof (screenshot or clip) where needed.
- **Pre-Claim Screeners**: Add up to 3 multiple-choice screener questions that testers must pass before claiming a slot. Screeners allow one attempt with no retries.
- **Known Issues**: List already-tracked bugs up front so testers avoid spending time writing duplicate reports.
- **Recording Requirements**: Choose optional media, or require a full-session recording (**Screen + Mic**, **Screen Only**, **Voice Narration**, or an uploaded mobile screen recording).
- **Saved Tester Bench and Blocked Testers**: Save reliable testers to your Bench to give them 24-hour early access to new campaigns, and block specific accounts from claiming future tests.
- **Slot Waitlists**: When all slots are filled, eligible testers can join a waitlist to be notified automatically if a slot reopens.
- **Broken Build Auto-Pause**: If testers report a build as broken or unlaunchable, the campaign pauses automatically so remaining slots are not wasted until you upload a fixed build and resume.

## Testing Workbench and Recording Tools (Testers)

When you claim a slot on [UX Testing](/testing), Foundry opens your dedicated claim workbench with an active completion timer:

- **Browser Session Recorder**: Record full sessions directly in the browser (**Screen + Mic**, **Screen Only**, or **Voice Narration**) or upload a mobile recording. Recordings support up to 30 minutes and 150 MB per session and are retained for 30 days.
- **Screenshot Annotator**: Capture and mark up screenshots directly on the workbench before attaching them to a task or bug entry.
- **Pop-Out Task Checklist**: Open a floating checklist alongside the game or web app to log pass/fail verdicts and notes while playing.
- **Penalty-Free Release**: Need to step away or hit an incompatible setup? Releasing a claimed slot within the first 30 minutes carries no completion penalty and reopens the slot immediately.

Creators reviewing finished reports can export any logged bug to an Alloy Kanban Board in one click.

## Free Tests vs. Paid Tests

Campaigns support 1 to 50 tester slots and run either as free community tests or paid bounties ($3 to $500 per report):

| Rule | Free Community Tests | Paid Tests ($3 to $500 / report) |
| --- | --- | --- |
| Creator Stripe setup | Not required | Completed at checkout when unlocking each report |
| Tester prerequisites | Open to all accounts (or Trusted+ if the creator holds Trusted+ rank) | Must hold **Trusted** rank (or **Verified** rank for $10+ campaigns that require it) and connect Stripe once via [Commercial Onboarding](/workspace/commercial-onboarding) |
| Review and unlocking | Full report is visible immediately upon submission | Creator inspects a randomized ~50% partial preview and pays directly via Stripe Hosted Checkout to unlock the full report |
| Review deadline | Auto-approves after 120 hours if unreviewed | **72 hours** to pay and unlock each submitted report (subject to the One-Strike Rule below) |
| Rejection appeals | Rejected free submissions include a 48-hour appeal window for Foundry review | Handled through Foundry dispute review if a submission violates testing rules (wrong app, blank media, skipped required tasks, fabricated steps, or copied reports) |

### Paid Test One-Strike Rule

To protect testers who invest time in paid playtests, creators have **72 hours** from submission to pay and unlock each valid paid report via Stripe Hosted Checkout. Refusing payment or allowing the 72-hour deadline to expire without unlocking permanently bans the creator account from posting future paid test campaigns.

## Merit-Based Tester Ranks

Tester Ranks are earned solely from verified testing quality and completion history and cannot be purchased:

| Rank | Max concurrent claims | How it is earned | Access |
| --- | --- | --- | --- |
| **Probation** | 2 | Starting rank for new testers (or temporary rank following quality penalties) | Free community tests |
| **Trusted** | 4 | Complete 3 free tests with a 3.80+ QualityScore and 80%+ completion rate | Free tests and paid campaigns open to Trusted testers |
| **Verified** | 6 | Sustained high-signal track record (12+ approved passes and 4.50+ QualityScore) | All tests, including higher-bounty ($10+) Verified-only campaigns |

Track your current Tester Rank, active claims, and payout status in [Workspace UX Testing](/workspace/testing).

## CLI Automated Playtest Reports and Build Diffs

Teams running automated build diagnostics with the Foundry CLI can upload structured playtest runs with `foundry playtest`:

- **Shareable Playtest Reports**: Uploading a run generates a shareable report link covering loop stage, clarity, pacing, friction points, and telemetry snapshots. Unclaimed reports expire after 24 hours; claiming a report with your personal token saves it permanently to your account.
- **Side-by-Side Build Diffs**: Compare any two uploaded playtest runs side by side to verify whether fixes improved core dimensions or introduced regressions between builds.

For more on how uploaded test packages are inspected before delivery, see [Package X-Ray](/help/foundry/package-xray) and [Security & Trust](/help/foundry/security-and-trust).
