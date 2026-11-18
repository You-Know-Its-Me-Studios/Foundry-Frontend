# Foundry and Alloy visual coverage

Correction reference: fetched `main` at `46ce80a143fd6b5a0842a688fdeb7efb596f8ef1` on November 8, 2026. Its parent `f0809c09fc70ec1d17a62b231953dafbdf9a473b` is the earlier design baseline, not a reset target. The existing warm palette, Plex type, routes, permissions and commercial behavior remain authoritative.

**Evidence interpretation:** the original route tables below are a source inventory, not proof of complete visual or interaction verification. Their historical “Implemented” column must not be read as verified success in every state. The November 8 corrective record at the end separates code, rendered output, interactions and remaining limitations. Earlier claims of a continuous Foundry transcript and a Flux usage ledger were unsupported in the reviewed commit; those implementations were added in this correction.

## Design ownership

- `styles.css` owns the canonical warm/ink/copper palette, semantic roles, Plex family, spacing and shared size tokens. `foundry-theme.css` owns shared control and state treatments, without local page geometry.
- `foundry-layout.css`, `PageFrame` and `page-frame.css` own bounded page families. Feature styles own their local grid, headings and scroll regions.
- Alloy retains its viewport, density, text-size and reduced-motion machinery. Its feature tokens alias this family. Top-layer dialogs and shared account pages receive the application context explicitly.
- Public and custom-host portfolios use the same work-led presentation. Custom-host media is delivered through an anonymous publication-checked Worker boundary, without session bootstrap.
- SSR reuses the public React components and embedded Plex fonts.

## Foundry registered routes

All entries below receive the family and shared-state treatment. “Implemented” describes source, not a claim that every account/provider state was exercised live. Dynamic identifiers stand for the actual service records; no production records were invented. Aliases retain the target presentation.

