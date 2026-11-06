import { useState, useRef, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { usePerson } from "../app/state";
import { Field, ErrorBox, RequireSession } from "../components/ui";
import { PROJECT_CATEGORIES } from "../domain/labels";
import { workApi } from "./api";
import "./work.css";
import type { LearningSubmission } from "./models";
import { useWorkMeasurement } from "./measurement";

const empty = () => ({
  draftId: crypto.randomUUID(),
  clientId: crypto.randomUUID(),
  text: "",
  name: "",
  description: "",
  url: "",
  category: "web-apps",
  stage: "prototype",
  aiTools: "",
  aiUse: "",
  checks: "",
  limitations: "",
  visibility: "public",
  focus: "",
  feedback: false,
  versionId: crypto.randomUUID(),
  requestId: crypto.randomUUID(),
  savedId: "",
  savedRevision: 0,
  learning: undefined as Pick<LearningSubmission["source"], "id" | "kind"> | undefined,
});
type Draft = ReturnType<typeof empty>;
export function ShareWork() {
  const person = usePerson(), [params] = useSearchParams();
  return (
    <RequireSession>
      <ShareForm key={`${person?.id}:${params.get("draft") || params.get("activity") || params.get("challenge") || "new"}`} />
    </RequireSession>
  );
}
function ShareForm() {
  useWorkMeasurement("share-started");
  const person = usePerson(), navigate = useNavigate(), [params] = useSearchParams();
  const requestedDraft = params.get("draft");
  const activity = params.get("activity"), challenge = params.get("challenge");
  const key = `foundry:share-work:${person?.id}:${requestedDraft || activity || challenge || "new"}`;
  const initial = () => ({ ...empty(), ...((activity || challenge) ? { visibility: "private", learning: { kind: challenge ? "challenge" as const : "practical" as const, id: challenge || activity! } } : {}) });
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const value = sessionStorage.getItem(key);
      return value ? { ...initial(), ...JSON.parse(value) } : initial();
    } catch {
      return initial();
    }
  });
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>(),
    [notice, setNotice] = useState("");
  const locked = useRef(false);
  const [loadingDraft, setLoadingDraft] = useState(!!requestedDraft);
  useEffect(() => {
    if (!requestedDraft) return;
    const controller = new AbortController();
    setLoadingDraft(true);
    workApi.draft<Draft & { workId: string; revision: number }>(requestedDraft, controller.signal).then(value => {
      setDraft({ ...empty(), ...value, clientId: crypto.randomUUID(), savedId: value.workId, savedRevision: value.revision });
    }).catch(error => { if (!controller.signal.aborted) setError(error); }).finally(() => { if (!controller.signal.aborted) setLoadingDraft(false); });
    return () => controller.abort();
  }, [requestedDraft]);
  useEffect(() => {
    try {
      sessionStorage.setItem(key, JSON.stringify(draft));
    } catch {
      setNotice(
        "Browser draft storage is unavailable. Use Save private draft to keep your progress.",
      );
    }
  }, [draft, key]);
  const update = <K extends keyof Draft>(field: K, value: Draft[K]) =>
    setDraft((previous) => ({ ...previous, [field]: value, clientId: crypto.randomUUID() }));
  async function save(publish: boolean) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(undefined);
    setNotice("");
    try {
      const saved = await workApi.share({
        clientId: draft.clientId, draftId: draft.draftId, workId: draft.savedId || undefined, revision: draft.savedRevision,
        finish: publish, name: draft.name, description: draft.description, url: draft.url, text: draft.text,
        category: draft.category, stage: draft.stage, aiTools: draft.aiTools, aiUse: draft.aiUse,
        checks: draft.checks, limitations: draft.limitations, visibility: draft.visibility,
        feedback: draft.feedback, focus: draft.focus, versionId: draft.versionId, requestId: draft.requestId, learning: draft.learning,
      });
      if (!publish) {
        setDraft(previous => ({ ...previous, savedId: saved.workId, savedRevision: saved.revision, clientId: crypto.randomUUID() }));
        setNotice("Private draft saved. Find it in My work, or continue here.");
        return;
      }
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* Server persistence succeeded; this tab may not support storage. */
      }
      navigate(
        `/work/${saved.workId}?version=${saved.versionId}${saved.requestId ? `&request=${saved.requestId}#feedback` : ""}`,
      );
    } catch (error) {
      setError(error as Error);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="work-page">
      <header className="work-page-head">
        <p className="work-eyebrow">
          Make something worth sharing. Start where you are.
        </p>
        <h1>{draft.learning ? "Keep what you learn." : "Share your work."}</h1>
        {draft.learning && <p>Your learning output starts private. You can record revisions without waiting for a volunteer and choose whether to publish it.</p>}
        <p>
          An experiment is welcome. Tell people what it does, how AI helped and
          what you would like them to look at.
        </p>
      </header>
      <form
        className="work-form"
        onSubmit={(event) => {
          event.preventDefault();
          void save(true);
        }}
      >
        {loadingDraft && <p role="status">Loading your saved draft…</p>}
        <fieldset disabled={loadingDraft || busy || !!requestedDraft && draft.savedId !== requestedDraft}>
        <Field label="Name" required>
          <input
            value={draft.name}
            onChange={(event) => update("name", event.target.value)}
            required
            minLength={3}
            maxLength={100}
          />
        </Field>
        <Field label="What does it do or explore?" required>
          <textarea
            value={draft.description}
            onChange={(event) => update("description", event.target.value)}
            required
            minLength={30}
            maxLength={4000}
          />
        </Field>
        <Field
          label="Artifact, preview or demo link"
          hint="Link directly to something people can try or inspect. Source code can remain private."
        >
          <input
            type="url"
            value={draft.url}
            onChange={(event) => update("url", event.target.value)}
            required={!draft.text.trim()}
            maxLength={2048}
          />
        </Field>
        <Field label="Or paste a text artifact" hint="A brief, design, code excerpt or example input and output. Only include material you have the right to share.">
          <textarea value={draft.text} onChange={event => update("text", event.target.value)} maxLength={40000} />
        </Field>
        <Field label="Type of work">
          <select
            value={draft.category}
            onChange={(event) => update("category", event.target.value)}
          >
            {PROJECT_CATEGORIES.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Stage">
          <select
            value={draft.stage}
            onChange={(event) => update("stage", event.target.value)}
          >
            <option value="prototype">Experiment</option>
            <option value="active development">Work in progress</option>
            <option value="released">Usable release</option>
          </select>
        </Field>
        <Field
          label="AI tools used"
          required
          hint="Name the tools, or explain if no AI was involved in this work."
        >
          <input
            value={draft.aiTools}
            onChange={(event) => update("aiTools", event.target.value)}
            required
            maxLength={500}
          />
        </Field>
        <Field label="How did AI help, and what did you decide?" required>
          <textarea
            value={draft.aiUse}
            onChange={(event) => update("aiUse", event.target.value)}
            required
            maxLength={4000}
          />
        </Field>
        <Field label="Visibility">
          <select
            value={draft.visibility}
            onChange={(event) => update("visibility", event.target.value)}
          >
            <option value="public">Public work page</option>
            <option value="private">Private work</option>
          </select>
        </Field>
        <label className="work-check">
          <input
            type="checkbox"
            checked={draft.feedback}
            onChange={(event) => update("feedback", event.target.checked)}
          />
          I would like feedback
        </label>
        {draft.feedback && (
          <Field
            label="What would you like someone to look at?"
            required
            hint="For example: Can you complete the first task without getting stuck?"
          >
            <textarea
              value={draft.focus}
              onChange={(event) => update("focus", event.target.value)}
              required
              minLength={12}
              maxLength={1500}
            />
          </Field>
        )}
        <details>
          <summary>Checks and limitations</summary>
          <Field
            label="What did you check?"
            hint="It is fine to say a specific check has not been performed."
          >
            <textarea
              value={draft.checks}
              onChange={(event) => update("checks", event.target.value)}
              maxLength={4000}
            />
          </Field>
          <Field label="What is unfinished or uncertain?">
            <textarea
              value={draft.limitations}
              onChange={(event) => update("limitations", event.target.value)}
              maxLength={4000}
            />
          </Field>
        </details>
        <p>
          You can add credits, reuse permissions, files and collaboration
          openings as the work develops. Sharing does not require recruiting or
          seller setup.
        </p>
        <ErrorBox error={error} />
        {notice && <p role="status">{notice}</p>}
        <div className="work-actions">
          <button className="button primary" disabled={busy}>
            {draft.visibility === "public"
              ? "Publish work"
              : "Save work and version"}
          </button>
          <button
            type="button"
            disabled={busy || draft.name.trim().length < 3}
            onClick={() => void save(false)}
          >
            Save private draft
          </button>
        </div>
        {draft.savedId && (
          <Link to={`/share?draft=${draft.savedId}`}>Reload the saved draft</Link>
        )}
        <p><Link to="/my-work">My work and saved drafts</Link></p>
        </fieldset>
      </form>
    </div>
  );
}
