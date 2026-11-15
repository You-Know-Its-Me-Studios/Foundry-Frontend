# Public Pages Release

| Route | Content and Behavior |
| --- | --- |
| `/about` | Purpose, individual creators/contributors, evidence, AI responsibility, arrangements, learning, actual operator/contact |
| `/how-it-works` | Both recruitment journeys, meaningful evidence, roles/terms, discovery, applications, revision acceptance, progress |
| `/help` | Grouped keyboard-operable native FAQ: accounts, profiles, filters, drafts, recruitment, messages, terms, uploads, privacy, reports, native identity/agreements and eligible payments |
| `/guidelines` | Respect, honest work, AI transparency, IP/confidentiality, recruitment/scope, spam/scams, community listing process, reporting and human moderation |
| `/terms` | Published Terms of Service, owner-supplied operator/contact and 18+ eligibility |
| `/privacy` | Actual collection, visibility, providers, cookies, analytics, Alloy and payment records, retention and manual data-request process |

The operator is You Know Its Me Studios, Saint Augustine, Florida, United States, with 18+ eligibility. The owner-confirmed Zoho contacts are `legal@joinfoundry.xyz` for legal/privacy/copyright matters and `support@joinfoundry.xyz` for account, purchase, billing and general assistance. Both are centralized application defaults. No entity suffix, street address, arbitration/governing-law decision, refund entitlement, or compliance certification was invented. Eligible payment workflows are live; these pages do not advertise escrow or guaranteed payment.

Policies load through `src/services/policies.ts` from the public API. Withdrawn historical publications retain their original ID, digest and revision metadata and redirect public readers to their explicit contact-only replacement. Executed acceptance records distinguish the original acceptance digest from the current document-copy digest when an owner-authorized administrative contact correction changes stored text; corrected downloads label that correction and do not claim the edited copy was originally accepted. The policy reader also substitutes the current centralized legal inbox for an archived operator contact and labels that display correction. Edge HTML, Markdown and the embedded hydration snapshot use the corrected display. The snapshot carries `contactDisplayCorrected` and `sourceDigest` when corrected, distinguishing display text from the original digest-bearing evidence. Current correspondence links recognize only the configured legal and support inboxes. The source release is `src/content/policies.json` and the identical Backend `policies/public-policies.json`. Publish a new reviewed version through Backend `npm run policies:publish`; never silently replace accepted text. Failed loads show a recoverable error rather than a draft or fabricated fallback.

Other content is in `src/pages/LiveInformation.tsx`. `src/content/information-metadata.ts` supplies page-specific title/description/social metadata and Layout sets canonical URLs. Footer destinations use actual titles. Registration states 18+ and links to the policies and guidelines.

Public navigation links to Foundry's actual discovery, learning, membership, Alloy and legal pages. It does not advertise a separate sample application.

## Verification

The original public-page release directly loaded all six routes in Chrome at 1440, 768 and 375 pixels, checking headings, document titles, description tags, in-page link targets, horizontal overflow and keyboard FAQ expansion. Historical full-page screenshots are in `artifacts/discord/page-{about,how-it-works,guidelines,terms,privacy,help}-{width}.png`. These records describe that release rather than the current revision.

No tests, lint, typechecks, builds or browser QA were run for the current implementation pass. Source inspection and diff review do not establish runtime success.

The original read-only production check loaded the six public pages at 1440 and 375 pixels and inspected metadata and the published policy version. Its historical screenshots use `artifacts/discord/live-{page}-{width}.png` and `-viewport.png` names. It made no purchases or content mutations.

Backend policy tests verify owner facts, immutable/idempotent publication, historical reads, validation, and that publication never records consent for a member. Account closure/export and broad deletion remain manual support requests, not a self-service feature. Current financial capability and release evidence are tracked separately in PRODUCT-STATUS.md.
