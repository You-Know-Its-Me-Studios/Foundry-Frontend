# Foundry Route And Layout Inventory

Navigation updated 2026-10-28 for the local Foundry horizontal redesign and Alloy page layouts. The original comprehensive spacing inventory was inspected on 2026-10-27 across app/pages/components and imported stylesheets, including `pages/security.css`. Current representative browser coverage is recorded in EDITORIAL.md and ALLOY.md; this table does not claim that every route/state was browser-tested or that the new layouts are deployed.

**Changed** includes a traced consumer of a shared rule. **Consistent** means the inspected component already supplies appropriate spacing/wrapping and its markup was retained. Conditional states were inspected in code, not populated in production.

## Shared Layout Coverage

| Area | Result |
| --- | --- |
| Layout, WorkspaceLayout, AccountLayout | Horizontal main-site header, responsive navigation/account and contextual Workspace menus; active destinations and persistent Account settings routes retained. Main-site rail/offsets removed; container layouts remain available-width aware. |
| PageHead, section headings, back links | Changed wrapping title/action rows, bounded children and gaps. Removed narrow action-width overrides. Back links have vertical inset and following separation. |
| Buttons, text links, actions, stack-actions | Changed shared wrapping gaps and bounded breakable labels; icons retain size. Existing button heights/type styles retained. Stack actions already supplied explicit gaps. |
| Panels, form-stack, content-stack, fields | Changed shared spacing scale/padding; stack parents own gaps without accumulating child margins. Previously bare vertical forms now use form-stack. Field rows and grids fit the available width, including dialogs; zero-gap breakpoint overrides removed. |
| Modal, Empty, ErrorBox, Loading, Unavailable, RequireSession, DataState | Changed boundary spacing: no negative close-button margin, long errors wrap, bounded empty-state padding. Loading/retry/permission behavior unchanged. |
| Tags/chips, metadata, records, pagination, tabs | Changed explicit wrapping/gaps, bounded definition rows. General form-grid and product wishlist chips now use shared layouts. |
| FilterPanel, NotificationMenu, selects | Existing interaction retained. FilterPanel's React 900px modal boundary remains authoritative; container queries do not hide its desktop form. Popovers keep viewport-bounded scrolling. |
| Images, tables, browser games | Appropriate media ratios/fit, table-owned scrolling and game viewport retained. No new clipping used to conceal layout defects. |

## Public Routes

All Foundry-host routes below use Layout. Custom portfolio hosts deliberately bypass Foundry authentication initialization.

