import { expect, it } from "vitest";
import { browseLocation, browseReturn } from "./browse-return";

it("retains the complete supported directory location without creating a history store", () => {
  const origin = "/projects?search=Audio&page=3#results";
  expect(
    browseLocation({ pathname: "/projects", search: "?search=Audio&page=3", hash: "#results" })
  ).toBe(origin);
  expect(
    browseLocation({
      pathname: "/projects/project-1",
      search: "",
      hash: "",
      state: { browseLocation: origin }
    })
  ).toBe(origin);
  expect(browseReturn(origin, ["/projects"])).toBe(origin);
  expect(browseReturn(origin, ["/people"])).toBeUndefined();
});

it.each([
  "https://example.test/projects",
  "//example.test/projects",
  "/workspace/settings?private=1",
  "/projects/one",
  "/projects\\evil",
  "/projects\n"
])("rejects unsupported or unsafe origin %s", origin => {
  expect(browseReturn(origin)).toBeUndefined();
});
