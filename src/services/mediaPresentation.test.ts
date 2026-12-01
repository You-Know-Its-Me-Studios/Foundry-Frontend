// @vitest-environment jsdom
import { expect, it } from "vitest";
import { API_ROOT } from "./connection";
import { mediaCrossOrigin } from "./mediaPresentation";

it("uses credentials only for the configured protected image delivery origin", () => {
  expect(mediaCrossOrigin(`${API_ROOT}/alloy/media/file/content?app=alloy`)).toBe(
    "use-credentials"
  );
  expect(mediaCrossOrigin(`${API_ROOT}/media/file/content?app=foundry`)).toBe(
    "use-credentials"
  );
  expect(mediaCrossOrigin(`${API_ROOT}/files/media/file/content?app=alloy`)).toBe(
    "use-credentials"
  );
  expect(
    mediaCrossOrigin(`${API_ROOT}/courses/course/files/file/content?app=foundry&preview=true`)
  ).toBe("use-credentials");
  expect(
    mediaCrossOrigin("https://unrelated.example/api/alloy/media/file/content")
  ).toBeUndefined();
  expect(
    mediaCrossOrigin("https://storage.example/private-image?signature=example")
  ).toBeUndefined();
  expect(mediaCrossOrigin("/media/avery.webp")).toBeUndefined();
  expect(mediaCrossOrigin("blob:http://localhost/example")).toBeUndefined();
});
