import { alloyPath } from "../domain/origins";
import { useSessionSelection } from "../app/useSessionSelection";
import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowsIn,
  ArrowsOut,
  CaretUp,
  Check,
  DownloadSimple,
  File,
  FilmStrip,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  MapPin,
  Plus,
  SealCheck,
  ShareNetwork,
  SidebarSimple,
  X
} from "@/components/icons";
import { useMediaSource } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { useApp, usePerson } from "../app/state";
import { alloyApi, type Anchor, type Artifact, type Conversation, type Person } from "./api";
import { errorText, humanDate, useAction, useAlloy, useResource, useTaskScope } from "./state";
import { Avatar, Empty, ErrorNotice, Loading, Select } from "./ui";

import { contributionPath, workbenchReturn } from "./workbenchNavigation";
import { submitMessageOnEnter } from "./messageKeyboard";
import "./workbench.css";
import { useAlloyBreadcrumbs } from "./PageContext";

import { intentLabels } from "./WorkbenchCollection";
import {
  IterationPicker,
  TextPreview,
  anchorLabel,
  VersionCreator,
  AnchorContribution
} from "./WorktableParts";
import {
  AudioCompare,
  AudioReview,
  CompareModePicker,
  ImageOverlayCompare,
  TextDiffView,
  type CarriedObservation,
  type CompareMode
} from "./IterationCompare";
import { BuildPlayer } from "./BuildPlayer";
import {
  IterationAcceptance,
  IterationAcceptanceDialog,
  hasIterationAcceptance,
  useIterationAcceptance
} from "./IterationAcceptance";
import { AttachmentControls, ObservationAttachment, useAttachmentUpload } from "./ObservationMedia";
import { carryThrough, lineMaps } from "./textDiff";
import { comparableKinds } from "./workbenchFormats";
import type { ModelView } from "./ModelTurntable";
import styles from "./WorkbenchMedia.module.css";
import { useFullscreen } from "./fullscreen";
import { useMedia } from "./RoomSidebar";
export { HubWorkbenchCollection, ArtifactCreator } from "./WorkbenchCollection";

// The frame stepper and the 3D viewer load only when a Contribution needs them.
const SpriteStepper = lazy(() => import("./SpriteStepper"));
const ModelTurntable = lazy(() => import("./ModelTurntable"));

