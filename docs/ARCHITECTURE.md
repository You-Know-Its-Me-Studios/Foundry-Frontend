# Service architecture and domain rules

## Split-Application Authentication Candidate

`ApplicationRoot` is now a router element. It owns the application-keyed `AppProvider`, `AlloyUnreadBridge` and outlet, so the bridge's `useLocation` call is inside React Router. The previous outside-router mount could fail before bootstrap effects started. A root route error boundary now handles render failures. The supplied blocked analytics beacon is not required for application initialization; its configuration is unchanged.

`src/domain/application.ts` validates app context and safe internal return paths. `src/services/application.ts` scopes requests, cancellation and cross-tab session-control events by application. `src/services/api.ts` maintains separate session/CSRF bootstrap state and request epochs for Foundry and Alloy. Authentication requests use `X-Foundry-App`; native protected media, playback and download URLs use a non-secret `app` selector. Credentials and session tokens remain in server-managed HttpOnly cookies, never browser storage or URL parameters.

The backend owns independent application sessions and a separate central identity proof. A visible explicit shared-sign-in action exchanges that proof; passive session loading cannot undo an app-specific logout. Current-app logout clears only that app's private state, streams and pending reads across tabs. Both-app logout clears both and revokes central sign-in. Account-security events remain account-scoped, including when the two apps use different accounts. Late responses are fenced from restoring cleared state. The exact Alloy account-editor cache is removed on logout; unrelated storage and durable course/onboarding work are retained.

Authentication uses the configured providers returned by the backend, existing MFA/recovery/email flows and validated app/return context. New registration requires existing email verification before app-specific setup. `AuthenticationFrame` supplies the branded two-panel desktop layout and single-column mobile form without fictional testimonials, statistics or identity providers. `ProfilePhotoField` uploads through the existing authenticated media pipeline; `avatarMediaId` is shared profile data, with ownership, stored-image validation, source access and deletion-reference checks enforced server-side.

The owner subsequently authorized release through both established main branches. No local tests, builds, type checks, browser checks, screenshots, benchmarks or QA were run for this pass, as requested; configured pipeline checks remain intact. No production data/configuration was manually changed. Provider deployment status and exact revisions remain separate evidence. Backend ARCHITECTURE.md describes legacy-cookie transition fences and their retirement condition. A future separate Alloy origin still needs separately authorized origin, cookie and OAuth callback configuration.

## Boundaries

`src/domain/models.ts` contains persisted entities, separate write inputs, domain enums and `ServiceError`. `src/domain/validation.ts` defines compensation validation, work-term requirements and the recruitment checklist. `src/services/contracts.ts` groups the asynchronous service surface by actual product domain. `src/services/mock.ts` implements it; `src/services/seed.ts` is imported only by the mock. `src/services/persistence.ts` contains IndexedDB and test memory adapters.

`src/services/index.ts` selects the configured implementation once. Production uses the existing authenticated HTTP adapter and production data source; local mocks remain explicitly selected development infrastructure and never replace a failed HTTP response. `src/app/state.tsx` loads session, current-account/onboarding identity and the current profile's shell projection. Public routes render independently of unrelated workspace loading. Reusable components live in `src/components`; routes live in `src/pages`. Search, filters, sorting and database-backed pagination are represented in typed requests and route URLs.

## Session Page Retention

`AppProvider` owns one in-memory `PageResourceCache` per application session. `useExpansion` and Alloy's `useResource` adapt the same `usePageResource` lifecycle. Keys include resource type, entity, query, sort and page; the owning application/session provides the account boundary. Completed results survive route unmounts. Simultaneous reads deduplicate, ordinary revalidation retains content, and failed network reads expose a retry without turning saved results into empty lists. Session changes dispose entries and abort pending reads, including same-profile logout/relogin. Identity revisions revalidate affected permission-bearing views. MFA step-up failures remain local to the protected operation.

