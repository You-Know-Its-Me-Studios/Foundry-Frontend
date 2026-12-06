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

  it("redirects joinfoundry.xyz/glint/* to glint.joinfoundry.xyz/* while preserving static /glint/ assets", () => {
    const rootRedirect = applicationHostRedirect(new Request("https://joinfoundry.xyz/glint"));
    expect(rootRedirect?.status).toBe(308);
    expect(rootRedirect?.headers.get("Location")).toBe("https://glint.joinfoundry.xyz/");

    const gameRedirect = applicationHostRedirect(
      new Request("https://joinfoundry.xyz/glint/games/voltbreach?mode=demo"),
    );
    expect(gameRedirect?.status).toBe(308);
    expect(gameRedirect?.headers.get("Location")).toBe(
      "https://glint.joinfoundry.xyz/games/voltbreach?mode=demo",
    );

    const hostPrefixRedirect = applicationHostRedirect(
      new Request("https://glint.joinfoundry.xyz/glint/kids/pair"),
    );
    expect(hostPrefixRedirect?.status).toBe(308);
    expect(hostPrefixRedirect?.headers.get("Location")).toBe(
      "https://glint.joinfoundry.xyz/kids/pair",
    );

    // Static fonts and favicons under /glint/ must never be redirected.
    expect(
      applicationHostRedirect(
        new Request("https://glint.joinfoundry.xyz/glint/fonts/dm-sans-latin-400-normal.woff2"),
      ),
    ).toBeUndefined();
    expect(
      applicationHostRedirect(new Request("https://glint.joinfoundry.xyz/glint/favicon.svg?v=glint")),
    ).toBeUndefined();
  });

  it("applies cross-origin isolation headers to /kids/play/:slug as well as /games/:slug/play", async () => {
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
      new Request("https://glint.joinfoundry.xyz/kids/play/star-garden"),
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

  it("brands Glint Kids and Glint Studio and keeps one theme choice for both", () => {
    stubMatchMedia({ "(prefers-color-scheme: dark)": true });
    document.head.innerHTML = "<title>Foundry</title>";
    window.eval(brandingScript);

    const apply = (
      window as Window & {
        applyApplicationBranding?: (path: string, target?: Document, title?: string) => void;
      }
    ).applyApplicationBranding!;

    // With no saved choice, Kids follows the device like every other surface.
    apply("/glint/kids", document);
    expect(document.documentElement.dataset.surface).toBe("kids");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.title).toBe("Glint Kids");

    // A choice made in Glint Studio is stored once (foundry-theme) and carries over to Kids.
    apply("/glint/studio", document);
    expect(document.documentElement.dataset.surface).toBe("glint-studio");
    expect(document.documentElement.dataset.theme).toBe("dark");
    window.foundryTheme?.setPreference("light");
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("foundry-theme")).toBe("light");
    apply("/glint/kids", document);
    expect(document.documentElement.dataset.theme).toBe("light");
    document.cookie = "foundry_theme=; Path=/; Max-Age=0";
  });
});