| Routes | Page / Variants Reviewed | Result |
| --- | --- | --- |
| `/` | Home: welcome/project search, real project spotlight, invitation, permitted news, Learning, compact footer, loading/errors | Current two-column layout under the horizontal header, with a thin divider and narrow-screen stacking. Former 40rem blocks and empty center gutter removed; actual empty/public content and labeled populated/error fixtures checked locally. |
| `/news` | News, NewsStory: categories, attribution/licenses, image/text, counts/pagination, empty/error | Adaptive directory tracks and shared gold theme; homepage news placement revised. Editorial eligibility and attribution unchanged. |
| `/projects`, `/people` | Discovery: filter/search/sort, saved searches, chips, cards, pagination | Changed shared grids/toolbars/rows; filter modal and long selected values inspected. |
| `/projects/new`, `/projects/:projectId/edit` | ProjectEditor: initial draft, steps, terms/compensation, preview, validation/unsaved modal | Changed form stacks, responsive fields and editor step wrapping. |
| `/projects/:projectId` | ProjectDetail: cover, anchors, evidence, roles, team, updates, sidebar | Changed available-width detail/sidebar layout, team grid and actions; media/navigation preserved. |
| `/projects/:projectId/roles/:roleId` | RoleDetail, application fields/dialog, eligibility | Changed two-column/forms/action spacing. |
| `/people/:personId` | PersonDetail: portfolio/experience, invitation/report dialogs | Changed wrapping profile actions and galleries; removed manual alignment offsets. |
| `/learning` | Learning resources: types/formats, filters, cards, empty/error | Changed adaptive grids and shared headings/toolbar. |
| `/learning/sessions`, `/learning/sessions/:id` | Sessions/challenges directory/detail, registration/submission/host states | Changed event-board tracks and detail stacks; dates and controls preserved. |
| `/learning/start/:path` | LearningStart: join/project/work paths | Changed adaptive journey grids; guide content/next actions retained. |
| `/learning/resources/:id` | RecordDetail resource: free/paid/Plus/locked, contents/files and practice work | Changed one header stack for tags/title/intro/actions/byline. Save Resource separated from the divider. Removed the 38px byline margin plus 32px first-heading margin. Body/section stacks and side controls aligned. |
| `/learning/challenges/:id`, `/learning/submissions/:id` | RecordDetail challenge (a session of kind `challenge`) and practice submission. `/learning/:id` redirects to `/learning/resources/:id`; `/community/resources|sessions|submissions/:id` redirect to their `/learning/` address. |
| `/community/:kind/:id` | RecordDetail and compatibility redirects | Changed shared bodies/modals. Inspected contributions, references, submissions, sessions, engagements, recruitment plans, funding, wrap-ups, sponsorships, promotions and historical portfolio/alert variants. Product/partner redirects preserved. |
| `/card/:token` | BusinessCardPage: a shared business card for anyone with the link, standalone like portfolios (no header/footer), loading/unavailable states, Save Contact downloads a vCard | Served by the Worker as the application shell with `noindex`; disallowed in robots.txt. |
| `/portfolio/:personId`, custom portfolio hosts | PublicPortfolio/CustomPortfolio: editorial/compact/gallery, work/contact, loading/error/permissions | Changed adaptive galleries and wrapping headers; standalone responsive layout retained. |
| `/marketplace` | Product directory/search/filters/cards | Changed adaptive tracks, metadata and actions. |
| `/marketplace/sell` | StartSelling: eligibility/explicit creation. Shows Founding Creators status only to a member already in the program; it does not link to the application | Changed shared panels and creation fields. |
| `/founding-creators` | FoundingCreators: program page and application form for people the owner invites to apply (no account needed). Nothing on the site links to it; figures come from `GET /creator-program/status` and the membership catalog | Served by the Worker as a noindex application page. |
| `/creators/invitation` | CreatorInvitation: opened from the invitation email; a signed-out visitor creates an account or signs in and returns to accept | Served by the Worker as a noindex application page. |
| `/marketplace/products/:id`, `/workspace/marketplace/products/:id/preview` | Product/guarded preview: game/software media, licenses, purchase, reviews, support/report | Changed authoritative purchase layout/padding, width-based stacking, review forms. Prices and controls unchanged. |
| `/stores/:id` | Store branding, featured game/catalog | Changed wrapping feature rows and catalog; branding bounded. |
| `/marketplace/cart` | Guarded seller groups, free/paid/preorder/quote/error | Changed field/action/cart-row spacing; payment behavior unchanged. |
| `/marketplace/seller-agreement` | SellerAgreement | Consistent prose; shared headings/actions inherit corrections. |
| `/products/:id` | Marketplace compatibility redirect | Consistent; routes unchanged. |
| `/learning/tools` | Partner tools directory, shown when the `partner-tools` flag is on; otherwise redirects to `/learning` | Consistent. |
| `/pricing` | Membership, introductions, seller plans, price/benefit definitions. The partner learning row and its catalog read appear only while the `creator-partnerships` flag is on | Changed width-aware stacking and definition/plan tracks. Commercial rules unchanged. |
| `/how-it-works`, `/about`, `/guidelines`, `/terms`, `/privacy`, `/commercial-access-agreement` | LiveInformation: public information and published policies | Consistent section structure; shared headings/actions corrected. |
| `/help` | Help sections, expanded details/support links | Consistent sections; shared controls corrected. |
| `/sign-in`, `/register` | Account authentication | Changed content-driven account grid and vertical forms. |
| `/onboarding` | Optional onboarding, profile/privacy, Later, Preview Profile dialog | Changed field/action spacing; defaults and existing preview behavior retained. |
| `/sign-in/mfa` | MfaChallenge: TOTP/recovery/error/retry | Existing form-stack/actions consistent; shared padding/gaps apply. |
| `/verify-email`, `/forgot-password`, `/reset-password` | Confirmation/password setup/recovery/status/error | Changed account-status stack and forms. |
| `*`, router error boundary | Unavailable/RouteError | Changed explicit separated recovery actions/content stack. |

## Workspace And Privileged Routes

All `/workspace` child routes use WorkspaceLayout. Account settings additionally use AccountLayout. Existing authorization is unchanged.

