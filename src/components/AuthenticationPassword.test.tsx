// @vitest-environment jsdom
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { AuthenticationPassword } from "./AuthenticationFrame";
import { PASSWORD_REQUIREMENTS_MESSAGE } from "../domain/password";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root, host: HTMLDivElement;

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

function Harness({ initial = "", newPassword = true }: { initial?: string; newPassword?: boolean }) {
  const [value, setValue] = useState(initial);
  return <AuthenticationPassword value={value} onChange={setValue} newPassword={newPassword} />;
}

it("shows live password requirements and marks all-numeric passwords invalid for new passwords", async () => {
  await act(async () => root.render(<Harness initial="123456789012" newPassword />));
  const input = host.querySelector<HTMLInputElement>("input")!;
  expect(input.validationMessage).toBe(PASSWORD_REQUIREMENTS_MESSAGE);
  const rules = Array.from(host.querySelectorAll(".authentication-password-rules li")).map(li => [
    li.textContent,
    li.getAttribute("data-met")
  ]);
  expect(rules).toEqual([
    ["12+ characters", "true"],
    ["Uppercase letter", "false"],
    ["Lowercase letter", "false"],
    ["Number", "true"],
    ["Special character", "false"]
  ]);
  // Unmet rules use neutral empty circles rather than checkmarks, and redundant prose is omitted.
  expect(host.querySelectorAll(".authentication-password-rules li[data-met='false'] .authentication-password-dot")).toHaveLength(3);
  expect(host.querySelectorAll(".authentication-password-rules li[data-met='false'] svg")).toHaveLength(0);
  expect(host.querySelectorAll(".authentication-password-rules li[data-met='true'] svg")).toHaveLength(2);
  expect(host.textContent).not.toContain(PASSWORD_REQUIREMENTS_MESSAGE);
});

it("marks strong new passwords valid and omits the checklist on sign-in inputs", async () => {
  await act(async () => root.render(<Harness initial="Foundry2026!Secure" newPassword />));
  const input = host.querySelector<HTMLInputElement>("input")!;
  expect(input.validationMessage).toBe("");
  const met = Array.from(host.querySelectorAll(".authentication-password-rules li")).map(li =>
    li.getAttribute("data-met")
  );
  expect(met).toEqual(["true", "true", "true", "true", "true"]);

  await act(async () => root.render(<Harness initial="123456789012" newPassword={false} />));
  expect(host.querySelector(".authentication-password-rules")).toBeNull();
  expect(host.querySelector<HTMLInputElement>("input")!.validationMessage).toBe("");
});
