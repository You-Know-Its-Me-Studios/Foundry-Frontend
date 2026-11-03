// @vitest-environment jsdom
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { HeaderAccountPending, HeaderAccountSlot } from "./HeaderAccountSlot";

it("keeps unknown identity noninteractive with the same bell/avatar structure on initial delivery", () => {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(createElement(HeaderAccountSlot));
  expect(
    host.querySelector(".header-account-loading")?.getAttribute("aria-busy"),
  ).toBe("true");
  expect(host.querySelector(".sr-only")?.textContent).toBe("Checking sign-in…");
  expect(host.querySelector(".notification-link svg")).not.toBeNull();
  expect(host.querySelector(".header-profile .avatar")?.textContent).toBe("");
  expect(host.querySelector(".account-avatar-button .avatar")).not.toBeNull();
  expect(host.querySelector(".header-profile svg")).toBeNull();
  expect(
    host.querySelectorAll("button,a,[tabindex],.notification-count"),
  ).toHaveLength(0);
  expect(host.textContent).not.toBe("Account");
  expect(renderToStaticMarkup(createElement(HeaderAccountPending))).toBe(
    host.querySelector(".header-account")?.outerHTML,
  );
});
