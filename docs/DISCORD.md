# Discord UI and Acceptance

Account Settings (`/workspace/account`) contains Connect/Disconnect Discord, the exact current policy acceptance, server/screening status, desired/actual role synchronization, recoverable errors, and private reporting. Linking uses the backend's authorization URL; the browser never receives a provider token or bot secret. A disconnected identity does not clear a commercial suspension.

Eligible owned cash-role pages expose Share to Discord. Repeated sharing updates one server-owned card/thread reference. Other paid listing types retain a safe inactive state until their actual purchase workflow is ready. All sharing rules, staff permissions, and report confidentiality are enforced on the API, not by button visibility.

`/moderation/discord` reuses the moderation destination, with staff-only case detail, outcomes/reasons, independent suspensions, diagnostics, and reconciliation. `/foundry link`, `status`, `report`, and staff `sync` run through the backend Gateway.

On the separate demo host, connection confirmation, explicit simulated consent, screening/membership/outage/revocation scenarios (`/demo/controls`), card previews, and reports operate only on `Foundry_Demo`. The main server rejects demo/live transport mixing. The normal site and demo use the same frontend components; no production Discord messages are sent by demo actions.

Typed client and display states: `src/services/discord.ts`, `src/domain/discord.ts`; presentation: `src/components/Discord.tsx`, `src/pages/Discord.tsx`. Backend configuration and operational limits are documented in the Backend repository's `docs/DISCORD.md`.

## Verified Locally

`integration/discord.spec.ts` uses Chrome with an isolated in-memory MongoDB-backed API. It covers account linking and consent, assigned/screening/outage states, an actual persisted card/thread simulation, repeated sharing, contributor-private reporting, ordinary-user denial of moderation access, staff suspension, disconnect/relink without bypass, and restore/recovery. This is browser verification against simulated Discord, not real Discord user OAuth or ordinary-member behavior.

Screenshots are saved under `artifacts/discord/`: connected/disconnected, shared role/card, screening, outage, moderation, suspension; representative desktop 1440, tablet 768, and mobile 375 widths. Mobile overflow found in account actions and long moderation identifiers was corrected and retested. The ignored artifacts folder holds browser evidence without committing session traces or temporary test files.

Live Gateway, webhook registration, and transport verification must be recorded separately. Render's existing free plan does not guarantee continuous bot availability. No hosting upgrade was approved or made.

The backend's live transport test now passed create/update/reconnect/close/private-alert behavior and cleaned its temporary records. Discord accepted the deauthorization Webhook Events endpoint. Human account consent and ordinary-member role/thread/command checks remain unverified live; transport-only success is not presented as full user-journey acceptance. See Backend `docs/DISCORD-ACCEPTANCE.md`.
