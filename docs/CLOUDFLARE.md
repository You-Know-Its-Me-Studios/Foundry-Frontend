> Current status: Cloudflare serves the live and demo Foundry domains. Its existing Git integration deploys main. GitHub Actions verifies the frontend; Netlify deployment is disabled and the Netlify project is deleted. The setup/cutover instructions below are the historical preparation record, not outstanding DNS work.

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

Wrangler **4.152.0** is pinned in the lockfile and supports both setup-form commands, including the current Preview API. `wrangler.jsonc` includes the required preview configuration. The public metadata API variable is explicitly supplied to deployments and previews, because preview runtime variables are not inherited. There are no KV, database, R2, paid resource, route, or custom-domain bindings in this configuration.

## Request Routing

- `dist/` is the static asset directory; direct SPA routes fall back to `index.html`.
- Scripts, styles, fonts, images, evidence, and licenses under `/assets/`, `/media/`, `/evidence/`, and `/licenses/` use Cloudflare's native asset path. They do not invoke the application Worker. `public/_headers` supplies the existing security headers to those responses.
- Document routes invoke `worker/index.ts`. Ordinary pages return the asset binding response without an API request. Portfolio documents receive public metadata using `HTMLRewriter`.
- `/portfolio/:profileId` reads live public metadata. The same route on `demo.joinfoundry.xyz` reads `/showcase/domain/portfolio-metadata/:profileId`. Only that exact demo hostname selects demo data; a Workers preview is a normal API-connected build.
- Custom portfolio hosts use `/portfolio-host/:hostname`, while the browser renders `CustomPortfolio`. Host attachment and ownership verification remain separate backend/provider responsibilities. No arbitrary user-provided API destination is fetched.
- Metadata requests do not forward browser credentials. Private, missing, malformed, or unavailable metadata falls back to the original SPA. Successful metadata responses are not cached. Titles and metadata are escaped, and canonical URLs omit query strings.
- Document requests on `www.joinfoundry.xyz` redirect permanently to HTTPS on the apex, preserving path and query. Before moving **www** to Cloudflare, also configure a hostname-wide Cloudflare redirect rule from `www.joinfoundry.xyz` to `https://joinfoundry.xyz`, preserving path/query. That covers native asset requests too: Workers `_redirects` does not support hostname matching, and static assets intentionally bypass application code. Existing Netlify redirects remain in force until cutover. Do not move DNS as part of repository preparation.

Cloudflare must serve/attach the relevant hostname before it can route that hostname. The configuration does not claim to provision arbitrary portfolio domains. Current backend session/CORS settings recognize the established Foundry domains, not arbitrary `workers.dev` origins. Public server-rendered portfolio metadata can work on Workers previews, but authenticated browser flows require an explicitly allowed preview origin and compatible cookie behavior, or the established production hostname after a separately authorized cutover. Do not weaken backend origin checks or proxy credentials to hide this limitation.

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