| Resource Family | Consumers / Retention |
| --- | --- |
| Foundry Directories | Discovery People/Projects, Marketplace, Learning Courses/Sessions/Challenges/Resources through `useExpansion` |
| Foundry Details and Workspaces | Route-scoped project/profile data, community records, products/stores, course overview/reader/downloads, workspace summaries/lists, saved resources/searches, billing and account lists |
| Notifications and Files | Notification pages and recent popover share retained requests; file lists, pickers and upload-change invalidation use the same application cache |
| Alloy Navigation | Existing provider retains Home Base, Messages, Hub/Room sidebar pages and unread state; navigation does not recreate bootstrap or healthy streams |
| Alloy Conversations | Existing `ConversationCache` remains the message-specific store for history, threads, targets, optimistic delivery and timeline position; Room searches and side sections use the page cache |
| Alloy Hub Work | Briefing content/Catch Up, Kanban lists/tasks/options, Workbench contributions/iterations/observations, Hub settings/members, People and global search |

Inactive page responses are evicted by LRU at 160 entries or approximately 20 MiB, and after 15 minutes idle. Large resources with more than 20 appended page windows are evicted as complete inactive entries; pages are never silently removed from a retained range. Mounted views retain their requested range. Ordinary freshness is 30 seconds, with media URL reads using a shorter-than-expiry reuse window. Pagination replay revalidates only pages the user loaded. Scroll positions and non-editor selections have separate 100-entry in-memory bounds. No protected response or new message draft is written to browser storage.

Successful mutations invalidate matching active and inactive resources. Active refreshes coalesce and preserve the mutation's `waitUntil` contract. Alloy events carry explicit Hub/Room scopes and returned-source dependencies; confirmed denials/revocations clear protected copies and fence old reads. Transport reconciliation alone does not empty page state. Upload completion invalidates file resources even while their routes are unmounted. Tab foregrounding validates the session and refreshes stale active resources rather than fetching application bootstrap again. No polling or route-wide preloading was added.

Editors retain their own unsaved-input behavior. Shared retention stores their server responses, not draft inputs; automatic ordinary refresh is disabled for editor resources, and identity/access boundaries still apply. Existing course draft behavior and public marketing/SEO reads remain separate from page navigation state.

### Loading presentation

Route-scoped data waits inside the content area (`RouteContent` in `Layout.tsx`). The header, workspace navigation and, for workspace routes, the `WorkspaceLayout` frame stay mounted; a page-sized placeholder appears only when the route has no retained response. While another tab, filter or page of the same route loads, `main` keeps the previous content height. `DataState` keeps one stable shape: retained content stays mounted beside an inline error and Retry, and a consumer that passes `refreshing` shows a small "Updating…" status over the section start (it must sit in block flow). Route data passes it automatically. Different route data is never merged into a new route while it loads.

`Layout` and `AdminShell` own the only Suspense boundaries for lazily loaded tools. React Router updates run in transitions, so moving into such a tool keeps the current page visible until its code arrives; direct entry shows the placeholder. `usePageScroll` skips restoration for navigations made with `preventScrollReset`, which tab, filter and search setters use; pagination and ordinary navigation still restore or return to the top. Alloy renders its shell grid before the session, access decision, first-visit appearance or conversation/Hub context is known and shows those states, including failures with Retry, inside `#alloy-main`. The application, route-data and Alloy context values are memoized.

Implementation verification for this change is source inspection and independent lifecycle/access review only. No tests, builds, typechecks or browser QA were run, at the owner's request.

## Public Browsing Presentation

Marketplace, People, Projects, Courses, Sessions, Challenges and Resources use `src/components/browse` for the padded catalog panel, responsive sidebar, toolbar, accordion filters, square media tiles and compact metadata. Long filter lists offer search and Show More. Mobile filters reuse the native dialog's focus trapping, Escape handling and focus restoration. URL filters, existing sorting/pagination and People/Projects saved searches remain the source of truth.

Existing cards opt into the browsing presentation; homepage cards, detail views, workspaces, checkout and Alloy keep their existing variants. Profile and course imagery still uses the authorized delivery components. Resources and Sessions have no thumbnail field in their current public models, so they use deliberate book/calendar/date fallbacks. Creator names for Marketplace and Courses use bounded related-profile reads for the displayed page. No catalogue-wide downloads, publication changes or data filtering were introduced.

Courses retain their existing pagination and Learning navigation without unsupported search/filter controls. Public catalogs retain loaded results during recoverable refresh errors; authorization failures still clear unavailable data. This presentation change has not been exercised through local tests, builds, typechecks or browser QA, at the owner's request.

## Service groups

