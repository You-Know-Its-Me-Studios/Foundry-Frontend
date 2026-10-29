# Foundry Visual System and Editorial Layout

## Current local direction, 2026-10-28

The main Foundry site uses a horizontal header, dark-neutral surfaces and the exact gold `#E4BC62` supplied mark. The previous main-site navigation rail and its layout offsets are removed. Alloy remains a separate application with its own community/conversation sidebar, preferences and scoped theme; see [ALLOY.md](ALLOY.md). Both layout changes are implemented and browser-verified locally, **not deployed**.

The homepage has two desktop columns separated by a thin divider. The left contains the welcome, real project search, one eligible project spotlight and one Start a Project invitation. The right contains In the Loop, two Practical Learning entries and the compact homepage footer. Narrow layouts stack these areas in reading order. The former fixed 40rem blocks and empty center gutter no longer define this layout. There is no duplicate global footer on the homepage.

The spotlight uses an actual eligible project and its own existing artwork. Missing or failed artwork falls back to text without an empty image frame. A genuinely empty catalogue says that there is no project to feature; loading and request failure have separate states and retry controls. No member activity or project is invented to fill the page.

## Shared rules and retained compositions

- `styles.css` owns `--bg: #121416`, `--nav: #0C0E10`, neutral panels, readable foreground/muted text, gold actions, semantic error/warning colors, spacing and visible keyboard focus. Source Serif 4 headings and Inter controls/body text remain self-hosted. The obsolete `--orange` alias is removed.
- `shell.css` owns the horizontal header, responsive navigation, account controls and contextual Workspace menu. Account settings retain their real routes and tabs. Sticky application, editor and purchase panels account for the header height.
- `home.css` and `news.css` own the homepage and news composition. `collections.css` retains actual work galleries, chronological activity and session/event layouts. Shared style coverage is recorded in [PRODUCT-STATUS.md](PRODUCT-STATUS.md).
- The logo is the supplied source mark, deterministically recolored rather than redrawn. The source SVG geometry, bitmap alpha and ICO frames are preserved; the served WebP is a lossless copy of the supplied 128px mark. [ASSETS.md](../ASSETS.md) records provenance and verification.
- The six older references under `references/redesign/` remain design history, not production content. Cinematic project/game media, portfolio galleries, chronological activity and session noticeboards continue to use real records. The spatial relationship map remains a separate unimplemented product exploration.

## Data and interaction boundaries

Project selection retains public, published, non-hidden recruitment/open-interest eligibility and blocked/self exclusions. Search uses `/projects?search=`. Learning uses `scope: "directory", placement: "home"` and the existing publication/audience rules. News retains the permission-filtered headline, publisher, date, excerpt, image credit and license. Missing permission or imagery produces a text-only story, never substituted artwork; see [NEWS.md](NEWS.md).

Identity, electronic agreements, authorization, payments, pricing, commissions, storefront ownership/staff and purchase/download entitlements are unchanged by the Foundry visual changes. No production sample activity, financial transaction, signature or identity submission was used to validate the layouts.

## Local verification

`artifacts/redesign/foundry-browser-report.json` records public homepage/news and navigation checks at 390, 820, 1440, 1672 and 1920px; mobile navigation focus/Escape return; secure new-tab Alloy entry; encoded project search; and read-only views of pricing, billing, Workspace, profile and project forms using an isolated signed-in test account. Its error and overflow arrays are empty. The report records two blocked POST requests to the resource search endpoint; it is not proof of a fully unrestricted production journey.

`artifacts/redesign/foundry-public-browser-report.json` records the actual empty catalogue, Learning response and genuine public news snapshot, plus a clearly labeled browser-only populated spotlight using existing local artwork. It checks missing artwork, long and unbroken titles, and visible project-service failure with successful retry. Its error and overflow arrays are empty. Fixture content was not saved to production.

The reports list their screenshots under `artifacts/redesign/`. Alloy's separate populated chat/worktable, settings, menus, search, setup and responsive captures are under `artifacts/alloy-layout/`; `artifacts/alloy-layout-results/.last-run.json` records the passing local browser run. These checks support the tested states and viewports, not universal browser/device coverage or owner appearance approval. No deployment of this redesign is claimed.

Earlier release evidence remains in `artifacts/redesign-release.json`, `artifacts/homepage-refinement-release.json` and `artifacts/startup-recovery-release.json`. Those receipts describe the prior deployed layouts and do not establish deployment of the current horizontal redesign.
