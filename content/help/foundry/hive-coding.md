---
title: "What Is Hive-Coding?"
description: "Hive-Coding is team-based software and game development with AI agents, shared Workbench reviews, File-Scope Locks, Session Capsules, and Foundry MCP."
keywords: [hive-coding, ai team, ai coding, code review, alloy, mcp, file-scope locks, session capsules, workbench]
---

Hive-Coding is collaborative software and game development where multiple people and their AI coding agents build together inside one shared workspace, coordinate file ownership, review every change, and ship maintainable releases.

## Hive-Coding vs. Solo Vibe Coding

| Dimension | Solo Vibe Coding | Hive-Coding on Foundry |
| --- | --- | --- |
| Scope | One person prompting to test a quick idea | A team dividing clear milestones across code, art, design, and testing |
| Coordination | Ad-hoc local edits | **File-Scope Locks**, **Kanban Boards**, and **Session Capsules** keep humans and agents aligned |
| Quality bar | Often unreviewed prototype code | Human peer review on **Workbench** versions before changes ship |
| Continuity | Context stays trapped in one chat window | Context persists in Alloy Rooms, Anchors, and MCP-accessible Capsules |

## Core Team Agreements

Successful Hive-Coding teams establish three simple rules before opening a sprint:

1. **Define one reviewable milestone**: Agree on what "done" looks like for the next slice (such as a playable encounter or complete sign-in flow).
2. **Set an AI & Review Rule**: Specify which tasks AI agents can draft and which areas always require human inspection (security, permissions, payments, and user data).
3. **Require a second pair of eyes**: Every meaningful change is reviewed for behavior, security, and maintainability, with clear notes on what was AI-generated and what was tested.

## How Teams Hive-Code on Foundry

Foundry and Alloy provide dedicated primitives for multi-human, multi-agent workflows:

- **Connect Coding Agents via Foundry MCP**: Connect Claude, ChatGPT, Claude Code, Codex, or Cursor through [Foundry MCP](/mcp) so agents can read Hub context, inspect Kanban tasks, and post status updates strictly within permissions you grant in [AI Agents & MCP](/workspace/agents). See [Foundry MCP](/help/developers/mcp).
- **Prevent Merge Collisions With File-Scope Locks**: Before an agent or teammate edits a directory or module, claim a **File-Scope Lock** so everyone (and every connected agent) sees active ownership in real time.
- **Carry Context With Session Capsules**: At the end of a coding session, publish a **Session Capsule** summarizing files touched, decisions made, checks run, and next steps so the next teammate or agent resumes cleanly without rereading raw transcripts.
- **Review Outputs on the Workbench**: Upload builds, diffs, and assets to the Alloy **Workbench** to collect pinned line, image, or timestamp feedback and track verified **Contribution Receipts**. See [Workbench and Shared Builds](/help/alloy/workbench-and-shared-builds).
- **Coordinate in Alloy Hubs and Rooms**: Use Rooms, Threads, Anchors, and the Kanban Board (plus Amity AI when helpful) to keep tasks and decisions in one place. See [What Is Alloy?](/help/alloy/what-is-alloy).

## Getting Started

1. Draft a project at [New Project](/projects/new) with a concrete next milestone and AI & Review Rule.
2. Open roles for the disciplines you need and recruit through [Projects](/projects) and [Creators](/people).
3. Connect your coding agent through [Foundry MCP](/mcp) and start claiming File-Scope Locks and publishing Session Capsules in your project's Alloy Hub.

## Related Links

- [Foundry MCP Overview](/mcp)
- [Foundry MCP Documentation](/help/developers/mcp)
- [What Is Alloy?](/help/alloy/what-is-alloy)
- [Workbench and Shared Builds](/help/alloy/workbench-and-shared-builds)
- [How to Vet Collaborators for AI-Assisted Application Development](/help/foundry/vetting-ai-development-collaborators)
- [Organizing Remote Development Feedback and Reviews](/help/foundry/remote-development-feedback)