export function Worktable({
  id,
  conversation,
  members,
  related = [],
  close,
  closeLabel = "Close Contribution"
}: {
  id: string;
  conversation: Conversation;
  members: Person[];
  related?: Artifact[];
  close: () => void;
  /** Names where `close` returns to, such as Back to Workbench. */
  closeLabel?: string;
}) {
  const isCurrentTask = useTaskScope(id);
  const global = useAlloy();
  const [params, setParams] = useSearchParams();
  const versionId = params.get("iteration") || "";
  const [compareId, setCompareId] = useSessionSelection(`artifact-compare:${id}`, ""),
    [compareMode, setCompareMode] = useSessionSelection<CompareMode>(
      `artifact-compare-mode:${id}`,
      "side"
    ),
    [spriteChoice, setSpriteChoice] = useSessionSelection<"" | "on" | "off">(
      `artifact-sprite:${id}`,
      ""
    );
  const state = useResource(
    signal => alloyApi.artifact(id, signal, { ...(versionId ? { versionId } : {}) }),
    `artifact:${id}:${versionId}`,
    { roomId: conversation.id, hubId: conversation.communityId }
  );
  const iterations = useResource(
    signal => alloyApi.artifact(id, signal, { history: true }),
    `artifact-history:${id}`,
    { roomId: conversation.id, hubId: conversation.communityId }
  );
  const { services } = useApp(),
    person = usePerson()!;
  const [mediaError, setMediaError] = useState(""),
    [previewAttempt, setPreviewAttempt] = useState(0),
    [zoom, setZoom] = useState(1),
    [anchor, setAnchor] = useState<Anchor>(),
    [body, setBody] = useState(""),
    [modelView, setModelView] = useState<ModelView>(),
    [seekRequest, setSeekRequest] = useState<{ seconds: number; at: number }>();
  const compact = useMedia("(max-width: 768px)");
  // The inspector holds observations, iterations, acceptance and file details beside the stage.
  // On narrow mobile viewports it starts collapsed as a bottom sheet so the artwork gets full bleed.
  const [inspectorOpen, setInspectorOpen] = useState(() => !compact),
    [inspectorTab, setInspectorTab] = useState<"observations" | "iterations" | "acceptance" | "details">("observations"),
    [composerOpen, setComposerOpen] = useState(false),
    [pinMode, setPinMode] = useState(false),
    [acceptanceModalOpen, setAcceptanceModalOpen] = useState(false),
    [linkCopied, setLinkCopied] = useState(false),
    observationInput = useRef<HTMLTextAreaElement>(null),
    viewerRef = useRef<HTMLElement>(null),
    inspectorRef = useRef<HTMLElement>(null),
    previousCompact = useRef(compact);
  const attachment = useAttachmentUpload(`observation:${id}`, "Observation Attachment");
  const paging = useAction();
  async function moreIterations() {
    const before = iterations.data?.nextVersion;
    if (!before) return;
    await iterations.loadMore(
      signal => alloyApi.artifact(id, signal, { history: true, before }),
      (previous, page) =>
        previous
          ? {
              ...page,
              versions: [
                ...new Map([...previous.versions, ...page.versions].map(v => [v.id, v])).values()
              ].sort((a, b) => a.version - b.version)
            }
          : page
    );
  }
  async function moreAnnotations() {
    const afterAnnotation = state.data?.nextAnnotation;
    if (!afterAnnotation) return;
    await state.loadMore(
      signal =>
        alloyApi.artifact(id, signal, { ...(versionId ? { versionId } : {}), afterAnnotation }),
      (previous, page) =>
        previous
          ? {
              ...page,
              annotations: [
                ...new Map(
                  [...previous.annotations, ...page.annotations].map(a => [a.id, a])
                ).values()
              ]
            }
          : page
    );
  }
  const [imageSize, setImageSize] = useState<{ url: string; ratio: number }>();
  const addVersion = params.get("version") === "new";
  function setVersionId(value: string) {
    setParams(current => {
      const next = new URLSearchParams(current);
      if (value) next.set("iteration", value);
      else next.delete("iteration");
      return next;
    });
  }
  function setAddVersion(open: boolean) {
    if (!isCurrentTask()) return;
    setParams(current => {
      const next = new URLSearchParams(current);
      if (open) next.set("version", "new");
      else next.delete("version");
      return next;
    });
  }
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const action = useAction(state.refresh),
    urlAction = useAction();
  const loadedIterations = iterations.data?.versions,
    selectedIterations = state.data?.versions;
  const versions = useMemo(
    () =>
      [
        ...new Map(
          [...(loadedIterations || []), ...(selectedIterations || [])].map(v => [v.id, v])
        ).values()
      ].sort((a, b) => a.version - b.version),
    [loadedIterations, selectedIterations]
  );
  const version = versions.find(v => v.id === versionId) || versions.at(-1),
    artifact = state.data?.artifact,
    comparison =
      artifact && comparableKinds.includes(artifact.kind)
        ? versions.find(v => v.id === (params.get("compare") || compareId))
        : undefined;
  const acceptance = useIterationAcceptance(id, version?.id, conversation);
  const written = artifact?.kind === "text" || artifact?.kind === "code";
  // Observations on the three iterations before this one are checked against the text as it is now.
  const earlierIds =
    written && version
      ? versions
          .filter(item => item.version < version.version)
          .slice(-3)
          .map(item => item.id)
      : [];
  const earlierObservations = useResource(
    signal =>
      Promise.all(
        earlierIds.map(earlierId => alloyApi.artifact(id, signal, { versionId: earlierId }))
      ).then(pages => pages.flatMap(page => page.annotations)),
    `artifact-earlier-observations:${id}:${earlierIds.join(",")}`,
    { enabled: earlierIds.length > 0, roomId: conversation.id, hubId: conversation.communityId }
  );
  const earlierRows = earlierObservations.data,
    selectedVersion = version?.version;
  const carried = useMemo(() => {
    if (!earlierRows?.length || selectedVersion === undefined) return [];
    const chain = versions.filter(item => item.version <= selectedVersion),
      mapsFrom = new Map<string, Map<number, number>[]>(),
      found: CarriedObservation[] = [];
    for (const annotation of earlierRows) {
      if (annotation.anchor.kind !== "text" && annotation.anchor.kind !== "code") continue;
      const start = chain.findIndex(item => item.id === annotation.versionId);
      if (start < 0) continue;
      let maps = mapsFrom.get(annotation.versionId);
      if (!maps) {
        maps = lineMaps(chain.slice(start).map(item => item.text || ""));
        mapsFrom.set(annotation.versionId, maps);
      }
      const range = carryThrough(maps, annotation.anchor.startLine, annotation.anchor.endLine);
      if (range) found.push({ annotation, fromVersion: chain[start].version, ...range });
    }
    return found;
  }, [earlierRows, versions, selectedVersion]);
  const community =
    global.home?.communities.find(item => item.id === conversation.communityId) ||
    global.routeContext?.community;
  useAlloyBreadcrumbs(
    artifact
      ? [
          ...(conversation.communityId
            ? [
                { label: "Hubs", to: alloyPath("/alloy/communities") },
                ...(community
                  ? [
                      {
                        label: community.name,
                        to: alloyPath(`/alloy/communities/${conversation.communityId}`)
                      }
                    ]
                  : []),
                {
                  label: "Workbench",
                  to: alloyPath(`/alloy/communities/${conversation.communityId}?view=work`)
                }
              ]
            : [{ label: "Direct Messages", to: alloyPath("/alloy/messages") }]),
          {
            label: artifact.title,
            ...(addVersion
              ? {
                  to: contributionPath(
                    conversation.id,
                    artifact.id,
                    params.get("returnTo") || undefined
                  )
                }
              : {})
          },
          ...(addVersion ? [{ label: "New Iteration" }] : [])
        ]
      : undefined
  );
  function chooseComparison(value: string) {
    setCompareId(value);
    setParams(current => {
      const next = new URLSearchParams(current);
      if (value) next.set("compare", value);
      else next.delete("compare");
      return next;
    });
  }
  useLayoutEffect(() => {
    setAnchor(undefined);
    setZoom(1);
    setBody("");
    setPinMode(false);
    setAcceptanceModalOpen(false);
    setPreviewAttempt(0);
    setModelView(undefined);
    setSeekRequest(undefined);
  }, [id, version?.id]);
  // Comparing gives the two iterations the full width; on desktop the inspector reopens afterwards.
  const comparing = !!comparison;
  useEffect(() => {
    setInspectorOpen(!comparing && !compact);
  }, [comparing, compact]);
  useEffect(() => {
    if (previousCompact.current === compact) return;
    previousCompact.current = compact;
    setInspectorOpen(!compact && !comparing);
  }, [compact, comparing]);
  const mediaId = version?.mediaId;
  const spriteActive =
    artifact?.kind === "image" &&
    !comparison &&
    (spriteChoice ? spriteChoice === "on" : !!version?.metadata?.sprite);
  const mediaSource = useResource(
    () => {
      if (!mediaId) throw new Error("This contribution has no media file.");
      return services.media.url(mediaId);
    },
    `media-url:${mediaId || ""}`,
    {
      // A build plays through its own link, and an image uses sized variants unless its frames are stepped.
      enabled:
        !!mediaId && artifact?.kind !== "build" && (artifact?.kind !== "image" || spriteActive),
      maxAge: 60_000,
      roomId: conversation.id,
      hubId: conversation.communityId
    }
  );
  const comparisonMediaId = comparison?.mediaId;
  const comparisonMedia = useResource(
    () => {
      if (!comparisonMediaId) throw new Error("This comparison has no media file.");
      return services.media.url(comparisonMediaId);
    },
    `media-url:${comparisonMediaId || ""}`,
    {
      enabled: !!comparisonMediaId && artifact?.kind !== "image",
      maxAge: 60_000,
      roomId: conversation.id,
      hubId: conversation.communityId
    }
  );
  const imageSource = useMediaSource(
    artifact?.kind === "image" ? version?.mediaId : undefined,
    undefined,
    1920
  );
  const comparisonImage = useMediaSource(
    artifact?.kind === "image" ? comparison?.mediaId : undefined,
    undefined,
    1280
  );
  const comparisonUrl = artifact?.kind === "image" ? comparisonImage.src : comparisonMedia.data;
  const url = (artifact?.kind === "image" ? imageSource.src : mediaSource.data) || "";
  useEffect(() => {
    setMediaError("");
  }, [version?.mediaId]);
  // Hooks stay above the loading and error returns below, so every render calls the same hooks.
  const fullscreen = useFullscreen(viewerRef, error => setMediaError(errorText(error)));
  async function download() {
    if (!version?.mediaId) return;
    const target = await services.media.url(version.mediaId);
    const a = document.createElement("a");
    a.href = target;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.download = version.metadata?.downloadName || artifact?.title || "download";
    a.click();
  }
  if (state.loading && !state.data)
    return (
      <section className="alloy-worktable alloy-iteration-editor">
        <Loading label="Opening Contribution…" />
      </section>
    );
  if (!artifact || !version)
    return (
      <section className="alloy-worktable">
        <ErrorNotice
          error={state.error || "No iterations are available for this contribution."}
          retry={() => void state.refresh()}
        />
        <button className="alloy-secondary" onClick={close}>
          {closeLabel}
        </button>
      </section>
    );
  const canRevise = conversation.permissions.send && artifact.ownerId === person.id;
  if (addVersion && !canRevise)
    return (
      <section className="alloy-worktable">
        <ErrorNotice error="You do not have permission to publish a new iteration here." />
        <button className="alloy-secondary" onClick={() => setAddVersion(false)}>
          Back to Workbench
        </button>
      </section>
    );
  if (addVersion)
    return (
      <section className="alloy-worktable alloy-iteration-editor">
        {" "}
        {addVersion && (
          <VersionCreator
            key={artifact.id}
            artifact={artifact}
            latest={versions.at(-1)!}
            close={() => setAddVersion(false)}
            done={async () => {
              await state.refresh();
              if (!isCurrentTask()) return;
              setCompareId("");
              setParams(current => {
                const next = new URLSearchParams(current);
                next.delete("iteration");
                next.delete("compare");
                next.delete("version");
                return next;
              });
            }}
          />
        )}
      </section>
    );
  const comments = (state.data?.annotations || []).filter(a => a.versionId === version.id),
    author = artifact.owner || members.find(m => m.id === artifact.ownerId),
    canComment = conversation.permissions.send,
    canPin = canComment && !action.pending;
  const overlayCompare = artifact.kind === "image" && !!comparison && compareMode !== "side";
  const selectedLabel = `Iteration ${version.version}`;
  const observationLabel = `Observations (${comments.length})`;
  // Acceptance shows only when it has something for this viewer and Iteration.
  const showAcceptance = hasIterationAcceptance(acceptance);
  const acceptanceStatus = acceptance.data;
  const isAccepted = !!(showAcceptance && acceptanceStatus?.available && acceptanceStatus.receipt);
  const canAcceptToolbar = !!(
    showAcceptance &&
    acceptanceStatus?.available &&
    !acceptanceStatus.receipt &&
    acceptanceStatus.viewer === "owner" &&
    acceptanceStatus.canAccept
  );
  const shownTab =
    inspectorTab === "acceptance" && !showAcceptance ? "observations" : inspectorTab;
  const otherWork = related.filter(item => item.id !== artifact.id);
  // Choosing a spot, line or moment opens the inspector straight to the observation form.
  const chooseAnchor = (next: Anchor | undefined) => {
    setAnchor(next);
    if (!next) return;
    setPinMode(false);
    setInspectorOpen(true);
    setInspectorTab("observations");
    setComposerOpen(true);
    requestAnimationFrame(() => observationInput.current?.focus({ preventScroll: true }));
  };
  const select = canPin ? chooseAnchor : undefined;
  const openPinAction = () => {
    if (!canComment) return;
    if (artifact.kind === "image" && !spriteActive) {
      setPinMode(current => !current);
      return;
    }
    if (artifact.kind === "video") {
      chooseAnchor({ kind: "video", seconds: media.current?.currentTime || 0 });
      return;
    }
    setInspectorOpen(true);
    setInspectorTab("observations");
    setComposerOpen(true);
    requestAnimationFrame(() => observationInput.current?.focus({ preventScroll: true }));
  };
  const shortBackLabel = "Back";
  return (
    <section
      className={`alloy-worktable${comparison ? " is-comparing" : ""}${pinMode ? " is-pinning" : ""}`}
      data-inspector={inspectorOpen ? "open" : "closed"}
      aria-label={`Contribution: ${artifact.title}`}
    >
      <div className="alloy-contribution-main">
        <header className="alloy-worktable-bar">
          <div className="alloy-worktable-bar-left">
            <button
              type="button"
              className="alloy-secondary alloy-worktable-back"
              aria-label={closeLabel}
              data-tooltip={closeLabel}
              onClick={close}
            >
              <ArrowLeft size={15} aria-hidden="true" />
              <span className="alloy-worktable-back-label">{shortBackLabel}</span>
            </button>
            <div className="alloy-worktable-heading">
              <h1 title={artifact.title}>{artifact.title}</h1>
              <span className="alloy-artifact-byline" title={author?.name || "Member"}>
                <Avatar person={author} small />
                <span className="alloy-artifact-byline-text">
                  {author?.name || "Member"}
                  {!comparison && artifact.intent ? ` · ${intentLabels[artifact.intent]}` : ""}
                </span>
              </span>
            </div>
            {!comparison && (
              <Select
                aria-label="Displayed Iteration"
                className="alloy-worktable-version-select"
                value={version.id}
                onChange={event => setVersionId(event.target.value)}
              >
                {versions.map(item => (
                  <option key={item.id} value={item.id}>
                    Iteration {item.version}
                  </option>
                ))}
              </Select>
            )}
          </div>
          <div className="alloy-worktable-bar-actions">
            {comparableKinds.includes(artifact.kind) &&
              (comparison ? (
                <button type="button" className="alloy-secondary" onClick={() => chooseComparison("")}>
                  Back to Contribution
                </button>
              ) : (
                <button
                  type="button"
                  className="alloy-secondary"
                  disabled={versions.length < 2}
                  onClick={() =>
                    chooseComparison(versions.filter(item => item.id !== version.id).at(-1)?.id || "")
                  }
                >
                  Compare
                </button>
              ))}
            {canRevise && !comparison && (
              <button
                type="button"
                className="alloy-primary"
                aria-label="New Iteration"
                data-tooltip="New Iteration"
                onClick={() => setAddVersion(true)}
              >
                <Plus size={15} aria-hidden="true" />
                <span className="alloy-worktable-action-label">
                  New<span className="alloy-worktable-wide-label"> Iteration</span>
                </span>
              </button>
            )}
            {!comparison && (canAcceptToolbar || isAccepted) && (
              <button
                type="button"
                className={`alloy-secondary ${isAccepted ? "alloy-worktable-accepted" : "alloy-worktable-accept"}`}
                onClick={() => setAcceptanceModalOpen(true)}
              >
                <SealCheck size={15} weight={isAccepted ? "fill" : "regular"} aria-hidden="true" />
                <span>{isAccepted ? "Accepted" : "Accept Iteration"}</span>
              </button>
            )}
            <button
              type="button"
              className="alloy-secondary alloy-worktable-share"
              aria-label={linkCopied ? "Link copied" : "Share link to iteration"}
              data-tooltip={linkCopied ? "Link copied" : "Copy link"}
              onClick={async () => {
                const shareUrl = `${window.location.origin}${alloyPath(`/alloy/messages/${conversation.id}`)}?artifact=${encodeURIComponent(artifact.id)}&iteration=${encodeURIComponent(version.id)}`;
                try {
                  await navigator.clipboard?.writeText(shareUrl);
                  setLinkCopied(true);
                  window.setTimeout(() => setLinkCopied(false), 2000);
                } catch {
                  // Clipboard unavailable.
                }
              }}
            >
              {linkCopied ? (
                <Check size={15} aria-hidden="true" />
              ) : (
                <ShareNetwork size={15} aria-hidden="true" />
              )}
              <span className="alloy-worktable-wide-label">
                {linkCopied ? "Copied" : "Share"}
              </span>
            </button>
            <span className="sr-only" aria-live="polite">
              {linkCopied ? `Copied link to Iteration ${version.version}` : ""}
            </span>
            <button
              type="button"
              className="alloy-secondary alloy-inspector-toggle"
              aria-label={`Inspector (${comments.length})`}
              data-tooltip="Inspector"
              aria-pressed={inspectorOpen}
              aria-controls={`alloy-inspector-${id}`}
              onClick={() => setInspectorOpen(open => !open)}
            >
              <SidebarSimple size={15} aria-hidden="true" />
              <span className="alloy-worktable-wide-label">Inspector</span>
              <span className="alloy-count">{comments.length}</span>
            </button>
          </div>
        </header>
        {versions.at(-1) && version && versions.at(-1)!.version > version.version && (
          <div className="alloy-iteration-notice" role="status">
            <span>
              Iteration {versions.at(-1)!.version} is available. You are viewing Iteration{" "}
              {version.version}.
            </span>
            <button
              type="button"
              className="alloy-secondary"
              onClick={() => setVersionId(versions.at(-1)!.id)}
            >
              View Iteration {versions.at(-1)!.version}
            </button>
          </div>
        )}
        <ErrorNotice
          error={state.error || action.error || urlAction.error || mediaError || mediaSource.error}
          retry={() => {
            setMediaError("");
            setPreviewAttempt(value => value + 1);
            void state.refresh();
            void mediaSource.refresh();
            if (comparison?.mediaId) void comparisonMedia.refresh();
          }}
        />
        <figure
          ref={viewerRef}
          className="alloy-viewer"
          data-fullscreen={fullscreen.fallback ? "true" : undefined}
          aria-label={`Iteration ${version.version} of ${artifact.title}`}
          aria-describedby={`contribution-guidance-${id}`}
        >
          {/* Inside the viewer: in fullscreen the page's own controls are out of reach. */}
          {fullscreen.active && (
            <button
              type="button"
              className="alloy-icon alloy-viewer-exit"
              aria-label="Exit Fullscreen"
              data-tooltip="Exit Fullscreen"
              onClick={fullscreen.toggle}
            >
              <ArrowsIn size={20} />
            </button>
          )}
          {pinMode && !comparison && (
            <div className="alloy-canvas-pin-hint" role="status">
              <span>Click anywhere on the image to place an observation pin.</span>
              <button type="button" className="alloy-text-action" onClick={() => setPinMode(false)}>
                Cancel
              </button>
            </div>
          )}
          {comparison && (
            <div className={styles.compareControls}>
              {artifact.kind === "image" && (
                <CompareModePicker mode={compareMode} setMode={setCompareMode} />
              )}
              {(artifact.kind !== "image" || overlayCompare) && (
                <div className={styles.comparePickers}>
                  <IterationPicker
                    version={comparison}
                    versions={versions}
                    choose={chooseComparison}
                    context="Previous"
                  />
                  <IterationPicker
                    version={version}
                    versions={versions}
                    choose={setVersionId}
                    context="Selected Iteration"
                  />
                </div>
              )}
            </div>
          )}
          {overlayCompare && comparison && url ? (
            comparisonUrl ? (
              <ImageOverlayCompare
                key={`${comparison.id}:${version.id}:${previewAttempt}`}
                mode={compareMode === "onion" ? "onion" : "wipe"}
                before={{
                  src: comparisonUrl,
                  srcSet: comparisonImage.srcSet,
                  label: `Iteration ${comparison.version}`
                }}
                after={{ src: url, srcSet: imageSource.srcSet, label: selectedLabel }}
                title={artifact.title}
                failed={() =>
                  setMediaError(
                    "The comparison could not be displayed. Retry or choose another iteration."
                  )
                }
              />
            ) : (
              <Loading label="Loading Comparison Image…" />
            )
          ) : spriteActive ? (
            mediaSource.data ? (
              <Suspense fallback={<Loading label="Loading Frame Stepper…" />}>
                <SpriteStepper
                  key={`${version.id}:${previewAttempt}`}
                  src={mediaSource.data}
                  title={artifact.title}
                  sheet={version.metadata?.sprite}
                  failed={() =>
                    setMediaError(
                      "This spritesheet could not be displayed. Download the file or try again."
                    )
                  }
                />
              </Suspense>
            ) : (
              !mediaSource.error && <Loading label="Loading Spritesheet…" />
            )
          ) : artifact.kind === "image" && url ? (
            <div className={comparison ? "alloy-image-comparison" : undefined}>
              {comparison && (
                <section className="alloy-image-comparison-pane">
                  <IterationPicker
                    version={comparison}
                    versions={versions}
                    choose={chooseComparison}
                    context="Previous"
                  />
                  <ErrorNotice
                    error={comparisonMedia.error}
                    retry={() => void comparisonMedia.refresh()}
                  />
                  {comparisonUrl ? (
                    <img
                      key={`${comparison.id}:${previewAttempt}`}
                      className="alloy-comparison-image"
                      src={comparisonUrl}
                      srcSet={comparisonImage.srcSet}
                      sizes="(max-width: 768px) 100vw, 40vw"
                      width={comparisonImage.width}
                      height={comparisonImage.height}
                      crossOrigin={mediaCrossOrigin(comparisonUrl)}
                      alt={`${artifact.title} · Iteration ${comparison.version}`}
                      onError={() =>
                        setMediaError(
                          "The comparison image could not be displayed. Retry or choose another iteration."
                        )
                      }
                    />
                  ) : (
                    !comparisonMedia.error && <Loading label="Loading Comparison Image…" />
                  )}
                </section>
              )}
              <div className={comparison ? "alloy-image-comparison-pane" : undefined}>
                {comparison && (
                  <IterationPicker
                    version={version}
                    versions={versions}
                    choose={setVersionId}
                    context="Selected Iteration"
                  />
                )}
                <div className="alloy-image-viewport">
                  <div
                    className="alloy-image-canvas"
                    style={{
                      width:
                        imageSize?.url === url
                          ? `min(${zoom * 100}%, calc(var(--alloy-image-fit-height) * ${imageSize.ratio * zoom}))`
                          : `${zoom * 100}%`
                    }}
                  >
                    <img
                      key={`${version.id}:${previewAttempt}`}
                      src={url}
                      srcSet={imageSource.srcSet}
                      sizes={
                        comparison
                          ? "(max-width: 768px) 100vw, 40vw"
                          : "(max-width: 768px) 100vw, 75vw"
                      }
                      width={imageSource.width}
                      height={imageSource.height}
                      crossOrigin={mediaCrossOrigin(url)}
                      alt={artifact.title}
                      draggable={false}
                      onLoad={event => {
                        const image = event.currentTarget;
                        if (image.naturalWidth && image.naturalHeight)
                          setImageSize({
                            url,
                            ratio: image.naturalWidth / image.naturalHeight
                          });
                      }}
                      onError={() =>
                        setMediaError(
                          "This image could not be displayed. Download the file or try again."
                        )
                      }
                      onClick={e => {
                        if (!canPin) return;
                        const box = e.currentTarget.getBoundingClientRect();
                        chooseAnchor({
                          kind: "image",
                          x: Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)),
                          y: Math.max(0, Math.min(1, (e.clientY - box.top) / box.height))
                        });
                      }}
                    />
                    {comments.map(
                      (comment, index) =>
                        comment.anchor.kind === "image" && (
                          <button
                            className={`alloy-image-pin${anchor?.kind === "image" && anchor.x === comment.anchor.x && anchor.y === comment.anchor.y ? " is-active" : ""}`}
                            key={comment.id}
                            style={{
                              left: `${comment.anchor.x * 100}%`,
                              top: `${comment.anchor.y * 100}%`
                            }}
                            onClick={() => {
                              setInspectorOpen(true);
                              setInspectorTab("observations");
                              requestAnimationFrame(() =>
                                document
                                  .getElementById(`alloy-annotation-${comment.id}`)
                                  ?.scrollIntoView({ block: "nearest" })
                              );
                            }}
                            aria-label={`View observation ${index + 1}`}
                          >
                            {index + 1}
                          </button>
                        )
                    )}
                    {anchor?.kind === "image" &&
                      !comments.some(
                        comment =>
                          comment.anchor.kind === "image" &&
                          comment.anchor.x === anchor.x &&
                          comment.anchor.y === anchor.y
                      ) && (
                        <span
                          className="alloy-image-pin selected"
                          style={{
                            left: `${anchor.x * 100}%`,
                            top: `${anchor.y * 100}%`
                          }}
                        >
                          <Plus size={16} />
                        </span>
                      )}
                  </div>
                </div>
              </div>
            </div>
          ) : artifact.kind === "text" || artifact.kind === "code" ? (
            comparison ? (
              <TextDiffView
                kind={artifact.kind}
                before={comparison.text || ""}
                after={version.text || ""}
                beforeLabel={`Iteration ${comparison.version}`}
                afterLabel={selectedLabel}
                selected={anchor}
                select={select}
                carried={carried}
              />
            ) : (
              <div className="alloy-text-comparison">
                <TextPreview
                  version={version}
                  kind={artifact.kind}
                  selected={anchor}
                  select={select}
                  carried={carried}
                />
              </div>
            )
          ) : artifact.kind === "audio" && url ? (
            comparison ? (
              comparisonUrl ? (
                <AudioCompare
                  key={`${comparison.id}:${version.id}`}
                  earlier={{ url: comparisonUrl, label: `Iteration ${comparison.version}` }}
                  selected={{ url, label: selectedLabel }}
                  failed={setMediaError}
                  request={seekRequest}
                  observe={canPin ? seconds => chooseAnchor({ kind: "audio", seconds }) : undefined}
                />
              ) : (
                !comparisonMedia.error && <Loading label="Loading Comparison Audio…" />
              )
            ) : (
              <AudioReview
                key={version.id}
                url={url}
                title={artifact.title}
                marks={comments.flatMap(comment =>
                  comment.anchor.kind === "audio" ? [comment.anchor.seconds] : []
                )}
                player={media}
                failed={setMediaError}
                observe={canPin ? seconds => chooseAnchor({ kind: "audio", seconds }) : undefined}
              />
            )
          ) : artifact.kind === "video" && url ? (
            <div className="alloy-media-preview">
              <video
                ref={media}
                src={url}
                controls
                playsInline
                preload="metadata"
                onError={() =>
                  setMediaError(
                    "Your browser cannot preview this video file. You can download the original."
                  )
                }
              />
              <div className="alloy-actions">
                <button type="button" className="alloy-secondary" onClick={fullscreen.toggle}>
                  <ArrowsOut size={16} aria-hidden="true" />
                  Expand clip
                </button>
                {canComment && (
                  <button
                    className="alloy-secondary"
                    onClick={() =>
                      chooseAnchor({
                        kind: "video",
                        seconds: media.current?.currentTime || 0
                      })
                    }
                  >
                    Add an Observation at Current Time
                  </button>
                )}
              </div>
            </div>
          ) : artifact.kind === "model" && url && !mediaError ? (
            <Suspense fallback={<Loading label="Loading 3D Viewer…" />}>
              <ModelTurntable
                key={`${version.id}:${previewAttempt}`}
                url={url}
                title={artifact.title}
                view={modelView}
                failed={setMediaError}
                saveView={
                  canPin
                    ? view => chooseAnchor({ kind: "model", ...view, label: "Saved View" })
                    : undefined
                }
              />
            </Suspense>
          ) : artifact.kind === "build" ? (
            <BuildPlayer
              artifactId={artifact.id}
              version={version}
              title={artifact.title}
              observations={comments}
              anchor={anchor}
              setAnchor={chooseAnchor}
              canObserve={canPin}
            />
          ) : ["image", "audio", "video", "model"].includes(artifact.kind) && !url ? (
            !mediaError && !mediaSource.error && <Loading label="Loading File…" />
          ) : (
            <Empty icon={File} title="Original File">
              <p>
                {artifact.kind === "model"
                  ? "Download the original model to open it in your own tools."
                  : "Download this file to open it in a compatible application."}
              </p>
              {version.mediaId && (
                <button className="alloy-secondary" onClick={() => void urlAction.run(download)}>
                  <DownloadSimple size={18} /> Download File
                </button>
              )}
            </Empty>
          )}
          {!comparison && (
            <div className="alloy-canvas-pill" role="toolbar" aria-label="Canvas Controls">
              {canComment && (
                <button
                  type="button"
                  className={`alloy-canvas-pill-btn${pinMode ? " is-active" : ""}`}
                  aria-pressed={pinMode}
                  onClick={openPinAction}
                >
                  <MapPin size={15} aria-hidden="true" />
                  <span>{pinMode ? "Cancel Pin" : "Pin Observation"}</span>
                </button>
              )}
              {artifact.kind === "image" && (spriteActive || !!version.metadata?.sprite) && (
                <button
                  type="button"
                  className={`alloy-canvas-pill-btn${spriteActive ? " is-active" : ""}`}
                  aria-pressed={spriteActive}
                  onClick={() => {
                    setAnchor(undefined);
                    setSpriteChoice(spriteActive ? "off" : "on");
                  }}
                >
                  <FilmStrip size={15} aria-hidden="true" />
                  <span>Step Frames</span>
                </button>
              )}
              {artifact.kind === "image" && !spriteActive && (
                <div className="alloy-canvas-pill-zoom" role="group" aria-label="Zoom">
                  <button
                    type="button"
                    className="alloy-icon"
                    aria-label="Zoom Out"
                    disabled={zoom <= 0.5}
                    onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
                  >
                    <MagnifyingGlassMinus size={15} />
                  </button>
                  <span className="alloy-canvas-pill-percent">{Math.round(zoom * 100)}%</span>
                  <button
                    type="button"
                    className="alloy-icon"
                    aria-label="Zoom In"
                    disabled={zoom >= 4}
                    onClick={() => setZoom(Math.min(4, zoom + 0.25))}
                  >
                    <MagnifyingGlassPlus size={15} />
                  </button>
                </div>
              )}
              <button
                type="button"
                className="alloy-icon"
                aria-label={fullscreen.active ? "Exit Fullscreen" : "View Fullscreen"}
                data-tooltip={fullscreen.active ? "Exit Fullscreen" : "Focus"}
                onClick={fullscreen.toggle}
              >
                {fullscreen.active ? <ArrowsIn size={16} /> : <ArrowsOut size={16} />}
              </button>
              {version.mediaId && (
                <button
                  type="button"
                  className="alloy-icon"
                  aria-label="Download Contribution"
                  data-tooltip="Download"
                  disabled={urlAction.pending}
                  onClick={() => void urlAction.run(download)}
                >
                  <DownloadSimple size={16} />
                </button>
              )}
            </div>
          )}
        </figure>
        <p id={`contribution-guidance-${id}`} className="sr-only">
          {!canComment
            ? "Read-only view. You need permission to post in this conversation to add observations."
            : artifact.kind === "image"
              ? "Select a spot on the image to add an observation."
              : artifact.kind === "text" || artifact.kind === "code"
                ? "Select a line for your observation."
                : artifact.kind === "build"
                  ? "Play the build, then use Pin an Observation to choose a spot."
                  : artifact.kind === "model"
                    ? "Orbit the model, then add an observation from the current view."
                    : artifact.kind === "audio" || artifact.kind === "video"
                      ? "Play to any timestamp, then add an observation at the current time."
                      : "Observations stay attached to this iteration."}
        </p>
      </div>
      {compact && !inspectorOpen && (
        <div className="alloy-inspector-sheet-bar" role="region" aria-label="Inspector Bar">
          <button
            type="button"
            className="alloy-inspector-sheet-trigger"
            onClick={() => {
              setInspectorTab("observations");
              setInspectorOpen(true);
            }}
          >
            <span>Observations ({comments.length})</span>
          </button>
          <button
            type="button"
            className="alloy-inspector-sheet-trigger"
            onClick={() => {
              setInspectorTab("iterations");
              setInspectorOpen(true);
            }}
          >
            <span>Iterations ({versions.length})</span>
          </button>
          <button
            type="button"
            className="alloy-inspector-sheet-trigger"
            onClick={() => {
              setInspectorTab("details");
              setInspectorOpen(true);
            }}
          >
            <span>Details</span>
            <CaretUp size={15} aria-hidden="true" />
          </button>
        </div>
      )}
      {compact && inspectorOpen && (
        <div
          className="alloy-inspector-backdrop"
          aria-hidden="true"
          onClick={() => setInspectorOpen(false)}
        />
      )}
      {/* Hidden rather than removed when collapsed, so a draft observation survives. */}
      <aside
        ref={inspectorRef}
        id={`alloy-inspector-${id}`}
        className="alloy-inspector"
        aria-label="Inspector"
        hidden={!inspectorOpen}
      >
        <div className="alloy-inspector-sheet-handle" aria-hidden="true" />
        {/* Shown on phones only (workbench.css), where the inspector opens as a bottom sheet. */}
        <button
          type="button"
          className="alloy-icon alloy-inspector-close"
          aria-label="Close Inspector"
          onClick={() => setInspectorOpen(false)}
        >
          <X size={20} />
        </button>
        <div className="alloy-inspector-tabs" role="tablist" aria-label="Inspector">
          {(
            [
              ["observations", observationLabel],
              ["iterations", `Iterations (${versions.length})`],
              ...(showAcceptance ? ([["acceptance", "Acceptance"]] as const) : []),
              ["details", "Details"]
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              id={`alloy-inspector-tab-${value}-${id}`}
              aria-selected={shownTab === value}
              aria-controls={`alloy-inspector-panel-${value}-${id}`}
              onClick={() => setInspectorTab(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <section
          className="alloy-annotations"
          role="tabpanel"
          id={`alloy-inspector-panel-observations-${id}`}
          aria-labelledby={`observations-${id}`}
          hidden={shownTab !== "observations"}
        >
          <h2 id={`observations-${id}`} className="sr-only">
            Observations · Iteration {version.version} · {comments.length} Loaded
          </h2>
          <div id={`observation-list-${id}`} className="alloy-observation-list">
            {comments.map((comment, index) => (
              <article
                id={`alloy-annotation-${comment.id}`}
                className="alloy-annotation"
                key={comment.id}
              >
                <Avatar
                  person={comment.author || members.find(p => p.id === comment.authorId)}
                  small
                />
                <div>
                  <div className="alloy-message-meta">
                    <strong>
                      {(comment.author || members.find(p => p.id === comment.authorId))?.name ||
                        "Member"}
                    </strong>
                  </div>
                  <button
                    className="alloy-anchor-label"
                    onClick={() => {
                      setAnchor(comment.anchor);
                      if (comment.anchor.kind === "audio" || comment.anchor.kind === "video") {
                        if (media.current) media.current.currentTime = comment.anchor.seconds;
                        setSeekRequest({ seconds: comment.anchor.seconds, at: Date.now() });
                      }
                      if (comment.anchor.kind === "model")
                        setModelView({
                          position: comment.anchor.position,
                          target: comment.anchor.target
                        });
                    }}
                  >
                    {anchorLabel(comment.anchor, index + 1)}
                  </button>
                  <p className="alloy-observation-date">
                    Iteration {version.version} ·{" "}
                    <time dateTime={comment.createdAt}>{humanDate(comment.createdAt)}</time>
                  </p>
                  {comment.body && <p>{comment.body}</p>}
                  {comment.mediaId && (
                    <ObservationAttachment mediaId={comment.mediaId} media={comment.media} />
                  )}
                </div>
              </article>
            ))}
            {!comments.length && <p className="alloy-muted">No Observations on This Iteration</p>}
            {state.data?.nextAnnotation && (
              <button
                className="alloy-secondary"
                disabled={paging.pending}
                onClick={() => void paging.run(moreAnnotations)}
              >
                More Observations
              </button>
            )}
            {written && earlierObservations.error && (
              <ErrorNotice
                error="Observations from earlier iterations could not be loaded."
                retry={() => void earlierObservations.refresh()}
              />
            )}
            {carried.length > 0 && (
              <section
                className={styles.carriedObservations}
                aria-labelledby={`carried-observations-${id}`}
              >
                <h3 id={`carried-observations-${id}`}>Still Applies From Earlier Iterations</h3>
                <p className="alloy-muted">
                  These lines have not changed since the observation was written.
                </p>
                {carried.map(item => {
                  const writer =
                    item.annotation.author || members.find(p => p.id === item.annotation.authorId);
                  return (
                    <article className="alloy-annotation" key={item.annotation.id}>
                      <Avatar person={writer} small />
                      <div>
                        <div className="alloy-message-meta">
                          <strong>{writer?.name || "Member"}</strong>
                        </div>
                        <button
                          className="alloy-anchor-label"
                          onClick={() =>
                            setAnchor({
                              kind: artifact.kind === "code" ? "code" : "text",
                              startLine: item.startLine,
                              endLine: item.endLine
                            })
                          }
                        >
                          Line {item.startLine}
                          {item.endLine !== item.startLine ? `–${item.endLine}` : ""}
                        </button>
                        <p className="alloy-observation-date">
                          From Iteration {item.fromVersion} ·{" "}
                          <time dateTime={item.annotation.createdAt}>
                            {humanDate(item.annotation.createdAt)}
                          </time>
                        </p>
                        {item.annotation.body && <p>{item.annotation.body}</p>}
                        {item.annotation.mediaId && (
                          <ObservationAttachment
                            mediaId={item.annotation.mediaId}
                            media={item.annotation.media}
                          />
                        )}
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </div>
          {canComment &&
            (composerOpen || anchor || body ? (
              <form
                className="alloy-stack alloy-annotation-form"
                onSubmit={e => {
                  e.preventDefault();
                  void action.run(async () => {
                    await alloyApi.annotate(id, {
                      versionId: version.id,
                      body,
                      anchor: anchor || { kind: "file", label: "General Observation" },
                      ...(attachment.media ? { mediaId: attachment.media.id } : {})
                    });
                    if (!isCurrentTask()) return;
                    setBody("");
                    setAnchor(undefined);
                    attachment.clear();
                  });
                }}
              >
                <div className="alloy-list-row">
                  <label htmlFor={`alloy-feedback-${id}`}>Observation</label>
                  {anchor && (
                    <button
                      type="button"
                      className="alloy-text-action"
                      disabled={action.pending}
                      onClick={() => setAnchor(undefined)}
                    >
                      {anchorLabel(anchor)} <X size={14} />
                    </button>
                  )}
                </div>
                <textarea
                  ref={observationInput}
                  id={`alloy-feedback-${id}`}
                  onKeyDown={submitMessageOnEnter}
                  disabled={action.pending}
                  rows={3}
                  placeholder={
                    attachment.media
                      ? "Add a note to go with your attachment (optional)."
                      : "What’s working? What could be better?"
                  }
                  value={body}
                  required={!attachment.media}
                  maxLength={5000}
                  onChange={e => setBody(e.target.value)}
                />
                <AttachmentControls attachment={attachment} disabled={action.pending} />
                <button className="alloy-primary" disabled={action.pending || attachment.processing}>
                  Add an Observation
                </button>
              </form>
            ) : (
              <button
                type="button"
                className="alloy-observation-trigger"
                onClick={() => {
                  setComposerOpen(true);
                  requestAnimationFrame(() => observationInput.current?.focus());
                }}
              >
                Add an observation…
              </button>
            ))}
        </section>
        <section
          className="alloy-version-history"
          role="tabpanel"
          id={`alloy-inspector-panel-iterations-${id}`}
          aria-labelledby={`alloy-inspector-tab-iterations-${id}`}
          hidden={shownTab !== "iterations"}
        >
          {iterations.loading && <Loading label="Loading Iterations..." />}
          <ErrorNotice
            error={iterations.error || paging.error}
            retry={() => void iterations.refresh()}
          />
          {iterations.data?.nextVersion && (
            <button
              className="alloy-secondary"
              disabled={paging.pending}
              onClick={() => void paging.run(moreIterations)}
            >
              Earlier Iterations
            </button>
          )}
          {versions.map(v => (
            <div className="alloy-list-row alloy-iteration-row" key={v.id}>
              <button
                className="alloy-iteration-choice"
                type="button"
                aria-pressed={v.id === version.id}
                onClick={() => {
                  setVersionId(v.id);
                  setAnchor(undefined);
                }}
              >
                <span>Iteration {v.version}</span>
                <small>{humanDate(v.createdAt)}</small>
                {v.notes && <span className="alloy-iteration-notes">{v.notes}</span>}
              </button>
              {comparableKinds.includes(artifact.kind) && v.id !== version.id && (
                <button
                  className="alloy-secondary alloy-iteration-compare"
                  type="button"
                  aria-pressed={compareId === v.id}
                  onClick={() => chooseComparison(comparison?.id === v.id ? "" : v.id)}
                >
                  {compareId === v.id ? "Stop Comparing" : "Compare"}
                </button>
              )}
            </div>
          ))}
        </section>
        {showAcceptance && (
          <section
            className="alloy-inspector-panel"
            role="tabpanel"
            id={`alloy-inspector-panel-acceptance-${id}`}
            aria-labelledby={`alloy-inspector-tab-acceptance-${id}`}
            hidden={shownTab !== "acceptance"}
          >
            <IterationAcceptance
              state={acceptance}
              artifactId={artifact.id}
              versionId={version.id}
              version={version.version}
            />
          </section>
        )}
        <section
          className="alloy-inspector-panel alloy-inspector-details"
          role="tabpanel"
          id={`alloy-inspector-panel-details-${id}`}
          aria-labelledby={`alloy-inspector-tab-details-${id}`}
          hidden={shownTab !== "details"}
        >
          <dl>
            <dt>File</dt>
            <dd>{version.metadata?.downloadName || artifact.title}</dd>
            <dt>Type</dt>
            <dd>{artifact.kind}</dd>
            <dt>Iteration</dt>
            <dd>
              {version.version} · {humanDate(version.createdAt)}
            </dd>
          </dl>
          <div className="alloy-actions alloy-inspector-detail-actions">
            {version.mediaId && (
              <button
                type="button"
                className="alloy-secondary"
                disabled={urlAction.pending}
                onClick={() => void urlAction.run(download)}
              >
                <DownloadSimple size={18} /> Download
              </button>
            )}
            {conversation.permissions.pinMessages && (
              <AnchorContribution
                conversationId={conversation.id}
                artifactId={artifact.id}
                title={artifact.title}
              />
            )}
          </div>
          {otherWork.length > 0 && (
            <section className="alloy-related-work">
              <h3>Also in This Conversation</h3>
              <div className="alloy-related-list">
                {otherWork.map(item => (
                  <Link
                    key={item.id}
                    to={contributionPath(
                      conversation.id,
                      item.id,
                      workbenchReturn(conversation, params.get("returnTo"))
                    )}
                    className="alloy-related-item"
                  >
                    <File size={22} />
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {item.kind} · Iteration {item.latestVersion}
                      </small>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </section>
      </aside>
      {acceptanceModalOpen && showAcceptance && (
        <IterationAcceptanceDialog
          state={acceptance}
          artifactId={artifact.id}
          versionId={version.id}
          version={version.version}
          close={() => setAcceptanceModalOpen(false)}
        />
      )}
    </section>
  );
}
