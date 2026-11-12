import { alloyPath } from "../domain/origins";
import { useState } from "react";
import {
  useUploadDestination,
  useUploadPicker,
  selectUploadFiles,
  uploadFiles
} from "../uploads/hooks";
import { MY_FILES_DESTINATION } from "../domain/uploads";
import type { MediaAttachment } from "../domain/models";
import { ArrowLeft, Anchor as AnchorIcon } from "@phosphor-icons/react";
import { ActionPopover } from "./ActionPopover";
import { useApp } from "../app/state";
import { alloyApi, type Anchor, type Artifact, type ArtifactVersion } from "./api";
import { humanDate, useAction, useTaskScope } from "./state";
import { ErrorNotice, Field, Select } from "./ui";

import "./workbench.css";
import { InlineLoader } from "../components/loading/Loaders";

export function IterationPicker({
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
export function TextPreview({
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
export function anchorLabel(anchor: Anchor, index?: number) {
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
export function VersionCreator({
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
export function AnchorContribution({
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
