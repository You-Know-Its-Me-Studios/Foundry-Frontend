# Alloy frontend

Alloy is the native Foundry communication workspace at `/alloy/*`. `AlloyApp` uses the existing `AppProvider`, Foundry account/session, CSRF-aware `request` client, media upload/download service, and React Router. It is mounted outside the Foundry navigation layout. All Alloy styling is scoped below `.alloy-app`.

## Implemented paths

- `/alloy`: attention, group requests, community invitations, work requests, recent conversations, and communities from the authorized API.
- `/alloy/messages`: direct/group conversation creation and existing conversations. `?to=:personId` preselects an authorized person; the explicit creation action uses the same introduction-limited API as other Alloy conversations.
- `/alloy/messages/:conversationId`: persistent messages, paginated history and server-backed threads, deep links to older messages, replies, mentions, reactions, edits/deletion where permitted, pins, reports, mute, blocks, group membership, and room ACL management.
- `/alloy/communities` and `/:communityId`: community templates, appearance, privacy, rooms, membership requests, roles, invitations, ownership transfer, and deletion.
- `/alloy/invites/:token`: explicit invitation review and acceptance.
- `/alloy/search`: authorized people, message, conversation, and shared-work search.
- `/alloy/live`: truthful availability notice. Live calling is not enabled.

`?artifact=:id` opens a worktable beside the conversation. It preserves the composer and conversation component. Raster images support zoom and point comments; entered text/code supports line comments and version comparison. Versions and annotations use the server's version identity. Sharing intent, help/review requests, volunteering, and decision/reference/handoff notes are separate from legal agreement acceptance.

Foundry's navigation, profile/People message links, recruitment actions, support links, and message notifications open canonical Alloy destinations in a new tab. Static anchors use `noopener noreferrer`; asynchronous recruitment actions reserve a tab before the existing API mutation, remove its opener, and navigate from a no-referrer anchor. A blocked tab prevents the mutation, and failed creation closes the reserved tab. The old Workspace inbox component, routes, styles, send/read service methods, and recent-conversations panel are deleted. `/workspace/messages` and its former detail URLs use the normal unavailable page. There is no redirect, alias, notification runtime rewriter, or secondary inbox. Generic Foundry `/api/view` no longer carries conversations or messages; persisted history remains on the backend and is read through Alloy.

## Delivery and recovery

`AlloyUnreadBridge` wraps the router once inside `AppProvider` and owns the shared home feed used by Alloy and the Foundry unread entry point. `useAlloyUnread` exposes the last confirmed aggregate, and `useAlloyUnreadError` exposes refresh failure. Refresh pauses offline and when hidden; hidden polling requires explicit notification opt-in and granted browser permission. Focus, visibility, and online events resume refresh. Demo mode never polls Alloy and redirects its Alloy entry to the canonical production URL.

Browser notifications require explicit opt-in in the Alloy account menu and browser permission. Cross-tab notification claims use Web Locks and a per-account persistent message timestamp; browsers without Web Locks do not emit browser notifications. There is no push worker or closed-browser delivery claim.

Drafts are account/conversation-scoped locally and revision-checked on the server. Unsynced text is retained on errors and conflicts, with an explicit choice to keep this draft or restore the server copy. Local changes are synchronized across tabs; clean drafts refresh from the server. Pending messages retain their original client ID for retries. A polled acknowledgement removes the matching outbox entry and clears only the unchanged corresponding composer.

Marketplace support conversations preserve the case controls outside Alloy. Their composer is text-only and requires the existing minimum message length. Support evidence does not expose edit/delete controls.

## Accepted deferrals

The owner explicitly reduced scope to the majority of Alloy and deferred advanced media and native calling. Voice/video/screen sharing, devices, network recovery, TURN, speaking indicators, live moderation, GLB/3D viewing, and advanced media tooling are not represented as operational. No call button or external meeting-link substitute is presented.

New uploads are limited to the existing validated raster image and UTF-8 text formats. Audio/video preview branches can display existing authorized browser-compatible records, but no new audio/video upload workflow is advertised. PDF/ZIP/build/3D ingestion is not offered because the required clean-scan pipeline is not configured. No scanner or live network verification is claimed.

Calling remains deferred until the backend capability, native media/signaling implementation, relay configuration, and real multi-network permission/recovery tests are available together. Advanced ingestion remains deferred until the supported media validation/scanning pipeline and viewer lifecycle are implemented and tested. These are accepted scope reductions, not completed features.

## Verification

Focused Vitest coverage checks account/conversation storage isolation, original-ID recovery, history reconciliation, strict draft payloads, anchored version identity, thread/context query contracts, stale-device conflicts, competing tabs, slow initial draft restoration, acknowledgement-loss composer recovery, popup blocking/failure, and the shared home feed's visible/hidden/offline lifecycle. The final focused run covered 104 tests across eleven Alloy, app-state, native-service, and authentication files. Unit models do not prove actual device synchronization or network behavior.

`npx playwright test --config playwright.alloy.config.ts` passed four Chrome journeys against an intercepted, test-only API: text/code worktable comments, draft preservation across open/close/reload, message sending, 390px wrapping/composer reachability, Foundry navigation, and asynchronous notification new tabs with `window.opener === null` and empty `document.referrer`.

`npx playwright test --config playwright.alloy-live.config.ts` passed the real persistence journey using a disposable Mongo replica set, ordinary registration/verified test email/session/CSRF, isolated mail, and a local blob adapter. Two fixture users exercised Profile → new-tab DM request → acceptance/reply, community creation/template selection, invitation creation/acceptance, room messages visible to the other account after reload, saved drafts after reload, real raster upload/point annotation, image zoom, and room ACL revocation. Revocation removed the other user's message/worktable/composer and the direct authorized API denied further access. The run also checked empty home, hidden unavailable Live dock entry, modal Tab wrapping/Escape/focus restoration, and absence of browser page errors. Test servers and disposable database are stopped after the suite.

Rendered captures were inspected at 1488px desktop, 820px tablet, and 390px mobile, including focused composer, empty, and denied-access states. A 744×529 CSS viewport at device scale factor 2 exercised the layout equivalent of a 1488px desktop at 200% zoom. This was not native browser zoom or a physical mobile software-keyboard test. Screenshots are under ignored `artifacts/alloy/real/`; the reference visual audit was performed separately by the root task.

This does not establish real browser notification permission/delivery, Safari/Firefox behavior, physical-device keyboards, native calling, TURN/network traversal, advanced media codecs/scanning, or every administration/destructive-management permutation.

## Production release

PR #6 merged as `479230da6fe82d5bf1d7cd8cdb85337843afc7b9`; Backend PR #7 is `6a16c6b7534fa41310bef6e9cde0124ec613a88d`. Cloudflare deployment `4f83c861-50ef-469c-87b4-84c1400f37cf`, version `47874c0a-b8c4-40be-9e37-04c3346ba65b`, serves the production build at https://joinfoundry.xyz/alloy. Five live JS/CSS assets matched locally built bytes. Feature PR and main CI passed; final frontend suite has 260 tests, plus 16 Worker checks and build/typechecks.

The read-only production Chrome check passed for pricing copy, Alloy immediately after News, secure new-tab behavior, retained original page, base/deep authentication return destinations and normal not-found rendering for both retired inbox URL forms. There were no page errors, Discord requests or application writes. All non-read requests were blocked, including seven unrelated Cloudflare telemetry beacons. Authenticated mutations remain isolated-test evidence. No real customer, financial transaction or production conversation was created to test this release. Backend `docs/RELEASE.md` records the verified data contraction and unchanged live payment configuration.
