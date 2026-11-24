// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("../services/connection", () => ({ API_ROOT: "https://api.example.test/api" }));
import { updatePublicMetadata } from "./publicMetadata";
let cleanup: (() => void)[] = [];
beforeEach(() => {
  document.head.innerHTML = '<title>Foundry</title><link rel="icon" href="/approved-icon.svg">';
  vi.stubGlobal("fetch", vi.fn());
  // Page details are read at idle time; here the browser is idle at once.
  vi.stubGlobal("requestIdleCallback", (run: () => void) => window.setTimeout(run, 0));
  vi.stubGlobal("cancelIdleCallback", (id: number) => window.clearTimeout(id));
});
afterEach(() => {
  cleanup.forEach(fn => fn());
  cleanup = [];
  vi.unstubAllGlobals();
});
it("preserves authorized initial metadata and never changes application title or favicon", () => {
  document.head.insertAdjacentHTML(
    "beforeend",
    '<meta name="description" data-foundry-path="/people/public" data-foundry-public="true" content="Actual published profile">'
  );
  cleanup.push(updatePublicMetadata("/people/public", ""));
  expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
    "Actual published profile"
  );
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://joinfoundry.xyz/people/public"
  );
  expect(document.title).toBe("Foundry");
  expect(document.querySelector('link[rel="icon"]')?.getAttribute("href")).toBe(
    "/approved-icon.svg"
  );
  expect(fetch).not.toHaveBeenCalled();
});
it("does not let late public metadata overwrite a subsequent private destination", async () => {
  let resolve!: (value: Response) => void;
  vi.mocked(fetch).mockImplementationOnce(
    () =>
      new Promise<Response>(done => {
        resolve = done;
      })
  );
  const cancel = updatePublicMetadata("/people/public", "");
  await vi.waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      "https://api.example.test/api/discovery/page?path=%2Fpeople%2Fpublic",
      expect.objectContaining({ credentials: "omit", cache: "no-store" })
    )
  );
  cancel();
  cleanup.push(updatePublicMetadata("/workspace/account", ""));
  resolve(
    new Response(
      JSON.stringify({ path: "/people/public", title: "Old", description: "Stale profile" }),
      { headers: { "Content-Type": "application/json" } }
    )
  );
  await Promise.resolve();
  await Promise.resolve();
  expect(document.head.querySelector('meta[name="description"]')?.getAttribute("content")).not.toBe(
    "Stale profile"
  );
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
    "noindex, nofollow"
  );
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://joinfoundry.xyz/workspace/account"
  );
});
it("keeps a plain listing page in its canonical and drops filters from it", async () => {
  vi.mocked(fetch).mockResolvedValue(new Response("{}", { status: 404 }));
  cleanup.push(updatePublicMetadata("/projects", "?page=2"));
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://joinfoundry.xyz/projects?page=2"
  );
  cleanup.push(updatePublicMetadata("/projects", "?q=search"));
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://joinfoundry.xyz/projects"
  );
  expect(document.head.querySelector('meta[name="robots"]')?.getAttribute("content")).toBe(
    "noindex, nofollow"
  );
});
it("canonicalizes an authorized store handle without accepting arbitrary redirects", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(
      JSON.stringify({ path: "/stores/store-id", title: "Store", description: "Public products" }),
      { headers: { "Content-Type": "application/json" } }
    )
  );
  cleanup.push(updatePublicMetadata("/stores/public_handle", ""));
  await vi.waitFor(() =>
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      "https://joinfoundry.xyz/stores/store-id"
    )
  );
  cleanup.push(updatePublicMetadata("/stores/public_handle", ""));
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://joinfoundry.xyz/stores/store-id"
  );
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(
      JSON.stringify({ path: "https://evil.example/", title: "Wrong", description: "Wrong" }),
      { headers: { "Content-Type": "application/json" } }
    )
  );
  cleanup.push(updatePublicMetadata("/stores/another_handle", ""));
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
  await Promise.resolve();
  await Promise.resolve();
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://joinfoundry.xyz/stores/another_handle"
  );
});
