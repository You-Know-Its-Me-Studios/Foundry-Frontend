import { FoundryTranscript } from "../components/FoundryTranscript";
import { useUpgradeDraft } from "../components/MembershipTools";
import { useRef, useState, type ComponentProps } from "react";
import { useParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import "../components/foundry-transcript.css";
import "./foundry-workspace.css";
import { useExpansion } from "../app/expansion";
import { useApp, useTask } from "../app/state";
import { request } from "../services/api";
import { DataState } from "../components/ExpansionUI";
import { alloyPath } from "../domain/origins";
type TranscriptMessage = ComponentProps<typeof FoundryTranscript>["messages"][number];
type ConversationPage = {
  conversation: { subject: string };
  messages: TranscriptMessage[];
  nextBefore?: string;
};
type HistoryList = {
  items: { id: string; title: string; cutoff: string }[];
  next?: string;
  note?: string;
};
type HistoryDetail = {
  title: string;
  cutoff: string;
  items: TranscriptMessage[];
  next?: string;
  versions: {
    id: string;
    number?: number;
    version?: number;
    notes?: string;
    mediaId?: string;
    text?: string;
  }[];
};
type MessagePage = { messages: TranscriptMessage[]; nextBefore?: string };
import { PageHead, ErrorBox, Field, MediaLink } from "../components/ui";
import { UploadField } from "../components/ui/upload-field";
export function FoundryConversation() {
  const { id } = useParams(),
    { resources } = useApp(),
    task = useTask(),
    [body, setBody] = useState(""),
    [mediaIds, setMediaIds] = useState<string[]>([]),
    [before, setBefore] = useState<string>(),
    client = useRef(crypto.randomUUID()),
    reply = useRef<HTMLTextAreaElement>(null);
  useUpgradeDraft(`recruitment-reply:${id}`, { body, mediaIds }, value => {
    setBody(value.body);
    setMediaIds(value.mediaIds);
  });
  const state = useExpansion(`foundry-recruitment-chat:${id}:${before || ""}`, () =>
    request<ConversationPage>(
      `/recruitment/conversations/${encodeURIComponent(id || "")}${before ? `?before=${encodeURIComponent(before)}` : ""}`
    )
  );
  return (
    <div className="foundry-conversation">
      <Link className="back-link" to="/workspace/recruitment">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to Recruitment
      </Link>
      <PageHead
        variant="operational"
        title={state.data?.conversation.subject || "Recruitment conversation"}
        body="Discuss the application, offer and work here. Replies are included on Free."
        actions={
          <Link className="text-link" to={alloyPath("/alloy")}>
            Open Alloy
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        }
      />
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <div className="foundry-conversation-thread">
            {state.data.nextBefore && (
              <button
                type="button"
                className="foundry-conversation-more"
                onClick={() => setBefore(state.data?.nextBefore)}
              >
                Earlier messages
              </button>
            )}
            <FoundryTranscript messages={state.data.messages} participant="Project participant" />
            {before && (
              <button
                type="button"
                className="foundry-conversation-more"
                onClick={() => setBefore(undefined)}
              >
                Latest messages
              </button>
            )}
            <form
              className="foundry-composer form-stack"
              onSubmit={e => {
                e.preventDefault();
                void task.run(async () => {
                  await request(`/recruitment/conversations/${id}/messages`, "POST", {
                    body,
                    mediaIds,
                    clientId: client.current
                  });
                  client.current = crypto.randomUUID();
                  setBody("");
                  setMediaIds(previous => previous.filter(id => !mediaIds.includes(id)));
                  resources.get(`foundry-recruitment-chat:${id}:`).invalidate();
                  setBefore(undefined);
                  if (!before) await state.refresh();
                  requestAnimationFrame(() => reply.current?.focus());
                }, "Reply sent.");
              }}
            >
              <fieldset className="conversation-composer-fields" disabled={task.pending}>
                <Field label="Reply">
                  <textarea
                    ref={reply}
                    rows={3}
                    required={!mediaIds.length}
                    maxLength={10000}
                    value={body}
                    onChange={e => setBody(e.target.value)}
                  />
                </Field>
                <UploadField
                  destinationKey={`recruitment-reply:${id}`}
                  label="Attach files"
                  multiple
                  maxFiles={10 - mediaIds.length}
                  onStored={id =>
                    setMediaIds(previous => (previous.includes(id) ? previous : [...previous, id]))
                  }
                />
                {mediaIds.map((id, index) => (
                  <div className="conversation-attachment" key={id}>
                    <MediaLink mediaId={id} label={`Attached file ${index + 1}`} />
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setMediaIds(mediaIds.filter(value => value !== id))}
                    >
                      Remove attachment
                    </button>
                  </div>
                ))}
              </fieldset>
              <ErrorBox error={task.error} />
              <div className="foundry-composer-actions">
                <button className="button small" disabled={task.pending}>
                  {"Send Reply"}
                </button>
              </div>
            </form>
            <p className="foundry-conversation-note">
              Buyer and seller support stays in its own support thread.
            </p>
          </div>
        )}
      </DataState>
    </div>
  );
}
export function CollaborationHistory() {
  const [after, setAfter] = useState<string>(),
    [selected, setSelected] = useState(""),
    [before, setBefore] = useState<string>();
  const list = useExpansion(`collaboration-history:${after || ""}`, () =>
    request<HistoryList>(
      `/collaboration-history${after ? `?after=${encodeURIComponent(after)}` : ""}`
    )
  );
  const detail = useExpansion(
    `collaboration-history-detail:${selected}:${before || ""}`,
    () =>
      request<HistoryDetail>(
        `/collaboration-history/${encodeURIComponent(selected)}${before ? `?before=${encodeURIComponent(before)}` : ""}`
      ),
    { enabled: !!selected }
  );
  return (
    <div className="collaboration-history">
      <PageHead
        variant="operational"
        title="Collaboration history"
        body="Read-only history from past collaborations."
        actions={
          <Link className="text-link" to="/workspace/recruitment">
            Recruitment
          </Link>
        }
      />
      <div className="collaboration-history-body">
        <DataState
          loading={list.loading}
          hasData={!!list.data}
          error={list.error}
          retry={() => void list.refresh()}
        >
          {list.data?.items.length ? (
            <div className="collaboration-history-list">
              {list.data.items.map(row => (
                <div className="activity-row" key={row.id}>
                  <button
                    className="text-link"
                    aria-current={selected === row.id ? "true" : undefined}
                    onClick={() => {
                      setSelected(row.id);
                      setBefore(undefined);
                    }}
                  >
                    {row.title}
                  </button>
                  <time>{new Date(row.cutoff).toLocaleDateString()}</time>
                </div>
              ))}
            </div>
          ) : (
            <p className="collaboration-history-empty">
              No collaboration history available. Earlier collaborations may not appear if you left
              before history tracking was added.
            </p>
          )}
          {list.data?.next && (
            <button
              type="button"
              className="foundry-conversation-more"
              onClick={() => setAfter(list.data?.next)}
            >
              More history
            </button>
          )}
          <p className="small muted">{list.data?.note}</p>
        </DataState>
        {selected && (
          <DataState
            loading={detail.loading}
            hasData={!!detail.data}
            error={detail.error}
            retry={() => void detail.refresh()}
          >
            {detail.data && (
              <section className="content-stack collaboration-history-detail">
                <div className="collaboration-history-detail-head">
                  <h2>{detail.data.title}</h2>
                  <p>
                    History through {new Date(detail.data.cutoff).toLocaleString()}. Later edits
                    are excluded.
                  </p>
                </div>
                <FoundryTranscript
                  messages={detail.data.items}
                  participant="Collaboration participant"
                />
                {detail.data.next && (
                  <button
                    type="button"
                    className="foundry-conversation-more"
                    onClick={() => setBefore(detail.data?.next)}
                  >
                    Earlier records
                  </button>
                )}
                {before && (
                  <button
                    type="button"
                    className="foundry-conversation-more"
                    onClick={() => setBefore(undefined)}
                  >
                    Latest records
                  </button>
                )}
                <h3>Previous contribution versions</h3>
                {detail.data.versions.map(row => (
                  <details className="conversation-version" key={row.id}>
                    <summary>Version {row.number || row.version || row.id}</summary>
                    <p>{row.notes}</p>
                    {row.mediaId && (
                      <MediaLink mediaId={row.mediaId} label="Previous version file" />
                    )}
                    {row.text && <pre style={{ whiteSpace: "pre-wrap" }}>{row.text}</pre>}
                  </details>
                ))}
              </section>
            )}
          </DataState>
        )}
      </div>
    </div>
  );
}

