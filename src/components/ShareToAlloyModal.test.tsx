// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { FoundryEmbed } from "../alloy/homeApi";

const mocks = vi.hoisted(() => ({ create: vi.fn(), attachables: vi.fn() }));
vi.mock("../alloy/homeApi", async importOriginal => {
  const module = await importOriginal<typeof import("../alloy/homeApi")>();
  return { ...module, homeApi: { ...module.homeApi, create: mocks.create, attachables: mocks.attachables } };
});
import { AppContext } from "../app/state";
import { ShareToAlloyAfterPublish, ShareToAlloyModal, shareState, type ShareItem } from "./ShareToAlloyModal";

const product: ShareItem = { kind: "product", id: "kit", title: "Dialogue Kit" };
const productEmbed: FoundryEmbed = {
  kind: "product",
  id: "kit",
  title: "Dialogue Kit",
  href: "/marketplace/products/kit",
  priceLabel: "$12.00",
  categoryLabel: "Tools & Utilities",
  storeName: "Maya's Tools",
  hasXRay: true
};

// The signed-in creator; actions run as the page runs them.
const app = { act: <T,>(task: () => Promise<T>) => task(), data: { session: { profileId: "creator" } } } as never;
function Location() {
  const location = useLocation();
  return <output data-testid="state">{JSON.stringify(location.state)}</output>;
}
let root: Root, host: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.attachables.mockResolvedValue({ items: [productEmbed] });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.clearAllMocks();
});
const render = (node: React.ReactNode, entry: string | { pathname: string; state: unknown } = "/") =>
  act(async () =>
    root.render(
      <AppContext.Provider value={app}>
        <MemoryRouter initialEntries={[entry]}>
          {node}
          <Location />
        </MemoryRouter>
      </AppContext.Provider>
    )
  );
const text = () => document.querySelector<HTMLTextAreaElement>(".share-to-alloy textarea")!;
const button = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("button")].find(item => item.textContent === label);
async function type(value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(text(), value);
    text().dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const submit = () =>
  act(async () => {
    document
      .querySelector("form.share-to-alloy")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

it("offers an editable Shipped post with the product attached, and posts it to Alloy Home", async () => {
  mocks.create.mockResolvedValue({ id: "post-9" });
  await render(<ShareToAlloyModal item={product} onClose={() => {}} />);
  expect(text().value).toBe("Just shipped Dialogue Kit on Foundry.");
  expect(document.querySelector(".share-to-alloy-tag")?.textContent).toBe("Shipped");
  const attached = document.querySelector('[aria-label="Attached to the post"]')!;
  expect(attached.querySelector("small")?.textContent).toBe("Marketplace Product · Tools & Utilities");
  expect(attached.textContent).toContain("$12.00 · Maya's Tools");
  expect(mocks.attachables).toHaveBeenCalledWith("Dialogue Kit", expect.any(AbortSignal));
  await type("Just shipped Dialogue Kit: branching conversations for Godot.");
  await submit();
  expect(mocks.create).toHaveBeenCalledWith({
    clientId: expect.any(String),
    blocks: [{ kind: "text", text: "Just shipped Dialogue Kit: branching conversations for Godot." }],
    tag: "shipped",
    embed: { kind: "product", id: "kit" }
  });
  expect(document.querySelector('[role="status"]')?.textContent).toBe("Your post is on Alloy Home.");
  const view = [...document.querySelectorAll("a")].find(link => link.textContent === "View Post");
  expect(view?.getAttribute("href")).toContain("/alloy/posts/post-9");
});

it("names the version of a new release and a course's lessons", async () => {
  mocks.attachables.mockResolvedValue({
    items: [{ kind: "course", id: "shaders", title: "Shader Basics", href: "/learning/courses/shaders", lessonCount: 5, priceLabel: "Free" }]
  });
  await render(<ShareToAlloyModal item={{ kind: "course", id: "shaders", title: "Shader Basics", version: "2" }} onClose={() => {}} />);
  expect(text().value).toBe("Released v2 of Shader Basics on Foundry.");
  const attached = document.querySelector('[aria-label="Attached to the post"]')!;
  expect(attached.querySelector("small")?.textContent).toBe("Course");
  expect(attached.textContent).toContain("Free · 5 lessons");
});

it("still attaches the work when its preview cannot load", async () => {
  mocks.attachables.mockRejectedValue(new Error("Preview unavailable."));
  mocks.create.mockResolvedValue({ id: "post-10" });
  await render(<ShareToAlloyModal item={product} onClose={() => {}} />);
  expect(document.querySelector('[aria-label="Attached to the post"] strong')?.textContent).toBe("Dialogue Kit");
  await submit();
  expect(mocks.create.mock.calls[0][0]).toMatchObject({ tag: "shipped", embed: { kind: "product", id: "kit" } });
});

it("keeps the post and shows why when sharing fails; Not now closes, and an empty post cannot be shared", async () => {
  const close = vi.fn();
  mocks.create.mockRejectedValue(new Error("Alloy Home is unavailable."));
  await render(<ShareToAlloyModal item={product} onClose={close} />);
  await submit();
  expect(document.body.textContent).toContain("Alloy Home is unavailable.");
  expect(text().value).toBe("Just shipped Dialogue Kit on Foundry.");
  await type("   ");
  expect(button("Share to Alloy Home")?.disabled).toBe(true);
  await act(async () => button("Not now")!.click());
  expect(close).toHaveBeenCalledOnce();
});

it("opens once after a publish and clears the request when closed", async () => {
  await render(<ShareToAlloyAfterPublish />, { pathname: "/marketplace/products/kit", state: shareState(product) });
  expect(text().value).toBe("Just shipped Dialogue Kit on Foundry.");
  await act(async () => button("Not now")!.click());
  expect(document.querySelector(".share-to-alloy")).toBeNull();
  expect(host.querySelector('[data-testid="state"]')?.textContent).toBe("null");
  expect(mocks.create).not.toHaveBeenCalled();
});