| Route                                                    | Family       | Registered presentation                                   | Implementation |
| -------------------------------------------------------- | ------------ | --------------------------------------------------------- | -------------- |
| `/alloy/onboarding`                                      | public       | RequiredOnboarding                                        | Implemented    |
| `/alloy/*`                                               | public       | OnboardingGate › AlloyRoute                               | Implemented    |
| `/`                                                      | public       | Home                                                      | Implemented    |
| `/news`                                                  | discovery    | News                                                      | Implemented    |
| `/projects`                                              | discovery    | Discovery                                                 | Implemented    |
| `/people`                                                | discovery    | Discovery                                                 | Implemented    |
| `/marketplace/seller-agreement`                          | reading      | SellerAgreement                                           | Implemented    |
| `/projects/new`                                          | editor       | DeferredView › ProjectEditor                              | Implemented    |
| `/projects/:projectId/edit`                              | editor       | DeferredView › ProjectEditor                              | Implemented    |
| `/projects/:projectId`                                   | detail       | ProjectDetail                                             | Implemented    |
| `/projects/:projectId/roles/:roleId`                     | detail       | RoleDetail                                                | Implemented    |
| `/people/:personId`                                      | detail       | PersonDetail                                              | Implemented    |
| `/learning`                                              | discovery    | LearningHome                                              | Implemented    |
| `/learning/courses`                                      | discovery    | CourseCatalog                                             | Implemented    |
| `/learning/courses/:courseId`                            | detail       | CourseOverview                                            | Implemented    |
| `/learning/courses/:courseId/lessons/:lessonId`          | reading      | CourseReader                                              | Implemented    |
| `/learning/courses/:courseId/tests/:testId`              | detail       | CourseReader                                              | Implemented    |
| `/learning/resources`                                    | discovery    | Learning                                                  | Implemented    |
| `/learning/sessions`                                     | discovery    | Learning                                                  | Implemented    |
| `/learning/challenges`                                   | discovery    | Learning                                                  | Implemented    |
| `/learning/sessions/:id`                                 | detail       | CommunityDetail                                           | Implemented    |
| `/learning/tools`                                        | detail       | Navigate                                                  | Implemented    |
| `/marketplace`                                           | discovery    | Marketplace                                               | Implemented    |
| `/marketplace/sell`                                      | detail       | StartSelling                                              | Implemented    |
| `/marketplace/products/:id`                              | detail       | MarketplaceProduct                                        | Implemented    |
| `/stores/:id`                                            | discovery    | MarketplaceStore                                          | Implemented    |
| `/marketplace/cart`                                      | detail       | RequireSession › MarketplaceCart                          | Implemented    |
| `/workspace/marketplace/products/:id/preview`            | detail       | RequireSession › MarketplaceProduct                       | Implemented    |
| `/learning/start/:path`                                  | detail       | LearningStart                                             | Implemented    |
| `/learning/:id`                                          | detail       | CommunityDetail                                           | Implemented    |
| `/products/:id`                                          | public       | LegacyProduct                                             | Implemented    |
| `/crews`                                                 | discovery    | Learning                                                  | Implemented    |
| `/crews/:id`                                             | detail       | CommunityDetail                                           | Implemented    |
| `/community/:kind/:id`                                   | detail       | ExistingCommunityRoute                                    | Implemented    |
| `/portfolio/:personId`                                   | reading      | PublicPortfolio                                           | Implemented    |
| `/pricing`                                               | public       | Pricing                                                   | Implemented    |
| `/administration`                                        | operational  | RequireSession › DeferredView › Administration            | Implemented    |
| `/administration/marketplace`                            | operational  | RequireSession › DeferredView › MarketplaceAdministration | Implemented    |
| `/help`                                                  | reading      | Help                                                      | Implemented    |
| `/sign-in`                                               | public       | SignIn                                                    | Implemented    |
| `/sign-in/mfa`                                           | public       | MfaChallenge                                              | Implemented    |
| `/register`                                              | public       | SignIn                                                    | Implemented    |
| `/onboarding`                                            | public       | Onboarding › RequiredOnboarding                           | Implemented    |
| `/preview`                                               | public       | Preview                                                   | Implemented    |
| `/verify-email`                                          | public       | EmailVerification                                         | Implemented    |
| `/forgot-password`                                       | public       | PasswordRecovery                                          | Implemented    |
| `/reset-password`                                        | public       | PasswordRecovery                                          | Implemented    |
| `/workspace`                                             | operational  | Dashboard                                                 | Implemented    |
| `/workspace/projects`                                    | operational  | WorkspaceProjects                                         | Implemented    |
| `/workspace/recruitment`                                 | operational  | Recruitment                                               | Implemented    |
| `/workspace/shortlists`                                  | operational  | Shortlists                                                | Implemented    |
| `/workspace/templates`                                   | operational  | Templates                                                 | Implemented    |
| `/workspace/recruitment/conversations/:id`               | conversation | FoundryConversation                                       | Implemented    |
| `/workspace/collaboration-history`                       | operational  | CollaborationHistory                                      | Implemented    |
| `/workspace/applications/:applicationId`                 | operational  | ApplicationDetail                                         | Implemented    |
| `/workspace/invitations/:invitationId`                   | operational  | InvitationDetail                                          | Implemented    |
| `/workspace/offers/:offerId`                             | operational  | OfferDetail                                               | Implemented    |
| `/workspace/saved`                                       | operational  | Saved                                                     | Implemented    |
| `/workspace/following`                                   | operational  | ManageFollowing                                           | Implemented    |
| `/workspace/searches`                                    | operational  | PageHead › SavedSearchList                                | Implemented    |
| `/workspace/updates`                                     | operational  | Following                                                 | Implemented    |
| `/workspace/notifications`                               | operational  | Notifications                                             | Implemented    |
| `/workspace/files`                                       | operational  | MyFiles                                                   | Implemented    |
| `/workspace/settings`                                    | editor       | Settings                                                  | Implemented    |
| `/workspace/account`                                     | operational  | AccountSettings                                           | Implemented    |
| `/workspace/agreements`                                  | operational  | Agreements                                                | Implemented    |
| `/workspace/security`                                    | operational  | Security                                                  | Implemented    |
| `/workspace/notifications/preferences`                   | operational  | NotificationPreferences                                   | Implemented    |
| `/workspace/billing`                                     | operational  | Billing                                                   | Implemented    |
| `/workspace/publishing`                                  | operational  | Publishing                                                | Implemented    |
| `/workspace/portfolio/:id`                               | editor       | PortfolioWizard                                           | Implemented    |
| `/workspace/learning`                                    | operational  | WorkHub                                                   | Implemented    |
| `/workspace/learning/courses`                            | operational  | CourseLibrary                                             | Implemented    |
| `/workspace/courses`                                     | operational  | CourseCatalog                                             | Implemented    |
| `/workspace/courses/:courseId`                           | operational  | DeferredView › CourseManage                               | Implemented    |
| `/workspace/courses/:courseId/dashboard`                 | operational  | DeferredView › CourseDashboard                            | Implemented    |
| `/workspace/courses/:courseId/edit`                      | editor       | DeferredView › CourseEditor                               | Implemented    |
| `/workspace/courses/:courseId/preview`                   | detail       | CourseOverview                                            | Implemented    |
| `/workspace/courses/:courseId/preview/lessons/:lessonId` | reading      | CourseReader                                              | Implemented    |
| `/workspace/courses/:courseId/preview/tests/:testId`     | operational  | CourseReader                                              | Implemented    |
| `/workspace/creator`                                     | operational  | WorkHub                                                   | Implemented    |
| `/workspace/teams`                                       | operational  | WorkHub                                                   | Implemented    |
| `/workspace/storefront`                                  | operational  | DeferredView › MarketplaceStudio                          | Implemented    |
| `/workspace/marketplace/products/:id`                    | editor       | DeferredView › MarketplaceEditor                          | Implemented    |
| `/workspace/library`                                     | operational  | DeferredView › MarketplaceLibrary                         | Implemented    |
| `/workspace/marketplace-support`                         | operational  | DeferredView › MarketplaceSupport                         | Implemented    |
| `/workspace/editor/:kind/:id`                            | editor       | ExistingEditorRoute                                       | Implemented    |
| `/workspace/compare`                                     | operational  | OpportunityComparison                                     | Implemented    |
| `/workspace/analytics`                                   | operational  | MembershipAnalytics                                       | Implemented    |
| `/manage/:projectId/:tab?`                               | operational  | Manage                                                    | Implemented    |
| `/moderation`                                            | operational  | Moderation                                                | Implemented    |
| `/moderation/courses`                                    | operational  | RequireSession › DeferredView › CourseModeration          | Implemented    |
| `/moderation/courses/:courseId`                          | operational  | RequireSession › DeferredView › CourseModeration          | Implemented    |
| `/*`                                                     | public       | Unavailable                                               | Implemented    |
| `/how-it-works`                                          | public       | Information                                               | Implemented    |
| `/about`                                                 | reading      | Information                                               | Implemented    |
| `/guidelines`                                            | reading      | Information                                               | Implemented    |
| `/terms`                                                 | reading      | Information                                               | Implemented    |
| `/privacy`                                               | reading      | Information                                               | Implemented    |
| `/commercial-access-agreement`                           | reading      | Information                                               | Implemented    |
| `/identity/complete`                                     | public       | IdentityComplete                                          | Implemented    |

