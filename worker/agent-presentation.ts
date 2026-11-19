import { identifyAgent } from "./agent-identity";
import { projectContent, renderAgentDocument } from "./agent-document";
import { recordAgentRequest } from "./agent-metrics";
import { CANONICAL_ORIGIN, publicCanonical, publicIndexable, resolvePublicPage } from "./discovery";
import { publicRedirectResponse } from "./public-redirect";
import { publicIndexCandidate } from "../src/domain/public-routes";
import { pageStructuredData, serializeStructuredData } from "../src/content/structured-data";
import { brandedTitle, foundryPageLabel } from "../src/domain/page-title";

type Env = { API_BASE_URL: string; PAYMENT_JOB_SECRET?: string };

/** The agent presentation of an eligible public page for a verified AI agent, or undefined to
 * serve the standard site. Eligible: canonical public pages (no query string). Unverified
 * agents, search engines and people always receive the standard site. */
export async function agentPresentation(request: Request, env: Env): Promise<Response | undefined> {
  if (!["GET", "HEAD"].includes(request.method)) return undefined;
  const url = new URL(request.url);
  if (url.search || !publicIndexCandidate(url.pathname)) return undefined;
  const started = Date.now();
  const identity = await identifyAgent(request);
  if (!identity) return undefined;
  if (!identity.verified) {
    recordAgentRequest({ identity, representation: "standard", path: url.pathname, durationMs: Date.now() - started });
    return undefined;
  }
  const { page, status } = await resolvePublicPage(request, env);
  const headers = { "Cache-Control": "no-store", Vary: "User-Agent", "X-Foundry-Representation": "agent" };
  // Redirects and canonical aliases behave exactly as they do for people.
  if (page?.redirect) {
    const redirect = publicRedirectResponse(page.redirect, request.url);
    Object.entries(headers).forEach(([name, value]) => redirect.headers.set(name, value));
    recordAgentRequest({ identity, representation: "agent", path: url.pathname, status: redirect.status, durationMs: Date.now() - started });
    return redirect;
  }
  if (page && page.path !== url.pathname) {
    recordAgentRequest({ identity, representation: "agent", path: url.pathname, status: 301, durationMs: Date.now() - started });
    return new Response(null, { status: 301, headers: { ...headers, Location: CANONICAL_ORIGIN + page.path } });
  }
  if (!page) return undefined;
  const indexable = publicIndexable(url, page, status);
  const canonical = publicCanonical(url, page);
  const structured = indexable ? pageStructuredData(url.pathname) : undefined;
  const html = renderAgentDocument({
    title: brandedTitle(url.pathname === "/learning" ? foundryPageLabel(url.pathname, url.search) : page.title),
    description: page.description,
    canonical,
    indexable,
    content: projectContent(page.html),
    markdown: page.markdown ? `${page.path}.md` : undefined,
    structuredData: structured ? serializeStructuredData(structured) : undefined
  });
  const body = new TextEncoder().encode(html);
  recordAgentRequest({ identity, representation: "agent", path: url.pathname, status, bytes: body.byteLength, durationMs: Date.now() - started });
  return new Response(request.method === "HEAD" ? null : body, {
    status,
    headers: {
      ...headers,
      "Content-Type": "text/html; charset=utf-8",
      Link: `<${canonical}>; rel="canonical"`,
      ...(indexable ? {} : { "X-Robots-Tag": "noindex, nofollow" })
    }
  });
}
