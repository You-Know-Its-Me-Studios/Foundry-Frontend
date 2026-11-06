import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorBox, Field } from "../components/ui";
import { alloyApi } from "../alloy/api";
import { fluxApi, fluxCredits, type FluxQuote } from "../alloy/fluxApi";
import type { WorkDetail, WorkVersion } from "./models";

const actions = [
  ["Suggest checks", "Suggest a small set of concrete checks for this version. State what each check could establish and what it would not. Do not claim to have run any check."],
  ["Clarify a question", "Help me turn my question into one bounded feedback request for this exact version. Identify the task, expected observation, and what a five-minute reviewer could inspect."],
  ["Explain a concept", "Explain the concept I name using this version as context. Distinguish what the supplied text demonstrates from what you are inferring."],
  ["Prepare a revision note", "Help me write a concise revision note using this version's supplied change notes. Ask for missing facts; do not invent changes or claim a reviewer rechecked anything."],
  ["Prepare an external-tool prompt", "Prepare a focused prompt I can review and take to a coding or creative tool. Include the objective, constraints, checks to perform, and uncertainties. Do not invent repository files or permissions."],
] as const;

export default function WorkAssistance({ data, version }: { data: WorkDetail; version: WorkVersion }) {
  const [action, setAction] = useState(0), [detail, setDetail] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState<Error>();
  const [approved, setApproved] = useState<{ quote: FluxQuote; conversationId: string; body: string; clientId: string }>();
  const lock = useRef(false), navigate = useNavigate();
  const workContext = { workId: data.work.id, versionId: version.id };
  function edit(change: () => void) { setApproved(undefined); setError(undefined); change(); }
  async function estimate() {
    if (lock.current) return; lock.current = true; setBusy(true); setError(undefined);
    try {
      const conversation = await alloyApi.fluxConversation();
      const body = `${actions[action][1]}${detail.trim() ? `\n\nMy focus: ${detail.trim()}` : ""}`;
      const quote = await fluxApi.quote(conversation.id, body, new AbortController().signal, workContext);
      if (!quote.enabled) throw new Error(quote.reason || "AI assistance is unavailable. You can keep working and request human feedback.");
      setApproved({ quote, conversationId: conversation.id, body, clientId: crypto.randomUUID() });
    } catch (error) { setError(error as Error); } finally { lock.current = false; setBusy(false); }
  }
  async function run() {
    if (lock.current || !approved) return; lock.current = true; setBusy(true); setError(undefined);
    try {
      await fluxApi.submit({ conversationId: approved.conversationId, body: approved.body, clientId: approved.clientId, maxChargeUnits: approved.quote.maximumUnits, workContext });
      navigate(`/alloy/messages/${approved.conversationId}?${new URLSearchParams({ workId: data.work.id, workVersion: version.id })}`);
    } catch (error) { setError(error as Error); } finally { lock.current = false; setBusy(false); }
  }
  return <section className="work-assistance" aria-label="AI assistance for this version">
    <h2>A focused second look</h2>
    <p>Optional AI assistance · {data.work.name} · Version {version.number}: {version.title}</p>
    <p>This sends the work overview and this version’s text, link, process notes, checks, limitations and credits to the configured AI provider. The reply stays in your private AI conversation. Other versions, feedback, workspace files and conversation history are excluded. Links are not opened.</p>
    <p>AI suggestions are not human reviews or executed tests. Inspect them before using them.</p>
    <fieldset disabled={busy} className="work-form">
      <Field label="What would help?"><select value={action} onChange={event => edit(() => setAction(Number(event.target.value)))}>{actions.map(([label], index) => <option key={label} value={index}>{label}</option>)}</select></Field>
      <Field label="Your focus" hint="Optional: name the behavior, concept or question you want help with."><textarea maxLength={4000} value={detail} onChange={event => edit(() => setDetail(event.target.value))} /></Field>
      <ErrorBox error={error} />
      {!approved ? <button className="button" onClick={() => void estimate()}>Review scope and cost</button> : <div role="region" aria-label="Selected work AI scope and cost">
        <p>Scope: this selected version only. {approved.quote.chargingMode === "complimentary" ? "No charge for this request." : `Estimated ${fluxCredits(approved.quote.estimateUnits)} credits; maximum ${fluxCredits(approved.quote.maximumUnits)} credits. Balance: ${fluxCredits(approved.quote.balanceUnits)} credits.`}</p>
        <p>Unused reservations are released. Cancellation is available in the AI conversation; processing already performed may be charged. A retry of this unchanged request keeps the same request identifier.</p>
        <div className="work-actions"><button className="button primary" disabled={approved.quote.chargingMode === "paid" && approved.quote.maximumUnits > approved.quote.balanceUnits} onClick={() => void run()}>Run selected-version assistance</button><button onClick={() => setApproved(undefined)}>Keep editing</button></div>
      </div>}
    </fieldset>
  </section>;
}
