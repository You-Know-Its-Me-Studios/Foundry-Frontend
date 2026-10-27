# Authoritative Product Status

Read this document and UX-JOURNEYS.md before assessing unfinished work. Distinguish implementation, external activation, local acceptance and live evidence. Earlier README limits and release notes describe historical states.

| Capability | Status | Remaining Action | Completion Evidence |
| --- | --- | --- | --- |
| UX/user-journey correction | Publication gaps corrected and deployed | Maintain negative/recovery coverage; owner-authenticated live edits are not performed by the agent | PROFILE-PUBLICATION.md: incident, negative/recovery browser matrix, supported reset procedure; UX-JOURNEYS.md historical coverage |
| Durable identity and electronic agreements | Deployed; no live signature/identity records remain after the reported database reset | Each member needs retained valid evidence or a genuine new verification/signature; no evidence is inferred from Discord roles | IDENTITY-STATE.md, DIDIT-SIGNING.md; identity/Discord regression tests. No signature is performed on the owner's behalf |
| Private product delivery and browser upload CORS | Activated; Preserved | Normal entitlement checks and storage maintenance | Existing private delivery Worker, previous real-browser CORS/download checks; Marketplace browser regression suite |
| Marketplace malware scanning | Adapter Implemented; Not Configured | Supply an authorized private scanner; validate genuine scan/failure recovery | MARKETPLACE.md activation record; real uploads remain quarantined until accepted |
| Paid checkout, seller plans and other financial channels | Code/Test Adapters; Live Disabled | Stripe integration work is preserved separately; configured keys/destinations inspected. Finish sandbox journeys, Connect/capabilities, tax responsibility/registrations and fee-policy setup before live approval | MARKETPLACE.md and COMMERCIAL.md. PAYMENTS_MODE stays disabled; test/demonstration purchases are not real transactions |
| Discord agreement presentation | Implemented; browser acceptance recorded in DISCORD-ACCOUNT-STATES.md | Human-only verification/signing remains voluntary; release revisions are recorded in production-verification.json | Explicit current/older/unsigned/unavailable states; durable receipts, automatic refresh and contextual retry browser coverage |
| Persistent Profile & Account Navigation | Implemented; local browser journey verified | Confirm the deployed asset revision after the main-branch release | UX-JOURNEYS.md account-navigation acceptance; all five destinations, Profile subtabs, direct URLs/reloads/history, keyboard and unsaved-edit coverage at four widths |
| Discord availability and scheduled jobs | Durable Recovery; Free Hosting | Owner decides whether continuous hosting is necessary | Existing Render free service; durable work resumes after wake. No hosting upgrade authorized |
| Legal/business review for financial activation | Requires Appropriate Professional Review | Review liability/tax registrations, license/refund/seller policies for actual operating countries before enabling cash flows | Existing Marketplace/commercial activation documents; no attorney approval or universal protections claimed |
| Separate game-focused marketplace | Excluded Backlog | Separate future product decision | Explicit exclusion from the UX scope |

No production sample activity was added or reset. User-created records, explicit visibility/availability, follows, consent and purchase rights are retained. Internal readiness belongs in these documents; product UI keeps actionable validation and accurate disabled actions without development-status banners or simulated success.

Current live/demo infrastructure: Cloudflare frontend, Render API, live Foundry and separate Foundry_Demo MongoDB databases, private R2 storage and Resend. Netlify is retired. Deploy through separate private repositories on main; never create a parent repository or expose backend credentials to frontend builds.

Account/profile corrections a3d6c0b / 71b2d5d were released successfully. The navigation, Bookmarks, unique-name and portfolio changes are documented in UX-JOURNEYS.md. The owner cancelled browser auditing for this follow-up; new visual/user-journey coverage is not claimed. Payments remain disabled. Release evidence: artifacts/navigation-release.json.
