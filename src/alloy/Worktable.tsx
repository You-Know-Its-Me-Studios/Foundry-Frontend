import { alloyPath } from "../domain/origins";
import { useSessionSelection } from "../app/useSessionSelection";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode
} from "react";
import {
  useUploadDestination,
  useUploadPicker,
  selectUploadFiles,
  uploadFiles
} from "../uploads/hooks";
import { MY_FILES_DESTINATION } from "../domain/uploads";
import { ExistingFilePicker } from "../files/MyFiles";
import type { MediaAttachment } from "../domain/models";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowsOut,
  Code,
  CaretDown,
  FileText,
  Hash,
  Image as ImageIcon,
  MagnifyingGlass,
  ClockCounterClockwise,
  DownloadSimple,
  File,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Plus,
  X,
  Anchor as AnchorIcon
} from "@phosphor-icons/react";
import { ActionPopover } from "./ActionPopover";
import { ResponsiveMedia, useMediaSource } from "../components/ResponsiveMedia";
import { mediaCrossOrigin } from "../services/mediaPresentation";
import { useApp, usePerson } from "../app/state";
import {
  alloyApi,
  type Anchor,
  type Artifact,
  type ArtifactVersion,
  type Conversation,
  type Person
} from "./api";
import { errorText, humanDate, useAction, useAlloy, useResource, useTaskScope } from "./state";
import { Avatar, Empty, ErrorNotice, Field, Loading, Select } from "./ui";

import { contributionPath, workbenchReturn } from "./workbenchNavigation";
import { submitMessageOnEnter } from "./messageKeyboard";
import "./workbench.css";
import { useAlloyBreadcrumbs } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";

