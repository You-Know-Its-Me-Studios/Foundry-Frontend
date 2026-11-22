// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ImageOverlayCompare, TextDiffView } from "./IterationCompare";
import { canRecord, recordingFile } from "./Recorder";
import { frameCount, frameRect } from "./SpriteStepper";
import { modelLoadMessage } from "./ModelTurntable";
import { spriteFromDraft } from "./workbenchFormats";

let root: Root, container: HTMLDivElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("spritesheet frames", () => {
  it("reads frames left to right, then top to bottom", () => {
    const sheet = { columns: 4, rows: 2, fps: 12 };
    expect(frameCount(sheet)).toBe(8);
    expect(frameRect(sheet, 0, 400, 200)).toEqual({ x: 0, y: 0, width: 100, height: 100 });
    expect(frameRect(sheet, 5, 400, 200)).toEqual({ x: 100, y: 100, width: 100, height: 100 });
  });
  it("uses a stated frame count only within the grid", () => {
    expect(frameCount({ columns: 4, rows: 2, fps: 12, frames: 6 })).toBe(6);
    expect(frameCount({ columns: 4, rows: 2, fps: 12, frames: 20 })).toBe(8);
  });
  it("treats an empty grid as not a spritesheet and refuses impossible values", () => {
    expect(spriteFromDraft({ columns: "", rows: "", fps: "12" })).toBeUndefined();
    expect(spriteFromDraft({ columns: "8", rows: "", fps: "24" })).toEqual({
      columns: 8,
      rows: 1,
      fps: 24
    });
    expect(() => spriteFromDraft({ columns: "0", rows: "2", fps: "12" })).toThrow(/1 to 64/);
    expect(() => spriteFromDraft({ columns: "4", rows: "2", fps: "90" })).toThrow(/1 to 60/);
  });
});

describe("recordings", () => {
  it("names a recording by kind and time and drops codec details from its type", () => {
    const at = new Date(2026, 10, 22, 9, 5);
    const voice = recordingFile("voice", new Blob(["x"], { type: "audio/webm;codecs=opus" }), at);
    expect(voice.name).toBe("voice-note-2026-11-22-0905.webm");
    expect(voice.type).toBe("audio/webm");
    const clip = recordingFile("screen", new Blob(["x"], { type: "video/mp4" }), at);
    expect(clip.name).toBe("screen-clip-2026-11-22-0905.mp4");
  });
  it("offers recording only where the browser can record", () => {
    vi.stubGlobal("MediaRecorder", undefined);
    expect(canRecord("voice")).toBe(false);
    vi.stubGlobal("MediaRecorder", { isTypeSupported: () => true });
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn() } });
    expect(canRecord("voice")).toBe(true);
    expect(canRecord("screen")).toBe(false);
  });
});

describe("3D models", () => {
  it("explains files the viewer cannot open in words a member can act on", () => {
    expect(
      modelLoadMessage(new Error("THREE.GLTFLoader: No DRACOLoader instance provided."))
    ).toMatch(/Draco/);
    expect(modelLoadMessage(new Error("Failed to load buffer 'scene.bin'"))).toMatch(
      /single \.glb/
    );
    expect(modelLoadMessage(new Error("Unexpected token"))).toMatch(/could not be opened/);
  });
});

describe("comparing text iterations", () => {
  const render = (select = vi.fn()) =>
    act(() =>
      root.render(
        <TextDiffView
          kind="code"
          before={["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"].join("\n")}
          after={["a", "b", "c", "d", "e", "f", "g", "h", "i", "J"].join("\n")}
          beforeLabel="Iteration 1"
          afterLabel="Iteration 2"
          select={select}
          carried={[]}
        />
      )
    );
  it("summarizes the change and can hide unchanged lines away from it", async () => {
    await render();
    expect(container.textContent).toContain("+1 line");
    expect(container.textContent).toContain("−1 line");
    expect(container.querySelectorAll("[role=row]")).toHaveLength(10);
    await act(() => container.querySelector<HTMLInputElement>("input[type=checkbox]")!.click());
    // The changed line and the three unchanged lines before it.
    expect(container.querySelectorAll("[role=row]")).toHaveLength(4);
  });
  it("pins an observation to a line of the selected iteration", async () => {
    const select = vi.fn();
    await render(select);
    await act(() =>
      container
        .querySelector<HTMLButtonElement>("button[aria-label='Add an observation on line 10']")!
        .click()
    );
    expect(select).toHaveBeenCalledWith({ kind: "code", startLine: 10, endLine: 10 });
  });
});

describe("wipe comparison", () => {
  it("moves the wipe with the keyboard and reports the split", async () => {
    await act(() =>
      root.render(
        <ImageOverlayCompare
          mode="wipe"
          before={{ src: "/before.png", label: "Iteration 1" }}
          after={{ src: "/after.png", label: "Iteration 2" }}
          title="Hero"
          failed={vi.fn()}
        />
      )
    );
    const handle = container.querySelector<HTMLElement>("[role=slider]")!;
    expect(handle.getAttribute("aria-valuenow")).toBe("50");
    await act(() => {
      handle.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    expect(handle.getAttribute("aria-valuenow")).toBe("52");
    await act(() => {
      handle.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    });
    expect(handle.getAttribute("aria-valuetext")).toBe("0% Iteration 1, 100% Iteration 2");
  });
});
