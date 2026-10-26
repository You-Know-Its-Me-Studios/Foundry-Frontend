# Discord UI, Identity, and Signing

Account Settings (`/workspace/account`) reuses Discord OAuth, authorized joining, independent Foundry Linked/Agreement Signed status, rules screening, retries, unlinking, and private reporting. The footer points to authenticated website entry. No reusable invite is exposed. The demo has no Discord account, sharing, simulation, or entry controls; its corresponding backend routes return 403.

Continue Without Signing preserves otherwise eligible public access without Didit. Commercial access additionally needs approved identity evidence and an explicit signature of the required Foundry Commercial Access Agreement, Version 1.1. General Terms and previous checkbox acceptance cannot satisfy its signing requirements. Historical acceptance is retained.

The signing panel presents the complete current document and an unsigned download, Full Legal Name, identity privacy disclosure, hosted verification, clear provider/name states, an unchecked electronic-consent checkbox, and deliberate Sign Agreement. Verification alone never signs. A correction path supports Unicode/international and single names; unsupported differences use the existing support contact. Names remain private. A confirmed signature exposes Download Signed Agreement and retained history, including after unlink. The backend stores exact immutable content, evidence, timestamps and encrypted backup before role work.

The browser return only triggers an authenticated status check. It does not trust URL approval, session, account or workflow parameters. All role eligibility, current-document selection, identity binding, matching, consent, storage, download authorization and synchronization run server-side. Payments remain disabled. Existing sharing cards/threads, commands and moderation are preserved.

Typed boundaries: `src/domain/signing.ts`, `src/domain/discord.ts`, `src/services/discord.ts`. Presentation: `ElectronicSigning.tsx`, `DiscordEntry.tsx`, and `Discord.tsx`. Detailed backend contracts, storage/recovery, provider configuration and human acceptance limits: Backend `docs/DIDIT-SIGNING.md`.

`npm run test:discord` runs six headless journeys against isolated real Express/MongoDB with deterministic Didit, Discord, email, and archive fixtures. It covers skip/later signing, exact document/consent, name correction, private download, reload/reconnect, screening/age, spoofed callbacks, legacy consent, provider/storage errors, preserved input and role retry. Screenshots: `artifacts/didit/local/`, widths 1440, 768 and 375. These are synthetic tests, not a human identity verification or real agreement acceptance.

Only the human signer may perform the real Didit flow, liveness and acceptance. No real identity documents or live verification sessions are used by the agent. Provider workflow inspection and private R2 synthetic-object checks are recorded separately from identity-journey acceptance.

## Authorized Release

The owner explicitly authorized the Didit release and production configuration. Check the deployed backend, webhook configuration, private storage and published policies before pushing the frontend. The existing Cloudflare Workers Git integration deploys main. GitHub Actions verifies the frontend without a Netlify deployment: that project has been deleted. Keep Learning changes and unrelated work intact, and combine completed frontend changes into one release. Human ID/liveness verification and deliberate signing remain the signer's acceptance check.
