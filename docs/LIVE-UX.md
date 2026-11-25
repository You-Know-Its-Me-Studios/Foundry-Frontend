# Live-Site UX Corrections

## Current local layouts, 2026-10-28

The Foundry horizontal-header redesign and Alloy layout correction are complete locally and have passed their recorded browser checks. They are **not deployed**. Foundry uses its neutral/gold theme, supplied source mark, revised homepage and responsive navigation/account menus. Alloy has its own sidebar and contextual community header, in-page conversation/community creation and settings, saved scoped appearance, themed selects and a populated responsive worktable. The earlier main-site rail and Alloy dock are removed; substantial settings/setup flows are no longer modal.

Foundry's checks and screenshot inventory are `artifacts/redesign/foundry-browser-report.json` and `foundry-public-browser-report.json`. They cover representative public, signed-in, empty, loading/error/retry and clearly labeled browser-fixture states at 390–1920px without financial mutations. Alloy's passing run is recorded in `artifacts/alloy-layout-results/.last-run.json`; captures under `artifacts/alloy-layout/` include ordinary chat, actual shared work, community setup, saved settings, opened menus, pointer/keyboard search and mobile/tablet states. Its real isolated backend journey checks persistence and permission revocation. See [EDITORIAL.md](EDITORIAL.md) and [ALLOY.md](ALLOY.md) for exact scope and limits.

No current proof of calling, physical-device keyboard behavior, closed-browser notifications or advanced media ingestion is claimed. Native voice/video/screen sharing and advanced media remain explicit deferrals; microphone/camera/speaker selectors are absent until a working calling path can enumerate and use actual devices.

## Earlier application correction, 2026-10-25

The original correction below predates the shared horizontal redesign. This dated record describes that release rather than the current layout or current verification status.

## Audit Completion Matrix

| Finding                             | Implementation                                                                                                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Invented role terms                 | New live roles use blank compensation, disciplines, commitment, duration, review, and ownership terms. Publication still validates every role. Incomplete live drafts can be saved.                             |
| Discovery language                  | Public discovery describes actual listings and meaningful empty states.                                                                                                                                         |
| Split Account controls              | Live Profile & Preferences omits the duplicate Account tab; old URLs redirect to Account.                                                                                                                       |
| Generic/technical editors           | Action-specific headings, private alert controls, readable search summaries, contextual engagement sources, derived parties/revisions, currency inputs, local date/time inputs, and useful prerequisite states. |
| Incorrect editor return destination | Kind-specific destinations and validated internal return paths survive draft saves.                                                                                                                             |
| Mobile workspace navigation         | The earlier selector treatment is superseded locally by the horizontal header and contextual Workspace menu. Account settings retain their real routes and wrapping tabs.                                       |
| Redundant project step and terms    | Seven live steps omit the non-editable Team step. Shared ownership/access terms are separate from per-role workload and deliverables.                                                                           |
| Checklist dead ends                 | Missing requirements link to their step, move keyboard focus, and block publication until resolved.                                                                                                             |
| Long mobile filters                 | Native modal dialog, collapsed option groups, sticky Show Results, Escape handling, and focus restoration.                                                                                                      |
| Hidden selections                   | Removable filter chips remain beside the results and preserve URL/history behavior.                                                                                                                             |
| Misleading empty catalogues         | Empty catalogues and filtered searches use distinct titles and relevant actions. Learning search placeholders identify the actual content type.                                                                 |
| Fixed UTC availability              | Local working-window editor, IANA/fixed-offset timezones, overnight support, and configurable discovery overlap. Legacy saved searches retain their old meaning.                                                |
| Portfolio overlap/self-link         | Work Samples identifies profile evidence; Portfolio Publishing is the single publishing destination. Public links require a published portfolio. Missing portfolios link to the profile.                        |
| Analytics/billing failures          | Plus access is shown as a plan state. Disabled purchases are identified before quote/checkout actions.                                                                                                          |
| Messaging dead end                  | An empty inbox provides an Explore Projects action. Existing populated threads retain their workflow.                                                                                                           |
| Ambiguous project bids             | Recruitment records use Expressions of Interest; successful proposals use Project Applications; interest messages and contact stay free.                                                                                                             |
| Learning scaffolding                | Short accessible resources omit redundant contents. Longer resources use real section anchors. Practice objectives precede criteria; mobile readers reach material before secondary controls.                   |
| Accessibility                       | Named account link, associated custom money controls, required-field semantics, adjacent checkbox labels, focus handling, and keyboard-operated native selectors/dialogs.                                       |
| Homepage fallback                   | The heading and link identify Learning when project previews are unavailable. The hero card avoids repeating its action label.                                                                                  |
| Labels/titles                       | Live USD/UTC labels, plural counts, explicit Projects labels, meaningful route and record titles.                                                                                                               |

Redundant saved-item, notification, joined-project and recruitment explanations were shortened. Requirements, payment availability, compensation conditions, and legal policies remain substantive. No legal policy text or pricing was changed.

## Service and Data Boundaries

The existing typed HTTP services remain the persistence boundary. The optional profile `workingWindow` stores local start/end and timezone; older profiles remain valid. The backend derives UTC hours and evaluates seasonal timezone offsets. Numeric commitment remains independent. Hidden listed timezones are not disclosed in the new public window; public matching uses UTC equivalents. No credentials or new external services are needed.

## Verification

Run `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:live-ux`. The live UX suite starts the sibling backend's isolated MongoDB test harness on port 3001 and a live-mode frontend on port 5174. Emails are captured on the test-only mailbox; uploads use test storage. It never uses the production database, external communities, or real payment providers.

The empty-catalogue browser case uses deterministic empty API responses. Other live UX browser cases use the real isolated Express/MongoDB service, including profile persistence, publication, application, offer acceptance, membership, notifications, and a conversation viewed by both users.

Before screenshots: `artifacts/ux-audit-2026-10-25/`. Local after screenshots: `artifacts/live-ux/local/`. Live deployment screenshots and acceptance records belong in `artifacts/live-ux/production/`; these local artifacts are ignored by Git. Live payment activation remains outside this UX correction.

The October 25, 2026 record reported passing frontend/backend checks and API browser journeys, with representative screenshots inspected at 375, 768, 1280 and 1440 pixels. It does not validate later changes. No tests, lint, typechecks, builds or browser QA were run for the current implementation pass.

## Shared-element navigation

Opening a project, a person or an image work sample morphs the result into what it opens (View Transitions, `src/app/sharedElements.ts`):

- **Project card to project page:** the artwork expands into the page's image and the title moves into the heading. Return to Results and the browser Back button reverse it.
- **Person card to profile:** the avatar grows into the portrait and the name moves into the heading.
- **Work samples:** on the public profile and portfolio, an image sample opens large in an in-page viewer (`components/WorkSampleViewer.tsx`) and shrinks back on close or Escape.

How it works:

- Detail pages carry fixed names (`project-artwork`, `project-title`, `person-avatar`, `person-name`). Only the clicked result claims them, because a name used twice cancels the transition.
- Titles morph as `inline-block` boxes, because a wrapped inline link is fragmented and can't be captured.
- So that the page is rendered when the browser captures it, result cards preload the detail page's code at idle. They also load its route data on hover or focus, and a plain click waits up to 0.7s for that data before navigating.
- The detail pages render directly once preloaded (`preloadable` in `main.tsx`), because `React.lazy` would show a loading frame first.
- Cards read React Router's view-transition context rather than `useViewTransitionState`, so they still render under the Worker's static router.
- Reduced motion turns the animations off. Browsers without View Transitions navigate normally.
