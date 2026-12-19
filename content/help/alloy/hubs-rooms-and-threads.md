---
title: "Hubs, Rooms and Threads"
description: "Create or join a Hub, manage Rooms and Threads, anchor decisions, coordinate with File-Scope Locks and Session Capsules, and connect coding agents."
keywords: [hub, hubs, rooms, threads, anchors, briefing, kanban board, file-scope locks, session capsules, client review portals, hive context, invitation, roles, explore hubs, github]
---

A Hub is a shared workspace in Alloy for a team, a community, or a study group. Each Hub includes Rooms for conversation, a Workbench for shared work, a Kanban Board for tasks, and a Briefing that sums up what is happening. Creating and joining Hubs is included on every Foundry plan, including Free, with a verified email (see [What Alloy Is](/help/alloy/what-is-alloy#who-can-use-what)).

## Hub Types

Every Hub has a type and a purpose. The purpose describes how you plan to use the Hub; it does not change any permissions.

| Type | Shown in Alloy As | Purposes | Starter Rooms |
| --- | --- | --- | --- |
| Team | Project Hub | Ongoing work across multiple projects, one initiative, or a temporary team for an event or challenge | open-floor, worktable, review-room, decisions-and-direction |
| Community | Community Hub | Discussion, showcasing work and feedback, product support, or organized events | welcome-mat, open-floor, show-and-tell, help |
| Study group | Study Group Hub | Learning a subject, following a course, or practicing a skill together | open-floor, study-room, resources, questions-and-answers |

## Creating a Hub

Open **New Hub** ([/alloy/communities/new](/alloy/communities/new)) or choose **Create a Hub** under Hubs. Pick the Hub type, enter a name and purpose, answer **How Can People Join?** and **Where Can People Find This Hub?**, and choose **Create Hub**. You become the Hub's owner and its starter Rooms are created for you. You can add Rooms and members afterward.

### Joining and Visibility

- **Invite Only**: people join through an invitation.
- **Request to Join**: people ask, and someone who manages members approves or declines.
- **Open Joining**: anyone signed in can join without approval. Team Hubs cannot use Open Joining.

Separately, a Hub is **Listed**, so it appears in Explore Hubs and Hub search, or **Unlisted**, so people reach it only through a direct link or invitation. Invite-only Hubs are always unlisted. Someone who is not a member and opens a Hub's link sees only its name, description, type, purpose, joining and visibility settings, and artwork.

## Finding, Joining and Leaving

**Explore Hubs** ([/alloy/communities](/alloy/communities)) shows every listed Hub, with search and filters for Hub type and joining option. Choose **Join Hub** for an open Hub or **Request to Join** for one that approves members. For an invite-only Hub, open the invitation link you were sent.

To leave, use **More Hub Actions** on the Hub's Briefing. The owner must transfer ownership before leaving.

## Rooms

Rooms are a Hub's conversations. Open one from **Rooms** in the Hub. In a Room you can:

- Send messages, mention someone with `@` and their handle, react with an emoji, and **Reply** to a specific message.
- Attach up to 10 files per message (images, plain text, or Markdown, up to 10 MB each), pick a file from **My Files**, or use **Record Voice Note** or **Record Screen Clip** where your browser supports it.
- Edit or delete your own messages. A deleted message shows as "Message removed".
- Use commands: `/search` to search the Room, `/mute` and `/unmute`, and `/amity` where Amity AI is turned on.

Members with Manage Rooms permission create Rooms from **Manage Rooms** and set each Room's **Read Access** and **Send Access** to the Hub default or specific roles, or block a role entirely.

## Threads

Choose **Thread** on a message to start a side conversation about it. Thread replies stay out of the main Room timeline.

## Anchors

Anchors keep important messages and work easy to find. Choose **Anchor Message** on a message, or use its **More** menu to anchor it as a Decision, a Reference, or a Handoff. Workbench contributions can be anchored the same way. **Anchors** in the Room's tools lists them all. **Unanchor Message** removes the anchor, not the message. In Rooms, anchoring requires the Moderate Messages permission.

On any Thread, you can also use **Draft Decision Anchor** to turn the thread's outcome into a structured decision anchor, or **Extract Tasks from Thread** to convert discussion items into Kanban Backlog cards. Both tools work on their own or with **Draft with Amity AI**, and nothing is posted or created until you review and confirm it.

## Briefing

A Hub opens on its **Briefing**, a summary of the Rooms you can read: **Catch Up** (updates since your last visit), **Active Discussions**, **Problems and Blockers**, **Current Work**, and **Decisions**. Items come from marked messages and open or blocked Kanban cards. From a message's **More** menu, choose **Mark as Action Item** or **Mark as Blocker**, then update status with **Take Ownership**, **Resolve Work**, or **Reopen Work**. Opening the Briefing does not mark messages as read.

## Kanban Board

Each Hub's **Kanban Board** tracks tasks in columns that start as Backlog, In Progress, In Review, and Done, and can be renamed. A card can hold a description, priority, assignees, a due date, labels, a checklist, comments, and links to Room messages, Anchors, or Workbench contributions. Each card gets a number, such as `ALLOY-12`.

### File-Scope Locks

On any Kanban card, you can list up to 20 repo-relative file paths or glob patterns (for example, `src/combat/**` or `assets/ui/hud.json`). While that card is in **In Progress** or **In Review**, those paths are treated as active **File-Scope Locks**. If another active card locks the same or overlapping paths, Alloy shows an overlap conflict warning on the board and inside the card so teammates and coding agents avoid conflicting edits.

### Session Capsules

Team members and coding agents can post a **Session Capsule** on a Kanban card or share one into a Hub Room when wrapping up a work session. Each capsule records structured handoff fields: a summary of what changed, files touched, decisions made, verification performed, and next context. Capsules stay attached to the card and Room history so the next person or agent can resume without re-reading an entire chat log.

### Draft Coding-Agent Prompt

Open **Draft Coding-Agent Prompt** on a Kanban card to assemble a ready-to-paste brief for a coding assistant using the card's objective, checklist, linked context, and active scope. You can fill it in manually or use **Draft with Amity AI** to prefill it for review.

### Agent Context and MCP

Open the **Agent Context / MCP** dialog from the Hub header to export or connect Hub context for AI coding assistants:

- **HIVE_CONTEXT.md**: Copies or downloads a snapshot of the Hub's anchored decisions, references, handoffs, open cards, active File-Scope Locks, accepted Iterations, and Workbench feedback, limited to what you can read.
- **TASK.md**: Generates focused task briefs from your Kanban cards.
- **AI Handoff**: Gives a quick handoff flow for bringing external coding agents up to speed.

To let a coding agent read and update Hub context directly over MCP, configure your API token and client in [AI Agents settings](/workspace/agents) and see [Foundry MCP](/help/developers/mcp).

## Client Review Portals

On **Alloy Suite** and **Foundry Complete**, project owners can share a read-only **Client Review Portal** linked to their project so external clients or stakeholders can inspect milestones, Kanban progress, and selected Workbench deliverables without seeing Hub Rooms or direct messages. See [Studio and Workspace Tools](/help/foundry/studio-and-workspace-tools).

## Members, Roles and Invitations

Owners and managers open **Hub Settings**; other members see **Members & Info**. Roles can grant Read Rooms, Send Messages, Manage Rooms, Manage Members, Manage Invitations, and Moderate Messages.

An invitation is a link that expires after 1 hour, 24 hours, or 7 days, with a maximum number of uses and the roles new members get. Revoking it stops anyone from using it. Someone removed from a Hub needs a new invitation to return. Only the owner can transfer ownership or delete the Hub.

## Export a Hub

The Hub's owner can export the whole Hub. Open **Hub Settings**, choose **Export**, then **Start Export**. Foundry prepares it in the background and sends a notification and an email when it is ready. Then choose **Download Export**.

You can do the same from Foundry on any plan, including after a membership has ended: open [Settings](/workspace/settings), go to **Export Your Data**, and find the Hub under **Hubs You Own**.

The export is a ZIP file with the Hub's details, its members and their roles, every Room with its messages and threads, the board and its tasks, decisions and pins, the Workbench with every version and annotation, and the files uploaded to the Hub. It holds the records as JSON, the original files, a copy you can read in a browser, and a manifest with a checksum for everything. Direct messages are never included, and neither are members' email addresses, invite links, deleted messages, or files that did not pass Foundry's file checks.

A finished export can be downloaded for 7 days and does not count toward anyone's storage. Only one export of a Hub can be in progress at a time. If the Hub gets a new owner, only the new owner can export it or download an export.

## GitHub in a Room

A Hub owner can connect a Room to a GitHub repository webhook from the Room's settings, so pushes, pull requests, and releases post in the Room. Writing a card's number, such as `ALLOY-12`, in a branch, commit message, or pull request links that event to the card. Foundry never holds a GitHub token, so it cannot change the repository.
