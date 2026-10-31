# Public Search and Agent Discovery

The approved policy permits ordinary search indexing, AI search and user-directed retrieval, and model training/fine-tuning of eligible public content. This does not change authentication, visibility, purchase access, moderation, storage grants or content authorization. The canonical origin is `https://joinfoundry.xyz`.

## Maintained Routes

| Route | Implementation |
| --- | --- |
| `/sitemap.xml` | XML sitemap index; bounded backend inventory supplies child counts |
| `/sitemaps/pages.xml` | Existing public informational, policy, guide and directory routes; no invented Alloy information page |
| `/sitemaps/:kind-:page.xml` | Up to 1,000 eligible records per child: profiles, projects, legacy resources, sessions/challenges, Courses, products, stores and crews |
| `/robots.txt` | Real UTF-8 text with the sitemap link and `Content-Signal: search=yes, ai-input=yes, ai-train=yes` |
| `/llms.txt` | The current llms.txt v2 Markdown proposal: concise public context, useful public links, policies and sitemap |
| `/agents.txt` | agents-txt/agents-txt draft v1.0, minimal comment-only declaration. No unsupported action capabilities are claimed; no companion is required for this declaration |
| `/about.md`, `/how-it-works.md`, `/guidelines.md`, `/help.md`, policy and beginner-guide `.md` URLs | Per-page Markdown from the same public copy or published policy service, with canonical/describedby links |

`worker/discovery.ts` handles discovery requests before the static SPA fallback. `wrangler.jsonc` no longer bypasses the Worker for robots.txt. Dynamic sitemap entries come from the Backend discovery service's anonymous visibility/publication checks. It uses bounded indexed queries, not a complete database export. Profile/store lastmod is omitted where no meaningful timestamp exists; Courses use the published immutable version timestamp. Static pages omit invented modification dates. Canonical paths are validated, XML is escaped, duplicate/malformed entries are rejected and each child is bounded well below the protocol's 50,000-URL/50-MB limits. The index also enforces its 50,000-entry limit.

The existing `/learning` catalog aliases `/learning/courses`; only the latter is in the sitemap. Store handle URLs resolve through the same backend eligibility checks and redirect to their canonical store ID. Legacy product URLs and `/learning/tools` receive actual server redirects. Query/filter copies, account/settings, authentication, checkout, internal APIs, Alloy messages/Hubs/Rooms and all Course lesson/test URLs are excluded from the sitemap. Public first lessons are readable anonymously but remain noindex; later lessons retain backend purchase/enrollment protection.

## Initial HTML and Metadata

The Worker renders public headings, source text and real links into the initial document using its existing HTMLRewriter architecture. It uses the same shared informational JSX and beginner-guide data as React. Policies use the actual published policy endpoint, news uses the existing public news endpoint, and prices come from the current catalog. Public entity DTOs contain only backend-approved anonymous content. React replaces this initial content with the existing application once loaded; agents receive the same anonymous response as people, without user-agent-specific content or access.

New discovery backend requests omit visitor credentials and disallow following redirects. Existing custom-host portfolio metadata retains its established credential-free routing. Dynamic bodies, metadata and sitemaps are `no-store` so a subsequent visibility change or withdrawal is not served from an application cache. Static discovery text may cache for five minutes. New private/withdrawn records are excluded on the next query; this cannot erase copies already retained by external crawlers.

Missing public content returns actual 404, transient retrieval errors return 503, and unknown routes return a 404 document. Some valid application details also support authorized private or historical purchased access. When their anonymous DTO returns 404, the Worker retains that truthful status but leaves a neutral, usable noindex application shell. The browser then resolves any genuine authenticated access through the established API. The frontend Worker cannot authenticate the API-host `__Host-foundry.sid` cookie and does not infer authentication from arbitrary cookies or proxy credentials. This is anonymous rendering, not authenticated SSR.

Exact browser titles remain **Foundry** and **Alloy**. Existing symbols/favicon versioning remain untouched. Worker canonical/description/Open Graph tags are reconciled with the client route effect; late metadata requests cannot overwrite another route, store aliases receive canonical IDs and filtered/private destinations remain noindex. Google verification tags/files are not removed. Demo and preview hosts are noindex, with robots disallowing their own indexing.

