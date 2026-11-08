import { FoundryTranscript } from "../components/FoundryTranscript";
import {
  UpgradeLink,
  useMembership,
  useUpgradeDraft,
} from "../components/MembershipTools";
import { useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { useApp, useTask } from "../app/state";
import { request } from "../services/api";
import { DataState } from "../components/ExpansionUI";
import {
  PageHead,
  ErrorBox,
  Field,
  MediaLink,
  UploadField,
  Pending,
} from "../components/ui";
export function FoundryConversation() {
  const { id } = useParams(),
    { resources } = useApp(),
    task = useTask(),
    [body, setBody] = useState(""),
    [mediaIds, setMediaIds] = useState<string[]>([]),
    [before, setBefore] = useState<string>(),
    client = useRef(crypto.randomUUID()),
    reply = useRef<HTMLTextAreaElement>(null);
  const membership = useMembership();
  useUpgradeDraft(`recruitment-reply:${id}`, { body, mediaIds }, (value) => {
    setBody(value.body);
    setMediaIds(value.mediaIds);
  });
  const state = useExpansion(
    `foundry-recruitment-chat:${id}:${before || ""}`,
    () =>
      request<any>(
        `/recruitment/conversations/${encodeURIComponent(id || "")}${before ? `?before=${encodeURIComponent(before)}` : ""}`,
      ),
  );
  return (
    <>
      <PageHead
        variant="operational"
        title={state.data?.conversation.subject || "Recruitment conversation"}
        body="Discuss the application, offer and work here. Replies are included on Free."
      />
      <Link to="/workspace/recruitment">Back to Recruitment</Link>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <>
            <FoundryTranscript
              messages={state.data.messages}
              participant="Project participant"
            />
            {state.data.nextBefore && (
              <button
                className="button subtle"
                onClick={() => setBefore(state.data.nextBefore)}
              >
                Earlier messages
              </button>
            )}
            {before && (
              <button
                className="button subtle"
                onClick={() => setBefore(undefined)}
              >
                Latest messages
              </button>
            )}
            <form
              className="foundry-composer form-stack"
              onSubmit={(e) => {
                e.preventDefault();
                void task.run(async () => {
                  await request(
                    `/recruitment/conversations/${id}/messages`,
                    "POST",
                    { body, mediaIds, clientId: client.current },
                  );
                  client.current = crypto.randomUUID();
                  setBody("");
                  setMediaIds((previous) =>
                    previous.filter((id) => !mediaIds.includes(id)),
                  );
                  resources.get(`foundry-recruitment-chat:${id}:`).invalidate();
                  setBefore(undefined);
                  if (!before) await state.refresh();
                  requestAnimationFrame(() => reply.current?.focus());
                }, "Reply sent.");
              }}
            >
              <fieldset
                className="conversation-composer-fields"
                disabled={task.pending}
              >
                <Field label="Reply">
                  <textarea
                    ref={reply}
                    required={!mediaIds.length}
                    maxLength={10000}
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                  />
                </Field>
                <UploadField
                  destinationKey={`recruitment-reply:${id}`}
                  label="Attach files"
                  multiple
                  maxFiles={10 - mediaIds.length}
                  onStored={(id) =>
                    setMediaIds((previous) =>
                      previous.includes(id) ? previous : [...previous, id],
                    )
                  }
                />
                {mediaIds.map((id, index) => (
                  <div key={id}>
                    <MediaLink
                      mediaId={id}
                      label={`Attached file ${index + 1}`}
                    />
                    <button
                      type="button"
                      className="text-link"
                      onClick={() =>
                        setMediaIds(mediaIds.filter((value) => value !== id))
                      }
                    >
                      Remove attachment
                    </button>
                  </div>
                ))}
              </fieldset>
              <ErrorBox error={task.error} />
              <button className="button" disabled={task.pending}>
                {task.pending ? <Pending label="Sending…" /> : "Send Reply"}
              </button>
            </form>
            <p>
              Alloy is included with Plus and Pro. Free members receive active
              project collaboration access once an offer is accepted and the
              resulting project membership is active. Buyer and seller support
              stays in its existing support flow.
            </p>
            <Link
              to="/alloy"
              onClick={(event) => {
                if (
                  !window.dispatchEvent(
                    new Event("foundry:preserve-upgrade-draft", {
                      cancelable: true,
                    }),
                  )
                )
                  event.preventDefault();
              }}
            >
              Open Alloy
            </Link>
            {!membership.data?.features.alloy && (
              <UpgradeLink feature="alloy">
                Full Alloy workspace · Plus
              </UpgradeLink>
            )}
          </>
        )}
      </DataState>
    </>
  );
}
export function CollaborationHistory() {
  const [after, setAfter] = useState<string>(),
    [selected, setSelected] = useState(""),
    [before, setBefore] = useState<string>();
  const list = useExpansion(`collaboration-history:${after || ""}`, () =>
    request<any>(
      `/collaboration-history${after ? `?after=${encodeURIComponent(after)}` : ""}`,
    ),
  );
  const detail = useExpansion(
    `collaboration-history-detail:${selected}:${before || ""}`,
    () =>
      request<any>(
        `/collaboration-history/${encodeURIComponent(selected)}${before ? `?before=${encodeURIComponent(before)}` : ""}`,
      ),
    { enabled: !!selected },
  );
  return (
    <>
      <PageHead
        variant="operational"
        title="Collaboration history"
        body="Read-only history from collaborations whose membership has ended."
      />
      <Link to="/workspace/recruitment">Recruitment</Link>
      <DataState
        loading={list.loading}
        hasData={!!list.data}
        error={list.error}
        retry={() => void list.refresh()}
      >
        {list.data?.items.length ? (
          list.data.items.map((row: any) => (
            <div className="activity-row" key={row.id}>
              <button
                className="text-link"
                onClick={() => {
                  setSelected(row.id);
                  setBefore(undefined);
                }}
              >
                {row.title}
              </button>
              <time>{new Date(row.cutoff).toLocaleDateString()}</time>
            </div>
          ))
        ) : (
          <p>
            No recorded collaboration history is available. Existing records are
            preserved; older departures may lack a recorded room-access scope.
          </p>
        )}
        {list.data?.next && (
          <button onClick={() => setAfter(list.data.next)}>More history</button>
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
            <section className="content-stack">
              <h2>{detail.data.title}</h2>
              <p>
                History through {new Date(detail.data.cutoff).toLocaleString()}.
                Later edits are excluded.
              </p>
              <FoundryTranscript
                messages={detail.data.items}
                participant="Collaboration participant"
              />
              {detail.data.next && (
                <button onClick={() => setBefore(detail.data.next)}>
                  Earlier records
                </button>
              )}
              {before && (
                <button onClick={() => setBefore(undefined)}>
                  Latest records
                </button>
              )}
              <h3>Previous contribution versions</h3>
              {detail.data.versions.map((row: any) => (
                <details className="conversation-version" key={row.id}>
                  <summary>
                    Version {row.number || row.version || row.id}
                  </summary>
                  <p>{row.notes}</p>
                  {row.mediaId && (
                    <MediaLink
                      mediaId={row.mediaId}
                      label="Previous version file"
                    />
                  )}
                  {row.text && (
                    <pre style={{ whiteSpace: "pre-wrap" }}>{row.text}</pre>
                  )}
                </details>
              ))}
            </section>
          )}
        </DataState>
      )}
    </>
  );
}