## Alloy route and context inventory

The production Alloy host and `/alloy/*` compatibility paths share these components. The router's host-aware links and authentication destinations are retained.

| Route / context                                  | Family       | Presentation / states                                                             | Implementation                           |
| ------------------------------------------------ | ------------ | --------------------------------------------------------------------------------- | ---------------------------------------- |
| `/`                                              | operational  | Home Base: Radar, invitations, requests, next steps, Hubs and recent work         | Implemented                              |
| `/messages`                                      | operational  | Conversations, requests tab, invitations, empty and unavailable                   | Implemented                              |
| `/messages/new`                                  | editor       | People/Flux recipient selection and start operation                               | Implemented                              |
| `/messages/:id`                                  | conversation | DM, group, Hub room, support and Flux; transcript and stable composer             | Implemented                              |
| `/messages/:id?thread=…&message=…`               | conversation | Focused thread/message navigation and return                                      | Implemented                              |
| `/messages/:id?panel=pins`, `members`, `menu`, `request` | conversation | Anchors, people, permissions, settings and requests | Implemented |
| `/messages/:id?workbench=1`                      | operational  | Conversation Workbench shelf                                                      | Implemented                              |
| `/messages/:id?artifact=…&iteration=…&compare=…` | conversation | Image/text/code/file viewer, observations, iterations and comparison              | Implemented                              |
| `/messages/:id?uploadWork=image`, `text`, `code`, `file` | editor | Contribution creation; version=new for iteration creation | Implemented |
| `/people`                                        | discovery    | People/system assistants, search, profile/message destinations                    | Implemented                              |
| `/communities`                                   | discovery    | Explore/joined, search, type/joining filters                                      | Implemented                              |
| `/communities/new`                               | editor       | Type, details, joining, visibility, review; creation recovery                     | Implemented                              |
| `/communities/:id`                               | operational  | Member/nonmember/request/invite/open/access states                                | Implemented                              |
| `/communities/:id?view=overview`                 | operational  | Briefing: blockers, current work, catch-up, discussions, decisions                | Implemented                              |
| `/communities/:id?view=work`                     | operational  | Workbench search, room filter and contributions                                   | Implemented                              |
| `/communities/:id?view=board`                    | operational  | Four-column Board, filters, templates, pagination and moves                       | Implemented                              |
| `/communities/:id?view=board&task=…`             | editor       | Task drawer, sources/people pickers, conflict and unsaved guards                  | Implemented                              |
| `/communities/:id/settings/:section?`            | operational  | Appearance, members, roles, invitations, rooms, ownership                         | Implemented                              |
| `/invites/:id`                                   | detail       | Invitation, expiry, acceptance, unavailable and permission states                 | Implemented                              |
| `/search`                                        | discovery    | Global/message scope, category results and query guidance                         | Implemented                              |
| `/flux`                                          | operational  | Usage & Billing ledger; chat remains in conversations                             | Implemented                              |
| `/settings`                                      | operational  | Text size, spacing, reduced motion, autosave and preview                          | Implemented                              |
| `/settings/notifications`                        | operational  | Channels, browser/device preferences, Hub overrides                               | Implemented                              |
| `/settings/communication`                        | operational  | Requests, profile visibility and blocked people                                   | Implemented                              |
| `/settings/account`, `/settings/security`, `/settings/agreements` | operational | Shared account views outside the membership shell, with saved appearance | Implemented |
| `/templates`, `/analytics` | operational | Shared membership tools in Alloy density | Implemented |
| `/files`                                         | operational  | Shared file management with Alloy horizontal navigation                           | Implemented                              |
| `/live`                                          | operational  | Honest unavailable state and return destinations                                  | Implemented                              |
| `/*`                                             | operational  | Unavailable route and Home Base action                                            | Implemented                              |
| `Restricted membership shell`                    | operational  | Entitlement guidance, permitted conversations/boards/Flux; no permission widening | Implemented                              |

