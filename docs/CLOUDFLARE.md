> Current status: Cloudflare serves the live and demo Foundry domains. Its existing Git integration deploys main. GitHub Actions verifies the frontend; Netlify deployment is disabled and the Netlify project is deleted. The setup/cutover instructions below are the historical preparation record, not outstanding DNS work.

## Backend Startup Recovery

The browser calls the configured API origin directly; neither the current Worker nor the retired Netlify configuration proxies these application requests. The old one-shot 45-second session/API and 20-second news timeouts left loaders in terminal errors, and AppProvider withheld the entire page until initialization succeeded.

`src/services/connection.ts` now coordinates safe reads through one demand-driven recovery cycle. The 120-second wall-clock budget includes initial request time, readiness probes, response-body parsing and replayed reads. Individual reads time out after 15 seconds; readiness probes use at most 10 seconds. Increasing backoff with jitter and exposed `Retry-After` headers applies within the shared budget. The cycle remains failed until explicit Retry; focus, rerenders and new consumers cannot reset an exhausted deadline. No periodic keepalive is installed.

Recovery accepts only an uncached JSON readiness response from `${VITE_API_BASE_URL}/ready` with `status: "ready"`. Backend `/api/ready` checks the actual database, not merely HTTP liveness. HTML, invalid JSON, an unavailable status and gateway responses cannot establish readiness. Only safe GETs and inspected read-only catalog/community-search POSTs may replay. Mutations and OAuth/MFA operations never replay automatically; uncertain write outcomes tell the member to check before attempting the action again. Normal authentication, authorization and validation errors remain errors.

AppProvider renders the shared shell immediately, with explicit unknown-account loading and an atomic session/view snapshot before protected content. The homepage welcome/search renders while individual sections wait. Last successful data and mounted forms remain during transient recovery; confirmed account changes clear account-specific data. Shared loaders cancel obsolete consumers, retain last-good content, and retry failed active reads after explicit Retry. Project/People search now uses this same loader rather than a separate non-cancellable pending-request map. Custom public portfolio hosts use the credential-free readiness probe without creating a Foundry session.

Focused technical tests cover delayed startup, concurrent consumers, fixed deadline exhaustion, explicit Retry, invalid readiness bodies, cancellation, authentication errors, non-replayed writes, scoped budgets, session/CSRF races, retained form input and account isolation. Backend readiness tests use isolated MongoDB. These are technical checks, not browser visual or complete-journey certification. Deployment receipts and live HTTP/asset observations are recorded in ignored `artifacts/startup-recovery-release.json` after release. No provider configuration, MFA key, business rules or news policy changed.

# Cloudflare Workers Frontend

This is an additional hosting target for the existing Vite frontend. Render, MongoDB, backend-managed R2 uploads, Netlify, and DNS are unchanged. No backend credentials belong in this Worker or the Vite build.

## Build Setup

| Setting | Value |
| --- | --- |
| Project | `foundry-frontend` |
| Root Directory | Repository root |
| Build Command | `npm run build` |
| Deploy Command | `npx wrangler deploy` |
| Preview Command | `npx wrangler preview` |
| Build Variable | `VITE_API_BASE_URL=https://api.joinfoundry.xyz/api` |
| Build Variable | `VITE_DATA_SOURCE=api` |

No additional build variables are required. `.node-version` and `package.json` pin Node **22.23.4**. Cloudflare Builds reads `.node-version`; `NODE_VERSION=22.23.4` is an optional explicit override if the setup form supplies a conflicting version. `.npmrc` enables `legacy-peer-deps` for automatic dependency installation and `npm ci`.

Wrangler **4.152.0** is pinned in the lockfile and supports both setup-form commands, including the current Preview API. `wrangler.jsonc` includes the required preview configuration. The public metadata API variable is explicitly supplied to deployments and previews, because preview runtime variables are not inherited. The sitemap candidate adds the `SITEMAPS` binding to the existing private R2 bucket; its activation and initial snapshot are separate release steps described below. No new paid resource or custom domain is introduced.

## Request Routing