| Contract        | Responsibility                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------ |
| `session`       | Local persona entry/exit and credential-free registration                                        |
| `profiles`      | Bio, portfolio, disciplines, tools, availability, visibility, notification preferences, blocks   |
| `catalog`       | Scoped project/person search, filters, sort and paginated results                                |
| `projects`      | Draft saving, evidence, roles, publication, role state, recruitment, archive, terms revisions    |
| `recruitment`   | Applications, owner review, withdrawal, invitations, conversation response, offers and revisions |
| `progress`      | Draft/public updates and milestone state                                                         |
| `messaging`     | Contextual conversation creation, idempotent local send, read state                              |
| `library`       | Saved projects/profiles, saved discovery queries                           |
| `notifications` | Read state; event creation checks the recipient’s current preferences                            |
| `media`         | Validated upload, stored blob access and removal with reference checks                           |
| `moderation`    | Reports and moderator-only dismissal/hiding                                                      |
| `preview`       | Explicit latency, matching one-shot errors and controlled seed reset                             |

`view()` now supplies shell data only. `src/app/data.tsx` composes route/panel-scoped responses from `/data/:scope` with the shell; unrelated collections stay unloaded. `shellProjection` prevents deliberately omitted shell fields from overwriting a complete profile. Catalogues, project/person details, recruitment, activity, saved content, notifications, editor choices and moderation fetch their own authorized pages. Nested community lists use server counts and `listPages`; editors request `purpose=edit` to receive the complete single editable entity. Workspace summary arrays are bounded previews, while exact counts govern navigation/eligibility. Billing alone requests commerce history; other consumers request compact account metadata.

Mutation events invalidate only affected mounted features. Reads are deduplicated, cancellable and fenced by account/request generations; stale responses cannot replace newer account state. Focus refresh remains local. Notification list/count requests never call the broad view endpoint. The Alloy bridge uses its own unread summary/live events on Foundry pages and initializes navigation/details only within Alloy.

## Relationships

Projects have an owner, independent categories, one development stage, Early Access release label, funding, recruitment status, application access and recruitment type, evidence, roles, terms, updates and milestones. Roles belong to one project and contain their own relationship type, seats, compensation and work terms. Applications point to an applicant and role. Invitations point to sender, recipient and role. Offers point to an application or a conversation-accepted invitation and hold immutable revision snapshots. Memberships connect people to projects with `owner` or `member` permission and, after acceptance, the offer and accepted revision.

Conversations have project/role context and explicit participants. Messages refer to one conversation and its sender, with optional media IDs. Saves belong to a person; marketplace creator follows are managed by the marketplace service. Notifications have valid product deep links and a recipient. Reports refer to an existing project or profile. All timestamps use ISO 8601 UTC; milestone target dates use `YYYY-MM-DD`. Stated UTC working windows are separate from a listed timezone.

## Important transitions

- **Draft → published:** public visibility; clear basics, substantive completed work, next milestone, stack/platform, AI responsibility/review; a public non-cover evidence artifact with description and URL/stored media; at least one complete open role. The completeness checklist makes no authenticity claim.
- **Submitted → shortlisted/declined:** owner review only. An optional scoped-trial discussion note does not create an agreement or membership.
- **Application → offered → accepted:** an owner’s offer preserves explicit compensation and work terms. Acceptance checks the latest revision, recipient, expiry, active or reviewing recruitment, role state and seat capacity, then atomically creates one membership, closes a filled role and creates relevant notifications. An accepted offer is frozen.
- **Pending invitation → conversation/declined:** recipient only. Conversation acceptance creates or reuses a participant thread without creating membership. A subsequent offer can lead to membership.
- **Pending offer → changes requested → new pending revision:** each revision appends a snapshot; old revisions remain readable and cannot be accepted after a change. Pending offers can be withdrawn or declined. Expiry is checked both in read views and acceptance.
- **Application withdrawal:** closes active application state and dependent open offers.
- **Recruitment active → paused:** public listing remains, active filters exclude it, and apply/invite/offer/accept are disabled. Resume rechecks required groundwork. Closed roles and filled seats are respected independently.
- **Archive:** removes public discovery, pauses recruitment and withdraws pending offers. Owner/team retain the workspace record.
- **Update draft → published:** appears publicly and in followed feeds, creates preference-aware notifications once. Editing a published update does not invent another publication event.
- **Report open → dismissed/hidden:** moderator persona only, with a recorded reason. Hiding removes public discovery/access; decisions remain local.
- **Block:** hides a person and their owned projects from the blocker’s discovery, prevents connected recruitment and messaging, and can be reversed in Settings.

