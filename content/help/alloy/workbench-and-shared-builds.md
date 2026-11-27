---
title: "Workbench and Shared Builds"
description: "Share work in Alloy as Contributions, post Iterations, pin Observations to an exact spot, play web builds in the browser, ask for help and get accepted work confirmed."
keywords: [workbench, contribution, iteration, observation, feedback, review, compare, playable build, web build, spritesheet, 3d model, glb, accept iteration, project-confirmed contribution]
---

Workbench is where work gets shared and reviewed in Alloy. You share a piece of work as a Contribution, post each new version as an Iteration, and people leave Observations attached to the exact spot they're about. Each Hub's Workbench collects the Contributions from the Rooms you can read, and direct conversations have their own.

## Adding a Contribution

Choose **Add to Workbench** from a conversation's tools, from the composer's **Add Files and Tools** menu, or from a Hub's Workbench, where you first choose the Room to share it in. Then fill in:

- **Title** and **Contribution Type** (see the table below).
- **Sharing Purpose**: **Take a Look** when you're just sharing, **Help Shape This** when you want feedback, or **Ready for a Closer Look** when it's ready for review.
- The work itself: write text or code in Alloy, upload a file, or use **Choose From My Files**.
- **Context** that helps people know what to look at.

Everyone who can read the Room or conversation can see the Contribution. Ordinary message attachments stay attachments.

## Contribution Types

Every upload can be up to 10 MB.

| Type | What it accepts |
| --- | --- |
| Image or Spritesheet | PNG, JPEG, WebP or GIF. Enter columns, rows and frames per second to play a spritesheet or step through it frame by frame. |
| Writing | Text written in Alloy |
| Code | Code written in Alloy |
| Audio | MP3, WAV, OGG or M4A |
| Video | MP4 or WebM |
| 3D Model | A .glb file, or a .gltf with everything embedded |
| Playable Build | A ZIP of a web build |
| Plain Text File | UTF-8 plain text or Markdown |

3D models open in a viewer you can orbit, with a choice of animation when the model has any. The viewer can't open models that use Draco compression or KTX2 textures, or a .gltf that points to separate files; download those instead. Any Contribution can be downloaded with **Download**.

## Iterations

When the work changes, the Contribution's author chooses **Add an Iteration**, adds the new version and describes **What Changed?**. Every Iteration is kept as it was, so earlier versions stay available.

Choose **Compare** to see two Iterations together. Images can be compared **Side by Side**, as a **Wipe** or as an **Onion Skin**. Writing and code show what changed line by line, and audio has **Play Both Iterations**.

## Observations

An Observation is feedback attached to one exact Iteration. Where you place it depends on the type:

- **Images:** select a spot.
- **Writing and code:** select a line.
- **Audio and video:** play to a moment and add the Observation at that time.
- **3D models:** orbit to a view and add it from what you're looking at.
- **Playable builds:** play the build, choose **Pin an Observation**, then select the spot.

You can also leave a **General Observation** about the whole Iteration. An Observation can include a **Voice Note**, a **Screen Clip** or one image. When a new Iteration is posted, earlier Observations that still matter appear under **Still Applies From Earlier Iterations**. Adding Observations needs permission to send in that conversation.

## Playable Builds

Upload a ZIP of a web build with `index.html` at the top, or inside the ZIP's one top-level folder. If the start page is somewhere else, enter its path in **Start Page (Optional)**, such as `web/index.html`.

| Build limit | Value |
| --- | --- |
| ZIP size | 10 MB |
| Files once unzipped | 2,000 |
| Size once unzipped | 250 MB |

Encrypted files and links inside the ZIP aren't accepted. Anyone who can read the Room can choose **Play Build** to run it in the browser, and **Fullscreen** to fill the screen. Builds run on a separate, isolated site, so a build can't reach your Foundry or Alloy session. A play link lasts one hour; choose **Play Build** again for a fresh one, or download the ZIP.

## Asking for Help or a Review

Choose **Ask for Help** from the composer's **Add Files and Tools** menu. Under **What Do You Need?**, pick **Ask for Help** or **Ask for a Review**, add a title and **Give People the Context**, and choose **Post Request**. A review request needs the Contribution it's about; a help request can link one too. Requests appear on members' Dashboards under On Your Radar as Help Wanted or Review Request.

Other members choose **Offer to Help**, or **Stop Helping** to withdraw. The author can **Close Request** and **Reopen Request**. Offering to help doesn't create a project membership, a contract or a payment.

## Accepted Iterations

When a Contribution is shared in a project's conversation or in a Hub linked to a Foundry project, the project owner can accept one exact Iteration of it from a current member of the project team. The owner chooses **Accept Iteration**, reviews the **Agreed Portfolio Use** term from the accepted offer, and says whether that term allows showing the Iteration publicly. Accepting records the Iteration, the contributor, their role and their disclosed AI workflow in a receipt.

If public showing is allowed, the contributor can choose **Add to Profile** to show it on their profile, portfolio and resume as a Project-Confirmed Contribution, and **View Receipt** opens its public verification page. The owner can **Withdraw Acceptance** with a reason: the contributor is told, it stops showing on their profile, and the record is kept. If anything recorded in a receipt is changed later, the receipt shows that it no longer verifies. See [Projects and Collaboration](/help/foundry/projects-and-collaboration) and [Profiles and Proofline](/help/foundry/profiles-and-proofline).

## Files and Storage

Files you upload for Contributions, Iterations and Observations are kept in **My Files** and count toward your storage. Moving a file to the Bin doesn't remove it from chat or Workbench history, and a file still used there can't be permanently deleted. See [Memberships and Storage](/help/foundry/memberships-and-storage).
