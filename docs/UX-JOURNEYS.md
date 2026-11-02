# Foundry User Journeys

This is the current implementation and acceptance checklist for the UX correction. Read it with PRODUCT-STATUS.md. Earlier release notes are historical, not a list of current limitations. Tests use isolated MongoDB databases and captured outbound email; no fictional production activity is added.

## Separate App Setup Candidate

Sign Up and Sign In share an app-branded form/support layout, configured providers, password visibility, recovery, email verification and MFA. App context and the safe intended destination travel through these flows; email verification completes before new-account onboarding. Shared sign-in requires an explicit action when the destination app has no application session.

Required setup is a dedicated sequential route with numbered navigation, a current-step form and a profile preview; narrow screens use one column and a compact progress indicator. After verified email, **Why Are You Here?** supports the existing multiple goals, followed by **Set Up Your Profile**. Common saved details are reused, optional details remain optional, and the profile photo opens a real file picker. Public display information stays separate from private seller identity.

Foundry's **Distribute or Sell Products** goal asks for **Free Distribution Only** or **Sell Paid Products** without a default. Only paid selling adds actual identity verification, the complete existing agreement/signing workflow and existing storefront setup. Provider/signature records control completion; redirects and button clicks cannot grant it. Free distribution suggests existing profile work samples and does not bypass Marketplace rules. Alloy uses its own applicable goals and never inherits Foundry seller requirements.

Server revisions, saved-field validation and transactional completion fence sequential progress. Goal or prerequisite changes relock dependent steps without deleting their input. Required progress is account/application scoped and resumes after interruption. Completed legacy and established accounts retain completion; an explicitly unfinished new-account plan cannot bypass setup through Alloy. **Next Steps** at completion and the appropriate home is optional, deduplicated and derived from actual records; publishing, purchasing, project creation and portfolio work do not become app-entry requirements.

Both applications expose **Sign Out** and **Sign Out of Both Apps**, including mobile and onboarding. Current-app logout preserves the other valid app session and external provider logins. Cross-tab control signals contain no credentials, and request cancellation/epochs prevent stale private responses from repopulating signed-out state. Normal profile-photo and profile editing remain available in the existing settings destinations.

These flows have source review but no local execution, build, type check, browser/device check, screenshot or QA evidence for this candidate. The owner subsequently authorized release through both established main branches; configured pipeline checks remain intact, and provider deployment status is recorded separately. The historical shared-onboarding description and earlier results below do not verify or override this app-specific candidate.

## Required New-Account Setup, 2026-10-31 Local Repair

New password and OAuth accounts enter the dedicated `/onboarding` flow before application access. The backend's explicit account creation marker controls this requirement; existing accounts lacking that marker remain unchanged, even when their profile or earlier optional setup is incomplete. Anonymous browsing remains available. Authentication, verification, recovery, logout and necessary legal documents remain accessible. Foundry and Alloy routes, direct links and authenticated APIs share the gate. Pending accounts receive an own-profile-only bootstrap and do not start Alloy's live connection.

Goals, verified email and profile/privacy choices are collected once in sequential steps. A private profile is valid; choosing a discoverable profile applies existing publication validation. Selling adds the existing identity verification, current Marketplace Seller Agreement and private storefront setup inside the same flow. Real provider evidence, seller eligibility, legal consent and stored signing evidence remain authoritative. No new MFA or payment requirement was introduced; existing security requirements still apply. Recruitment and Learning creation appear as actionable Next Steps, not compulsory dummy content. Completing setup never publishes a storefront, course or project.

Later steps remain locked until the preceding actual requirements are saved and valid. Earlier steps remain revisitable; incomplete edits relock dependent steps while retaining their data. Private progress autosaves after a short idle interval, with Save Progress, revision conflicts and same-request retry handling. A reload resumes the earliest incomplete requirement. Legal-name input uses the existing encrypted signing-storage key. Provider return comes directly back to onboarding. Final completion is explicit and server validated. Goals & Setup in Settings, the Get Started header reminder, Save & Explore and optional Back to Setup navigation were removed. Alloy message drafts remain memory-only.

Contracts: authenticated `GET/PUT /workspace/onboarding`; saves use `{revision, requestId, step, action, ...stepFields}`, where action is `draft` or `continue`. GET returns server-derived ordered steps, availability and the first incomplete step. The retired draft-deletion endpoint is gone. Ordinary protected requests return `ONBOARDING_REQUIRED` until completion. No migration, backfill, real-account changes or `fullAccess` changes are part of this repair. Existing optional plan records are retained without activating a gate.

Verification status for this repair: source review only after the owner stopped all testing, browser work, type checks and builds. Retained test contracts were aligned without execution. The evidence below predates required onboarding and must not be treated as confirmation of the repaired flow. Live identity verification/signing, responsive interaction and cross-window resume remain unverified for this candidate.

## Notification Boundary and Historical Optional-Setup Evidence

