# Public Search and Agent Discovery

The approved policy permits search indexing, AI search/user-directed retrieval, and model training/fine-tuning of eligible public content. Authentication, visibility, paid access and content authorization remain authoritative. Canonical origin: `https://joinfoundry.xyz`.

## Legal, Commercial and Search Implementation

The current source release adds six authored editorial guides under `/learning`, independent public legal documents, page-specific metadata and JSON-LD, and a shared React public-document hydration tree. The homepage uses the anonymous project and people readers rather than loading-only feed placeholders. Unavailable private or missing details retain truthful response statuses. None of these paths uses a crawler user-agent to choose different substantive content.

Individual editorial guides use `src/content/editorial-guides.ts` as their shared content registry; metadata, the edge document renderer, client routes and the static sitemap inventory consume it. Article dates are absent where no actual publication record exists. The normal frontend build exposes `/sitemap-pages.xml`; the existing backend publisher periodically retrieves that fixed public artifact, validates and pins its digest, then publishes the complete generation. A code push alone does not prove that retrieval or publication has succeeded.

Foundry robots excludes private application paths. Query variants are fetchable so a crawler can read their canonical and deliberate noindex response. Authentication and authorization, rather than robots rules, protect private information. The actual Alloy application on its own host is deliberately noindex, including its root.

Read-only production observations and the remaining Search Console actions are recorded in [INDEXING.md](INDEXING.md). No tests, lint, typechecks, builds or browser automation were run for this implementation.

## Pre-Generated Sitemaps

`worker/sitemaps.ts` serves `/sitemap.xml`, versioned `/sitemaps/{generation}/{file}.xml`, and existing unversioned child aliases entirely from Cloudflare R2 through the `SITEMAPS` binding. It has no application fetch, backend/MongoDB dependency, cache-miss regeneration, API fallback or SPA fallback. Missing configuration/files produce explicit unavailable/not-found responses. The binding itself is bucket-wide; reviewed code permits only reads under `public-discovery/v1/` with strict generation/file/manifest validation. This is not a bucket IAM claim.

The frontend build emits static XML from the current shared public route inventory, including the direct `/sitemap-pages.xml` artifact. It collects no dynamic records. The separate backend publisher periodically retrieves only that fixed canonical HTTPS URL without credentials or redirects, validates the artifact, and combines it with authorized dynamic inventory into an immutable generation. An immutable completion manifest is written after all files/index are uploaded and read back. Only then is `current.json` switched with lease/fencing and conditional ETag writes. A failed generation leaves the last complete snapshot active. Only the current complete generation is publicly served, at stable child URLs; a generation URL 301s to its stable URL, and the last good generation is served for up to seven days. Requests for an older generation return 410 and direct the caller to /sitemap.xml. Historical R2 objects remain private for recovery. A current manifest older than 45 minutes is unavailable; the backend performs a fresh eligibility snapshot at least every 30 minutes, even when no content changes.

Manifest descriptors carry byte lengths/SHA-256 values. Publication checks actual bytes; serving validates descriptors and object metadata and streams the stored XML. It does not cryptographically hash an entire file on each request. XML responses use the correct media type, and HEAD omits a response body. Sitemap URL `lastmod` values come from meaningful source timestamps or are omitted; generation time is not substituted. Static pages use a guide's own date, a policy's effective date, or the commit the build was made from.

Robots and canonicals follow `src/domain/seo.ts` in every presentation: a listing with no query or only `?page=N` (N of 2 or more) is `index, follow` with a self canonical and " – Page N" in its title; `?page=1` 301s to the bare listing; any other listing query is `noindex, follow`; demo pages are `noindex, follow` with no structured data. Listing titles and descriptions are in `src/content/listing-metadata.ts` and match Backend `LISTING_METADATA`.

The backend's existing background process drains committed changes with a resumable MongoDB change stream, coalesces dirty work, and generates bounded keyset pages using current public eligibility and a snapshot session. Restart/history loss triggers reconciliation. No model, paid crawler service or HTTP keepalive is introduced. Background publication is asynchronous; ordinary page/media APIs continue enforcing current access independently of the last sitemap snapshot.

## Other Discovery Routes

`/robots.txt`, `/llms.txt`, `/agents.txt` and selected public `.md` routes still return actual text/Markdown. Robots retains `Sitemap: https://joinfoundry.xyz/sitemap.xml` and has no `Content-Signal` line, which Bing Webmaster Tools reports as an error. Explicit crawler groups share the same private-route restrictions. `/agents.txt` follows the documented agents-txt v1.0 draft comment-only format and advertises no nonexistent action protocol.

`/llms-full.txt` is built with the site (`scripts/build-llms-full.mjs`) from every Help Center article and public guide, and `/llms.txt` links to it. The "Questions and answers" and "How Foundry compares" sections of both files come only from `src/content/llms-sections.ts`; an empty list adds nothing.

The home and pricing pages' JSON-LD describes Foundry, Alloy and Glint as `SoftwareApplication`s published by the Organization, with the Free, Plus and Pro prices from the pricing API (`/discovery/pricing`, the pricing page's own source) as Offers. Glint also lists Glint Pass's monthly and annual prices from the Glint Pass API (`/glint/pass`, the Glint Pass page's own source), in the membership currency. When the membership prices can't be read, the applications are described without Offers; when the Glint Pass prices can't be read or Glint Pass can't be bought, Glint leaves them out.

