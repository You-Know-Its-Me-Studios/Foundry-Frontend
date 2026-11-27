---
title: "Upload a Build"
description: "Package your game as a ZIP, stay within Foundry Play's size and file budgets, upload it in Play Studio, read its Package X-Ray, and see what automatic Brotli repackaging and the Loads Fast badge do."
keywords: [zip, build, upload, index.html, file size, budget, limits, brotli, compression, loads fast, performance score, package x-ray, demo build, inspection]
---

A build is the playable version of your game: one ZIP that Play serves straight to players' browsers. This article covers packaging it, the size budgets, and what happens after you upload it in Play Studio.

## Package Your Build

Put `index.html` at the top level of the ZIP, not inside a folder. A foundry-play.json manifest is optional and goes next to it. See [Manifest](/help/developers/play-sdk-manifest).

```text
my-game.zip
  index.html
  foundry-play.json
  game.js
  assets/
    sprites.png
    music.ogg
```

- Bundle every script, font and asset in the ZIP, and use relative paths. Games run sandboxed and can't load files from other sites. See [Platform Rules](/help/developers/play-sdk-platform-rules).
- Use standard ZIP compression, with no password and no links.
- Every file needs an extension Play supports, and no two names can differ only in capital letters.
- Files such as `__MACOSX`, `.DS_Store` and `Thumbs.db` are ignored.

Check a build before uploading with the SDK's validator. See [CLI](/help/developers/play-sdk-cli).

## Size and File Budgets

Play Studio lists the 250 MB and 1,500-file budgets under the upload button, and the SDK's validator checks every budget below. The startup download is the validator's estimate of what a player downloads, compressed, before the game starts. Play Studio's upload check itself stops only at the hard limits in the last row.

| Budget | Limit | Checked by |
| --- | --- | --- |
| Startup download, Loads Fast | 5 MB or less | SDK validator |
| Startup download, recommended | 15 MB or less (warning above) | SDK validator |
| Startup download, maximum | 30 MB | SDK validator |
| Any single file | 30 MB | SDK validator |
| Whole build, compressed | 250 MB | SDK validator |
| Number of files | 1,500 | SDK validator |
| Hard upload limits | 500 MB ZIP, 500 MB unzipped, 10,000 files | Play Studio |

Your build also counts toward your Foundry storage. See [Memberships and Storage](/help/foundry/memberships-and-storage).

## Export Uncompressed

Export from your engine without its own Brotli or gzip compression. Play then compresses the files for you. If you do upload Unity's `.br` or `.gz` files, Play keeps them as they are and serves them with their encoding. Engine-specific steps are in [Godot](/help/developers/play-sdk-godot), [Unity](/help/developers/play-sdk-unity) and [Web Engines](/help/developers/play-sdk-web-engines).

## Upload in Play Studio

1. Open the game in Play Studio. In **Build**, choose **Upload build**, or **Replace build** if one is live.
2. If the game is rated and already has a live build, first answer "Did the content change in a way that affects the rating?" See [New Builds and the Rating](/help/play/ratings-and-publishing#new-builds-and-the-rating).
3. Pick the ZIP. **Cancel upload** stops it while it uploads.
4. Play Studio says "Uploaded. Inspection and Package X-Ray are running." The upload shows **Checking…** and the page updates by itself.
5. When the build passes, it goes live and the build it replaced is deleted.

The current build keeps playing until the new one passes. A game has one build, with no version history, so keep your own copies. Players who bought a published game get a notification when you replace its build.

Paid games also have an optional **Demo** section that works the same way. Players get 15 minutes of the demo.

## Inspection and Package X-Ray

Every upload passes Foundry's file inspection, which reads the files without running anything, and gets a Package X-Ray: file counts, readable source, whether obfuscated code was found, and the outside addresses the code names. Open **Package X-Ray** under the build to see it. Players see a summary on the game's page. A build goes live only when X-Ray could read every file. See [Package X-Ray](/help/foundry/package-xray).

## Automatic Brotli Repackaging

After inspection, Play repackages the build once:

- Code, text, data, WebAssembly, 3D model and TTF or OTF font files are compressed with Brotli at quality 11. Binary files over 4 MB use quality 6, so large files don't hold up the upload.
- A compressed copy is kept only when it's at least 5% smaller. Files under 1 KB are left alone.
- HTML pages, including `index.html`, stay as they are so Play can add its small bridge script.
- Images other than SVG, audio, video, WOFF fonts and existing `.br` or `.gz` files are stored as uploaded.

When any files are compressed, the repackaged build replaces your upload, and Play Studio shows the count and savings, such as "Brotli-11: 42 files (3.1 MB saved)." Uploads over 128 MB aren't repackaged, and a build that can't be repackaged goes live as uploaded.

## Loads Fast and the Performance Score

The validator's Loads Fast check uses its startup estimate. On Play, the **Loads Fast** badge on the game's page goes to a build that is 5 MB or smaller before and after repackaging, has 250 files or fewer, and has no WAV files or PNG images over 1 MB.

Each live build also gets a score out of 100:

| What lowers the score | Points off |
| --- | --- |
| ZIP over 5 MB | 15 |
| ZIP over 15 MB | 20 more |
| ZIP over 30 MB | 25 more |
| More than 250 files | 10 |
| More than 1,500 files | 15 more |
| Each WAV file or PNG over 1 MB | 5, up to 20 |

## When an Upload Doesn't Pass

The upload shows **Didn't pass** with the reason. Fix the build and upload it again.

| Message | What to do |
| --- | --- |
| Put index.html at the top of the ZIP, not inside a folder. | Zip the folder's contents, not the folder. |
| Game builds cannot include (file name): its file type is not supported. | Remove it or convert it to a supported type. |
| Game builds cannot include files without an extension (file name). | Rename or remove the file. |
| A game build can hold up to 10,000 files and 500 MB once unzipped. | Make the build smaller. |
| Zip the build with standard compression. | Zip it again with a standard ZIP tool. |
| Game builds cannot contain encrypted files or links. | Remove the password, and replace links with real files. |
| Each file in the ZIP needs its own name, whatever its capital letters. | Rename files such as Logo.png and logo.png. |
| foundry-play.json is invalid | Fix the manifest field the message names. |
| Package X-Ray couldn't read every file in this build. | Choose **Retry inspection**. |
| This ZIP could not be read. | Zip the build again and upload it. |
