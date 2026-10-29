// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Select } from "./ui";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (
    globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  HTMLElement.prototype.scrollIntoView = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.restoreAllMocks();
});
function Example() {
  const [value, setValue] = useState("private");
  return (
    <div className="alloy-app" data-density="compact">
      <label>
        Membership
        <Select
          aria-label="Membership"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        >
          <option value="private">Private</option>
          <option value="reserved" disabled>
            Unavailable
          </option>
          <option value="public">Public</option>
          <option value="restricted">Restricted</option>
        </Select>
      </label>
      <button id="outside">Next</button>
      <output>{value}</output>
    </div>
  );
}
async function mount() {
  await act(async () => root.render(<Example />));
  return container.querySelector<HTMLButtonElement>('[role="combobox"]')!;
}
async function key(node: HTMLElement, key: string) {
  await act(async () =>
    node.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })),
  );
}
it("opens a themed listbox, skips disabled options, selects once, and restores trigger focus", async () => {
  const trigger = await mount();
  trigger.focus();
  await key(trigger, "ArrowDown");
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(
    document
      .querySelector('[role="listbox"]')
      ?.closest(".alloy-app")
      ?.getAttribute("data-density"),
  ).toBe("compact");
  await key(trigger, "ArrowDown");
  await key(trigger, "Enter");
  expect(container.querySelector("output")?.textContent).toBe("public");
  expect(document.querySelector('[role="listbox"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});
it("supports typeahead and Escape without changing the selection", async () => {
  const trigger = await mount();
  trigger.focus();
  await key(trigger, "r");
  expect(
    document.getElementById(trigger.getAttribute("aria-activedescendant")!)
      ?.textContent,
  ).toBe("Restricted");
  await key(trigger, "Escape");
  expect(container.querySelector("output")?.textContent).toBe("private");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});
it("closes on outside pointer without trapping subsequent keyboard focus", async () => {
  const trigger = await mount();
  await act(async () => {
    trigger.focus();
    trigger.click();
  });
  await act(async () =>
    container
      .querySelector("#outside")
      ?.dispatchEvent(new Event("pointerdown", { bubbles: true })),
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  await act(async () =>
    container.querySelector<HTMLButtonElement>("#outside")?.focus(),
  );
  expect(document.activeElement?.id).toBe("outside");
});