## Crawler Rules and Cloudflare Configuration Boundary

One robots group lists the wildcard and supported named tokens under identical exclusions, so a named bot does not discard wildcard restrictions. Covered tokens include Googlebot, Bingbot, OAI-SearchBot, GPTBot, ChatGPT-User, Claude-SearchBot, ClaudeBot, Claude-User, Google-Extended, PerplexityBot/Perplexity-User, Applebot/Applebot-Extended and CCBot. These are preferences, not access control or proof of a verified crawler. Existing WAF, rate limits and application authorization remain.

Prepared provider policy: Search **Allow**, Agent **Allow**, Training **Allow**. Under Cloudflare's current Bot Preference Sync behavior, all three allow settings should leave the origin robots document unchanged. If a previous configuration prepends denials or blocks the approved crawlers, change only those conflicting policies after authorized provider review; do not disable WAF or allow arbitrary user-agent strings through security checks. No zone setting was changed in this work.

Read-only production observation on 2026-10-31 found `/robots.txt`, `/sitemap.xml`, `/llms.txt` and `/agents.txt` still returning the old SPA HTML. That is pre-release evidence, not a successful composed robots response. Existing backend Cloudflare credentials successfully listed the zone, but reads of Bot Management, Rulesets and AI Audit robots returned 403/code10000; security-level read returned 403/code9109. Thus the token cannot establish the current managed bot policy. The release operator needs suitable read access or an owner review of those settings, followed by a fresh composed `/robots.txt` fetch. No new login, credential disclosure or configuration mutation was performed.

## Verification and Release Handoff

- `npm run build` passed with the existing large-chunk warning; `npm run typecheck` passed for frontend and Worker.
- `npm run test:worker` passed **65 local workerd HTTP cases** using a synthetic backend. Cases cover initial content, XML namespace/parsing, URL uniqueness/bounds, robots group resolution, private/withdrawn/malformed cases, Markdown/content types, exact branding, HEAD, redirects, credential omission and assets. A workerd incompatibility with Fetch's `redirect: "error"` was reproduced and corrected to supported `manual` handling; non-2xx redirect responses are rejected.
- `npx vitest run src/app/publicMetadata.test.ts src/app/Layout.test.ts` passed **16 checks**, covering initial metadata, navigation races, canonical aliases and existing connection/layout behavior.
- Backend discovery has separate real isolated-Mongo/API coverage. Worker synthetic responses do not establish the complete deployed frontend-to-backend path. No browser work was performed for this slice after the owner's stop instruction.
- Exact execution logs and the read-only production/provider observations are retained under `QA/Combined/20261031-course-hubs/` in the parent workspace. The combined release owns the final whole-suite/build and deployment receipts.

After backend and frontend release, verify actual XML/text responses, a representative eligible URL and a private/withdrawn URL, plus the final Cloudflare-composed robots text. Submit **https://joinfoundry.xyz/sitemap.xml** in Google Search Console. No submission, Google indexing, AI inclusion or genuine crawler visit is claimed by these checks. No paid provider or infrastructure is added.

## Primary References Checked

- [Sitemap protocol and limits](https://www.sitemaps.org/protocol.html)
- [Google robots interpretation](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec) and [crawler tokens](https://developers.google.com/crawling/docs/crawlers-fetchers/google-common-crawlers)
- [OpenAI crawler documentation](https://developers.openai.com/api/docs/bots)
- [Anthropic crawler controls](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler)
- [Perplexity crawlers](https://docs.perplexity.ai/docs/resources/perplexity-crawlers), [Applebot](https://support.apple.com/en-us/119829), and [Common Crawl](https://commoncrawl.org/ccbot)
- [Cloudflare managed robots and Bot Preference Sync](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/), [Bot Management read API](https://developers.cloudflare.com/api/resources/bot_management/methods/get/), and [HTMLRewriter](https://developers.cloudflare.com/workers/runtime-apis/html-rewriter/)
- [llms.txt v2](https://llmstxt.org/) and [agents.txt draft v1.0](https://github.com/agents-txt/agents-txt/blob/main/app/site/src/content/spec/AGENTS-TXT-STANDARD.md)
