# Search Indexing Implementation and Evidence

## Scope and evidence limits

This release changes source for public rendering, metadata, crawl rules, legal pages, editorial content, canonical routing and sitemap inventory. It does not claim that Google has indexed the resulting pages. Tests, lint, typechecks, builds and browser automation were prohibited and were not run.

No Google Search Console connector is available in this session. The existing Chrome debugging connection is unreachable. No private coverage report, affected-URL export, Google's tested HTML, URL Inspection result, sitemap submission or re-indexing action was obtained. The observations below are public HTTP observations made by the coordinator on November 15, 2026, before this release, not Search Console classifications.

| Public URL/path inspected | Observed response before this release |
| --- | --- |
| `https://joinfoundry.xyz/` | HTTP 200, duplicated/generic homepage title, initial loading text present. |
| `/projects`, `/people`, `/terms`, `/learning/screening-game` | HTTP 503, temporarily unavailable document with noindex. |
| `/projects/seo-missing-resource-20261115` | HTTP 503 because the public-data dependency was unavailable; this was a diagnostic nonexistent path, not a reported Google URL. |
| `/alloy` | Redirected into the real Alloy application rather than a Foundry marketing document. |
| `/robots.txt` | HTTP 200; blocked `/alloy` and all query-string variants; advertised the canonical sitemap. |
| `/sitemap.xml` | HTTP 503, `Sitemap files are temporarily unavailable.` |
| `https://api.joinfoundry.xyz/health`, `/ready`, `/api/ready`, `/api/discovery/page?path=%2Fprojects`, `/api/policies/terms` | HTTP 503 with the provider response `Service Suspended`: `This service has been suspended by its owner.` |

The suspended API is an external operational blocker, not evidence that the directories are empty. The implementation does not fabricate empty public records or report a missing resource while its existence cannot be checked. The owner had to resume the backend service before live anonymous content retrieval could be assessed.

## Implemented source corrections

Requirement coverage: 1–2 use independent published documents and server agreement records; 3–5 use unified capability selection, progressive seller prerequisites and shared identity; 6–8 cover the footer, configured legal contact and public published legal routes; 9–10 cover anonymous React HTML and truthful statuses; 11–18 cover metadata, automatic sitemap inventory, niche positioning, six guides, structured data and initial navigation; 19–26 cover crawl rules, noindex boundaries, canonical/redirect hygiene and the corresponding repository causes of indexing exclusions; 27 is limited by unavailable Search Console access; 28–31 retain public/private authorization, independent agreement evidence, interactive React and the prohibition on fabricated content. Runtime availability of API-dependent pages and sitemap generation is blocked by the suspended backend service.

