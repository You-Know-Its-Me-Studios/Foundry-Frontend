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
  const selected = () =>
    [...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].flatMap(
      (input, index) => (input.checked ? [options[index].value] : [])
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
