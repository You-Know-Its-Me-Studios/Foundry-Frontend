# Foundry User Journeys

This is the current implementation and acceptance checklist for the UX correction. Read it with PRODUCT-STATUS.md. Earlier release notes are historical, not a list of current limitations. Tests use isolated MongoDB databases and captured outbound email; no fictional production activity is added.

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

Core: /workspace, /workspace/messages/:conversationId?, /workspace/notifications, /workspace/saved, /workspace/settings, /workspace/account, /workspace/notifications/preferences.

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
- npm run test:discord: identity/Discord regression checks use fake provider evidence and isolated identities; no government ID or real signature is submitted. The adverse-result test waits for persisted provider reconciliation before testing focus refresh.

No lint script is configured. The production build retains its existing large-chunk warning; compilation succeeds. No live charges, refunds, identity submissions, signatures, marketing mail or production activity fixtures are used.

## Browser Evidence

Frontend/artifacts/ux/before contains the original fresh dashboard at 375, 768, 1280 and 1440 and original setup screens. Frontend/artifacts/ux/after contains the revised core, onboarding/profile, private drafts, saved resources, preferences, Learning, storefront, public information and guide screens. Important screens were opened and examined, not merely captured. Other populated evidence is in artifacts/live-ux/local, artifacts/learning/screenshots, artifacts/marketplace/screenshots and artifacts/didit/local.

Reviewed sizes: 375, 768, 1280, 1440. Checks include actual loaded fonts, wrapping/overflow, mobile menus/filter dialog, keyboard activation/Escape/focus return, card actions, policy navigation and form readability. A staff product-row overflow was found and corrected. Browser tests assert document width and collect page errors.

Production smoke evidence is generated after release at Frontend/artifacts/ux/production-verification.json and Frontend/artifacts/ux/production. It records actual public routes, network failures, loaded asset names and provider revisions. If that file is absent or reports failure, live deployment has not been verified. Authenticated production mutations are not performed: account-role journeys are verified against isolated real Express/Mongo instances. Provider test adapters do not establish live payment, ID-verification or email delivery.

## Remaining Activation and Review

See PRODUCT-STATUS.md for scanner and Stripe/tax activation, human identity/signature acceptance and hosting uptime decisions. None is changed or disguised as successful by this UX release. Stored agreement contents, signatures, versions/hashes, Discord screening/role requirements and payment mode are untouched. Policy changes here are presentation headings/section placement only. The separate game-focused marketplace remains excluded.

## Discord Account State Correction — 2026-10-26

See [Discord Account States](DISCORD-ACCOUNT-STATES.md). This follow-up changes account presentation and automatic refresh, not identity/signature requirements or role eligibility. Current acceptance, historical receipts, document availability, and observed Discord roles are separate. Browser acceptance includes invalid/unavailable states and recovery; no real identity submission or signature is performed for the owner.

## Persistent Account Navigation — 2026-10-26

The shared `src/app/AccountLayout.tsx` route layout keeps these destinations visible above their content: Profile & Privacy, Account & Sign-In, Notification Preferences, Billing & Introductions, and Portfolio Publishing. This supersedes the earlier collapsible Profile & Account menu. There is no duplicate section heading or disclosure arrow. Links wrap on mobile and retain their orange active state and visible keyboard focus. The workspace section remains Profile & Account throughout the five destinations.

Existing URLs are unchanged. Profile Sections and their query parameters remain within Profile & Privacy; legacy `tab=preferences` and `tab=account` destinations still work. Authentication, portfolio eligibility, profile publication and unsaved-change protection are unchanged. The shared navigation remains mounted when switching account pages. No backend, identity, agreement or payment behavior changes.

Local acceptance uses installed Chrome with the real frontend, Express and an isolated MongoDB test database. `tests/ux/account-navigation.spec.ts` passes five journeys: every main tab and all five Profile subtabs at 375, 768, 1280 and 1440 pixels, plus keyboard activation, retained unsaved edits, saving and the portfolio prerequisite/return path. It checks direct navigation, reloads, browser back/forward, active links, content headings, absence of Profile subtabs elsewhere, document overflow and browser exceptions. All 12 existing UX/onboarding/publication browser journeys also pass, including invalid inputs, server/network/conflict recovery and persisted audience enforcement. No production accounts or activity were created.

Checks: `npm run typecheck`; `npm test` (109); `npm run build`; `npm run test:worker` (16). The build's existing large-chunk warning remains. Screenshots are under `artifacts/account-navigation/before` and `artifacts/account-navigation/after`; each main destination and Profile subtab has an after capture at all four widths. Desktop/mobile main destinations and Profile subtabs, plus tablet and intermediate desktop layouts, were opened and visually inspected.

Release evidence is recorded after deployment in `artifacts/account-navigation/production-verification.json`. Authenticated journeys above use isolated accounts; a production sign-in is not fabricated or borrowed from the owner. Production smoke checks distinguish deployed assets and protected-route delivery from authenticated local acceptance.

## Account Corrections and Navigation Follow-Up (2026-10-26)

Current release candidate preserves Preview Profile and its validation/recovery behavior, following the owner's latest decision. The simpler openness selections, direct discipline/project-interest selectors, centralized account identity flow, linked full agreements, immutable signatures and policy-revision notices are implemented and locally verified. Independent security/migration review cleared the revision and consent changes.

The broad visual sweep was stopped at the owner's request to release the completed changes. Frontend/artifacts/visual/before contains 207 rendered route/state combinations at 1440, 768 and 375 pixels and true Chromium 200% zoom at 1280 pixels. This is baseline evidence, not a claim that the whole-site manual pass is complete. Public and account mobile captures were inspected; checkbox alignment, account heading gaps, action wrapping and seller-agreement section spacing were corrected.

| Latest Requirement | Reconciled Status | Remaining Verification / Work |
| --- | --- | --- |
| Preserve main navigation, design, Preview Profile and service requirements | Existing behavior retained | Recheck after follow-up changes |
| Workspace creation context, return paths and Home cards | Outstanding | Editors, active navigation and first-use actions |
| Profile visibility shortcut | Outstanding | Link existing privacy settings |
| Header notification quick view | Outstanding | Shared read state, keyboard and dismissal |
| Bookmarks, saved searches, alerts and following | Outstanding | Preserve records, move entry points, correct alert context |
| Unique normalized display names and handles | Partial: handle uniqueness exists | Inventory collisions, both constraints, concurrent writes and advisory availability |
| Direct disciplines and simple openness | Implemented; local browser verified | New skills/tools/AI preference tag controls and migration outstanding |
| External/hosted portfolios and separate case studies | Existing publishing foundation | Guided resumable integration outstanding; preserve entitlements |
| Experience wrappers and account spacing | Implemented; local screenshots | Remaining directory/card/detail/resource refinements outstanding |
| Obsolete implementation cleanup | Completed for removed openness and duplicate identity controls | Repeat consumer tracing for subsequent replacements |
| Complete new browser matrix | Outstanding | Isolated fresh/established accounts, failures, persistence and responsive checks |
| Release | Pending | Record exact commits and deployed revisions; do not infer deployment from local checks |
