# Foundry Visual System and Editorial Layout

## Selected Direction

The owner selected reference 1: a left navigation rail, a short welcome and project search, a news-led main column, and people/Learning to the right. This supersedes the previous large condensed heading, global top navigation, separate Workspace sidebar and promotional homepage composition. The supplied references are retained under `references/redesign/`; their fictional content is not production data.

| Reference | Applied To | Implementation |
| --- | --- | --- |
| [1 · Selected Homepage](../references/redesign/01-selected-homepage.png) | Shared desktop rail and homepage | `app/Layout.tsx`, `shell.css`, `pages/Home.tsx`, `home.css`; one responsive navigation structure, contextual Workspace links, existing notification quick view |
| [2 · Cinematic](../references/redesign/02-cinematic.png) | Public projects, game product details and game storefront highlights | Actual project/product media; project section links remain before the cover; purchase controls retain permissions and price/terms logic |
| [3 · Spatial Map](../references/redesign/03-spatial-future.png) | Future exploration only | A relationship graph needs a separate product decision, permissions model and implementation request; no graph code or invented relationships |
| [4 · Gallery](../references/redesign/04-gallery.png) | Portfolios, profile work samples and Marketplace | Existing media, license/access controls and persisted portfolio selection; intrinsic media proportions for software/assets and cinematic frames for games |
| [5 · Chronological](../references/redesign/05-chronological.png) | Followed activity on Workspace Home and project updates | `ActivityTimeline`; sorts real existing progress and creator releases by timestamp. Notification read state and messages remain separate |
| [6 · Noticeboard](../references/redesign/06-noticeboard.png) | Sessions, challenges and event detail | `SessionCard`; actual date, type, price, registration destination; existing submissions/feedback and sponsored workshops retained |

## Shared Rules

- `styles.css` owns warm charcoal surfaces, warm foreground, copper accents, spacing tokens, Source Serif 4 regular headings and Inter controls/body text. The `--orange` token remains an active alias used by existing business components, now pointing at copper.
- `shell.css` owns the single global rail and compact navigation. `home.css` and `collections.css` own the named compositions, not duplicate theme overrides.
- Links use copper with hover/focus feedback and no decorative underline. Headings share semantic sizes rather than heavy, condensed per-screen typography.
- The actual `/media/foundry-mark.webp` remains the logo. Source Serif 4 is self-hosted; its OFL is shipped in `/licenses/`. No generated assets or stock portraits were added.
- On narrow screens the same navigation opens from the compact header. Workspace areas still derive from persisted activity, plus the context of a direct editor link. Account settings retain their shared tabs; no duplicate Workspace sidebar remains.
- Source descriptions are plain text; news media requires separate established permission. Missing images produce text-only stories, never an empty image box. See [News](NEWS.md).

## Data and Interaction Boundaries

Homepage selection uses the scoped read model: public, published, non-hidden projects actively recruiting or open to interest; actual open roles; public profiles explicitly open/limited, excluding moderation-hidden, blocked and self records. Search uses the existing `/projects?search=` contract. Learning uses published directory queries; the backend selects upcoming sessions before its history cap and pagination, ordered by actual time including offsets. Marketplace uses its existing published search API. Loading, errors/retry and genuine empty states remain distinct.

Identity, agreements, payment modes, pricing, commissions, moderation, profile visibility, storefront ownership/staff, purchase/download entitlements, notifications and demo data separation are unchanged. The redesign creates no production sample activity. Product/person/project images shown on their pages come from those actual records, not the reference illustrations.

## Implementation and Technical Verification Checklist

| Area | Implementation | Technical Verification / Acceptance |
| --- | --- | --- |
| Shared colors/type/spacing | Complete; old heading overrides and Anton dependency/license removed | Type/build/CSS compilation; appearance remains owner review |
| Shared navigation | Complete; global rail + contextual Workspace links; one compact menu and notification quick view | Render tests cover active public/editor/account routes, fresh-state management disclosure, staff scope; existing route tests retained |
| Homepage | Complete; news + two headlines, recruitment, people, Learning, one Marketplace area | Selection/search/event-route tests; empty/error/loading paths inspected in code; no fictional content |
| Cinematic/gallery/noticeboard/timeline layouts | Complete across listed existing pages | Types, render and data ordering checks; no new business authorization paths |
| News replacements | Complete, repeat-safe source initialization and source controls | Backend parser/relevance/rights/media/source visibility tests; genuine replacement-feed HTTP checks |
| Cleanup | Complete for replaced interface | No retired header/sidebar/homepage selectors or Anton runtime imports; surviving real media assets retained |
| Production release | Recorded after Git-based Cloudflare/Render deployment | Exact revisions and public HTTP/data evidence in ignored `artifacts/redesign-release.json` |
| Visual acceptance | Owner review | Explicitly not performed/certified by the agent; no browser journey or screenshot audit requested |

Technical output: frontend `artifacts/redesign-tests.log`, `redesign-render-tests.log`, `redesign-build.log`, `redesign-worker.log`; backend `artifacts/redesign-tests.log`, `redesign-focused-tests.log`, `redesign-build.log`. These are technical checks, not visual approval. No payments, signatures, government ID submissions or external account configuration were exercised.
