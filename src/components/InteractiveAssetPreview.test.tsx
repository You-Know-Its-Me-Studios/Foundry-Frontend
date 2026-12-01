// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import {
  computeWaveformPeaks,
  formatAudioTime,
  InteractiveAssetPreview,
  interactiveMediaUrl
} from "./InteractiveAssetPreview";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement | null = null;
let root: Root | null = null;

afterEach(async () => {
  if (root) {
    await act(async () => {
      root?.unmount();
    });
  }
  root = null;
  host?.remove();
  host = null;
});

describe("InteractiveAssetPreview helpers and UI", () => {
  it("computes normalized waveform peaks and formats timestamps safely", () => {
    const samples = new Float32Array([0, 0.25, -0.5, 0.1, -1.0, 0.5]);
    const peaks = computeWaveformPeaks(samples, 3);
    expect(peaks).toHaveLength(3);
    expect(peaks[2]).toBe(1);
    expect(peaks[0]).toBeGreaterThan(0);
    expect(computeWaveformPeaks(new Float32Array(0), 10)).toEqual([]);
    expect(computeWaveformPeaks(new Float32Array([0, 0, 0, 0]), 2)).toEqual([0.08, 0.08]);

    expect(formatAudioTime(0)).toBe("0:00");
    expect(formatAudioTime(65.9)).toBe("1:05");
    expect(formatAudioTime(-5)).toBe("0:00");
    expect(formatAudioTime(Number.NaN)).toBe("0:00");

    expect(interactiveMediaUrl("https://api.joinfoundry.xyz/api", "foundry", "media-1/a")).toBe(
      "https://api.joinfoundry.xyz/api/media/media-1%2Fa/content?app=foundry"
    );
  });

  it("renders multi-asset tabs and interactive controls for audio and texture previews", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    await act(async () => {
      root!.render(
        <InteractiveAssetPreview
          items={[
            {
              id: "aud-1",
              kind: "audio",
              mediaId: "media-wav-1",
              title: "Cavern Torch Loop",
              loop: true
            },
            {
              id: "tex-1",
              kind: "texture",
              mediaId: "media-png-1",
              title: "Stone Tileset",
              tileMode: "tile",
              pixelated: true,
              spriteCols: 4,
              spriteRows: 2,
              spriteFps: 12
            }
          ]}
        />
      );
    });

    expect(host.textContent).toContain("Try in Browser · Cavern Torch Loop");
    expect(host.textContent).toContain("Loop: On");
    expect(host.textContent).toContain("1.5x");

    // Toggle loop off
    const loopBtn = Array.from(host.querySelectorAll("button")).find(btn =>
      btn.textContent?.includes("Loop: On")
    )!;
    await act(async () => {
      loopBtn.click();
    });
    expect(host.textContent).toContain("Loop: Off");

    // Switch to Texture / Sprite tab
    const texTab = Array.from(host.querySelectorAll('[role="tab"]')).find(tab =>
      tab.textContent?.includes("Stone Tileset")
    ) as HTMLButtonElement;
    await act(async () => {
      texTab.click();
    });

    expect(host.textContent).toContain("Try in Browser · Stone Tileset");
    expect(host.textContent).toContain("Pixel Art: Crisp");
    expect(host.textContent).toContain("4×4");

    // Switch to Sprite Sheet mode
    const spriteBtn = Array.from(host.querySelectorAll("button")).find(
      btn => btn.textContent === "Sprite Sheet"
    )!;
    await act(async () => {
      spriteBtn.click();
    });
    expect(host.textContent).toContain("Cols");
    expect(host.textContent).toContain("Rows");
    expect(host.textContent).toContain("FPS");
  });
});