Both the header notification panel and `/workspace/notifications` expose Mark All Read. `POST /notifications/read-all` takes up to 500 exact notification IDs and changes only the authenticated recipient's records. The current `/view` returns that recipient's complete notification list; the client snapshots all unread IDs at activation and batches them, independent of the six rows shown in the panel. Retries retain that snapshot. Later arrivals, including identical timestamps, remain unread; closing the panel does not cancel the operation. History is retained. Ordinary `POST /notifications/read` requires an ID. A future paginated inbox must replace the full-list snapshot with a server-issued complete boundary before using the same control.

Application-wide connection banners and conversation reconnect notices have been removed, including their display-only subscriptions and timers. Initial resource loading, scoped failures and retry controls remain. Routine refresh/reconnection retains existing page data; bounded request recovery and Alloy live-event reconciliation continue without a connection-status display.

Historical verification of the preceding optional flow: 12 backend API/workspace checks and 29 frontend notification/connection checks passed. Local Chrome with isolated MongoDB passed six cases at 320, 390, 768 and 1440 CSS-pixel widths. Its Get Started menu and optional setup screens have now been removed. Captures `setup-menu-320.png`, `setup-1440.png`, `setup-resumed.png` and `notification-panel.png` remain under `QA/Combined/20261031-course-hubs/onboarding-browser-responsive/`, with original failed evidence in `onboarding-browser-first/`.

Exact commands and logs are retained under that QA directory: `onboarding-notification-api`, `onboarding-notification-components`, `onboarding-browser-responsive`, and the final frontend/backend type checks. Subsequent unmount guards and nested setup-return handling received source/type verification; the owner stopped further browser work before those were rerun. Viewport emulation is not physical-device evidence. No screen-reader, live seller-provider or production interaction is claimed. Release builds and deployed revisions are recorded by the combined release, separately from this local evidence.

## Publication Acceptance Correction — 2026-10-26

The earlier acceptance below omitted invalid onboarding and publication-dialog failures. Do not treat those historical happy-path checks as complete coverage. See [Profile Publication and Database Recovery](PROFILE-PUBLICATION.md) for reproduced live metadata loss, corrected validation/recovery, the new negative/success browser matrix and the supported reset procedure. Authenticated browser checks use isolated data; production checks are recorded separately.

## Requirement Checklist

| Requirement | Implementation | Verification / Evidence |
| --- | --- | --- |
| 1. Existing visual identity and Marketplace scope | Complete; existing typography, artwork, colors and product rules retained | Before/after workspace and storefront screenshots; no separate game marketplace |
| 2. Progressive workspace | Complete; Home, Messages, Notifications, Saved, Profile & Account form the core. Persisted activity enables project, recruitment, Learning, content, storefront, library, team and portfolio management | Backend tests/workspace.test.ts; Frontend tests/ux/journeys.spec.ts; Marketplace staff browser journey |
| 3. Explicit storefront creation | Complete; Start Selling, minimum name/handle creation, private draft, URL preview, uploaded branding, setup checklist and explicit publication | Fresh-account browser journey, image upload/reload, private-store and owner/staff authorization tests |
| 4. Fresh-profile defaults | Corrected; see PROFILE-PUBLICATION.md; new profiles private, availability unset, no invented window, optional collaboration/recruiting/learning/buying/selling intentions; validated publication preview retained | Onboarding/profile browser journey and backend workspace tests; established profiles unchanged |
| 5. Contextual hubs | Complete; project work under its project, Learning participation separate from authored resources, storefront product/support/team controls, matching alerts in Saved, dedicated crews/studios | Legacy URL browser checks; project recruitment browser suite; staff management journey |
| 6. Prerequisites and returns | Complete; project/role requirements, practice context, portfolio work samples, eligible cash offers/reviews and available promotion placements checked before unusable forms | Setup-return browser journey, contextual editor checks and backend permissions |
| 7. Small private project start | Complete; one name saves a private draft, followed by the existing preparation steps and unchanged publication checklist. Shared ownership terms are inherited only by explicitly opted-in roles | Draft/resume/unsaved-change/publication browser checks; backend live-ux.test.ts inheritance/override checks |
| 8. Goal-oriented states | Complete; discovery routes prioritize finding work/material/products, separate no matches from empty catalogs, recoverable service errors retain input | Empty directory and simulated 503 recovery browser checks |
| 9. Saved/follows/library | Complete; projects, people, resources, product wishlist, searches/alerts and followed projects/creators in Saved. Library contains acquired rights, covered files, orders and preorders | Resource saving/reload and Marketplace claim/download/review browser journeys |
| 10. Product support | Complete; product/order links prefill context. No empty usable order form; loading/failures distinct. Seller-first and seven-calendar-day escalation unchanged | Marketplace support browser journey and backend escalation/refund permission tests |
| 11. Notification preferences | Complete; one /workspace/notifications/preferences destination updates existing profile, account and creator delivery preferences transactionally | Persistence, unsubscribe preservation, CSRF/session tests; browser save/reload/error recovery |
| 12. Recruitment/contact | Complete; My Applications versus Applicants to My Projects, contextual invitation/offer/interest explanations and relationship-based messaging guidance | Full two-user application/offer/acceptance/messaging browser journey |
| 13. Purpose and outcomes in editors | Complete; contextual purpose/visibility, specific final actions, sponsor confirmation guidance and deliberate empty selectors | Resource/feedback/session/practice/editor browser checks; existing API state-transition tests |
| 14. Profile/portfolio authoring | Complete; useful minimum, case-study/release/technology distinctions, optional employment/training and AI detail, actual View Profile link and Add Work Sample return path | Onboarding/profile/portfolio browser journey; profile persistence/validation tests |
| 15. Discovery | Complete; visible search, useful basic filters, expandable advanced filters, existing URL chips/reset/matching rules retained; unlabeled missing hours removed from cards | Mobile keyboard filters/history/reset, weekly matching and search regression tests |
| 16. Learning next actions | Complete; beginner guides for joining, starting and presenting work in Learning and the empty-project homepage; resource saving; clearer contents/sections/access; existing Plus inclusion approval preserved | Learning publishing/participation suite and resource saved-content journey |
| 17. Customer copy | Complete; internal pricing/status banners removed; pricing and safeguards unchanged; consistent billing/recruitment/funding/cart/profile/report/password wording | Rendered page review and public journey checks; paid controls remain server-gated |
| 18. Public explanations and readiness | Complete; Home, About, How It Works, Help and policy navigation reflect collaboration, Learning and Marketplace. Policy presentation changes do not alter stored agreement content or hashes | Public pages at desktop/mobile, metadata/footer/FAQ tests; PRODUCT-STATUS.md and the single Foundry-root AGENTS.md |
| 19. Acceptance | Historical coverage; publication gaps corrected in PROFILE-PUBLICATION.md; fresh and populated roles, permissions, recovery, refresh/deep links and responsive layouts | Commands and evidence below; production smoke has separate evidence |
| 20. Release | Separate private repositories; established Render and Cloudflare main-branch deployment workflow | Compare provider-deployed revisions to the release commit; production-verification.json is generated after release |