IndexNow uses one key (`worker/indexnow.ts`), served at `/<key>.txt` on joinfoundry.xyz, glint.joinfoundry.xyz and alloy.joinfoundry.xyz. The worker's hourly cron covers glint.joinfoundry.xyz and alloy.joinfoundry.xyz only: Glint's sitemap URLs whose lastmod is in the last 65 minutes, and the Pulse posts on the first page of the public feed posted in that window (Alloy has no sitemap). joinfoundry.xyz is submitted by the backend as it publishes sitemaps, with the same key (Backend `src/discovery/indexnow.ts`). `node scripts/indexnow-submit.mjs` submits every URL of all three hosts once.

Public HTML rendering still uses shared application copy and the anonymous backend page projection. This separate content path is not a sitemap fallback. Important public pages have initial headings, links, canonical metadata and exact Foundry branding. Alloy app routes keep their exact Alloy title/favicon and private/noindex shell. Private/withdrawn detail pages retain truthful statuses and authenticated access is decided by client APIs. Google verification assets remain untouched.

## Release Preparation and Verification Limits

This repair is local and unverified at runtime. The owner stopped all tests, builds and browser checks. Earlier Worker/metadata results and prior production HTTP observations are historical; they do not verify this new pipeline or Google acceptance.

The current repository configuration binds `SITEMAPS` to the dedicated private `foundry-public-sitemaps` bucket, not the uploads bucket. The running backend publisher automatically synchronizes the release's generated static artifact before complete generation. Explicit bootstrap remains an operator recovery path; see Backend `docs/PUBLIC-DISCOVERY.md`. Source configuration is not evidence of live object or provider state. Previous/partial generations are retained; automatic deletion requires a separately decided retention policy.

The isolated API-outage/zero-application-call and Google fetch checks have not been run locally. The existing Worker fixture now supplies completed local R2 snapshots for the changed delivery architecture instead of synthesizing sitemap API responses. This fixture change has not been executed locally. Do not infer a pass or Search Console acceptance from source review. Sitemap to submit after release: **https://joinfoundry.xyz/sitemap.xml**.

## Primary References Checked

- [Sitemap protocol and limits](https://www.sitemaps.org/protocol.html)
- [Google robots interpretation](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec) and [crawler tokens](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers)
- [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots)
- [Anthropic crawler controls](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)
- [Perplexity crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers), [Applebot](https://support.apple.com/en-us/119829), and [Common Crawl](https://commoncrawl.org/ccbot)
- [Cloudflare managed robots and Bot Preference Sync](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/), [Bot Management read API](https://developers.cloudflare.com/api/resources/bot_management/methods/get/), and [HTMLRewriter](https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/)
- [llms.txt v2](https://llmstxt.org/) and [agents.txt draft v1.0](https://github.com/agents-txt/agents-txt/blob/main/app/site/src/content/spec/AGENTS-TXT-STANDARD.md)

## Agent Presentation Layer

Verified AI retrieval agents get each eligible public page as a compact, semantic HTML document. People and search engines get the standard page. The code is in `worker/agent-presentation.ts`, `agent-identity.ts`, `agent-document.ts` and `agent-metrics.ts`. It uses only the existing Worker and adds no services or fees.

- **Who qualifies.** The agent's User-Agent token must match **and** its connecting address (`CF-Connecting-IP`, set by Cloudflare) must be in the operator's published list:
  - OAI-SearchBot, ChatGPT-User and GPTBot use `openai.com/searchbot.json`, `chatgpt-user.json` and `gptbot.json`.
  - Claude-SearchBot, Claude-User and ClaudeBot use `claude.com/crawling/bots.json`, one list for all of Anthropic's crawlers.
  - PerplexityBot and Perplexity-User use `www.perplexity.ai/perplexitybot.json` and `perplexity-user.json`.
- **How lists are cached.** Each list is cached by Cloudflare's edge and in memory for 6 hours. If a refresh fails, the last good list stays usable for up to 3 days. With no list, or an unlisted, private or missing address, the agent gets the standard page.
- **Who doesn't qualify.**
  - Googlebot, Bingbot and Applebot keep the standard server-rendered page.
  - OAI-AdsBot sees ad landing pages exactly as people do.
  - Browser-driving agents present as browsers and get the normal site.
- **Which pages.** Only canonical public pages (`publicIndexCandidate`) with no query string get the agent version. Filtered, paged, private and application URLs are served as usual.
- **Same content.** `resolvePublicPage` is shared by both presentations, so the content pipeline, publication and privacy checks, status codes, redirects, canonical URL, robots directive, structured data and Markdown alternate are identical.
  - The body is projected from the exact server render people receive. Only `<main>` is used, and only semantic elements remain: headings, text, lists, tables, links and images with alt text.
  - Removed: the application shell, scripts, the hydration snapshot, styling, graphics, navigation, media players and controls. Only `http(s)`, root-relative, fragment, `mailto:` and `tel:` URLs are kept.
  - New public pages get an agent version automatically.
- **Response.** The agent response is `no-store` like the standard page, with `Vary: User-Agent` and `X-Foundry-Representation: agent`.
- **Measurement.** Each claimed-agent request writes one anonymous `agent-request` log line: agent, operator, whether it was verified (and why not), which version was delivered, path, status, bytes and duration. No address or User-Agent string is logged.
  - Read the lines with `wrangler tail foundry-frontend --format json` or in the dashboard's real-time logs. Nothing is stored.
  - Cloudflare's free AI Crawl Control shows crawler traffic per page.
  - Whether Foundry is cited in AI answers has to be measured separately, with a fixed set of questions.
- **Tests.** `tests/unit/agent-*.test.ts(x)` and the spoofed-agent cases in `scripts/test-worker.mjs`. The verified path was also checked once in local workerd against OpenAI's live published list.