## Query, tab and non-route coverage

| Surface owner          | Included views and states                                                                                                                                                                                         | Treatment                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Discovery / Browse     | Query, sort, filters, chips, count, saved search, empty collection vs search, sparse results, paging, mobile drawer                                                                                               | Bounded media cards; 56px people portrait/column; quiet utilities                                   |
| Details                | Project overview/evidence/roles/updates/team, hashes, role application, person invite/self/anonymous, previews/unavailable                                                                                        | Identity and action summary before long detail; logical mobile DOM order                            |
| Marketplace            | Catalog, gallery/reviews/releases, store Products/About/policies, per-seller cart/checkout, access/play/download/expiry                                                                                           | White media surrounds, bounded purchase column and unified dialogs                                  |
| Seller tools           | Setup, products, team, payments/plan, payouts, sales/discounts, transactions; six editor stages and releases/files                                                                                                | Compact operational records, focused editor/forms, truthful financial states                        |
| Learning               | Course/resource/session/challenge/review/Hub directories, overview, reader outline, quiz/test, guided entry and personal activity                                                                                 | Discovery cards, early work preview, bounded reading and focused assessments                        |
| Course authoring       | Lessons/Course Page/Publish, outline, assessment/files/media, previews, dashboard tests/problems/submissions, moderation                                                                                          | Stable object/editor structure; source save/recovery/conflict behaviors retained                    |
| Workspace              | Attention, follow-ups, projects, learning, notifications, ownership, creator activity and privacy                                                                                                                 | Current work first; import remains within project creation; optional starts subordinate             |
| Recruitment            | Application/invitation/offer collections and details, editing/decisions, conversation/history, revision/expiry                                                                                                    | Aligned operational records, clear decision and continuous transcript                               |
| Collections            | Shortlists/three-person comparison/private notes, organizer folders/notes/follow-ups, saved items/searches/following                                                                                              | Existing work leads; compact Add/Manage utilities; selected-item editing retained                   |
| Editors                | Project stages/import/preview, profile sections, community kinds/aliases, templates, portfolio wizard/publishing                                                                                                  | Bounded editing columns, local section navigation, existing save/publish guards                     |
| Account                | Connected accounts, password/email, MFA/identity, agreements, notification matrix, billing history/plan/balance/payouts                                                                                           | Focused groups; password confirmation with its action; plan summary above history                   |
| Administration         | Business activity/content/orders/bids/inventory/campaigns/sponsorships/reports/audit; marketplace/moderation                                                                                               | One primary rail; local record tabs                                      |
| Files / uploads        | Foundry sidebar / Alloy horizontal views; folders/recent/starred/bin, search/sort/grid/list, inspector, preview/move/rename/delete/restore, picker, queue/recovery                                                | Shared neutral tables, compact toolbars and top-layer dialogs; existing narrow inert/focus behavior |
| Authentication / setup | Registration/sign-in/MFA/email/recovery; Foundry modal, Alloy stepper and identity phone handoff                                                                                                            | Narrow forms; preserved conditional steps, provider confirmation, labels and draft state            |
| Contextual surfaces    | Menus, popovers, selectors, invitation/export/work-sample/checkout dialogs, course conflicts, Alloy anchors/reactions/emoji/slash commands/requests/member pickers/ownership, task and file drawers               | Shared copper/neutral controls, readable portals, native dismissal/focus and semantic errors        |
| Alternate hosts        | Admin auth/permissions/unavailable, custom portfolios, identity completion                                                                                         | Explicit host presentation; no dark fallback or session bootstrap for custom portfolios             |
| Shared feedback        | Initial/background loading, retained data after failure, empty/search/unavailable/permission/membership, unsaved/saving/saved/failed/conflict, draft/published/historical, uploads and provider pending/confirmed | Existing distinct labels/actions retained and restyled; no fabricated success                       |

