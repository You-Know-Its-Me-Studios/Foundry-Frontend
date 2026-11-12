import { alloyPath } from "../domain/origins";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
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
  Code,
  CaretDown,
  FileText,
  Hash,
  Image as ImageIcon,
  MagnifyingGlass,
  File,
  Plus
} from "@phosphor-icons/react";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { useApp } from "../app/state";
import { alloyApi, type Artifact, type Conversation, type Person } from "./api";
import { humanDate, useAction, useAlloy, useTaskScope } from "./state";
import { Empty, ErrorNotice, Field, Select } from "./ui";

import { contributionPath } from "./workbenchNavigation";
import "./workbench.css";
import { useAlloyBreadcrumbs } from "./PageContext";
import { InlineLoader } from "../components/loading/Loaders";

export const intentLabels = {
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
