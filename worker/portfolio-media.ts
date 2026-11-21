import { applicationSetCookie, publicReadHeaders } from "./edge-identity";
type Env = { API_BASE_URL: string; PAYMENT_JOB_SECRET?: string };
/** Custom-host previews remain anonymous and recheck publication on every read. */
export async function portfolioMedia(request: Request, env: Env) {
  const url = new URL(request.url),
    match = /^\/portfolio-media\/([a-zA-Z0-9_-]{1,160})(\/attachment)?$/.exec(
      url.pathname,
    );
  if (!match) return;
  const fail = (status: number) =>
    new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  if (!["GET", "HEAD"].includes(request.method) || url.search) return fail(405);
  const base = env.API_BASE_URL.replace(/\/+$/, "");
  const read = async (endpoint: string) =>
    fetch(endpoint, {
      headers: await publicReadHeaders(
        new URL(endpoint),
        request,
        env.PAYMENT_JOB_SECRET,
      ),
      redirect: "manual",
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
  try {
    const published = await read(
      `${base}/portfolio-host/${encodeURIComponent(url.hostname)}`,
    );
    if (published.status !== 200) return fail(404);
    const value = (await published.json()) as {
      portfolio?: { selectedWorkIds?: string[] };
      profile?: { portfolio?: { id: string; mediaId?: string }[] };
    };
    if (
      !value.portfolio?.selectedWorkIds?.some((id) =>
        value.profile?.portfolio?.some(
          (item) => item.id === id && item.mediaId === match[1],
        ),
      )
    )
      return fail(404);
    const lookup = await read(
      `${base}/media/${encodeURIComponent(match[1])}/url`,
    );
    if (lookup.status !== 200) return fail(404);
    const result = (await lookup.json()) as { url?: string };
    const target = new URL(result.url || "", base);
    if (
      target.origin !== new URL(base).origin ||
      !target.pathname.startsWith(`/api/media/${encodeURIComponent(match[1])}/`)
    )
      return fail(404);
    const media = await read(target.href),
      type = media.headers.get("Content-Type")?.split(";")[0];
    if (
      media.status !== 200 ||
      (!match[2] &&
        !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
          type || "",
        )) ||
      applicationSetCookie(media.headers)
    ) {
      await media.body?.cancel();
      return fail(404);
    }
    const headers = {
      "Content-Type": match[2] ? "application/octet-stream" : type!,
      "Cache-Control": "no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      ...(match[2]
        ? {
            "Content-Disposition": "attachment",
            "Content-Security-Policy": "sandbox; default-src 'none'",
          }
        : {}),
    };
    if (request.method === "HEAD") {
      await media.body?.cancel();
      return new Response(null, {
        headers,
      });
    }
    return new Response(media.body, {
      headers,
    });
  } catch {
    return fail(503);
  }
}