## Persisted Navigation Rules

GET /api/workspace/summary derives areas from authorized persisted relationships, including incoming invitations/offers, storefront invitations, reviews assigned to a member and team invitations. It retains activated areas in accounts.workspaceAreas with $addToSet so completed, withdrawn or temporarily empty activity does not remove history or drafts. Intent choices and opening a management page never create domain entities or activate permissions. Normal session/focus refresh and successful mutations update shared React state and dependent queries. Editors preserve unsaved input; stale responses are generation-checked and account-scoped.

Projects include private drafts and team memberships. Recruitment includes applications, invitations, offers, expressions of interest and published owner roles. Content includes resource drafts, promotion/sponsorship work and creator bundle agreements. Storefront access reflects actual ownership or staff invitations/membership. Library follows actual orders/entitlements, including pending preorders. These are navigation rules, never authorization grants.

New profiles have profileSetupVersion=2, private visibility, availability=unset and no numeric working window. Only explicit visibility changes set visibilityChosenAt. There is no blanket migration of established choices. New roles may store ownershipOverride=false to inherit shared ownership/access fields; old undefined values and explicit overrides retain their own terms. Offers continue to snapshot the agreed revision.

New storefronts use visibility=private until their owner explicitly publishes after existing identity/agreement eligibility and storefront-detail validation. Legacy storefronts without the field remain public. Product publication rejects a private storefront. Existing buyer access and historical rights remain intact.

## Workspace Contract

All endpoints require the current account and normal CSRF on mutations; the connected demo uses its existing isolated /api/showcase/domain prefix. Components never read database fixtures or browser storage.

- GET /workspace/summary: activated areas, permitted stores, owned projects, actual attention links and counts.
- GET/PATCH /workspace/preferences: canonical notification types/channels. Updates existing profiles.notifications, accounts.emailNotifications/notificationEmail and marketPreferences together. Existing creator email opt-outs are preserved.
- GET /workspace/saved-resources and POST /workspace/saved-resources/:id with {active}: access-checked resource metadata and persisted idempotent saves. Unavailable records keep a removable saved reference; service failures remain errors.
- POST /marketplace/stores/:id/publish: owner-only, existing verified seller/agreement requirements, complete public store details and revision guard.

Frontend contracts are in src/services/workspace.ts and src/services/marketplace.ts. Backend enforcement is in src/workspace.ts, the existing domain service and Marketplace service. resourceSaves has a profile/date index; its deterministic ID prevents duplicate saves. Existing account fields receive additive updates only. Startup index creation is idempotent; no data reset or destructive migration is required.

## Route Inventory and Compatibility

Core: /workspace, /alloy/messages/:conversationId?, /workspace/notifications, /workspace/saved, /workspace/settings, /workspace/account, /workspace/notifications/preferences.

Contextual: /workspace/projects, /workspace/recruitment, /manage/:projectId/work?tab=..., /workspace/learning, /workspace/creator, /workspace/teams, /workspace/storefront, /workspace/library, /workspace/publishing. Existing application/invitation/offer detail URLs remain valid.

New public entry: /marketplace/sell. Beginner guides: /learning/start/join, /learning/start/project and /learning/start/work.

Legacy /workspace/updates redirects to Saved → Following. Previous Creator Studio products and portfolios lead to the same storefront/publishing flows. Project-related legacy tabs lead to project selection or the relevant project workspace. Legacy crew tabs lead to Crews & Studios. Matching alerts lead to Saved Searches; promotion/sponsorship history remains accessible. Existing editor URLs and safe relative returnTo links are preserved.

