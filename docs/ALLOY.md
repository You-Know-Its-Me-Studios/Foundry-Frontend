# Alloy frontend

Alloy is the native Foundry communication workspace at `/alloy/*`. `AlloyApp` uses the existing `AppProvider`, Foundry account/session, CSRF-aware `request` client, media upload/download service, and React Router. It is mounted outside the Foundry navigation layout. All Alloy styling is scoped below `.alloy-app`.

The current community layout replaces the earlier single-sidebar design with a distinct community icon rail, contextual Communities/People sidebar, and remaining-width workspace. Desktop widths are 92/320px; 768–1099px uses 72/264px. Below 768px, navigation is a full-height application view with Back, while the active conversation remains mounted. There is no dock, marketing-width application container, or modal navigation drawer.

Alloy defaults to its own plum/coral palette and dedicated interlocking emblem. Previously saved themes and accents remain available; ambiguous saved graphite/gold snapshots are not reset. The community banner uses actual authorized artwork/member previews/project links. Ordinary chat owns a scrolling feed and bottom composer. Artifact review pairs work with a 360px discussion panel from 1440px, and uses mounted Work/Discussion views below that width. Community creation, new conversations and settings remain pages.

This correction is released through Backend `feat/alloy-plum-defaults` and Frontend `feat/alloy-plum-community-shell`, Backend first. It needs no data migration. Only compilation and production builds are run locally for this correction; no browser automation, screenshots, new tests or separate QA pass are authorized. Existing CI remains unchanged. The historical browser evidence below describes the preceding implementation, not this visual correction.

## Implemented paths

- `/alloy`: attention, group requests, community invitations, work requests, recent conversations, and communities from the authorized API.
- `/alloy/messages`: existing conversations and the New Conversation entry.
- `/alloy/messages/new`: direct/group conversation creation as a page. `?to=:personId` preselects an authorized person; creation uses the existing introduction and acceptance rules.
- `/alloy/messages/:conversationId`: persistent messages, paginated history and server-backed threads, deep links to older messages, replies, mentions, reactions, edits/deletion where permitted, pins, reports, mute, blocks, group membership, and room ACL management.
- `/alloy/communities`: the authorized community directory; `/alloy/communities/new` is the setup page with template, name, description, membership, accent, uploaded artwork and preview.
- `/alloy/communities/:communityId`: overview; `?view=conversations`, `?view=work` and `?view=rooms` expose real authorized community content. Rooms are persistent text/work spaces, not a calling claim.
- `/alloy/communities/:communityId/settings`: appearance; `/settings/members`, `/settings/roles`, `/settings/invitations` and `/settings/rooms` are normal management pages with permission gates. Ownership transfer retains its explicit inline confirmation. Only community deletion keeps a brief confirmation dialog.
- `/alloy/settings`: saved appearance, notifications, communication/privacy and account controls. Appearance supports plum/graphite/light/device themes, independent accents, text size, spacing and reduced motion within Alloy. Hardware input/output selectors are absent while calling is unavailable.
- `/alloy/invites/:token`: explicit invitation review and acceptance.
- `/alloy/search`: authorized people, message, conversation, and shared-work search.
- `/alloy/live`: truthful availability notice. Live calling is not enabled.

`?artifact=:id` opens a worktable beside the conversation. It preserves the composer and conversation component. Raster images support zoom and point comments; entered text/code supports line comments and version comparison. Versions and annotations use the server's version identity. Sharing intent, help/review requests, volunteering, and decision/reference/handoff notes are separate from legal agreement acceptance.

Conversation search now runs in its scoped toolbar field. People, settings, room permissions, work sharing and help/reference tools use in-page task views selected by `?panel=...`. The retired search task branch and its page-only regression cases are deleted. `?artifact=:id&version=new` opens version publishing with the same author/send permission gate as the visible action. Brief reporting and destructive confirmations remain dialogs. Late request completions cannot reopen an abandoned task or close a newly reopened one; the task guard checks navigation generation again after refresh.

