# Live and Demo Data

Foundry uses two independent MongoDB databases in the existing Atlas cluster:

| Site | Database | API Namespace | Session Cookie |
| --- | --- | --- | --- |
| https://joinfoundry.xyz | `Foundry` | `/api` | `__Host-foundry.sid` |
| https://demo.joinfoundry.xyz | `Foundry_Demo` | `/api/showcase/domain` | `__Host-foundry.demo.sid` |

Both use the same application and connection pool. Collections, accounts, sessions, uploads metadata, credits, subscriptions, orders and moderation records are isolated by database. The live API rejects requests from the demo frontend outside its namespace. Demo routes reject live-site origins. CSRF tokens and HTTP-only cookies are separate. Neither cookie has a shared parent-domain attribute.

## Existing Showcase Migration

On 2026-10-25, `scripts/migrate-showcase.ts` moved only records carrying both `demo: true` and `demoBatch: foundry-showcase-v1` from Foundry into Foundry_Demo. A dry run found no real references. The move copied records and removed that exact source batch in one transaction, preserving identifiers and relationships. It moved 12 projects, 16 profiles, 16 roles and their existing recruitment, team, progress and conversation records. Live sessions were preserved. No real accounts, credentials or OAuth identities were copied.

The migration checks real records, including accounts and nested relationships, and refuses conflicting destination records. Repeating it after the move is harmless. It never drops or resets Foundry.

```sh
npm run data:status
npm run demo:migrate
npm run demo:migrate -- --apply
```

The status command prints counts only. Use the existing ignored Backend `.env`; never print it.

## Demo Behavior

Startup adds missing showcase records only to Foundry_Demo. Its fake identities have no real passwords or OAuth tokens. Morgan is the sample owner/administrator; Avery is a contributor; Jules is a moderator. Other personas show connected recruitment examples. All application-written demo entities carry a demo marker; session infrastructure is also stored only in Foundry_Demo.

The hosted demo uses normal server-side workflow validation with a deterministic payment adapter. It never charges a card, sends real email, calls OAuth providers, pays a seller or writes live R2 objects. Sample reset/verification emails appear in Demo Inbox. Payment success, decline, renewal failure, cancellation, onboarding and payout controls are explicitly simulated.

Demo attachments use limited MongoDB binary storage: 2 MB per file, 20 MB per persona and 100 MB total. Accepted attachments persist until removed or the shared demo is reset. Pending uploads have cleanup/expiry. Access URLs expire after five minutes. Published purchased file versions cannot be silently replaced or deleted.

The Preview area has persona switching, latency, targeted failures and a confirmed **shared demo reset**. Reset deletes only Foundry_Demo application records, restores sample data and clears the current persona. Other visitors share this demo; never use it for confidential information. Live Foundry is unaffected.

The original fixture is preserved in `fixtures/showcase.json`. Seeded `/evidence/*.md` links are normalized to the demo origin so complete sample profiles remain editable through API validation. User-created live data is never reclassified or rewritten by that migration.

## Commercial Data

Main-site payments remain disabled until provider configuration and owner policies are approved. Its free registration, profiles, projects, recruitment, messaging and Learning use real persistence. Demo credits, purchases, payouts, sponsorships and activity remain in Foundry_Demo. They cannot grant live entitlements or enter live business reporting.