The optional browser-local concept adapter is retained for baseline collaboration testing; its notification preferences remain in the browser persistence adapter. Hosted live/demo use the real workspace API and isolated MongoDB data, without network-error fallback to fixtures.

## Local Acceptance Record

Node 22.23.4. Commands from the appropriate repository:

- Backend: npm run typecheck; npm test (188 tests); npm run build.
- Frontend: npm run typecheck; npm test (104 tests); npm run build; npm run test:worker (16 checks).
- npx playwright test --config playwright.ux.config.ts: 4 connected fresh-account/public/resource/return-path journeys, including a recoverable 503 and preserved input.
- npm run test:live-ux: 10 real Express/Mongo browser journeys, including recruitment, offers, team membership, two-way messages, draft preparation, matching, working windows and editor prerequisites.
- npm run test:learning: 6 browser journeys covering public/draft boundaries, challenge entry/filtering, authoring, feedback and retired routes.
- npm run test:marketplace: 5 browser journeys covering catalog/cart/claim/download/review/support, seller drafts/publication, isolated simulated purchases/plans/refunds and staff financial restrictions.
- npm run test:identity: native identity/agreement regression checks use fake provider evidence and isolated identities; no government ID or real signature is submitted. The adverse-result test waits for persisted provider reconciliation before testing focus refresh.

No lint script is configured. The production build retains its existing large-chunk warning; compilation succeeds. No live charges, refunds, identity submissions, signatures, marketing mail or production activity fixtures are used.

## Browser Evidence

Frontend/artifacts/ux/before contains the original fresh dashboard at 375, 768, 1280 and 1440 and original setup screens. Frontend/artifacts/ux/after contains the revised core, onboarding/profile, private drafts, saved resources, preferences, Learning, storefront, public information and guide screens. Important screens were opened and examined, not merely captured. Other populated evidence is in artifacts/live-ux/local, artifacts/learning/screenshots, artifacts/marketplace/screenshots and artifacts/didit/local.

Reviewed sizes: 375, 768, 1280, 1440. Checks include actual loaded fonts, wrapping/overflow, mobile menus/filter dialog, keyboard activation/Escape/focus return, card actions, policy navigation and form readability. A staff product-row overflow was found and corrected. Browser tests assert document width and collect page errors.

Production smoke evidence is generated after release at Frontend/artifacts/ux/production-verification.json and Frontend/artifacts/ux/production. It records actual public routes, network failures, loaded asset names and provider revisions. If that file is absent or reports failure, live deployment has not been verified. Authenticated production mutations are not performed: account-role journeys are verified against isolated real Express/Mongo instances. Provider test adapters do not establish live payment, ID-verification or email delivery.

## Remaining Activation and Review

See PRODUCT-STATUS.md for scanner and Stripe/tax activation, human identity/signature acceptance and hosting uptime decisions. None is changed or disguised as successful by this UX release. That historical UX release left agreement contents, signatures, versions/hashes, integration screening/role requirements and payment mode unchanged. Policy changes here are presentation headings/section placement only. The separate game-focused marketplace remains excluded.

## Discord Account State Correction — 2026-10-26

This historical follow-up separated current acceptance, historical receipts and unavailable documents from observed external roles. It did not change identity/signature requirements or infer assent. The retired integration is no longer supported; dated reset/recovery evidence remains in [Profile Publication](PROFILE-PUBLICATION.md), and current native agreement behavior is documented in Backend `docs/DIDIT-SIGNING.md`.

## Persistent Account Navigation — 2026-10-26

The shared `src/app/AccountLayout.tsx` route layout keeps these destinations visible above their content: Profile & Privacy, Account & Sign-In, Notification Preferences, Billing & Introductions, and Portfolio Publishing. This supersedes the earlier collapsible Profile & Account menu. There is no duplicate section heading or disclosure arrow. Links wrap on mobile and retain a visible active state and keyboard focus; their current color follows the shared gold theme. The workspace section remains Profile & Account throughout the five destinations.

Existing URLs are unchanged. Profile Sections and their query parameters remain within Profile & Privacy; legacy `tab=preferences` and `tab=account` destinations still work. Authentication, portfolio eligibility, profile publication and unsaved-change protection are unchanged. The shared navigation remains mounted when switching account pages. No backend, identity, agreement or payment behavior changes.

Local acceptance uses installed Chrome with the real frontend, Express and an isolated MongoDB test database. `tests/ux/account-navigation.spec.ts` passes five journeys: every main tab and all five Profile subtabs at 375, 768, 1280 and 1440 pixels, plus keyboard activation, retained unsaved edits, saving and the portfolio prerequisite/return path. It checks direct navigation, reloads, browser back/forward, active links, content headings, absence of Profile subtabs elsewhere, document overflow and browser exceptions. All 12 existing UX/onboarding/publication browser journeys also pass, including invalid inputs, server/network/conflict recovery and persisted audience enforcement. No production accounts or activity were created.

