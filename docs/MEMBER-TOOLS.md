# Member tools

Available to Free, Plus and Pro without changing existing paid boundaries:

- **Bookmarks → Opportunity Organizer:** private folders, notes and UTC follow-up dates for projects and roles. Existing project bookmarks appear here. Recruitment status is read from canonical records and cannot be edited as a personal note. Organize actions also appear on project/role detail and opportunity comparison screens.
- **Workspace Home:** due follow-ups and Import Existing Project. Alloy Home links to the Foundry organizer without widening Free Alloy access.
- **Public profiles and recruiting pages:** eligible sample count, rolling measurement dates, response rate and typical first-response time, or honest insufficient/unavailable-history states.
- **Start a Project → Import Existing Project:** repository URL or pasted Markdown, cleaned preview, editable project name, then an ordinary private editable draft. Existing publication requirements still apply. Repository files remain links, not copied uploads.
- **Profile → Convert Profile to Resume:** builds a structured resume (PDF and editable DOCX) from the owner's own profile records, with a preview and per-section selection. See the resume module for current behavior.
- **Manage Project → Recruitment → Live Recruitment Card:** copy README Markdown or website HTML containing a linked, current public SVG. External image proxies can delay refreshes; unavailable/private recruitment shows a generic image.

Resume code lives in `src/member-tools/resume/`: `model.ts` (pure profile + choices to resume document), `pdf.ts` (pdf-lib layout with keep-together pagination, so headings and entry titles are not stranded at a page bottom and no blank pages are produced), `docx.ts` and `zip.ts` (minimal stored OOXML package using Word's built-in Title, Heading 1, Heading 2 and List Bullet styles), `ResumePreview.tsx`, and `download.ts`. The download module and bundled font subsets load only when downloading. The click handler uses Vite's lazy glob import so the browser build owns pdf-lib and the `?url` font imports; Wrangler can render the shared profile view without bundling those browser-only dependencies. See [Vite 7 glob imports](https://v7.vite.dev/guide/features#glob-import). The PDF uses Inter regular and bold, embedding only the script subsets the resume needs, with browser system-font rendering for characters outside those subsets. Those fallback characters are drawn as images, may not be selectable, and right-to-left text is not reordered. Paper size is US Letter for Letter-using locales and A4 elsewhere. PDFs are capped at 30 pages with an explicit error. No server storage, AI, provider subscription or analytics service was added.

Backend contract, cache/data behavior and additive rollback guidance are in the Backend repository's `docs/MEMBER-TOOLS.md`. Primary PDF reference consulted: [pdf-lib document and font API](https://pdf-lib.js.org/docs/api/classes/pdfdocument#embedfont); font format support was checked against the installed fontkit README and annotation signatures against installed pdf-lib declarations.

Source/diff review only. No tests, builds, typechecks, browser checks, screenshots, QA or live deployment checks were run, per the owner's instructions. GitHub API integration, generated PDF rendering and external image-proxy refresh remain runtime verification limits.

## Overlap Bar and track records

`OverlapBar` (role and person pages) compares the viewer with the project owner or the person using only stated data: a 24-hour strip in the viewer's time zone with shared hours highlighted, whether weekly hour ranges meet, and compensation types in common (`src/domain/overlap.ts`). Missing data is named as missing, and signed-out visitors see the other side's hours with a prompt to sign in. `OwnerReliability` shows the owner's bid-decision record and update cadence; `ContributorTrackRecord` counts Project-Confirmed Contributions and completed courses from their public endpoints, on the person page and in the owner's application review.

## Scoped Trials

`RoleTrialEditor` (role editor) attaches an optional Scoped Trial to a role. `RoleTrialSummary` shows it on the public role page. `TrialPanel` on the application and invitation pages shows the trial to both parties with the next action for each: offer, accept or decline, open the trial workspace (the pair's project conversation), accept the result, send the full offer, and accept the full offer and join. Client copy is in `src/components/ScopedTrial.tsx`; the API client is `src/services/trials.ts`.

## Devlog cards and the progress badge

On the project page, the owner sees "Share Devlog Card" on each completed milestone. It composes a 1200 by 630 image with `composeShareCard` (`kind: "devlog"`: the project, the milestone, the tagline, milestone progress and open roles, with the project cover) and offers the share sheet, a download, the link, and a ready-to-post text with links that start a post on X, Bluesky, Reddit and LinkedIn; the image is attached by hand there. "Get Progress Badge" (`src/components/share-card/ProjectBadge.tsx`) shows the live badge and its Markdown and HTML embeds, or why the project cannot be shared yet.
