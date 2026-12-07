// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { MultiSelect } from "./ProfileMultiSelect";

it("updates selections when distinct values contain the same separator text", async () => {
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previousActEnvironment = environment.IS_REACT_ACT_ENVIRONMENT;
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const options = ["a|b", "c", "a", "b|c"].map(value => ({ value, label: value }));
  const render = (value: string[]) => (
    <MultiSelect label="Categories" options={options} value={value} onChange={() => {}} />
  );
  // The collapsed picker shows each chosen value with its own Remove button.
  const selected = () =>
    [...host.querySelectorAll('.selected-values button[aria-label^="Remove "]')].map(button =>
      button.getAttribute("aria-label")!.slice("Remove ".length)
    );

  try {
    await act(async () => root.render(render(["a|b", "c"])));
    expect(selected()).toEqual(["a|b", "c"]);

    await act(async () => root.render(render(["a", "b|c"])));
    expect(selected()).toEqual(["a", "b|c"]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    environment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  }
});

it("sorts groups and options alphabetically and places selected chips after the search/options", async () => {
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const previousActEnvironment = environment.IS_REACT_ACT_ENVIRONMENT;
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const options = [
    { value: "programming", label: "Programming", group: "Software & AI" },
    { value: "agent-dev", label: "Agent Development", group: "Software & AI" },
    { value: "writing", label: "Writing", group: "Design & Creative" },
    { value: "audio", label: "Audio", group: "Design & Creative" }
  ];
  try {
    await act(async () =>
      root.render(
        <MultiSelect
          label="Disciplines"
          collapsible={false}
          options={options}
          value={[]}
          onChange={() => {}}
        />
      )
    );
    const legends = [...host.querySelectorAll(".multi-select-group > legend")].map(el => el.textContent);
    expect(legends).toEqual(["Design & Creative", "Software & AI"]);
    const labels = [...host.querySelectorAll(".option-grid .choice-chip > span")].map(el => el.textContent);
    expect(labels).toEqual(["Audio", "Writing", "Agent Development", "Programming"]);

    // Selected values container stays below the options container even when empty.
    const optionsEl = host.querySelector(".multi-select-options")!;
    const selectedEl = host.querySelector(".selected-values")!;
    expect(optionsEl.compareDocumentPosition(selectedEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    environment.IS_REACT_ACT_ENVIRONMENT = previousActEnvironment;
  }
});