## Historical verification record from the reviewed redesign

- Production build includes TypeScript app/Worker checks and Vite. The production build passed, including the app and Worker type checks; Vite retains its existing large-chunk warning.
- Existing full unit suite: unchanged task-start revision had 99 failing and 480 passing assertions. The redesigned tree's comparison run had 98 failing and 481 passing assertions; every remaining failed assertion title also appeared in the unchanged run. Existing environment/import/fixture failures are not represented as passes.
- Public Foundry: five widths (1440, 1280, 900, 390, 360), public/navigation/auth/discovery states checked. Authenticated isolated-fixture workspace/account/collections/seller/course/file families checked at desktop/mobile.
- People cards: eight visible synthetic fixture records at all five widths; avatar and reserved column each measured 56px, no page overflow. Save Search dialog Escape dismissal and focus return passed.
- Authenticated local Alloy: 50 route/viewport checks across Home Base, messages, people, Hubs, settings, shared account/security, files, Flux and search; no page overflow. An additional 45 contextual conversation/Workbench/Board views passed at these widths.
- Custom portfolio media: selected-work authorization, withdrawal, credential-free forwarding and external-target rejection covered by focused Worker-boundary tests.
- Independent source review identified and resolved unreadable Alloy authentication/dialog token overrides, custom-host media delivery boundaries and intermediate-width action columns.
- Limitations: local fixtures do not establish production payments, identity-provider completion, privileged administrator decisions, every media format, or every authenticated conditional state. No real purchase, customer message, entitlement bypass or production deletion was used. The old comprehensive Alloy fixture currently cannot finish its attachment inspection; contextual text/Board checks use real authenticated local API-created records instead.

## Alternate host registrations

| Host              | Registered views                                                                                                                         | Presentation                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Alloy             | `/`, `/onboarding`, shared authentication routes, normal Alloy routes and intercepted account/security/agreements                        | Alloy wordmark, appearance-aware warm shell or focused account/setup surface       |
| Admin             | `/`, `/marketplace`, `/moderation`, `/moderation/courses`, `/moderation/courses/:courseId`, shared auth, unavailable fallback | One administrative rail, local area tabs and compact records                       |
| Custom portfolios | Session-free root and existing destination redirects; `/portfolio-media/:id` and attachment download                                     | Work-led portfolio, selected media, retry and unavailable states                   |

Final contextual browser run: 45 views at five widths passed page-overflow checks; narrow task drawers retained the inert Board. Saved appearance reached shared account pages. A real local composer send settled into the transcript; a controlled failed task save retained edits. These are local runtime observations, not production-provider certification.

Final checks: 93 local workerd HTTP cases passed, including custom-host attachment sandbox headers, environment-specific media, public SSR, protected shells, current host redirects and sitemap withdrawal. Chrome CSP/startup checks passed at desktop and mobile; unauthorized inline execution remained blocked. The HTTP fixture was updated to the current pricing/lesson contracts and the already implemented retired-generation 410 behavior. No sitemap behavior was changed.

Representative WCAG A/AA axe scans passed on People, Account & Sign-In and Help after correcting copper text contrast on tinted surfaces. Long-name/sparse-result checks passed with a 56px portrait, 12px gap, no collisions and card width at most 400px. Foundry/Alloy file inspector and image preview were exercised using an explicit local file-response fixture at 1280, 390 and 360px, including loaded pixels, Escape and focus return. Restricted membership was rendered with a denied-access response fixture at desktop/mobile; its real local membership read did not settle, so that run is not evidence of a successful live entitlement refresh.

Project and role detail views were checked at 1280, 390 and 360px with existing synthetic fixture records: no page overflow, action summaries before detailed content on narrow screens, and at most one actual application form. Project secondary facts remain in Project Details and the existing Team/Updates tabs. Role contribution, commitment and compensation precede its decision summary; the complete gated application remains below the brief and terms at its existing hash destination.

## November 8 corrective implementation and verification

All paths in the tables are relative to this frontend repository unless prefixed `Backend/`. Test fixtures are isolated entries under `tests/redesign-regressions`, never production imports. Browser evidence and raw logs are generated under ignored `artifacts/redesign-corrections`; the tests and inventory scripts are committed so observations can be reproduced. Virtual production hostnames in the host sweeps were intercepted to localhost and are **not live deployment checks**.

### F01–F14 acceptance record