Foundry's navigation, profile/People message links, recruitment actions, support links, and message notifications open canonical Alloy destinations in a new tab. Static anchors use `noopener noreferrer`; asynchronous recruitment actions reserve a tab before the existing API mutation, remove its opener, and navigate from a no-referrer anchor. A blocked tab prevents the mutation, and failed creation closes the reserved tab. The old Workspace inbox component, routes, styles, send/read service methods, and recent-conversations panel are deleted. `/workspace/messages` and its former detail URLs use the normal unavailable page. There is no redirect, alias, notification runtime rewriter, or secondary inbox. Generic Foundry `/api/view` no longer carries conversations or messages; persisted history remains on the backend and is read through Alloy.

## Delivery and recovery

`AlloyUnreadBridge` wraps the router once inside `AppProvider` and owns the shared home feed used by Alloy and the Foundry unread entry point. `useAlloyUnread` exposes the last confirmed aggregate, and `useAlloyUnreadError` exposes refresh failure. Refresh pauses offline; background alerts require explicit device opt-in and the supported browser capability. Focus, visibility, and online events resume refresh. Demo mode never polls Alloy and sends its Alloy entry to the canonical production URL.

Notification choices are saved per authenticated account and respect shared Foundry restrictions, muted conversations and current room access. Community alerts default to mentions; explicit overrides can be reset, including the caller's own departed-community entries. Browser notifications and sounds are separate device choices in Settings. Browser permission, Web Locks and browser audio interaction requirements remain real constraints. Cross-tab alert claims use the original message identity. There is no push worker or closed-browser delivery claim.

Drafts are account/conversation-scoped locally and revision-checked on the server. Unsynced text is retained on errors and conflicts, with an explicit choice to keep this draft or restore the server copy. Local changes are synchronized across tabs; clean drafts refresh from the server. Pending messages retain their original client ID for retries. A polled acknowledgement removes the matching outbox entry and clears only the unchanged corresponding composer.

New conversation and community setup drafts survive normal navigation and reload, scoped to the account and route. Community appearance, role, room and invitation drafts also retain their editable fields. Creation request keys are durable: retries reuse the same authorized result, and changed payloads conflict instead of silently creating duplicates. A response from an unmounted setup page does not navigate away from a newer page or clear its changed draft. Room/invitation role selections are sent intact for server validation; unavailable roles are not silently dropped into broader access.

Alloy's themed Select uses a scoped popup with keyboard navigation, selection and Escape/focus restoration. Pointer focus in search does not add an extra outline; keyboard focus remains visible on the search control. Alloy appearance preferences do not change the main Foundry theme.

Marketplace support conversations preserve the case controls outside Alloy. Their composer is text-only and requires the existing minimum message length. Support evidence does not expose edit/delete controls.

## Accepted deferrals

The owner explicitly reduced scope to the majority of Alloy and deferred advanced media and native calling. Voice/video/screen sharing, device selection, network recovery, TURN, speaking indicators, live moderation, GLB/3D viewing, and advanced media tooling are not represented as operational. No call button, inactive hardware selector or external meeting-link substitute is presented. Device selectors belong only to a future working call implementation with actual device enumeration and permission handling.

New uploads are limited to the existing validated raster image and UTF-8 text formats. Audio/video preview branches can display existing authorized browser-compatible records, but no new audio/video upload workflow is advertised. PDF/ZIP/build/3D ingestion is not offered because the required clean-scan pipeline is not configured. No scanner or live network verification is claimed.

Calling remains deferred until the backend capability, native media/signaling implementation, relay configuration, and real multi-network permission/recovery tests are available together. Advanced ingestion remains deferred until the supported media validation/scanning pipeline and viewer lifecycle are implemented and tested. These are accepted scope reductions, not completed features.

## Historical verification before the plum/coral correction

The final local layout browser suite passed; its run marker is `artifacts/alloy-layout-results/.last-run.json`. It uses the isolated Express/Mongo replica-set harness, ordinary test sessions/CSRF, isolated mail and local blobs. The saved-preferences journey verifies actual persistence after reload, theme isolation from Foundry, opened graphite/light menus, keyboard Escape/focus return, pointer and keyboard search states, and the in-page new-conversation draft. The membership journey covers in-page community setup/invitations, two-account conversation acceptance and messages, drafts after reload, a real raster upload and point comment, a populated worktable and revocation of room access.

