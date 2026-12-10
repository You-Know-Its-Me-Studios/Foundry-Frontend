import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ContentRatingSummary, RatingBadge } from "./RatingBadge";
import { AiDisclosureSummary } from "./AiDisclosure";
import { searchSummary } from "./LiveControls";

describe("RatingBadge square Print Pigment Monoblock cards", () => {
  it("renders strict 1:1 square SVGs for all 5 ratings at small and regular sizes without minor age or ID-verified labels on the card", () => {
    const cases = [
      { rating: "everyone" as const, aria: "Rated Everyone", code: "E", upper: "EVERYONE" },
      { rating: "teen" as const, aria: "Rated Teen", code: "T", upper: "TEEN" },
      { rating: "mature" as const, aria: "Rated Mature", code: "M", upper: "MATURE" },
      { rating: "adult" as const, aria: "Rated Adult", code: "18+", upper: "ADULT" },
      { rating: null, aria: "Not rated", code: "?", upper: "NOT RATED" }
    ];

    for (const c of cases) {
      const regular = renderToStaticMarkup(<RatingBadge rating={c.rating} size="regular" />);
      expect(regular).toContain('width="56" height="56"');
      expect(regular).toContain(`aria-label="${c.aria}"`);
      expect(regular).toContain(`>${c.code}<`);
      expect(regular).toContain(`>${c.upper}<`);
      expect(regular).not.toContain("17+");
      expect(regular).not.toContain("13+");
      expect(regular).not.toContain("ID verified");

      const small = renderToStaticMarkup(<RatingBadge rating={c.rating} size="small" />);
      expect(small).toContain('width="32" height="32"');
      expect(small).toContain(`aria-label="${c.aria}"`);
      expect(small).toContain(`>${c.code}<`);
    }
  });

  it("renders ContentRatingSummary with tags alongside the square stamp", () => {
    const html = renderToStaticMarkup(
      <ContentRatingSummary value={{ rating: "everyone", tags: ["ai-generated"] }} />
    );
    expect(html).toContain('width="56" height="56"');
    expect(html).toContain("AI-generated");
  });

  it("keeps AiDisclosureSummary consistent when a listing is tagged AI-generated without component breakdown", () => {
    const taggedHtml = renderToStaticMarkup(<AiDisclosureSummary value={null} aiTagged />);
    expect(taggedHtml).toContain("Marked AI-generated in the content rating");
    expect(taggedHtml).not.toContain("hasn't added an AI disclosure yet");
    const untaggedHtml = renderToStaticMarkup(<AiDisclosureSummary value={null} />);
    expect(untaggedHtml).toContain("hasn&#x27;t added an AI disclosure yet");
  });

  it("preserves raw user search terms without remapping them to category labels", () => {
    expect(searchSummary("search=game")).toEqual([{ key: "search", value: "game", label: "game" }]);
    expect(searchSummary("category=game")).toEqual([{ key: "category", value: "game", label: "Games" }]);
  });
});
