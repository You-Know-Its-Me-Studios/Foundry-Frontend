# Foundry route inventory

Marketplace browsing, seller setup, product/release editing, buyer library, support and administration routes are listed in [Marketplace](MARKETPLACE.md). `/learning/tools` and historical product URLs redirect into that area; Learning has three public tabs.

Implementation checklist, established before implementation. All routes use real client-side navigation and share the Foundry design system.

| Route                                                                | Screen                                                                                   | Completion  |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ----------- |
| `/`                                                                  | Public homepage, featured project, project and person previews                           | implemented |
| `/projects`                                                          | Search, URL filters, sort, pagination, saves                                             | implemented |
| `/projects/:projectId`                                               | Overview, evidence, roles, team, updates                                                 | implemented |
| `/projects/:projectId/roles/:roleId`                                 | Role, structured terms, application                                                      | implemented |
| `/people`                                                            | Search, URL filters, sort, pagination                                                    | implemented |
| `/people/:personId`                                                  | Profile, portfolio, availability, invitation                                             | implemented |
| `/how-it-works`, `/about`, `/help`, `/guidelines`                    | Public product and community information                                                 | implemented |
| `/terms`, `/privacy`                                                 | Clearly labeled prototype drafts                                                         | implemented |
| `/sign-in`, `/register`, `/onboarding`                               | Demo entry, local registration, progressive profile                                      | implemented |
| `/workspace`                                                         | State-derived dashboard                                                                  | implemented |
| `/workspace/projects`                                                | Owned, joined and draft projects                                                         | implemented |
| `/workspace/recruitment`                                             | Incoming/outgoing applications, introductions, invitations and offers                    | implemented |
| `/workspace/applications/:applicationId`                             | Application review, conversation, offers and revisions                                   | implemented |
| `/workspace/offers/:offerId`                                         | Terms revision review, acceptance and change requests                                    | implemented |
| `/workspace/invitations/:invitationId`                               | Invitation review, conversation or decline                                               | implemented |
| `/workspace/messages`, `/workspace/messages/:conversationId`         | Local conversations, read state and retry                                                | implemented |
| `/workspace/saved`, `/workspace/updates`, `/workspace/notifications` | Saved projects/people/searches, followed progress, notifications                         | implemented |
| `/workspace/settings`                                                | Profile, professional experience, portfolio, availability, privacy, preferences, session | implemented |
| `/projects/new`, `/projects/:projectId/edit`                         | Persistent draft wizard, checklist, preview, publication                                 | implemented |
| `/manage/:projectId/:tab?`                                           | Overview, recruitment, team, updates, milestones, terms, settings                        | implemented |
| `/preview`                                                           | Persona switching, latency, targeted errors and confirmed reset                          | implemented |
| `/moderation`                                                        | Moderator-only report decisions and listing visibility                                   | implemented |
| `*`                                                                  | Unavailable route and useful recovery                                                    | implemented |

Every data screen includes pending, empty, recoverable error and unavailable/permission states appropriate to its domain. Mobile layouts are verified separately.