Checks: `npm run typecheck`; `npm test` (109); `npm run build`; `npm run test:worker` (16). The build's existing large-chunk warning remains. Screenshots are under `artifacts/account-navigation/before` and `artifacts/account-navigation/after`; each main destination and Profile subtab has an after capture at all four widths. Desktop/mobile main destinations and Profile subtabs, plus tablet and intermediate desktop layouts, were opened and visually inspected.

Release evidence is recorded after deployment in `artifacts/account-navigation/production-verification.json`. Authenticated journeys above use isolated accounts; a production sign-in is not fabricated or borrowed from the owner. Production smoke checks distinguish deployed assets and protected-route delivery from authenticated local acceptance.

## Account Corrections and Navigation Follow-Up (2026-10-26)

Current release candidate preserves Preview Profile and its validation/recovery behavior, following the owner's latest decision. The simpler openness selections, direct discipline/project-interest selectors, centralized account identity flow, linked full agreements, immutable signatures and policy-revision notices are implemented and locally verified. Independent security/migration review cleared the revision and consent changes.

The broad visual sweep was stopped at the owner's request to release the completed changes. Frontend/artifacts/visual/before contains 207 rendered route/state combinations at 1440, 768 and 375 pixels and true Chromium 200% zoom at 1280 pixels. This is baseline evidence, not a claim that the whole-site manual pass is complete. Public and account mobile captures were inspected; checkbox alignment, account heading gaps, action wrapping and seller-agreement section spacing were corrected.


## Navigation, Bookmarks and Portfolio Release (2026-10-26)

The owner explicitly cancelled the new browser journey audit and requested implementation. No new browser coverage, screenshots or 200% zoom result is claimed for this release. Earlier browser evidence above describes earlier revisions only.

| Requirement | Implementation | Checks / Evidence |
| --- | --- | --- |
| Reconcile existing work | Previous account correction is live: Frontend a3d6c0b, Backend 71b2d5d. Existing direct discipline selectors, simple openness, experience headings, account tabs and Preview Profile are preserved. | Git/remote comparison; unrelated Stripe work remains separately preserved. |
| Workspace creation and management | First-use Learning/content/team entry points; editor-specific active navigation; challenge creation; safe return URLs retain discovery filters; five duplicate Home cards removed; Start Selling retained. Persisted activity still controls normal management navigation. | workspace-navigation tests; existing editor blockers and saved-draft handling retained. |
| Profile visibility shortcut | Change Profile Visibility opens /workspace/settings?tab=privacy within Workspace. | Route/component inspection. |
| Notification quick view | Bell opens anchored recent notifications with shared unread/read state, loading/error/retry, Escape, focus, outside dismissal and View All. | Type/build checks; manual interaction was waived. |
| Bookmarks, searches and following | /workspace/saved retains projects, people, resources and wishlist only. Saved searches and their matching alerts are accessible beside Projects/People search. Home contains followed activity; /workspace/following manages project/creator follows. | Existing records are reused. Legacy saved?tab=searches/following and updates links redirect; old alert/Learning fallback removed. |
| Unique account names | Independent NFKC/trim/lowercase display-name and handle keys; advisory debounced availability; final transaction and unique Mongo indexes; explicit name/handle selection for new Google/GitHub registrations. | Isolated Mongo/HTTP tests cover conflicts, unchanged self-owned values, concurrent creation, pending provider registration expiry/replay/retry. No live provider sign-in is claimed. |
| Profile selections | Skills, Tools and AI Working Preferences use searchable removable custom tags. Equivalent project stack/role skills and shipped-work tool controls use the same component. | v6 migration preserves legacy AI prose as one value. Existing openness options remain simple selections. |
| Portfolios and case studies | External portfolio link, separate work samples/case studies, and /workspace/portfolio/:id guided editor using existing Portfolio Publishing records and Plus entitlement. Progress/selection/order persist; images use existing upload delivery. | Draft edits to published work remain private until Publish. Normal/custom-host APIs exclude drafts; publish checks current work and profile audience. Independent security review plus isolated persistence/privacy regression tests. |
| Shared layouts | Home journey inset; compact directory headings; consistent project frames; full-width Marketplace titles/prices; project section navigation above cover; readable license choices and compact purchase grouping; resource body hierarchy/size. | Compiled; manual visual reinspection waived. No images regenerated. |
| Cleanup | Removed combined Saved/follow/search UI, obsolete alert WorkHub branch, old generic portfolio editor controls/prerequisite modal, separate comma-string form state and obsolete image-frame override. | Consumer/import search, type checks and focused tests. Historical data/signatures remain. |
| Service boundaries | No Discord, Didit, signing, payment, moderation or commercial rule activation/change. Separate game marketplace and launcher remain backlog. | Independent security review limited to changed account/migration/portfolio boundaries. |
| Release | Separate private repositories and existing Cloudflare/Render main workflows. | Exact provider revisions are recorded in ignored artifacts/navigation-release.json after deployment. |

### Migration and Compatibility

Backend startup backfills normalized keys and array-based AI preferences idempotently without renaming or resetting accounts. A collision aborts initialization with an actionable diagnostic; resolve the actual conflicting records deliberately. The read-only live preflight found one profile and no normalized collisions. Showcase imports now normalize before insertion so fresh imports cannot bypass the indexes. Retired selection metadata is removed from those imports as well.

