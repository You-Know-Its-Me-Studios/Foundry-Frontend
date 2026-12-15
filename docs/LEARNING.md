# Learning

## Destinations

Courses (`/learning` and `/learning/courses`), Sessions (`/learning/sessions`) and Challenges (`/learning/challenges`) are separate primary destinations. Courses are structured self-paced instruction. Sessions are scheduled demonstrations, workshops or troubleshooting events. Challenges are evergreen learning materials with a description, optional listing images and inspected file versions. They have free access or a one-time material purchase, without event dates, places, registration, submissions, prizes or sponsorship. Challenges retain the existing `/learning/sessions/:id` detail URLs and community service namespace, with a distinct record contract and editor.

The course catalog's topic row (Agents, MCP, Tools, Automation, Games) sets the `q` search, because the catalog API filters only by title and summary text and by level; it has no category filter. When fewer than three courses match, a Create Course prompt follows the results; an empty, unfiltered catalog keeps Create Course in its empty state instead.

Historical resources remain at `/learning/resources` and `/learning/resources/:id`; `/learning/:id` and `/community/resources/:id` redirect there. Old resource-filter URLs on `/learning` retain their original results. Existing Course-format resource records are not converted or deleted. New SDK Courses have stable IDs and immutable versions. The retired Tools route follows the existing redirect; this implementation does not restore that directory. No universal Hub or automatic Course Room is created.

## Creator Journey

`/workspace/courses` lists the member's Courses. Create Course establishes an owner-only private draft and opens Lessons. The workspace has three freely accessible areas: Lessons, Course Page and Publish. The shared header edits the working title and provides contextual preview, server-confirmed save status and Save Draft. The sidebar contains the course outline in Lessons and expanded Course Files in every area. Categories, disciplines, AI-use selections and reuse terms come from the backend.

Save Draft and debounced autosave use revision and request-ID fencing, with account/course-scoped local recovery and explicit conflict resolution. Incomplete drafts are valid. Publication requires the listing information, at least one usable lesson, applicable pricing, rights/instruction/outcome attestations and inspected, authorized files. Sections, tool versions, practical exercises and assessments are optional. An included assessment must contain the information needed to function. Creator attestation is not independent verification.

Preview Lesson, Preview Course Page, full-course preview and listing-card preview use the owner-authorized draft without enrollment, payment, learner progress or persistent assessment attempts. Returning restores the authoring context. Leaving genuinely unsaved edits warns. Updates remain private until Publish Changes applies the saved revision with an Update Message. Discard Unpublished Changes keeps the live version. Course deletion uses a confirmation dialog and respects enrollment and financial-history restrictions.

Lessons use a continuous visual editor with named insertion actions for media, downloads, code and optional exercises or assessments. The outline supports contextual creation, renaming, duplication, reordering and section moves. Course Files contains only explicit course associations; listing artwork is not automatically a learner download. Display names can be edited independently of stored filenames. Removed introduction, example and takeaway fields are projected into ordinary lesson content when necessary; their dedicated authoring controls are not retained. Additional Learner Costs is removed rather than appended to other metadata.

## Learner Journey

The overview shows the actual outline, difficulty badge, tools and optional versions, outcomes, prerequisites, reuse disclosure, creator and optional feedback promise. The first teaching lesson is public with its authorized media; an introduction video does not satisfy this rule. Later lessons require enrollment or confirmed payment. A single-lesson Course must be free.

My Learning (`/workspace/learning/courses`) groups Not Started, In Progress and Completed and resumes the last lesson. Order is recommended, not locked. Mark Lesson Complete explicitly records progress. Unchanged content can carry progress forward; earlier earned completion stays versioned. Optional Course Completed profile display follows current profile visibility and can be removed after paid access ends. It is not a qualification.

Quizzes are unlimited and ungraded; explanations appear only after correctness. Tests support optional passing scores and completion requirements, exact-set multi-select and one point per question. Deliberate requirements in existing published tests are retained. Three submitted attempts are followed by 24 hours from the third submission. Tests are untimed. Shuffled order and answers resume the same unfinished attempt, with Course-only offline answer recovery. Learner APIs omit protected keys and explanations.

## Operations and Commerce

Purchases reuse existing seller, tax, consent, quote, Checkout and confirmed-payment infrastructure. Initial regular price and free/paid status are locked. Timed sales use the current server price and expire automatically. Future updates are included. Billing exposes purchase/refund status and the Course link. Refund decisions remain with Foundry under existing commercial rules; no new eligibility window is implied.

Eligible enrolled learners may maintain one review after two completed lessons, or the only lesson in a single-lesson Course. Creators reply without editing learner reviews. Private lesson problems and exercise feedback retain source context, revision history and enrollment-specific promises. Creator dashboards expose actual counts, financial records, problems and aggregate test performance. Course moderation remains separate from ordinary publishing.

## Verification and Boundaries

Run `npm test`, `npm run typecheck`, and `npm run build`. Explicit `npx playwright test --project=courses` uses the sibling Backend's loopback-only Course fixture, ephemeral MongoDB, captured notifications and substituted storage/scanning. It never uses production credentials or real payments, and is not part of startup/build.

Current evidence is under parent `QA/Combined/20261031-course-hubs/`. Browser work stopped on the owner's instruction. One creator journey passed. Two learner journeys failed at completion-display interaction after earlier workflows succeeded; the state repair received source/type checks only. No overall browser acceptance is claimed. Physical devices, real scanner/R2 capacity, Course provider transactions and moderator UI remain unverified.

Private uploads require the existing file-inspection process. Incomplete or failed inspection blocks release. Supported video plays in-app without an offered download control; this is not DRM or transcoding. Course catalog activation and unresolved refund criteria are recorded in Backend `docs/COURSE-SDK-IMPLEMENTATION.md` and `docs/COURSE-OPERATIONS.md`.

## Challenge Solutions and Suggested Prep

`ChallengeSolutionPanel` on a Challenge page submits and manages the member's solution; `/learning/solutions/:solutionId` shows one solution with a report action; `ShowcasedSolutions` lists them on the person page. `SuggestedPrepEditor` in the role editor picks up to three published Challenges, `SuggestedPrep` shows them on the public role, and `ApplicantPrep` shows the owner an applicant's showcased solutions to them in the bid review.

## Sprints and Jams

`src/pages/Sprints.tsx` adds a Sprints tab to Learning: the list at `/learning/sprints`, the host form at `/learning/sprints/new` and `/learning/sprints/:slug/edit`, and the Sprint page at `/learning/sprints/:slug`. The Sprint page shows the theme (kept secret until the start), a countdown, rules, teams and submitted builds with Play Build, and observations. Signed-in members join with roles and hours, start a team (which opens its own Alloy Hub), accept invitations, and, as captain, use the Team Finder, invite people and submit a playable build from the team Hub. The API client is `src/services/sprints.ts`.
