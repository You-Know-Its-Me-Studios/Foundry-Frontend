# Foundry and Alloy visual coverage

Implementation reference: current main at task start `f0809c09fc70ec1d17a62b231953dafbdf9a473b`. This is a presentation replacement, not a repository rewind. Backend contracts and business rules remain owned by their existing services.

## Design ownership

- `styles.css` owns the canonical warm/ink/copper palette, semantic roles, Plex family, spacing and shared size tokens. `foundry-theme.css` owns shared control and state treatments, without local page geometry.
- `foundry-layout.css`, `PageFrame` and `page-frame.css` own bounded page families. Feature styles own their local grid, headings and scroll regions.
- Alloy retains its viewport, density, text-size and reduced-motion machinery. Its feature tokens alias this family. Top-layer dialogs and shared account pages receive the application context explicitly.
- Public and custom-host portfolios use the same work-led presentation. Custom-host media is delivered through an anonymous publication-checked Worker boundary, without session bootstrap.
- `worker/status-view.ts` owns the separate status HTML presentation. SSR reuses the public React components and embedded Plex fonts.

## Foundry registered routes

All entries below receive the family and shared-state treatment. “Implemented” describes source, not a claim that every account/provider state was exercised live. Dynamic identifiers stand for the actual service records; no production records were invented. Aliases retain the target presentation.

