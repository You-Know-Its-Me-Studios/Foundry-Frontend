# Learning

The existing routes remain `/learning`, `/learning/sessions`, `/learning/reviews`, and `/learning/tools`. Display labels are Resources, Sessions & Challenges, Get Feedback, and Tools. Introductions and resource/session choices are centralized in `src/domain/learning.ts`; stored record kinds and URLs are unchanged.

## Creation and Management

- Create Resource starts with six native radio choices. `workshop` displays as Workshop Materials; scheduled sessions continue to use Workshop. The existing sections, questions, rubric, practice and breakdown editors remain in use.
- New format choices omit Course. An existing Course record retains its selected format and readable content. Video Links & Downloads uses source links and downloadable materials; it does not provide a player or lesson progression.
- Host a Session and Create a Challenge pass a validated `sessionType` query parameter into the existing editor. The directory's type filter persists as `kind` in the URL.
- Community requests accept member feedback and requester resolution. Professional feedback is unavailable for new creation when the server's payment capability is disabled. Existing records remain accessible, with funded-engagement requirements preserved on the server.
- Administrators receive Add Tool and use the existing partner editor, confirmation and publication actions. The administrator directory uses an explicit management scope. Ordinary members cannot publish tools. Related Resources comes from the backend after publication, visibility and content-access checks.

## Publication and Search

Public directories send `scope: "directory"`. The backend defaults to published directory results even for the author or an administrator. Workspace lists use `mine: true`; administration uses `scope: "management"`, which requires administrator permission. Direct authorized draft preview and editing remain available. These rules run before pagination.

Search includes resource contents metadata, session/challenge deliverables and eligibility, feedback questions/topics, and tool/provider names and disclosures. Private operational fields are excluded.

## Verification

`npm run test:learning` uses the sibling Backend's loopback-only `tests/learning-browser-server.ts`, an isolated in-memory MongoDB replica set, captured email and test storage. Set `FOUNDRY_TEST_BACKEND_DIR` only when testing an isolated Backend worktree. No production records or real provider calls are used.

Six browser journeys cover all four directories at 1440 and 375 pixels, populated/filtered/unfiltered-empty states, member/admin permissions, URL filters and challenge preselection, keyboard resource selection, draft reload/publication, feedback/response/resolution, and tool confirmation/publication with protected related resources. A 768-pixel challenge-filter capture is included. Captures are written to ignored `artifacts/learning/screenshots/`.

The existing Workers hostname is cross-site from the API. Its SameSite cookie restriction can still affect POST-based searches and authenticated operations. Local verification uses same-site localhost addresses without weakening cookies, origins or CSRF. Verify signed-in flows again on the Foundry hostname after the separately authorized Cloudflare/domain cutover. DNS and Netlify retirement are outside this change.