All authorized account-writing paths populate nameKey/handleKey. Their partial unique indexes allow isolated fixture imports before initialization; imports must use profileStorage or run initialization before accepting traffic. Do not run old and new account-writing servers concurrently. Release backend before frontend; old open clients should reload after deployment because v6 represents aiWorkflow as an array. Profile IDs, relationships, selections, availability and audience choices remain unchanged.

Legacy /workspace/editor/portfolios/:id redirects to the guided editor for existing bookmarks. /workspace/saved keeps its URL intentionally. A published portfolio holds content edits in an owner-only draft; connected domain ownership stays top-level and is never changed by content publication. Original work-sample IDs are retained. Records without a presentation discriminator are existing case studies; new ordinary samples explicitly use sample.

New automated checks are Backend/tests/profile-identity.test.ts and Frontend/src/domain/workspace-navigation.test.ts. Backend: 221 tests across 19 files passed, plus the production build. Frontend: 110 tests across 17 files passed, plus the production build. Existing publication fixtures now use distinct display names. Builds retain the pre-existing frontend large-chunk warning. Manual UI verification is deliberately not claimed; no production test accounts, signatures, payments or identity submissions were made.


## Reference Redesign (2026-10-26)

That release used the earlier reference composition and technical-only checks. Its main-site rail is superseded by the 2026-10-28 local horizontal redesign in [EDITORIAL.md](EDITORIAL.md); the older browser exclusion does not apply to the current recorded local checks.

## Horizontal Foundry and Alloy layouts (2026-10-28, local)

Foundry now uses a horizontal header with responsive navigation, contextual Workspace/account menus, a real project search and spotlight, news, Learning and one compact homepage footer. The supplied logo has been recolored exactly to gold with its source geometry/transparency preserved. Main-site browser reports under `artifacts/redesign/foundry-*-report.json` cover 390, 820, 1440, 1672 and 1920px, real empty/public-news states, isolated sign-in, read-only form/billing views and labeled browser-only populated/error fixtures. No financial or production content mutation was used.

Alloy retains a separate application identity with its community/conversation sidebar, real contextual header, ordinary chat and an adjacent worktable when actual work is opened. New conversation/community setup and account/community settings are pages with draft recovery and permission gates. Saved appearance remains scoped to Alloy; themed dropdowns and search keyboard focus were exercised. The passing local real-backend suite is recorded in `artifacts/alloy-layout-results/.last-run.json`, with captures in `artifacts/alloy-layout/`. It covers account acceptance/messages, reload persistence, actual image upload/commenting and room-access revocation as well as settings, opened menus and responsive layouts. See [ALLOY.md](ALLOY.md) for exact limits.

Both corrections are local and **not deployed**. Advanced media and native calling remain deferred, including hardware selectors until real device/calling support exists. Screenshot viewport checks do not establish physical mobile keyboard, every browser, closed-browser notification or provider behavior.

## Authenticator MFA (2026-10-27)

Security is a persistent Profile & Account destination at `/workspace/security`. `/sign-in/mfa` handles pending authentication separately from an ordinary signed-in account. At that release, identity verification and the then-supported Discord signing surface remained independent. Native signing now uses Accounts & Sign-In and Agreements.

| Behavior | Implementation | Verification |
| --- | --- | --- |
| Enrollment | Action-first setup; fresh server proof opens QR immediately, otherwise password or account-bound provider plus email confirmation resumes setup; locally generated QR and manual key; explicit six-digit confirmation before activation | Isolated React tests check provider-only accounts, local QR calls, failed confirmation and configuration failure. No external QR service |
| Recovery and replacement | Recovery codes are shown only from the successful mutation response, with Copy/Download; replacement retains the old factor until backend confirmation; administrators have no disable action | Recovery response retained even if the following status fetch fails; sensitive React state clears after dismissal/account switching; existing-factor replacement tested |
| Sign-in | Password response/shared session carry a pending challenge; factor or recovery-code entry is required before returning to the server-approved destination | Duplicate submit lock, expired/failed challenge, safe internal returns and CSRF refresh tested with isolated mocked services |
| Shared settings and errors | Security tab stays inside shared account navigation; pending-authentication errors link to the sign-in challenge | Account-navigation and error-control regression tests |
| Delivery | Separate frontend/backend release through existing Cloudflare/Render workflows | Deployment revision and live endpoint status must be recorded by the release operator; local build success alone is not live activation |

Technical checks are component/API tests and builds, not browser visual acceptance or a claim to have completed a human authenticator journey. The owner explicitly excluded visual reviews. No real account was enrolled, no real recovery codes were consumed, and no identity/signing/payment behavior was changed. The old duplicated safe-return function was consolidated into `domain/authentication.ts`; no prior MFA implementation was removed because this is a new capability.


### Homepage And MFA Setup Follow-Up (2026-10-27)

At this earlier release, the homepage followed one main reading order: welcome/search, featured news with optional cleared media beside the text, two supporting stories, then community and practical learning. The supporting aside and reserved-column CSS were deleted. This composition is superseded by the current local layout in EDITORIAL.md. Empty/loading/error distinctions and the compact participation invitation remain. Backend image tracing found no fresh individually approved image to publish; no substitute image was generated. See Backend/docs/NEWS.md.

