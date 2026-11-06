# Transformation acceptance and launch preparation

Status: implemented, pushed and live-verified2026-11-06. See TRANSFORMATION-CHECKPOINT.md for active runs and exact commits. The local fixtures use actual frontend/Express/MongoDB with disposable accounts and test mail/storage. They are not real members. Provider stubs establish contracts and state transitions, not actual delivery or generation.

## Connected walkthrough

1. Share a named experiment with a text artifact or safe external link, stage and concise AI disclosure. No role or seller setup is required; checks may honestly remain unperformed. Save a private draft if not ready to share.
2. Publish the exact version and an optional specific question. A reviewer opens that work/version/request directly and submits an observation, with optional scope, impact and a named location. The reviewer joins no team.
3. The creator marks useful feedback helpful, adds a meaningful version with changes/checks/limitations, and links the addressing version. Version1 feedback remains on version1; creator-addressed does not imply reviewer approval.
4. The original reviewer separately records a confirmed, still-present or inconclusive recheck against version2. The result identifies scope and date. Muting or unfollowing only changes activity delivery.
5. Open the same work in Alloy. Create a personal workspace, convert the feedback to a linked task, add/compare artifact versions, and retain a decision with its source link. Select one owned artifact version/excerpt for public publication, preview it, then publish. Private adjacent discussion, notes, tasks and membership are absent. Revocation hides the selected public version while retaining the private original.

## Acceptance coverage map

This map names executable evidence rather than treating a screenshot as a functional pass. Consolidated results and live scope are recorded below. BE paths are in the sibling Backend/tests directory; E2E is tests/transformation/work.spec.ts unless noted.

| # | Scenario | Evidence |
| --- | --- | --- |
|1|Anonymous audience and browsing|Anonymous home/goal-learning E2E; actual promise and labeled functional example; public Worker checks.|
|2|Inspect without team membership|Public exact-version E2E and work-sharing access tests; external artifact link opens by explicit action.|
|3|Solo share without role/seller|Central creation E2E; work-sharing atomic publication test.|
|4|Unperformed check honest|Central E2E verifies no checks documented; version limitations and exported notes retained.|
|5|Exact version feedback request|Central E2E; work.test version/request validation and history tests.|
|6|Correct artifact and question|Central E2E direct request URL and Alloy task backlink.|
|7|Observation without ongoing collaboration|Separate reviewer E2E; no membership creation.|
|8|Version1 feedback retained|Central E2E plus Alloy v1 annotation after v2; work.test exact scope.|
|9|Creator-addressed distinct|Central E2E; work.test response-state tests.|
|10|Reviewer separate recheck|Central E2E; original-author and revoked-target service tests.|
|11|Feedback discovery without reputation|Anonymous feedback E2E; open queue/query tests.|
|12|Fair new-work discovery|work.test per-creator turns, chronological order and minor-version exclusion.|
|13|Private Alloy artifact|Central E2E anonymous denial before/after selected publication; work-sharing tests.|
|14|No adjacent private exposure|Central selected excerpt E2E; work-sharing and work-retrieval canary tests across alternate projections.|
|15|Revocation through all readers|E2E direct anonymous revoke; work-sharing metadata/discovery/media tests; work-retrieval stored answer and pin tests.|
|16|Useful solo workspace|Central E2E creates one-person workspace with versions/tasks/decision.|
|17|Feedback becomes linked task|Central E2E opens original exact-version question from Board task; work.test permission/backlink.|
|18|Durable decision|Central E2E workspace Overview decision links to retained source record.|
|19|Learning without courses|Anonymous Learn E2E; learning discovery tests aggregate formats.|
|20|Learning output optionally published|Private learning E2E, resume/self-check/preview/publication/revoke; work-learning tests.|
|21|Continue without volunteer|Learning E2E saves self-check without review; author-feedback workflow and service tests.|
|22|AI separate from human/test evidence|AI scope E2Es, labeled static demonstration, actual runtime system instructions and version notes.|
|23|Beyond newest200|work-retrieval tests with older eligible work/artifacts/people; filter-before-limit paths.|
|24|Current learning types|work-retrieval Courses/Challenges/Resources tests; public Learn UI.|
|25|Failed/cancelled AI charging|alloy-flux suites/provider test doubles; UI max-cost confirmation and stable retry E2E. No live provider invocation.|
|26|Unauthorized alternate access|work-sharing/retrieval/application tests, Alloy HTTP delivery revocation and bilateral blocks.|
|27|Recruitment closes independently|Existing publication/recruitment tests plus canonical Project workPublishedAt and selected-version projection; no role requirement.|
|28|Free sharing outside selling|Central E2E and work-sharing tests; no commercial account fixture.|
|29|Historical entitlements preserved|Marketplace/commerce/course suites; work-entitlements and read-only work-upgrade fingerprint fixtures. Not a production financial reconciliation.|
|30|Truthful empty/error states|Anonymous E2E and visual captures; unavailable reviewer/courses/work states contain useful routes, no synthetic member counts.|
|31|Mobile/keyboard|360/390/768/1440 captures and no-overflow checks, axe selected screens, keyboard focus and320px reflow test. Screen-reader/native zoom remain separately identified limits.|
|32|Examples labeled/excluded|Functional timer entirely labeled; demo tests; work measurement cohorts and discovery labels.|
|33|Contextual notification|Central followed-revision E2E; work.test exact version/recheck notification and access revalidation.|
|34|Mute/unfollow preserves access|Central E2E reload after both; work.test block/membership/follow separation.|
|35|Old links preserve visibility|Legacy routes retained; public metadata/Worker tests; selected-version cross-route authorization tests.|

