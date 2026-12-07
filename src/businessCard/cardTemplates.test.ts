import { describe, expect, it } from "vitest";
import {
  buildBackTemplateJson,
  buildFrontTemplateJson,
  cardDimensions,
  STUDIO_TEMPLATE_PRESETS,
  type CardOrientation
} from "./cardTemplates";
import { snapMovingObject } from "./cardSnapping";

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
  it("provides Blank Canvas first and generates empty front and back canvases", async () => {
    const blank = STUDIO_TEMPLATE_PRESETS[0];
    expect(blank.id).toBe("blank");

    for (const orientation of ["horizontal", "vertical"] as CardOrientation[]) {
      const front = buildFrontTemplateJson(blank, sampleCard, orientation);
      const back = await buildBackTemplateJson(blank, sampleCard, "https://joinfoundry.xyz/card/tok123", orientation);
      expect(front.objects).toEqual([]);
      expect(back.objects).toEqual([]);
      expect(front.background).toBe("#FFFFFF");
      expect(back.background).toBe("#FFFFFF");
    }
  });

  it("anchors every non-blank front and back template object to top-left origin within bounds for both orientations", async () => {
    const designedPresets = STUDIO_TEMPLATE_PRESETS.filter((p) => p.id !== "blank");
    expect(designedPresets.length).toBeGreaterThanOrEqual(6);

    for (const orientation of ["horizontal", "vertical"] as CardOrientation[]) {
      const { width: canvasW, height: canvasH } = cardDimensions(orientation);
      for (const preset of designedPresets) {
        const front = buildFrontTemplateJson(preset, sampleCard, orientation);
        const back = await buildBackTemplateJson(preset, sampleCard, "https://joinfoundry.xyz/card/tok123", orientation);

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
            expect(left + width).toBeLessThanOrEqual(canvasW + 1);
            expect(top + height).toBeLessThanOrEqual(canvasH + 1);
          }
        }
      }
    }
  });

  it("snaps moving objects magnetically to card center and safe zone edges", () => {
    let left = 272; // center would be 272 + 100 = 372 (3px from 375 card center)
    let top = 53; // 3px from 50px safe top margin
    const target = {
      left,
      top,
      visible: true,
      getBoundingRect: () => ({ left, top, width: 200, height: 60 }),
      set: (key: string, val: number) => {
        if (key === "left") left = val;
        if (key === "top") top = val;
      },
      setCoords: () => {}
    };

    const fakeCanvas = { getObjects: () => [target] };
    const guides = snapMovingObject(fakeCanvas as never, target as never, 750, 450);
    expect(left).toBe(275); // 275 + 100 = 375 exact center
    expect(top).toBe(50); // exact safe-zone top
    expect(guides.vLines).toEqual([50]);
    expect(guides.hLines[0]).toBeCloseTo((50 / 450) * 100, 4);
  });
});