- Homepage, directory and detail SSR use the existing anonymous visibility rules. The homepage receives real public project and people data; a genuinely empty directory remains HTTP 200 with its actual empty state. A confirmed missing or nonpublic detail returns HTTP 404 with usable not-found HTML. Dependency failure remains an unavailable response.
- On `alloy.joinfoundry.xyz`, only Pulse (`/pulse`, with `/` and `/home` canonical to it), public Pulse posts (`/posts/<id>`, canonical to the thread's first post; a missing or deleted post is noindex) and members' public Pulse profiles (`/people/<id>`, indexed only when the signed-out API returns the profile; otherwise noindex) are indexable and allowed in its robots.txt (`worker/alloy-public.ts`). Alloy uses dynamic rendering: a search or AI crawler (`PRERENDER_CRAWLERS` in `worker/crawler-policy.ts`, the list Glint shares) gets each of these pages with its robots directive, title, description, canonical and Open Graph tags, and a plain HTML copy of what a signed-out visitor sees, read from the same public API (`/alloy/home/feed`, `/posts/<id>`, `/people/<id>` and its posts), at the same URL. When the API can't answer, the crawler gets the shell with the page's own address as canonical. People, and any other client, get the unchanged application shell with no API read; every Alloy page answers `Vary: User-Agent`. Every other Alloy page needs an account and stays noindex and disallowed. Alloy has no sitemap: no public API lists every public post or profile. A crawler that runs scripts gets the title "Alloy" from `application-branding.js` once the app starts; the description, canonical and Open Graph tags stay.
- IndexNow (`worker/indexnow.ts`, one key served at `/<key>.txt` on all three hosts): the worker's hourly cron submits glint.joinfoundry.xyz sitemap URLs whose lastmod is in the last 65 minutes and alloy.joinfoundry.xyz Pulse posts from the first page of the public feed posted in that window. joinfoundry.xyz stays with the backend's job, which submits as it publishes sitemaps (Backend `src/discovery/indexnow.ts`). `node scripts/indexnow-submit.mjs` submits every URL of all three hosts once, after a deploy that serves the key files.
- Six authored guides have distinct headings, descriptions and canonical paths, and are linked from Learning. The three reported guide paths are real editorial pages rather than unresolved resource IDs: `/learning/screening-game`, `/learning/joining-project`, and `/learning/starting-project`.
- Page metadata and structured data use the shared content rather than a generic Loading heading. The required homepage title is not given a second brand suffix. Public legal policy pages expose only published immutable versions.
- Public production marketing, legal, learning and discovery routes are crawlable. Robots excludes private areas without blocking public assets. Query URLs can be fetched to observe their deliberate canonical/noindex handling; private query URLs remain subject to their path restrictions and authentication.
- HTTP/HTTPS, www, trailing-slash and genuine old-route replacements use the existing edge routing. Canonical entity URLs point to the corresponding public entity, never a blanket homepage replacement. Confirmed missing URLs are not redirected to Home.
- Static and eligible dynamic sitemap inventory uses canonical HTTPS URLs, existing public visibility rules, bounded XML generations, escaping and deduplication. Drafts, private records, accounts and private conversations do not enter it. The immutable R2 pipeline remains authoritative. The normal frontend build exposes `/sitemap-pages.xml`; a bounded backend maintenance operation periodically retrieves that fixed canonical public artifact without credentials or redirects, validates and pins its digest, and includes its routes in the next complete generation.

## Search Console follow-up

Once the service is resumed and the release is observable, an owner with the `joinfoundry.xyz` Search Console property must submit **https://joinfoundry.xyz/sitemap.xml** in Sitemaps after it returns the complete valid XML generation. The running backend publisher synchronizes the static artifact automatically. If publication remains unavailable, inspect the existing R2 credentials/binding and publisher state; the explicit bootstrap command with the matching CI-generated artifact remains a recovery option described in `Backend/docs/PUBLIC-DISCOVERY.md`. Do not interpret HTTP 503 as a successful sitemap submission.

Use actual Page indexing exports and URL Inspection for each category below. This document supplies no invented affected-URL list.

| Search Console category | Required evidence-based action |
| --- | --- |
| Soft 404 | Inspect the exact URL's status and HTML. Keep real empty directories at 200, missing details at 404, and provider outages at 503; verify the intended public content is present. |
| Excluded by noindex | Compare the URL to the public-route inventory and its HTTP/meta robots directives. Preserve account/workspace exclusions; investigate any public-page exclusion. |
| Blocked by robots.txt | Check the current host's robots rules and the exact path. Public marketing, legal and guide pages should be fetchable; private application areas remain restricted. |
| Not found (404) | Confirm whether the resource exists and is public. Fix internal links or remove dead sitemap entries; redirect only where there is a genuine replacement. |
| Page with redirect | Confirm the permanent destination is the intended canonical page and that internal links point directly to it. |
| Alternate page with proper canonical tag | Confirm the canonical points to the same substantive page. An intentional alternate is not automatically a defect. |
| Crawled — currently not indexed | Inspect actual content, duplicate or thin pages, canonical choice, internal links, response status and robots. Request indexing after relevant corrections; do not assume one generic cause. |
| Discovered — currently not indexed | Confirm eligibility, sitemap inclusion, internal links, meaningful HTML and fetchability. Record whether the URL is awaiting crawl; do not create duplicate pages to force crawling. |

Request indexing or Validate Fix only for the exact inspected public URLs when Search Console access permits it. A successful request is not a guarantee of crawling, indexing or ranking.

## Configured legal and support contacts

The owner confirmed both Zoho inboxes exist and are available: `legal@joinfoundry.xyz` and `support@joinfoundry.xyz`. These are now centralized application defaults; mailbox creation is not an outstanding indexing or release step. Legal/privacy/copyright notices use the legal address, while account, billing, purchase, marketplace, onboarding and general help use support. Optional overrides are Backend `LEGAL_CONTACT_EMAIL`/`SUPPORT_CONTACT_EMAIL` and Frontend `VITE_LEGAL_CONTACT_EMAIL`/`VITE_SUPPORT_CONTACT_EMAIL`. Contact-only new legal versions use the established immutable publication process; previously accepted agreements are not rewritten. No mail-delivery test was performed during this implementation.

## Primary references

- [Google JavaScript SEO basics](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics)
- [Google sitemap creation and submission](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap)
- [Google robots interpretation](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec)
- [Google canonical URLs](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)

These references informed implementation and follow-up. They do not establish the private property's current indexing state.
