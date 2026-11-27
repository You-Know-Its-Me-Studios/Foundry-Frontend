// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  productRelated: vi.fn(),
  courseRelated: vi.fn(),
  packagePreviews: vi.fn(),
  packageContents: vi.fn(),
  graduate: vi.fn(),
  setGraduate: vi.fn(),
  library: vi.fn()
}));
vi.mock("../services/trust", () => ({ trustApi: mocks }));
vi.mock("../services/marketplace", () => ({ marketplaceServices: { library: mocks.library } }));
vi.mock("../app/state", () => ({
  usePerson: () => ({ id: "me" }),
  useTask: () => ({
    pending: false,
    error: undefined,
    run: async (task: () => Promise<unknown>) => task()
  })
}));
vi.mock("../app/expansion", async () => {
  const { useCallback, useEffect, useState } = await import("react");
  return {
    useExpansion: <T,>(
      _key: string,
      load: () => Promise<T>,
      options: { enabled?: boolean } = {}
    ) => {
      const [data, setData] = useState<T>();
      const refresh = useCallback(() => load().then(setData), [load]);
      useEffect(() => {
        if (options.enabled !== false) void load().then(setData);
        // Reloads when a lazy section is opened.
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }, [options.enabled]);
      return { data, error: undefined, loading: !data, refresh };
    }
  };
});
vi.mock("./ui", () => ({ ErrorBox: () => null }));
vi.mock("./MarketplaceUI", () => ({ marketFileSize: (bytes: number) => `${bytes} B` }));
import { BuiltWithEditor, CourseGraduates, UsedInProjects, WhatsInside } from "./MarketTrust";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const render = (node: React.ReactNode) =>
  act(async () => root.render(<MemoryRouter>{node}</MemoryRouter>));
const button = (label: string) =>
  [...host.querySelectorAll("button")].find(item => item.textContent === label);

it("counts the published projects that use a product", async () => {
  mocks.productRelated.mockResolvedValue({
    courses: [],
    projects: { total: 2, items: [{ id: "p1", name: "Night Signal", tagline: "A radio mystery." }] }
  });
  await render(<UsedInProjects productId="product" />);
  expect(host.querySelector("h2")?.textContent).toBe("Used in 2 Published Foundry Projects");
  expect(host.querySelector('a[href="/projects/p1"]')?.textContent).toBe("Night Signal");
});

it("shows a package's file types, then its files and README on request", async () => {
  const preview = {
    fileId: "f1",
    name: "kit.zip",
    platform: "Windows",
    size: 10,
    version: "1.0",
    generatedAt: "",
    fileCount: 2,
    totalSize: 30,
    extensions: [{ extension: "gd", files: 1, size: 10 }],
    otherExtensions: 0,
    readme: { path: "README.md", truncated: false }
  };
  mocks.packagePreviews.mockResolvedValue({ packages: [preview] });
  mocks.packageContents.mockResolvedValue({
    ...preview,
    readme: { ...preview.readme, text: "# Kit" },
    entries: [{ path: "scripts/player.gd", size: 10, kind: "text" }]
  });
  await render(<WhatsInside productId="product" />);
  const pill = host.querySelector('[aria-label="File Types"] li');
  expect(pill?.textContent).toBe(".gd1");
  expect(mocks.packageContents).not.toHaveBeenCalled();
  const inspect = button("Inspect Files & README")!;
  expect(inspect.getAttribute("aria-expanded")).toBe("false");
  await act(async () => inspect.click());
  expect(mocks.packageContents).toHaveBeenCalledWith("product", "f1");
  expect(host.textContent).toContain("# Kit");
  expect(host.textContent).toContain("scripts/player.gd");
  const hide = button("Hide Contents")!;
  expect(hide.getAttribute("aria-expanded")).toBe("true");
  await act(async () => hide.click());
  expect(host.textContent).not.toContain("scripts/player.gd");
  expect(button("Inspect Files & README")).toBeTruthy();
});

it("offers only published, non-sample products for Built With", async () => {
  const product = (id: string, title: string, extra: object = {}) => ({ product: { id, title, state: "published", ...extra } });
  mocks.library.mockResolvedValue({
    items: [
      product("live", "Night Kit"),
      product("sample", "Sample Kit", { demo: true }),
      product("delisted", "Old Kit", { state: "removed" })
    ]
  });
  await render(<BuiltWithEditor value={[]} onChange={() => {}} />);
  expect([...host.querySelectorAll("label")].map(label => label.textContent)).toEqual(["Night Kit"]);
});

it("lets a graduate opt in to the course page listing", async () => {
  mocks.courseRelated.mockResolvedValue({ products: [], graduates: { total: 0, items: [] } });
  mocks.graduate.mockResolvedValue({ completed: true, showAsGraduate: false });
  mocks.setGraduate.mockResolvedValue({ showAsGraduate: true });
  await render(<CourseGraduates courseId="course" />);
  expect(host.textContent).toContain("No graduates are listed yet.");
  await act(async () => (host.querySelector('input[type="checkbox"]') as HTMLInputElement).click());
  expect(mocks.setGraduate).toHaveBeenCalledWith("course", true);
});