## Final local verification (2026-11-06)

| Check | Actual result |
| --- | --- |
| Frontend typecheck + Worker types | Passed |
| Sibling work contract comparison | Passed |
| Frontend full unit suite |601/601 passed,0failed,0skipped;32.56s |
| Backend typecheck | Passed |
| Backend full unit/integration suite |1,205/1,205 passed,0failed,0skipped;613.76s |
| Both production builds | Passed; frontend main chunk589.95kB /173.96kB gzip retains Vite's500kB advisory |
| Production-build connected browser suite |8/8 passed,1.2m; actual isolated Express/MongoDB, external providers stubbed |
| Local Cloudflare workerd |98/98 HTTP cases passed; synthetic backend, real Worker runtime |
| Production npm dependency audits |0 vulnerabilities in each repository |
| Semgrep repository rules |0 findings; frontend319files, backend214files; existing backend auth.ts101–104 partial-parse warning means incomplete parser coverage there |
| Gitleaks history/current runtime | Passed in both repositories; redacted reports |
| Accessibility | Selected axe scans0violations; keyboard focus/reflow/reduced-motion checks pass. Not full WCAG certification or screen-reader testing |

Raw local reports are under each repository's ignored `artifacts/transformation` directory. Tests include charging failure/cancellation/idempotency and authorized media delivery with provider doubles. The Docker scanner image could not run locally because the local Docker engine is unavailable; the subsequent GitHub backend Security workflow passed its scanner-image advisory step. Actual provider generation, payment/identity/signing, storage inspection/delivery and a production-restored database rehearsal remain untested. No live integration success is inferred from mocks.

Six cold local production-preview samples:390px mobile with4xCPU,80ms latency and10Mbps had LCP1,736–1,760ms, CLS0.0000484 and observed timer interactions24ms.1440px desktop had LCP136–164ms, CLS0–0.0000309 and observed interactions32ms. These samples meet the numerical targets locally; they are not field INP, field percentiles or hosting guarantees. The homepage did not request the heavy AlloyApp bundle.

Original baseline failures were recorded separately: frontend535/591passed with56failures; backend1,047/1,150passed with77failures and26skips. Stale fixtures were repaired against actual onboarding, scoped API and inspected-media contracts. Verification also exposed genuine upload-order, legacy session-date sort and Worker initialization defects; those were fixed and rerun without weakening production authorization or rate limits.

## Capture manifest

Captures show disposable local test accounts, not live members. All are in `Frontend/artifacts/transformation`; desktop/mobile pairs below, with360and768 variants also retained. These local artifacts are not committed as production content.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Homepage |home-1440.png |home-390.png |
| Explore |explore-1440.png |explore-390.png |
| Feedback |feedback-1440.png |feedback-390.png |
| Canonical work |work-1440.png |work-390.png |
| Learning |learn-1440.png |learn-390.png |
| Alloy public entry |alloy-1440.png |alloy-390.png |
| Alloy contextual work |alloy-work-1440.png |alloy-work-390.png |
| Version comparison |alloy-comparison-1440.png |alloy-comparison-390.png |
| Functional example |work-example-1440.png |work-example-390.png |