Security initially presents status and Set Up Authenticator App. The backend chooses direct enrollment or confirmation. A server-bound setup intent plus qualifying recent proof resumes setup after confirmation; URL parameters alone never qualify. Passwordless members without fresh Google auth_time use the owner-approved account-bound provider check followed by a short-lived emailed code. This is first-party confirmation, not a claim that a provider chooser reauthenticated the user. Codes are entered only against the server-returned confirmation ID. Expiry, rejection and cancellation leave retry paths; account switching clears transient inputs. Existing-factor replacement, disabling and recovery-code regeneration keep their additional factor check.

Technical checks use isolated React/API/Mongo tests. No browser visual audit, owner enrollment, real provider login, real confirmation email, or user-journey certification was performed. Exact commit/deployment receipts and HTTP checks are recorded in ignored artifacts/homepage-mfa-entry-release.json. That release left historical signed documents and Didit/Discord/payment behavior unchanged.

Follow-up checks passed: 160 frontend tests across 24 files, TypeScript/Worker checks and production build, plus 16 local static-worker route/header checks. Independent security review cleared the final setup/confirmation UI. Deployment is verified separately; its exact receipt is recorded at release.


### MFA Spacing Correction (2026-10-27)

Provider confirmation and Cancel Setup were rendered in separate action groups, so the shared action gap could not separate them. Confirmation submits, provider links and cancellation now share one wrapping `.actions` row. Password/email buttons retain native form association through their explicit form IDs, with the existing submit handlers and validation unchanged. The shared `.button` height/alignment and `.panel` desktop/mobile padding remain authoritative.

A reusable `.form-stack` supplies vertical spacing for initial status, confirmation, QR/manual-key setup, code forms, recovery-code display, enabled-state management, cancellation, sign-in and errors. It resets conflicting child margins; the old MFA panel/QR/recovery margins, action-margin workaround and duplicate wrapping rule are deleted. No authentication, authorization, recovery, API or backend behavior is changed. Existing isolated Security tests, full frontend tests, type checks and production build are the technical checks; no browser visual audit or appearance approval is claimed. Exact release state is recorded in ignored `artifacts/mfa-spacing-release.json`.

### Entire-Site Spacing Pass (2026-10-27)

Code review covered the full route tree, 67 TSX modules, and all imported stylesheets. [ROUTES.md](ROUTES.md) records every route family, nested destination, conditional state and reusable component as changed or already consistent based on implementation. No browser, screenshot, visual acceptance or user-journey certification was performed; the owner explicitly requested code inspection and technical checks only.

The common causes were non-wrapping action/metadata rows, fixed-width field/card tracks, child margins added on top of parent gaps, negative/manual offsets, and viewport breakpoints that ignored the desktop navigation rail. Shared spacing tokens now drive panels, actions and vertical stacks. Forms adopt the existing form-stack pattern; content-stack supplies article/header rhythm. Available-width grids and main-content container queries correct remaining editor, directory, detail, Marketplace and management layouts. FilterPanel's React modal breakpoint is preserved so no filters become inaccessible.

Resource details now group title/introduction/actions/byline in one header stack. Back to Learning has explicit inset/separation; Save Resource has a gap before the byline border; the old byline 38px margin and first heading 32px margin no longer accumulate. Resource body sections and sidebar controls use consistent gaps. At that release, authentication/MFA, identity, Discord, agreement, error and recovery markup inherited shared spacing without changing state or handlers. Messages retain scrollable history without conflicting tall minimum heights. Long labels/notifications/errors wrap; tables keep their own scrolling.

That spacing release left homepage markup and home.css unchanged, including its then-current 40rem blocks and 64px center gutter. The 2026-10-28 local redesign removes those layout constraints. The earlier pass preserved fonts, colors, branding, content, navigation, permissions and commercial rules, and removed superseded breakpoint/offset rules, old mock software-preview CSS (ProjectMedia uses actual media/evidence), unused preference-table cell rules and empty CSS rules. No records or dependencies were removed.

Checks: frontend and Worker type checks, production build and all 229 existing tests across 30 files passed. Technical source checks and HTTP/asset release receipt are recorded in artifacts/site-spacing-technical.json and artifacts/site-spacing-release.json. Build retains the existing large-chunk advisory. These checks do not establish rendered appearance. No production mutations or human identity/signing/payment actions were performed.

### Seller Onboarding Field-to-Action Spacing Follow-Up (2026-10-28, Local Only)

The Country control was inside `.form-grid`, whose field margins are intentionally zero. Its containing panel had no vertical stack, so its next `.actions` row received no separation. Shared form/action-owner rules now recognize rendered fields or field rows/grids followed by action groups or standalone form actions. Matching panels, forms, fieldsets and open dialogs use a16px single-column grid gap and reset competing direct-child block margins. Conditional notices are spaced by the same parent gap. Existing panel/dialog padding remains authoritative; `.actions` retains wrapping with12px row/16px column gaps and centered alignment. Standalone buttons keep natural widths. Closed dialogs remain hidden.

