# Verification record

## Original frontend implementation

- TypeScript: passed.
- Domain and service tests: 30 passed.
- Production build: passed. Initial bundle size warning is tracked for the follow-up.
- Complete browser journeys exercised: browse/filter and application; owner review and hybrid offer validation; revision and acceptance; team and notification updates; invitation to conversation without membership; persistent draft, blocked incomplete publication and completed publication; public update; paused recruitment; saves/unsaves and reload; message error/retry and the other persona; moderator report/hiding; reset; registration/onboarding and preference persistence.
- Responsive public and workspace screens captured at 375, 768, 1280 and 1440 CSS px in Chromium. Source and implementation compared at 1484 × 1060.
- Browser testing exposed and corrected field-label association, Strict Mode dialog lifecycle, in-flight discovery error consumption and pending-state test synchronization. Explicit dialog focus return received an additional correction; the complete responsive/console/error/focus test then passed. Eleven other journey tests passed in the preceding run.
- Browser tooling: in-app browser unavailable; installed Chrome driven by Playwright. No external service or publication.

## Evidence

`screenshots/` contains desktop/mobile home, project/people discovery, project/person/role detail, workspace, recruitment, messages and editor captures. `site-review-before-additions.jpg` preserves the state before the requested additions. `references/Foundry-reference.png` preserves the supplied visual. Full screenshots include the fixed concept strip at the viewport’s original bottom position.

## Follow-up additions

- TypeScript, 44 domain/service tests and the production build passed. The bundle is split into application, React and icon chunks without a size warning.
- Seventeen browser journeys passed across the complete run and the final targeted responsive rerun. The final rerun caught and corrected a retained heading width cap at 1280 px; the intended three lines now pass at 375, 768, 1280 and 1440 px after Anton loads.
- Added browser coverage for multi-category OR filtering and URL persistence; professional record creation, ordering and editing; openness alternatives/required combinations; legacy browser-data migration preserving a draft and message; conditional opportunities and offer revisions.
- Reviewed 38 route/state captures and 415 distinct interface labels. Removed redundant timezone and control explanations; availability shows the working window once. Shared enum labels retain AI, API, GitHub, TypeScript and other proper casing.
- Inspected before/after homepage heading, public profiles, profile editors, category filters and offer summaries on desktop/mobile. Key captures: `home-1484-after.png`, `heading-before-after.png`, `responsive-heading-review.jpg`, `profile-1440-after.png`, `professional-profile-edited-after.png`, `experience-editor-375-after.png`, `openness-editor-375-after.png`, `conditional-offer-after.png`, `reference-comparison-final.png`.
- No browser console errors or missing image requests were observed in the exercised routes. Manual screen-reader testing and Firefox/Safari are unverified. All recruitment, messaging, media and moderation remain local simulations.

The subsequent image and collaboration expansion verification records follow below.

## Distinct Software Previews

- Generated and inspected six separate built-in image_gen assets: Patchwork, Fieldnotes, Quiet Hours, Waypoint, Threadline and Relay. Original PNGs and full prompts are preserved under `references/generated/`; optimized local WebP files are under `public/media/products/`.
- All six software projects have explicit cover/alt assignments. Removed the shared workspace preview and photo triptych. Cards use uncropped 16:9 images; detail views retain the full interface, with the sample caption below the image.
- TypeScript, 45 domain/service tests and production build passed. A new migration test confirms recognized sample covers update while custom covers remain unchanged.
- A browser test checked every software card and detail at 1440 and 375 px: same asset per project, six distinct paths, valid alt text, successful decoding, contain sizing, no missing media or page errors and no horizontal overflow. Captured `*-card-{1440,375}.png` and `*-detail-{1440,375}.png` for all six projects. Contact sheets: `software-cards-desktop.jpg`, `software-cards-mobile.jpg`, `generated-software-assets.jpg`.
- No software preview gap remains in the 12-project seed dataset. These are raster sample mockups, while Foundry's actual interface remains responsive HTML.

## Image Content and Geometry Review

Opened all twelve unique final showcase assets at native resolution. Corrected Threadline's ambiguous connectors and citations; rebuilt Patchwork, Quiet Hours, Relay and Waypoint for exact interface geometry and coherent data. Corrected Fieldnotes' note count. Existing game environment references passed and were retained. The final compressed software images were reopened individually. All twelve card/detail pairs passed the browser asset test at 1440 and 375 px, including response-byte comparison with the local revised files and verification of the original badge-overlay positioning. Actual component captures are `*-large-{1440,375}.png`; software card/detail contact sheets and the game-artwork contact sheet were visually inspected. See `qa/project-image-audit.md` for findings and limits.

## Expanded Collaboration Options

TypeScript and 63 focused domain/service tests pass. Added 18 tests for definitions, non-overlapping filter boundaries, 168-hour validation, conservative migration, same-role matching, persistent role/profile editing, early-stage evidence rules, saved search scoping, all closed-application states, Invite Only, review-stage offers, ongoing roles and introduction review/withdrawal. Production build passes with separate React, icons and mock-service chunks and no size warning.

New browser journeys exercise searchable/removable disciplines, range validation and preserved input, persistence/reload, discovery and saved searches, independent stage/release settings, role hours above 40, Open to Interest and owner review, invitation-only restrictions, review status and responsive reset behavior. Controls and representative results are captured at 375, 768, 1280 and 1440 px in `expanded-*.png`, `weekly-role-*.png` and `stage-release-*.png`. The final complete browser count and folder relocation check are recorded below after the run finishes.


Before relocation, all 22 browser tests passed across the complete run and the final rerun of two assertions updated for the shorter simulation-error copy. Message input preservation, retry, the other persona, responsive routes, console checks and focus restoration passed in that rerun. The image test verified all twelve revised/local asset responses against saved bytes. Folder relocation receives a fresh full run below.


## Final Workspace and Checks

- Application, assets, references, scripts, screenshots, tests and documentation are in `Frontend/`. `Frontend/` and `Backend/` now have independent Git repositories, ignore rules and AGENTS.md files. The parent workspace has no Git repository. Backend remains documentation-only.
- From `Frontend/`: TypeScript passed; **64 domain/service tests passed**; production build passed with no size warning; the complete **22 browser tests passed** after relocation. A further browser smoke check verified new game draft save/reload without borrowed artwork and the correct Save Changes label for published projects.
- A local production preview was opened on five direct/reloaded routes with no page errors or failed asset responses. Captures: `production-home-1440.png` and `production-threadline-large-1440.png`. The dev preview remains at `http://127.0.0.1:4173/` from the new directory.
- Inspected responsive controls and representative public/workspace screens at 375, 768, 1280 and 1440 px; homepage/reference comparison at 1484 × 1060. All twelve showcase assets were opened at native resolution; revised software assets were reopened after compression and reviewed in actual desktop/mobile card/detail placements. Category badges retain the original image-overlay position.
- The final draft review corrected a misleading Save Draft label on already-published projects, explicitly states that saved edits appear publicly, and uses a content summary when a new project has no artwork. Draft recruitment has an accurate unavailable reason.
- Remaining verification limits: Chrome/Chromium via Playwright and screenshot inspection only; Firefox, Safari, physical-device behavior and manual assistive-technology testing remain unverified. Backend authentication, delivery, payments, signatures, repository integration and production authorization are intentionally outside this frontend phase.
- Nothing was deployed or pushed. No remote repository or external service was provisioned.
