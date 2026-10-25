type Context = { next(): Promise<Response> };
const escape = (s: unknown) =>
  String(s || "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export default async function portfolioMetadata(
  request: Request,
  context: Context,
) {
  const url = new URL(request.url),
    host = url.hostname,
    normal =
      [
        "joinfoundry.xyz",
        "www.joinfoundry.xyz",
        "demo.joinfoundry.xyz",
      ].includes(host) || host.endsWith(".netlify.app"),
    match = url.pathname.match(/^\/portfolio\/([a-zA-Z0-9_-]+)\/?$/);
  if (request.method !== "GET" || (normal && !match)) return context.next();
  const response = await context.next();
  if (!response.headers.get("Content-Type")?.includes("text/html"))
    return response;
  try {
    const endpoint = normal
      ? `https://api.joinfoundry.xyz/api${host === "demo.joinfoundry.xyz" ? "/showcase/domain" : ""}/portfolio-metadata/${match![1]}`
      : `https://api.joinfoundry.xyz/api/portfolio-host/${encodeURIComponent(host)}`;
    const remote = await fetch(endpoint, { signal: AbortSignal.timeout(8000) });
    if (!remote.ok) return response;
    const data = await remote.json(),
      meta = normal
        ? data
        : {
            title: `${data.profile.name} — ${data.portfolio.title}`,
            description: data.portfolio.description || data.profile.bio,
            image: data.profile.avatar
              ? new URL(data.profile.avatar, "https://joinfoundry.xyz").href
              : undefined,
          };
    const title = escape(meta.title),
      description = escape(String(meta.description || "").slice(0, 260));
    let html = await response.text();
    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`)
      .replace(/<meta\s+name="description"[\s\S]*?\/>/i, "");
    const tags = `<meta name="description" content="${description}"/><meta property="og:type" content="profile"/><meta property="og:title" content="${title}"/><meta property="og:description" content="${description}"/><meta property="og:url" content="${escape(url.origin + url.pathname)}"/><meta name="twitter:card" content="summary"/>${meta.image ? `<meta property="og:image" content="${escape(meta.image)}"/>` : ""}`;
    html = html.replace("</head>", tags + "</head>");
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "no-store");
    headers.delete("Content-Length");
    headers.delete("ETag");
    return new Response(html, { status: response.status, headers });
  } catch {
    return response;
  }
}
export const config = { path: ["/", "/portfolio/*"] };
