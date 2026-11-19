// @vitest-environment jsdom
import { act, useState, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Select } from "./ui";
import { MemoryRouter, useNavigate, type NavigateFunction } from "react-router-dom";
import { AlloyTooltips } from "./Tooltips";
import { useSlashCommands } from "./SlashCommands";
import { ActionPopover } from "./ActionPopover";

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
  vi.useRealTimers();
  vi.restoreAllMocks();
});
function Example() {
  const [value, setValue] = useState("private");
  return (
    <div className="alloy-app" data-density="compact">
      <label>
        Membership
        <Select aria-label="Membership" value={value} onChange={e => setValue(e.target.value)}>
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
  await act(async () => node.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })));
}
it("opens a themed listbox, skips disabled options, selects once, and restores trigger focus", async () => {
  const trigger = await mount();
  trigger.focus();
  await key(trigger, "ArrowDown");
  expect(trigger.getAttribute("aria-expanded")).toBe("true");
  expect(
    document.querySelector('[role="listbox"]')?.closest(".alloy-app")?.getAttribute("data-density")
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
  expect(document.getElementById(trigger.getAttribute("aria-activedescendant")!)?.textContent).toBe(
    "Restricted"
  );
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
    container.querySelector("#outside")?.dispatchEvent(new Event("pointerdown", { bubbles: true }))
  );
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  await act(async () => container.querySelector<HTMLButtonElement>("#outside")?.focus());
  expect(document.activeElement?.id).toBe("outside");
});