Source inspection covered67 TSX modules,47 field-to-action owners in22 modules, and corresponding shared/Marketplace/conditional styles. This includes seller country/onboarding, extra slots, seller setup/releases/support, account/demo controls, portfolio publishing, administrative financial decisions, recruitment/project forms, saved searches, identity/agreement and report dialogs. No multi-column form owner was overridden in the inspected matches. Existing Security/MFA stacks and conditional controls were reviewed against the same shared rules. Details: ignored `artifacts/field-action-inventory.json`.

No screen-specific spacer, fixed height, individual-button margin, duplicate layout markup or payment/authentication logic was added. Frontend and Worker type checks and production build pass (`artifacts/seller-spacing-build.log`); the existing large-chunk advisory remains. No browser visual audit, screenshot, layout measurement or appearance approval was performed. Payment tests were not restarted for this CSS-only change. Local commit only under the current sandbox task; no push or deployment.


## Local Sequential Editor Repair

Portfolio editing derives availability from selected owned work and the existing presentation/publication requirements. Arrange Work cannot be opened with no selected work; Review & Publish requires valid preceding content. Restored stages are clamped against current sources, draft saving does not confer completion, and later draft data is retained when earlier fields invalidate it. Project editing applies the existing recruitment checklist by stage to tabs, URLs, Continue and persisted resume; the backend rejects invalid advancement and independently preserves final publication permissions. Pending saves disable editing and server results determine advancement.

The audited ordered workflows are Portfolio (Choose Work/Presentation/Arrange/Review), Project (its existing preparation/recruitment stages), Course (Details/Lessons/Assessments/Pricing/Preview), required Account Setup (including applicable seller prerequisites), and Alloy Hub creation (existing guarded type/details/joining/visibility/review). Marketplace product/storefront editors are continuous forms with existing release/publication prerequisites, not newly invented tab wizards. Existing MFA, provider identity and signature transitions retain their authoritative evidence checks. These are source audits; no runtime/browser verification is claimed after the owner's stop instruction.

The shared resource loader now tags results/errors/loading with the route resource key and account. People and Projects reuse Discovery, so a navigation render previously could pass retained Profile rows to ProjectCard before an effect cleared them. Their missing project categories caused the reported length exception. Mismatched rows are now unavailable synchronously while the correct resource loads; same-resource background refresh retains usable content. No placeholder Project arrays or silent contract fallback was added.

## Frontend Presentation Consistency

Field labels use the shared 14px token and supporting field text uses 12px, including narrow layouts. Explicit form/content stacks own their gaps; adding fields or actions no longer changes a parent layout through a generic structural selector. Shared taxonomy controls use semantic category groups and wrapped checkbox labels. Editor lists flow with the page; discovery filters alone keep bounded scrolling.

Foundry's home heading states its existing purpose. Alloy uses direct destination headings, subdued context labels and Title Case without changing user content, approved marks, the Flux image or message-action icons. Course discard/reload confirmations reuse the existing shared dialog, keep failures actionable, and retain current text when a reload fails. The notification pending label uses a valid UTF-8 ellipsis.

These presentation changes received source review. No new test execution or browser/visual acceptance is claimed; the owner requested that testing stop. Production builds are release compilation, not interaction verification.

## Upload Manager and My Files

Foundry exposes My Files in Workspace and the account menu; Alloy exposes it in its application rail. Uploads reopens the shared queue. Each row shows its real transfer, finalization/processing state and original destination, with Cancel, Retry/Check Status, Cancel All and Clear Completed. Closing or internal navigation keeps the queue running; clearing completed rows does not delete files. The queue is memory-only and does not survive a full browser reload.

My Files provides owner-scoped folder navigation/breadcrumbs, New Folder, multi-file upload/drop, search, stable paginated sorting, list/grid views, selection/bulk organization, rename/move/star, Recent, Bin/Restore, supported previews and authorized downloads. Generic existing-file pickers reuse IDs in message and editor attachments. Course and Marketplace uploads retain their source-specific validation and ownership rules. Before Bin/permanent deletion, safe use descriptions explain retention. Referenced files cannot be permanently deleted; folders must be empty before permanent deletion. Historical Marketplace files without an explicit uploader remain excluded.

Implementation/source review only for this change. No local tests, builds, browser journeys, screenshots, benchmarks or QA were executed at the owner's direction; prior evidence does not verify these interactions.

### Upload Entry Points and Hub Navigation

Upload entry points now use the exact label **Upload File(s)** and open the shared manager before device selection. The manager owns Browse/drop, destination restrictions and single/multiple selection; origin fields no longer expose native file inputs. Queue reopen remains available in My Files and Alloy's rail, while Uploads was removed from the account dropdown. Closing or leaving a picker drops its selection callback without cancelling queued transfers. Selection handoff is awaitable, keeps failures visible and prevents silently discarded additional batches.

The Hub switcher is only in the far-left Alloy rail. The adjacent panel follows the selected Hub and shows that Hub's context, Briefing, Workbench and Rooms. Messages show People/conversations there. Hub pagination and Explore Hubs remain in the rail. This change has source inspection only; no local executable checks or browser verification were performed.
