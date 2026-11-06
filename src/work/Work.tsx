import { FeedbackReport } from "./Reports";
import { measureWork, useWorkMeasurement } from "./measurement";
import { ExportVersion } from "./ExportVersion";
import { ReviewerAvailability, RequestCuration } from "./ReviewOperations";
import { useFormDraft } from "./useFormDraft";
import { workStage } from "./labels";
import { LearningProgress } from "./LearningProgress";
import { Publication } from "./Publication";
import { useState, useRef } from "react";
import {
  Link,
  useParams,
  useSearchParams,
  useLocation,
} from "react-router-dom";
import { usePerson } from "../app/state";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox, Field, RequireSession, ReportButton } from "../components/ui";
import { workApi, type WorkListing } from "./api";
import { WorkTile } from "./WorkTile";
import { PROJECT_CATEGORIES } from "../domain/labels";
import type {
  FeedbackRequest,
  WorkDetail,
  WorkFeedback,
  WorkVersion,
} from "./models";
import "./work.css";
import { WorkWorkspaceTools, FeedbackTask } from "./Workspaces";
import WorkAssistance from "./WorkAssistance";

function useWorkResource<T>(
  key: string,
  read: (signal: AbortSignal) => Promise<T>,
) {
  return usePageResource<T>(`work:${key}`, read);
}
export function ExploreWork({ feedback = false }: { feedback?: boolean }) {
  const [params, setParams] = useSearchParams(),
    person = usePerson();
  const query = new URLSearchParams(params);
  if (feedback) query.set("view", "feedback");
  const page = useWorkResource<WorkListing>(query.toString(), (signal) =>
    workApi.list(query.toString(), signal),
  );
  const view = feedback ? "feedback" : params.get("view") || "explore";
  return (
    <div className="page-frame work-page">
      <header className="work-page-head">
        <p className="work-eyebrow">AI welcome. Care expected.</p>
        <h1>
          {feedback
            ? "A fresh pair of eyes helps."
            : "Made with intent. Open to possibility."}
        </h1>
        <p>
          {feedback
            ? "Pick a specific question. Inspect the work. Share what you noticed. Five minutes can be useful."
            : "Explore what people are building with AI, from early experiments to usable releases."}
        </p>
        <Link className="button primary" to="/share">
          Share work
        </Link>
      </header>
      {feedback && <><p><Link to={params.get("curated") ? "/feedback" : "/feedback?curated=yes"}>{params.get("curated") ? "All open questions" : "Staff review selections"}</Link>{params.get("curated") && " · Explicit staff selections. This does not certify the work or promise a response."}</p></>}
      <nav className="work-tabs" aria-label="Browse work">
        {[
          ["explore", "Explore"],
          ["recent", "Newest"],
          ["feedback", "Needs feedback"],
          ["improved", "Recently improved"],
          ...(person ? [["following", "Following"]] : []),
        ].map(([key, label]) => (
          <Link
            key={key}
            aria-current={view === key ? "page" : undefined}
            to={
              key === "feedback"
                ? "/feedback"
                : `/explore${key === "explore" ? "" : `?view=${key}`}`
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      <form
        className="work-search"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setParams({
            ...(view !== "explore" ? { view } : {}),
            ...(params.get("creator") ? { creator: params.get("creator")! } : {}),
            ...(params.get("curated") ? { curated: "yes" } : {}),
            q: String(data.get("q") || ""),
            ...Object.fromEntries(["category", "stage", "preview", "checks"].flatMap(key => data.get(key) ? [[key, String(data.get(key))]] : [])),
          });
        }}
      >
        <label htmlFor="work-search">Find work</label>
        <input
          id="work-search"
          name="q"
          defaultValue={params.get("q") || ""}
          placeholder="A tool, idea or technique"
        />
        <button className="button">Search</button>
        <div className="work-filters">
          <label>Type of creation<select name="category" defaultValue={params.get("category") || ""}><option value="">All types</option>{PROJECT_CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>Stage<select name="stage" defaultValue={params.get("stage") || ""}><option value="">All stages</option><option value="prototype">Experiment</option><option value="active development">Work in progress</option><option value="released">Usable release</option></select></label>
          <label><input type="checkbox" name="preview" value="yes" defaultChecked={params.get("preview") === "yes"} /> Demo or artifact link</label>
          <label><input type="checkbox" name="checks" value="yes" defaultChecked={params.get("checks") === "yes"} /> Creator has described checks</label>
        </div>
      </form>
      {page.error ? (
        <>
          <ErrorBox error={page.error} />
          <button onClick={() => void page.refresh()}>Try again</button>
        </>
      ) : page.loading ? (
        <p role="status">Loading work…</p>
      ) : (
        <>
          <p className="work-order">{page.data?.ordering}</p>
          {params.has("creator") && <p>Showing one creator’s public work. <Link to="/explore">Show all creators</Link></p>}
          <div className="work-grid">
            {page.data?.items.map((work) => (
              <WorkTile key={work.id} work={work} />
            ))}
          </div>
          {!page.data?.items.length && (
            <section className="work-empty">
              <h2>
                {["q", "category", "stage", "preview", "checks", "curated"].some(key => params.has(key))
                  ? "No work matches this search yet."
                  : feedback
                    ? "No public requests are open yet."
                    : "The workshop is just getting started."}
              </h2>
              <p>
                {feedback
                  ? "Feedback comes from people who choose to help. There is no guaranteed response time. You can share a question directly or keep going with a self-check."
                  : "Share something real, even if it is unfinished. Or inspect a clearly labeled example of feedback and revision."}
              </p>
              <Link to="/work-example">Explore the example</Link>
              <Link to="/learn">Find a practical starting point</Link>
            </section>
          )}
          <nav className="work-actions" aria-label="Results pages">
            {Number(params.get("page") || 1) > 1 && (
              <button
                onClick={() =>
                  setParams((previous) => {
                    previous.set(
                      "page",
                      String(Number(previous.get("page")) - 1),
                    );
                    return previous;
                  })
                }
              >
                Previous
              </button>
            )}
            {page.data?.next && (
              <button
                onClick={() =>
                  setParams((previous) => {
                    previous.set("page", String(page.data!.next));
                    return previous;
                  })
                }
              >
                Next
              </button>
            )}
          </nav>
        </>
      )}
      {feedback && <ReviewerAvailability />}
    </div>
  );
}
function useWorkAction(refresh: () => void) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>(),
    [notice, setNotice] = useState("");
  const lock = useRef(false);
  const run = async (action: () => Promise<unknown>, message: string) => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await action();
      setNotice(message);
      refresh();
      return true;
    } catch (error) {
      setError(error as Error);
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return {
    busy,
    run,
    feedback: (
      <>
        <ErrorBox error={error} />
        {notice && <p role="status">{notice}</p>}
      </>
    ),
  };
}
const read = (form: HTMLFormElement, name: string) =>
  String(new FormData(form).get(name) || "");
function ReviewItem({
  item,
  work,
  refresh,
}: {
  item: WorkFeedback;
  work: WorkDetail;
  refresh: () => void;
}) {
  const location = useLocation();
  const person = usePerson(),
    action = useWorkAction(refresh),
    [mode, setMode] = useState<"respond" | "recheck">(),
    [recheckId, setRecheckId] = useState(() => crypto.randomUUID());
  const versions = work.versions,
    original = versions.find((v) => v.id === item.versionId);
  const author = work.people.find((p) => p.id === item.authorId);
  return (
    <article className="work-review" id={`feedback-${item.id}`}>
      <header>
        <strong>{author?.name || "Member"}</strong>
        <span>
          {item.relationship === "collaborator"
            ? "Team feedback"
            : item.relationship === "creator"
              ? "Creator"
              : "Community feedback"}{" "}
          · {item.kind.replaceAll("-", " ")} · Version{" "}
          {original?.number || "unavailable"}
        </span>
      </header>
      {item.location && <p>At: {item.location}</p>}
      {item.examined && (
        <p>
          <strong>Examined:</strong> {item.examined}
        </p>
      )}
      <p>{item.body}</p>
      {item.impact && (
        <p>
          <strong>Why it matters:</strong> {item.impact}
        </p>
      )}
      {item.suggestion && (
        <p>
          <strong>Suggested next step:</strong> {item.suggestion}
        </p>
      )}
      {item.notChecked && (
        <p>
          <strong>Not checked:</strong> {item.notChecked}
        </p>
      )}
      {item.helpful && <p>Marked helpful by the creator</p>}
      {item.response && (
        <div className="work-response">
          <strong>
            {item.response.state === "addressed"
              ? "Addressed by creator; reviewer recheck is separate"
              : `Creator: ${item.response.state}`}
          </strong>
          <p>{item.response.explanation}</p>
          {item.response.versionId && (
            <Link to={`?version=${item.response.versionId}#artifact`}>
              View addressing revision
            </Link>
          )}
        </div>
      )}
      {item.rechecks.map((check, index) => (
        <div className="work-recheck" key={index}>
          <strong>
            Reviewer recheck · {check.result.replaceAll("-", " ")} · Version{" "}
            {versions.find((v) => v.id === check.versionId)?.number ||
              "unavailable"}
          </strong>
          <p>{check.note}</p>
          <time dateTime={check.at}>
            {new Date(check.at).toLocaleDateString()}
          </time>
        </div>
      ))}
      <div className="work-actions">
        {work.canEdit && (
          <>
            <button
              disabled={action.busy}
              onClick={() =>
                void action.run(
                  () =>
                    workApi.respond(work.work.id, item.id, {
                      helpful: !item.helpful,
                    }),
                  "Feedback acknowledgement saved.",
                )
              }
            >
              {item.helpful ? "Remove helpful mark" : "Mark helpful"}
            </button>
            <button onClick={() => setMode("respond")}>Respond</button>
          </>
        )}
        {person?.id === item.authorId && (
          <button onClick={() => setMode("recheck")}>Record a recheck</button>
        )}
      </div>
      {person && location.pathname.startsWith("/alloy/") && <FeedbackTask workId={work.work.id} feedbackId={item.id} />}
      {mode && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            void action
              .run(
                () =>
                  mode === "respond"
                    ? workApi.respond(work.work.id, item.id, {
                        state: read(form, "state"),
                        explanation: read(form, "note"),
                        ...(read(form, "version")
                          ? { versionId: read(form, "version") }
                          : {}),
                      })
                    : workApi.recheck(work.work.id, item.id, {
                        clientId: recheckId,
                        result: read(form, "state"),
                        note: read(form, "note"),
                        versionId: read(form, "version"),
                      }),
                "Response saved.",
              )
              .then((ok) => {
                if (ok) { setMode(undefined); setRecheckId(crypto.randomUUID()); }
              });
          }}
        >
          <Field label={mode === "respond" ? "Response" : "Recheck result"}>
            <select name="state">
              {(mode === "respond"
                ? ["clarification", "accepted", "declined", "addressed"]
                : ["confirmed", "still-present", "inconclusive"]
              ).map((state) => (
                <option key={state} value={state}>
                  {state.replaceAll("-", " ")}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Version">
            <select name="version" required={mode === "recheck"}>
              <option value="">Choose a version</option>
              {versions.map((v) => (
                <option key={v.id} value={v.id}>
                  Version {v.number}: {v.title}
                </option>
              ))}
            </select>
          </Field>
          <Field
            label={mode === "respond" ? "Explanation" : "What did you recheck?"}
          >
            <textarea
              name="note"
              required
              minLength={mode === "recheck" ? 10 : 1}
              maxLength={4000}
            />
          </Field>
          <button disabled={action.busy}>
            Save {mode === "respond" ? "response" : "recheck"}
          </button>
          <button type="button" onClick={() => setMode(undefined)}>
            Cancel
          </button>
        </form>
      )}
      <FeedbackReport workId={work.work.id} feedbackId={item.id} authorId={item.authorId} />
      {action.feedback}
    </article>
  );
}
function FeedbackForm({
  work,
  request,
  refresh,
}: {
  work: WorkDetail;
  request: FeedbackRequest;
  refresh: () => void;
}) {
  const action = useWorkAction(refresh), draft = useFormDraft(`feedback:${work.work.id}:${request.id}`);
  return (
    <RequireSession>
      <form
        className="work-form" ref={draft.formRef} onChange={draft.save}
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const fields = Object.fromEntries(new FormData(form));
          void action
            .run(
              () =>
                workApi.feedback(work.work.id, {
                  ...fields,
                  clientId: draft.clientId,
                  requestId: request.id,
                }),
              "Your feedback is attached to this version.",
            )
            .then((ok) => {
              if (ok) {
                draft.clear();
              }
            });
        }}
      >
        <h3>What did you notice?</h3>
        <p>
          You are responding to: <strong>{request.focus}</strong>
        </p>
        <Field label="Type of feedback">
          <select name="kind">
            <option value="observation">Observation</option>
            <option value="opinion">Opinion</option>
            <option value="reproduced-problem">Reproduced problem</option>
            <option value="suggestion">Suggestion</option>
            <option value="human-review">Scoped human review</option>
          </select>
        </Field>
        <Field label="Your observation" required>
          <textarea name="body" required minLength={5} maxLength={6000} />
        </Field>
        <Field
          label="Where?"
          hint="A screen, interaction, line, timestamp or test step"
        >
          <input name="location" maxLength={300} />
        </Field>
        <details>
          <summary>Add review detail</summary>
          {[
            ["examined", "What I examined"],
            ["impact", "Why it matters"],
            ["suggestion", "Suggested next step"],
            ["notChecked", "What I did not check"],
          ].map(([name, label]) => (
            <Field key={name} label={label}>
              <textarea name={name} maxLength={4000} />
            </Field>
          ))}
        </details>
        {draft.storageError && <p role="status">This browser could not save your draft. Keep this page open until you submit.</p>}
        {action.feedback}
        <button className="button primary" disabled={action.busy}>
          Share feedback
        </button>
      </form>
    </RequireSession>
  );
}
function VersionForm({
  work,
  refresh,
}: {
  work: WorkDetail;
  refresh: () => void;
}) {
  const action = useWorkAction(refresh), draft = useFormDraft(`version:${work.work.id}`);
  return (
    <form
      className="work-form" ref={draft.formRef} onChange={draft.save}
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget,
          fields = Object.fromEntries(new FormData(form));
        void action.run(
          () =>
            workApi.version(work.work.id, {
              ...fields,
              clientId: draft.clientId,
              meaningful: fields.meaningful === "on",
            }),
          "Version saved. Earlier feedback keeps its original scope.",
        ).then(ok => { if (ok) draft.clear(); });
      }}
    >
      <h2>Save a version</h2>
      <Field label="Version title" required>
        <input name="title" required maxLength={160} />
      </Field>
      <Field label="Artifact or demo link">
        <input name="url" type="url" maxLength={2048} />
      </Field>
      <Field label="Or include a text artifact">
        <textarea name="text" maxLength={40000} />
      </Field>
      <Field label="What changed and why?">
        <textarea name="changes" maxLength={4000} />
      </Field>
      <label className="work-check">
        <input name="meaningful" type="checkbox" />
        This changes what someone can do or understand, beyond a minor edit.
      </label>
      {[
        ["aiUse", "How AI helped"],
        ["checks", "What you checked"],
        ["limitations", "Limitations and uncertainty"],
      ].map(([name, label]) => (
        <Field
          label={label}
          key={name}
          required
          hint={
            name === "checks"
              ? "It is fine to say a check has not been performed."
              : undefined
          }
        >
          <textarea name={name} required maxLength={4000} />
        </Field>
      ))}
      <Field label="Credits">
        <textarea name="credits" maxLength={4000} />
      </Field>
      <Field label="License or reuse permissions">
        <input name="license" maxLength={4000} />
      </Field>
      <Field label="Version visibility">
        <select name="visibility" defaultValue="private">
          <option value="private">Private to me</option>
          <option value="public">
            Visible to people who can read this work
          </option>
        </select>
      </Field>
      <p>
        Only these fields become part of this version. Conversations, other
        files and private feedback are not included.
      </p>
      {draft.storageError && <p role="status">This browser could not save your draft. Keep this page open until you submit.</p>}
      {action.feedback}
      <button className="button primary" disabled={action.busy}>
        Save version
      </button>
    </form>
  );
}
export function WorkPage() {
  const { workId = "" } = useParams(),
    person = usePerson(),
    location = useLocation(),
    [params, setParams] = useSearchParams();
  const query = new URLSearchParams();
  for (const key of ["version", "request", "feedback", "versionsPage", "requestsPage", "feedbackPage"]) if (params.has(key)) query.set(key, params.get(key)!);
  const page = useWorkResource(`${workId}:${query}`, (signal) => workApi.get(workId, signal, query.toString())),
    action = useWorkAction(page.refresh);
  const [adding, setAdding] = useState(false),
    [asking, setAsking] = useState(false),
    [copyNotice, setCopyNotice] = useState(""),
    [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const data = page.data,
    chosen = data?.versions.find((v) => v.id === params.get("version")),
    version = params.has("version") ? chosen : data?.versions.find(v => v.id === data.selectedVersionId);
  const publicVersion = data?.work.visibility === "public" && data.work.status === "published" && version?.visibility === "public";
  useWorkMeasurement("work-viewed", workId, version?.id, publicVersion);
  const requests =
    data?.requests.filter((r) => r.versionId === version?.id) || [];
  const selectedRequest =
    requests.find((r) => r.id === params.get("request")) ||
    (params.has("request")
      ? undefined
      : requests.find((r) => r.state === "open"));
  if (page.loading)
    return (
      <div className="work-page" role="status">
        Loading work…
      </div>
    );
  if (page.error || !data)
    return (
      <div className="work-page">
        <ErrorBox error={page.error || new Error("Work is unavailable.")} />
        <button onClick={() => void page.refresh()}>Try again</button>
        <Link to="/explore">Explore public work</Link>
      </div>
    );
  const creator = data.people.find((p) => p.id === data.work.ownerId);
  return (
    <div className="work-page work-detail">
      <Link to="/explore">← Explore work</Link>
      <header className="work-page-head">
        <p className="work-eyebrow">
          {data.work.demo ? "Demonstration · " : ""}
          {workStage(data.work.stage)} ·{" "}
          {data.work.visibility === "private" ||
          data.work.status !== "published"
            ? "Private work"
            : "Public work"}
        </p>
        <h1>{data.work.name}</h1>
        <p>{data.work.tagline}</p>
        <p>
          By{" "}
          <Link to={`/people/${creator?.id}`}>
            {creator?.name || "Creator"}
          </Link>
        </p>
        <div className="work-actions">
          {version?.url && (
            <a
              className="button primary"
              href={version.url}
              onClick={() => { if (publicVersion) measureWork("artifact-opened", workId, version.id); }}
              rel="noopener noreferrer"
            >
              Try or inspect the work ↗
            </a>
          )}
          <a className="button" href="#feedback">
            Give feedback
          </a>
          {person && (
            <button
              disabled={action.busy}
              onClick={() =>
                void action.run(
                  () => workApi.follow(workId, !data.following),
                  data.following
                    ? "Unfollowed. Your access has not changed."
                    : "Following this work.",
                )
              }
            >
              {data.following ? "Unfollow work" : "Follow updates"}
            </button>
          )}
          {data.following && (
            <button
              disabled={action.busy}
              onClick={() =>
                void action.run(
                  () => workApi.follow(workId, true, !data.muted),
                  "Notification preference saved.",
                )
              }
            >
              {data.muted ? "Unmute updates" : "Mute updates"}
            </button>
          )}
          {data.canEdit && (
            <Link to={`/projects/${workId}/edit`}>Edit work details</Link>
          )}
        </div>
        {action.feedback}
      </header>
      {version && <ExportVersion data={data} version={version} />}
      {version && (location.pathname.startsWith("/alloy/") ? <details open={params.get("assist") === "1"}><summary>AI assistance for this version</summary><WorkAssistance key={`${workId}:${version.id}`} data={data} version={version} /></details> : <Link className="button subtle" to={`/alloy/work/${workId}?${new URLSearchParams({ version: version.id, assist: "1" })}`}>Use AI with this version in Alloy</Link>)}
      <nav className="work-tabs" aria-label="Work sections">
        <a href="#artifact">Work</a>
        <a href="#feedback">Feedback</a>
        <a href="#versions">Versions</a>
        <a href="#process">How it was made</a>
        <a href="#checks">Checks and limitations</a>
      </nav>
      <section>
        <h2>Overview</h2>
        <p className="work-prose">{data.work.overview}</p>
      </section>
      {location.pathname.startsWith("/alloy/") && <WorkWorkspaceTools work={data} />}
      <section id="artifact">
        <div className="work-section-title">
          <h2>
            {version
              ? `Version ${version.number}: ${version.title}`
              : params.has("version")
                ? "This version is unavailable"
                : "Inspect the work"}
          </h2>
          {version && (
            <span>
              {version.visibility === "private"
                ? "Private to creator"
                : "Shared version"}
            </span>
          )}
        </div>
        {version?.text && (
          <pre className="work-artifact-text">{version.text}</pre>
        )}
        {version?.url && (
          <a
            className="work-artifact-link"
            href={version.url}
            onClick={() => { if (publicVersion) measureWork("artifact-opened", workId, version.id); }}
            rel="noopener noreferrer"
          >
            Open artifact or demo ↗<span>{new URL(version.url).hostname}</span>
          </a>
        )}
        {!version && (
          <p>
            {params.has("version")
              ? "It may be private or revoked. No other version is substituted for the requested one."
              : "No version snapshot has been published yet."}{" "}
            <Link to={`/projects/${workId}`}>
              View the creator’s existing project evidence
            </Link>
          </p>
        )}
      </section>
      {version && (
        <>
          <section id="process">
            <h2>How it was made</h2>
            <p className="work-prose">{version.aiUse}</p>
            {version.credits && <p>Credits: {version.credits}</p>}
            {version.license && <p>Reuse: {version.license}</p>}
          </section>
          <section id="checks">
            <h2>Checks and limitations</h2>
            <p className="work-eyebrow">
              Creator-described · Version {version.number} ·{" "}
              {new Date(version.createdAt).toLocaleDateString()}
            </p>
            <h3>What was checked</h3>
            <p className="work-prose">{version.checks}</p>
            <h3>What remains uncertain</h3>
            <p className="work-prose">{version.limitations}</p>
            <p>
              These are the creator’s statements. A review below applies only to
              its named version and scope.
            </p>
          </section>
        </>
      )}
      <section id="feedback">
        <div className="work-section-title">
          <h2>Feedback{version ? ` on version ${version.number}` : ""}</h2>
          {data.canEdit && version && (
            <button onClick={() => setAsking(!asking)}>
              Ask a specific question
            </button>
          )}
        </div>
        {asking && version && (
          <form
            className="work-form"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              void action
                .run(
                  () =>
                    workApi.ask(workId, {
                      clientId: requestId,
                      versionId: version.id,
                      focus: read(form, "focus"),
                      kind: read(form, "kind"),
                    }),
                  "Feedback request saved.",
                )
                .then((ok) => {
                  if (ok) {
                    setAsking(false);
                    setRequestId(crypto.randomUUID());
                  }
                });
            }}
          >
            <Field label="What would you like someone to look at?" required>
              <textarea
                name="focus"
                minLength={12}
                maxLength={1500}
                required
                placeholder="Can you complete the first task without getting stuck?"
              />
            </Field>
            <Field label="Focus">
              <select name="kind">
                {[
                  "first-impressions",
                  "usability",
                  "technical",
                  "bug",
                  "creative",
                  "learning",
                  "readiness",
                ].map((kind) => (
                  <option key={kind} value={kind}>
                    {kind.replaceAll("-", " ")}
                  </option>
                ))}
              </select>
            </Field>
            <p>
              Requesting feedback does not guarantee a reviewer or a response
              time.
            </p>
            <button disabled={action.busy}>Create request</button>
          </form>
        )}
        {copyNotice && <p role="status">{copyNotice}</p>}
        {requests.map((r) => (
          <div className="work-request" key={r.id}>
            <Link to={`?version=${r.versionId}&request=${r.id}#feedback`}>
              <strong>{r.focus}</strong>
            </Link>
            <p>
              {r.kind.replaceAll("-", " ")} · {r.state}
            </p>
            <RequestCuration workId={workId} request={r} canCurate={data.canCurate} refresh={page.refresh} />
            <div className="work-actions">
              <button
                onClick={() => {
                  void navigator.clipboard
                    .writeText(
                      `${window.location.origin}/work/${workId}?version=${r.versionId}&request=${r.id}#feedback`,
                    )
                    .then(
                      () => setCopyNotice("Feedback link copied."),
                      () =>
                        setCopyNotice(
                          "Copy the address from your browser to share this request.",
                        ),
                    );
                }}
              >
                Copy feedback link
              </button>
              {data.canEdit && (
                <>
                  {(["open", "paused", "closed"] as const)
                    .filter((state) => state !== r.state)
                    .map((state) => (
                      <button
                        key={state}
                        disabled={action.busy}
                        onClick={() =>
                          void action.run(
                            () => workApi.requestState(workId, r.id, state),
                            `Request ${state}.`,
                          )
                        }
                      >
                        {state === "open"
                          ? "Reopen"
                          : state === "paused"
                            ? "Pause"
                            : "Close"}
                      </button>
                    ))}
                </>
              )}
            </div>
          </div>
        ))}
        {!requests.length && (
          <p>
            No specific feedback request is recorded for this version. You can
            inspect the work without joining a team.
          </p>
        )}
        {params.has("request") && !selectedRequest && (
          <p role="status">
            That feedback request is unavailable for this version.
          </p>
        )}
        <HistoryPages kind="requests" paging={data.paging} />
        {data.feedback
          .filter((f) => f.versionId === version?.id)
          .map((item) => (
            <ReviewItem
              key={item.id}
              item={item}
              work={data}
              refresh={page.refresh}
            />
          ))}
        <HistoryPages kind="feedback" paging={data.paging} />
        {selectedRequest?.state === "open" && (
          <FeedbackForm
            key={`${person?.id}:${selectedRequest.id}`}
            work={data}
            request={selectedRequest}
            refresh={page.refresh}
          />
        )}
      </section>
      <ReportButton kind="project" targetId={data.work.id} />
      <section id="versions">
        <div className="work-section-title">
          <h2>Versions and updates</h2>
          {data.canEdit && (
            <button onClick={() => setAdding(!adding)}>
              {adding ? "Close version form" : "Add version"}
            </button>
          )}
        </div>
        {adding && (
          <VersionForm
            key={`${person?.id}:${data.work.id}`}
            work={data}
            refresh={() => {
              setAdding(false);
              page.refresh();
            }}
          />
        )}
        <ol className="work-history">
          {data.versions.map((v) => (
            <li key={v.id}>
              <Link to={`?version=${v.id}#artifact`}>
                Version {v.number} · {v.title}
              </Link>
              <time dateTime={v.createdAt}>
                {new Date(v.createdAt).toLocaleDateString()}
              </time>
              <p>{v.changes || "No change note supplied."}</p>
              {data.canEdit && (
                <button
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(
                      () =>
                        workApi.visibility(
                          workId,
                          v.id,
                          v.visibility === "public" ? "private" : "public",
                        ),
                      v.visibility === "public"
                        ? "Version revoked from shared views."
                        : "Version shared with this work’s audience.",
                    )
                  }
                >
                  {v.visibility === "public"
                    ? "Make version private"
                    : "Share this version"}
                </button>
              )}
            </li>
          ))}
        </ol>
        <HistoryPages kind="versions" paging={data.paging} />
      </section>
      {["active", "interest"].includes(data.work.recruitment) && (
        <section>
          <h2>Open to collaboration</h2>
          <Link to={`/projects/${workId}`}>View opportunities and terms</Link>
        </section>
      )}
      {data.canEdit && version && <LearningProgress workId={data.work.id} versionId={version.id} />}
      {data.canEdit && version && <Publication work={data.work} version={version} refresh={page.refresh} />}
      <footer className="work-actions">
        <Link
          to={`/alloy/work/${workId}?${new URLSearchParams({ ...(version ? { version: version.id } : {}), ...(selectedRequest ? { request: selectedRequest.id } : {}), returnTo: `/work/${workId}${location.search}` })}`}
        >
          Continue in Alloy workspace
        </Link>
        <button
          onClick={() => {
            const blob = new Blob([JSON.stringify(data, null, 2)], {
              type: "application/json",
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = `${workId}-evidence.json`;
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Export notes and evidence
        </button>
      </footer>
    </div>
  );
}

function HistoryPages({ kind, paging }: { kind: "versions" | "requests" | "feedback"; paging: WorkDetail["paging"] }) {
  const [params, setParams] = useSearchParams();
  const key = `${kind}Page` as const;
  const current = paging[key], more = kind === "versions" ? paging.moreVersions : kind === "requests" ? paging.moreRequests : paging.moreFeedback;
  if (current === 1 && !more) return null;
  function go(page: number) { const next = new URLSearchParams(params); next.set(key, String(page)); setParams(next); }
  return <nav className="work-actions" aria-label={`${kind} pages`}>{current > 1 && <button onClick={() => go(current - 1)}>Previous {kind}</button>}<span>Page {current}</span>{more && <button onClick={() => go(current + 1)}>More {kind}</button>}</nav>;
}
