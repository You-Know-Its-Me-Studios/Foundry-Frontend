import { useEffect, useRef, useState } from "react";
import "./video.css";

export interface FoundryVideoPlayerProps {
  src: string | null | undefined;
  poster?: string | null;
  title: string;
  isLive?: boolean;
  muted?: boolean;
  autoPlay?: boolean;
  controls?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  seekToSeconds?: number | null;
  seekRequestId?: number;
  onPlayStarted?: () => void;
}

export function FoundryVideoPlayer({
  src,
  poster,
  title,
  isLive = false,
  muted = false,
  autoPlay = false,
  controls = true,
  emptyTitle = "Video unavailable",
  emptyDescription = "No playback stream is connected right now.",
  seekToSeconds = null,
  seekRequestId = 0,
  onPlayStarted,
}: FoundryVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pendingSeekRef = useRef<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const playNotifiedRef = useRef(false);

  useEffect(() => {
    playNotifiedRef.current = false;
    setError(null);
  }, [src]);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.muted = muted;
    }
  }, [muted]);

  useEffect(() => {
    if (typeof seekToSeconds !== "number" || !Number.isFinite(seekToSeconds) || seekToSeconds < 0) return;
    const video = videoRef.current;
    if (!video || !src) return;
    const target = Math.max(0, seekToSeconds);
    if (video.readyState >= 1) {
      try {
        video.currentTime = target;
      } catch {
        pendingSeekRef.current = target;
      }
      video.play().catch(() => undefined);
    } else {
      pendingSeekRef.current = target;
      video.play().catch(() => undefined);
    }
  }, [seekToSeconds, seekRequestId, src]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !src) return;

    let destroyed = false;
    let hlsInstance: { destroy: () => void } | null = null;

    const isHls = /\.m3u8(?:$|\?)/i.test(src);

    async function attach() {
      if (!video || !src) return;
      if (!isHls || video.canPlayType("application/vnd.apple.mpegurl")) {
        video.src = src;
        if (autoPlay) {
          video.play().catch(() => undefined);
        }
        return;
      }

      try {
        const mod = await import("hls.js");
        if (destroyed) return;
        const Hls = mod.default;
        if (!Hls.isSupported()) {
          setError("This browser does not support adaptive HLS playback.");
          return;
        }
        const hls = new Hls({
          lowLatencyMode: isLive,
          backBufferLength: isLive ? 30 : 90,
          enableWorker: true,
        });
        hlsInstance = hls;
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
            return;
          }
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
            return;
          }
          setError(isLive ? "Live stream disconnected. Click retry to reconnect." : "Could not play this video.");
          hls.destroy();
        });
        hls.loadSource(src);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          if (autoPlay) video.play().catch(() => undefined);
        });
      } catch {
        if (!destroyed) setError("Could not load video player runtime.");
      }
    }

    attach();

    return () => {
      destroyed = true;
      if (hlsInstance) {
        hlsInstance.destroy();
        hlsInstance = null;
      }
      if (video) {
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [src, isLive, autoPlay, attempt]);

  if (!src) {
    return (
      <div className="fv-player-shell">
        <div className="fv-player-state">
          <h2 className="fv-player-state-title">{emptyTitle}</h2>
          <p className="fv-player-state-copy">{emptyDescription}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fv-player-shell">
      {isLive && (
        <div className="fv-player-overlay-top">
          <span className="fv-player-badge fv-player-badge-live">
            <span className="fv-player-live-dot" aria-hidden="true" />
            LIVE
          </span>
        </div>
      )}

      {error ? (
        <div className="fv-player-state" role="alert">
          <h2 className="fv-player-state-title">{error}</h2>
          <button
            type="button"
            className="fv-btn fv-btn-primary fv-btn-sm"
            onClick={() => {
              setError(null);
              setAttempt((n) => n + 1);
            }}
          >
            Retry playback
          </button>
        </div>
      ) : (
        <video
          ref={videoRef}
          className="fv-player-video"
          aria-label={title}
          poster={poster || undefined}
          controls={controls}
          muted={muted}
          playsInline
          preload={isLive ? "auto" : "metadata"}
          onLoadedMetadata={() => {
            const video = videoRef.current;
            if (video && pendingSeekRef.current !== null) {
              const target = pendingSeekRef.current;
              pendingSeekRef.current = null;
              try {
                video.currentTime = target;
              } catch {
                /* Browser rejected pre-buffer seek; user can scrub manually. */
              }
            }
          }}
          onPlay={() => {
            if (!playNotifiedRef.current) {
              playNotifiedRef.current = true;
              onPlayStarted?.();
            }
          }}
        />
      )}
    </div>
  );
}