| Requirement | Responsible implementation and implementation status | Visual verification | Interaction / state verification and evidence | Limits |
| --- | --- | --- | --- | --- |
| **F01 Project order** | `pages/Details.tsx`, `pages/foundry-details.css`: outer document flow owns identity/navigation; nested grid owns body/sidebar. Removed `display:contents` grid conflict. | Actual header/nav/body rectangles checked at 320, 360, 390, 430, 768, 800/801, 1000/1001, 1024, 1280, 1440 as covered by two suites. Long title/description and fallback containment inspected. | `layout.spec.ts`, `discovery-details.spec.ts`: identity before navigation before body; adjacent aligned desktop sidebar; mobile decision before long content; synthetic fixture tabs exercised. `project-1280.png`, `project-390.png`, `discovery/` screenshots inspected. | Historical isolated fixture and explicit HTTP fixture; not every production project. |
| **F02 Product stack** | `foundry-commerce.css`, `pages/MarketplaceProduct.tsx`: component-owned breakpoint resets both child row/column placement. Empty media has natural height instead of clipped aspect ratio. | One computed column through 1000px, two deliberate areas at 1001/1280px. 320–430px checked, long title/price/license label and media fallback inspected. | Both layout/discovery suites cover paid/free/owned/unavailable presentation, purchase area before details, no offscreen controls. | No real purchase, refund or provider operation. |
| **F03 Three contrast defects** | `alloy-shell.css`: copper checked track/white thumb, visible off/focus states; `workbench.css`: danger foreground on selected pale marker; `foundry-learning.css`: white ordered markers. | Browser-computed foreground/background contrast, not source-string checks: switch thumb/track >=3:1; selected plus and exercise numbers >=4.5:1. | `appearance-files.spec.ts`, `layout.spec.ts`, `discovery-details.spec.ts`: checked/off/focus/disabled semantics; ordered markers; mobile/coarse targets. | Disabled state remains disabled, not represented as enabled contrast certification. |
| **F04 Discovery evidence** | `components/ui.tsx`, browse CSS, models; `Backend/src/data/{catalog,summaries,access}.ts`: bounded real role titles and two authorized work titles. No media URL/body expansion or request-per-card. | Populated/sparse/compact cards, long names/roles, one/few results, 56px avatar and 12px gap inspected. | `discovery-details.test.tsx` and browser tests: filled/closed roles excluded, truthful interest/invite states, real skills/work anchors, explicit empty summary wins over stale full profile, synthetic-content labels/contact restrictions preserved. Backend Mongo tests prove audience/block/private relationship redaction. | Paired backend deployment required for live bulk summary fields. |
| **F05 Person hierarchy** | `Details.tsx`, `ProfileFeatures.tsx`, detail CSS: identity, nearby availability/contact, work, skills, biography and history in logical document flow. | Desktop and 360/390/768px; long biography, selected work and sparse states inspected. | Actual DOM and positions asserted; anonymous sign-in invite vs self-edit actions; availability unset remains truthful. | Not every permission combination against production. |
| **F06 Conversations** | New `FoundryTranscript.tsx` / CSS used by recruitment, support and collaboration history; quiet continuous ordered list, grouped author identity, timestamps, attachments, subordinate automated events. Versions remain accessible. | Desktop/mobile transcripts inspected for each type; long unbroken text wraps. No message `article.panel` dependence. | `collections.spec.ts`: chronological history, authorized batched participant lookup/retry, failed draft retention, pending fields, send idempotency, reply from older page refreshes latest cache, refresh does not jump older reading position, deleted attachments hidden, versions/history paging accessible. | Intercepted local sends prove presentation against contracts, not live transport. No OS on-screen keyboard or real customer send. |
| **F07 Templates** | `MembershipWorkspace.tsx`, `collection-editors.css`: compact selected library and directly associated editor; mobile selected view/return; dirty navigation guard; server-normalized saves; failed delete stays open. | 1280/390px library/editor and selected state inspected in Foundry/Alloy wrappers. | Create/edit/save/reload/cancel/delete failure/retry, retained draft, pending freeze, dirty-route confirmation and focus return verified in `collections.spec.ts`; existing field editor types remain. | Detailed browser journey uses role templates; all type fields/pagination retained by source review, not every type combination exercised. |
| **F08 Contextual notes** | `CandidateNote` inline under each candidate; revision captured when editing starts, failed/conflicting drafts retained, explicit reload, focus returned to that candidate. | Long notes/mobile inline association inspected. | Three candidates; correct target/role/revision payload, failed save, successful refresh, conflict reload and cancel focus in both hosts. | Real backend conflict policy unchanged; fixture verifies consumer behavior. |
| **F09 Preferences in overlays** | Single derived appearance context from existing preferences provider; shared/native dialogs receive attributes; native token scope and nearest overlay Select portal fixed. Nested cancel/close propagation isolated. | Computed small/standard/large typography, compact/comfortable heights/spacing, reduced motion on open/nested overlays, mobile/coarse 44px targets. | New Folder, Rename, Move, Preview, picker, nested dialogs, account/security/agreement and restricted surfaces; live changes, refresh persistence, failed-save rollback, keyboard/focus containment/restoration, no public-control scaling. Dedicated 10-case suite repeated three times successfully after fixing test synchronization. | First full correction run exposed a test that sampled before React committed a received preference response; now polls all open dialog attributes before sampling. No assertion thresholds weakened. |
| **F10 File toolbar** | `MyFiles.tsx`, `files.css`: ordinary toolbar absent during selection; contextual count/clear/select-page and allowed actions occupy that space; search/folder context retained. | Zero/one/multiple selection, 360/390px and desktop inspected on both hosts. | Select/clear, search focus restoration, safe local confirmation/cancel, denied action retains selection, retry and successful restore checked. | No deletion of real user files; permission enforcement itself remains server-owned. |
| **F11 Course reading** | `foundry-learning.css`: mobile prose/instructions 16px/1.6, bounded reading width, code-only scroll, 44px Copy; editor scale not globally enlarged. | 320/360/390px computed fonts, images/instructions/code, zoom/reflow approximation and white-on-copper marker inspected. | Real clipboard success and denied-copy feedback; local course reader navigation; separate real isolated course progress/assessment journey. | CSS 200% reflow tested, not native browser zoom or assistive-technology certification. |
| **F12 Homepage people** | `Home.tsx`, `HomeView.tsx`, `worker/HomeDocument.tsx`: explicit loading/populated/empty/error with retry. One bounded catalog read independent of spotlight owner; strict public/self narrowing occurs before pagination in the API's public visibility rules. | Loading/empty/error/retry/populated at 320/390/768/1440; no blank grid. | `Home.test.ts` compares actual server people markup to initial client markup; component hydrate test asserts no recovery error; Worker asserts deliberate SSR loading. Backend test proves early member/self results cannot cause false-empty public page. | Application uses existing `createRoot` takeover of static markup, not root `hydrateRoot`; no claim that the whole application was migrated to hydration. |
| **F13 Compact billing** | `Billing.tsx`: brief plan/status/real price/period/bid summary before history navigation; management disclosure preserves detailed terms, payment method/invoices/cancel. Management moves keyboard focus. | 1280/390/360px compact height and tab position asserted; screenshots inspected. | Free/active/cancel-at-period-end/past-due/empty history; management and cancel dialog; unconfirmed date not labeled funded access. Six presentation tests preserve receipt-vs-provider-period distinctions. | No real cancellation, payment method mutation or purchase. |
| **F14 Usage & Billing** | `Flux.tsx`, `settings.css`: balance breakdown, allowance/entitlement, actual existing backend recent credit activity; management primary, chat subordinate; expired included credit date not promised next grant. Removed obsolete pricing/wallet styles. | Zero/long values, large/comfortable at 320/390/1280; usage event hierarchy inspected. | Loading, error/retry, unavailable requests, full access, empty activity, reserve/spend/release labels and existing Foundry billing link. | Renders the backend's existing latest-30 events, not a newly invented ledger or payment/top-up capability. |

