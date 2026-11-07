# Profile Publication and Database Recovery

## Incident Evidence

On 2026-10-26, the pre-fix browser accepted an empty publication preview, returned HTTP 422 when Publish Profile was pressed, and rendered the error outside the open modal. The dialog contained no error. This was reproduced with a newly registered, isolated account; the original screenshots are in Frontend/artifacts/profile-publication/before.

A read-only check of live `Foundry` found one account and one profile but no `meta._id=domain`. No private identity details or credential values were inspected or recorded. The same state was reproduced in an isolated MongoDB replica set while the original Express process remained running: registration returned 201, subsequent onboarding saves returned 409 repeatedly, and `/ready` incorrectly returned 200. This confirms the missing-initialization path in the reported incident; historical production request traces are unavailable, so it does not classify every earlier 409.

The previous journey acceptance record covered successful publication and a failure on a different preferences form. It did not cover invalid onboarding, errors inside publication preview, or a database removed beneath a running process. Its blanket completion claim was too broad. This record supersedes those claims for onboarding/profile publication.

## Corrections

- Both repositories contain the same `src/domain/profile-publication.ts` contract: display name 2–80, handle 3–30 lowercase letters/numbers/underscores, headline 3–200 for publication, bio 20–12,000 for publication, and a discipline or work sample. Basic fields are validated together. Private saves and Choose Later do not require publication-only content. Existing profile choices are preserved.
- Fields explain requirements before submission, expose associated hints/errors, show an invalid border and focus the first correction. Preview is gated by validation. Settings switches to the relevant section before focusing it.
- Profile preview shows pending progress, blocks duplicate submits and displays server, validation, network and conflict failures within the open dialog. Edit Highlighted Fields returns to the retained input. Success waits for shared-state refresh before onboarding navigation. Publication from profile settings also completes onboarding.
- Error summaries retain field identifiers and do not repeat an identical general and field message. Minimum and maximum text errors are distinct.
- Get Feedback has no empty filter panel. Portfolio creation explains the work-sample prerequisite before offering Add Work Sample, with Continue to Portfolio Editor on return. Account destinations are in a compact disclosure; profile sections use Privacy & Visibility.
- Readiness and API requests check domain initialization. Missing initialization rebuilds indexes/migrations idempotently and preserves records. Existing revision counters are never reset. Metadata receives a database generation; snapshots are tied to that generation, preventing pre-recovery snapshots from committing even if revision numbers coincide. Account creation checks the metadata increment within its transaction, so missing state cannot leave a successful orphan registration.
- A missing/malformed initialization state returns recoverable 503, an exhausted concurrent-revision retry returns 409 with retry guidance, and duplicate-key conflicts have a separate response (including a handle field when applicable). Diagnostics log only initialization event/reason, never request content or credentials.

## Supported Database Reset / Recovery Procedure

Routine deployments do not require a database reset. Never drop `Foundry` or restore over it as a test.

For an explicitly authorized administrative reset or restore: first take and verify the intended backup, confirm the exact database and retention implications, stop all API and background-worker processes writing to it, perform the separately approved operation, restart the backend, and require `/ready` to succeed before reopening traffic. Startup rebuilds indexes and migrations. Sign in again after session data has been removed. Stored content and historical records erased by an administrator require their backup; initialization does not reconstruct them. Verify policy/content availability separately after any restore.

If metadata alone is unexpectedly missing, the next readiness/API check performs safe initialization without deleting accounts or profiles. It creates a new generation only when that information was lost and starts that generation's revision counter; it does not rewrite a surviving revision. Old snapshots fail their generation check. Invalid surviving revision values or index/migration failures fail closed; investigate and restore correct metadata/data from a backup rather than assigning an arbitrary revision. The safe recovery fallback does not make dropping a live database a supported operating practice.

## Acceptance Checklist