Additional captures include selected-publication preview, AI scope/cost, dark/light appearances, keyboard focus and320CSS-pixel reflow. Visual inspection of desktop/mobile layouts found no clipping or unreadable shrunken workspace columns. Native browser zoom and assistive-technology verification remain limitations.

## Product and research basis

Checked2026-11-06. These sources support specific design choices, not claims of Foundry adoption or competitor superiority. No forum anecdote was used as a prevalence estimate; no unavailable2026 survey statistic is repeated.

- [Show HN guidelines](https://news.ycombinator.com/showhn.html): inspectable creations and low barriers to trying work, with respectful discussion. Foundry inference: put a usable artifact and specific question before recruiting or selling.
- [Exercism feedback](https://exercism.org/docs/using/feedback): distinguishes automated, volunteer mentor and private feedback, and acknowledges volunteer waits. Foundry inference: separate AI/review evidence and allow solo progress while waiting.
- [itch.io creator guidelines](https://itch.io/docs/creators/quality-guidelines): accurate metadata and representations, relevant categories, and avoidance of repeated low-effort promotion. Foundry inference: explicit stages/limitations, no minor-edit discovery bump and marked demonstrations.
- [Frame.io contextual comments](https://help.frame.io/en/articles/9105251-commenting-on-your-media): frame/range/anchored comments and a distinct internal audience. Foundry inference: preserve exact version/location and original private audience rather than promote all nearby feedback.
- [WCAG target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html): inform action sizing and sticky-header keyboard checks. Automated checks do not certify all WCAG2.2AA criteria.
- [Web Vitals](https://web.dev/articles/vitals): LCP≤2.5s, INP≤200ms, CLS≤0.1 are good targets at the75th percentile, segmented by device. Local lab samples are not field percentiles.
- [MongoDB7.0 $convert](https://www.mongodb.com/docs/v7.0/reference/operator/aggregation/convert/): date conversion/error handling used to order legacy timezone-formatted session dates correctly before pagination.

Hypotheses to validate with actual members: specific questions produce more useful feedback; version continuity encourages returning; a personal workspace and learning output are useful before a network forms. The implementation does not prove these claims.

## Owner launch checklist

- Select a small set of owned/authorized real work. Keep founder work, demonstrations and member work visibly distinguishable. The shipped timer is authored demonstration content and never creates member records.
- Identify actual initial reviewers and their stated weekly capacity; opt in through availability. Do not promise response times. Triage a bounded set of useful questions and close stale requests.
- Choose invitation candidates by relevant work and explicit interest: existing collaborators, creators with an inspectable prototype, and learning groups that want feedback. No contact list was scraped and no invitation sent.
- Decide separately whether/when to activate the disabled free-peer entitlement proposal; preserve purchased balances and agreements. Choose any future allowance only after a configured hard AI budget. No new prices or allowance advertised.
- Confirm existing private scanner/delivery readiness before promoting hosted downloadable releases. Text/link work sharing remains useful independently.
- For provider contract migration, review the current Flux export, sandbox test, drain older sessions and remove documented compatibility. Do not confuse local stubs with provider approval.
- Observe time to first useful action, sharing completion, unanswered/substantive response fraction and wait, reviewer workload, revision after feedback and creator/reviewer return. Inspect linked improvement examples rather than rewarding raw counts.
- Review reports and appeals with reasons and current MFA; protect factual criticism and discourage harassment/unsolicited intensive critique. No AI detector verdicts.
- Confirm backup/recovery ownership and the backend selected-version rollback constraint before a release. Keep all financial, learning and historical work records.

## Release boundary

Both implementation commits were pushed on their existing main branches and automatically deployed. Render serves backend `c85b5b37cca99026316e624a03288dec2ed2a02d`; Cloudflare successfully built frontend `dd207c23fd194349634396cb7cc438c9842b0653`. Anonymous desktop/mobile routes, the interactive timer, new public API reads and50exact asset digests passed. See TRANSFORMATION-CHECKPOINT.md for hosting identifiers and final handoff for subsequent documentation commit hashes. No separate deployment command, production migration, live billing change, or real message was performed. Authenticated workflows were exercised against the real isolated local application; they were not replayed by creating live member content.
