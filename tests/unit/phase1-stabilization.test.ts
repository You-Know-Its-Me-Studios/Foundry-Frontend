// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applicationHostRedirect, applicationShell } from "../../worker/application-hosts";
import {
  detectGlintDeviceClass,
  isGlintMobileApp,
  isGlintMobileScreen,
  isGlintTouchDevice,
} from "../../src/glint/surface";

const brandingScript = readFileSync(resolve("public/application-branding.js"), "utf8");

function stubMatchMedia(matchesMap: Record<string, boolean>) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: Boolean(matchesMap[query]),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
      onchange: null,
    })),
  );
}

describe("Phase 1 stabilization checks", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    delete (window as Window & { __FOUNDRY_MOBILE_APP__?: boolean }).__FOUNDRY_MOBILE_APP__;
  });

  it("permanently redirects legacy alloy/glint subdomains to joinfoundry.xyz/alloy/* and /glint/* while keeping joinfoundry.xyz paths and static assets intact", () => {
    // Unified single-domain paths on joinfoundry.xyz must NOT redirect away.
    expect(applicationHostRedirect(new Request("https://joinfoundry.xyz/glint"))).toBeUndefined();
    expect(
      applicationHostRedirect(new Request("https://joinfoundry.xyz/glint/games/voltbreach?mode=demo")),
    ).toBeUndefined();
    expect(applicationHostRedirect(new Request("https://joinfoundry.xyz/alloy"))).toBeUndefined();
    expect(
      applicationHostRedirect(new Request("https://joinfoundry.xyz/alloy/pulse?tag=shipped")),
    ).toBeUndefined();

    // Legacy glint.joinfoundry.xyz redirects 308 -> joinfoundry.xyz/glint/*.
    const glintRoot = applicationHostRedirect(new Request("https://glint.joinfoundry.xyz/"));
    expect(glintRoot?.status).toBe(308);
    expect(glintRoot?.headers.get("Location")).toBe("https://joinfoundry.xyz/glint");

    const glintGame = applicationHostRedirect(
      new Request("https://glint.joinfoundry.xyz/games/voltbreach?mode=demo"),
    );
    expect(glintGame?.status).toBe(308);
    expect(glintGame?.headers.get("Location")).toBe(
      "https://joinfoundry.xyz/glint/games/voltbreach?mode=demo",
    );

    const hostPrefixRedirect = applicationHostRedirect(
      new Request("https://glint.joinfoundry.xyz/glint/kids/pair"),
    );
    expect(hostPrefixRedirect?.status).toBe(308);
    expect(hostPrefixRedirect?.headers.get("Location")).toBe(
      "https://joinfoundry.xyz/glint/kids/pair",
    );

    // Retired Glint playtests still redirect 301 to Foundry Testing.
    const retiredPlaytests = applicationHostRedirect(
      new Request("https://glint.joinfoundry.xyz/studio/playtests?target=glint"),
    );
    expect(retiredPlaytests?.status).toBe(301);
    expect(retiredPlaytests?.headers.get("Location")).toBe("https://joinfoundry.xyz/testing?target=glint");

    const retiredLibraryPlaytests = applicationHostRedirect(
      new Request("https://glint.joinfoundry.xyz/library?tab=playtests"),
    );
    expect(retiredLibraryPlaytests?.status).toBe(301);
    expect(retiredLibraryPlaytests?.headers.get("Location")).toBe(
      "https://joinfoundry.xyz/workspace/testing",
    );

    // Legacy alloy.joinfoundry.xyz redirects 308 -> joinfoundry.xyz/alloy/*.
    const alloyRoot = applicationHostRedirect(new Request("https://alloy.joinfoundry.xyz/"));
    expect(alloyRoot?.status).toBe(308);
    expect(alloyRoot?.headers.get("Location")).toBe("https://joinfoundry.xyz/alloy");

    const alloyPulse = applicationHostRedirect(
      new Request("https://alloy.joinfoundry.xyz/pulse?tag=shipped"),
    );
    expect(alloyPulse?.status).toBe(308);
    expect(alloyPulse?.headers.get("Location")).toBe("https://joinfoundry.xyz/alloy/pulse?tag=shipped");

    // Static assets, schemas, and SDK files under glint.joinfoundry.xyz pass through untouched.
    expect(
      applicationHostRedirect(
        new Request("https://glint.joinfoundry.xyz/glint/fonts/dm-sans-latin-400-normal.woff2"),
      ),
    ).toBeUndefined();
    expect(
      applicationHostRedirect(new Request("https://glint.joinfoundry.xyz/glint/favicon.svg?v=glint")),
    ).toBeUndefined();
    expect(
      applicationHostRedirect(new Request("https://glint.joinfoundry.xyz/schemas/glint-manifest-v1.json")),
    ).toBeUndefined();
  });

  it("applies cross-origin isolation headers to /glint/kids/play/:slug on joinfoundry.xyz", async () => {
    const mockAssets = {
      fetch: async () =>
        new Response("<!doctype html><html><head><title>Foundry</title></head><body><div id='root'></div></body></html>", {
          headers: { "Content-Type": "text/html" },
        }),
    } as unknown as Fetcher;

    class PassThroughRewriter {
      on() {
        return this;
      }
      transform(response: Response) {
        return response;
      }
    }
    vi.stubGlobal("HTMLRewriter", PassThroughRewriter);

    const res = await applicationShell(
      new Request("https://joinfoundry.xyz/glint/kids/play/star-garden"),
      mockAssets,
    );
    expect(res?.status).toBe(200);
    expect(res?.headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(res?.headers.get("Cross-Origin-Embedder-Policy")).toBe("require-corp");
    expect(res?.headers.get("X-Robots-Tag")).toBe("noindex, follow");
  });

  it("unifies mobile, tablet, native app, and desktop detection accurately", () => {
    const setTouchPoints = (value: number) =>
      Object.defineProperty(navigator, "maxTouchPoints", { value, configurable: true });

    // 1. Desktop PC narrowed to 900px split-screen stays desktop (fine pointer, desktop UA).
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36",
    );
    setTouchPoints(0);
    stubMatchMedia({ "(max-width: 767px)": false, "(pointer: coarse)": false });
    expect(detectGlintDeviceClass()).toBe("desktop");
    expect(isGlintMobileScreen()).toBe(false);
    expect(isGlintTouchDevice()).toBe(false);
    expect(isGlintMobileApp()).toBe(false);

    // 2. Narrow mobile web viewport (<768px) is mobile even without touch emulation.
    stubMatchMedia({ "(max-width: 767px)": true, "(pointer: coarse)": false });
    expect(detectGlintDeviceClass()).toBe("mobile");
    expect(isGlintMobileScreen()).toBe(true);

    // 3. Landscape iPad Pro (>1024px wide, desktop Safari UA + touch points) is tablet/mobile.
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15",
    );
    setTouchPoints(5);
    stubMatchMedia({ "(max-width: 767px)": false, "(pointer: coarse)": true });
    expect(detectGlintDeviceClass()).toBe("tablet");
    expect(isGlintMobileScreen()).toBe(true);
    expect(isGlintTouchDevice()).toBe(true);

    // 4. Native mobile app bridge is strictly mobile regardless of viewport width.
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("GlintMobile/1.0");
    setTouchPoints(0);
    stubMatchMedia({ "(max-width: 767px)": false, "(pointer: coarse)": false });
    expect(isGlintMobileApp()).toBe(true);
    expect(isGlintMobileScreen()).toBe(true);
  });

  it("brands Glint Kids and Glint Studio, starts new users in light mode, and persists dark mode via cookies", () => {
    stubMatchMedia({ "(prefers-color-scheme: dark)": true });
    document.cookie = "foundry_theme=; Path=/; Max-Age=0";
    document.head.innerHTML = "<title>Foundry</title>";
    window.eval(brandingScript);

    const apply = (
      window as Window & {
        applyApplicationBranding?: (path: string, target?: Document, title?: string) => void;
      }
    ).applyApplicationBranding!;

    // With no saved cookie, new users start in light mode even if OS prefers dark.
    apply("/glint/kids", document);
    expect(document.documentElement.dataset.surface).toBe("kids");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.title).toBe("Glint Kids | Foundry");

    // A dark choice made in Glint Studio is stored in the foundry_theme cookie and carries over to Kids.
    apply("/glint/studio", document);
    expect(document.documentElement.dataset.surface).toBe("glint-studio");
    expect(document.documentElement.dataset.theme).toBe("light");
    window.foundryTheme?.setPreference("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.cookie).toContain("foundry_theme=dark");
    apply("/glint/kids", document);
    expect(document.documentElement.dataset.theme).toBe("dark");
    document.cookie = "foundry_theme=; Path=/; Max-Age=0";
  });
});