| Journey | Implementation | Verification |
| --- | --- | --- |
| Register, private defaults, optional Later | Complete | Real Chrome registration UI, captured verification email, Later with incomplete unsaved public choice, API persistence and reload |
| Blank, partial, short and long publication | Complete | All relevant errors together, no save/preview on invalid input, accessible error associations and first-invalid focus; 375/768/1280/1440 captures |
| Public and members-only publication | Complete | Intentional preview/publication, pending state, repeated clicks create one request, shared UI update, reload, anonymous and second-member audience checks |
| Validation failure within preview | Complete | Injected HTTP 422 inside real React journey; visible error, return/focus, retained input, correction and successful persisted retry |
| Network, server and revision failure | Complete | Explicit network abort/503/409 injections; dialog error retained and actual API retry succeeds. Backend independently verifies real concurrent writes |
| Duplicate handle | Complete | Actual backend 409 with a second account; dialog field error, return/focus, corrected save and reload |
| Database recreation while running | Complete | Isolated MongoDB only; unchanged running API recovers registration, publication and readiness. Separate metadata-loss, stale snapshot, concurrency and malformed-revision tests |
| Portfolio prerequisite and return | Complete | Explanation before navigation, saved case study, destination-specific return to editor |
| Get Feedback and account navigation | Complete | Real desktop/mobile pages, no empty filters, compact account menu, clear privacy controls, Escape/focus recovery |
| Production release | Confirmed Live | Confirmed live: Backend `7835f051c6de3999c35da06d21dc5e7e2a795b50` (Render `dep-dbfrvgks728c739onqq0`); Frontend `59d051e62a4d748d263adc9126dd9dc46ac02e21` (Cloudflare build `5d0f2c56-38c6-4dbe-ae60-f23ac88dfe00`). Live public Chrome checks passed at 1440 and 375; readiness and recovered metadata verified while the existing account/profile counts remained one each. Authenticated negative/recovery journeys use isolated records. |

## Checks and Evidence

- Backend: 199 tests in 17 files, including 11 new publication/database checks. TypeScript and production build pass.
- Frontend: 109 tests in 16 files, including validation/accessibility/error regression checks; TypeScript and production build pass. Local Cloudflare Worker routing: 16 checks pass.
- Real Chrome against isolated Express/MongoDB: four existing UX journeys plus eight publication/recovery journeys. Network failures are deliberately injected; successful retries and audience enforcement use the real local API/database. Emails are captured; no real messages or identity checks occur.
- Screenshots: Frontend/artifacts/profile-publication/before and after. Opened and examined failure, correction, modal retry, saved audiences and portfolio prerequisite at desktop/mobile, plus tablet profile visibility. Production smoke is recorded separately in Frontend/artifacts/profile-publication/production.
- No Discord/identity logic, legal acceptance, payment mode, provider configuration, prices or entitlements changed. No production data dropped or test activity seeded. No new dependencies.
- Existing large frontend bundle warning remains. No lint script exists. Owner-authenticated production publication is not performed on the owner's behalf; isolated browser evidence and deployed public smoke must be reported separately.

## Historical Agreement Recovery Inspection — 2026-10-26

The former account-state release inspected production read-only and found one Discord link, zero published policy records, zero checkbox consents, zero agreement signatures/audit records/identity attempts, and no private R2 signature backups. These dated findings did not establish which signatures existed before the owner-reported reset. Policy publication restored Terms/Privacy 3.2 and Commercial Access Agreement 1.1 (digest `337ac0da789a4fa7f162059c37b8f3b326b2a645cfc2e2c063df00f4b78b47cd`) without creating acceptance or verification. An external role could not restore a missing signature.

The release recorded 204 backend checks, 109 frontend unit checks, 16 Worker checks and 13 isolated integration/information/identity browser journeys, with inspected 375/768/1440 captures. Its deployment/public read evidence remains at `Frontend/artifacts/discord-account/production-verification.json`; earlier screenshots remain in `Frontend/artifacts/identity/`. This is historical release evidence, not support for the retired integration or a human signing claim. Current native signing is documented in the backend’s IDENTITY-SIGNING.md.
