# Service architecture and domain rules

## Boundaries

`src/domain/models.ts` contains persisted entities, separate write inputs, domain enums and `ServiceError`. `src/domain/validation.ts` defines compensation validation, work-term requirements and the recruitment checklist. `src/services/contracts.ts` groups the asynchronous service surface by actual product domain. `src/services/mock.ts` implements it; `src/services/seed.ts` is imported only by the mock. `src/services/persistence.ts` contains IndexedDB and test memory adapters.

`src/services/index.ts` selects the implementation once. `src/app/state.tsx` supplies the interface and read model to hooks and screens, refreshes committed changes, and exposes explicit pending/error state. Reusable presentation and form components live in `src/components`; major routes live in `src/pages`. Discovery requests with identical in-flight keys are shared so a Strict Mode effect remount cannot consume a targeted failure invisibly. Search, filters, sort and pagination are supplied to typed catalog operations and represented in URLs.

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
| `library`       | Saved projects/profiles, saved discovery queries and followed projects                           |
| `notifications` | Read state; event creation checks the recipient’s current preferences                            |
| `media`         | Validated upload, stored blob access and removal with reference checks                           |
| `moderation`    | Reports and moderator-only dismissal/hiding                                                      |
| `preview`       | Explicit latency, matching one-shot errors and controlled seed reset                             |

`view()` supplies an aggregate read model scoped to the active persona, including public discovery records and their authorized workspace records. A future HTTP implementation can compose endpoint responses or provide a dedicated bootstrap/read-model endpoint. It must preserve the scoping semantics, not expose the mock database wholesale.

## Relationships

Projects have an owner, independent categories, one development stage, Early Access release label, funding, recruitment status, application access and recruitment type, evidence, roles, terms, updates and milestones. Roles belong to one project and contain their own relationship type, seats, compensation and work terms. Applications point to an applicant and role. Invitations point to sender, recipient and role. Offers point to an application or a conversation-accepted invitation and hold immutable revision snapshots. Memberships connect people to projects with `owner` or `member` permission and, after acceptance, the offer and accepted revision.

Conversations have project/role context and explicit participants. Messages refer to one conversation and its sender, with optional media IDs. Saves and follows belong to a person. Notifications have valid product deep links and a recipient. Reports refer to an existing project or profile. All timestamps use ISO 8601 UTC; milestone target dates use `YYYY-MM-DD`. Stated UTC working windows are separate from a listed timezone.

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

## Persistence and errors

IndexedDB database `foundry-preview`, database version 1, has `state` and `blobs` stores. The domain record has `schemaVersion: 4` and a monotonically increasing revision. Session and preview configuration use separate keys. Mutations run in a serialized queue, operate on a cloned loaded record and commit only after validation. IndexedDB compares the expected revision inside a write transaction to reject cross-tab lost updates. Focus refreshes the read model. Unsupported future schemas require explicit reset; supported old schemas migrate in place without discarding data.

`ServiceError` codes are `VALIDATION`, `NOT_FOUND`, `CONFLICT`, `PERMISSION`, `SIMULATED` and `STORAGE`, with field detail where useful. Storage denial/quota errors are surfaced and the previous committed record remains intact. Forms keep their React input after a failed service action. No normal operation fails randomly. Preview failures name an operation, are consumed before its mutation and permit retry.

Media starts as a pending local file/preview in the upload component and becomes a typed stored attachment only when blob and metadata storage finish. Blobs never enter localStorage or the JSON record. Failed uploads clean their blob. Object URLs are revoked by upload/media presentation components. Referenced attachments cannot be deleted through the media service. Reset clears records and blobs in one transaction.

## HTTP implementation responsibilities

Implement the same typed asynchronous operations in a new adapter and select it in `index.ts`. Map server errors into the existing error codes. Move authoritative domain validation and all actor/resource checks to the server. Use server transactions and uniqueness/idempotency constraints for applications, offers, messages and memberships. Use server timestamps, explicit accepted-revision comparisons, real session credentials, upload permissions and storage lifecycle controls. Replace the aggregate read-model composition without changing the route screens. Preview configuration/reset should remain development-only controls and never become ordinary production account endpoints.

## Expanded categories, profiles and opportunities

`src/domain/labels.ts` owns the ten category IDs, eleven openness preference IDs, proficiency definitions and shared enum labels. Stored identifiers remain stable lowercase values. `enumLabel` preserves unknown user text; `uiLabel` is applied only to authored interface labels. Native select options have explicit internal values, separate from their displayed labels. CSS does not perform blanket capitalization.

Canonical project categories are `Project.categories`. The old `category` field is retained for compatibility and artwork selection; it is not the new category selector. Category filters match any selected category and combine with the other filter groups using AND. URL state stores comma-separated category IDs; old `category=game/software` links remain supported. Rapid filter edits share the current URL snapshot so a sort change cannot drop a category selection.

Profiles contain ordered `technologyExperience`, `professionalExperience`, `shippedWork`, `education` and `portfolio` arrays. Technology records refer to valid portfolio IDs, pair the stated proficiency with the matching tool, and distinguish start date, active months and current/recent usage. Shipped work records include solo/team status and the person's actual contribution. AI contribution, human responsibility and review notes are optional case-study fields. Professional claims are self-reported; the prototype has no verification-review record and displays no verified status.

`Profile.openness` is separate from legacy compensation preferences and actual role/offer compensation. Each choice has `preferred` and short `conditions`. Default `opennessMatch: any` means acceptable alternatives. `all` is an explicitly required combination. Discovery defaults to any selected preference; Match All is an explicit filter choice. A profile requiring a combination is not treated as satisfied by one part of that combination. Conditions remain human-readable, not an opaque suitability score.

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
