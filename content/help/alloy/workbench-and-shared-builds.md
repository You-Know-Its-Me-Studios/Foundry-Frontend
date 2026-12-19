---
title: "Workbench and Shared Builds"
description: "Share work in Alloy as Contributions, post Iterations, pin Observations to an exact spot, play and promote web builds to Glint Studio, and confirm accepted work with Contribution Receipts."
keywords: [workbench, contribution, iteration, observation, feedback, review, compare, playable build, web build, spritesheet, 3d model, glb, accept iteration, contribution receipt, promote to glint, project-confirmed contribution]
---

Workbench is where you share and review work in Alloy. You share a piece of work as a Contribution, post each new version as an Iteration, and teammates leave Observations attached to the exact spot they are about. Each Hub's Workbench collects the Contributions from the Rooms you can read, and direct conversations have their own.

## Adding a Contribution

Choose **Add to Workbench** from a conversation's tools, from the composer's **Add Files and Tools** menu, or from a Hub's Workbench, where you first choose the Room to share it in. Then fill in:

- **Title** and **Contribution Type** (see the table below).
- **Sharing Purpose**: **Take a Look**, **Feedback Wanted**, or **Ready for Review**, depending on what you want from people.
- **Content**: write text or code in Alloy, upload a file, or pick one with **Choose From My Files**.
- **Context** (optional), to tell people what to look at.

Everyone who can read the Room or conversation can see the Contribution. Regular chat attachments are not added to the Workbench.

## Contribution Types

Every Workbench upload can be up to 10 MB.

| Type | What It Accepts |
| --- | --- |
| Image or Spritesheet | PNG, JPEG, WebP, or GIF. Enter columns, rows, and frames per second to play a spritesheet or step through it frame by frame. |
| Writing | Text written in Alloy |
| Code | Code written in Alloy |
| Audio | MP3, WAV, OGG, or M4A |
| Video | MP4 or WebM |
| 3D Model | A `.glb` file, or a `.gltf` with everything embedded |
| Playable Build | A ZIP of a web build |
| Plain Text File | UTF-8 plain text or Markdown |

3D models open in a viewer you can orbit, with a choice of animation when the model has any. The viewer cannot open models that use Draco compression or KTX2 textures, or a `.gltf` that points to separate files; download those instead. You can download any Contribution.

## Iterations

To post an update, the Contribution's author chooses **Add an Iteration**, uploads the new version, and fills in **What Changed?**. Earlier Iterations are preserved.

Choose **Compare** to see two Iterations together. Images can be compared **Side by Side**, as a **Wipe**, or as an **Onion Skin**. Writing and code show what changed line by line, and audio has **Play Both Iterations**.

## Observations

An Observation is feedback attached to one exact Iteration. Where you place it depends on the type:

- **Images:** select a spot.
- **Writing and code:** select a line.
- **Audio and video:** play to a moment and add the Observation at that time.
- **3D models:** orbit to a view and add it from what you are looking at.
- **Playable builds:** play the build, choose **Pin an Observation**, then select the spot.

You can also leave a **General Observation** about the whole Iteration. An Observation can include a **Voice Note**, a **Screen Clip**, or one image. When a new Iteration is posted, earlier Observations that still matter appear under **Still Applies From Earlier Iterations**. Adding Observations requires permission to send in that conversation.

## Playable Builds

Upload a ZIP of a web build with `index.html` at the top, or inside the ZIP's one top-level folder. If the start page is somewhere else, enter its path in **Start Page (Optional)**, such as `web/index.html`.

| Build Limit | Value |
| --- | --- |
| ZIP size | 10 MB |
| Files once unzipped | 2,000 |
| Size once unzipped | 250 MB |

Encrypted files and symlinks inside the ZIP are not accepted. Anyone who can read the Room can run the build in the browser with **Play Build** (with a fullscreen option). Builds run on a separate, isolated site with no access to your Foundry or Alloy session. Play links expire after one hour; choose **Play Build** again for a new one, or download the ZIP.

### Promote to Glint Studio

When a playable build ZIP on the Workbench is ready for broader playtesting or release, choose **Promote to Glint Studio** directly from the build player. You can create a new Glint Studio draft from that verified ZIP or push it as an updated build for an existing Glint game you manage.

Workbench playable builds are capped at 10 MB for fast team review, while Glint Studio supports builds up to 500 MB. Once your game outgrows 10 MB, upload directly in [Glint Studio](/glint/studio) or with the CLI; see [Upload a Build](/help/glint/upload-a-build).

## Asking for Help or a Review

Choose **Ask for Help** from the composer's **Add Files and Tools** menu. Under **What Do You Need?**, pick **Ask for Help** or **Ask for a Review**, add a title and **Give People the Context**, and choose **Post Request**. A review request needs the Contribution it is about; a help request can link one too. Requests appear on members' Dashboards under On Your Radar as Help Wanted or Review Request.

Other members choose **Offer to Help**, or **Stop Helping** to withdraw. The author can **Close Request** and **Reopen Request**. Offering to help does not create a project membership, a contract, or a payment.

## Accepted Iterations

When a Contribution is shared in a project's conversation or in a Hub linked to a Foundry project, the project owner can accept one exact Iteration of it from a current member of the project team. Project owners cannot accept their own Contributions.

The owner chooses **Accept Iteration**, reviews the **Agreed Portfolio Use** term from the accepted offer, and indicates whether that term allows showing the Iteration publicly. Accepting creates a **Contribution Receipt** recording the exact Iteration, the contributor, their role, and their disclosed AI workflow.

If public display is allowed, the contributor can choose **Add to Profile** to list it on their profile, portfolio, and resume as a Project-Confirmed Contribution, and **View Receipt** opens the Contribution Receipt's public verification page. The owner can **Withdraw Acceptance** with a reason; the contributor is notified, the item is removed from their profile, and the record stays logged. If anything in a Contribution Receipt changes later, verification fails. See [Projects and Collaboration](/help/foundry/projects-and-collaboration) and [Profiles and Proofline](/help/foundry/profiles-and-proofline).

## Client Review Portals

On **Alloy Suite** and **Foundry Complete**, project owners can surface selected Workbench Contributions and Iterations inside a read-only **Client Review Portal** so external clients can review deliverables without entering Hub Rooms or direct messages. See [Studio and Workspace Tools](/help/foundry/studio-and-workspace-tools).

## Files and Storage

Files you upload for Contributions, Iterations, and Observations are kept in **My Files** and count toward your storage. Moving a file to the Bin does not remove it from chat or Workbench history, and a file still used there cannot be permanently deleted. See [Memberships and Storage](/help/foundry/memberships-and-storage).
