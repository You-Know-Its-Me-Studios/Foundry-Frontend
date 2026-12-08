import { alloyPath } from "../domain/origins";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  useUploadDestination,
  useUploadPicker,
  selectUploadFiles,
  uploadFiles
} from "../uploads/hooks";
import { MY_FILES_DESTINATION } from "../domain/uploads";
import { ExistingFilePicker } from "../files/ExistingFilePicker";
import { UploadDropZone } from "../components/ui/upload-drop-zone";
import type { MediaAttachment } from "../domain/models";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ChatCircle,
  Code,
  CaretDown,
  Cube,
  FileText,
  FilmSlate,
  GameController,
  GridFour,
  Hash,
  Image as ImageIcon,
  List,
  MagnifyingGlass,
  File,
  Plus,
  SealCheck,
  Waveform
} from "@/components/icons";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { useApp } from "../app/state";
import { alloyApi, type Artifact, type Conversation, type Person } from "./api";
import { humanDate, useAction, useAlloy, useTaskScope } from "./state";
import { Empty, ErrorNotice, Field, Select } from "./ui";
import { ActionPopover } from "./ActionPopover";

import { contributionPath } from "./workbenchNavigation";
import "./workbench.css";
import { useAlloyBreadcrumbs } from "./PageContext";
import { BuildStartField, SpriteFields } from "./WorktableParts";
import {
  contributionTypes,
  emptySpriteDraft,
  isUploadedKind,
  spriteFromDraft,
  uploadRules,
  type SpriteDraft
} from "./workbenchFormats";

