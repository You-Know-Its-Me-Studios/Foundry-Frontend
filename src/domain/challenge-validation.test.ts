import { describe, expect, it } from "vitest";
import { challengeFormErrors } from "./challenge-validation";
import { challengeFields } from "../components/CommunityFields";
const challenge = {
  title: "Working through browser state",
  summary: "Use the source files to practice predictable browser state transitions.",
  access: "free",
  price: { amount: 0, currency: "usd" },
  files: []
};
describe("evergreen challenge editing", () => {
  it("offers only material access and files, never scheduled-event inputs", () => {
    expect(challengeFields.map(field => field.key)).toEqual([
      "access",
      "price",
      "taxCode",
      "files"
    ]);
    expect(challengeFormErrors(challenge, true)).toEqual({});
  });
  it("permits an incomplete paid draft and requires material plus price to publish", () => {
    const paid = { ...challenge, access: "paid", price: { amount: -1, currency: "usd" } };
    expect(challengeFormErrors({ ...paid, price: { amount: 0, currency: "usd" } }, false)).toEqual(
      {}
    );
    expect(challengeFormErrors(paid, true)).toMatchObject({
      files: expect.stringContaining("learning materials"),
      price: expect.stringContaining("one-time")
    });
    expect(
      challengeFormErrors(
        {
          ...paid,
          price: { amount: 0, currency: "usd" },
          files: [{ mediaId: "inspected-media", version: "1" }]
        },
        true
      )
    ).toEqual({});
  });
  it("points to an empty file entry rather than claiming it is attached", () => {
    expect(challengeFormErrors({ ...challenge, files: [{ version: "1" }] }, false)).toMatchObject({
      "files.0.mediaId":
        "Attach a file to this file version or remove the empty file-version entry."
    });
  });
});
