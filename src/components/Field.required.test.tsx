// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { Field } from "./ui";
import { MoneyInput } from "./ExpansionUI";
it("conveys required state to composed fields without imposing native draft-submit validation", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <Field label="Price" required>
      <MoneyInput value={{ amount: 0, currency: "usd" }} onChange={() => {}} />
    </Field>
  );
  const input = host.querySelector("input")!;
  expect(input.getAttribute("aria-required")).toBe("true");
  expect(input.required).toBe(false);
  expect(host.querySelector(".required")?.textContent).toContain("*");
});
