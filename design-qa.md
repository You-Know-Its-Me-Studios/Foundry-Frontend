# Foundry and Alloy design verification

Date: 2026-10-28. Scope: the local horizontal Foundry redesign and combined Alloy layout. These corrections are not deployed. Earlier production receipts remain in the release documentation; Git retains superseded design guidance.

## Reference mapping

- Foundry: supplied concept 5 (`codex-clipboard-KPLw6Z.png`) for the horizontal header, equal editorial split, serif introduction, palette and spacing. Concept 2 (`codex-clipboard-sfmTi8.png`) supplies only the compact project spotlight treatment.
- Alloy: supplied shared-work concept (`codex-clipboard-CSmhz2.png`) for graphite surfaces, restrained yellow, artifact canvas and adjacent discussion; community concept (`codex-clipboard-qpuq7a.png`) for persistent community/room navigation and community identity. The current combination has one sidebar and no bottom dock or separate icon rail.
- Concept stories, projects and people were not imported. Existing supplied Foundry marks were recolored with alpha/geometry preserved; no replacement artwork was generated.

## Rendered checks

| Surface | Actual evidence and outcome |
| --- | --- |
| Foundry homepage | Inspected 1672px reference-matched, 1920px, 1440px, 820px and 390px captures. Horizontal navigation, split composition, gold/neutral surfaces, serif hierarchy, aligned editorial content and responsive stacking match the approved direction. Current public projects are empty; a separately labeled browser fixture exercised the spotlight, missing cover and long titles. |
| Foundry shared interface | Inspected signed-in/out header, account and Workspace navigation, project creation fields, profile, pricing and billing surfaces. Navigation/search links were exercised; no financial mutation or provider transaction was made. Shared field-to-action gaps and semantic error/success treatments remain. |
| Alloy populated work | Real isolated community, artwork, messages, uploaded raster artifact, related writing, version-specific point feedback, and room permissions. Reviewed 1488px/1920px desktop, 820px tablet and 390px mobile. Ordinary conversation occupies the content area; a selected artifact opens the contextual conversation column. |
| Alloy setup and settings | Community creation and new conversation run inside the page. Settings persist through reload. Graphite and light opened dropdowns inherit Alloy's theme. Foundry tokens remain unchanged by Alloy choices, and injected Foundry theme changes do not change Alloy. |
| Focus and navigation | Pointer entry has one restrained search boundary; keyboard focus outlines the composite field instead of its inner input. Separate submit buttons retain focus. Dropdown arrows, Escape and selection, mobile navigation Escape/focus, browser Back with drafts, and new-tab conversation entry were exercised. |
| Failure and authorization | Empty, retry and permission-revoked states captured. Removing room access clears the other member's work, history and composer; direct API access is denied. Late task responses cannot reopen a prior page or clear a later task. |

The review corrected excess page height below community headers, an oversized community banner, inherited autofocus outlines, a corrupt metadata separator, and displaced full-page screenshot captures caused by retained scroll position. The final worktable sizing review is recorded with the refreshed captures.

## Screenshots and reports

- [Foundry desktop](artifacts/redesign/foundry-home-empty-public-news-1672.png), [Foundry mobile](artifacts/redesign/foundry-home-empty-public-news-390.png).
- [Shared work desktop](artifacts/alloy-layout/image-worktable-1488-viewport.png), [shared work mobile](artifacts/alloy-layout/image-worktable-mobile-390.png), [ordinary chat](artifacts/alloy-layout/ordinary-chat-1488-viewport.png).
- [Community setup](artifacts/alloy-layout/community-setup-1488.png), [settings](artifacts/alloy-layout/settings-graphite-1488.png), [light dropdown](artifacts/alloy-layout/dropdown-light-1488-viewport.png).
- [Pointer search](artifacts/alloy-layout/search-pointer-1488-viewport.png), [keyboard search](artifacts/alloy-layout/search-keyboard-1488-viewport.png), [mobile navigation](artifacts/alloy-layout/navigation-mobile-390-viewport.png).
- Foundry reports: `artifacts/redesign/foundry-browser-report.json`, `foundry-public-browser-report.json`. Alloy run: `artifacts/alloy-layout-results/.last-run.json`. Artifacts are local and ignored by Git.

## Verification boundaries

The real Alloy browser suite uses an ephemeral Mongo replica set, test accounts, captured mail and memory-only uploaded files. It does not touch customer data or financial services. The separate four-test browser contract suite uses intercepted API fixtures and is not persistence/provider evidence.

Chrome viewport coverage does not prove Safari/Firefox, physical mobile keyboard or native browser zoom behavior. The 744px/DPR2 check is a layout equivalent of 200% zoom. Browser-notification delivery outside an open permitted browser remains unverified. Native voice/video/screensharing and advanced scanned document/build/3D ingestion remain the owner's accepted deferrals; no mock Join controls or device selectors imply otherwise.

Technical checks and independent authorization review supplement the rendered inspection. They are not a claim of the owner's visual approval.

Final worktable capture shows the whole image and its metadata beside the conversation at the reference viewport. A browser check compared the real stored annotation anchor with the rendered pin at 100%, 125% and 100% zoom; it remained aligned and the whole image fitted at 100%. The shared upload button now uses Alloy's actual surface and text colors, with a real loaded preview and a 390px capture. Evidence: `artifacts/alloy-layout/controls-final.json`.

Technical result: 301 frontend unit tests, 16 Worker checks, 39 focused backend tests, both builds/typechecks, four intercepted browser contract tests and two real isolated browser tests passed. Vite retains its existing main-bundle size advisory. No live financial transaction or configuration change occurred.

Final result: passed for the local implemented layout and interaction scope. The explicit capability and device-testing limitations above remain.
