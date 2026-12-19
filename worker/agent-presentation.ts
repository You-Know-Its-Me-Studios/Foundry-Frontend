import { identifyAgent } from "./agent-identity";
import { projectContent, renderAgentDocument } from "./agent-document";
import { recordAgentRequest } from "./agent-metrics";
import { publicCanonical, siteOrigin, publicRobots, publicStructuredData, publicTitle, resolvePublicPage } from "./discovery";
import { publicRedirectResponse } from "./public-redirect";
import { publicIndexCandidate } from "../src/domain/public-routes";
import { serializeStructuredData } from "../src/content/structured-data";
import { indexes } from "../src/domain/seo";

type Env = { API_BASE_URL: string; PAYMENT_JOB_SECRET?: string; ASSETS?: Fetcher };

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
  const headers = { "Cache-Control": "no-store", Vary: "User-Agent, Accept", "X-Foundry-Representation": "agent" };
  // Redirects and canonical aliases behave exactly as they do for people.
  if (page?.redirect) {
    const redirect = publicRedirectResponse(page.redirect, request.url);
    Object.entries(headers).forEach(([name, value]) => redirect.headers.set(name, value));
    recordAgentRequest({ identity, representation: "agent", path: url.pathname, status: redirect.status, durationMs: Date.now() - started });
    return redirect;
  }
  if (page && page.path !== url.pathname) {
    recordAgentRequest({ identity, representation: "agent", path: url.pathname, status: 301, durationMs: Date.now() - started });
    return new Response(null, { status: 301, headers: { ...headers, Location: siteOrigin(url) + page.path } });
  }
  if (!page) return undefined;
  const robots = publicRobots(url, page, status);
  const canonical = publicCanonical(url, page);
  const structured = publicStructuredData(url, page, robots);
  const html = renderAgentDocument({
    title: publicTitle(url, page, status),
    description: page.description,
    canonical,
    robots,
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
      Link: page.markdown
        ? `<${canonical}>; rel="canonical", <${canonical}.md>; rel="alternate"; type="text/markdown", <${siteOrigin(url)}/llms.txt>; rel="describedby"`
        : `<${canonical}>; rel="canonical"`,
      ...(indexes(robots) ? {} : { "X-Robots-Tag": robots })
    }
  });
}
