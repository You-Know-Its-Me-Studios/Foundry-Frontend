import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import worker from "../../delivery-worker/index";

const secret = "cd".repeat(32),
  origin = "https://joinfoundry.xyz";

/** A small ZIP: stored or deflated files, then the list of files, then the end record. */
function zip(files: { name: string; data: string; compress?: boolean }[]) {
  const chunks: Buffer[] = [],
    central: Buffer[] = [];
  let offset = 0;
  for (const file of files) {
    const name = Buffer.from(file.name),
      plain = Buffer.from(file.data),
      data = file.compress ? deflateRawSync(plain) : plain;
    // An extra field on the local header only, as real archivers write.
    const extra = Buffer.from([0x55, 0x54, 0x01, 0x00, 0x00]);
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(file.compress ? 8 : 0, 8);
    header.writeUInt32LE(data.length, 18);
    header.writeUInt32LE(plain.length, 22);
    header.writeUInt16LE(name.length, 26);
    header.writeUInt16LE(extra.length, 28);
    chunks.push(header, name, extra, data);
    const row = Buffer.alloc(46);
    row.writeUInt32LE(0x02014b50, 0);
    row.writeUInt16LE(file.compress ? 8 : 0, 10);
    row.writeUInt32LE(data.length, 20);
    row.writeUInt32LE(plain.length, 24);
    row.writeUInt16LE(name.length, 28);
    row.writeUInt32LE(offset, 42);
    central.push(row, name);
    offset += header.length + name.length + extra.length + data.length;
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
  { name: "index.html", data: "<!doctype html><title>Prototype</title>" },
  { name: "Build/game.js", data: "console.log('play');".repeat(200), compress: true }
]);
function token(changes = {}) {
  const body = Buffer.from(
    JSON.stringify({
      v: 1,
      scope: "alloy-build",
      id: "grant",
      key: "members/person-1/media-1",
      size: archive.length,
      exp: Math.floor(Date.now() / 1000) + 300,
      origin,
      ...changes
    })
  ).toString("base64url");
  return body + "." + createHmac("sha256", secret).update(body).digest("base64url");
}
function slice(range: { suffix?: number; offset?: number; length?: number }) {
  const bytes =
    range.suffix !== undefined
      ? archive.subarray(archive.length - range.suffix)
      : archive.subarray(range.offset, range.offset! + range.length!);
  return {
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    body: new Response(bytes).body
  };
}
const env: any = {
  DELIVERY_SECRET: secret,
  API_URL: "https://api.joinfoundry.xyz",
  LIVE_ORIGIN: origin,
  ALLOWED_ORIGINS: `${origin},https://alloy.joinfoundry.xyz`,
  UPLOADS: {
    head: vi.fn(async (key: string) =>
      key === "members/person-1/media-1" ? { size: archive.length, etag: "v1" } : null
    ),
    get: vi.fn(async (_key: string, options: { range: object }) => slice(options.range))
  }
};
const context: any = { waitUntil: vi.fn() };
const play = (path: string, grant = token(), placement = "play") =>
  worker.fetch(new Request(`https://delivery.test/${placement}/${grant}/${path}`), env, context);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("Playing a Workbench Build", () => {
  it("serves stored and compressed files out of the ZIP without calling the backend", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const page = await play("index.html");
    expect(page.status).toBe(200);
    expect(await page.text()).toBe("<!doctype html><title>Prototype</title>");
    expect(page.headers.get("Content-Type")).toBe("text/html");
    expect(page.headers.get("Content-Security-Policy")).toContain(
      `frame-ancestors ${origin} https://alloy.joinfoundry.xyz`
    );
    const script = await play("Build/game.js");
    expect(script.headers.get("Content-Type")).toBe("text/javascript; charset=utf-8");
    expect(await script.text()).toBe("console.log('play');".repeat(200));
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("answers 404 for a file that is not in the build", async () => {
    expect((await play("Build/missing.js")).status).toBe(404);
    expect((await play("notes.exe")).status).toBe(404);
  });
  it("refuses a download of the ZIP, another storage area and a changed link", async () => {
    expect((await play("index.html", token(), "download")).status).toBe(403);
    expect((await play("index.html", token({ key: "marketplace/quarantine/file" }))).status).toBe(
      403
    );
    expect((await play("index.html", token({ origin: "https://example.test" }))).status).toBe(403);
    const [body, signature] = token().split(".");
    // Change the signature's first character: the last one carries padding bits, so some
    // replacements of it decode to the same signature.
    const tampered = `${body}.${signature[0] === "A" ? "B" : "A"}${signature.slice(1)}`;
    expect((await play("index.html", tampered)).status).toBe(403);
    expect((await play("index.html", token({ exp: 1 }))).status).toBe(403);
  });
});
