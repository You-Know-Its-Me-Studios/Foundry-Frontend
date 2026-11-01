import { useEffect, useRef, useState, type FormEvent } from "react";
import { useUploadDestination, useUploadPicker, selectUploadFiles } from "../uploads/hooks";
import { ExistingFilePicker } from "../files/MyFiles";
import type { MediaAttachment } from "../domain/models";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowUpRight,
  ClockCounterClockwise,
  DownloadSimple,
  File,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Plus,
  X,
} from "@phosphor-icons/react";
import { useApp, usePerson } from "../app/state";
import {
  alloyApi,
  type Anchor,
  type Artifact,
  type ArtifactVersion,
  type Conversation,
  type Person,
} from "./api";
import {
  errorText,
  humanDate,
  useAction,
  useResource,
  useTaskScope,
  useAlloy,
} from "./state";
import {
  Avatar,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  TaskPage,
  Select,
} from "./ui";

import { contributionPath } from "./workbenchNavigation";
import { ActionPopover } from "./ActionPopover";
import { submitMessageOnEnter } from "./messageKeyboard";

const intentLabels = {
  "just-sharing": "Take a Look",
  feedback: "Help Shape This",
  "ready-review": "Ready for a Closer Look",
};
export function ArtifactCreator({
  conversationId,
  anchor,
  close,
  done,
  initialKind,
}: {
  conversationId: string;
  anchor: HTMLButtonElement | null;
  close: () => void;
  done: (artifact: Artifact) => void;
  initialKind?: Artifact["kind"];
}) {
  const isCurrentTask = useTaskScope(conversationId);
  const { services } = useApp();
  const [title, setTitle] = useState(""),
    [kind, setKind] = useState<Artifact["kind"]>(initialKind || "image"),
    [intent, setIntent] = useState("just-sharing"),
    [text, setText] = useState(""),
    [notes, setNotes] = useState(""),
    [media, setMedia] = useState<{ id: string; name: string }>();
  const action = useAction(),
    upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `artifact:new:${conversationId}:${kind}`;
  const [existingFiles, setExistingFiles] = useState(false);
  useEffect(() => { if (initialKind && initialKind !== kind && ["image", "code", "text", "file"].includes(initialKind)) { setMedia(undefined); setKind(initialKind); } }, [initialKind]);
  const supersedeUpload = useUploadDestination<MediaAttachment>(uploadDestination, media => { upload.clearError(); setMedia({ id: media.id, name: media.name }); if (!title) setTitle(media.name.slice(0, 100)); });
  async function submit(e: FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      if (!["text", "code"].includes(kind) && !media) throw new Error("Upload or choose a file first.");
      const artifact = await alloyApi.createArtifact(conversationId, {
        title,
        kind,
        intent,
        text: kind === "text" || kind === "code" ? text : undefined,
        mediaId: media?.id,
        notes,
      });
      if (isCurrentTask()) {
        setTitle("");
        setKind("image");
        setIntent("just-sharing");
        setText("");
        setNotes("");
        setMedia(undefined);
        upload.clearError();
        done(artifact);
      }
    });
  }
  return (
    <ActionPopover title="Add to Workbench" anchor={anchor} close={close}>
      <form className="alloy-stack" onSubmit={submit}>
        <fieldset
          className="alloy-stack alloy-page-fields"
          disabled={action.pending || upload.pending}
        >
          <ErrorNotice error={action.error || upload.error} />
          <Field label="Title">
            <input
              value={title}
              required
              maxLength={100}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Field>
          <Field label="Contribution Type">
            <Select
              value={kind}
              onChange={(e) => {
                setKind(e.target.value as Artifact["kind"]);
                setMedia(undefined);
              }}
            >
              <option value="image">Image</option>
              <option value="text">Writing</option>
              <option value="code">Code</option>
              <option value="file">Plain Text File</option>
            </Select>
          </Field>
          <Field label="Sharing Purpose">
            <Select
              value={intent}
              onChange={(e) => setIntent(e.target.value)}
            >
              {Object.entries(intentLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          {kind === "text" || kind === "code" ? (
            <Field label={kind === "code" ? "Code" : "Text"}>
              <textarea
                rows={4}
                className={kind === "code" ? "alloy-code-input" : ""}
                value={text}
                required
                maxLength={200000}
                onChange={(e) => setText(e.target.value)}
                spellCheck={kind !== "code"}
              />
            </Field>
          ) : (
            <Field
              label="File"
              hint={
                kind === "image"
                  ? "PNG, JPEG, WebP, or GIF."
                  : "UTF-8 plain text or Markdown files."
              }
            >
              <button type="button" className="alloy-secondary" disabled={upload.pending} onClick={() => openPicker({ destination: "New Workbench Contribution", accept: kind === "image" ? "image/png,image/jpeg,image/webp,image/gif" : "text/plain,text/markdown,.txt,.md", multiple: false, hint: kind === "image" ? "PNG, JPEG, WebP, or GIF." : "UTF-8 plain text or Markdown.", choose: files => selectUploadFiles(upload.run, () => services.media.upload(files[0], { destination: { key: uploadDestination, label: "New Workbench Contribution", href: `/alloy/messages/${conversationId}?uploadWork=${kind}`, replace: true } })) })}>Upload File(s)</button>
            </Field>
          )}
          {media && <p className="alloy-muted">{media.name} uploaded</p>}
          {!["text", "code"].includes(kind) && <button type="button" className="text-link" onClick={() => setExistingFiles(true)}>Choose From My Files</button>}
          {existingFiles && <ExistingFilePicker accept={kind === "image" ? ["image/png", "image/jpeg", "image/webp", "image/gif"] : ["text/plain", "text/markdown"]} close={() => setExistingFiles(false)} choose={row => { supersedeUpload(); setMedia({ id: row.id, name: row.name }); if (!title) setTitle(row.name.slice(0, 100)); setExistingFiles(false); }} />}
          <Field label="Context (Optional)">
            <textarea
              rows={2}
              value={notes}
              maxLength={4000}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </fieldset>
        <div className="alloy-popover-actions">
          <button type="button" className="alloy-secondary" onClick={close}>Cancel</button>
          <button
            className="alloy-primary"
            disabled={
              action.pending ||
              upload.pending ||
              (!(kind === "code" || kind === "text") && !media)
            }
          >
            <Plus size={18} />
            {upload.pending
              ? "Uploading…"
              : action.pending
                ? "Adding to Workbench…"
                : "Add to Workbench"}
          </button>
        </div>
      </form>
    </ActionPopover>
  );
}
export function Worktable({
  id,
  conversation,
  members,
  related = [],
  close,
}: {
  id: string;
  conversation: Conversation;
  members: Person[];
  related?: Artifact[];
  close: () => void;
}) {
  const isCurrentTask = useTaskScope(id), global = useAlloy();
  const [params, setParams] = useSearchParams();
  const versionId = params.get("iteration") || "";
  const [history, setHistory] = useState(false), [compareId, setCompareId] = useState("");
  const state = useResource(signal => alloyApi.artifact(id, signal, { ...(versionId ? { versionId } : {}) }), `${id}:${versionId}`);
  const iterations = useResource(signal => history ? alloyApi.artifact(id, signal, { history: true }) : Promise.resolve(undefined), `${id}:iterations:${history}`);
  const { services } = useApp(), person = usePerson()!;
  const [url, setUrl] = useState(""), [mediaError, setMediaError] = useState(""), [zoom, setZoom] = useState(1), [anchor, setAnchor] = useState<Anchor>(), [body, setBody] = useState("");
  const paging = useAction(), accessEpoch = useRef(0);
  useEffect(() => global.messaging.onEvent(event => {
    if (event.type === "reset" || /^(access|membership|community)\./.test(event.type) || event.type === "conversation.revoked" && event.conversationId === conversation.id) {
      accessEpoch.current++; state.invalidate(); iterations.invalidate();
      if (event.type !== "conversation.revoked") { void state.refresh(); if (history) void iterations.refresh(); }
    } else if (event.targetId === id && /^(artifact|annotation)\./.test(event.type)) { void state.refresh(); if (history) void iterations.refresh(); }
  }), [id, versionId, history, conversation.id, global.messaging, state.refresh, iterations.refresh]);
  async function moreIterations() {
    const before = iterations.data?.nextVersion; if (!before) return;
    const epoch = accessEpoch.current;
    const page = await alloyApi.artifact(id, undefined, { history: true, before });
    if (!isCurrentTask() || epoch !== accessEpoch.current) return;
    iterations.setData(previous => previous ? { ...page, versions: [...new Map([...previous.versions, ...page.versions].map(v => [v.id, v])).values()].sort((a, b) => a.version - b.version) } : page);
  }
  async function moreAnnotations() {
    const afterAnnotation = state.data?.nextAnnotation; if (!afterAnnotation) return;
    const epoch = accessEpoch.current;
    const page = await alloyApi.artifact(id, undefined, { ...(versionId ? { versionId } : {}), afterAnnotation });
    if (!isCurrentTask() || epoch !== accessEpoch.current) return;
    state.setData(previous => previous ? { ...page, annotations: [...new Map([...previous.annotations, ...page.annotations].map(a => [a.id, a])).values()] } : page);
  }
  const [imageSize, setImageSize] = useState<{ url: string; ratio: number }>();
  const addVersion = params.get("version") === "new";
  function setVersionId(value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set("iteration", value); else next.delete("iteration");
    setParams(next);
  }
  function setAddVersion(open: boolean) {
    if (!isCurrentTask()) return;
    const next = new URLSearchParams(params);
    if (open) next.set("version", "new");
    else next.delete("version");
    setParams(next);
  }
  const media = useRef<HTMLVideoElement & HTMLAudioElement>(null);
  const action = useAction(state.refresh),
    urlAction = useAction();
  const versions = [...new Map([...(iterations.data?.versions || []), ...(state.data?.versions || [])].map(v => [v.id, v])).values()].sort((a, b) => a.version - b.version),
    version = versions.find((v) => v.id === versionId) || versions.at(-1),
    artifact = state.data?.artifact,
    comparison = versions.find((v) => v.id === compareId);
  useEffect(() => {
    setAnchor(undefined);
    setCompareId("");
    setZoom(1);
    setBody("");
  }, [id]);
  useEffect(() => {
    let active = true;
    setUrl("");
    setMediaError("");
    if (version?.mediaId)
      void services.media
        .url(version.mediaId)
        .then((result) => {
          if (active) setUrl(result);
        })
        .catch((e) => {
          if (active) setMediaError(errorText(e));
        });
    return () => {
      active = false;
    };
  }, [version?.mediaId, services]);
  async function download() {
    if (!version?.mediaId) return;
    const target = await services.media.url(version.mediaId);
    const a = document.createElement("a");
    a.href = target;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.download =
      version.metadata?.downloadName || artifact?.title || "download";
    a.click();
  }
  if (state.loading)
    return (
      <section className="alloy-worktable">
        <Loading label="Opening Contribution…" />
      </section>
    );
  if (!artifact || !version)
    return (
      <section className="alloy-worktable">
        <ErrorNotice
          error={state.error || "This contribution has no available iteration."}
          retry={() => void state.refresh()}
        />
        <button onClick={close}>Close Contribution</button>
      </section>
    );
  const canRevise =
    conversation.permissions.send &&
    artifact.ownerId === person.id &&
    ["image", "text", "code", "file"].includes(artifact.kind);
  if (addVersion && !canRevise)
    return (
      <section className="alloy-worktable">
        <ErrorNotice error="You do not have permission to publish a new iteration here." />
        <button
          className="alloy-secondary"
          onClick={() => setAddVersion(false)}
        >
          Back to Workbench
        </button>
      </section>
    );
  if (addVersion)
    return (
      <section className="alloy-worktable">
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
              setVersionId("");
              setCompareId("");
            }}
          />
        )}
      </section>
    );
  const comments = (state.data?.annotations || []).filter(
      (a) => a.versionId === version.id,
    ),
    author = members.find((m) => m.id === artifact.ownerId),
    canComment = conversation.permissions.send;
  return (
    <section
      className="alloy-worktable"
      aria-label={`Contribution: ${artifact.title}`}
    >
      <header className="alloy-worktable-title">
        <div>
          <h2>{artifact.title}</h2>
          <div className="alloy-artifact-byline">
            <Avatar person={author} small />
            <span>
              {artifact.intent ? intentLabels[artifact.intent] : "Contribution"}{" "}
              · Shared by {author?.name || "a member"}
            </span>
          </div>
        </div>
        <button
          className="alloy-icon"
          aria-label="Close Contribution"
          onClick={close}
        >
          <X size={21} />
        </button>
      </header>
      <ErrorNotice
        error={state.error || action.error || urlAction.error || mediaError}
        retry={() => void state.refresh()}
      />
      <figure
        className="alloy-viewer"
        aria-label={`Iteration ${version.version} of ${artifact.title}`}
      >
        <div className="alloy-viewer-toolbar">
          <span>Iteration {version.version}</span>
          <div className="alloy-actions">
            {artifact.kind === "image" && (
              <>
                <button
                  className="alloy-icon"
                  aria-label="Zoom Out"
                  disabled={zoom <= 0.5}
                  onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
                >
                  <MagnifyingGlassMinus size={18} />
                </button>
                <span>{Math.round(zoom * 100)}%</span>
                <button
                  className="alloy-icon"
                  aria-label="Zoom In"
                  disabled={zoom >= 4}
                  onClick={() => setZoom(Math.min(4, zoom + 0.25))}
                >
                  <MagnifyingGlassPlus size={18} />
                </button>
              </>
            )}
            <button onClick={() => setHistory(!history)}>
              <ClockCounterClockwise size={18} /> Iterations
            </button>
          </div>
        </div>
        {artifact.kind === "image" && url ? (
          <div className="alloy-image-viewport">
            <div
              className="alloy-image-canvas"
              style={{
                width:
                  imageSize?.url === url
                    ? `min(${zoom * 100}%, calc(var(--alloy-image-fit-height) * ${imageSize.ratio * zoom}))`
                    : `${zoom * 100}%`,
              }}
            >
              <img
                src={url}
                alt={artifact.title}
                draggable={false}
                onLoad={(event) => {
                  const image = event.currentTarget;
                  if (image.naturalWidth && image.naturalHeight)
                    setImageSize({
                      url,
                      ratio: image.naturalWidth / image.naturalHeight,
                    });
                }}
                onError={() =>
                  setMediaError(
                    "This image could not be displayed. Download the file or try again.",
                  )
                }
                onClick={(e) => {
                  if (!canComment || action.pending) return;
                  const box = e.currentTarget.getBoundingClientRect();
                  setAnchor({
                    kind: "image",
                    x: Math.max(
                      0,
                      Math.min(1, (e.clientX - box.left) / box.width),
                    ),
                    y: Math.max(
                      0,
                      Math.min(1, (e.clientY - box.top) / box.height),
                    ),
                  });
                }}
              />
              {comments.map(
                (comment, index) =>
                  comment.anchor.kind === "image" && (
                    <button
                      className="alloy-image-pin"
                      key={comment.id}
                      style={{
                        left: `${comment.anchor.x * 100}%`,
                        top: `${comment.anchor.y * 100}%`,
                      }}
                      onClick={() =>
                        document
                          .getElementById(`alloy-annotation-${comment.id}`)
                          ?.scrollIntoView({ block: "nearest" })
                      }
                      aria-label={`View observation ${index + 1}`}
                    >
                      {index + 1}
                    </button>
                  ),
              )}
              {anchor?.kind === "image" && (
                <span
                  className="alloy-image-pin selected"
                  style={{
                    left: `${anchor.x * 100}%`,
                    top: `${anchor.y * 100}%`,
                  }}
                >
                  <Plus size={16} />
                </span>
              )}
            </div>
          </div>
        ) : artifact.kind === "text" || artifact.kind === "code" ? (
          <div
            className={`alloy-text-comparison${comparison ? " comparing" : ""}`}
          >
            {comparison && (
              <TextPreview
                version={comparison}
                kind={artifact.kind}
                label={`Iteration ${comparison.version}`}
              />
            )}
            <TextPreview
              version={version}
              kind={artifact.kind}
              label={comparison ? `Iteration ${version.version}` : undefined}
              selected={anchor}
              select={canComment && !action.pending ? setAnchor : undefined}
            />
          </div>
        ) : artifact.kind === "audio" && url ? (
          <div className="alloy-media-preview">
            <audio
              ref={media}
              src={url}
              controls
              preload="metadata"
              onError={() =>
                setMediaError(
                  "Your browser cannot preview this audio file. You can download the original.",
                )
              }
            />
            {canComment && (
              <button
                className="alloy-secondary"
                onClick={() =>
                  setAnchor({
                    kind: "audio",
                    seconds: media.current?.currentTime || 0,
                  })
                }
              >
                Add an Observation at Current Time
              </button>
            )}
          </div>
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
                  "Your browser cannot preview this video file. You can download the original.",
                )
              }
            />
            {canComment && (
              <button
                className="alloy-secondary"
                onClick={() =>
                  setAnchor({
                    kind: "video",
                    seconds: media.current?.currentTime || 0,
                  })
                }
              >
                Add an Observation at Current Time
              </button>
            )}
          </div>
        ) : artifact.kind === "image" ||
          artifact.kind === "audio" ||
          artifact.kind === "video" ? (
          !mediaError && <Loading label="Loading File…" />
        ) : (
          <Empty title="Original File">
            <p>
              {artifact.kind === "model"
                ? "3D preview is not available yet. Download the original model to open it in your tools."
                : "Download this file to open it in a compatible application."}
            </p>
            {version.mediaId && (
              <button
                className="alloy-secondary"
                onClick={() => void urlAction.run(download)}
              >
                <DownloadSimple size={18} /> Download File
              </button>
            )}
          </Empty>
        )}
        <figcaption className="alloy-viewer-footer alloy-work-caption">
          <div>
            <File size={21} />
            <span>
              <strong>
                {version.metadata?.downloadName || artifact.title}
              </strong>
              <small>
                {artifact.kind} · Iteration {version.version} ·{" "}
                {humanDate(version.createdAt)}
              </small>
            </span>
          </div>
          {version.mediaId && (
            <button onClick={() => void urlAction.run(download)}>
              <DownloadSimple size={19} /> Download
            </button>
          )}
        </figcaption>
      </figure>
      {history && (
        <div className="alloy-version-history">
          <h3>Iterations</h3>
          {iterations.loading && <Loading label="Loading Iterations..." />}
          <ErrorNotice error={iterations.error || paging.error} retry={() => void iterations.refresh()} />
          {iterations.data?.nextVersion && <button disabled={paging.pending} onClick={() => void paging.run(moreIterations)}>Earlier Iterations</button>}
          {versions.map((v) => (
            <div className="alloy-list-row" key={v.id}>
              <button
                className={v.id === version.id ? "active" : ""}
                onClick={() => {
                  setVersionId(v.id);
                  setAnchor(undefined);
                }}
              >
                <span>Iteration {v.version}</span>
                <small>
                  {humanDate(v.createdAt)}
                  {v.notes ? ` · ${v.notes}` : ""}
                </small>
              </button>
              {(artifact.kind === "code" || artifact.kind === "text") &&
                v.id !== version.id && (
                  <button
                    onClick={() => setCompareId(compareId === v.id ? "" : v.id)}
                  >
                    {compareId === v.id ? "Stop Comparing" : "Compare Iterations"}
                  </button>
                )}
            </div>
          ))}
        </div>
      )}
      {state.data?.nextAnnotation && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(moreAnnotations)}>More Observations</button>}
      <div className="alloy-worktable-actions">
        {canRevise && (
          <button
            className="alloy-secondary"
            onClick={() => setAddVersion(true)}
          >
            <Plus size={17} /> Add an Iteration
          </button>
        )}
        <p className="alloy-muted">
          {!canComment
            ? "Viewing this iteration. Observations require permission to send in this conversation."
            : artifact.kind === "image"
              ? "Select a spot on the image to add an observation."
              : artifact.kind === "text" || artifact.kind === "code"
                ? "Select a line for your observation."
                : "Observations stay attached to this iteration."}
        </p>
      </div>
      {version.notes && <p className="alloy-version-notes">{version.notes}</p>}
      {related.some((item) => item.id !== artifact.id) && (
        <section className="alloy-related-work">
          <h3>Also in This Conversation</h3>
          <div className="alloy-related-list">
            {related
              .filter((item) => item.id !== artifact.id)
              .map((item) => (
                <Link
                  key={item.id}
                  to={`?artifact=${encodeURIComponent(item.id)}`}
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
      <section className="alloy-annotations">
        <h3>
          Observations on This Iteration <span>{comments.length}</span>
        </h3>
        {comments.map((comment, index) => (
          <article
            id={`alloy-annotation-${comment.id}`}
            className="alloy-annotation"
            key={comment.id}
          >
            <Avatar
              person={members.find((p) => p.id === comment.authorId)}
              small
            />
            <div>
              <div className="alloy-message-meta">
                <strong>
                  {members.find((p) => p.id === comment.authorId)?.name ||
                    "Member"}
                </strong>
                <time dateTime={comment.createdAt}>
                  {humanDate(comment.createdAt)}
                </time>
              </div>
              <button
                className="alloy-anchor-label"
                onClick={() => {
                  setAnchor(comment.anchor);
                  if (
                    (comment.anchor.kind === "audio" ||
                      comment.anchor.kind === "video") &&
                    media.current
                  )
                    media.current.currentTime = comment.anchor.seconds;
                }}
              >
                {anchorLabel(comment.anchor, index + 1)}
              </button>
              <p>{comment.body}</p>
            </div>
          </article>
        ))}
        {canComment && (
          <form
            className="alloy-stack alloy-annotation-form"
            onSubmit={(e) => {
              e.preventDefault();
              void action.run(async () => {
                await alloyApi.annotate(id, {
                  versionId: version.id,
                  body,
                  anchor: anchor || { kind: "file", label: "General Observation" },
                });
                setBody("");
                setAnchor(undefined);
              });
            }}
          >
            <div className="alloy-list-row">
              <label htmlFor={`alloy-feedback-${id}`}>Observation</label>
              {anchor && (
                <button
                  type="button"
                  disabled={action.pending}
                  onClick={() => setAnchor(undefined)}
                >
                  {anchorLabel(anchor)} <X size={14} />
                </button>
              )}
            </div>
            <textarea
              id={`alloy-feedback-${id}`}
              onKeyDown={submitMessageOnEnter}
              disabled={action.pending}
              rows={3}
              placeholder="What’s working? What could be better?"
              value={body}
              required
              maxLength={5000}
              onChange={(e) => setBody(e.target.value)}
            />
            <button className="alloy-primary" disabled={action.pending}>
              Add an Observation
            </button>
          </form>
        )}
      </section>
    </section>
  );
}
function TextPreview({
  version,
  kind,
  label,
  selected,
  select,
}: {
  version: ArtifactVersion;
  kind: "text" | "code";
  label?: string;
  selected?: Anchor;
  select?: (anchor: Anchor) => void;
}) {
  return (
    <div className={`alloy-text-preview ${kind}`}>
      {label && <h3>{label}</h3>}
      <pre>
        {(version.text || "").split("\n").map((line, index) => (
          <div
            className={
              selected &&
              (selected.kind === "code" || selected.kind === "text") &&
              selected.startLine === index + 1
                ? "selected"
                : ""
            }
            key={index}
          >
            <button
              type="button"
              disabled={!select}
              aria-label={`Add an observation on line ${index + 1}`}
              onClick={() =>
                select?.({ kind, startLine: index + 1, endLine: index + 1 })
              }
            >
              {index + 1}
            </button>
            <code>{line || " "}</code>
          </div>
        ))}
      </pre>
    </div>
  );
}
function anchorLabel(anchor: Anchor, index?: number) {
  if (anchor.kind === "image") return index ? `Spot ${index}` : "Selected spot";
  if (anchor.kind === "audio" || anchor.kind === "video")
    return `${Math.floor(anchor.seconds / 60)}:${Math.floor(anchor.seconds % 60)
      .toString()
      .padStart(2, "0")}`;
  if (anchor.kind === "code" || anchor.kind === "text")
    return `Line ${anchor.startLine}${anchor.endLine !== anchor.startLine ? `–${anchor.endLine}` : ""}`;
  return anchor.kind === "file"
    ? anchor.label === "General feedback"
      ? "General observation"
      : anchor.label
    : "Observation";
}
function VersionCreator({
  artifact,
  latest,
  close,
  done,
}: {
  artifact: Artifact;
  latest: ArtifactVersion;
  close: () => void;
  done: () => Promise<void>;
}) {
  const isCurrentTask = useTaskScope(artifact.id);
  const { services } = useApp(),
    [text, setText] = useState(latest.text || ""),
    [notes, setNotes] = useState(""),
    [mediaId, setMediaId] = useState(""),
    [name, setName] = useState(""),
    action = useAction(),
    upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `artifact:iteration:${artifact.id}`;
  useUploadDestination<MediaAttachment>(uploadDestination, media => { upload.clearError(); setMediaId(media.id); setName(media.name); });
  return (
    <TaskPage title={`New Iteration of ${artifact.title}`} close={close}>
      <form
        className="alloy-stack"
        onSubmit={(e) => {
          e.preventDefault();
          void action.run(async () => {
            if (!["text", "code"].includes(artifact.kind) && !mediaId) throw new Error("Upload or choose a file first.");
            await alloyApi.version(artifact.id, {
              text:
                artifact.kind === "code" || artifact.kind === "text"
                  ? text
                  : undefined,
              mediaId: mediaId || undefined,
              notes,
              expectedVersion: artifact.latestVersion,
            });
            if (!isCurrentTask()) return;
            await done();
            if (isCurrentTask()) close();
          });
        }}
      >
        <fieldset
          className="alloy-stack"
          disabled={action.pending || upload.pending}
        >
          <ErrorNotice error={action.error || upload.error} />
          {artifact.kind === "code" || artifact.kind === "text" ? (
            <Field label="Updated Content">
              <textarea
                required
                rows={10}
                value={text}
                maxLength={200000}
                onChange={(e) => setText(e.target.value)}
                spellCheck={artifact.kind !== "code"}
              />
            </Field>
          ) : (
            <Field label="Updated File">
              <button type="button" className="alloy-secondary" disabled={upload.pending} onClick={() => openPicker({ destination: "Workbench Iteration", accept: artifact.kind === "image" ? "image/png,image/jpeg,image/webp,image/gif" : "text/plain,text/markdown,.txt,.md", multiple: false, hint: artifact.kind === "image" ? "PNG, JPEG, WebP, or GIF." : "UTF-8 plain text or Markdown.", choose: files => selectUploadFiles(upload.run, () => services.media.upload(files[0], { destination: { key: uploadDestination, label: "Workbench Iteration", href: `/alloy/messages/${artifact.conversationId}?artifact=${encodeURIComponent(artifact.id)}&version=new`, replace: true } })) })}>Upload File(s)</button>
            </Field>
          )}
          {name && <p>{name} uploaded</p>}
          <Field label="What Changed?">
            <textarea
              value={notes}
              rows={3}
              maxLength={4000}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
          <button
            className="alloy-primary"
            disabled={action.pending || upload.pending}
          >
            Add an Iteration
          </button>
        </fieldset>
      </form>
    </TaskPage>
  );
}
