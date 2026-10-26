# Authoritative Product Status

Read this document and UX-JOURNEYS.md before assessing unfinished work. Distinguish implementation, external activation, local acceptance and live evidence. Earlier README limits and release notes describe historical states.

| Capability | Status | Remaining Action | Completion Evidence |
| --- | --- | --- | --- |
| UX/user-journey correction | Previous acceptance overstated publication coverage; corrections verified locally | Confirm this correction’s Render/Cloudflare revisions and public smoke | PROFILE-PUBLICATION.md: incident, negative/recovery browser matrix, supported reset procedure; UX-JOURNEYS.md historical coverage |
| Durable identity and electronic agreements | Deployed; Preserved | Each member completes genuine verification and deliberate acceptance as needed | IDENTITY-STATE.md, DIDIT-SIGNING.md; identity/Discord regression tests. No signature is performed on the owner's behalf |
| Private product delivery and browser upload CORS | Activated; Preserved | Normal entitlement checks and storage maintenance | Existing private delivery Worker, previous real-browser CORS/download checks; Marketplace browser regression suite |
| Marketplace malware scanning | Adapter Implemented; Not Configured | Supply an authorized private scanner; validate genuine scan/failure recovery | MARKETPLACE.md activation record; real uploads remain quarantined until accepted |
| Paid checkout, seller plans and other financial channels | Code/Test Adapters; Live Disabled | Stripe credentials, Connect/capabilities, tax responsibility/registrations and fee-policy setup; real provider test mode before live approval | MARKETPLACE.md and COMMERCIAL.md. PAYMENTS_MODE stays disabled; test/demonstration purchases are not real transactions |
| Discord availability and scheduled jobs | Durable Recovery; Free Hosting | Owner decides whether continuous hosting is necessary | Existing Render free service; durable work resumes after wake. No hosting upgrade authorized |
| Legal/business review for financial activation | Requires Appropriate Professional Review | Review liability/tax registrations, license/refund/seller policies for actual operating countries before enabling cash flows | Existing Marketplace/commercial activation documents; no attorney approval or universal protections claimed |
| Separate game-focused marketplace | Excluded Backlog | Separate future product decision | Explicit exclusion from the UX scope |

No production sample activity was added or reset. User-created records, explicit visibility/availability, follows, consent and purchase rights are retained. Internal readiness belongs in these documents; product UI keeps actionable validation and accurate disabled actions without development-status banners or simulated success.

Current live/demo infrastructure: Cloudflare frontend, Render API, live Foundry and separate Foundry_Demo MongoDB databases, private R2 storage and Resend. Netlify is retired. Deploy through separate private repositories on main; never create a parent repository or expose backend credentials to frontend builds.