let tooltipNavigate: NavigateFunction;
function TooltipExample({ showSurface = true }: { showSurface?: boolean }) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  tooltipNavigate = useNavigate();
  return (
    <div className="alloy-app">
      <AlloyTooltips />
      <button id="plain" aria-label="Report">
        Report
      </button>
      {showSurface && (
        <div>
          <button id="hint" aria-label="Reply" data-tooltip="Reply">
            Icon
          </button>
        </div>
      )}
      <time id="timestamp" tabIndex={0} data-tooltip="October 29, 2026, 5:00 PM">
        5:00 PM
      </time>
      <button id="open" data-tooltip="More" onClick={event => setAnchor(event.currentTarget)}>
        Open
      </button>
      <ActionPopover menu title="Actions" anchor={anchor} close={() => setAnchor(null)}>
        <button role="menuitem" tabIndex={-1} data-tooltip="First icon">
          First
        </button>
        <button role="menuitem" tabIndex={-1} data-tooltip="Second icon">
          Second
        </button>
      </ActionPopover>
    </div>
  );
}
async function tooltipMount() {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(100, 100, 40, 40)
  );
  await act(async () =>
    root.render(
      <MemoryRouter>
        <TooltipExample />
      </MemoryRouter>
    )
  );
}
async function pointer(node: HTMLElement, type: string, relatedTarget: EventTarget | null = null) {
  await act(async () => node.dispatchEvent(new MouseEvent(type, { bubbles: true, relatedTarget })));
}
async function advance(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}
const hint = () => document.querySelector('[role="tooltip"]');
it("requires explicit tooltip content and dismisses pointer hints despite retained focus", async () => {
  await tooltipMount();
  const plain = container.querySelector<HTMLButtonElement>("#plain")!;
  await pointer(plain, "pointerover");
  await act(async () => plain.focus());
  await advance(500);
  expect(hint()).toBeNull();
  expect(plain.getAttribute("aria-label")).toBe("Report");
  const control = container.querySelector<HTMLButtonElement>("#hint")!;
  await pointer(control, "pointerover");
  await advance(350);
  expect(hint()?.textContent).toBe("Reply");
  await act(async () => control.focus());
  await pointer(control, "pointerout", document.body);
  await advance(120);
  expect(hint()).toBeNull();
  expect(document.activeElement).toBe(control);
  expect(control.hasAttribute("aria-describedby")).toBe(false);
});
it("shows full timestamp hints after deliberate navigation, but not automatic focus", async () => {
  await tooltipMount();
  const time = container.querySelector<HTMLElement>("#timestamp")!;
  await act(async () => time.focus());
  await advance(500);
  expect(hint()).toBeNull();
  const plain = container.querySelector<HTMLButtonElement>("#plain")!;
  await act(async () => {
    plain.focus();
    plain.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
    time.focus();
  });
  await advance(0);
  expect(hint()?.textContent).toBe("October 29, 2026, 5:00 PM");
  await key(time, "Escape");
  await advance(500);
  expect(hint()).toBeNull();
  expect(document.activeElement).toBe(time);
});
it("does not open hints on menu autofocus or restored focus, and retains arrow navigation", async () => {
  await tooltipMount();
  const open = container.querySelector<HTMLButtonElement>("#open")!;
  await act(async () => {
    open.focus();
    open.click();
  });
  await advance(500);
  expect(hint()).toBeNull();
  const items = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')];
  expect(document.activeElement).toBe(items[0]);
  await key(items[0], "ArrowDown");
  await advance(0);
  expect(document.activeElement).toBe(items[1]);
  expect(hint()?.textContent).toBe("Second icon");
  await key(items[1], "Escape");
  await advance(500);
  expect(document.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(open);
  expect(hint()).toBeNull();
});
it("clears active and pending hints on activation, surface removal and navigation", async () => {
  await tooltipMount();
  const control = container.querySelector<HTMLButtonElement>("#hint")!;
  await pointer(control, "pointerover");
  await advance(350);
  await act(async () => control.click());
  expect(hint()).toBeNull();
  await pointer(control, "pointerout", document.body);
  await pointer(control, "pointerover");
  await act(async () =>
    root.render(
      <MemoryRouter>
        <TooltipExample showSurface={false} />
      </MemoryRouter>
    )
  );
  await advance(500);
  expect(hint()).toBeNull();
  const time = container.querySelector<HTMLElement>("#timestamp")!;
  await pointer(time, "pointerover");
  await advance(350);
  expect(hint()).not.toBeNull();
  await act(async () => tooltipNavigate("/alloy/settings"));
  await advance(500);
  expect(hint()).toBeNull();
});

it("completes leading Room commands without submitting, preserves prompt text, and honors dismissal and IME", async () => {
  let update!: (text: string) => void, enable!: (enabled: boolean) => void;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation(callback => {
    callback(0);
    return 0;
  });
  const send = vi.fn();
  function Composer() {
    const [body, setBody] = useState("");
    update = setBody;
    const [enabled, setEnabled] = useState(true);
    enable = setEnabled;
    const input = useRef<HTMLTextAreaElement>(null);
    const commands = useSlashCommands(
      input,
      body,
      {
        id: "room",
        kind: "room",
        subject: "Room",
        participantIds: [],
        readAt: {},
        unread: 0,
        permissions: { send: true },
        amityEnabled: true
      },
      setBody,
      enabled
    );
    return (
      <div className="alloy-app">
        <form
          className="alloy-composer"
          onSubmit={e => {
            e.preventDefault();
            send();
          }}
        >
          <textarea
            {...commands.inputProps}
            value={body}
            onChange={e => setBody(e.target.value)}
            onKeyDown={e => {
              if (!commands.onKeyDown(e) && e.key === "Enter") send();
            }}
          />
          {commands.popup}
        </form>
        <button id="away">Away</button>
      </div>
    );
  }
  await act(async () => root.render(<Composer />));
  const input = container.querySelector("textarea")!;
  await act(async () => input.focus());
  async function draft(value: string, caret = value.length) {
    await act(async () => update(value));
    await act(async () => {
      input.setSelectionRange(caret, caret);
      document.dispatchEvent(new Event("selectionchange", { bubbles: true }));
    });
  }
  for (const prefix of ["/", "/a", "/am", "/ami", "/amit", "/amity"]) {
    await draft(prefix);
    expect(
      [...container.querySelectorAll('[role="option"]')].some(
        option => option.textContent === "/amity Ask Amity AI"
      )
    ).toBe(true);
  }
  await key(input, "ArrowDown");
  await key(input, "Tab");
  expect(input.value).toBe("/amity ");
  expect(send).not.toHaveBeenCalled();
  expect(container.querySelector('[role="listbox"]')).toBeNull();
  await draft("");
  await draft("/am keep this prompt", 3);
  await key(input, "Enter");
  expect(input.value).toBe("/amity keep this prompt");
  expect(send).not.toHaveBeenCalled();
  expect(container.querySelector('[role="listbox"]')).toBeNull();
  await draft("/am keep this prompt", 3);
  expect(container.querySelector('[role="listbox"] [role="option"]')?.textContent).toBe(
    "/amity Ask Amity AI"
  );
  await key(input, "Enter");
  expect(input.value).toBe("/amity keep this prompt");
  expect(send).not.toHaveBeenCalled();
  await draft("");
  await draft("/");
  await key(input, "Escape");
  await draft("/am");
  expect(container.querySelector('[role="listbox"]')).toBeNull();
  await key(input, "Enter");
  expect(send).toHaveBeenCalledOnce();
  send.mockClear();
  for (const value of ["https://example.test/amity", "text /amity", "```/amity", "/folder/file"]) {
    await draft(value);
    expect(container.querySelector('[role="listbox"]')).toBeNull();
  }
  await draft("");
  await draft("/a");
  await act(async () =>
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true })
    )
  );
  expect(input.value).toBe("/a");
  expect(send).not.toHaveBeenCalled();
  await act(async () => container.querySelector<HTMLElement>('[role="option"]')!.click());
  expect(input.value).toBe("/amity ");
  expect(send).not.toHaveBeenCalled();
  await draft("");
  await draft("/a");
  await act(async () =>
    document.querySelector("#away")!.dispatchEvent(new Event("pointerdown", { bubbles: true }))
  );
  expect(container.querySelector('[role="listbox"]')).toBeNull();
  await draft("");
  await draft("/");
  await act(async () => enable(false));
  expect(container.querySelector('[role="listbox"]')).toBeNull();
});
