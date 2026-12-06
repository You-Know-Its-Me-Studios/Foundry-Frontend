import { useEffect, useRef, useState } from "react";
import { ArrowClockwise, ArrowsOut, ArrowUpRight, GameController, MapPin, Play } from "@/components/icons";
import { glintUrl } from "../domain/origins";
import { alloyApi, type Anchor, type Annotation, type ArtifactVersion } from "./api";
import { errorText, formatBytes, useAction } from "./state";
import { ErrorNotice } from "./ui";
import { useFullscreen } from "./fullscreen";
import { useMedia } from "./RoomSidebar";
import styles from "./WorkbenchMedia.module.css";
import "./workbench.css";

type GlintLink = { url: string; expiresAt: string; isolated: boolean };

/** Plays one iteration of a build in a sandboxed frame. Observations are pinned to a spot on top of it. */
export function BuildPlayer({
  artifactId,
  version,
  title,
  observations,
  anchor,
  setAnchor,
  canObserve
}: {
  artifactId: string;
  version: ArtifactVersion;
  title: string;
  observations: Annotation[];
  anchor?: Anchor;
  setAnchor: (anchor: Anchor | undefined) => void;
  canObserve: boolean;
}) {
  const [link, setLink] = useState<GlintLink>(),
    [pinning, setPinning] = useState(false),
    [frameError, setFrameError] = useState("");
  const stage = useRef<HTMLDivElement>(null),
    opening = useAction();
  const fullscreen = useFullscreen(stage, error => setFrameError(errorText(error)));
  // On phones the controls sit under the build, not over it; in fullscreen they stay inside.
  const compact = useMedia("(max-width: 768px)"),
    controlsInside = !compact || fullscreen.active;
  useEffect(() => {
    setLink(undefined);
    setPinning(false);
    setFrameError("");
  }, [artifactId, version.id]);
  const open = () =>
    void opening.run(async () => {
      setFrameError("");
      setLink(await alloyApi.glintBuild(artifactId, version.id));
    });
  const pins = observations.flatMap((item, index) =>
    item.anchor.kind === "build"
      ? [{ id: item.id, number: index + 1, x: item.anchor.x, y: item.anchor.y }]
      : []
  );
  const build = version.metadata?.build;
  const promoteHref = build
    ? glintUrl(`/studio?promoteArtifact=${encodeURIComponent(artifactId)}&version=${encodeURIComponent(version.id)}`)
    : undefined;
  const controls = link && (
    <div className={styles.buildControls}>
      {canObserve && (
        <button
          type="button"
          className="alloy-secondary"
          aria-pressed={pinning}
          onClick={() => setPinning(!pinning)}
        >
          <MapPin size={17} />
          {pinning ? "Cancel Pin" : "Pin an Observation"}
        </button>
      )}
      <button
        type="button"
        className="alloy-secondary"
        disabled={opening.pending}
        onClick={open}
      >
        <ArrowClockwise size={17} />
        Reload Build
      </button>
      <button type="button" className="alloy-secondary" onClick={fullscreen.toggle}>
        <ArrowsOut size={17} />
        {fullscreen.active ? "Exit Fullscreen" : "Fullscreen"}
      </button>
      {promoteHref && (
        <a
          className="alloy-secondary"
          href={promoteHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          <GameController size={17} aria-hidden="true" />
          Promote to Glint Studio
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      )}
    </div>
  );
  return (
    <div className={styles.buildPlayer}>
      <ErrorNotice error={opening.error || frameError} retry={open} />
      <div
        ref={stage}
        className={styles.buildStage}
        data-fullscreen={fullscreen.fallback ? "true" : undefined}
      >
        {link ? (
          <iframe
            key={link.url}
            src={link.url}
            title={`${title} · Iteration ${version.version}`}
            // Local development serves builds from the API's own address, so the frame gets no origin there.
            sandbox={
              link.isolated
                ? "allow-scripts allow-same-origin allow-pointer-lock"
                : "allow-scripts allow-pointer-lock"
            }
            allow="fullscreen; gamepad"
            referrerPolicy="no-referrer"
            onError={() =>
              setFrameError("The build could not load. Reload it or download the ZIP.")
            }
          />
        ) : (
          <div className={styles.buildStart}>
            <div className={styles.buildControls}>
              <button
                type="button"
                className="alloy-primary"
                disabled={opening.pending || !build}
                onClick={open}
              >
                <Play size={18} weight="fill" />
                {opening.pending ? "Opening Build…" : "Play Build"}
              </button>
              {promoteHref && (
                <a
                  className="alloy-secondary"
                  href={promoteHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <GameController size={17} aria-hidden="true" />
                  Promote to Glint Studio
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              )}
            </div>
            <p className="alloy-muted">
              {build
                ? `${build.fileCount.toLocaleString()} ${build.fileCount === 1 ? "file" : "files"} · ${formatBytes(build.bytes)} · starts at ${build.entry}`
                : "This iteration has no playable build."}
            </p>
            <p className="alloy-muted">
              The build runs in an isolated frame. It cannot see your account or this conversation.
            </p>
          </div>
        )}
        {link && pinning && (
          <button
            type="button"
            className={styles.buildPinLayer}
            aria-label="Choose the spot for your observation"
            onClick={event => {
              const box = event.currentTarget.getBoundingClientRect();
              setAnchor({
                kind: "build",
                x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
                y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height))
              });
              setPinning(false);
            }}
          >
            <span>Select the spot your observation is about</span>
          </button>
        )}
        {link &&
          pins.map(pin => (
            <button
              key={pin.id}
              type="button"
              className="alloy-image-pin"
              style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%` }}
              aria-label={`View observation ${pin.number}`}
              onClick={() =>
                document
                  .getElementById(`alloy-annotation-${pin.id}`)
                  ?.scrollIntoView({ block: "nearest" })
              }
            >
              {pin.number}
            </button>
          ))}
        {link && anchor?.kind === "build" && (
          <span
            className="alloy-image-pin selected"
            style={{ left: `${anchor.x * 100}%`, top: `${anchor.y * 100}%` }}
            aria-hidden="true"
          >
            <MapPin size={16} weight="fill" />
          </span>
        )}
        {/* Inside the stage so a playtester can pin an observation without leaving fullscreen. */}
        {controlsInside && controls}
      </div>
      {!controlsInside && controls}
      {link && canObserve && (
        <p className="alloy-muted">
          Pin an Observation pauses build input while you pick a spot.
        </p>
      )}
    </div>
  );
}