- `dist/` is the static asset directory; direct SPA routes fall back to `index.html`.
- Scripts, styles, fonts, images, evidence, and licenses under `/assets/`, `/media/`, `/evidence/`, and `/licenses/` use Cloudflare's native asset path. They do not invoke the application Worker. `public/_headers` supplies the existing security headers to those responses.
- Document routes invoke `worker/index.ts`. Public routes now receive readable anonymous content and metadata through `worker/discovery.ts` and `HTMLRewriter`; protected app routes retain their shell. Discovery XML/text routes bypass the SPA fallback. See [Public Discovery](DISCOVERY.md) for current contracts, caching, status behavior and provider-policy verification.
- `/portfolio/:profileId` reads live public metadata. The same route on `demo.joinfoundry.xyz` reads `/showcase/domain/portfolio-metadata/:profileId`. Only that exact demo hostname selects demo data; a Workers preview is a normal API-connected build.
- Custom portfolio hosts use `/portfolio-host/:hostname`, while the browser renders `CustomPortfolio`. Host attachment and ownership verification remain separate backend/provider responsibilities. No arbitrary user-provided API destination is fetched.
- Metadata requests do not forward browser credentials. Dynamic public discovery is uncached, escaped, and authorization-filtered by the backend. Missing public records return 404 and failures return 503. Existing dual-use private/purchased detail routes retain a neutral application shell with noindex and the truthful anonymous status; client APIs still enforce authenticated access. Custom portfolio-host metadata keeps its existing behavior.
- Document requests on `www.joinfoundry.xyz` redirect permanently to HTTPS on the apex, preserving path and query. Before moving **www** to Cloudflare, also configure a hostname-wide Cloudflare redirect rule from `www.joinfoundry.xyz` to `https://joinfoundry.xyz`, preserving path/query. That covers native asset requests too: Workers `_redirects` does not support hostname matching, and static assets intentionally bypass application code. Existing Netlify redirects remain in force until cutover. Do not move DNS as part of repository preparation.

Cloudflare must serve/attach the relevant hostname before it can route that hostname. The configuration does not claim to provision arbitrary portfolio domains. Current backend session/CORS settings recognize the established Foundry domains, not arbitrary `workers.dev` origins. Public server-rendered portfolio metadata can work on Workers previews, but authenticated browser flows require an explicitly allowed preview origin and compatible cookie behavior, or the established production hostname after a separately authorized cutover. Do not weaken backend origin checks or proxy credentials to hide this limitation.

The production frontend disables its unneeded default `workers.dev` hostname. Version preview URLs remain enabled for the established branch-review workflow. The separate delivery Worker's `workers.dev` hostname remains the configured, signed delivery origin and must not be removed with the frontend hostname.

The frontend Worker redirects nonlocal HTTP requests to HTTPS before dispatch. HSTS applies only to the current hostname (`max-age=31536000`); no subdomain or preload commitment is made. Application scripts are restricted to the same origin and the exact SHA-256 hash of the trusted synchronous header-fit script, calculated from the emitted implementation after bundling. This preserves first-paint measurement without another network request. A broader report-only CSP exercises the existing API, upload, preview and delivery origins before those additional directives are enforced. Report-only violations remain visible in browser developer tools; this rollout does not create a telemetry collection endpoint.

## Local Checks

```sh
npm ci
npm run typecheck
npm test
npm run build
npm run test:worker
npx wrangler deploy --dry-run --outdir artifacts/cloudflare-dry-run
npm run dev:worker
```

Supply the two build variables above when building an API-connected candidate. The Worker test uses actual local workerd and a synthetic public metadata server; it never deploys or writes to live data. It covers SPA direct routes, native assets, security headers, live/demo/Workers/custom-host metadata, escaping, unavailable metadata, HEAD, and the document canonical redirect.

For a hosting-only commit, include `[skip netlify]` in its commit message. GitHub Actions still verifies/builds that commit but skips its Netlify production deployment. Normal deployment behavior is otherwise retained. Clicking Deploy in Cloudflare is a separate action; no CLI production deployment is performed by these checks.

## References

- [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
- [Selective Worker Routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)
- [Workers Previews](https://developers.cloudflare.com/workers/previews/)
- [Build Image and Node Selection](https://developers.cloudflare.com/workers/ci-cd/builds/build-image/)
- [Static Redirect Limitations](https://developers.cloudflare.com/workers/static-assets/redirects/)


## Local Sitemap Delivery Repair

The new candidate adds `SITEMAPS` bound to the existing `foundry-uploads` bucket. Recognized sitemap requests are handled before dynamic discovery/SPA rendering and read only completed pre-generated XML generations. Neither a missing object nor a cache miss calls Render. `npm run build` prepares the static public-route XML artifact; the separately authorized backend bootstrap/background publisher supplies complete dynamic snapshots. See [Discovery](DISCOVERY.md) and the backend publication guide for release sequencing. This source change has not changed live bindings, generated provider objects, deployed code, or received new runtime/build verification.
