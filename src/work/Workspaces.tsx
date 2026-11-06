import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePageResource } from "../app/usePageResource";
import { ErrorBox, Field } from "../components/ui";
import { workApi } from "./api";
import type { WorkDetail } from "./models";

export function WorkWorkspaceTools({ work }: { work: WorkDetail }) {
  const state = usePageResource(`work:workspaces:${work.work.id}`, signal => workApi.workspaces(work.work.id, signal));
  const [clientId] = useState(() => crypto.randomUUID()), [error, setError] = useState<Error>(), [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  async function create() {
    if (busy) return; setBusy(true); setError(undefined);
    try { const workspace = await workApi.createWorkspace(work.work.id, clientId); await state.refresh(); navigate(`/alloy/communities/${workspace.id}?view=work`); }
    catch (error) { setError(error as Error); } finally { setBusy(false); }
  }
  return <section><h2>Keep developing this work</h2><p>This is the same work and version history you use on Foundry. Your workspace discussions, tasks and files have their own access permissions.</p><ErrorBox error={error || state.error} />{state.loading && <p role="status">Loading your linked workspaces…</p>}<div className="work-actions">{state.data?.items.map(item => <Link key={item.id} to={`/alloy/communities/${item.id}`}>Open {item.name} workspace</Link>)}</div>{!state.loading && !state.data?.items.length && work.canEdit && <><p>A personal workspace starts with one private discussion, a workbench and tasks. No invitation is required.</p><button className="button" disabled={busy} onClick={() => void create()}>Create personal workspace</button></>}<Link to={`/work/${work.work.id}`}>Open the Foundry work page</Link></section>;
}

export function FeedbackTask({ workId, feedbackId }: { workId: string; feedbackId: string }) {
  const [open, setOpen] = useState(false), [clientId] = useState(() => crypto.randomUUID()), [error, setError] = useState<Error>(), [busy, setBusy] = useState(false), [result, setResult] = useState<{ id: string; communityId: string }>();
  const tasks = usePageResource(`work:tasks:${workId}:${feedbackId}`, signal => workApi.tasks(workId, feedbackId, signal), { enabled: open });
  const state = usePageResource(`work:workspaces:${workId}`, signal => workApi.workspaces(workId, signal), { enabled: open });
  if (tasks.data?.items.length) return <div className="work-actions">{tasks.data.items.map(task => <Link key={task.id} to={`/alloy/communities/${task.communityId}?view=board&task=${task.id}`}>{task.title} · {task.column.replaceAll("-", " ")}</Link>)}</div>;
  if (result) return <Link to={`/alloy/communities/${result.communityId}?view=board&task=${result.id}`}>Open linked task</Link>;
  return <div>{!open ? <button onClick={() => setOpen(true)}>Make a linked task</button> : <form className="work-form" onSubmit={event => { event.preventDefault(); if (busy) return; const workspaceId = String(new FormData(event.currentTarget).get("workspace")); setBusy(true); setError(undefined); void workApi.task(workId, feedbackId, { clientId, workspaceId }).then(setResult).catch(error => setError(error as Error)).finally(() => setBusy(false)); }}><p>The task keeps a link to this feedback and version. Private reviewer text is not copied, and task completion does not mean the reviewer rechecked the work.</p><ErrorBox error={error || state.error || tasks.error} />{tasks.error && <button type="button" onClick={() => void tasks.refresh()}>Retry linked tasks</button>}{state.loading ? <p role="status">Loading workspaces…</p> : state.data?.items.some(item => item.canWrite) ? <><Field label="Workspace"><select name="workspace" required>{state.data.items.filter(item => item.canWrite).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><button disabled={busy}>Create linked task</button></> : <p>No writable workspace is linked yet. The creator can start one from this work page.</p>}<button type="button" onClick={() => setOpen(false)}>Cancel</button></form>}</div>;
}
