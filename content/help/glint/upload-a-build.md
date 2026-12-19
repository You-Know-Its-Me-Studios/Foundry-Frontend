---
title: "Upload a Build"
description: "Package your game as a ZIP within Glint's size limits, upload from Glint Studio, the CLI, or Alloy Workbench, roll back releases, and understand Package X-Ray and Loads Fast."
keywords: [zip, build, upload, index.html, file size, budget, limits, brotli, compression, loads fast, performance score, package x-ray, demo build, rollback, promote to glint]
---

A build is a single ZIP containing your playable game that Glint serves directly to players' browsers.

## Package Your Build

Put `index.html` at the top level of the ZIP, not inside a folder. A `glint.json` manifest is optional and goes next to it. See [Manifest](/help/developers/glint-sdk-manifest).

```text
my-game.zip
  index.html
  glint.json
  game.js
  assets/
    sprites.png
    music.ogg
```

- Bundle every script, font, and asset in the ZIP, and use relative paths. Games run sandboxed and cannot load files from other sites. See [Platform Rules](/help/developers/glint-sdk-platform-rules).
- Use standard ZIP compression, with no password and no symlinks.
- Every file needs an extension Glint supports, and no two names can differ only in capital letters.
- Files such as `__MACOSX`, `.DS_Store`, and `Thumbs.db` are ignored.

Check a build before uploading with the SDK's validator. See [CLI](/help/developers/glint-sdk-cli).

## Size and File Budgets

Glint Studio lists the 500 MB and 10,000-file limits and the 2 MB Loads Fast budget under the upload button, and the SDK's validator checks every budget below. The startup download is the validator's estimate of what a player downloads, compressed, before the game starts. Glint Studio's upload check itself stops only at the hard limits in the last row.

| Budget | Limit | Checked By |
| --- | --- | --- |
| Startup download, Loads Fast | 2 MB or less | SDK validator |
| Startup download, recommended | 1.6 MB or less (warning above) | SDK validator |
| Startup download, maximum | 30 MB | SDK validator |
| Any single file | 30 MB | SDK validator |
| Whole build, compressed | 500 MB | SDK validator |
| Number of files | 10,000 | SDK validator |
| Hard upload limits | 500 MB ZIP, 500 MB unzipped, 10,000 files | Glint Studio |

Your build also counts toward your Foundry storage. See [Memberships and Storage](/help/foundry/memberships-and-storage).

## Export Uncompressed

Export from your engine without its own Brotli or gzip compression so Glint can compress eligible assets for you. If you upload Unity's `.br` or `.gz` files, Glint keeps them as they are and serves them with their encoding. Engine-specific steps are in [Godot](/help/developers/glint-sdk-godot), [Unity](/help/developers/glint-sdk-unity), and [Web Engines](/help/developers/glint-sdk-web-engines).

## Upload From the CLI, Glint Studio, or Alloy Workbench

You can upload from your terminal with `@foundry-ykims/foundry`, directly in Glint Studio, or by promoting a tested build from Alloy Workbench:

