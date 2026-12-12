import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { brotliCompressSync, brotliDecompressSync, deflateRawSync } from "node:zlib";
import appWorker from "../../worker/index";
import deliveryWorker from "../../delivery-worker/index";

const secret = "ab".repeat(32);
const glintOrigin = "https://glint.joinfoundry.xyz";
const hash = "a".repeat(24);

function zip(files: { name: string; data: string | Buffer; compress?: boolean }[]) {
  const chunks: Buffer[] = [],
    central: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name),
      plain = Buffer.isBuffer(file.data) ? file.data : Buffer.from(file.data),
      data = file.compress ? deflateRawSync(plain) : plain;
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(file.compress ? 8 : 0, 8);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(plain.length, 22);
    header.writeUInt16LE(name.length, 26);
    chunks.push(header, name, data);
    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50, 0);
    row.writeUInt16LE(file.compress ? 8 : 0, 10);
    row.writeUInt32LE(data.length, 20);
    row.writeUInt32LE(plain.length, 24);
    row.writeUInt16LE(name.length, 28);
    row.writeUInt32LE(offset, 42);
    central.push(row, name);
    offset += header.length + name.length + data.length;
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, directory, end]);
}

const archive = zip([
  { name: "index.html", data: "<!doctype html><head></head><body>Game</body>" },
  { name: "shaders/water.glsl", data: "void main() {}", compress: true },
  { name: "sprites/hero.atlas", data: "hero.png" },
  { name: "__MACOSX/._index.html", data: "junk" },
  { name: ".DS_Store", data: "junk" },
]);

