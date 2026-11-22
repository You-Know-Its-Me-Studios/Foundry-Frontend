// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { previewApiUrl } from "./connection";

afterEach(() => vi.unstubAllGlobals());
const at = (href: string) => vi.stubGlobal("location", new URL(href));

it("sends API-host addresses through the dev preview host", () => {
  vi.stubGlobal("window", { location: new URL("https://dev-foundry-frontend.youknowitsmestudios.workers.dev/alloy") });
  expect(previewApiUrl("https://api.joinfoundry.xyz/api/media/m1/image/original?app=alloy")).toBe(
    "https://dev-foundry-frontend.youknowitsmestudios.workers.dev/api/media/m1/image/original?app=alloy"
  );
  expect(previewApiUrl("https://cdn.example.test/file.png")).toBe("https://cdn.example.test/file.png");
});

it("leaves addresses unchanged on every other host", () => {
  at("https://joinfoundry.xyz/");
  vi.stubGlobal("window", { location: new URL("https://joinfoundry.xyz/") });
  expect(previewApiUrl("https://api.joinfoundry.xyz/api/media/m1/content?app=foundry")).toBe(
    "https://api.joinfoundry.xyz/api/media/m1/content?app=foundry"
  );
});