| Route                                                    | Family       | Registered presentation                                   | Implementation |
| -------------------------------------------------------- | ------------ | --------------------------------------------------------- | -------------- |
| `/alloy/onboarding`                                      | public       | RequiredOnboarding                                        | Implemented    |
| `/alloy/*`                                               | public       | OnboardingGate › AlloyRoute                               | Implemented    |
| `/`                                                      | public       | Home                                                      | Implemented    |
| `/news`                                                  | discovery    | News                                                      | Implemented    |
| `/projects`                                              | discovery    | Discovery                                                 | Implemented    |
| `/people`                                                | discovery    | Discovery                                                 | Implemented    |
| `/marketplace/seller-agreement`                          | reading      | SellerAgreement                                           | Implemented    |
| `/projects/new`                                          | editor       | DeferredView › ProjectEditor                              | Implemented    |
| `/projects/:projectId/edit`                              | editor       | DeferredView › ProjectEditor                              | Implemented    |
| `/projects/:projectId`                                   | detail       | ProjectDetail                                             | Implemented    |
| `/projects/:projectId/roles/:roleId`                     | detail       | RoleDetail                                                | Implemented    |
| `/people/:personId`                                      | detail       | PersonDetail                                              | Implemented    |
| `/learning`                                              | discovery    | LearningHome                                              | Implemented    |
| `/learning/courses`                                      | discovery    | CourseCatalog                                             | Implemented    |
| `/learning/courses/:courseId`                            | detail       | CourseOverview                                            | Implemented    |
| `/learning/courses/:courseId/lessons/:lessonId`          | reading      | CourseReader                                              | Implemented    |
| `/learning/courses/:courseId/tests/:testId`              | detail       | CourseReader                                              | Implemented    |
| `/learning/resources`                                    | discovery    | Learning                                                  | Implemented    |
| `/learning/sessions`                                     | discovery    | Learning                                                  | Implemented    |
| `/learning/challenges`                                   | discovery    | Learning                                                  | Implemented    |
| `/learning/sessions/:id`                                 | detail       | CommunityDetail                                           | Implemented    |
| `/learning/reviews`                                      | discovery    | Learning                                                  | Implemented    |
| `/learning/tools`                                        | detail       | Navigate                                                  | Implemented    |
| `/marketplace`                                           | discovery    | Marketplace                                               | Implemented    |
| `/marketplace/sell`                                      | detail       | StartSelling                                              | Implemented    |
| `/marketplace/products/:id`                              | detail       | MarketplaceProduct                                        | Implemented    |
| `/stores/:id`                                            | discovery    | MarketplaceStore                                          | Implemented    |
| `/marketplace/cart`                                      | detail       | RequireSession › MarketplaceCart                          | Implemented    |
| `/workspace/marketplace/products/:id/preview`            | detail       | RequireSession › MarketplaceProduct                       | Implemented    |
| `/learning/start/:path`                                  | detail       | LearningStart                                             | Implemented    |
| `/learning/:id`                                          | detail       | CommunityDetail                                           | Implemented    |
| `/products/:id`                                          | public       | LegacyProduct                                             | Implemented    |
| `/crews`                                                 | discovery    | Learning                                                  | Implemented    |
| `/crews/:id`                                             | detail       | CommunityDetail                                           | Implemented    |
| `/community/:kind/:id`                                   | detail       | ExistingCommunityRoute                                    | Implemented    |
| `/portfolio/:personId`                                   | reading      | PublicPortfolio                                           | Implemented    |
| `/pricing`                                               | public       | Pricing                                                   | Implemented    |
| `/administration`                                        | operational  | RequireSession › DeferredView › Administration            | Implemented    |
| `/administration/marketplace`                            | operational  | RequireSession › DeferredView › MarketplaceAdministration | Implemented    |
| `/help`                                                  | reading      | Help                                                      | Implemented    |
| `/sign-in`                                               | public       | SignIn                                                    | Implemented    |
| `/sign-in/mfa`                                           | public       | MfaChallenge                                              | Implemented    |
| `/register`                                              | public       | SignIn                                                    | Implemented    |
| `/onboarding`                                            | public       | Onboarding › RequiredOnboarding                           | Implemented    |
| `/preview`                                               | public       | Preview                                                   | Implemented    |
| `/verify-email`                                          | public       | EmailVerification                                         | Implemented    |
| `/forgot-password`                                       | public       | PasswordRecovery                                          | Implemented    |
| `/reset-password`                                        | public       | PasswordRecovery                                          | Implemented    |
| `/workspace`                                             | operational  | Dashboard                                                 | Implemented    |
| `/workspace/projects`                                    | operational  | WorkspaceProjects                                         | Implemented    |
| `/workspace/recruitment`                                 | operational  | Recruitment                                               | Implemented    |
| `/workspace/shortlists`                                  | operational  | Shortlists                                                | Implemented    |
| `/workspace/templates`                                   | operational  | Templates                                                 | Implemented    |
| `/workspace/recruitment/conversations/:id`               | conversation | FoundryConversation                                       | Implemented    |
| `/workspace/collaboration-history`                       | operational  | CollaborationHistory                                      | Implemented    |
| `/workspace/applications/:applicationId`                 | operational  | ApplicationDetail                                         | Implemented    |
| `/workspace/invitations/:invitationId`                   | operational  | InvitationDetail                                          | Implemented    |
| `/workspace/offers/:offerId`                             | operational  | OfferDetail                                               | Implemented    |
| `/workspace/saved`                                       | operational  | Saved                                                     | Implemented    |
| `/workspace/following`                                   | operational  | ManageFollowing                                           | Implemented    |
| `/workspace/searches`                                    | operational  | PageHead › SavedSearchList                                | Implemented    |
| `/workspace/updates`                                     | operational  | Following                                                 | Implemented    |
| `/workspace/notifications`                               | operational  | Notifications                                             | Implemented    |
| `/workspace/files`                                       | operational  | MyFiles                                                   | Implemented    |
| `/workspace/settings`                                    | editor       | Settings                                                  | Implemented    |
| `/workspace/account`                                     | operational  | AccountSettings                                           | Implemented    |
| `/workspace/agreements`                                  | operational  | Agreements                                                | Implemented    |
| `/workspace/security`                                    | operational  | Security                                                  | Implemented    |
| `/workspace/notifications/preferences`                   | operational  | NotificationPreferences                                   | Implemented    |
| `/workspace/billing`                                     | operational  | Billing                                                   | Implemented    |
| `/workspace/publishing`                                  | operational  | Publishing                                                | Implemented    |
| `/workspace/portfolio/:id`                               | editor       | PortfolioWizard                                           | Implemented    |
| `/workspace/learning`                                    | operational  | WorkHub                                                   | Implemented    |
| `/workspace/learning/courses`                            | operational  | CourseLibrary                                             | Implemented    |
| `/workspace/courses`                                     | operational  | CourseCatalog                                             | Implemented    |
| `/workspace/courses/:courseId`                           | operational  | DeferredView › CourseManage                               | Implemented    |
| `/workspace/courses/:courseId/dashboard`                 | operational  | DeferredView › CourseDashboard                            | Implemented    |
| `/workspace/courses/:courseId/edit`                      | editor       | DeferredView › CourseEditor                               | Implemented    |
| `/workspace/courses/:courseId/preview`                   | detail       | CourseOverview                                            | Implemented    |
| `/workspace/courses/:courseId/preview/lessons/:lessonId` | reading      | CourseReader                                              | Implemented    |
| `/workspace/courses/:courseId/preview/tests/:testId`     | operational  | CourseReader                                              | Implemented    |
| `/workspace/creator`                                     | operational  | WorkHub                                                   | Implemented    |
| `/workspace/teams`                                       | operational  | WorkHub                                                   | Implemented    |
| `/workspace/storefront`                                  | operational  | DeferredView › MarketplaceStudio                          | Implemented    |
| `/workspace/marketplace/products/:id`                    | editor       | DeferredView › MarketplaceEditor                          | Implemented    |
| `/workspace/library`                                     | operational  | DeferredView › MarketplaceLibrary                         | Implemented    |
| `/workspace/marketplace-support`                         | operational  | DeferredView › MarketplaceSupport                         | Implemented    |
| `/workspace/editor/:kind/:id`                            | editor       | ExistingEditorRoute                                       | Implemented    |
| `/workspace/compare`                                     | operational  | OpportunityComparison                                     | Implemented    |
| `/workspace/analytics`                                   | operational  | MembershipAnalytics                                       | Implemented    |
| `/manage/:projectId/:tab?`                               | operational  | Manage                                                    | Implemented    |
| `/moderation`                                            | operational  | Moderation                                                | Implemented    |
| `/moderation/courses`                                    | operational  | RequireSession › DeferredView › CourseModeration          | Implemented    |
| `/moderation/courses/:courseId`                          | operational  | RequireSession › DeferredView › CourseModeration          | Implemented    |
| `/*`                                                     | public       | Unavailable                                               | Implemented    |
| `/how-it-works`                                          | public       | Information                                               | Implemented    |
| `/about`                                                 | reading      | Information                                               | Implemented    |
| `/guidelines`                                            | reading      | Information                                               | Implemented    |
| `/terms`                                                 | reading      | Information                                               | Implemented    |
| `/privacy`                                               | reading      | Information                                               | Implemented    |
| `/commercial-access-agreement`                           | reading      | Information                                               | Implemented    |
| `/identity/complete`                                     | public       | IdentityComplete                                          | Implemented    |

