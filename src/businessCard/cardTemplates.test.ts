import { describe, expect, it } from "vitest";
import {
  buildBackTemplateJson,
  buildFrontTemplateJson,
  CARD_CANVAS_HEIGHT,
  CARD_CANVAS_WIDTH,
  STUDIO_TEMPLATE_PRESETS
} from "./cardTemplates";

const sampleCard = {
  template: "obsidian-press" as const,
  name: "Josh Bradford",
  title: "Founder",
  company: "You Know Its Me Studios",
  email: "josh.bradford@joinfoundry.xyz",
  phone: "386-276-6877",
  website: "https://joinfoundry.xyz",
  photo: false,
  links: []
};

describe("Business Card Studio Fabric v7 templates", () => {
  it("anchors every front and back template object to top-left origin within 750x450 canvas bounds", async () => {
    for (const preset of STUDIO_TEMPLATE_PRESETS) {
      const front = buildFrontTemplateJson(preset, sampleCard);
      const back = await buildBackTemplateJson(preset, sampleCard, "https://joinfoundry.xyz/card/tok123");

      for (const side of [front, back]) {
        const objects = side.objects as Array<Record<string, unknown>>;
        expect(objects.length).toBeGreaterThan(0);
        for (const obj of objects) {
          expect(obj.originX).toBe("left");
          expect(obj.originY).toBe("top");
          const left = Number(obj.left ?? 0);
          const top = Number(obj.top ?? 0);
          const width = Number(obj.width ?? 0) * Number(obj.scaleX ?? 1);
          const height = Number(obj.height ?? 0) * Number(obj.scaleY ?? 1);
          expect(left).toBeGreaterThanOrEqual(0);
          expect(top).toBeGreaterThanOrEqual(0);
          expect(left + width).toBeLessThanOrEqual(CARD_CANVAS_WIDTH + 1);
          expect(top + height).toBeLessThanOrEqual(CARD_CANVAS_HEIGHT + 1);
        }
      }
    }
  });
});
