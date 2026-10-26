import { expect, it } from "vitest";
import { newestIdentity } from "./identity";
it("rejects an older pending response after authoritative approval", () => {
  expect(
    newestIdentity(
      {
        identityRevision: 3,
        identityVerified: true,
        identityStatus: "verified",
      },
      {
        identityRevision: 2,
        identityVerified: false,
        identityStatus: "pending",
      },
    ),
  ).toMatchObject({ identityRevision: 3, identityVerified: true });
});
it("applies later revocation and keeps an unrelated account independent", () => {
  const verified = { identityRevision: 3, identityVerified: true };
  expect(
    newestIdentity(verified, { identityRevision: 4, identityVerified: false }),
  ).toMatchObject({ identityRevision: 4, identityVerified: false });
  expect(
    newestIdentity(null, { identityRevision: 0, identityVerified: false }),
  ).toMatchObject({ identityRevision: 0, identityVerified: false });
});
