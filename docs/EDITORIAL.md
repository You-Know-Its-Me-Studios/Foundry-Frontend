# Foundry Visual System and Editorial Layout

## Selected Direction

The owner selected reference 1 for the shared left navigation rail, warm visual system and news-led homepage. The homepage retains its full available outer width, with two equal desktop content blocks capped at 40rem and anchored to the left and right edges. A growing empty center gutter separates welcome/search/news on the left from practical Learning and the compact participation invitation on the right. Other eligible community content follows this pair. The supplied references are retained under `references/redesign/`; their fictional content is not production data.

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

### Homepage Follow-Up (2026-10-27)

Successfully empty project, collaborator, session, Marketplace and resource sections are omitted from the DOM. One compact participation invitation always links to the existing `/projects/new` flow below Learning in the right column, including when every community section has content. It is an action, not a claim about missing activity. The old empty-dependent invitation condition and redundant collection-empty helper are deleted. Loading and failed requests stay in their own sections with loading/retry controls. Cached empty results also retain the loading indicator while refreshing.

The homepage has two equal desktop content blocks. Each is `min(40rem, (available width - 64px) / 2)` wide; the middle grid track receives the remaining width, with a 64px minimum. The blocks therefore stay against their outer edges and stop stretching at 40rem while extra width becomes empty center space. A single 1px muted grid pseudo-element sits exactly at the gutter's center and stretches to the paired row's content height only. The gutter has no heading, panel background or footer-length divider.

Welcome/search and the existing feature plus two supporting headlines form the left block; Practical Learning and its one directory link stay with the two vertically stacked resources in the right block. The compact participation invitation appears once below those resources, inside the right block. Resource rows use their content height, with consistent padding and gaps; the former `flex: 1` and equal-fraction row stretching are deleted. Actual resource summaries accompany their titles when provided. Collaboration, people, sessions and Marketplace remain separate below the pair. The prior below-news Learning block and full-width participation row are deleted.

The named `homepage` container stacks the blocks and removes the divider when its available content width is less than two 24rem blocks plus the 64px gutter. This replaces the viewport-only 1100px breakpoint and responds to the actual space left by the sidebar and gutters. The complete left block precedes Practical Learning and the invitation in reading order. A confirmed-empty resource response removes the Learning section while retaining only the compact invitation; loading and failures retain their explicit states and retry controls instead of claiming no content exists. The homepage fills the available width after the existing rail offset and outer gutters. The previous `.home-page { max-width: 1200px }` was the outer width restriction; `Layout` places it directly under `.app-content > main`, whose styles impose no other width cap. That homepage-only maximum remains removed without changing global directory or reading widths. Global rail/navigation rules are unchanged. Populated sections have short headings and one directory link; actual records retain their own detail links. The welcome, branding and real project search remain unchanged.

Permission-cleared images returned by the existing news API sit beside the featured story text where its area is wide enough and stack above it when the news container narrows. Supporting headlines similarly adapt to the news area's width, rather than relying only on viewport width. The text is grouped so attribution, title, permitted excerpt and license information stay together. A missing or failed image produces a compact text-only story without an empty media area; TechRepublic remains text-only. Images are not inferred from story URLs or substituted from unrelated content. Thin dividers separate selected story/list boundaries rather than every homepage heading.

Homepage Learning requests `scope: "directory", placement: "home"`. The backend selects practical guides, workflows, breakdowns, practice and workshop materials before pagination, excludes screening/interview resources from this placement, and retains existing publication/audience checks. No document IDs or fabricated resources are embedded in the homepage. Ordinary Learning directories still contain their eligible screening resources.

Technical evidence: `src/pages/Home.test.ts` covers the left/right reading order, single resource placement, the invitation following resources inside the right area, consolidated empty/partial states, loading-to-empty-to-populated updates, loading/error/retry, directory/detail links, resource placement and search. `src/components/News.test.ts` covers grouped feature media/text and failed-image recovery; `src/domain/news.test.ts` retains source/image/license and text-only checks. `src/domain/home.test.ts` retains public recruitment/profile selection coverage. These are isolated React/data tests, not visual approval or an end-user journey certification. Release revision and live endpoint checks are recorded separately by the release workflow.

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

Homepage refinement release checks: 145 frontend tests across 24 files, frontend typecheck/production build, 16 local Worker checks, and 34 backend Learning/news tests plus backend typecheck/build passed. The later independent logic review covered source permissions, conditional sections, and loading/error distinctions. Existing content is unchanged; no new image permission, identity, agreement, payment or configuration action was introduced. Exact release receipts and public API checks: artifacts/homepage-refinement-release.json. Appearance remains owner review.