const intentLabels = {
  "just-sharing": "Take a Look",
  feedback: "Help Shape This",
  "ready-review": "Ready for a Closer Look"
};
type CollectionArtifact = Artifact & {
  updatedAt?: string;
  observationCount?: number;
  previewMediaId?: string;
  owner?: Person;
  roomName?: string;
};
function ContributionThumbnail({ artifact }: { artifact: CollectionArtifact }) {
  const fallback =
    artifact.kind === "code" ? (
      <Code size={34} />
    ) : artifact.kind === "image" ? (
      <ImageIcon size={34} />
    ) : artifact.kind === "text" ? (
      <FileText size={32} />
    ) : (
      <File size={32} />
    );
  return (
    <span className="alloy-contribution-thumbnail">
      {artifact.previewMediaId ? (
        <ResponsiveMedia
          mediaId={artifact.previewMediaId}
          imageWidth={128}
          sizes="64px"
          alt=""
          fallback={fallback}
          retryable={false}
        />
      ) : (
        fallback
      )}
    </span>
  );
}
export function HubWorkbenchCollection({
  communityId,
  artifacts,
  rooms = [],
  people = [],
  joined,
  more,
  onAdd
}: {
  communityId: string;
  artifacts: CollectionArtifact[];
  rooms?: Conversation[];
  people?: Person[];
  joined: boolean;
  more?: ReactNode;
  onAdd?: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || "");
  const roomId = params.get("roomId") || "";
  useEffect(() => setQuery(params.get("q") || ""), [params]);
  const filter = (name: string, value: string) =>
    setParams(
      current => {
        const next = new URLSearchParams(current);
        value ? next.set(name, value) : next.delete(name);
        next.delete("after");
        return next;
      },
      { preventScrollReset: true }
    );
  const canAdd = rooms.some(room => room.permissions.send);
  const context = new URLSearchParams({
    view: "work",
    ...(params.get("q") ? { q: params.get("q")! } : {}),
    ...(roomId ? { roomId } : {})
  });
  const returnTo = alloyPath(`/alloy/communities/${communityId}?${context}`);
  return (
    <section className="alloy-workbench-collection" aria-labelledby="hub-workbench-title">
      <header className="alloy-workbench-heading">
        <div>
          <h1 id="hub-workbench-title">Workbench</h1>
          <p>Work shared across this Hub.</p>
        </div>
        {joined &&
          canAdd &&
          (onAdd ? (
            <button type="button" className="alloy-primary" onClick={onAdd}>
              <Plus size={20} />
              Add to Workbench
            </button>
          ) : (
            <button
              type="button"
              className="alloy-primary"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.set("addWork", "true");
                setParams(next);
              }}
            >
              <Plus size={20} />
              Add to Workbench
            </button>
          ))}
      </header>
      <form
        className="alloy-workbench-toolbar"
        onSubmit={event => {
          event.preventDefault();
          filter("q", query.trim());
        }}
      >
        <label className="alloy-compound-search">
          <MagnifyingGlass size={22} />
          <span className="sr-only">Find a Contribution</span>
          <input
            type="search"
            value={query}
            maxLength={200}
            placeholder="Find a contribution"
            onChange={event => setQuery(event.target.value)}
          />
        </label>
        <label className="alloy-workbench-room-filter">
          <Hash size={20} />
          <span className="sr-only">Filter by Room</span>
          <Select
            aria-label="Filter by Room"
            value={roomId}
            onChange={event => filter("roomId", event.target.value)}
          >
            <option value="">All Rooms</option>
            {rooms.map(room => (
              <option key={room.id} value={room.id}>
                {room.subject || "Room"}
              </option>
            ))}
          </Select>
        </label>
      </form>
      {artifacts.length ? (
        <div className="alloy-contribution-table" role="table" aria-label="Hub Contributions">
          <div role="row" className="alloy-contribution-columns">
            <span role="columnheader">Contribution</span>
            <span role="columnheader">Sharing Purpose</span>
            <span role="columnheader">Room</span>
            <span role="columnheader">Latest Iteration</span>
            <span role="columnheader">Updated</span>
          </div>
          {artifacts.map(artifact => {
            const owner = artifact.owner || people.find(person => person.id === artifact.ownerId),
              room = rooms.find(room => room.id === artifact.conversationId),
              date = artifact.updatedAt || artifact.createdAt;
            return (
              <div role="row" key={artifact.id} className="alloy-contribution-row">
                <div role="cell" className="alloy-contribution-identity">
                  <ContributionThumbnail artifact={artifact} />
                  <span>
                    <Link to={contributionPath(artifact.conversationId, artifact.id, returnTo)}>
                      {artifact.title}
                    </Link>
                    <small>
                      {artifact.kind === "code" ? (
                        <Code size={18} />
                      ) : artifact.kind === "image" ? (
                        <ImageIcon size={18} />
                      ) : (
                        <FileText size={18} />
                      )}
                      {artifact.kind === "text"
                        ? "Text"
                        : artifact.kind.charAt(0).toUpperCase() + artifact.kind.slice(1)}
                      {artifact.observationCount !== undefined && (
                        <>
                          {" "}
                          · {artifact.observationCount}{" "}
                          {artifact.observationCount === 1 ? "Observation" : "Observations"}
                        </>
                      )}
                    </small>
                  </span>
                </div>
                <div role="cell">
                  <span
                    className="alloy-sharing-purpose"
                    data-purpose={artifact.intent || "just-sharing"}
                  >
                    {intentLabels[artifact.intent || "just-sharing"]}
                  </span>
                </div>
                <div role="cell" className="alloy-contribution-room">
                  {room ? (
                    <Link to={alloyPath(`/alloy/messages/${encodeURIComponent(room.id)}`)}>
                      <Hash size={19} />
                      {room.subject || "Room"}
                    </Link>
                  ) : (
                    <Link
                      to={alloyPath(
                        `/alloy/messages/${encodeURIComponent(artifact.conversationId)}`
                      )}
                    >
                      {artifact.roomName ? `#${artifact.roomName}` : "Open Room"}
                    </Link>
                  )}
                </div>
                <div role="cell">
                  <span className="alloy-iteration-badge">Iteration {artifact.latestVersion}</span>
                </div>
                <div role="cell" className="alloy-contribution-updated">
                  {owner && <span>{owner.name} · </span>}
                  <time dateTime={date}>{humanDate(date)}</time>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Empty
          title={
            joined
              ? params.has("q") || roomId
                ? "No Matching Contributions"
                : "No Contributions Here Yet"
              : "Join to See This Hub’s Workbench"
          }
        >
          <p>
            {joined
              ? params.has("q") || roomId
                ? "Try another title or Room."
                : "Contributions in rooms you can access will appear here."
              : "Workbench is available to members with room access."}
          </p>
        </Empty>
      )}
      {more && <div className="alloy-workbench-more">{more}</div>}
      {params.has("addWork") && canAdd && (
        <section className="alloy-workbench-room-choice">
          <h2>Choose a Room</h2>
          <p>Your contribution will be shared in this Room.</p>
          {rooms
            .filter(room => room.permissions.send)
            .map(room => (
              <Link
                key={room.id}
                to={alloyPath(
                  `/alloy/messages/${encodeURIComponent(room.id)}?uploadWork=text&returnTo=${encodeURIComponent(returnTo)}`
                )}
              >
                #{room.subject}
              </Link>
            ))}
          <button
            type="button"
            className="alloy-secondary"
            onClick={() => {
              const next = new URLSearchParams(params);
              next.delete("addWork");
              setParams(next);
            }}
          >
            Cancel
          </button>
        </section>
      )}
    </section>
  );
}
export function ArtifactCreator({
  conversationId,
  anchor,
  close,
  done,
  initialKind,
  open,
  roomName,
  backLabel = "Back to Workbench"
}: {
  conversationId: string;
  anchor: HTMLButtonElement | null;
  close: () => void;
  done: (artifact: Artifact) => void;
  initialKind?: Artifact["kind"];
  open?: boolean;
  roomName?: string;
  backLabel?: string;
}) {
  const isCurrentTask = useTaskScope(conversationId);
  const global = useAlloy();
  const conversation =
    global.home?.conversations.find(item => item.id === conversationId) ||
    (global.routeContext?.conversation?.id === conversationId
      ? global.routeContext.conversation
      : undefined);
  const community = conversation?.communityId
    ? global.home?.communities.find(item => item.id === conversation.communityId) ||
      (global.routeContext?.community?.id === conversation.communityId
        ? global.routeContext.community
        : undefined)
    : undefined;
  useAlloyBreadcrumbs(
    (open || anchor || initialKind) && conversation
      ? [
          ...(conversation.communityId
            ? [
                { label: "Hubs", to: alloyPath("/alloy/communities") },
                ...(community
                  ? [{ label: community.name, to: alloyPath(`/alloy/communities/${community.id}`) }]
                  : []),
                {
                  label: "Workbench",
                  to: alloyPath(`/alloy/communities/${conversation.communityId}?view=work`)
                }
              ]
            : [{ label: "Direct Messages", to: alloyPath("/alloy/messages") }]),
          { label: "Add to Workbench" }
        ]
      : undefined
  );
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
  const previousInitialKind = useRef(initialKind);
  useEffect(() => {
    if (previousInitialKind.current === initialKind) return;
    previousInitialKind.current = initialKind;
    if (
      initialKind &&
      initialKind !== kind &&
      ["image", "code", "text", "file"].includes(initialKind)
    ) {
      setMedia(undefined);
      setKind(initialKind);
    }
  }, [initialKind, kind]);
  const supersedeUpload = useUploadDestination<MediaAttachment>(uploadDestination, media => {
    setMedia({ id: media.id, name: media.name });
    if (!title) setTitle(media.name.slice(0, 100));
  });
  async function submit(e: FormEvent) {
    e.preventDefault();
    await action.run(async () => {
      if (!["text", "code"].includes(kind) && !media)
        throw new Error("Upload or choose a file first.");
      const artifact = await alloyApi.createArtifact(conversationId, {
        title,
        kind,
        intent,
        text: kind === "text" || kind === "code" ? text : undefined,
        mediaId: media?.id,
        notes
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
  if (!(open || anchor || initialKind)) return null;
  return (
    <section
      className="alloy-contribution-editor is-new"
      aria-labelledby="new-contribution-heading"
    >
      <button type="button" className="alloy-back-link" onClick={close}>
        <ArrowLeft size={18} />
        {backLabel}
      </button>
      <header>
        <h1 id="new-contribution-heading">Add to Workbench</h1>
        {roomName && <p>Sharing in #{roomName}</p>}
      </header>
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
              onChange={e => setTitle(e.target.value)}
            />
          </Field>
          <div className="alloy-contribution-fields">
            <Field label="Contribution Type">
              <Select
                value={kind}
                onChange={e => {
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
          </div>
          {kind === "text" || kind === "code" ? (
            <Field label={kind === "code" ? "Code" : "Text"}>
              <textarea
                rows={4}
                className={kind === "code" ? "alloy-code-input" : ""}
                value={text}
                required
                maxLength={200000}
                onChange={e => setText(e.target.value)}
                spellCheck={kind !== "code"}
              />
            </Field>
          ) : (
            <Field
              label="File"
              hint={
                kind === "image"
                  ? "The first file attaches to this contribution; additional files are saved in My Files. PNG, JPEG, WebP, or GIF."
                  : "The first file attaches to this contribution; additional files are saved in My Files. UTF-8 plain text or Markdown files."
              }
            >
              <button
                type="button"
                className="alloy-secondary"
                disabled={upload.pending}
                onClick={() =>
                  openPicker({
                    destination: "New Workbench Contribution",
                    accept:
                      kind === "image"
                        ? "image/png,image/jpeg,image/webp,image/gif"
                        : "text/plain,text/markdown,.txt,.md",
                    hint: `The first file attaches to this contribution; additional files are saved in My Files. ${kind === "image" ? "PNG, JPEG, WebP, or GIF." : "UTF-8 plain text or Markdown."}`,
                    choose: files =>
                      selectUploadFiles(upload.run, () =>
                        uploadFiles(files, (file, index) =>
                          services.media.upload(file, {
                            destination:
                              index === 0
                                ? {
                                    key: uploadDestination,
                                    label: "New Workbench Contribution",
                                    href: alloyPath(
                                      `/alloy/messages/${conversationId}?uploadWork=${kind}`
                                    ),
                                    replace: true
                                  }
                                : MY_FILES_DESTINATION
                          })
                        )
                      )
                  })
                }
              >
                Upload File(s)
              </button>
            </Field>
          )}
          {media && <p className="alloy-muted">{media.name} uploaded</p>}
          {!["text", "code"].includes(kind) && (
            <button type="button" className="text-link" onClick={() => setExistingFiles(true)}>
              Choose From My Files
            </button>
          )}
          {existingFiles && (
            <ExistingFilePicker
              accept={
                kind === "image"
                  ? ["image/png", "image/jpeg", "image/webp", "image/gif"]
                  : ["text/plain", "text/markdown"]
              }
              close={() => setExistingFiles(false)}
              choose={row => {
                supersedeUpload();
                setMedia({ id: row.id, name: row.name });
                if (!title) setTitle(row.name.slice(0, 100));
                setExistingFiles(false);
              }}
            />
          )}
          <Field label="Sharing Purpose">
            <Select value={intent} onChange={e => setIntent(e.target.value)}>
              {Object.entries(intentLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <details className="alloy-contribution-context">
            <summary>
              <CaretDown size={18} />
              Context (Optional)
            </summary>
            <Field label="Context">
              <textarea
                rows={2}
                value={notes}
                maxLength={4000}
                onChange={e => setNotes(e.target.value)}
              />
            </Field>
          </details>
        </fieldset>
        <div className="alloy-popover-actions">
          <button type="button" className="alloy-secondary" onClick={close}>
            Cancel
          </button>
          <button
            className="alloy-primary"
            disabled={
              action.pending || upload.pending || (!(kind === "code" || kind === "text") && !media)
            }
          >
            {upload.pending ? (
              <InlineLoader label="Uploading…" />
            ) : action.pending ? (
              <InlineLoader label="Adding to Workbench…" />
            ) : (
              "Add to Workbench"
            )}
          </button>
        </div>
      </form>
    </section>
  );
}
export function Worktable({
  id,
  conversation,
  members,
  related = [],
  close,
  backLabel = "Back to Workbench"
}: {
  id: string;
  conversation: Conversation;
  members: Person[];
  related?: Artifact[];
  close: () => void;
  backLabel?: string;
}) {
  const isCurrentTask = useTaskScope(id);
  const global = useAlloy();
  const [params, setParams] = useSearchParams();
  const versionId = params.get("iteration") || "";
  const [history, setHistory] = useSessionSelection(`artifact-history-open:${id}`, false),
    [compareId, setCompareId] = useSessionSelection(`artifact-compare:${id}`, "");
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
    [body, setBody] = useState("");
  const [observationsOpen, setObservationsOpen] = useState(false),
    observationInput = useRef<HTMLTextAreaElement>(null);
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
  const versions = [
      ...new Map(
        [...(iterations.data?.versions || []), ...(state.data?.versions || [])].map(v => [v.id, v])
      ).values()
    ].sort((a, b) => a.version - b.version),
    version = versions.find(v => v.id === versionId) || versions.at(-1),
    artifact = state.data?.artifact,
    comparison = versions.find(v => v.id === (params.get("compare") || compareId));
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
    setPreviewAttempt(0);
    setObservationsOpen(false);
  }, [id, version?.id]);
  const mediaId = version?.mediaId;
  const mediaSource = useResource(
    () => {
      if (!mediaId) throw new Error("This contribution has no media file.");
      return services.media.url(mediaId);
    },
    `media-url:${mediaId || ""}`,
    {
      enabled: !!mediaId && artifact?.kind !== "image",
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
    canComment = conversation.permissions.send;
  return (
    <section
      className={`alloy-worktable${comparison ? " is-comparing" : ""}`}
      aria-label={`Contribution: ${artifact.title}`}
    >
      <div className="alloy-contribution-main">
        <button
          type="button"
          className="alloy-back-link"
          onClick={comparison ? () => chooseComparison("") : close}
        >
          <ArrowLeft size={18} />
          {comparison ? "Back to Contribution" : backLabel}
        </button>
        <header className="alloy-worktable-title">
          <div>
            <h1>{artifact.title}</h1>
            {comparison && <p className="alloy-comparison-subtitle">Compare Iterations</p>}
            <div className="alloy-artifact-byline">
              <Avatar person={author} small />
              <span>
                {comparison ? (
                  author?.name || "Member"
                ) : (
                  <>
                    Shared by {author?.name || "a member"} ·{" "}
                    {artifact.intent ? intentLabels[artifact.intent] : "Contribution"}
                  </>
                )}
              </span>
            </div>
          </div>
        </header>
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
          className="alloy-viewer"
          aria-label={`Iteration ${version.version} of ${artifact.title}`}
          aria-describedby={`contribution-guidance-${id}`}
        >
          {!comparison && (
            <div className="alloy-viewer-toolbar">
              <div className="alloy-actions">
                <Select
                  aria-label="Displayed Iteration"
                  value={version.id}
                  onChange={event => setVersionId(event.target.value)}
                >
                  {versions.map(item => (
                    <option key={item.id} value={item.id}>
                      Iteration {item.version}
                    </option>
                  ))}
                </Select>
                {["image", "text", "code"].includes(artifact.kind) && (
                  <button
                    type="button"
                    className="alloy-secondary"
                    disabled={versions.length < 2}
                    onClick={() =>
                      chooseComparison(
                        versions.filter(item => item.id !== version.id).at(-1)?.id || ""
                      )
                    }
                  >
                    Compare Iterations
                  </button>
                )}
              </div>
              <div className="alloy-actions">
                {conversation.permissions.pinMessages && (
                  <AnchorContribution
                    conversationId={conversation.id}
                    artifactId={artifact.id}
                    title={artifact.title}
                  />
                )}
                {version.mediaId && (
                  <button
                    type="button"
                    className="alloy-icon"
                    aria-label="Download Contribution"
                    disabled={urlAction.pending}
                    onClick={() => void urlAction.run(download)}
                  >
                    <DownloadSimple size={22} />
                  </button>
                )}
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
                {artifact.kind === "image" && (
                  <button
                    type="button"
                    className="alloy-icon"
                    aria-label="View Image Fullscreen"
                    onClick={event => {
                      const viewer = event.currentTarget.closest("figure");
                      if (viewer?.requestFullscreen)
                        void viewer
                          .requestFullscreen()
                          .catch(error => setMediaError(errorText(error)));
                    }}
                  >
                    <ArrowsOut size={22} />
                  </button>
                )}
                <button
                  className="alloy-icon"
                  aria-label="Iteration History"
                  aria-expanded={history}
                  onClick={() => setHistory(!history)}
                >
                  <ClockCounterClockwise size={20} />
                </button>
              </div>
            </div>
          )}
          {artifact.kind === "image" && url ? (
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
                        if (!canComment || action.pending) return;
                        const box = e.currentTarget.getBoundingClientRect();
                        setAnchor({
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
                            onClick={() =>
                              document
                                .getElementById(`alloy-annotation-${comment.id}`)
                                ?.scrollIntoView({ block: "nearest" })
                            }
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
            <div className={`alloy-text-comparison${comparison ? " comparing" : ""}`}>
              {comparison && (
                <TextPreview
                  version={comparison}
                  kind={artifact.kind}
                  label={`Iteration ${comparison.version}`}
                  versions={versions}
                  choose={chooseComparison}
                  context="Previous"
                />
              )}
              <TextPreview
                version={version}
                kind={artifact.kind}
                label={comparison ? `Iteration ${version.version}` : undefined}
                versions={comparison ? versions : undefined}
                choose={comparison ? setVersionId : undefined}
                context={comparison ? "Selected Iteration" : undefined}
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
                    "Your browser cannot preview this audio file. You can download the original."
                  )
                }
              />
              {canComment && (
                <button
                  className="alloy-secondary"
                  onClick={() =>
                    setAnchor({
                      kind: "audio",
                      seconds: media.current?.currentTime || 0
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
                    "Your browser cannot preview this video file. You can download the original."
                  )
                }
              />
              {canComment && (
                <button
                  className="alloy-secondary"
                  onClick={() =>
                    setAnchor({
                      kind: "video",
                      seconds: media.current?.currentTime || 0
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
                <button className="alloy-secondary" onClick={() => void urlAction.run(download)}>
                  <DownloadSimple size={18} /> Download File
                </button>
              )}
            </Empty>
          )}
          {!["image", "text", "code"].includes(artifact.kind) && (
            <figcaption className="alloy-viewer-footer alloy-work-caption">
              <div>
                <File size={21} />
                <span>
                  <strong>{version.metadata?.downloadName || artifact.title}</strong>
                  <small>
                    {artifact.kind} · Iteration {version.version} · {humanDate(version.createdAt)}
                  </small>
                </span>
              </div>
              {version.mediaId && (
                <button className="alloy-text-action" onClick={() => void urlAction.run(download)}>
                  <DownloadSimple size={19} /> Download
                </button>
              )}
            </figcaption>
          )}
        </figure>
        {history && (
          <div className="alloy-version-history">
            <h3>Iterations</h3>
            {canRevise && (
              <button type="button" className="alloy-secondary" onClick={() => setAddVersion(true)}>
                <Plus size={17} />
                Add an Iteration
              </button>
            )}
            {iterations.loading && <Loading label="Loading Iterations..." />}
            <ErrorNotice
              error={iterations.error || paging.error}
              retry={() => void iterations.refresh()}
            />
            {iterations.data?.nextVersion && (
              <button disabled={paging.pending} onClick={() => void paging.run(moreIterations)}>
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
                  <small>
                    {humanDate(v.createdAt)}
                    {v.notes ? ` · ${v.notes}` : ""}
                  </small>
                </button>
                {["image", "code", "text"].includes(artifact.kind) && v.id !== version.id && (
                  <button
                    className="alloy-secondary alloy-iteration-compare"
                    type="button"
                    aria-pressed={compareId === v.id}
                    onClick={() => chooseComparison(comparison?.id === v.id ? "" : v.id)}
                  >
                    {compareId === v.id ? "Stop Comparing" : "Compare Iterations"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <p id={`contribution-guidance-${id}`} className="sr-only">
          {!canComment
            ? "Viewing this iteration. Observations require permission to send in this conversation."
            : artifact.kind === "image"
              ? "Select a spot on the image to add an observation."
              : artifact.kind === "text" || artifact.kind === "code"
                ? "Select a line for your observation."
                : "Observations stay attached to this iteration."}
        </p>
        {version.notes &&
          (comparison ? (
            <p className="alloy-comparison-notes">{version.notes}</p>
          ) : (
            <details className="alloy-version-notes">
              <summary>
                <strong>Iteration Notes</strong>
                <span>{version.notes}</span>
              </summary>
              <p>{version.notes}</p>
            </details>
          ))}
        {!comparison && related.some(item => item.id !== artifact.id) && (
          <section className="alloy-related-work">
            <h3>Also in This Conversation</h3>
            <div className="alloy-related-list">
              {related
                .filter(item => item.id !== artifact.id)
                .map(item => (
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
      </div>
      <section className="alloy-annotations" aria-labelledby={`observations-${id}`}>
        <h2 id={`observations-${id}`}>
          {comparison ? (
            <button
              type="button"
              aria-expanded={observationsOpen}
              aria-controls={`observation-list-${id}`}
              onClick={() => setObservationsOpen(!observationsOpen)}
            >
              Observations · Iteration {version.version} · {comments.length}
              <span aria-hidden="true">⌄</span>
            </button>
          ) : (
            <>
              Observations · Iteration {version.version}
              <span className="sr-only"> · {comments.length} Loaded</span>
            </>
          )}
        </h2>
        <div
          id={`observation-list-${id}`}
          className="alloy-observation-list"
          hidden={!!comparison && !observationsOpen}
        >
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
                    if (
                      (comment.anchor.kind === "audio" || comment.anchor.kind === "video") &&
                      media.current
                    )
                      media.current.currentTime = comment.anchor.seconds;
                  }}
                >
                  {anchorLabel(comment.anchor, index + 1)}
                </button>
                <p className="alloy-observation-date">
                  Iteration {version.version} ·{" "}
                  <time dateTime={comment.createdAt}>{humanDate(comment.createdAt)}</time>
                </p>
                <p>{comment.body}</p>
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
        </div>
        {canComment && (!comparison || observationsOpen) && (
          <form
            className="alloy-stack alloy-annotation-form"
            onSubmit={e => {
              e.preventDefault();
              void action.run(async () => {
                await alloyApi.annotate(id, {
                  versionId: version.id,
                  body,
                  anchor: anchor || { kind: "file", label: "General Observation" }
                });
                if (!isCurrentTask()) return;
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
              placeholder="What’s working? What could be better?"
              value={body}
              required
              maxLength={5000}
              onChange={e => setBody(e.target.value)}
            />
            <button className="alloy-primary" disabled={action.pending}>
              Add an Observation
            </button>
          </form>
        )}
        {comparison && canComment && !observationsOpen && (
          <button
            type="button"
            className="alloy-primary alloy-open-observation"
            onClick={() => {
              setObservationsOpen(true);
              requestAnimationFrame(() => observationInput.current?.focus());
            }}
          >
            Add an Observation
          </button>
        )}
      </section>
    </section>
  );
}
function IterationPicker({
  version,
  versions,
  choose,
  context
}: {
  version: ArtifactVersion;
  versions: ArtifactVersion[];
  choose: (id: string) => void;
  context: string;
}) {
  return (
    <header className="alloy-comparison-heading">
      <Select
        aria-label={`${context} to Compare`}
        value={version.id}
        onChange={event => choose(event.target.value)}
      >
        {versions.map(item => (
          <option key={item.id} value={item.id}>
            Iteration {item.version}
          </option>
        ))}
      </Select>
      <time dateTime={version.createdAt}>{humanDate(version.createdAt)}</time>
      <p>{context}</p>
    </header>
  );
}
function TextPreview({
  version,
  kind,
  label,
  selected,
  select,
  versions,
  choose,
  context
}: {
  version: ArtifactVersion;
  kind: "text" | "code";
  label?: string;
  selected?: Anchor;
  select?: (anchor: Anchor) => void;
  versions?: ArtifactVersion[];
  choose?: (id: string) => void;
  context?: string;
}) {
  return (
    <div className={`alloy-text-preview ${kind}`}>
      {label && (
        <header className="alloy-comparison-heading">
          {versions && choose ? (
            <Select
              aria-label={context ? `${context} to Compare` : "Iteration to Compare"}
              value={version.id}
              onChange={event => choose(event.target.value)}
            >
              {versions.map(item => (
                <option key={item.id} value={item.id}>
                  Iteration {item.version}
                </option>
              ))}
            </Select>
          ) : (
            <h3>{label}</h3>
          )}
          <time dateTime={version.createdAt}>{humanDate(version.createdAt)}</time>
          {context && <p>{context}</p>}
        </header>
      )}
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
              aria-pressed={
                !!(
                  selected &&
                  (selected.kind === "code" || selected.kind === "text") &&
                  selected.startLine === index + 1
                )
              }
              onClick={() => select?.({ kind, startLine: index + 1, endLine: index + 1 })}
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
  done
}: {
  artifact: Artifact;
  latest: ArtifactVersion;
  close: () => void;
  done: () => Promise<void>;
}) {
  const isCurrentTask = useTaskScope(artifact.id);
  const { services } = useApp(),
    [baselineVersion] = useState(artifact.latestVersion),
    [text, setText] = useState(latest.text || ""),
    [notes, setNotes] = useState(""),
    [mediaId, setMediaId] = useState(""),
    [name, setName] = useState(""),
    action = useAction(),
    upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `artifact:iteration:${artifact.id}`;
  useUploadDestination<MediaAttachment>(uploadDestination, media => {
    setMediaId(media.id);
    setName(media.name);
  });
  return (
    <section className="alloy-contribution-editor" aria-labelledby="new-iteration-heading">
      <button type="button" className="alloy-back-link" onClick={close}>
        <ArrowLeft size={18} />
        Back to Contribution
      </button>
      <header>
        <h1 id="new-iteration-heading">Add an Iteration</h1>
        <p className="alloy-iteration-contribution-name">{artifact.title}</p>
        <p>Your Contribution · Latest: Iteration {latest.version}</p>
      </header>
      <form
        className="alloy-stack"
        onSubmit={e => {
          e.preventDefault();
          void action.run(async () => {
            if (!["text", "code"].includes(artifact.kind) && !mediaId)
              throw new Error("Upload or choose a file first.");
            await alloyApi.version(artifact.id, {
              text: artifact.kind === "code" || artifact.kind === "text" ? text : undefined,
              mediaId: mediaId || undefined,
              notes,
              expectedVersion: baselineVersion
            });
            if (!isCurrentTask()) return;
            await done();
            if (isCurrentTask()) close();
          });
        }}
      >
        <fieldset className="alloy-stack" disabled={action.pending || upload.pending}>
          <ErrorNotice error={action.error || upload.error} />
          {!action.pending && artifact.latestVersion !== baselineVersion && (
            <p role="status" className="alloy-iteration-conflict">
              A newer iteration is available. Your edits are still here. Return to the contribution
              to review it before publishing.
            </p>
          )}
          {artifact.kind === "code" || artifact.kind === "text" ? (
            <Field label="Updated Content">
              <textarea
                required
                rows={6}
                className="alloy-iteration-content"
                value={text}
                maxLength={200000}
                onChange={e => setText(e.target.value)}
                spellCheck={artifact.kind !== "code"}
              />
            </Field>
          ) : (
            <Field
              label="Updated File"
              hint="The first file attaches to this iteration; additional files are saved in My Files."
            >
              <button
                type="button"
                className="alloy-secondary"
                disabled={upload.pending}
                onClick={() =>
                  openPicker({
                    destination: "Workbench Iteration",
                    accept:
                      artifact.kind === "image"
                        ? "image/png,image/jpeg,image/webp,image/gif"
                        : "text/plain,text/markdown,.txt,.md",
                    hint: `The first file attaches to this iteration; additional files are saved in My Files. ${artifact.kind === "image" ? "PNG, JPEG, WebP, or GIF." : "UTF-8 plain text or Markdown."}`,
                    choose: files =>
                      selectUploadFiles(upload.run, () =>
                        uploadFiles(files, (file, index) =>
                          services.media.upload(file, {
                            destination:
                              index === 0
                                ? {
                                    key: uploadDestination,
                                    label: "Workbench Iteration",
                                    href: alloyPath(
                                      `/alloy/messages/${artifact.conversationId}?artifact=${encodeURIComponent(artifact.id)}&version=new`
                                    ),
                                    replace: true
                                  }
                                : MY_FILES_DESTINATION
                          })
                        )
                      )
                  })
                }
              >
                Upload File(s)
              </button>
            </Field>
          )}
          {name && <p>{name} uploaded</p>}
          <Field label="What Changed?">
            <textarea
              value={notes}
              rows={3}
              maxLength={4000}
              onChange={e => setNotes(e.target.value)}
            />
          </Field>
          <p className="alloy-muted">Earlier iterations and their observations remain available.</p>
          <div className="alloy-popover-actions">
            <button type="button" className="alloy-secondary" onClick={close}>
              Cancel
            </button>
            <button className="alloy-primary" disabled={action.pending || upload.pending}>
              Add an Iteration
            </button>
          </div>
        </fieldset>
      </form>
    </section>
  );
}

/** Saves this contribution to the conversation's Anchors under the chosen category. */
function AnchorContribution({
  conversationId,
  artifactId,
  title
}: {
  conversationId: string;
  artifactId: string;
  title: string;
}) {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null),
    [saved, setSaved] = useState("");
  const action = useAction();
  const choose = (kind: "reference" | "decision" | "handoff", label: string) => {
    setAnchor(null);
    setSaved("");
    void action.run(async () => {
      await alloyApi.pin(conversationId, {
        kind,
        title: title.trim().slice(0, 100) || "Contribution",
        body: "",
        artifactId
      });
      setSaved(`Anchored as ${label}.`);
    });
  };
  return (
    <>
      <button
        type="button"
        className="alloy-secondary"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        disabled={action.pending}
        onClick={event => {
          const trigger = event.currentTarget;
          setAnchor(current => (current ? null : trigger));
        }}
      >
        <AnchorIcon size={18} />
        {action.pending ? <InlineLoader label="Anchoring…" /> : "Anchor"}
      </button>
      <ActionPopover
        title="Anchor Contribution"
        anchor={anchor}
        close={() => setAnchor(null)}
        menu
        align="end"
      >
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => choose("reference", "Reference")}
        >
          Anchor as Reference
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => choose("decision", "Decision")}
        >
          Anchor as Decision
        </button>
        <button
          type="button"
          role="menuitem"
          tabIndex={-1}
          onClick={() => choose("handoff", "Handoff")}
        >
          Anchor as Handoff
        </button>
      </ActionPopover>
      {saved && (
        <span className="sr-only" role="status">
          {saved}
        </span>
      )}
      <ErrorNotice error={action.error} />
    </>
  );
}
