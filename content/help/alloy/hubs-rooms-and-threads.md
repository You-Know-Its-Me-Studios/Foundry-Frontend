---
title: "Hubs, Rooms and Threads"
description: "Create or join a Hub, choose who can join and find it, talk in Rooms and Threads, anchor what matters, and catch up with the Briefing and Kanban Board."
keywords: [hub, hubs, rooms, threads, anchors, briefing, kanban board, team, community, study group, invitation, roles, permissions, explore hubs, github]
---

A Hub is a shared place in Alloy for a team, a community or a study group. Each Hub has Rooms for conversation, a Workbench for shared work, a Kanban Board for tasks and a Briefing that sums up what's happening. Creating and joining Hubs is part of full Alloy access (see [What Alloy Is](/help/alloy/what-is-alloy#who-can-use-what)).

## Hub Types

Every Hub has a type and a purpose. The purpose describes how you plan to use the Hub; it doesn't change any permissions.

| Type | Shown in Alloy as | Purposes | Starter Rooms |
| --- | --- | --- | --- |
| Team | Project Hub | Ongoing work across multiple projects, one initiative, or a temporary team for an event or challenge | open-floor, worktable, review-room, decisions-and-direction |
| Community | Community Hub | Discussion, showcasing work and feedback, product support, or organized events | welcome-mat, open-floor, show-and-tell, help |
| Study group | Study Group Hub | Learning a subject, following a course, or practicing a skill together | open-floor, study-room, resources, questions-and-answers |

## Creating a Hub

Open **Hubs**, then **Create a Hub**. Choose the Hub type, then give it a name and purpose, answer **How Can People Join?** and **Where Can People Find This Hub?**, and choose **Create Hub**. You become the Hub's owner and its starter Rooms are created for you. You can add Rooms and members afterwards.

### Joining and Visibility

- **Invite Only**: people join through an invitation.
- **Request to Join**: people ask, and someone who manages members approves or declines.
- **Open Joining**: anyone signed in can join without approval. Teams can't use it.

Separately, a Hub is **Listed**, so it appears in Explore Hubs and Hub search, or **Unlisted**, so people reach it only through a direct link or invitation. Invite-only Hubs are always unlisted. Someone who isn't a member and opens a Hub's link sees only its name, description, type, purpose, joining and visibility settings and artwork.

## Finding, Joining and Leaving

**Explore Hubs** lists listed Hubs, with search and filters for Hub type and joining option. Choose **Join Hub** for an open Hub or **Request to Join** for one that approves members. For an invite-only Hub, open the invitation link you were sent.

To leave, use **More Hub Actions** on the Hub's Briefing. The owner has to transfer ownership before leaving.

## Rooms

Rooms are a Hub's conversations. Open one from **Rooms** in the Hub's sidebar. In a Room you can:

- Send messages, mention someone with `@` and their handle, react with an emoji, and **Reply** to a specific message.
- Attach up to 10 files per message (images, plain text or Markdown, up to 10 MB each), pick a file from **My Files**, or use **Record Voice Note** or **Record Screen Clip** where your browser supports it.
- Edit or delete your own messages. A deleted message shows as "Message removed".
- Use commands: `/search` to search the Room, `/mute` and `/unmute`, and `/amity` where Amity AI is turned on.

People who can manage Rooms create them from **Manage Rooms** and set each Room's **Read Access** and **Send Access** to the Hub default or to selected roles. A role can also be denied a Room entirely. If you can read a Room but not send, its composer tells you.

## Threads

Choose **Thread** on a message to start a side conversation about it. Replies stay together in the thread instead of filling the main timeline, which keeps long discussions easy to follow.

## Anchors

Anchors keep important messages and work easy to find. Choose **Anchor Message** on a message, or use its **More** menu to anchor it as a Decision, a Reference or a Handoff. Workbench contributions can be anchored the same way. **Anchors** in the Room's tools lists them all. **Unanchor Message** removes the anchor, not the message. In Rooms, anchoring needs the Moderate Messages permission.

## Briefing

A Hub opens on its **Briefing**, a summary of the Rooms you can read: **Catch Up** (updates since your last visit), **Active Discussions**, **Problems and Blockers**, **Current Work** and **Decisions**. It's built from what people mark, not from guesses. In a message's **More** menu, choose **Mark as Action Item** or **Mark as Blocker**, then **Take Ownership** or **Resolve Work** as it moves along. Open and blocked Kanban cards appear too. Opening the Briefing doesn't mark messages as read.

## Kanban Board

Each Hub's **Kanban Board** tracks tasks in columns that start as Backlog, In Progress, In Review and Done, and can be renamed. A card can hold a description, priority, assignees, a due date, labels, a checklist, comments and links to Room messages, Anchors or Workbench contributions. Each card gets a number, such as ALLOY-12.

**Kanban Board Options > Team Context Pack** builds a file of the Hub's anchored decisions, references and handoffs, open cards, accepted Iterations and Workbench feedback, limited to what you can read, ready to give a coding agent. To let an agent read it directly, see [Foundry MCP](/help/developers/mcp).

## Members, Roles and Invitations

Owners and managers open **Hub Settings**; other members see **Members & Info**. Roles can grant Read Rooms, Send Messages, Manage Rooms, Manage Members, Manage Invitations and Moderate Messages.

An invitation is a link that expires after 1 hour, 24 hours or 7 days, with a maximum number of uses and the roles new members get. Revoking it stops anyone from using it. Someone removed from a Hub needs a new invitation to return. Only the owner can transfer ownership or delete the Hub.

## Export a Hub

The Hub's owner can export the whole Hub. Open **Hub Settings**, choose **Export**, then **Start Export**. Foundry prepares it in the background and sends a notification and an email when it's ready. Then choose **Download Export**.

You can do the same from Foundry on any plan, including after a membership has ended: open [Account & Sign-In](/workspace/account), go to **Export Your Data** and find the Hub under **Hubs You Own**.

The export is a ZIP file with the Hub's details, its members and their roles, every Room with its messages and threads, the board and its tasks, decisions and pins, the Workbench with every version and annotation, and the files uploaded to the Hub. It holds the records as JSON, the original files, a copy you can read in a browser, and a manifest with a checksum for everything. Direct messages are never included, and neither are members' email addresses, invite links, deleted messages or files that didn't pass Foundry's file checks.

A finished export can be downloaded for 7 days and doesn't count toward anyone's storage. Only one export of a Hub can be in progress at a time. If the Hub gets a new owner, only the new owner can export it or download an export.

## GitHub in a Room

A Hub owner can connect a Room to a GitHub repository webhook from the Room's settings, so pushes, pull requests and releases post in the Room. Writing a card's number, such as ALLOY-12, in a branch, commit message or pull request links that event to the card. Foundry never holds a GitHub token, so it can't change the repository.