Current captures are under `artifacts/alloy-layout/`: empty home, ordinary chat, populated worktable, community setup, new conversation, settings, opened dropdowns, search focus, mobile navigation/composer and denied access. Desktop captures include 1488 and 1920px; tablet is 820px and mobile is 390px. The 744×529 viewport at device scale factor 2 is a 200%-zoom-equivalent layout check, not native browser zoom or a physical software-keyboard test. Unit checks additionally cover settings/account isolation, creation retries, permissions, unchanged drafts after late responses and preservation of room restrictions. No live customer or provider mutation is part of this layout verification.

The following records describe the earlier integration baseline, not the latest layout's deployment:

Focused Vitest coverage checks account/conversation storage isolation, original-ID recovery, history reconciliation, strict draft payloads, anchored version identity, thread/context query contracts, stale-device conflicts, competing tabs, slow initial draft restoration, acknowledgement-loss composer recovery, popup blocking/failure, and the shared home feed's visible/hidden/offline lifecycle. The final focused run covered 104 tests across eleven Alloy, app-state, native-service, and authentication files. Unit models do not prove actual device synchronization or network behavior.

`npx playwright test --config playwright.alloy.config.ts` passed four Chrome journeys against an intercepted, test-only API: text/code worktable comments, draft preservation across open/close/reload, message sending, 390px wrapping/composer reachability, Foundry navigation, and asynchronous notification new tabs with `window.opener === null` and empty `document.referrer`.

The earlier real-persistence browser journey used a disposable Mongo replica set, ordinary registration/verified test email/session/CSRF, isolated mail and a local blob adapter. It exercised Profile → new-tab DM request → acceptance/reply, membership/invitation, messages and drafts after reload, raster upload/point annotation, image zoom and room ACL revocation. Revocation removed the other user's message/worktable/composer and the direct authorized API denied further access. Those baseline records remain evidence of the original integration; the current page-based flows are covered by the layout run above.

Rendered captures were inspected at 1488px desktop, 820px tablet, and 390px mobile, including focused composer, empty, and denied-access states. A 744×529 CSS viewport at device scale factor 2 exercised the layout equivalent of a 1488px desktop at 200% zoom. This was not native browser zoom or a physical mobile software-keyboard test. Screenshots are under ignored `artifacts/alloy/real/`; the reference visual audit was performed separately by the root task.

This does not establish real browser notification permission/delivery, Safari/Firefox behavior, physical-device keyboards, native calling, TURN/network traversal, advanced media codecs/scanning, or every administration/destructive-management permutation.

## Earlier production release

This receipt is the deployed integration baseline. It does not include the local horizontal Foundry redesign or Alloy layout correction described above.

PR #6 merged as `479230da6fe82d5bf1d7cd8cdb85337843afc7b9`; Backend PR #7 is `6a16c6b7534fa41310bef6e9cde0124ec613a88d`. Cloudflare deployment `4f83c861-50ef-469c-87b4-84c1400f37cf`, version `47874c0a-b8c4-40be-9e37-04c3346ba65b`, serves the production build at https://joinfoundry.xyz/alloy. Five live JS/CSS assets matched locally built bytes. Feature PR and main CI passed; final frontend suite has 260 tests, plus 16 Worker checks and build/typechecks.

The read-only production Chrome check passed for pricing copy, Alloy immediately after News, secure new-tab behavior, retained original page, base/deep authentication return destinations and normal not-found rendering for both retired inbox URL forms. There were no page errors, Discord requests or application writes. All non-read requests were blocked, including seven unrelated Cloudflare telemetry beacons. Authenticated mutations remain isolated-test evidence. No real customer, financial transaction or production conversation was created to test this release. Backend `docs/RELEASE.md` records the verified data contraction and unchanged live payment configuration.