export function SupportConversation({ caseId }: { caseId: string }) {
  const { resources } = useApp(),
    task = useTask(),
    [before, setBefore] = useState<string>(),
    [body, setBody] = useState(""),
    client = useRef(crypto.randomUUID()),
    reply = useRef<HTMLTextAreaElement>(null);
  const state = useExpansion(
    `foundry-support-chat:${caseId}:${before || ""}`,
    () =>
      request<any>(
        `/marketplace/support/${encodeURIComponent(caseId)}/messages${before ? `?before=${encodeURIComponent(before)}` : ""}`,
      ),
  );
  return (
    <section className="content-stack">
      <h3>Case conversation</h3>
      <p>Buyer and seller support communication is included on Free.</p>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data && (
          <FoundryTranscript
            messages={state.data.messages}
            participant="Case participant"
          />
        )}
        {state.data?.nextBefore && (
          <button
            className="button subtle small"
            onClick={() => setBefore(state.data.nextBefore)}
          >
            Earlier messages
          </button>
        )}
        {before && (
          <button
            className="button subtle small"
            onClick={() => setBefore(undefined)}
          >
            Latest messages
          </button>
        )}
      </DataState>
      {state.data && (
        <form
          className="foundry-composer form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void task.run(async () => {
              await request(
                `/marketplace/support/${encodeURIComponent(caseId)}/messages`,
                "POST",
                { clientId: client.current, body },
              );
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
              onChange={(e) => setBody(e.target.value)}
            />
          </Field>
          <ErrorBox error={task.error} />
          <button className="button small" disabled={task.pending}>
            {task.pending ? <Pending label="Sending…" /> : "Send Reply"}
          </button>
        </form>
      )}
    </section>
  );
}
