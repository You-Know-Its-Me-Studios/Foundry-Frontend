import { useRef, useState } from "react";
import { Link } from "../components/ApplicationNavigation";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { useApp, usePerson, useTask } from "../app/state";
import { DataState } from "../components/ExpansionUI";
import { Confirm, Empty, ErrorBox, Field, Modal } from "../components/ui";
import { PageNavigation } from "../components/PageNavigation";
import "./member-tools.css";
type Folder = { id: string; name: string };
type Opportunity = {
  id: string;
  projectId: string;
  roleId?: string;
  folderId: string | null;
  note: string;
  followUp: string | null;
  title: string;
  available: boolean;
  member: boolean;
  application?: { id: string; status: string };
  invitation?: { id: string; status: string };
  offer?: { id: string; status: string };
};
type Page = { items: Opportunity[]; total: number; page: number; pageSize: number };
const base = "/member-tools";
function useFolders() {
  const person = usePerson();
  return useExpansion(`opportunity-folders:${person?.id}`, async () => {
    const first = await request<{ items: Folder[]; total: number }>(`${base}/folders`);
    const items = [...first.items];
    for (let page = 2; page <= Math.ceil(first.total / 30); page++)
      items.push(...(await request<{ items: Folder[] }>(`${base}/folders?page=${page}`)).items);
    return items;
  });
}
export function OpportunityForm({
  value,
  onSaved,
  onClose
}: {
  value: Pick<Opportunity, "projectId" | "roleId" | "folderId" | "note" | "followUp">;
  onSaved?: () => void | Promise<void>;
  onClose: () => void;
}) {
  const folders = useFolders(),
    task = useTask();
  const [note, setNote] = useState(value.note),
    [folderId, setFolder] = useState(value.folderId || ""),
    [followUp, setFollowUp] = useState(value.followUp || "");
  return (
    <Modal title="Organize Opportunity" onClose={onClose}>
      <form
        className="form-stack"
        onSubmit={event => {
          event.preventDefault();
          void task.run(async () => {
            await request(`${base}/opportunities`, "PUT", {
              projectId: value.projectId,
              ...(value.roleId ? { roleId: value.roleId } : {}),
              folderId: folderId || null,
              note,
              followUp: followUp || null
            });
            await onSaved?.();
            onClose();
          }, "Personal opportunity saved.");
        }}
      >
        <p>
          Private notes and dates for your own search. These never change application, invitation or offer
          status.
        </p>
        <Field label="Folder">
          <select
            value={folderId}
            disabled={folders.loading}
            onChange={event => setFolder(event.target.value)}
          >
            <option value="">Unfiled</option>
            {folders.data?.map(folder => (
              <option key={folder.id} value={folder.id}>
                {folder.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Private Note" hint="Up to 3,000 characters.">
          <textarea
            rows={5}
            maxLength={3000}
            value={note}
            onChange={event => setNote(event.target.value)}
          />
        </Field>
        <Field
          label="Follow-up Date"
          hint="Dates use UTC. Clear the date when no follow-up is needed."
        >
          <input type="date" value={followUp} onChange={event => setFollowUp(event.target.value)} />
        </Field>
        <ErrorBox
          error={task.error || folders.error}
          retry={folders.error ? () => void folders.refresh() : undefined}
        />
        <button className="button" disabled={task.pending || !!folders.error}>
          {"Save Opportunity"}
        </button>
      </form>
    </Modal>
  );
}
export function SaveOpportunity({ projectId, roleId }: { projectId: string; roleId?: string }) {
  const person = usePerson(),
    { resources } = useApp(),
    task = useTask();
  const [value, setValue] = useState<Opportunity>();
  const [savedRecord, setSavedRecord] = useState<Opportunity | null>(null);
  const destination = roleId ? `/projects/${projectId}/roles/${roleId}` : `/projects/${projectId}`;
  const queryUrl = `${base}/opportunities?project=${encodeURIComponent(projectId)}${roleId ? `&role=${encodeURIComponent(roleId)}` : "&projectOnly=true"}`;
  const existing = useExpansion(
    `saved-opportunity:${person?.id || ""}:${projectId}:${roleId || ""}`,
    () => request<Page>(queryUrl),
    { enabled: !!person }
  );
  const current =
    savedRecord !== null
      ? savedRecord.id
        ? savedRecord
        : undefined
      : existing.data?.items.find(row => row.roleId === roleId);
  if (!person)
    return (
      <Link className="button subtle" to={`/sign-in?next=${encodeURIComponent(destination)}`}>
        {roleId ? "Save role" : "Save project"}
      </Link>
    );
  const toggleSave = () =>
    void task.run(async () => {
      if (current) {
        await request(`${base}/opportunities`, "DELETE", {
          projectId,
          ...(roleId ? { roleId } : {})
        });
        setSavedRecord({
          id: "",
          projectId,
          roleId,
          folderId: null,
          note: "",
          followUp: null,
          title: "",
          available: true,
          member: false
        });
      } else {
        const res = await request<{ saved: true; id: string }>(`${base}/opportunities`, "PUT", {
          projectId,
          ...(roleId ? { roleId } : {}),
          folderId: null,
          note: "",
          followUp: null
        });
        setSavedRecord({
          id: res.id,
          projectId,
          roleId,
          folderId: null,
          note: "",
          followUp: null,
          title: "",
          available: true,
          member: false
        });
      }
      resources.invalidate(key => key.includes("opportunities"));
    });
  return (
    <>
      <div className="actions">
        <button
          className="button subtle"
          type="button"
          aria-pressed={!!current}
          disabled={task.pending}
          onClick={toggleSave}
        >
          {current ? "Saved" : roleId ? "Save role" : "Save project"}
        </button>
        {current && (
          <button
            className="text-link small"
            type="button"
            disabled={task.pending}
            onClick={() => setValue(current)}
          >
            Folder &amp; notes
          </button>
        )}
      </div>
      <ErrorBox error={task.error} />
      {value && (
        <OpportunityForm
          value={value}
          onClose={() => {
            setValue(undefined);
            void existing.refresh();
          }}
        />
      )}
    </>
  );
}
export function OpportunityOrganizer() {
  const folders = useFolders(),
    task = useTask(),
    folderTask = useTask(),
    person = usePerson();
  const { resources } = useApp();
  const folderSelect = useRef<HTMLSelectElement>(null);
  const [folderId, setFolder] = useState(""),
    [page, setPage] = useState(1),
    [name, setName] = useState(""),
    [folderAction, setFolderAction] = useState<"create-folder" | "rename-folder" | "remove-folder">(),
    [due, setDue] = useState(false),
    [edit, setEdit] = useState<Opportunity>();
  const state = useExpansion(`opportunities:${person?.id}:${folderId}:${page}:${due}`, () =>
    request<Page>(
      `${base}/opportunities?page=${page}${folderId ? `&folder=${encodeURIComponent(folderId)}` : ""}${due ? "&due=true" : ""}`
    )
  );
  const selectedFolder = folders.data?.find(folder => folder.id === folderId);
  const closeFolderEditor = () => {
    setFolderAction(undefined);
    folderTask.clearError();
    folderSelect.current?.focus();
  };
  const selectFolder = (id: string) => {
    setFolder(id);
    setPage(1);
  };
  return (
    <section className="member-tools">
      <h2>Personal Opportunity Organizer</h2>
      <p>
        Keep your own folders, notes and follow-up dates. Recruitment status comes from your actual
        applications, invitations, offers and membership.
      </p>
      <div className="member-tool-controls">
        <Field label="Folder">
          <select
            ref={folderSelect}
            name="folder"
            value={folderId}
            aria-disabled={folderTask.pending || undefined}
            onChange={event => {
              if (folderTask.pending) return;
              const next = event.target.value;
              folderTask.clearError();
              if (next === "create-folder" || next === "rename-folder" || next === "remove-folder") {
                setName(next === "rename-folder" ? selectedFolder?.name || "" : "");
                setFolderAction(next);
              } else {
                setFolderAction(undefined);
                selectFolder(next);
              }
            }}
          >
            <option value="">All Opportunities</option>
            <option value="unfiled">Unfiled</option>
            {folders.data?.map(folder => (
              <option value={folder.id} key={folder.id}>
                {folder.name}
              </option>
            ))}
            <optgroup label="Folder Actions">
              <option value="create-folder">Create New Folder…</option>
              {selectedFolder && (
                <>
                  <option value="rename-folder">Rename Selected Folder…</option>
                  <option value="remove-folder">Remove Selected Folder…</option>
                </>
              )}
            </optgroup>
          </select>
        </Field>
        <label className="check-row">
          <input
            name="due"
            type="checkbox"
            checked={due}
            onChange={event => {
              setDue(event.target.checked);
              setPage(1);
            }}
          />
          Due Follow-ups Only
        </label>
      </div>
      {(folderAction === "create-folder" || folderAction === "rename-folder") && (
        <form
          className="folder-editor"
          aria-label={folderAction === "rename-folder" ? "Rename Folder" : "Create Folder"}
          onSubmit={event => {
            event.preventDefault();
            const trimmedName = name.trim();
            void folderTask.run(async () => {
              if (folderAction === "create-folder") {
                const folder = await request<Folder>(`${base}/folders`, "POST", {
                  name: trimmedName
                });
                folders.update(previous => [...(previous || []), folder]);
                selectFolder(folder.id);
              } else if (selectedFolder) {
                await request(`${base}/folders/${encodeURIComponent(selectedFolder.id)}`, "PATCH", {
                  name: trimmedName
                });
              }
              await folders.refresh();
              closeFolderEditor();
            });
          }}
        >
          <div className="form-row">
            <Field label="Folder Name" required>
              <input
                key={folderAction}
                name="folder-name"
                value={name}
                required
                pattern={".*\\S.*"}
                maxLength={60}
                autoFocus
                onChange={event => setName(event.target.value)}
              />
            </Field>
            <div className="actions">
              <button
                type="button"
                className="button subtle"
                onClick={closeFolderEditor}
                disabled={folderTask.pending}
              >
                Cancel
              </button>
              <button type="submit" className="button" disabled={folderTask.pending}>
                {folderAction === "rename-folder" ? "Rename Folder" : "Create Folder"}
              </button>
            </div>
          </div>
          <ErrorBox error={folderTask.error} />
        </form>
      )}
      {folderAction === "remove-folder" && selectedFolder && (
        <Confirm
          title="Remove Folder"
          body={`Remove “${selectedFolder.name}”? Its opportunities will move to Unfiled.`}
          confirmLabel="Remove Folder"
          onClose={closeFolderEditor}
          onConfirm={async () => {
            await request(`${base}/folders/${encodeURIComponent(selectedFolder.id)}`, "DELETE");
            folders.update(previous => previous?.filter(folder => folder.id !== selectedFolder.id));
            selectFolder("");
            void resources.invalidate(key => key.startsWith(`opportunities:${person?.id}:`));
          }}
        />
      )}
      <ErrorBox
        error={task.error || folders.error}
        retry={folders.error ? () => void folders.refresh() : undefined}
      />
      <DataState
        loadingLabel="Loading Opportunities…"
        loading={state.loading}
        hasData={!!state.data}
        error={
          state.error &&
          "code" in state.error &&
          ["PERMISSION", "AUTH", "UNAUTHENTICATED", "NOT_FOUND"].includes(String(state.error.code))
            ? state.error
            : state.error
              ? new Error("Couldn’t load your opportunities")
              : undefined
        }
        retry={() => void state.refresh()}
      >
        {state.data?.items.length ? (
          <ul className="member-tool-list">
            {state.data.items.map(row => (
              <li key={row.id}>
                <h3>{row.title}</h3>
                <p>
                  {row.member
                    ? "Project Member"
                    : !row.available
                      ? "Filled since you saved it."
                      : row.application
                        ? `Application: ${row.application.status}`
                        : "No application submitted"}
                  {row.invitation ? ` · Invitation: ${row.invitation.status}` : ""}
                  {row.offer ? ` · Offer: ${row.offer.status}` : ""}
                </p>
                {row.followUp && (
                  <p>
                    Follow-up: <time dateTime={row.followUp}>{row.followUp} UTC</time>
                  </p>
                )}
                {row.note && <p className="preserve-lines">{row.note}</p>}
                <div className="actions">
                  {row.application && (
                    <Link
                      className="button subtle"
                      to={`/workspace/applications/${row.application.id}`}
                    >
                      View Your Application
                    </Link>
                  )}
                  {row.available && (
                    <Link
                      className="text-link"
                      to={
                        row.roleId
                          ? `/projects/${row.projectId}/roles/${row.roleId}#application`
                          : `/projects/${row.projectId}?tab=roles`
                      }
                    >
                      View Recruitment
                    </Link>
                  )}
                  <button type="button" className="button subtle" onClick={() => setEdit(row)}>
                    Edit Personal Notes
                  </button>
                  <button
                    type="button"
                    className="text-link"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await request(`${base}/opportunities`, "DELETE", {
                          projectId: row.projectId,
                          ...(row.roleId ? { roleId: row.roleId } : {})
                        });
                        await state.refresh();
                      })
                    }
                  >
                    Remove Saved Opportunity
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <Empty
            title={due ? "No Follow-ups Due" : "No Saved Opportunities Here"}
            body="Save a project or organize a role from its recruitment page. Existing project bookmarks are also available here."
            action={
              <Link to="/projects" className="button subtle">
                Find Projects
              </Link>
            }
          />
        )}
        {state.data && <PageNavigation {...state.data} pending={state.loading} onPage={setPage} />}
      </DataState>
      {edit && (
        <OpportunityForm
          value={edit}
          onSaved={() => state.refresh()}
          onClose={() => setEdit(undefined)}
        />
      )}
    </section>
  );
}
export function DueFollowups() {
  const person = usePerson();
  const state = useExpansion(`opportunities:due:${person?.id}`, () =>
    request<Page>(`${base}/opportunities?due=true`)
  );
  return (
    <section className="member-tools">
      <h2>Opportunity Follow-ups</h2>
      <DataState
        loadingLabel="Loading Opportunities…"
        loading={state.loading}
        hasData={!!state.data}
        error={
          state.error &&
          "code" in state.error &&
          ["PERMISSION", "AUTH", "UNAUTHENTICATED", "NOT_FOUND"].includes(String(state.error.code))
            ? state.error
            : state.error
              ? new Error("Couldn’t load your opportunities")
              : undefined
        }
        retry={() => void state.refresh()}
      >
        {state.data?.items.length ? (
          <>
            <ul>
              {state.data.items.slice(0, 5).map(row => (
                <li key={row.id}>
                  <Link to="/workspace/saved?tab=organizer">{row.title}</Link> · {row.followUp} UTC
                </li>
              ))}
            </ul>
            <Link to="/workspace/saved?tab=organizer">
              Review {state.data.total} Due Follow-ups
            </Link>
          </>
        ) : (
          <p>
            No personal follow-ups are due.{" "}
            <Link to="/workspace/saved?tab=organizer">Organize Opportunities</Link>
          </p>
        )}
      </DataState>
    </section>
  );
}
