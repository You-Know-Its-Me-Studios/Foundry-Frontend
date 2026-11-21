// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it } from "vitest";
import { ServiceError } from "../../domain/models";
import { ErrorBox } from "./errors";

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

it("links paid project work that needs the Commercial Access Agreement to signing, then back", async () => {
  const error = new ServiceError("PERMISSION", "Sign the Commercial Access Agreement to apply to a paid role.", { commercialAccess: "required" });
  await act(async () =>
    root.render(createElement(MemoryRouter, { initialEntries: ["/projects/p-1/roles/r-1?tab=apply"] }, createElement(ErrorBox, { error })))
  );
  expect(host.querySelector("strong")!.textContent).toBe("Sign the Commercial Access Agreement to apply to a paid role.");
  // The marker field is not shown as a validation item.
  expect(host.querySelector("[data-error-field]")).toBeNull();
  const link = host.querySelector<HTMLAnchorElement>("a")!;
  expect(link.textContent).toBe("Sign the Commercial Access Agreement");
  const target = new URL(link.getAttribute("href")!, "https://joinfoundry.xyz");
  expect(target.pathname).toBe("/workspace/commercial-onboarding");
  expect(target.searchParams.get("capabilities")).toBe("commercial");
  expect(target.searchParams.get("returnTo")).toBe("/projects/p-1/roles/r-1?tab=apply");
});