| Routes | Page / Variants Reviewed | Result |
| --- | --- | --- |
| `/workspace` | Dashboard: first-use/creator activity/incoming obligations | Changed responsive summary/dashboard tracks and rows; artificial summary heights removed. |
| `/workspace/projects` | Create Project, owned and joined projects, drafts | Recruitment is a subsection of Projects. |
| `/workspace/recruitment` | Applications/applicants/invitations/offers/interest | Changed filters/records/actions. |
| `/workspace/applications/:applicationId`, `/workspace/invitations/:invitationId`, `/workspace/offers/:offerId` | Review/discuss/offer/revise/accept/decline | Changed responsive columns, form stacks, revision rows; removed left-offset hacks. |
| `/alloy/*` | Native conversations, communities, worktable and search | Standalone sidebar/header and scoped appearance. Foundry message actions open canonical Alloy in a new tab. Retired `/workspace/messages` URLs have no route/alias and use the normal unavailable page; the authorized production audit found no matching stored notification/email links to migrate. |
| `/alloy/messages/new`, `/alloy/communities/new` | New conversation and community setup | Normal pages with account-scoped drafts and durable creation retries; community artwork/template preview. |
| `/alloy/settings`, `/alloy/communities/:communityId/settings/:section?` | Account/application preferences and community management | Saved scoped settings; community appearance, members, roles, invitations and rooms use real permission gates. Only brief community deletion confirmation remains modal. |
| `/alloy/messages/:conversationId?panel=...`, `?artifact=:id&version=new` | Conversation tools, shared-work creation and version publishing | Search, people, settings, room permissions, help requests and work/reference tools use navigable in-page task views. Late task responses cannot reopen a departed URL; the version URL uses the same author/send-permission gate as its action. Brief message deletion and reporting dialogs remain. |
| `/workspace/saved` | SavedItems: project/person/resource bookmarks, wishlist | Changed shared grids/tags/actions; saved data unchanged. |
| `/workspace/following`, `/workspace/updates` | Creator follows and creator releases | Changed shared control/list wrapping; timeline structure already consistent. |
| `/workspace/searches` | SavedSearchList and alerts | Changed explicit heading/content stack and search editor form. |
| `/workspace/notifications` | Read/unread lists/actions | Changed wrapping; removed fixed minimum text widths and badge offsets. |
| `/workspace/settings` | Profile, Portfolio, Experience, Availability, Privacy subtabs | Changed shared field/selection/experience/gallery/action layouts. Preview Profile unchanged. |
| `/workspace/account` | Accounts & Sign-In, password/email/providers, identity and Agreements | Native verification, deliberate signing and protected historical downloads. |
| `/workspace/security` | Initial/enabled MFA, password/provider/email confirmation, QR/manual key, code, replacement/recovery/cancellation/errors | Existing conditional markup consistently uses form-stack/actions. Shared gap/padding corrections apply to all states; security behavior unchanged. |
| `/workspace/notifications/preferences` | Optional/essential event/channel rows | Changed form spacing and bounded grid tracks; preferences unchanged. |
| `/workspace/billing` | Balance/orders/plans/purchase/refund/credit modals | Changed summaries/rows/forms. |
| `/workspace/business-card` | BusinessCardSettings: design, private details with per-field Include on business card, links, profile photo/profile/portfolio links, live recipient preview, Share Your Business Card (QR code, Copy Link, native Share, Reset Link) | Own save and unsaved-changes guard. |
| `/workspace/publishing`, `/workspace/portfolio/:id` | Domains, publishing, resumable wizard: choose/add work, presentation, arrange, preview | Changed fields/actions/gallery/domain form; state/entitlements preserved. |
| `/workspace/learning` | WorkHub sessions/practice | Changed shared tabs, rows/forms/actions. |
| `/workspace/creator` | Resources/bundles and retained commercial contexts | Changed bundle/proposal stacks and shared records. |
| `/workspace/store` | My Store | Entry point for product listings, storefront setup and creator courses. |
| `/workspace/storefront` | Setup/details/catalog/staff/plans/transactions/support | Changed grids, staff form and management rows; ownership/permissions unchanged. |
| `/workspace/marketplace/products/:id` | Product/release/upload/scan/license/platform/promotion editor | Changed adaptive fields and explicit form stacks. |
| `/workspace/library` | Acquisitions, versions/files, orders/preorders/access dialogs | Changed adaptive library grid/actions; entitlements unchanged. |
| `/workspace/marketplace-support` | Prepurchase/product/order/refund/escalation contexts | Conversations open in Alloy; case, escalation, resolution and financial actions stay here. |
| `/workspace/editor/:kind/:id` | CommunityEditor: every kind, draft/settings, validation/unsaved modal | Changed form stack/type choices/field grids. Existing portfolio/product redirects retained. |
| `/workspace/compare`, `/workspace/analytics` | Comparison columns/engagement summaries | Changed adaptive tracks/rows. |
| `/manage/:projectId/:tab?` | Overview, recruitment/roles, roster, updates, milestones, terms/settings, project WorkHub | Changed split layouts, forms/roster/milestone wrapping; removed manual offsets. |