### Original full-scope reconciliation

The route inventory includes Foundry, Alloy, Admin and identity-completion surfaces. Aliases and shared authentication overlap and must not be added as unique pages. Attached custom portfolios use a separate renderer. Query-driven support cases receive the conversation family; their collection remains operational. Historical route totals predate the current removal and are not current coverage counts.

| Route/surface group | Implementation reconciliation | Visual / interaction evidence | Remaining uncertainty |
| --- | --- | --- | --- |
| Public/discovery/detail/portfolios | Existing warm header/footer, work-led home, bounded discovery, quiet Save Search, role decisions and public media boundary retained. F01/F02/F04/F05 repair local composition. | Synthetic project/role/person records plus API directories; isolated custom-host loaded/unavailable; explicit card/detail tests and Worker media-boundary checks. | Arbitrary user portfolio configurations/media formats not all rendered. |
| Commerce/seller | Existing storefront identity/Follow, separated pricing comparisons, purchase ownership/gates and seller/editor compositions retained; F02/F13 improve purchase/account hierarchy. | Loaded seller tabs/product editor, buyer library/order/checkout and marketplace administration component fixtures at desktop/mobile, separately from real API-mode navigation. | Component fixtures do not prove provider payment, seller activation or actual privileged backend mutation. |
| Account/membership/authentication | Focused auth, current-password handling, account shell, identity receipt routes retained; F07–F10/F13 apply shared workflows. | Real host/account/restricted routing; dialogs and account branch tests; repaired Security/API/signing harness exercises real hooks/context without weakened assertions. | No new identity submission/approval, OAuth consent, email receipt or real billing operation. |
| Foundry operational/editor/conversation | Dashboard/work/opportunity/organizer and editor routes mapped; F06–F08 replace remaining detached/generic compositions. | Historical isolated-fixture and authenticated API static destination sweeps; focused mutation/pending/failure tests. | Empty or permission-boundary route is not evidence of every populated owner/editor state. |
| Learning | Overview/reader/editor/manage/assessment/dashboard mapped; F03/F11 preserve reading and ordering improvements. | 23 actual isolated course route/state observations, persisted lesson progress, answer draft/reload and passed assessment/reload; screenshots inspected. | Old `courses.spec.ts` still has three stale fixture/selector failures, reported separately rather than marked green. |
| Alloy | Shell, conversations, hub/Board/workbench, creation, account, usage and preferences mapped; existing work/creation ordering preserved. | 98 host/state/width observations plus 24 populated isolated conversation/hub/settings follow-ups; focused file/overlay and contribution marker checks. | Empty Board is not proof of every task/observation/iteration state. |
| Administration/system/transient | Admin rail and destination routes, denied state, custom host, menus/dialogs/errors mapped. | Actual non-admin boundary, modeled privileged queue/forms, native/shared nested focus and motion tests. | No production administrator action; not every queue's large/empty/error variant or OS keyboard/assistive technology tested. |