## Legacy local-preview persistence and errors

IndexedDB database `foundry-preview`, database version 1, has `state` and `blobs` stores. The domain record has `schemaVersion: 4` and a monotonically increasing revision. Session and preview configuration use separate keys. Mutations run in a serialized queue, operate on a cloned loaded record and commit only after validation. IndexedDB compares the expected revision inside a write transaction to reject cross-tab lost updates. Focus refreshes the read model. Unsupported future schemas require explicit reset; supported old schemas migrate in place without discarding data.

`ServiceError` codes are `VALIDATION`, `NOT_FOUND`, `CONFLICT`, `PERMISSION`, `SIMULATED` and `STORAGE`, with field detail where useful. Storage denial/quota errors are surfaced and the previous committed record remains intact. Forms keep their React input after a failed service action. No normal operation fails randomly. Preview failures name an operation, are consumed before its mutation and permit retry.

Media starts as a pending local file/preview in the upload component and becomes a typed stored attachment only when blob and metadata storage finish. Blobs never enter localStorage or the JSON record. Failed uploads clean their blob. Object URLs are revoked by upload/media presentation components. Referenced attachments cannot be deleted through the media service. Reset clears records and blobs in one transaction.

## HTTP persistence and loading

The HTTP adapter maps server errors into typed service errors. MongoDB enforces validation, actor/resource permissions, transactional revisions, uniqueness/idempotency, media access and persistence in the independent backend. Scoped domain mutations load an explicit operation graph; no production request falls back to a full domain snapshot. Existing optimistic Alloy delivery and persistent event transport remain authoritative for messages. Message-draft persistence remains removed.

The owner subsequently authorized release. Both normal production builds passed after compilation corrections, with the frontend built against the production API. No local tests, browser checks or benchmarks were run. Deployment results are recorded separately; source review and builds do not establish a live performance improvement.

## Expanded categories, profiles and opportunities

`src/domain/labels.ts` owns the ten category IDs, eleven openness preference IDs, proficiency definitions and shared enum labels. Stored identifiers remain stable lowercase values. `enumLabel` preserves unknown user text; `uiLabel` is applied only to authored interface labels. Native select options have explicit internal values, separate from their displayed labels. CSS does not perform blanket capitalization.

Canonical project categories are `Project.categories`. The old `category` field is retained for compatibility and artwork selection; it is not the new category selector. Category filters match any selected category and combine with the other filter groups using AND. URL state stores comma-separated category IDs; old `category=game/software` links remain supported. Rapid filter edits share the current URL snapshot so a sort change cannot drop a category selection.

Profiles contain ordered `technologyExperience`, `professionalExperience`, `shippedWork`, `education` and `portfolio` arrays. Technology records refer to valid portfolio IDs, pair the stated proficiency with the matching tool, and distinguish start date, active months and current/recent usage. Shipped work records include solo/team status and the person's actual contribution. AI contribution, human responsibility and review notes are optional case-study fields. Professional claims are self-reported; the prototype has no verification-review record and displays no verified status.

`Profile.openness` stores selected `{kind}` values only. Discovery can search those selections with OR within the group, alongside other independent filters. Schema v5 preserves selected values while removing retired matching, preference and condition metadata and its saved-search parameter. Actual role and offer terms remain separate.

Roles and offer revisions contain structured opportunities with `current` or `potential` timing. Potential opportunities require stated conditions. Current cash/share/equity/skill-exchange/unpaid claims must agree with structured compensation; an actual full-time position requires salary compensation. Portfolio development and credit are professional benefits and never enter guaranteed cash totals. An offer revision snapshots its opportunities along with work and compensation terms.

## Version 1 → 2 migration

`src/services/migrations.ts` performs an additive normalization during an IndexedDB read/write transaction. Game records gain Games. Ambiguous software records preserve `legacyCategory: software` with an empty narrower category array, rather than inventing Web/Mobile/Desktop classifications. Legacy profile interests are retained similarly. Missing professional arrays receive empty defaults, preserving existing content and avoiding fabricated histories. Existing compensation preferences map to equivalent acceptable openness alternatives without introducing a requirement for a hybrid. Empty choices made in schema 2 remain empty on subsequent reads. Existing IDs, drafts, applications, revisions, messages, attachments, session keys and unknown fields are preserved. The browser migration journey verifies a legacy draft and message after reload.

