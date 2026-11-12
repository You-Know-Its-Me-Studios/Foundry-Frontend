// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DataState } from "./ExpansionUI";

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

/** Local state that would be lost if DataState remounted its content. */
function Draft() {
  const [value, setValue] = useState("");
  return (
    <input aria-label="Draft" value={value} onChange={event => setValue(event.target.value)} />
  );
}
function typeDraft(text: string) {
  const input = host.querySelector<HTMLInputElement>('input[aria-label="Draft"]')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

it("keeps loaded content visible with a small inline indicator during a background refresh", async () => {
  await act(() =>
    root.render(
      <DataState loading={false} refreshing hasData retry={() => {}}>
        <p>Saved projects</p>
      </DataState>
    )
  );
  expect(host.textContent).toContain("Saved projects");
  expect(host.querySelector(".foundry-loader")).toBeNull();
  const indicator = host.querySelector(".refresh-indicator");
  expect(indicator?.getAttribute("role")).toBe("status");
  expect(indicator?.textContent).toBe("Updating…");
  await act(() =>
    root.render(
      <DataState loading={false} refreshing={false} hasData retry={() => {}}>
        <p>Saved projects</p>
      </DataState>
    )
  );
  expect(host.querySelector(".refresh-indicator")).toBeNull();
  expect(host.textContent).toContain("Saved projects");
});

it("uses a placeholder only while initial content is genuinely unavailable", async () => {
  await act(() =>
    root.render(
      <DataState loading hasData={false} refreshing retry={() => {}}>
        <p>Saved projects</p>
      </DataState>
    )
  );
  expect(host.querySelector('.foundry-loader[role="status"]')).not.toBeNull();
  expect(host.querySelector(".refresh-indicator")).toBeNull();
  expect(host.textContent).not.toContain("Saved projects");
});

it("reports a failed refresh inline with retry without remounting retained content", async () => {
  const retry = vi.fn();
  const render = (refreshing: boolean, error?: Error) =>
    act(() =>
      root.render(
        <DataState loading={false} refreshing={refreshing} error={error} hasData retry={retry}>
          <Draft />
        </DataState>
      )
    );
  await render(false);
  await act(async () => typeDraft("Unsent note"));
  await render(true);
  await render(false, new Error("The connection was interrupted."));
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "The connection was interrupted."
  );
  expect(host.querySelector(".refresh-indicator")).toBeNull();
  expect(host.querySelector<HTMLInputElement>('input[aria-label="Draft"]')?.value).toBe(
    "Unsent note"
  );
  await act(async () => host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click());
  expect(retry).toHaveBeenCalledOnce();
  await render(false);
  expect(host.querySelector('[role="alert"]')).toBeNull();
  expect(host.querySelector<HTMLInputElement>('input[aria-label="Draft"]')?.value).toBe(
    "Unsent note"
  );
});