function launchToken() {
  const body = Buffer.from(
    JSON.stringify({
      v: 1,
      scope: "glint-launch",
      id: "launch-1",
      slug: "neon-drift",
      key: "marketplace/games/neon-drift.zip",
      hash,
      entry: "index.html",
      advanced: false,
      exp: Math.floor(Date.now() / 1000) + 300,
      origin: glintOrigin,
    }),
  ).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

function slice(range: { suffix?: number; offset?: number; length?: number }) {
  const bytes =
    range.suffix !== undefined
      ? archive.subarray(archive.length - range.suffix)
      : archive.subarray(range.offset, range.offset! + range.length!);
  return {
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    body: new Response(bytes).body,
  };
}

const deliveryEnv: any = {
  DELIVERY_SECRET: secret,
  API_URL: "https://api.joinfoundry.xyz",
  LIVE_ORIGIN: "https://joinfoundry.xyz",
  ALLOWED_ORIGINS: `https://joinfoundry.xyz,${glintOrigin}`,
  GAMES_HOST: "games.joinfoundry.xyz",
  UPLOADS: {
    head: vi.fn(async (key: string) =>
      key === "marketplace/games/neon-drift.zip" ? { size: archive.length, etag: "v1" } : null,
    ),
    get: vi.fn(async (_key: string, options: { range: object }) => slice(options.range)),
  },
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("Glint edge & delivery fixes", () => {
  it("allows framing https://games.joinfoundry.xyz in the frontend Worker CSP and sets COOP/COEP on the full-screen player", async () => {
    class MockRewriter {
      on() { return this; }
      transform(res: Response) { return res; }
    }
    vi.stubGlobal("HTMLRewriter", MockRewriter);
    try {
      const env: any = {
        ASSETS: {
          fetch: vi.fn(async () => new Response("<!doctype html><title>Foundry</title>", { headers: { "Content-Type": "text/html" } })),
        },
      };
      const page = await appWorker.fetch(new Request("https://joinfoundry.xyz/glint/games/neon-drift"), env, { waitUntil: vi.fn() } as any);
      expect(page.status).toBe(200);
      const csp = page.headers.get("Content-Security-Policy") || "";
      const frameSrc = csp.split(";").find(part => part.trim().startsWith("frame-src")) || "";
      expect(frameSrc).toContain("https://games.joinfoundry.xyz");

      const full = await appWorker.fetch(new Request("https://joinfoundry.xyz/glint/games/neon-drift/play"), env, { waitUntil: vi.fn() } as any);
      expect(full.status).toBe(200);
      expect(full.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
      expect(full.headers.get("Cross-Origin-Embedder-Policy")).toBe("require-corp");

      const stdTab = await appWorker.fetch(new Request("https://joinfoundry.xyz/glint/games/neon-drift/play?mode=game&isolated=0"), env, { waitUntil: vi.fn() } as any);
      expect(stdTab.status).toBe(200);
      expect(stdTab.headers.get("Cross-Origin-Opener-Policy")).toBeNull();
      expect(stdTab.headers.get("Cross-Origin-Embedder-Policy")).toBeNull();

      // Legacy glint.joinfoundry.xyz permanently redirects to unified joinfoundry.xyz/glint/*.
      const legacy = await appWorker.fetch(new Request(`${glintOrigin}/games/neon-drift`), env, { waitUntil: vi.fn() } as any);
      expect(legacy.status).toBe(308);
      expect(legacy.headers.get("Location")).toBe("https://joinfoundry.xyz/glint/games/neon-drift");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("serves expanded Glint game assets with private immutable caching and ignores OS archive junk", async () => {
    const token = launchToken();
    const cookie = `__Secure-glint=${token}`;
    const ctx: any = { waitUntil: vi.fn() };

    const shader = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/shaders/water.glsl`, { headers: { Cookie: cookie } }),
      deliveryEnv,
      ctx,
    );
    expect(shader.status).toBe(200);
    expect(shader.headers.get("Content-Type")).toBe("text/plain");
    expect(shader.headers.get("Cache-Control")).toBe("private, max-age=31536000, immutable, no-transform");
    expect(await shader.text()).toBe("void main() {}");

    const atlas = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/sprites/hero.atlas`, { headers: { Cookie: cookie } }),
      deliveryEnv,
      ctx,
    );
    expect(atlas.status).toBe(200);
    expect(await atlas.text()).toBe("hero.png");

    const junk = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/__MACOSX/._index.html`, { headers: { Cookie: cookie } }),
      deliveryEnv,
      ctx,
    );
    expect(junk.status).toBe(404);
  });

  it("serves Brotli-11 repackaged entries with Content-Encoding: br and hides .glint-br.json", async () => {
    const rawJs = "export const game = " + JSON.stringify("hello-glint-".repeat(120)) + ";";
    const brJs = brotliCompressSync(Buffer.from(rawJs, "utf8"));
    const brArchive = zip([
      { name: "index.html", data: "<!doctype html><head></head><body>Game</body>" },
      { name: "assets/game.js", data: brJs },
      { name: ".glint-br.json", data: JSON.stringify({ v: 1, br: ["assets/game.js"] }) },
    ]);
    const brEnv: any = {
      ...deliveryEnv,
      UPLOADS: {
        head: vi.fn(async () => ({ size: brArchive.length, etag: "v2-br" })),
        get: vi.fn(async (_key: string, options: { range: { suffix?: number; offset?: number; length?: number } }) => {
          const bytes =
            options.range.suffix !== undefined
              ? brArchive.subarray(brArchive.length - options.range.suffix)
              : brArchive.subarray(options.range.offset, options.range.offset! + options.range.length!);
          return {
            arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
            body: new Response(bytes).body,
          };
        }),
      },
    };
    const token = launchToken();
    const cookie = `__Secure-glint=${token}`;
    const ctx: any = { waitUntil: vi.fn() };

    const jsRes = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/assets/game.js`, { headers: { Cookie: cookie } }),
      brEnv,
      ctx,
    );
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers.get("Content-Type")).toBe("text/javascript; charset=utf-8");
    expect(jsRes.headers.get("Content-Encoding")).toBe("br");
    const bodyBuf = Buffer.from(await jsRes.arrayBuffer());
    expect(brotliDecompressSync(bodyBuf).toString("utf8")).toBe(rawJs);

    const hidden = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/.glint-br.json`, { headers: { Cookie: cookie } }),
      brEnv,
      ctx,
    );
    expect(hidden.status).toBe(404);

    // Public Brotli-11 assets must never be written to caches.default (which drops encodeBody: "manual"
    // and strips Content-Encoding: br on HIT), while uncompressed public assets may still be cached.
    const pubPayload = Buffer.from(JSON.stringify({
      v: 1,
      scope: "glint-launch",
      id: "launch-pub",
      slug: "neon-drift",
      key: "marketplace/game/pub.zip",
      hash,
      entry: "index.html",
      advanced: false,
      public: true,
      origin: glintOrigin,
      exp: Math.floor(Date.now() / 1000) + 300,
    })).toString("base64url");
    const pubToken = `${pubPayload}.${createHmac("sha256", secret).update(pubPayload).digest("base64url")}`;
    const pubCookie = `__Secure-glint=${pubToken}`;
    const putMock = vi.fn(async () => undefined);
    const matchMock = vi.fn(async () => undefined);
    const prevCaches = (globalThis as any).caches;
    (globalThis as any).caches = { default: { match: matchMock, put: putMock } };
    try {
      const pubBr = await deliveryWorker.fetch(
        new Request(`https://games.joinfoundry.xyz/neon-drift/r2/b/${hash}/assets/game.js`, { headers: { Cookie: pubCookie } }),
        brEnv,
        ctx,
      );
      expect(pubBr.status).toBe(200);
      expect(pubBr.headers.get("Content-Encoding")).toBe("br");
      expect(putMock).not.toHaveBeenCalled();
      expect(matchMock).not.toHaveBeenCalled();
    } finally {
      (globalThis as any).caches = prevCaches;
    }
  });

  it("serves Glint SDK /llms.txt and passes through /schemas/ and /sdk/ on glint.joinfoundry.xyz", async () => {
    const assetFetch = vi.fn(async (req: Request) => new Response(`static:${new URL(req.url).pathname}`, { status: 200 }));
    const env: any = { ASSETS: { fetch: assetFetch } };
    for (const path of ["/schemas/glint-manifest-v1.json", "/sdk/glint.js"]) {
      const res = await appWorker.fetch(new Request(`${glintOrigin}${path}`), env, { waitUntil: vi.fn() } as any);
      expect(res.status).toBe(200);
      expect(await res.text()).toBe(`static:${path}`);
    }
    const llms = await appWorker.fetch(new Request(`${glintOrigin}/llms.txt`), env, { waitUntil: vi.fn() } as any);
    expect(llms.status).toBe(200);
    const body = await llms.text();
    expect(body).toContain("Glint SDK");
    expect(body).toContain("https://joinfoundry.xyz/glint");
    expect(body).toContain("https://api.joinfoundry.xyz/mcp/public");

    const unifiedLlms = await appWorker.fetch(new Request("https://joinfoundry.xyz/glint/llms.txt"), env, { waitUntil: vi.fn() } as any);
    expect(unifiedLlms.status).toBe(200);
    expect(await unifiedLlms.text()).toContain("https://joinfoundry.xyz/glint/studio");
  });

  it("supports HTTP 206 byte ranges on stored assets, worker-src self CSP, X-Robots-Tag noindex, and HEAD Content-Length", async () => {
    const token = launchToken();
    const cookie = `__Secure-glint=${token}`;
    const ctx: any = { waitUntil: vi.fn() };

    const partial = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/sprites/hero.atlas`, {
        headers: { Cookie: cookie, Range: "bytes=0-3" },
      }),
      deliveryEnv,
      ctx,
    );
    expect(partial.status).toBe(206);
    expect(partial.headers.get("Accept-Ranges")).toBe("bytes");
    expect(partial.headers.get("Content-Range")).toBe("bytes 0-3/8");
    expect(partial.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(partial.headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
    expect(partial.headers.get("Content-Security-Policy")).toContain("worker-src 'self' blob:");
    expect(partial.headers.get("Content-Security-Policy")).toContain("connect-src 'self' blob: data:");
    expect(await partial.text()).toBe("hero");

    const oob = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/sprites/hero.atlas`, {
        headers: { Cookie: cookie, Range: "bytes=999-1000" },
      }),
      deliveryEnv,
      ctx,
    );
    expect(oob.status).toBe(416);

    const headRes = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/sprites/hero.atlas`, {
        method: "HEAD",
        headers: { Cookie: cookie },
      }),
      deliveryEnv,
      ctx,
    );
    expect(headRes.status).toBe(200);
    expect(headRes.headers.get("Content-Length")).toBe("8");
  });

  it("supports legacy play-launch tokens and pre-rename .foundry-play-br.json archives", async () => {
    const rawJs = "console.log('legacy-play-archive');";
    const legacyArchive = zip([
      { name: "index.html", data: "<!doctype html><html><body>legacy</body></html>" },
      { name: "assets/game.js", data: brotliCompressSync(Buffer.from(rawJs)) },
      { name: ".foundry-play-br.json", data: JSON.stringify({ v: 1, br: ["assets/game.js"] }) },
    ]);
    const legacyEnv: any = {
      ...deliveryEnv,
      UPLOADS: {
        head: vi.fn(async () => ({ size: legacyArchive.length, etag: "v1-legacy-br" })),
        get: vi.fn(async (_key: string, options: { range: { suffix?: number; offset?: number; length?: number } }) => {
          const bytes =
            options.range.suffix !== undefined
              ? legacyArchive.subarray(legacyArchive.length - options.range.suffix)
              : legacyArchive.subarray(options.range.offset, options.range.offset! + options.range.length!);
          return {
            arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
            body: new Response(bytes).body,
          };
        }),
      },
    };
    const payload = Buffer.from(JSON.stringify({
      v: 1,
      scope: "play-launch",
      id: "legacy-1",
      slug: "neon-drift",
      key: "marketplace/game/legacy.zip",
      hash,
      entry: "index.html",
      advanced: false,
      origin: glintOrigin,
      exp: Math.floor(Date.now() / 1000) + 300,
    })).toString("base64url");
    const token = `${payload}.${createHmac("sha256", secret).update(payload).digest("base64url")}`;
    const ctx: any = { waitUntil: vi.fn() };

    const launchRes = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/launch?t=${encodeURIComponent(token)}`),
      legacyEnv,
      ctx,
    );
    expect(launchRes.status).toBe(302);

    const jsRes = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/assets/game.js`, {
        headers: { Cookie: `__Secure-glint=${token}` },
      }),
      legacyEnv,
      ctx,
    );
    expect(jsRes.status).toBe(200);
    expect(jsRes.headers.get("Content-Encoding")).toBe("br");
    expect(brotliDecompressSync(Buffer.from(await jsRes.arrayBuffer())).toString("utf8")).toBe(rawJs);

    const hidden = await deliveryWorker.fetch(
      new Request(`https://games.joinfoundry.xyz/neon-drift/b/${hash}/.foundry-play-br.json`, {
        headers: { Cookie: `__Secure-glint=${token}` },
      }),
      legacyEnv,
      ctx,
    );
    expect(hidden.status).toBe(404);
  });
});