## Version 2 to 3: Project Artwork

`project-artwork.ts` explicitly assigns each sample software project a cover and descriptive alt text. Seed construction and migration consume this mapping, never presentation components. Existing recognized placeholder cover paths migrate to the corresponding product image; custom covers remain untouched. `ProjectMedia` renders the persisted image with contain sizing for software and retains a content-based summary for drafts without artwork.

## Expanded Collaboration Fields (Version 3 to 4)

`src/domain/collaboration.ts` owns the 30 grouped discipline options, stage/recruitment labels, weekly ranges, numeric validation, overlap matching and recruitment action policy. New entries use specific disciplines. Existing AI Workflows selections remain removable/readable without being assigned an invented specialization. Generic Beta and Released / Maintenance remain unchanged; editors retain those options until the owner chooses another stage. No stage progression is enforced. Early Access is a separate boolean release label.

`weeklyCommitment` stores optional whole-hour `min`/`max` and an independent `flexible` flag. Exact hours use equal bounds. The absolute limit is 168. Flexible-only has no numeric bounds and does not match numeric filters. A flexible bounded range matches its own numeric overlap and the explicit flexible filter. Deprecated `hours` remains a compatibility maximum, never a substitute for filtering. Missing old commitments migrate to min 0 / max previous hours, preserving Up to semantics. Project terms, historical revisions, roles, profiles and offers normalize consistently without altering IDs, acceptance revisions or user content.

Project discovery matches any selected discipline on a role, then applies compensation and weekly overlap to that same role. Category, stage, recruitment, stack, release and access groups combine using AND. Selected values within a multiselect group use OR. People discovery applies the contributor's range, disciplines and independent preferences. URL query arrays use comma-separated values; existing singular stage/discipline/recruitment and numeric-hours links still work. Saved searches store the query and route kind, exclude pagination, and are scoped to their owner.

Recruitment status is managed at project level. Role open/closed state describes the opening; available actions combine both through `recruitmentPolicy`. Actively Recruiting accepts ordinary applications when Application Access is Open Applications. Invite Only permits invitations, conversation and invitation-led offers. Reviewing Applications blocks new applications/invitations and permits offers and acceptance from existing submissions. Paused, Filled and Closed block new applications/offers. Existing applications, invitations, offers and memberships are retained when settings change; existing invitations can still become conversations. Archiving retains its separate explicit withdrawal consequence.

Open to Interest uses `expressionsOfInterest`, with submitted/reviewed/withdrawn states and owner/contributor scoping. An introduction creates notifications and can lead to a conversation; it never creates membership. Publication still requires concrete groundwork and public evidence. An interest-stage project without named roles must describe specific contribution needs. Research/planning stages have the same preparation requirements.

Fixed Openings respects role seat capacity and closes filled roles. Ongoing Recruitment retains the open role after acceptance and has no fixed seat cap; owners close it deliberately. When all fixed roles close during active/reviewing recruitment, the project summary becomes Filled. The mock enforces these transitions, but a future HTTP backend must repeat validation and authorization transactionally.

## Recruitment availability and direct bid navigation

Shared `domain/collaboration.ts` defines publication/visibility, recruitment state, role status/capacity and viewer decisions. The frontend uses one `useRecruitment` consumer for project summaries, role forms, interest, owner/member and existing-record actions. Active eligible role links include the exact role and `#application`; sign-in/verification retain that destination. Interest-only projects show bids not open and use the existing free interest action directly. Owners manage the role, current members open the project workspace, and existing applicants/invitation/offer recipients open canonical records before any new-proposal action.

Scoped data includes per-role occupancy counts and the current viewer's active recruitment records independently of list pagination. Exact closed/filled roles are available only to their already-authorized canonical recruitment participants. When project content is no longer visible, only the viewer's own recruitment records are returned; no private project body, team or unrelated roles are exposed. Seed/demo provenance remains a label, not an authorization override. The explicitly selected local preview retains its own session/storage restrictions.

Source inspection and independent source review only. No tests, builds, typechecks, browser checks or QA were run. No GitHub issue was created. Existing application IDs, bid ledger, membership, offers, visibility and Alloy permissions are retained; ordinary interest messages remain free.