## Reusable Component Variants

| Modules | Coverage / Result |
| --- | --- |
| `ui` | Field labels/hints/errors; compact/full cards/media/fallback; saves; loading/empty/error; modal/report; upload/attachments; guards; badges/dates. Shared CSS and report form changed. Obsolete software-preview CSS deleted after tracing ProjectMedia's actual media/evidence renderer. |
| `CollaborationFields`, `TermsEditor`, `ProfileBasics`, `ProfileFeatures`, `ProfileNames` | Discipline/search/custom tags, work/experience/education, compensation/ownership, availability/name validation, expanded details. Shared adaptive fields/gaps changed; selection behavior retained. |
| `CollaborationExtras`, `CollaborationUtilities`, `Interest` | Participation/offers/interests/project utility controls; form-stack added where absent; shared action wrapping. |
| `CommunityBodies`, `ExpansionUI`, `ResourceBundles` | Every record-kind body, accessible/locked resources, recruitment questions/rubrics, cards, purchase/bundle proposals. Changed stacks/forms, grouped portfolio links. |
| `AccountIdentity`, `ElectronicSigning`, `AccountAgreements`, `PolicyNotices` | Pending/verified/error/retry, consent, signed/current/older/unavailable, account-bound authorization, notices and history. Exact historical evidence remains unchanged. |
| `JourneyControls`, `LiveControls`, `SavedSearches` | Profile preview preserved; prerequisites, filter variants, saved-query form. Shared grids/gaps changed; query/navigation behavior preserved. |
| `MarketplaceUI`, `UploadLibrary` | Product links/cards/chips, upload selectors/progress/errors/file controls. Shared wrapping/grids and bounded branding; storage unchanged. |
| `NotificationMenu`, `ActivityTimeline` | Pending/empty/error/recent/unread, date/content entries. Existing interaction retained; shared padding/wrapping applies. |
| `News`, `SessionCard`, `SponsoredSlot` | Image/text/attribution, compact/full events, media/no-media/disclosures. Adaptive tracks/padding; content policy unchanged. |
| `app/state` | State/Toast consumer inspected, state logic unchanged. Toast now bounds long messages at every width. |

No inline style attributes were found in the 67-module inspection. Retained intentional constraints include avatar/icon sizes, control hit heights, input minima, readable prose widths, media ratios, independently scrollable tables/menus and game viewports. Removed obsolete mock-preview rules, table-specific preference rules, empty rules and competing form/card/purchase breakpoint declarations. The spacing changes preserved application behavior and user data.

## Evidence And Limitations

- Consumer inventory: ignored `artifacts/layout-inventory.json`; durable route/component coverage above.
- Technical logs: `artifacts/site-spacing-tests.log`, `artifacts/site-spacing-build.log`, `artifacts/site-spacing-technical.json`.
- Release receipt: `artifacts/site-spacing-release.json` after deployment, separate from local build success.
- Owner appearance review remains outstanding. Code inspection/tests do not establish visual quality, 200% zoom behavior or completed browser journeys. No browser operations were performed.

### Field-to-Action Follow-Up

The current source inspection found47 relevant owners in22 modules across67 TSX files; full file/line/conditional-state evidence is retained in `artifacts/field-action-inventory.json`. Shared `styles.css` now provides the16px gap when field/row/grid content is followed by grouped or standalone actions, including conditional notices. This covers the unstacked seller-onboarding Country panel and equivalent account/portfolio/administration/Marketplace/report/recruitment forms. Parent gaps replace child-margin accumulation. Panel padding and wrapping action-group gaps remain shared. No functionality, payment tests, or browser appearance certification changed. See UX-JOURNEYS.md for checks and local-only delivery.
