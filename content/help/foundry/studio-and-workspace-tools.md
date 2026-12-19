---
title: "Studio Management, Saved Searches, and Open Feeds"
description: "Manage expiring contractor access, Team Radar, license clearance and credit rolls, client review portals, playtest vaults, bookmarks, matching alerts, audit logs, and open feeds."
keywords: [contractor access, team radar, timezone overlap, provenance, license clearance, credit rolls, foundry-lock.json, review portals, playtest vault, bookmarks, opportunity organizer, saved searches, matching alerts, audit log, rss feeds, llms.txt]
---

Foundry provides project management, team coordination, compliance, review, organization, auditing, and open feed tools for solo creators and studios. Core access, playtest, bookmarking, audit, and feed features are included free for every account, while team radar, provenance clearance, client review portals, and automated matching alerts come with Alloy Suite, Creator Suite, or Foundry Complete.

## Studio Tools Overview

| Tool | Location | Plan Availability |
| --- | --- | --- |
| **Expiring Contractor Access Grants** | Project management | Included for all project owners |
| **Private Playtest Vaults** | Project management (**Roadmap & Sharing**) and Marketplace Small Games | Included for all accounts |
| **Bookmarks, Opportunity Organizer & Saved Searches** | [Bookmarks](/workspace/saved) | Included for all accounts |
| **Security, Studio & Agent Audit Log** | [Developers & AI](/workspace/agents) -> **Activity Log** | Included for all accounts |
| **Team Chemistry & Timezone Radar** | Project management | Alloy Suite & Foundry Complete |
| **Provenance, License Clearance & Studio Credit Rolls** | Project management | Alloy Suite & Foundry Complete |
| **External Client & Publisher Review Portals** | Project management (**Roadmap & Sharing**), public `/review/<token>` | Alloy Suite & Foundry Complete |
| **Matching Alerts** | [Bookmarks](/workspace/saved) and [Updates](/workspace/updates) | Creator Suite & Foundry Complete |

See [Pricing](/pricing) for current suite options.

## Expiring Contractor Access Grants

Available to all project owners in project management. Use contractor grants to bring external QA, audio, art, or engineering specialists into specific project workflows without adding them as permanent team members.

- **Time-Boxed Duration**: Set an automatic expiration window from **1 to 180 days**.
- **Scoped Permissions**: Choose only the areas the contractor needs:
  - `workbench`: Alloy Workbench and builds
  - `playtests`: Playtest Vaults
  - `milestones`: Project milestones
  - `updates`: Draft project updates
- **Strict Boundaries**: Contractor grants never confer billing, payout, or ownership permissions. Project owners can end access early at any time with **Revoke Now**.

## Team Chemistry and Timezone Radar

Available on **Alloy Suite** and **Foundry Complete** inside project management (see [Pricing](/pricing)). Team Radar analyzes working windows and skills that team members and candidates have chosen to share:

- **24-Hour UTC Overlap View**: Visualizes how many roster members overlap each hour of the day and highlights peak working windows.
- **Skill Coverage Audit**: Identifies uncovered skills and single-owner skill risks across the active roster.
- **Shortlisted Candidate Check**: Shows each shortlisted candidate's overlap hours with the owner and roster, which uncovered or single-owner skills they reinforce, and any availability, hours, compensation, or timezone risk flags.

## Provenance, License Clearance, and Studio Credit Rolls

Available on **Alloy Suite** and **Foundry Complete** inside project management.

- **Built With License Audit**: Compares each linked Marketplace asset's license seat coverage against your active team size and checks its Package X-Ray scan summary.
- **Provenance and Lockfile Sync**: Summarizes Alloy Workbench iterations, completed Kanban tasks, Session Capsules, declared AI tool disclosures, and synced `foundry-lock.json` package metadata.
- **Studio Credit Rolls and Clearance Packs**: Generates verifiable Markdown and JSON credit rolls and clearance reports stamped with a SHA-256 digest.

## External Client and Publisher Review Portals

Available on **Alloy Suite** and **Foundry Complete**, managed under **Roadmap & Sharing** in project management and shared via `/review/<token>`.

- Create read-only share links for external clients or publishers, with an optional passcode for private review.
- Expose selected project milestones, Kanban progress, and Workbench artifacts without requiring reviewers to create a Foundry account.
- Reviewers can post notes and mark items `approved` or `changes-requested` directly on the portal page.
- Internal Alloy Hub Rooms and direct messages are never exposed through a review portal.

## Private Playtest Vaults

Included for Projects (under **Roadmap & Sharing**) and Marketplace Small Games (inside product management tools).

- Issue gated invite keys for alpha desktop or browser builds.
- Link a Foundry project so tester bug reports route automatically onto your Alloy Kanban board.
- For broader playtesting and build-review workflows, see [UX Testing](/help/foundry/ux-testing) and [Workbench and Shared Builds](/help/alloy/workbench-and-shared-builds).

## Bookmarks, Opportunity Organizer, Saved Searches, and Matching Alerts

Manage saved items and alerts from [Bookmarks](/workspace/saved) and [Updates](/workspace/updates).

- **Bookmarks and Wishlists**: Keep saved projects, creators, resources, courses, product wishlists, and followed stores and creators in one view.
- **Opportunity Organizer**: Open the **Opportunity Organizer** tab in [Bookmarks](/workspace/saved) to group saved roles and projects into custom folders, attach private notes (up to 3,000 characters), and set personal follow-up dates visible only to you.
- **Saved Searches**: Save filtered searches from Projects or Creators on any plan (including Free) and re-run them anytime from the **Saved Searches** tab in [Bookmarks](/workspace/saved).
- **Matching Alerts**: **Creator Suite** and **Foundry Complete** let you turn saved searches into automated **Matching Alerts** delivered to [Updates](/workspace/updates) when new projects or creators match your criteria (see [Pricing](/pricing)).

## Security, Studio, and Agent Audit Log

Included for all accounts at [Developers & AI](/workspace/agents) -> **Activity Log** tab.

Review a unified chronological trail filterable across four categories:

- **Sign-Ins & Security**
- **AI Agents & Tokens**
- **NDA & Review Portals**
- **Releases & Store**

Choose **Export CSV** to download your audit history for recordkeeping or security reviews. For managing connected AI apps and personal tokens, see [Foundry MCP](/help/developers/mcp).

## Open Feeds and Machine-Readable Endpoints

Foundry serves clean machine-readable documents and syndication feeds on public surfaces without requiring an account.

### Markdown and JSON Page Views

Append `.md` or `.json` to public Foundry page URLs to fetch structured content directly, for example:

- `/help.md`
- `/help/foundry/how-it-works.md`
- `/pricing.md`
- Public project, profile, storefront, product, and course URLs with `.md` or `.json` appended

### RSS 2.0 and JSON Feed 1.1

Subscribe from any feed reader, automation tool, or agent:

| Feed | RSS 2.0 | JSON Feed 1.1 |
| --- | --- | --- |
| Open Roles | `/feeds/roles.rss` | `/feeds/roles.json` |
| Marketplace Releases | `/feeds/marketplace.rss` | `/feeds/marketplace.json` |
| Glint Games | `/feeds/glint.rss` | `/feeds/glint.json` |
| Courses | `/feeds/courses.rss` | `/feeds/courses.json` |
| Project Devlogs | `/feeds/devlogs.rss` | `/feeds/devlogs.json` |

### AI Retrieval Indexes

- `/llms.txt`: Structured public page index for Foundry, Alloy, and Glint.
- `/llms-full.txt`: Combined plain-text export of Help Center articles, public guides, and blog summaries.
