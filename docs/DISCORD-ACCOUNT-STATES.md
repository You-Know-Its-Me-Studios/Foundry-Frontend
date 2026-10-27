# Discord Account States

## Contract and Behavior

`GET /api/discord/account` includes `signing.agreement.state`: `unsigned`, `signed-current`, `signed-valid`, `signed-older`, or `unavailable`. Initial loading is a client request state, not unsigned. `unavailableReason` distinguishes a missing/unpublished/invalid required document from an unverifiable signing receipt. A retained valid receipt includes its original public version, signing timestamp and authorized download URL even when the current document cannot be loaded.

Display summaries use account-and-linked-Discord identity matching plus existing encrypted-evidence/audit verification. The `accepted` eligibility field validates signature evidence against the required document or a compatible published predecessor. Identity requirements, screening, suspension and role worker checks remain authoritative. A Discord role is never signature evidence. General Terms or legacy checkbox acceptance cannot become an electronic signature.

After signing, the mutation response immediately replaces React status and invalidates older reads. Background updates retain the mounted form and entered values. Automatic access reconciliation runs on entering/returning to the account page, throttled to once per 15 seconds; pending membership/access state polls every five seconds for up to two minutes while visible. Relevant actions and shared identity/account changes refresh status. Failures expose contextual retry; the normal completed state has no Check Access button. Detailed operational diagnostics remain in the staff interface. Open Discord is a normal external anchor with `target="_blank" rel="noopener noreferrer"`.

Current signatures display the stored version/date/download, without initial signing choices. Routine revisions retain `signed-valid` with the original version, date and copy. Only applicable express-agreement revisions require another deliberate signature; older receipts always remain available. Missing documents do not describe the member as unsigned. Invalid receipts direct the signer to support instead of inviting a replacement signature. Disconnect preserves history and retains the existing removal of both managed roles. Demo Discord remains inaccessible.

## Live Data Inspection and Recovery

Read-only inspection on 2026-10-26 found one Discord link, zero `policyVersions`, zero `discordConsents`, zero `agreementSignatures`, zero `signatureAudit`, and zero `identityAttempts` in Foundry. The private R2 `private-agreements/v1/` prefix also contained zero signature backups. No account names, IDs, identity payloads or secrets were logged. These findings establish that no retained proof is available now; they do not establish which signatures existed before the owner-reported reset.

The unchanged repository policy documents were republished idempotently with the existing `policies:publish` procedure: Terms and Privacy 3.2, Commercial Access Agreement 1.1, digest `337ac0da789a4fa7f162059c37b8f3b326b2a645cfc2e2c063df00f4b78b47cd`. No acceptance or verification was created. A historical signature cannot be restored or associated with the new account from a Discord role. See PROFILE-PUBLICATION.md for the supported reset/restore procedure.

## Acceptance Matrix

| Case | Verification |
| --- | --- |
| Unsigned and previously skipped | Real React/local Express/Mongo browser flow; public access retained; later signing available |
| Current signature | Explicit unchecked consent and deliberate action with fictional provider evidence; version/date/download appear immediately without reload; initial choices disappear |
| Older signature | Isolated valid historical fixture; prior copy remains downloadable, fresh consent required, two receipts retained |
| Missing document, with/without history | Real isolated policy removal/restore; unavailable state, no false unsigned claim, retry and retained download |
| Pending and failed sync | Paused/failing test Discord transport; signing proof remains visible; contextual retry completes without duplicate signature |
| Initial loading and failed reads | Delayed/503 API response and network failure; no initial signing choices, visible retry and recovery |
| Reconnect, unlink and identity mismatch | Backend/browser checks preserve history, remove roles on unlink, and reject transferring acceptance to another Discord identity |
| Invalid receipt | Backend audit-proof removal test fails closed and reports unavailable, not signed |
| External link | Real isolated browser tab opens through the anchor, original page remains, `window.opener` is null |

Automated provider evidence, Discord transport and email are isolated fixtures, not live identity/Discord acceptance. No real person's ID or agreement was submitted. Production public checks and provider deployment revisions are recorded separately in release evidence.

Evidence: `Frontend/artifacts/didit/local/` contains signed, public-only, older-agreement, missing-document-signed/unsigned, signed-pending-sync, signed-failed-sync and status-read-failed captures. Desktop/mobile and tablet views are opened and inspected, not inferred from compilation. `Frontend/tests/discord/entry.spec.ts` exercises the actual API-backed interface; `Backend/tests/signing.test.ts` covers receipt state, history and integrity. Test helper historical signatures are restricted to `Foundry_test_` databases and never imported by production.

## Release Checks

- Backend full suite: 204 tests across 17 files passed. The focused signing suite adds a history-limit regression (41 signing tests); current receipt selection is independent of the 50-item displayed history. Type checks and production build pass.
- Frontend: 109 unit checks, 16 Worker checks, type checks and production build pass. The existing large-bundle warning remains; no dependencies or deployment settings changed.
- Browser: all 13 Discord/information/shared-identity journeys passed together in installed headless Chrome. This includes real keyboard consent, receipt downloads, deliberate failures/retries, older responses arriving after a successful signature, and a new external tab that leaves Foundry open. Tests retain normal authorization and rate enforcement; loopback-only test controls separate the shared test-IP counters between journeys.
- Opened and inspected screenshots at 1440, 768 and 375 pixels. Earlier profile-publication captures include 1280 as well. A cramped mobile retry action was corrected and recaptured.
- Production policy read returned HTTP 200 with the unchanged Commercial Access Agreement 1.1 hash. Deployment/public browser evidence is saved in `Frontend/artifacts/discord-account/production-verification.json`; compare those revisions with each repository's main commit and provider build before calling a release live. This file does not claim an authenticated human signing check.

Remaining human-only verification: the owner may review/sign from Account → Discord after genuine verification. The agent does not create a real signature, simulate a live identity, or infer acceptance from server membership. The current live database and R2 inspection found no retained signing evidence to recover.