## Alloy route and context inventory

The production Alloy host and `/alloy/*` compatibility paths share these components. The router's host-aware links and authentication destinations are retained.

| Route / context                                  | Family       | Presentation / states                                                             | Implementation                           |
| ------------------------------------------------ | ------------ | --------------------------------------------------------------------------------- | ---------------------------------------- |
| `/`                                              | operational  | Home Base: Radar, invitations, requests, next steps, Hubs and recent work         | Implemented                              |
| `/messages`                                      | operational  | Conversations, requests tab, invitations, empty and unavailable                   | Implemented                              |
| `/messages/new`                                  | editor       | People/Flux recipient selection and start operation                               | Implemented                              |
| `/messages/:id`                                  | conversation | DM, group, Hub room, support and Flux; transcript and stable composer             | Implemented                              |
| `/messages/:id?thread=…&message=…`               | conversation | Focused thread/message navigation and return                                      | Implemented                              |
| `/messages/:id?panel=pins`, `members`, `menu`, `request` | conversation | Anchors, people, permissions, settings and requests | Implemented |
| `/messages/:id?workbench=1`                      | operational  | Conversation Workbench shelf                                                      | Implemented                              |
| `/messages/:id?artifact=…&iteration=…&compare=…` | conversation | Image/text/code/file viewer, observations, iterations and comparison              | Implemented                              |
| `/messages/:id?uploadWork=image`, `text`, `code`, `file` | editor | Contribution creation; version=new for iteration creation | Implemented |
| `/people`                                        | discovery    | People/system assistants, search, profile/message destinations                    | Implemented                              |
| `/communities`                                   | discovery    | Explore/joined, search, type/joining filters                                      | Implemented                              |
| `/communities/new`                               | editor       | Type, details, joining, visibility, review; creation recovery                     | Implemented                              |
| `/communities/:id`                               | operational  | Member/nonmember/request/invite/open/access states                                | Implemented                              |
| `/communities/:id?view=overview`                 | operational  | Briefing: blockers, current work, catch-up, discussions, decisions                | Implemented                              |
| `/communities/:id?view=work`                     | operational  | Workbench search, room filter and contributions                                   | Implemented                              |
| `/communities/:id?view=board`                    | operational  | Four-column Board, filters, templates, pagination and moves                       | Implemented                              |
| `/communities/:id?view=board&task=…`             | editor       | Task drawer, sources/people pickers, conflict and unsaved guards                  | Implemented                              |
| `/communities/:id/settings/:section?`            | operational  | Appearance, members, roles, invitations, rooms, ownership                         | Implemented                              |
| `/invites/:id`                                   | detail       | Invitation, expiry, acceptance, unavailable and permission states                 | Implemented                              |
| `/search`                                        | discovery    | Global/message scope, category results and query guidance                         | Implemented                              |
| `/flux`                                          | operational  | Usage & Billing ledger; chat remains in conversations                             | Implemented                              |
| `/settings`                                      | operational  | Text size, spacing, reduced motion, autosave and preview                          | Implemented                              |
| `/settings/notifications`                        | operational  | Channels, browser/device preferences, Hub overrides                               | Implemented                              |
| `/settings/communication`                        | operational  | Requests, profile visibility and blocked people                                   | Implemented                              |
| `/settings/account`, `/settings/security`, `/settings/agreements` | operational | Shared account views outside the membership shell, with saved appearance | Implemented |
| `/templates`, `/analytics` | operational | Shared membership tools in Alloy density | Implemented |
| `/files`                                         | operational  | Shared file management with Alloy horizontal navigation                           | Implemented                              |
| `/live`                                          | operational  | Honest unavailable state and return destinations                                  | Implemented                              |
| `/*`                                             | operational  | Unavailable route and Home Base action                                            | Implemented                              |
| `Restricted membership shell`                    | operational  | Entitlement guidance, permitted conversations/boards/Flux; no permission widening | Implemented                              |