export const intentLabels = {
  "just-sharing": "Take a Look",
  feedback: "Feedback Wanted",
  "ready-review": "Ready for Review"
};
type CollectionArtifact = Artifact & {
  updatedAt?: string;
  observationCount?: number;
  previewMediaId?: string;
  accepted?: boolean;
  owner?: Person;
  roomName?: string;
};
/** The icon that stands for a contribution's type, in lists and thumbnails. */
function KindIcon({ kind, size }: { kind: Artifact["kind"]; size: number }) {
  if (kind === "code") return <Code size={size} />;
  if (kind === "image") return <ImageIcon size={size} />;
  if (kind === "text") return <FileText size={size} />;
  if (kind === "audio") return <Waveform size={size} />;
  if (kind === "video") return <FilmSlate size={size} />;
  if (kind === "model") return <Cube size={size} />;
  if (kind === "build") return <GameController size={size} />;
  return <File size={size} />;
}
const kindNames: Record<Artifact["kind"], string> = {
  image: "Image",
  text: "Text",
  code: "Code",
  audio: "Audio",
  video: "Video",
  model: "3D Model",
  build: "Playable Build",
  file: "File"
};
function ContributionThumbnail({ artifact }: { artifact: CollectionArtifact }) {
  const fallback = <KindIcon kind={artifact.kind} size={16} />;
  return (
    <span className="alloy-contribution-thumbnail" data-kind={artifact.kind}>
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
function ContributionCardPreview({ artifact }: { artifact: CollectionArtifact }) {
  const fallback = (
    <div className="alloy-work-card-kind-visual" data-kind={artifact.kind}>
      <KindIcon kind={artifact.kind} size={32} />
      <span>{kindNames[artifact.kind]}</span>
    </div>
  );
  return (
    <div className="alloy-work-card-media" data-kind={artifact.kind}>
      {artifact.previewMediaId ? (
        <ResponsiveMedia
          mediaId={artifact.previewMediaId}
          imageWidth={512}
          sizes="(max-width: 719px) 100vw, (max-width: 1100px) 50vw, 25vw"
          alt=""
          fallback={fallback}
          retryable={false}
        />
      ) : (
        fallback
      )}
      <span className="alloy-work-card-iteration">v{artifact.latestVersion}</span>
      {artifact.accepted && (
        <span className="alloy-work-card-accepted">
          <SealCheck size={13} weight="fill" aria-hidden="true" />
          Accepted
        </span>
      )}
    </div>
  );
}
export function HubWorkbenchCollection({
  communityId,
  hubName,
  artifacts,
  rooms = [],
  people = [],
  joined,
  more,
  onAdd
}: {
  communityId: string;
  /** Shown under the title, as the Hub the contributions belong to. */
  hubName?: string;
  artifacts: CollectionArtifact[];
  rooms?: Conversation[];
  people?: Person[];
  joined: boolean;
  more?: ReactNode;
  onAdd?: () => void;
}) {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get("q") || ""),
    [layout, setLayout] = useState<"grid" | "table">(() =>
      params.get("layout") === "table" ? "table" : "grid"
    ),
    searchId = useId();
  const roomId = params.get("roomId") || "";
  const kind = params.get("kind") || "";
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
    ...(roomId ? { roomId } : {}),
    ...(kind ? { kind } : {})
  });
  const returnTo = alloyPath(`/alloy/communities/${communityId}?${context}`);
  const hasFilters = params.has("q") || !!roomId || !!kind;
  const [addButton, setAddButton] = useState<HTMLButtonElement | null>(null);
  const closeRoomChoice = () => {
    const next = new URLSearchParams(params);
    next.delete("addWork");
    setParams(next);
  };
  return (
    <section className="alloy-workbench-collection" aria-labelledby="hub-workbench-title">
      {/* The pane header carries the title and Add to Workbench; search and the Room filter
          lead the body. */}
      <header className="alloy-workbench-heading">
        <div className="alloy-workbench-title">
          <h1 id="hub-workbench-title">Workbench</h1>
          {hubName && <span className="alloy-workbench-meta">{hubName}</span>}
        </div>
        {joined &&
          canAdd &&
          (onAdd ? (
            <button type="button" className="alloy-primary" onClick={onAdd}>
              <Plus size={16} />
              Add to Workbench
            </button>
          ) : (
            <button
              ref={setAddButton}
              type="button"
              className="alloy-primary"
              aria-haspopup="dialog"
              aria-expanded={params.has("addWork")}
              onClick={() => {
                if (params.has("addWork")) {
                  closeRoomChoice();
                  return;
                }
                const next = new URLSearchParams(params);
                next.set("addWork", "true");
                setParams(next);
              }}
            >
              <Plus size={16} />
              Add to Workbench
            </button>
          ))}
      </header>
      <div className="alloy-workbench-body">
        <form
          className="alloy-workbench-toolbar"
          onSubmit={event => {
            event.preventDefault();
            filter("q", query.trim());
          }}
        >
          <div className="alloy-workbench-search">
            <label htmlFor={searchId}>Find a Contribution</label>
            <span className="alloy-compound-search">
              <MagnifyingGlass size={16} aria-hidden="true" />
              <input
                id={searchId}
                type="search"
                value={query}
                maxLength={200}
                placeholder="Find a contribution"
                onChange={event => setQuery(event.target.value)}
              />
            </span>
          </div>
          <label className="alloy-workbench-room-filter">
            <span className="alloy-workbench-field-label">Filter by Room</span>
            <span className="alloy-workbench-room-field">
              <Hash size={16} aria-hidden="true" />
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
            </span>
          </label>
          <label className="alloy-workbench-kind-filter">
            <span className="alloy-workbench-field-label">Filter by Type</span>
            <Select
              aria-label="Filter by Type"
              value={kind}
              onChange={event => filter("kind", event.target.value)}
            >
              <option value="">All Types</option>
              {contributionTypes.map(item => (
                <option key={item.kind} value={item.kind}>
                  {kindNames[item.kind]}
                </option>
              ))}
            </Select>
          </label>
          <div className="alloy-workbench-view-toggle" role="group" aria-label="Workbench Layout">
            <button
              type="button"
              aria-pressed={layout === "grid"}
              onClick={() => setLayout("grid")}
            >
              <GridFour size={15} aria-hidden="true" />
              Grid
            </button>
            <button
              type="button"
              aria-pressed={layout === "table"}
              onClick={() => setLayout("table")}
            >
              <List size={15} aria-hidden="true" />
              Table
            </button>
          </div>
        </form>
        {artifacts.length ? (
          layout === "grid" ? (
            <div className="alloy-workbench-grid" aria-label="Hub Contributions">
              {artifacts.map(artifact => {
                const owner =
                    artifact.owner || people.find(person => person.id === artifact.ownerId),
                  room = rooms.find(room => room.id === artifact.conversationId),
                  date = artifact.updatedAt || artifact.createdAt,
                  roomLabel = room?.subject || artifact.roomName;
                return (
                  <article key={artifact.id} className="alloy-work-card">
                    <Link
                      className="alloy-work-card-link"
                      to={contributionPath(artifact.conversationId, artifact.id, returnTo)}
                    >
                      <ContributionCardPreview artifact={artifact} />
                      <div className="alloy-work-card-body">
                        <div className="alloy-work-card-head">
                          <h2>{artifact.title}</h2>
                        </div>
                        <div className="alloy-work-card-tags">
                          <span
                            className="alloy-sharing-purpose"
                            data-purpose={artifact.intent || "just-sharing"}
                          >
                            {intentLabels[artifact.intent || "just-sharing"]}
                          </span>
                          <span className="alloy-work-card-kind-tag">
                            <KindIcon kind={artifact.kind} size={13} />
                            {kindNames[artifact.kind]}
                          </span>
                        </div>
                      </div>
                    </Link>
                    <footer className="alloy-work-card-footer">
                      <span className="alloy-work-card-stats">
                        <span
                          title={`${artifact.observationCount ?? 0} ${artifact.observationCount === 1 ? "Observation" : "Observations"}`}
                        >
                          <ChatCircle size={13} aria-hidden="true" />
                          {artifact.observationCount ?? 0}
                        </span>
                        {roomLabel && (
                          <Link
                            className="alloy-work-card-room"
                            to={alloyPath(
                              `/alloy/messages/${encodeURIComponent(room?.id || artifact.conversationId)}`
                            )}
                          >
                            #{roomLabel}
                          </Link>
                        )}
                      </span>
                      <span className="alloy-work-card-updated">
                        {owner ? `${owner.name} · ` : ""}
                        <time dateTime={date}>{humanDate(date)}</time>
                      </span>
                    </footer>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="alloy-contribution-table" role="table" aria-label="Hub Contributions">
              <div role="row" className="alloy-contribution-columns">
                <span role="columnheader">Contribution</span>
                <span role="columnheader">Sharing Purpose</span>
                <span role="columnheader">Room</span>
                <span role="columnheader">Latest Iteration</span>
                <span role="columnheader">Updated</span>
              </div>
              {artifacts.map(artifact => {
                const owner =
                    artifact.owner || people.find(person => person.id === artifact.ownerId),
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
                          <KindIcon kind={artifact.kind} size={14} />
                          {kindNames[artifact.kind]}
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
                          <Hash size={14} />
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
                    <div role="cell" className="alloy-contribution-iteration-cell">
                      <span className="alloy-iteration-badge">
                        Iteration {artifact.latestVersion}
                      </span>
                      {artifact.accepted && (
                        <span className="alloy-accepted-pill">
                          <SealCheck size={13} weight="fill" aria-hidden="true" />
                          Accepted
                        </span>
                      )}
                    </div>
                    <div role="cell" className="alloy-contribution-updated">
                      {owner && <span>{owner.name} · </span>}
                      <time dateTime={date}>{humanDate(date)}</time>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <Empty
            icon={joined && hasFilters ? MagnifyingGlass : Cube}
            title={
              joined
                ? hasFilters
                  ? "No Matching Contributions"
                  : "No Contributions Here Yet"
                : "Join to See This Hub’s Workbench"
            }
          >
            <p>
              {joined
                ? hasFilters
                  ? "Try another title, type, or Room."
                  : "Contributions in rooms you can access will appear here."
                : "Workbench is available to members with room access."}
            </p>
          </Empty>
        )}
        {more && <div className="alloy-workbench-more">{more}</div>}
      </div>
      <ActionPopover
        anchor={params.has("addWork") && canAdd ? addButton : null}
        title="Choose a Room"
        width={280}
        align="end"
        close={closeRoomChoice}
      >
        <div className="alloy-workbench-room-choice">
          <p>Your contribution will be shared in this Room.</p>
          {rooms
            .filter(room => room.permissions.send)
            .map(room => (
              <Link
                key={room.id}
                to={alloyPath(
                  `/alloy/messages/${encodeURIComponent(room.id)}?uploadWork=new&returnTo=${encodeURIComponent(returnTo)}`
                )}
              >
                #{room.subject}
              </Link>
            ))}
        </div>
      </ActionPopover>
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
    [media, setMedia] = useState<{ id: string; name: string }>(),
    [sprite, setSprite] = useState<SpriteDraft>(emptySpriteDraft),
    [entryPoint, setEntryPoint] = useState("");
  const action = useAction(),
    upload = useAction();
  const openPicker = useUploadPicker();
  const uploadDestination = `artifact:new:${conversationId}:${kind}`;
  const rules = isUploadedKind(kind) ? uploadRules[kind] : undefined,
    fileHint = `The first file attaches to this contribution; additional files are saved in My Files. ${rules?.hint || ""}`;
  const [existingFiles, setExistingFiles] = useState(false);
  const previousInitialKind = useRef(initialKind);
  useEffect(() => {
    if (previousInitialKind.current === initialKind) return;
    previousInitialKind.current = initialKind;
    if (initialKind && initialKind !== kind) {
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
      const spriteSheet = kind === "image" ? spriteFromDraft(sprite) : undefined;
      const metadata = {
        ...(spriteSheet ? { sprite: spriteSheet } : {}),
        ...(kind === "build" && entryPoint.trim() ? { entryPoint: entryPoint.trim() } : {})
      };
      const artifact = await alloyApi.createArtifact(conversationId, {
        title,
        kind,
        intent,
        text: kind === "text" || kind === "code" ? text : undefined,
        mediaId: media?.id,
        notes,
        ...(Object.keys(metadata).length ? { metadata } : {})
      });
      if (isCurrentTask()) {
        setTitle("");
        setKind("image");
        setIntent("just-sharing");
        setText("");
        setNotes("");
        setMedia(undefined);
        setSprite(emptySpriteDraft);
        setEntryPoint("");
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
                {contributionTypes.map(type => (
                  <option key={type.kind} value={type.kind}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Sharing Purpose">
              <Select value={intent} onChange={e => setIntent(e.target.value)}>
                {Object.entries(intentLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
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
            <Field label="File" hint={fileHint}>
              <UploadDropZone
                buttonClassName="alloy-secondary"
                disabled={upload.pending}
                label="Upload File(s)"
                dropLabel="Drag & drop files here, or"
                onBrowse={() =>
                  openPicker({
                    destination: "New Workbench Contribution",
                    accept: rules?.accept,
                    hint: fileHint,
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
                onDropFiles={droppedFiles =>
                  openPicker({
                    destination: "New Workbench Contribution",
                    accept: rules?.accept,
                    hint: fileHint,
                    initialFiles: droppedFiles,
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
              />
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
              accept={rules?.mimes || []}
              close={() => setExistingFiles(false)}
              choose={row => {
                supersedeUpload();
                setMedia({ id: row.id, name: row.name });
                if (!title) setTitle(row.name.slice(0, 100));
                setExistingFiles(false);
              }}
            />
          )}
          {kind === "image" && <SpriteFields value={sprite} change={setSprite} />}
          {kind === "build" && <BuildStartField value={entryPoint} change={setEntryPoint} />}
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
            {upload.pending
              ? "Uploading…"
              : action.pending
                ? "Adding to Workbench…"
                : "Add to Workbench"}
          </button>
        </div>
      </form>
    </section>
  );
}