export function SupportConversation({ caseId }: { caseId: string }) {
  const { resources } = useApp(),
    task = useTask(),
    [before, setBefore] = useState<string>(),
    [body, setBody] = useState(""),
    client = useRef(crypto.randomUUID()),
    reply = useRef<HTMLTextAreaElement>(null);
  const state = useExpansion(`foundry-support-chat:${caseId}:${before || ""}`, () =>
    request<MessagePage>(
      `/marketplace/support/${encodeURIComponent(caseId)}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`
    )
  );
  return (
    <section className="content-stack">
      <h3>Case conversation</h3>
      <p>Buyer and seller support messaging is included on the Free plan.</p>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <FoundryTranscript messages={state.data.messages} participant="Case participant" />
        )}
        {state.data?.nextBefore && (
          <button className="button subtle small" onClick={() => setBefore(state.data?.nextBefore)}>
            Earlier messages
          </button>
        )}
        {before && (
          <button className="button subtle small" onClick={() => setBefore(undefined)}>
            Latest messages
          </button>
        )}
      </DataState>
      {state.data && (
        <form
          className="foundry-composer form-stack"
          onSubmit={e => {
            e.preventDefault();
            void task.run(async () => {
              await request(`/marketplace/support/${encodeURIComponent(caseId)}/messages`, "POST", {
                clientId: client.current,
                body
              });
              client.current = crypto.randomUUID();
              setBody("");
              resources.get(`foundry-support-chat:${caseId}:`).invalidate();
              setBefore(undefined);
              if (!before) await state.refresh();
              requestAnimationFrame(() => reply.current?.focus());
            }, "Support reply sent.");
          }}
        >
          <Field label="Reply to this case">
            <textarea
              ref={reply}
              readOnly={task.pending}
              required
              value={body}
              maxLength={10000}
              onChange={e => setBody(e.target.value)}
            />
          </Field>
          <ErrorBox error={task.error} />
          <button className="button small" disabled={task.pending}>
            {"Send Reply"}
          </button>
        </form>
      )}
    </section>
  );
}