## Query, tab and non-route coverage

| Surface owner          | Included views and states                                                                                                                                                                                         | Treatment                                                                                           |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Discovery / Browse     | Query, sort, filters, chips, count, saved search, empty collection vs search, sparse results, paging, mobile drawer                                                                                               | Bounded media cards; 56px people portrait/column; quiet utilities                                   |
| Details                | Project overview/evidence/roles/updates/team, hashes, role application, person invite/self/anonymous, previews/unavailable                                                                                        | Identity and action summary before long detail; logical mobile DOM order                            |
| Marketplace            | Catalog, gallery/reviews/releases, store Products/About/policies, per-seller cart/checkout, access/play/download/expiry                                                                                           | White media surrounds, bounded purchase column and unified dialogs                                  |
| Seller tools           | Setup, products, team, payments/plan, payouts, sales/discounts, transactions; six editor stages and releases/files                                                                                                | Compact operational records, focused editor/forms, truthful financial states                        |
| Learning               | Course/resource/session/challenge/review/Hub directories, overview, reader outline, quiz/test, guided entry and personal activity                                                                                 | Discovery cards, early work preview, bounded reading and focused assessments                        |
| Course authoring       | Lessons/Course Page/Publish, outline, assessment/files/media, previews, dashboard tests/problems/submissions, moderation                                                                                          | Stable object/editor structure; source save/recovery/conflict behaviors retained                    |
| Workspace              | Attention, follow-ups, projects, learning, notifications, ownership, creator activity and privacy                                                                                                                 | Current work first; import remains within project creation; optional starts subordinate             |
| Recruitment            | Application/invitation/offer collections and details, editing/decisions, conversation/history, revision/expiry                                                                                                    | Aligned operational records, clear decision and continuous transcript                               |
| Collections            | Shortlists/three-person comparison/private notes, organizer folders/notes/follow-ups, saved items/searches/following                                                                                              | Existing work leads; compact Add/Manage utilities; selected-item editing retained                   |
| Editors                | Project stages/import/preview, profile sections, community kinds/aliases, templates, portfolio wizard/publishing                                                                                                  | Bounded editing columns, local section navigation, existing save/publish guards                     |
| Account                | Connected accounts, password/email, MFA/identity, agreements, notification matrix, billing history/plan/balance/payouts                                                                                           | Focused groups; password confirmation with its action; plan summary above history                   |
| Administration         | Business activity/content/orders/bids/inventory/campaigns/sponsorships/reports/audit; marketplace/moderation/status                                                                                               | One primary rail; local record tabs; semantic service severity                                      |
| Files / uploads        | Foundry sidebar / Alloy horizontal views; folders/recent/starred/bin, search/sort/grid/list, inspector, preview/move/rename/delete/restore, picker, queue/recovery                                                | Shared neutral tables, compact toolbars and top-layer dialogs; existing narrow inert/focus behavior |
| Authentication / setup | Registration/sign-in/MFA/email/recovery; Foundry modal, Alloy stepper, demo and identity phone handoff                                                                                                            | Narrow forms; preserved conditional steps, provider confirmation, labels and draft state            |
| Contextual surfaces    | Menus, popovers, selectors, invitation/export/work-sample/checkout dialogs, course conflicts, Alloy anchors/reactions/emoji/slash commands/requests/member pickers/ownership, task and file drawers               | Shared copper/neutral controls, readable portals, native dismissal/focus and semantic errors        |
| Alternate hosts        | Admin auth/permissions/unavailable, custom portfolios, identity completion, status overview/incidents/archive/unknown/404                                                                                         | Explicit host presentation; no dark fallback or session bootstrap for custom portfolios             |
| Shared feedback        | Initial/background loading, retained data after failure, empty/search/unavailable/permission/membership, unsaved/saving/saved/failed/conflict, draft/published/historical, uploads and provider pending/confirmed | Existing distinct labels/actions retained and restyled; no fabricated success                       |

