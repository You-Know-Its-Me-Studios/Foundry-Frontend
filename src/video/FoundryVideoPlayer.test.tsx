// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type HlsHandler = (event: string, data: Record<string, unknown>) => void;

const hlsMocks = vi.hoisted(() => {
  const state = {
    supported: true,
    instances: [] as Array<{
      config: Record<string, unknown>;
      handlers: Map<string, HlsHandler[]>;
      loadSource: ReturnType<typeof vi.fn>;
      attachMedia: ReturnType<typeof vi.fn>;
      startLoad: ReturnType<typeof vi.fn>;
      recoverMediaError: ReturnType<typeof vi.fn>;
      destroy: ReturnType<typeof vi.fn>;
      emit: (event: string, data?: Record<string, unknown>) => void;
    }>,
  };

  class MockHls {
    static Events = {
      MANIFEST_PARSED: "hlsManifestParsed",
      FRAG_BUFFERED: "hlsFragBuffered",
      ERROR: "hlsError",
    };
    static ErrorTypes = {
      NETWORK_ERROR: "networkError",
      MEDIA_ERROR: "mediaError",
      OTHER_ERROR: "otherError",
    };
    static ErrorDetails = {
      MANIFEST_LOAD_ERROR: "manifestLoadError",
      MANIFEST_LOAD_TIMEOUT: "manifestLoadTimeOut",
      FRAG_LOAD_ERROR: "fragLoadError",
    };
    static isSupported = () => state.supported;

    config: Record<string, unknown>;
    handlers = new Map<string, HlsHandler[]>();
    loadSource = vi.fn();
    attachMedia = vi.fn();
    startLoad = vi.fn();
    recoverMediaError = vi.fn();
    destroy = vi.fn();

    constructor(config: Record<string, unknown> = {}) {
      this.config = config;
      state.instances.push(this);
    }

    on(event: string, handler: HlsHandler) {
      const list = this.handlers.get(event) ?? [];
      list.push(handler);
      this.handlers.set(event, list);
    }

    emit(event: string, data: Record<string, unknown> = {}) {
      for (const handler of this.handlers.get(event) ?? []) {
        handler(event, data);
      }
    }
  }

  return { state, MockHls };
});

vi.mock("hls.js", () => ({
  default: hlsMocks.MockHls,
}));

import { FoundryVideoPlayer } from "./FoundryVideoPlayer";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  hlsMocks.state.supported = true;
  hlsMocks.state.instances = [];
  vi.restoreAllMocks();
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
});

afterEach(async () => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
  vi.useRealTimers();
});

describe("FoundryVideoPlayer HLS playback selection and recovery", () => {
  it("uses hls.js instead of native video.src when Chrome returns 'maybe' for canPlayType(application/vnd.apple.mpegurl)", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockImplementation((type) =>
      type === "application/vnd.apple.mpegurl" ? "maybe" : "",
    );

    await act(async () => {
      root.render(
        createElement(FoundryVideoPlayer, {
          src: "https://stream.mux.com/playback123.m3u8",
          title: "Mux VOD",
        }),
      );
    });

    const video = container.querySelector("video") as HTMLVideoElement | null;
    expect(video).toBeTruthy();
    expect(hlsMocks.state.instances).toHaveLength(1);
    expect(hlsMocks.state.instances[0].loadSource).toHaveBeenCalledWith(
      "https://stream.mux.com/playback123.m3u8",
    );
    expect(hlsMocks.state.instances[0].attachMedia).toHaveBeenCalledWith(video);
    expect(video!.getAttribute("src")).toBeNull();
  });

  it("falls back to native video.src when Hls.isSupported() is false and native HLS is supported", async () => {
    hlsMocks.state.supported = false;
    vi.spyOn(HTMLMediaElement.prototype, "canPlayType").mockImplementation((type) =>
      type === "application/vnd.apple.mpegurl" ? "maybe" : "",
    );

    await act(async () => {
      root.render(
        createElement(FoundryVideoPlayer, {
          src: "https://stream.mux.com/ios-playback.m3u8",
          title: "iOS Safari HLS",
        }),
      );
    });

    const video = container.querySelector("video") as HTMLVideoElement | null;
    expect(video).toBeTruthy();
    expect(hlsMocks.state.instances).toHaveLength(0);
    expect(video!.getAttribute("src")).toBe("https://stream.mux.com/ios-playback.m3u8");
  });

  it("retries loadSource on fatal manifestLoadError instead of dead-ending on startLoad, and shows error after max retries", async () => {
    vi.useFakeTimers();

    await act(async () => {
      root.render(
        createElement(FoundryVideoPlayer, {
          src: "https://stream.mux.com/vod-fail.m3u8",
          title: "Mux VOD Retry",
          isLive: false,
        }),
      );
    });

    expect(hlsMocks.state.instances).toHaveLength(1);
    const hls = hlsMocks.state.instances[0];
    expect(hls.loadSource).toHaveBeenCalledTimes(1);

    // Retry 1 on manifestLoadError -> schedules loadSource, NOT startLoad
    await act(async () => {
      hls.emit(hlsMocks.MockHls.Events.ERROR, {
        fatal: true,
        type: hlsMocks.MockHls.ErrorTypes.NETWORK_ERROR,
        details: hlsMocks.MockHls.ErrorDetails.MANIFEST_LOAD_ERROR,
      });
      vi.advanceTimersByTime(1000);
    });
    expect(hls.startLoad).not.toHaveBeenCalled();
    expect(hls.loadSource).toHaveBeenCalledTimes(2);

    // Retry 2
    await act(async () => {
      hls.emit(hlsMocks.MockHls.Events.ERROR, {
        fatal: true,
        type: hlsMocks.MockHls.ErrorTypes.NETWORK_ERROR,
        details: hlsMocks.MockHls.ErrorDetails.MANIFEST_LOAD_ERROR,
      });
      vi.advanceTimersByTime(1000);
    });
    expect(hls.loadSource).toHaveBeenCalledTimes(3);

    // 3rd fatal error exceeds VOD retry cap -> surfaces error banner and destroys hls
    await act(async () => {
      hls.emit(hlsMocks.MockHls.Events.ERROR, {
        fatal: true,
        type: hlsMocks.MockHls.ErrorTypes.NETWORK_ERROR,
        details: hlsMocks.MockHls.ErrorDetails.MANIFEST_LOAD_ERROR,
      });
    });
    expect(hls.destroy).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("Could not play this video");
    expect(container.textContent).toContain("Retry playback");
  });

  it("does not overlay a LIVE badge over the video frame during live playback", async () => {
    await act(async () => {
      root.render(
        createElement(FoundryVideoPlayer, {
          src: "https://stream.mux.com/live-clean.m3u8",
          title: "Live Build Stream",
          isLive: true,
        }),
      );
    });

    expect(container.querySelector("video")).toBeTruthy();
    expect(container.querySelector(".fv-player-overlay-top")).toBeNull();
    expect(container.querySelector(".fv-player-badge-live")).toBeNull();
    expect(container.textContent).not.toContain("LIVE");
  });
});
