import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import type { Course, CourseData } from "../domain/courses";
import type { CourseOptions } from "./CourseEditorFields";
import { CoursePricingFields } from "./CoursePricingFields";

const pricing = vi.hoisted(() => ({
  calls: [] as { key: string; enabled?: boolean }[],
  fee: 300 as number | undefined
}));
vi.mock("../app/expansion", () => ({
  expansionServices: { commerce: { pricing: vi.fn() } },
  useExpansion: (key: string, _loader: unknown, options: { enabled?: boolean } = {}) => {
    pricing.calls.push({ key, enabled: options.enabled });
    return {
      loading: false,
      data:
        pricing.fee === undefined
          ? undefined
          : {
              membership: { tier: "plus", premium: true, platformFeeBps: pricing.fee },
              pricing: { processingBps: 290, processingFixed: 30 }
            }
    };
  }
}));
const course = { id: "course", state: "draft" } as Course;
const options = { reuse: [] } as unknown as CourseOptions;
const render = (mode: "free" | "paid") =>
  renderToStaticMarkup(
    <MemoryRouter>
      <CoursePricingFields
        course={course}
        options={options}
        files={[]}
        change={vi.fn()}
        error={() => undefined}
        data={
          {
            pricing: { mode, amount: mode === "paid" ? 999 : 0 },
            reuse: "code-commercial",
            attribution: ""
          } as CourseData
        }
      />
    </MemoryRouter>
  );
beforeEach(() => {
  pricing.calls = [];
  pricing.fee = 300;
});

it("shows the creator's current server-provided platform fee for a paid course", () => {
  const html = render("paid");
  // $9.99 at 3%: a $0.30 fee and an estimated $0.59 of card processing leave $9.10.
  expect(html).toContain("Foundry fee (3%)");
  expect(html).toContain("$9.10");
  expect(pricing.calls).toContainEqual({ key: "pricing", enabled: true });
});
it("does not request or show a fee for free enrollment", () => {
  expect(render("free")).not.toContain("Foundry fee");
  expect(pricing.calls).toContainEqual({ key: "pricing", enabled: false });
});
it("omits the fee sentence until the server value is available", () => {
  pricing.fee = undefined;
  const html = render("paid");
  expect(html).toContain("Learners purchase access before opening the course.");
  expect(html).not.toContain("platform fee");
});
