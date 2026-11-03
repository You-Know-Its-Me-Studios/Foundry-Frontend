// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Field, Empty } from "./ui";
import { DataState, MoneyInput } from "./ExpansionUI";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(() => root.unmount());
  host.remove();
});

it("updates a composite money input's label, hint, invalid state and error association", async () => {
  async function render(error?: string) {
    await act(() =>
      root.render(
        <Field label="Price" hint="USD" error={error}>
          <MoneyInput
            value={{ amount: 1200, currency: "usd" }}
            readOnly
            onChange={() => {}}
          />
        </Field>,
      ),
    );
  }
  await render("Enter a valid price.");
  const input = host.querySelector("input")!;
  expect(host.querySelector("label")!.htmlFor).toBe(input.id);
  const descriptions = input
    .getAttribute("aria-describedby")!
    .split(" ")
    .map((id) => document.getElementById(id)?.textContent);
  expect(descriptions).toEqual(["USD", "Enter a valid price."]);
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.readOnly).toBe(true);
  await render();
  expect(input.getAttribute("aria-invalid")).toBeNull();
  expect(
    document.getElementById(input.getAttribute("aria-describedby")!)
      ?.textContent,
  ).toBe("USD");
  expect(host.querySelector(".field-error")).toBeNull();
});

it("retains authorized content during a retryable failure and provides one scoped retry", async () => {
  const retry = vi.fn();
  await act(() =>
    root.render(
      <DataState
        loading={false}
        error={new Error("Refresh failed")}
        retry={retry}
        variant="inline"
      >
        <p>Previously loaded work</p>
      </DataState>,
    ),
  );
  expect(host.textContent).toContain("Previously loaded work");
  expect(host.querySelectorAll(".error-box")).toHaveLength(1);
  expect(host.querySelector(".error-box-inline")).not.toBeNull();
  await act(() => host.querySelector("button")!.click());
  expect(retry).toHaveBeenCalledOnce();
});

it("clears protected content after a genuine access denial", async () => {
  const error = Object.assign(new Error("Access revoked"), {
    code: "PERMISSION",
  });
  await act(() =>
    root.render(
      <MemoryRouter>
        <DataState loading={false} error={error} retry={() => {}}>
          <p>Protected work</p>
        </DataState>
      </MemoryRouter>,
    ),
  );
  expect(host.textContent).not.toContain("Protected work");
  expect(host.querySelector('a[href="/workspace"]')).not.toBeNull();
});

it("does not present a constructed empty state as an initial or failed result", async () => {
  await act(() => root.render(<DataState loading hasData={false} retry={() => {}}><p>No Product Drafts Yet</p></DataState>));
  expect(host.textContent).toContain("Loading");
  expect(host.textContent).not.toContain("No Product Drafts Yet");
  await act(() => root.render(<DataState loading={false} hasData={false} error={new Error("Read failed")} retry={() => {}}><p>No Product Drafts Yet</p></DataState>));
  expect(host.textContent).toContain("Read failed");
  expect(host.textContent).not.toContain("No Product Drafts Yet");
});

it("keeps explicitly established content during pending refresh", async () => {
  await act(() => root.render(<DataState loading hasData retry={() => {}}><p>Authorized retained results</p></DataState>));
  expect(host.textContent).toContain("Authorized retained results");
});

it("uses contextual empty-state icons without changing its task action", async () => {
  await act(() =>
    root.render(
      <Empty
        title="No notifications"
        body="You are up to date."
        action={<a href="/workspace/notifications/preferences">Preferences</a>}
      />,
    ),
  );
  expect(
    host.querySelector('.empty-icon svg[aria-hidden="true"]'),
  ).not.toBeNull();
  expect(host.querySelector("h2")?.textContent).toBe("No notifications");
  expect(host.querySelector("a")?.getAttribute("href")).toBe(
    "/workspace/notifications/preferences",
  );
});
