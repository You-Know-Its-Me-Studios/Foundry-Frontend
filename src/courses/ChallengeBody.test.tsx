import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import type { LearningChallenge } from "../domain/expansion";
import { ChallengeAccess, ChallengeBody } from "./ChallengeBody";
vi.mock("../app/state", () => ({ usePerson: () => ({ id: "reader" }) }));
vi.mock("../components/ExpansionUI", () => ({
  PurchaseButton: (props: { kind: string; targetId: string; title: string }) => (
    <button data-purchase-kind={props.kind} data-target={props.targetId}>
      {props.title}
    </button>
  ),
  recordPath: (_: string, id: string) => `/learning/sessions/${id}`
}));
const challenge = {
  id: "challenge",
  kind: "challenge",
  access: "paid",
  accessGranted: false,
  price: { amount: 0, currency: "usd" },
  files: [
    {
      id: "version",
      mediaId: "private-media",
      name: "source.zip",
      version: "1.0",
      notes: "Source materials"
    }
  ]
} as LearningChallenge;
it("offers one-time challenge checkout without Session registration, including zero-priced paid access", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <ChallengeAccess challenge={challenge} />
    </MemoryRouter>
  );
  expect(html).toContain('data-purchase-kind="challenge"');
  expect(html).toContain("Buy once");
  expect(html).toContain("Review Challenge Purchase");
  expect(html).not.toMatch(/Register|Place|Session|Plus/);
});
it("exposes files only after the server grants access", () => {
  const task = { pending: false, run: vi.fn() } as any;
  expect(renderToStaticMarkup(<ChallengeBody challenge={challenge} task={task} />)).toBe("");
  const html = renderToStaticMarkup(
    <ChallengeBody challenge={{ ...challenge, accessGranted: true }} task={task} />
  );
  expect(html).toContain("Challenge Materials");
  expect(html).toContain("Download");
  expect(html).not.toContain("private-media");
});
it("shows acquired access without an extra purchase action", () => {
  const html = renderToStaticMarkup(
    createElement(
      MemoryRouter,
      {},
      createElement(ChallengeAccess, { challenge: { ...challenge, accessGranted: true } })
    )
  );
  expect(html).toContain("You have access");
  expect(html).not.toContain("data-purchase-kind");
});
