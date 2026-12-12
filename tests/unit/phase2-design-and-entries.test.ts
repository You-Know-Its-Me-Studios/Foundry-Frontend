import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applicationShell } from "../../worker/application-hosts";

const root = path.resolve(import.meta.dirname, "../..");

class FakeElement {
  attrs: Record<string, string>;
  innerContent = "";
  appended = "";
  removed = false;
  constructor(readonly tag: string, attrs: Record<string, string> = {}) {
    this.attrs = { ...attrs };
  }
  setAttribute(name: string, value: string) {
    this.attrs[name] = value;
  }
  setInnerContent(value: string) {
    this.innerContent = value;
  }
  remove() {
    this.removed = true;
  }
  append(markup: string) {
    this.appended += markup;
  }
}

class FakeHTMLRewriter {
  private readonly handlers: { selector: string; handler: { element?: (el: FakeElement) => void } }[] = [];
  on(selector: string, handler: { element?: (el: FakeElement) => void }) {
    this.handlers.push({ selector, handler });
    return this;
  }
  transform(response: Response): Response {
    const htmlEl = new FakeElement("html");
    const titleEl = new FakeElement("title");
    const canonicalEl = new FakeElement("link", { rel: "canonical", href: "" });
    const headEl = new FakeElement("head");
    for (const { selector, handler } of this.handlers) {
      if (selector === "html") handler.element?.(htmlEl);
      else if (selector === "title") handler.element?.(titleEl);
      else if (selector === 'link[rel="canonical"]') handler.element?.(canonicalEl);
      else if (selector === "head") handler.element?.(headEl);
    }
    return new Response(
      `<!doctype html><html><head><title>${titleEl.innerContent}</title><link rel="canonical" href="${canonicalEl.attrs.href}" />${headEl.appended}</head><body></body></html>`,
      { status: response.status, headers: response.headers },
    );
  }
}

describe("Phase 2: 3-entry Vite build split and unified design system", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("routes unified joinfoundry.xyz/alloy/* and /glint/* to /index.html while keeping legacy entries intact", async () => {
    vi.stubGlobal("HTMLRewriter", FakeHTMLRewriter);
    const fetchedPaths: string[] = [];
    const assets = {
      fetch: vi.fn(async (req: Request) => {
        fetchedPaths.push(new URL(req.url).pathname);
        return new Response("<!doctype html><html><head><title>App</title></head><body></body></html>", {
          headers: { "Content-Type": "text/html" },
        });
      }),
    } as unknown as Fetcher;

    const unifiedAlloy = await applicationShell(new Request("https://joinfoundry.xyz/alloy/dashboard"), assets);
    expect(unifiedAlloy?.status).toBe(200);
    expect(fetchedPaths.at(-1)).toBe("/index.html");

    const unifiedGlint = await applicationShell(new Request("https://joinfoundry.xyz/glint/games"), assets);
    expect(unifiedGlint?.status).toBe(200);
    expect(fetchedPaths.at(-1)).toBe("/index.html");
    const unifiedGlintHtml = await unifiedGlint!.text();
    expect(unifiedGlintHtml).not.toContain("/glint/fonts/");

    const legacyAlloy = await applicationShell(new Request("https://alloy.joinfoundry.xyz/dashboard"), assets);
    expect(legacyAlloy?.status).toBe(200);
    expect(fetchedPaths.at(-1)).toBe("/alloy.html");

    const legacyGlint = await applicationShell(new Request("https://glint.joinfoundry.xyz/games"), assets);
    expect(legacyGlint?.status).toBe(200);
    expect(fetchedPaths.at(-1)).toBe("/glint.html");
  });

  it("defines the unified 3-font contract and retires legacy sketch/bento tokens and /glint/fonts/", () => {
    const tokens = fs.readFileSync(path.join(root, "src/styles/tokens.css"), "utf8");
    expect(tokens).not.toContain("Nunito");
    expect(tokens).toContain('"IBM Plex Sans"');
    expect(tokens).toContain('"IBM Plex Sans Condensed"');
    expect(tokens).toContain('"IBM Plex Mono"');
    expect(tokens).toContain("--ground: #f0f0ec");
    expect(tokens).toContain("--ground: #141818");

    const glintBrand = fs.readFileSync(path.join(root, "src/glint/brand.css"), "utf8");
    expect(glintBrand).not.toContain("/glint/fonts/");
    expect(glintBrand).not.toContain("@font-face");
    expect(glintBrand).not.toContain("#0a1224");
    expect(glintBrand).not.toContain("#101520");

    const brandingScript = fs.readFileSync(path.join(root, "public/application-branding.js"), "utf8");
    expect(brandingScript).toContain('const grounds = ["#f0f0ec", "#141818"]');

    expect(fs.existsSync(path.join(root, "public/glint/fonts"))).toBe(false);

    const uiPrimitives = fs.readFileSync(path.join(root, "src/styles/ui-primitives.css"), "utf8");
    expect(uiPrimitives).not.toContain("--bento-");

    for (const htmlFile of ["index.html", "alloy.html", "glint.html"]) {
      const html = fs.readFileSync(path.join(root, htmlFile), "utf8");
      expect(html).not.toContain("Source Sans 3");
      expect(html).not.toContain("/glint/fonts/");
      expect(html).toContain("ibm-plex-sans");
      expect(html).toContain("ibm-plex-sans-condensed");
      expect(html).not.toContain("nunito");
    }
  });
});