## Verification record

- Production build includes TypeScript app/Worker checks and Vite. The production build passed, including the app and Worker type checks; Vite retains its existing large-chunk warning.
- Existing full unit suite: unchanged task-start revision had 99 failing and 480 passing assertions. The redesigned tree's comparison run had 98 failing and 481 passing assertions; every remaining failed assertion title also appeared in the unchanged run. Existing environment/import/fixture failures are not represented as passes.
- Public Foundry: five widths (1440, 1280, 900, 390, 360), public/navigation/auth/discovery states checked. Authenticated demo workspace/account/collections/seller/course/file families checked at desktop/mobile.
- People cards: eight visible real demo records at all five widths; avatar and reserved column each measured 56px, no page overflow. Save Search dialog Escape dismissal and focus return passed.
- Authenticated local Alloy: 50 route/viewport checks across Home Base, messages, people, Hubs, settings, shared account/security, files, Flux and search; no page overflow. An additional 45 contextual conversation/Workbench/Board views passed at these widths.
- Custom portfolio media: selected-work authorization, withdrawal, credential-free forwarding and external-target rejection covered by focused Worker-boundary tests.
- Independent source review identified and resolved unreadable Alloy authentication/dialog token overrides, custom-host media delivery boundaries and intermediate-width action columns.
- Limitations: local fixtures do not establish production payments, identity-provider completion, privileged administrator decisions, every media format, or every authenticated conditional state. No real purchase, customer message, entitlement bypass or production deletion was used. The old comprehensive Alloy fixture currently cannot finish its attachment inspection; contextual text/Board checks use real authenticated local API-created records instead.

## Alternate host registrations

| Host              | Registered views                                                                                                                         | Presentation                                                                       |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Alloy             | `/`, `/onboarding`, shared authentication routes, normal Alloy routes and intercepted account/security/agreements                        | Alloy wordmark, appearance-aware warm shell or focused account/setup surface       |
| Admin             | `/`, `/marketplace`, `/moderation`, `/moderation/courses`, `/moderation/courses/:courseId`, `/status`, shared auth, unavailable fallback | One administrative rail, local area tabs and compact records                       |
| Custom portfolios | Session-free root and existing destination redirects; `/portfolio-media/:id` and attachment download                                     | Work-led portfolio, selected media, retry and unavailable states                   |
| Public status     | `/`, `/incidents`, `/incidents/:id`, archive paging, `/history` redirect, unknown routes                                                 | Independent Plex renderer with distinct operational/degraded/outage/unknown states |

Final contextual browser run: 45 views at five widths passed page-overflow checks; narrow task drawers retained the inert Board. Saved appearance reached shared account pages. A real local composer send settled into the transcript; a controlled failed task save retained edits. Status unknown/stale output rendered without overflow at all five widths. These are local runtime observations, not production-provider certification.

Final checks: 93 local workerd HTTP cases passed, including custom-host attachment sandbox headers, environment-specific media, public SSR, protected shells, current host redirects and sitemap withdrawal. Chrome CSP/startup checks passed at desktop and mobile; unauthorized inline execution remained blocked. The HTTP fixture was updated to the current pricing/lesson contracts and the already implemented retired-generation 410 behavior. No sitemap behavior was changed.

Representative WCAG A/AA axe scans passed on People, Account & Sign-In and Help after correcting copper text contrast on tinted surfaces. Long-name/sparse-result checks passed with a 56px portrait, 12px gap, no collisions and card width at most 400px. Foundry/Alloy file inspector and image preview were exercised using an explicit local file-response fixture at 1280, 390 and 360px, including loaded pixels, Escape and focus return. Restricted membership was rendered with a denied-access response fixture at desktop/mobile; its real local membership read did not settle, so that run is not evidence of a successful live entitlement refresh.

Project and role detail views were checked at 1280, 390 and 360px with existing demo records: no page overflow, action summaries before detailed content on narrow screens, and at most one actual application form. Project secondary facts remain in Project Details and the existing Team/Updates tabs. Role contribution, commitment and compensation precede its decision summary; the complete gated application remains below the brief and terms at its existing hash destination.