- **From the CLI:** Set `FOUNDRY_API_TOKEN` using a personal token with `marketplace:write` access from [AI Agents settings](/workspace/agents), then run `npx @foundry-ykims/foundry glint publish <dir-or-zip> --interactive` (for a new or existing game with cover art and metadata) or `npx @foundry-ykims/foundry glint upload <dir-or-zip> --game <id-or-slug>` (for a build update). For interactive guided setup, run `npx @foundry-ykims/foundry`. Always verify you are on the latest release (`npm view @foundry-ykims/foundry version`).
- **In Glint Studio:**
  1. Open [Glint Studio](/glint/studio), find your game in **Releases**, and choose **Open**.
  2. Open the **Build & Playtest** tab and find the **Build & X-Ray** section. Choose **Upload build**, or **Replace build** if one is live.
  3. If the game is rated and already has a live build, first answer "Did the content change in a way that affects the rating?" See [New Builds and the Rating](/help/glint/ratings-and-publishing#new-builds-and-the-rating).
  4. Optionally, describe the update under **What's new in this build**. It shows on your game's page and in the update notice buyers receive.
  5. Select your ZIP file (choose **Cancel upload** to stop it early).
  6. Wait for inspection and automatic compression to finish. If progress stalls for more than 3 minutes, choose **Retry inspection**.
  7. When the build passes, it goes live and replaces the old one.
- **Promote from Alloy Workbench:** If you already tested a playable web build on an Alloy Workbench, choose **Promote to Glint Studio** in the Workbench build player to create a new Glint Studio draft or update an existing game directly from that ZIP. Workbench builds are capped at 10 MB; for larger production builds up to 500 MB, upload in Glint Studio or from the CLI. See [Workbench and Shared Builds](/help/alloy/workbench-and-shared-builds).

### Rollback to a Previous Build

The current live build keeps playing until the new upload passes inspection. When a new build goes live, Glint keeps the previous live build available through a 48-hour drain window so active sessions finish cleanly, and gives you a **1-click Rollback to previous build** button inside **Build & Playtest** in Glint Studio. Because Glint retains only one previous rollback slot, keep local archives of older builds you may want to revisit later. Players who bought a published game receive a notification when you replace its build.

Paid games also have an optional **Demo build** section inside **Build & Playtest** that works the same way. Players get 15 minutes of the demo.

## Inspection and Package X-Ray

Every upload goes through static file inspection, which reads files without running them. It produces a Package X-Ray with file counts, readable source, suspected obfuscation, and external URLs referenced in the code. For Glint builds, standard minified production JS bundles (Vite, Rollup, esbuild, Three.js, Unity, Godot, `glint.js`) are expected and not flagged as obfuscation, and URLs inside source code comments or Foundry's `$schema` URLs are ignored. Open **Package X-Ray** under the build in **Build & Playtest** to inspect it. Players see a summary on the game's page. A build goes live only when X-Ray can read every file. See [Package X-Ray](/help/foundry/package-xray).

## Automatic Brotli Repackaging

After inspection, Glint automatically compresses eligible text, code, and binary assets once for uploads up to 128 MB so players download smaller payloads:

- HTML pages, including `index.html`, stay uncompressed so Glint can inject its bridge script.
- Already-compressed media (raster images other than SVG, audio, video, WOFF fonts, and pre-compressed Unity `.br` or `.gz` files) are kept as uploaded.
- When assets are compressed, the repackaged build replaces your upload and Glint Studio shows the savings summary. Uploads over 128 MB, or builds that do not need repackaging, go live as uploaded.

## Loads Fast and the Performance Score

Both the CLI validator and Glint measure **Loads Fast** and **Performance Score** from your build's initial boot payload (entry `index.html`, `.wasm`/`.pck`/`.unityweb`, and top-level or depth-2 `.js`/`.mjs`/`.css`/`.json`/`.data` bundles; lazy-loaded 3D `.glb` models, audio, and textures in subfolders do not count against initial boot).

On Glint, the **Loads Fast** badge goes to a build whose initial boot payload is 2 MB or less compressed, with no `.wav` or `.bmp` files over 256 KB.

Each live build gets a score out of 100:

| What Lowers the Score | Points Off |
| --- | --- |
| Initial boot payload over 1.6 MB | 15 |
| Initial boot payload over 30 MB | 25 (instead of 15) |
| More than 500 files | 5 |
| Each `.wav` or `.bmp` file over 256 KB | 5, up to 20 |

## When an Upload Doesn't Pass

The upload shows **Didn't pass** with an error prefix and reason. Fix the build and upload it again.

| Message | What to Do |
| --- | --- |
| `[GLINT-ZIP-ENTRY] Put index.html at the top of the ZIP, not inside a folder.` | Zip the folder's contents directly, not the parent folder itself. |
| `[GLINT-XRAY-POLICY] Game builds cannot include (file name): its file type is not supported.` | Remove the file or convert it to a supported asset format. |
| `[GLINT-XRAY-POLICY] Game builds cannot include files without an extension (file name).` | Rename the file with a supported extension or remove it. |
| `[GLINT-ZIP-LIMIT] A game build can be up to 500 MB.` or `[GLINT-ZIP-LIMIT] A game build can hold up to 10,000 files and 500 MB once unzipped.` | Reduce total file count or asset size within the 500 MB and 10,000-file limits. |
| `[GLINT-ZIP-ENTRY] Zip the build with standard store or deflate compression.` | Re-zip the files using your OS's built-in ZIP tool or standard deflate settings. |
| `[GLINT-XRAY-POLICY] Game builds cannot contain encrypted files or symlinks.` | Remove ZIP passwords and replace symbolic links with real files. |
| `[GLINT-ZIP-ENTRY] Each file in the ZIP needs a unique name regardless of uppercase or lowercase letters.` | Rename colliding files such as `Logo.png` and `logo.png`. |
| `[GLINT-ZIP-ENTRY] This ZIP could not be read.` | Re-zip the build cleanly with standard deflate compression and upload again. |
| `glint.json is invalid` | Fix the manifest field named in the error message. |
| `Package X-Ray couldn't read every file in this build.` | Choose **Retry inspection**. |
