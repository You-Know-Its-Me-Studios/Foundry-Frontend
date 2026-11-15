// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import { HeaderAccountPending, HeaderAccountSlot } from "./HeaderAccountSlot";

it("renders public sign-in and registration links while withholding unknown account identity", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(MemoryRouter, null, createElement(HeaderAccountSlot)));
  expect(host.querySelector('a[href="/sign-in?app=foundry"]')?.textContent).toBe("Log In");
  expect(host.querySelector('a[href="/register?app=foundry"]')?.textContent).toBe("Sign Up");
  expect(host.querySelectorAll("a")).toHaveLength(2);
  expect(host.querySelectorAll("button,[tabindex],.notification-count,.account-avatar-button,.header-profile")).toHaveLength(0);
  expect(host.textContent).not.toContain("Checking sign-in");
  expect(renderToStaticMarkup(createElement(MemoryRouter, null, createElement(HeaderAccountPending)))).toBe(
    host.querySelector(".header-account")?.outerHTML
  );
});
