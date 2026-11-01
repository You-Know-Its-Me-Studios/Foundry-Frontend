# Foundry Visual System and Editorial Layout

## Homepage: From Idea to Finished Work, 2026-11-01

The Foundry homepage uses the existing amber branding, Inter typography, a compact horizontal navigation and a dark, spacious composition. Its route-specific header styling does not change other Foundry pages or Alloy. The complete page follows Idea → Team → Create → Share, with project/signup actions, a Foundry-to-Alloy collaboration section, Projects/People/Learning/Marketplace routes, one eligible public project, a closing invitation and one footer. Pricing remains at its existing authoritative `/pricing` destination; the prior homepage had no inline pricing block.

`src/home/HomeHero.tsx` keeps the headline, actions and four keyboard-operable stage controls in HTML. Night Signal is explicitly an example project; its brief, sound-design role, Workbench feedback/iteration and finished presentation have no mutation controls. The separate collaboration illustration uses the same example. Real spotlight records retain Demo labels and publication/access rules. Authentication actions preserve the Foundry application and `/projects/new` return destination through the existing verification/onboarding gates.

The home-only dynamic renderer uses Three.js/WebGL2, an original sampled floor/elbow/funnel profile, 36 ribbons with 640 segments, 2,400 progressing particles, float lookup textures, custom core/halo/depth shaders and four bloom resolutions. A smooth radial ground fade, subdued rear strands and softer bloom preserve strand definition at the waist. The SVG fallback uses the same reduced strand count and outward fade. It uses the architecture of the supplied [Hero 29 reference](https://pro.reactbits.dev/docs/blocks/hero-section/hero-29?variantSort=latest&browse=blocks); no minified preview bundle is shipped. Stage anchors project from the camera and reserve measured control dimensions. Pointer swelling and travelling pulses preserve the continuous funnel. Particle organization increases through the stages instead of dropping particles.

The four stage totals come from the small public `/api/discovery/metrics` response, independently of the bounded spotlight query: published projects, public creator profiles, marketplace products, and canonical courses plus learning resources. Separate links open Projects, People, Marketplace and Learning without changing selection on navigation hover. Counters animate only toward authoritative values when the hero is visible, show actual values immediately with reduced motion, and expose final values to assistive technology without frame-by-frame announcements. Five-minute refreshes run only while the page is visible. Loading, unavailable, last-known totals and genuine zero remain distinct. The server excludes known demo/seed provenance and reserved test identities without modifying those records. See Backend `docs/ARCHITECTURE.md` for count eligibility and caching.

The renderer owns its frame loop and reusable GPU buffers outside React, caps DPR/pixel area, pauses offscreen or in hidden tabs, supports explicit pause/reduced motion, and disposes resources and listeners. A locally generated SVG of the same profile remains visible while loading and when WebGL2 fails. Mobile uses a stacked visual and stage controls. The worker's initial HTML and metadata carry the same headline and journey without requiring the animation.

The retired two-column editorial homepage, HomeNews component, homepage news styles, home-only learning request and Bodoni font dependency are removed. News remains a separate public destination. Existing homepage tests were adjusted for the replacement and obsolete HomeNews tests removed; no tests, builds, type checks, browser checks, screenshots, benchmarks or QA were executed for this implementation, as requested. Historical evidence below describes older layouts only.

The spotlight uses an actual eligible project and its own existing artwork. Missing or failed artwork falls back to text without an empty image frame. A genuinely empty catalogue says that there is no project to feature; loading and request failure have separate states and retry controls. No member activity or project is invented to fill the page.

## Shared rules and retained compositions

- `styles.css` owns `--bg: #121416`, `--nav: #0C0E10`, neutral panels, readable foreground/muted text, gold actions, semantic error/warning colors, spacing and visible keyboard focus. Source Serif 4 headings and Inter controls/body text remain self-hosted. The obsolete `--orange` alias is removed.
- `shell.css` owns the horizontal header, responsive navigation, account controls and contextual Workspace menu. Account settings retain their real routes and tabs. Sticky application, editor and purchase panels account for the header height.
- `home.css` and `news.css` own the homepage and news composition. `collections.css` retains actual work galleries, chronological activity and session/event layouts. Shared style coverage is recorded in [PRODUCT-STATUS.md](PRODUCT-STATUS.md).
- The logo is the supplied source mark, deterministically recolored rather than redrawn. The source SVG geometry, bitmap alpha and ICO frames are preserved; the served WebP is a lossless copy of the supplied 128px mark. [ASSETS.md](../ASSETS.md) records provenance and verification.
- The six older references under `references/redesign/` remain design history, not production content. Cinematic project/game media, portfolio galleries, chronological activity and session noticeboards continue to use real records. The spatial relationship map remains a separate unimplemented product exploration.

## Data and interaction boundaries

Project selection retains public, published, non-hidden recruitment/open-interest eligibility and blocked/self exclusions through the existing one-project home query. Search uses `/projects?search=`. Suggested Next Steps remain account-scoped. The homepage no longer requests learning/news lists or Alloy workspace records. The separate News page retains publisher, date, permitted excerpt and image licensing; see [NEWS.md](NEWS.md).

Identity, electronic agreements, authorization, payments, pricing, commissions, storefront ownership/staff and purchase/download entitlements are unchanged by the Foundry visual changes. No production sample activity, financial transaction, signature or identity submission was used to validate the layouts.

## Historical Verification of the Previous Layout

`artifacts/redesign/foundry-browser-report.json` records public homepage/news and navigation checks at 390, 820, 1440, 1672 and 1920px; mobile navigation focus/Escape return; secure new-tab Alloy entry; encoded project search; and read-only views of pricing, billing, Workspace, profile and project forms using an isolated signed-in test account. Its error and overflow arrays are empty. The report records two blocked POST requests to the resource search endpoint; it is not proof of a fully unrestricted production journey.

`artifacts/redesign/foundry-public-browser-report.json` records the actual empty catalogue, Learning response and genuine public news snapshot, plus a clearly labeled browser-only populated spotlight using existing local artwork. It checks missing artwork, long and unbroken titles, and visible project-service failure with successful retry. Its error and overflow arrays are empty. Fixture content was not saved to production.

The reports list their screenshots under `artifacts/redesign/`. Alloy's separate populated chat/worktable, settings, menus, search, setup and responsive captures are under `artifacts/alloy-layout/`; `artifacts/alloy-layout-results/.last-run.json` records the passing local browser run. These checks support the tested states and viewports, not universal browser/device coverage or owner appearance approval. No deployment of this redesign is claimed.

Earlier release evidence remains in `artifacts/redesign-release.json`, `artifacts/homepage-refinement-release.json` and `artifacts/startup-recovery-release.json`. Those receipts describe the prior deployed layouts and do not establish deployment of the current horizontal redesign.


## Shared Bento Pricing Components

Plan/package pricing and purchase surfaces use `src/components/ui/bento-pricing.tsx`: Foundry Free/Plus/introduction packs, public and owner seller plans, extra release slots, Alloy Flux offers, account access summaries, Course enrollment, Marketplace license purchases and legacy resource/session access. Data and actions come from the existing catalogs, permissions, quotes, checkout review and subscription owners. Financial histories, negotiated terms and creator price-entry forms keep their existing purpose. No sample tiers, amounts, claims or recommendation labels are published.

TypeScript was already installed. Tailwind v4 now uses the Vite plugin, `src/styles/tailwind.css`, `tw:`-prefixed utilities and no Preflight reset. Its explicit source directory is the shared UI folder; prefixed important utilities allow these components to coexist with the existing unlayered styles without changing unrelated class names. Theme tokens map to Foundry/Alloy surfaces and amber; Alloy retains zero rectangular corner radii. No images or additional providers are required.

`components.json` defines the shadcn-compatible structure. `@/components/ui` resolves to `src/components/ui/`; `@/lib/utils` resolves to `src/lib/utils.ts`. Keeping this folder allows generated/imported components to resolve consistently. The existing `src/components/ui.tsx` remains the older application helper module and is not replaced by the new folder.

The setup was applied manually using the official shadcn existing-project path. To reproduce dependency setup: `npm install lucide-react class-variance-authority @radix-ui/react-slot clsx tailwind-merge` and `npm install -D tailwindcss @tailwindcss/vite`. Vite, TypeScript and Vitest share the `@` alias. Future CLI additions can use `npx shadcn@latest add <component>` with the checked-in configuration; review generated imports and prefixed classes rather than reinitializing global styles.

References: [Tailwind Vite](https://tailwindcss.com/docs/installation/using-vite), [Preflight and partial imports](https://tailwindcss.com/docs/preflight), [shadcn components configuration](https://ui.shadcn.com/docs/components-json). No test execution, browser acceptance, provider transaction or new image generation is claimed for this change.