### Fresh execution record

- **Frontend production build passed**, including app and Worker TypeScript. Existing Vite chunk-size warnings remain. No lint script is configured; no lint pass is claimed.
- **Backend production build/typecheck passed.** Focused Mongo-backed summary/query boundary suite: **8 passed**. Independent source review found no actionable issue in the bounded summary/private-redaction diff; additional public-only pagination narrowing reviewed separately before delivery.
- **Worker/SSR: 94 passed** using local workerd and synthetic backend responses. This is not production-provider verification.
- **Focused frontend correction tests: 36 passed**, plus **44 Security/API/signing tests passed** after repairing pre-existing test harnesses. Later small query/layout test additions are recorded in their focused logs.
- **Full frontend suite at the compared revision: 603 tests, 541 passed, 62 failed.** Fresh unchanged `46ce80a` baseline: 579 tests, 481 passed, 98 failed. All 62 remaining failed identities existed in baseline; first-line failure signatures were compared, not inferred from counts. 36 old failures were repaired, no new failed identity. Full exact names/messages are in generated `unit-baseline-comparison.{json,md}`; neither suite is labeled passing.
- **Correction browser matrix: 46/47 passed initially.** One preference assertion sampled a nested dialog before the async React commit; the helper now waits for observable preference propagation. The corrected entire 10-case appearance/files suite passed **30/30 in three repeats**. Other 37 correction cases passed in the full run. Final all-spec consolidation is recorded before delivery.
- Historical browser inventory distinguished rendered routes, API loading, missing dynamic fixtures, permission gates, identity validation and skipped redirects. Those entries were not all successful journeys. The authenticated HTTP sweep and alternate-host/course checks were separate evidence, with limitations in their original JSON records. No current browser verification was run for the removal.
- Backend profile-publication suite was also attempted: 6 failed/1 passed. Unchanged HEAD first fails the test-only future Terms prerequisite; with the same guarded test-only prerequisite repair applied to both trees, the same six assertions fail on existing 403 onboarding restrictions. This is not a newly introduced summary regression or a passing suite.
- Both repository verification workflows were already `disabled_manually` in GitHub before delivery. Security workflows and existing Cloudflare/Render deployment paths remain unchanged. No workflow was enabled, disabled or bypassed by this task.

### Boundaries, cleanup and delivery interpretation

No real customer messages, purchases, cancellations, destructive user-content operations or identity-provider approvals were performed. All fixture writes target disposable local data or intercepted HTTP. No feature flag, second UI framework, production mock, new imagery or dark-theme restoration was introduced.

Unrelated working-tree documentation, Playwright configurations and public evidence files were preserved. A test-process cleanup incorrectly included pre-existing Ollama processes through stale Windows parent IDs; the lead restored the installed Ollama app/server. Model data and configuration were not edited. Subsequent cleanup uses only individually verified task process IDs.

This record does not equate all-route source reconciliation with exhaustive visual/state verification. Unverified combinations listed above remain unverified, not silently completed checkboxes. Commit, remote SHA, CI/deployment and read-only live checks are separate delivery evidence, reported after execution rather than anticipated here.
