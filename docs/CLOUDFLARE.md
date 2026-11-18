# Cloudflare hosting

Cloudflare Workers Builds deploys Frontend main to the existing `foundry-frontend` Worker. The build produces `dist`; Wrangler binds ASSETS and the private `foundry-public-sitemaps` R2 bucket. No separate deployment command is required after a main push.

The existing custom domains are joinfoundry.xyz, www.joinfoundry.xyz, alloy.joinfoundry.xyz, and admin.joinfoundry.xyz. Foundry remains on the apex. Alloy and administration use their own root shells. `/alloy` on Foundry is the public marketing page; legacy private `/alloy/*` paths and `/administration` paths redirect to the corresponding application host.

The browser calls https://api.joinfoundry.xyz/api directly. Backend sessions remain host-only on the API domain, with separate Foundry/Alloy namespaces and explicit trusted origins. Credentials are never embedded in the Vite bundle.

Default Worker and version-preview URLs are disabled for the frontend. The separate delivery Worker keeps its isolated signed delivery origin `https://downloads.joinfoundry.xyz`; its version previews are disabled. The application frame policy explicitly permits that exact delivery origin. Do not remove the delivery origin or bypass its current backend authorization checks.

The Worker runs payment maintenance every 15 minutes.

Custom portfolio hostnames reuse the existing public portfolio projection. Cloudflare custom-hostname credentials, a configured fallback origin to this Worker, and a verified CNAME target are required. Do not enable a paid provider product automatically. Native application hostname bindings do not by themselves establish arbitrary customer-domain routing.

The portfolio renderer returns HTTP 404 for a missing/private host and HTTP 503 with no-store/noindex and Retry-After for dependency failures or malformed responses. HEAD remains bodyless. Do not return the generic application shell with HTTP 200 when a portfolio cannot be resolved. Backend `docs/COMMERCIAL.md` records the active SaaS fallback and exact routing configuration. Zone routes are provider-managed: `joinfoundry.xyz/*` and `*.joinfoundry.xyz/*` bypass route Workers, while `www.joinfoundry.xyz/*`, `portfolios.joinfoundry.xyz/*` and `*/*` use `foundry-frontend`. These exclusions preserve existing application Custom Domain origins and API/mail DNS, including the isolated downloads Worker. The explicit portfolio route also handles customers who proxy their CNAME through Cloudflare. Wrangler currently leaves provider routes intact when no routes are declared in its configuration; any future route declaration must retain the complete intended set.

Current observations, access limits, recovery, and release evidence: Backend `docs/PRELAUNCH.md`.
