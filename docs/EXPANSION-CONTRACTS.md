# Expansion API and Data Contracts

Shared API types are in Backend `src/expansion/models.ts` and Frontend `src/domain/expansion.ts`. Core collaboration types remain in `src/domain`. MongoDB collections have additive indexes/migrations; existing project/profile fields are preserved. Dates use ISO UTC, hours are numeric ranges up to 168, money is integer USD cents, and versioned accepted terms remain immutable.

## Service Boundaries

Frontend construction: `src/services/index.ts`; credentialed request/CSRF handling and hostname selection: `src/services/api.ts`; expansion client: `src/services/expansion.ts`; async UI state: `src/app/expansion.ts`. Components import contracts/hooks, never fixtures or persistence. The optional old IndexedDB adapter remains only for baseline development tests. The deployed live and demo apps both use the API.

Backend construction: `src/app.ts`, runtime `src/config.ts`, shared MongoDB pool in `src/server.ts`. `Store` receives an explicit database; `isShowcase` stores cannot point at Foundry. Production uses one pool with separate Foundry and Foundry_Demo stores. `/api/showcase/domain` mirrors the live `/api` routes through a separate session, storage and payment adapter.

| Surface / Operation | Endpoint | Permissions and Persistence |
| --- | --- | --- |
| Session and accounts | `/auth/*` | Mongo sessions, private account/identity/token collections; public profiles separate |
| Public catalog and domain view | `/catalog/projects`, `/catalog/people`, `/view` | Visibility-aware search, URL filter inputs, sorting and pagination; same-role matching |
| Profiles/projects/recruitment/team/progress | Existing `/profiles`, `/projects`, `/applications`, `/invitations`, `/offers` routes | Existing validated domain service, server authorization, transactions and revision checks |
| Learning and work lists | `POST /community/:kind/search` | Typed filters, any selected value within a filter group, AND across groups, pagination |
| Draft/editor/detail | `GET /community/:kind/:id`, `POST /community/:kind`, `PATCH /community/:kind/:id` | Creator/owner and explicit participant permissions; unpublished/private records protected |
| Workflow actions | `POST /community/:kind/:id/actions` | Central validated publication, review, confirmation, correction, consent, delivery, registration and moderation transitions |
| Private downloads/attachments | `/community/:kind/:id/download/:versionId`, `/attachments/:mediaId` | Entitlement + record permission before fresh five-minute URL; object keys retained server-side |
| Prices, credits, membership, orders | `/commerce/pricing`, `/account`, `/quote`, `/checkout`, `/orders/:id/*`, `/portal`, `/cancel`, `/seller`, `/introduction/:id` | Server pricing/allowance/accepted snapshots; verified account for purchases; private buyer/seller records |
| Payment webhooks | `/payments/webhook` | Raw signed body before JSON/session/CSRF middleware; canonical provider reconciliation |
| Resource bundles | `/creator-bundles`, `/:id/actions` | Admin proposal/funding record, creator consent, period-limited inclusion and withdrawal |
| Fit and recruitment support | `/fit/:roleId/:personId`, `/application-feedback/:id`, `/availability/reconfirm`, `/recruitment/:id/reconfirm`, `/work/:id/to-breakdown` | Declared evidence only, actual applicant/owner permissions, explicit reuse/publication |
| Portfolios | `/portfolio/:id/domain*`, `/portfolio-metadata/:id`, `/portfolio-host/:host` | Unique ownership claims, public metadata only; custom-host boot omits private session initialization |
| Promotion and partners | `/placements`, `/placement-events`, `/partners/:id/click` | Approved/funded inventory, signed actor-bound events, budget transactions and separate conversion records |
| Moderation | `/community-moderation`, `/:id` and existing report routes | Explicit moderator/admin, stored outcomes and listing visibility |
| Business controls | `/administration/*` | Explicit administrator, versioned pricing, orders/refunds, audits, credit reasons, actual conversion records |
| Demo provider/scenarios | Demo namespace `/demo-provider/*`, `/preview/*` | Separate database only; deterministic checkout/onboarding/cancellation/payout/inbox/failure/reset behavior |

Community kinds: resources, contributions, reviews, submissions, references, crews, sessions, rolePlans, wrapUps, products, portfolios, partners, inventory, campaigns, sponsorships, support, engagements and alerts. Member sessions use the `memberSessions` collection; authentication uses `sessions`.

## Important Relationships and Rules

- Contributions link member + actual project membership + deliverable/milestone. Another collaborator confirms the stated contribution. Corrections preserve prior confirmations and require reconfirmation. Pausing/archiving does not erase legitimate credit.
- Review requests, practice submissions and owner references retain their visibility and contextual permissions. Publishing practice work to a portfolio and reusing a wrap-up in Learning are explicit actions.
- A role plan links the existing role/milestone, first deliverable, screening questions/rubric, working requirements and optional confirmed mentor. New accepted membership copies its onboarding context.
- Crews have consented owner/manager/member permissions across projects. Joining a crew is distinct from a project offer or membership.
- Accepted cash offers/professional reviews can become scoped engagements. Both parties agree before checkout. Mentoring and future opportunities do not become cash compensation.
- Existing relationships, applications and replies are free. New proactive outreach debits included allowance first, then purchased credits, in the transaction creating the request. Invalid, blocked, unavailable or live-to-demo destinations cannot consume credits.
- Products preserve purchased file versions and accepted update access. Premium attachments are not automatically made public. Uploads are validated and never executed on the server.
- Sponsored delivery remains separate from organic relevance. Billable events require eligible verified members, omit self/internal traffic, deduplicate actor/day/type, and cannot exceed funded budget. Partner clicks do not establish commissions.
- Matching alerts re-run saved URL filters for eligible Plus members. Analytics record deduplicated signed-in member views and typed activity events, never message contents. Last activity and explicit availability/recruitment reconfirmation have separate dates.

The mock provider is not an authorization boundary. All live operations use server-side validation/permissions. Replacing a payment, storage, domain or HTTP adapter does not require rewriting route screens.
