# Member tools

Available to Free, Plus and Pro without changing existing paid boundaries:

- **Bookmarks → Opportunity Organizer:** private folders, notes and UTC follow-up dates for projects and roles. Existing project bookmarks appear here. Recruitment status is read from canonical records and cannot be edited as a personal note. Organize actions also appear on project/role detail and opportunity comparison screens.
- **Workspace Home:** due follow-ups and Import Existing Project. Alloy Home links to the Foundry organizer without widening Free Alloy access.
- **Public profiles and recruiting pages:** eligible sample count, rolling measurement dates, response rate and typical first-response time, or honest insufficient/unavailable-history states.
- **Start a Project → Import Existing Project:** repository URL or pasted Markdown, cleaned preview, editable project name, then an ordinary private editable draft. Existing publication requirements still apply. Repository files remain links, not copied uploads.
- **Profile → Download Professional Profile:** select authorized details, experience, skills, work samples and existing references. The generated PDF retains source links and self-described/creator-check/member-reference distinctions. It includes no private recruiting notes or messages, is generated entirely in the browser, and is never uploaded. It does not unlock portfolio websites or custom domains.
- **Manage Project → Recruitment → Live Recruitment Card:** copy README Markdown or website HTML containing a linked, current public SVG. External image proxies can delay refreshes; unavailable/private recruitment shows a generic image.

The PDF module and bundled font subsets load only when downloading. The click handler uses Vite's lazy glob import so the browser build owns the PDF and `?url` font imports; Wrangler can render the shared profile view without bundling those browser-only dependencies. See [Vite 7 glob imports](https://v7.vite.dev/guide/features#glob-import). It uses the existing Inter fonts, with browser system-font glyph rendering for characters outside those subsets. Text in those fallback glyphs is rendered as images and may not be selectable. Exports support up to 80,000 selected text characters and 60 pages, with an explicit error beyond those bounds. References use the existing authorized paginated reader, capped at 300 for one export. No server storage, AI, provider subscription or analytics service was added.

Backend contract, cache/data behavior and additive rollback guidance are in the Backend repository's `docs/MEMBER-TOOLS.md`. Primary PDF reference consulted: [pdf-lib document and font API](https://pdf-lib.js.org/docs/api/classes/pdfdocument#embedfont); font format support was checked against the installed fontkit README and annotation signatures against installed pdf-lib declarations.

Source/diff review only. No tests, builds, typechecks, browser checks, screenshots, QA or live deployment checks were run, per the owner's instructions. GitHub API integration, generated PDF rendering and external image-proxy refresh remain runtime verification limits.
