# Foundry + Alloy transformation checkpoint

Status: INCOMPLETE. This is the first sharing foundation slice, not a completed product transformation.

## Baseline and isolation

Frontend baseline fa0c8def889fe22d09b56d7f9f4eec6894116123; backend baseline 2c871a8d97e9180cb2262eeeffeae9186b5e2772. Both isolated worktrees use branch feat/work-transformation under ../.worktrees/transformation-{frontend,backend}. Original Frontend and Backend working changes remain untouched. Dependency directories are junctions to the installed baseline dependencies; no environment or credentials were copied.

Main is connected to Cloudflare frontend and Render backend deployment. Do not merge, deploy, migrate production, change billing, or send messages. No push is needed for the local review requested here.

## Implementation map and route decision

Reuse Project as canonical work identity, preserving IDs, existing evidence and disclosure. Reuse Alloy artifact/iteration/observation relationships for future versioned feedback after tracing their authorization. Do not introduce a duplicate Work collection.

Route map before navigation changes (navigation changes NOT implemented): /explore will browse creations; /feedback will browse contextual requests; /learn will aggregate available formats; /people stays the people directory. /projects/:id and /projects/:id/edit remain canonical existing work/detail routes in this slice; /work aliases require a later Worker/SEO/deep-link decision. /opportunities will separately expose recruitment, /marketplace remains commerce, /alloy remains workspace entry. Existing /learning routes and Alloy hub/room/message URLs must remain supported with existing access and query context.

## Implemented

- Separate sharingChecklist/publicationChecklist from recruitmentChecklist in both repositories. Honest unchecked work may be published with an inspectable artifact and disclosure without roles, compensation, or seller setup.
- Project editor defaults new work to closed recruitment. Solo flow omits scope/team/role steps, makes stack/platform optional, and asks for checks and limitations.
- Explicit publication writes server-owned workPublishedAt. Save preserves that marker rather than accepting client values. Existing records without it retain legacy recruitment visibility; no blanket backfill opens old closed listings.
- Public database queries, domain reads, catalog projection, public documents, and invalidation observe the marker while retaining private/draft/hidden and blocked-account conditions.
- Explicitly shared work remains discoverable when recruitment closes. Recruitment activation and role reopening retain recruitment validation. Opportunity catalog filters/counts, public role pages and sitemap still require active/interest recruitment. Closed work detail no longer advertises role links.
- Existing commercial accounting and file validation remain untouched.
- Added solo publication/private revocation integration case; updated lifecycle expectations for explicit new publication; retained legacy eligibility cases.

## Evidence and limitations

Baseline and final frontend/backend typechecks passed. git diff --check passed. Baseline npm test in BOTH repositories failed before tests executed: child-process spawn EPERM. Production builds in BOTH repositories reached bundling and failed with spawn EPERM. This is an environment restriction, not an assertion failure; passing typechecks do not prove runtime behavior.

No end-to-end, browser, screenshot, accessibility, Worker/delivery or provider/security execution evidence exists for this slice. No live integrations were exercised. Test/build logs are ignored local files baseline-tests.log and transformation-build.log in each worktree.

Independent source review identified role-reopening validation and opportunity-discovery coupling; corrections were implemented. Catalog/detail corrections require final runtime validation. Do not merge this incomplete checkpoint as a finished transformation.

## Migration and recovery

No migration has run or is required for this additive marker. Existing IDs, histories, memberships, orders, balances, enrollments, agreements and private visibility remain. Historical listings opt into independent work visibility only through an explicit owner publish action. Before any future rollout, test representative legacy and new records locally. Revert these commits to restore old code; retain the additive marker and user records, understanding that old code hides solo work without open recruitment. Do not delete work or financial records during recovery. A final release plan must account for that rollback visibility change.

## Remaining acceptance criteria and exact next actions

1. Run both full test suites, builds and frontend Worker checks in an authorized environment that permits required child processes. Reconcile any remaining tests asserting old publication semantics. Exercise solo sharing, closed recruitment, direct/public/metadata/media reads, and private revocation against a local replica set. Add focused tests for reopening incomplete roles and closed opportunities.
2. Finish lightweight editor UX, including switching recruitment on/off mid-draft, direct step links, preserved drafts, all validation labels and return destinations. Confirm save/publish API behavior rather than relying on the mock.
3. Implement canonical versioned feedback, requests, reviewer rechecks, revision outcomes and task links end to end (acceptance 5-10, 17-18, 33).
4. Implement public discovery/fair ranking/follows/activity and profile evidence (1-2, 11-12, 32-35); homepage, tokens, navigation, accessible responsive design and truthful examples (30-32). No marketing redesign has been done.
5. Complete Alloy public demonstration, solo/team workspace workflows and explicit artifact publication preview/audit/revocation (13-18, 26).
6. Connect goal-based learning and submissions/revisions, then fix Flux retrieval before limits and current learning types with stored-answer authorization/charging tests (19-25).
7. Prepare entitlement migration proposal behind disabled rollout, moderation/reviewer operations, instrumentation, launch and rollback documentation (27-29 and all cross-cutting requirements).
8. Validate all 35 user acceptance scenarios in the real local app; capture desktop/mobile at 360, 390, 768 and 1440 and keyboard/accessibility evidence. No scenario is currently certified end to end.

## Owner launch checklist (not executed)

Inventory authorized real work; label every example; identify actual initial reviewers and capacity; define a bounded review queue and availability; choose focused invitation targets without sending invitations; measure meaningful improvements and unanswered requests separately from AI activity. Confirm proposed entitlements and configured AI allowance before advertising them. No arbitrary prices, refund promises or response guarantees have been chosen.
