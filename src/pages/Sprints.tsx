import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { DIRECTORY_PAGE_SIZE } from "../app/pageResources";
import { usePerson, useTask } from "../app/state";
import { Link } from "../components/ApplicationNavigation";
import { BrowseHeader, BrowseLayout } from "../components/browse/BrowseLayout";
import { DataState } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { PageNavigation } from "../components/PageNavigation";
import { ShareButton } from "../components/ShareButton";
import { DateLabel, Empty, ErrorBox, Field, PageHead } from "../components/ui";
import { authenticationPath } from "../domain/application";
import { SPRINTS_INTRO, SPRINTS_TITLE } from "../content/sprints-copy";
import { LearningNavigation } from "../courses/LearningNavigation";
import { alloyPath } from "../domain/origins";
import { profilePath } from "../domain/profile-path";
import {
  sprintPath,
  sprintsApi,
  type Sprint,
  type SprintDetail,
  type SprintInput
} from "../services/sprints";
import "../courses/foundry-learning.css";
import styles from "./Sprints.module.css";

const phaseLabel = { upcoming: "Upcoming", running: "Running Now", ended: "Ended" } as const;
const local = (iso: string) => {
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

/** Days, hours and minutes until a moment, refreshed every 30 seconds. */
function Countdown({ to, label }: { to: string; label: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);
  const left = Math.max(0, Date.parse(to) - now);
  const days = Math.floor(left / 86400000),
    hours = Math.floor((left % 86400000) / 3600000),
    minutes = Math.floor((left % 3600000) / 60000);
  return (
    <p className={styles.countdown} role="timer" aria-live="off">
      <span className="small muted">{label}</span>
      <strong>
        {days > 0 && `${days}d `}
        {hours}h {minutes}m
      </strong>
    </p>
  );
}

/** The phase as a pill: running in the success colour, upcoming in the info colour, a draft in
 * the warning colour. */
function SprintPhase({ sprint }: { sprint: Sprint }) {
  return (
    <ul className="learning-pills" aria-label="Sprint status">
      <li
        data-tone={
          sprint.state === "draft"
            ? "warning"
            : sprint.phase === "running"
              ? "success"
              : sprint.phase === "upcoming"
                ? "info"
                : undefined
        }
      >
        {sprint.state === "draft" ? "Draft Sprint" : phaseLabel[sprint.phase]}
      </li>
    </ul>
  );
}

function SprintCard({ sprint }: { sprint: Sprint }) {
  return (
    <article className={`${styles.card} card-clickable`}>
      <div className={styles.cardTop}>
        <SprintPhase sprint={sprint} />
        <span className={styles.meta}>
          <DateLabel value={sprint.startsAt} /> to <DateLabel value={sprint.endsAt} />
        </span>
      </div>
      <h2>
        <Link to={sprintPath(sprint.slug)} className="card-link">
          {sprint.title}
        </Link>
      </h2>
      <p className={styles.summary}>{sprint.summary}</p>
      {sprint.theme && <p className={styles.meta}>Theme: {sprint.theme}</p>}
      {sprint.roles.length > 0 && <p className={styles.meta}>Roles: {sprint.roles.join(", ")}</p>}
      <div className={styles.cardTop}>
        <span className={styles.meta}>Teams of up to {sprint.teamSize}</span>
        <span className={styles.view} aria-hidden="true">
          View Sprint
          <ArrowRight size={16} />
        </span>
      </div>
    </article>
  );
}

export function SprintsPage() {
  const person = usePerson();
  const [params, setParams] = useSearchParams();
  const list = useExpansion("sprints", () => sprintsApi.list());
  const hosting = useExpansion("sprints-hosting", () => sprintsApi.hosting(), {
    enabled: !!person
  });
  const drafts = (hosting.data?.items || []).filter(item => item.state === "draft");
  const allSprints = list.data?.items || [];
  const totalPages = Math.max(1, Math.ceil(allSprints.length / DIRECTORY_PAGE_SIZE));
  const currentPage = Math.min(totalPages, Math.max(1, Number(params.get("page")) || 1));
  const pagedSprints = allSprints.slice(
    (currentPage - 1) * DIRECTORY_PAGE_SIZE,
    currentPage * DIRECTORY_PAGE_SIZE
  );
  return (
    <PageFrame className={`browse-page browse-learning-page ${styles.listPage}`}>
      <LearningNavigation active="sprints" />
      <BrowseHeader
        title={SPRINTS_TITLE}
        body={SPRINTS_INTRO}
        actions={
          person ? (
            <Link className="button subtle browse-mobile-hide-create" to="/learning/sprints/new">
              + Host a Sprint
            </Link>
          ) : undefined
        }
      />
      <BrowseLayout>
        <DataState
          loading={list.loading}
          hasData={!!list.data}
          error={list.error}
          retry={() => void list.refresh()}
        >
          {list.data &&
            (allSprints.length ? (
              <>
                {(["running", "upcoming", "ended"] as const).map(phase => {
                  const items = pagedSprints.filter(item => item.phase === phase);
                  return items.length ? (
                    <section
                      className={styles.section}
                      key={phase}
                      aria-labelledby={`sprints-${phase}`}
                    >
                      <h2 id={`sprints-${phase}`}>{phaseLabel[phase]}</h2>
                      <div className={styles.grid}>
                        {items.map(item => (
                          <SprintCard key={item.id} sprint={item} />
                        ))}
                      </div>
                    </section>
                  ) : null;
                })}
                <PageNavigation
                  page={currentPage}
                  pageSize={DIRECTORY_PAGE_SIZE}
                  total={allSprints.length}
                  pending={list.loading}
                  label="Sprint Pages"
                  onPage={value => {
                    const next = new URLSearchParams(params);
                    if (value > 1) next.set("page", String(value));
                    else next.delete("page");
                    setParams(next);
                  }}
                />
              </>
            ) : (
              <div className="learning-empty">
                <Empty
                  icon="learning"
                  title="No Sprints are scheduled yet."
                  body="Sprints are time-boxed jams and weekend build events where small teams form, share an Alloy Hub, and ship a playable build together."
                  action={
                    person ? (
                      <Link className="button subtle" to="/learning/sprints/new">
                        + Host a Sprint
                      </Link>
                    ) : (
                      <Link className="button" to={authenticationPath("/register", "foundry")}>
                        Create Free Account
                      </Link>
                    )
                  }
                />
              </div>
            ))}
        </DataState>
        {drafts.length > 0 && (
          <section className={styles.section} aria-labelledby="your-drafts">
            <h2 id="your-drafts">Your Drafts</h2>
            <div className={styles.grid}>
              {drafts.map(item => (
                <SprintCard key={item.id} sprint={item} />
              ))}
            </div>
          </section>
        )}
      </BrowseLayout>
    </PageFrame>
  );
}

const blank = (): SprintInput => {
  const start = new Date(Date.now() + 7 * 86400000);
  start.setMinutes(0, 0, 0);
  return {
    title: "",
    theme: "",
    summary: "",
    rules: "",
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + 48 * 3600000).toISOString(),
    teamSize: 4,
    roles: []
  };
};

export function SprintEditorPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const task = useTask();
  const existing = useExpansion(`sprint-edit:${slug}`, () => sprintsApi.detail(slug!), {
    enabled: !!slug
  });
  const [form, setForm] = useState<SprintInput>(blank);
  const [roles, setRoles] = useState("");
  useEffect(() => {
    const sprint = existing.data?.sprint;
    if (!sprint) return;
    setForm({
      title: sprint.title,
      theme: sprint.theme || "",
      summary: sprint.summary,
      rules: sprint.rules,
      startsAt: sprint.startsAt,
      endsAt: sprint.endsAt,
      teamSize: sprint.teamSize,
      roles: sprint.roles
    });
    setRoles(sprint.roles.join(", "));
  }, [existing.data]);
  const set = (patch: Partial<SprintInput>) => setForm(current => ({ ...current, ...patch }));
  const sprint = existing.data?.sprint;
  const save = (publish: boolean) => (event?: FormEvent) => {
    event?.preventDefault();
    void task.run(
      async () => {
        const input = {
          ...form,
          roles: roles
            .split(",")
            .map(role => role.trim())
            .filter(Boolean)
            .slice(0, 8)
        };
        const saved = sprint
          ? await sprintsApi.update(sprint.id, input)
          : await sprintsApi.create(input);
        if (publish) await sprintsApi.publish(saved.id);
        navigate(sprintPath(saved.slug));
      },
      publish ? "Sprint published." : "Draft saved."
    );
  };
  return (
    <PageFrame className={`expansion-page learning-page ${styles.page}`}>
      <Link className="back-link" to={sprint ? sprintPath(sprint.slug) : "/learning/sprints"}>
        <ArrowLeft size={16} aria-hidden="true" />
        {sprint ? sprint.title : "Sprints"}
      </Link>
      <PageHead eyebrow="Sprints and Jams" title={sprint ? "Edit Sprint" : "Host a Sprint"} />
      <form className={`form-stack ${styles.editor}`} onSubmit={save(false)}>
        <Field label="Title" required>
          <input
            value={form.title}
            maxLength={100}
            required
            onChange={event => set({ title: event.target.value })}
          />
        </Field>
        <Field label="Theme" required hint="Only you see it until the Sprint starts.">
          <input
            value={form.theme}
            maxLength={140}
            required
            onChange={event => set({ theme: event.target.value })}
          />
        </Field>
        <Field
          label="Summary"
          required
          hint="What people will build and who it is for. At least 20 characters."
        >
          <textarea
            rows={4}
            value={form.summary}
            maxLength={2000}
            required
            onChange={event => set({ summary: event.target.value })}
          />
        </Field>
        <Field label="Rules (Optional)">
          <textarea
            rows={4}
            value={form.rules}
            maxLength={5000}
            onChange={event => set({ rules: event.target.value })}
          />
        </Field>
        <div className="form-grid">
          <Field label="Starts" required>
            <input
              type="datetime-local"
              value={local(form.startsAt)}
              required
              onChange={event => set({ startsAt: new Date(event.target.value).toISOString() })}
            />
          </Field>
          <Field label="Ends" required hint="1 hour to 31 days after the start.">
            <input
              type="datetime-local"
              value={local(form.endsAt)}
              required
              onChange={event => set({ endsAt: new Date(event.target.value).toISOString() })}
            />
          </Field>
          <Field label="Team Size" required>
            <input
              type="number"
              min={1}
              max={8}
              value={form.teamSize}
              onChange={event => set({ teamSize: Number(event.target.value) })}
            />
          </Field>
        </div>
        <Field
          label="Suggested Roles (Optional)"
          hint="Separated by commas, up to eight, such as Programmer, Artist, Audio."
        >
          <input value={roles} onChange={event => setRoles(event.target.value)} />
        </Field>
        <ErrorBox error={task.error} />
        <div className="actions">
          <button className="button subtle" disabled={task.pending}>
            Save Draft
          </button>
          {sprint?.state !== "published" && (
            <button
              type="button"
              className="button"
              disabled={task.pending}
              onClick={() => save(true)()}
            >
              Save and Publish
            </button>
          )}
        </div>
      </form>
    </PageFrame>
  );
}

function EntryPanel({
  detail,
  refresh
}: {
  detail: SprintDetail;
  refresh: () => Promise<unknown>;
}) {
  const task = useTask();
  const { sprint, entry } = detail;
  const [roles, setRoles] = useState<string[]>(entry?.roles || []);
  const [hours, setHours] = useState(entry?.weekendHours ?? 8);
  const [note, setNote] = useState(entry?.note || "");
  const [looking, setLooking] = useState(entry?.lookingForTeam ?? true);
  const [editing, setEditing] = useState(!entry);
  if (sprint.phase === "ended" && !entry) return null;
  if (entry && !editing)
    return (
      <section className="panel">
        <h2>You&apos;re In</h2>
        <p className="small muted">
          {entry.roles.join(", ") || "No role chosen"} · {entry.weekendHours} weekend hours
          {entry.lookingForTeam && !entry.teamId ? " · Looking for a team" : ""}
        </p>
        <div className="actions wrap">
          {sprint.phase !== "ended" && (
            <button type="button" className="button subtle" onClick={() => setEditing(true)}>
              Edit Your Entry
            </button>
          )}
          {!entry.teamId && (
            <button
              type="button"
              className="text-link"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await sprintsApi.leave(sprint.slug);
                  await refresh();
                }, "You left the Sprint.")
              }
            >
              Leave Sprint
            </button>
          )}
        </div>
        <ErrorBox error={task.error} />
      </section>
    );
  return (
    <form
      className="panel form-stack"
      onSubmit={event => {
        event.preventDefault();
        void task.run(async () => {
          await sprintsApi.join(sprint.slug, {
            roles,
            weekendHours: hours,
            note,
            lookingForTeam: looking
          });
          setEditing(false);
          await refresh();
        }, "Entry saved.");
      }}
    >
      <h2>{entry ? "Edit Your Entry" : "Join This Sprint"}</h2>
      {sprint.roles.length > 0 && (
        <fieldset className={styles.roles}>
          <legend className="field-label">Roles You Can Take</legend>
          {sprint.roles.map(role => (
            <label className="check-label" key={role}>
              <input
                type="checkbox"
                checked={roles.includes(role)}
                onChange={event =>
                  setRoles(current =>
                    event.target.checked
                      ? [...current, role].slice(0, 4)
                      : current.filter(item => item !== role)
                  )
                }
              />
              {role}
            </label>
          ))}
        </fieldset>
      )}
      <Field label="Hours You Can Give Over the Sprint">
        <input
          type="number"
          min={0}
          max={72}
          value={hours}
          onChange={event => setHours(Number(event.target.value))}
        />
      </Field>
      <Field label="Note for Teams (Optional)">
        <textarea
          rows={2}
          maxLength={500}
          value={note}
          onChange={event => setNote(event.target.value)}
        />
      </Field>
      <label className="check-label">
        <input
          type="checkbox"
          checked={looking}
          onChange={event => setLooking(event.target.checked)}
        />
        List me in the Team Finder
      </label>
      <ErrorBox error={task.error} />
      <button className="button" disabled={task.pending}>
        {entry ? "Save Entry" : "Join Sprint"}
      </button>
    </form>
  );
}

function TeamPanel({ detail, refresh }: { detail: SprintDetail; refresh: () => Promise<unknown> }) {
  const task = useTask();
  const { sprint, entry, myTeam } = detail;
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [minHours, setMinHours] = useState(0);
  const finder = useExpansion(
    `sprint-finder:${sprint.slug}:${role}:${minHours}`,
    () =>
      sprintsApi.finder(sprint.slug, { role: role || undefined, minHours: minHours || undefined }),
    { enabled: !!myTeam?.captain && sprint.phase !== "ended" }
  );
  const builds = useExpansion(
    `sprint-builds:${sprint.slug}`,
    () => sprintsApi.builds(sprint.slug),
    {
      enabled: !!myTeam?.captain && sprint.phase === "running"
    }
  );
  const run = (action: () => Promise<unknown>, message: string) =>
    void task.run(async () => {
      await action();
      await refresh();
    }, message);
  if (!entry) return null;
  if (!myTeam)
    return (
      <section className="panel form-stack">
        <h2>Your Team</h2>
        {detail.invitations.map(invitation => (
          <div className={styles.invitation} key={invitation.teamId}>
            <span>{invitation.name} invited you to join.</span>
            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={task.pending}
                onClick={() =>
                  run(
                    () => sprintsApi.accept(sprint.slug, invitation.teamId),
                    "You joined the team."
                  )
                }
              >
                Join Team
              </button>
              <button
                type="button"
                className="button subtle"
                disabled={task.pending}
                onClick={() =>
                  run(
                    () => sprintsApi.decline(sprint.slug, invitation.teamId),
                    "Invitation declined."
                  )
                }
              >
                Decline
              </button>
            </div>
          </div>
        ))}
        {sprint.phase !== "ended" && (
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              run(
                () => sprintsApi.createTeam(sprint.slug, name),
                "Team created with its own Alloy Hub."
              );
            }}
          >
            <Field
              label="Start a Team"
              hint="Creates the team's own Alloy Hub. You become its captain."
            >
              <input
                value={name}
                maxLength={60}
                required
                placeholder="Team name"
                onChange={event => setName(event.target.value)}
              />
            </Field>
            <button className="button subtle" disabled={task.pending || name.trim().length < 2}>
              Create Team
            </button>
          </form>
        )}
        <ErrorBox error={task.error} />
      </section>
    );
  const team = detail.teams.find(item => item.id === myTeam.id);
  return (
    <section className="panel form-stack">
      <h2>{team?.name || "Your Team"}</h2>
      <p className="small muted">
        {team?.members.map(member => member.name).join(", ")} · Your team Hub stays open until{" "}
        <DateLabel value={myTeam.hubAccessUntil} />.
      </p>
      <Link className="button" to={alloyPath(`/alloy/communities/${myTeam.communityId}`)}>
        Open Team Hub
      </Link>
      {myTeam.captain && sprint.phase === "running" && (
        <div className="form-stack">
          <h3>Submission</h3>
          {team?.submission && (
            <p className="small muted">
              Submitted {team.submission.title} on <DateLabel value={team.submission.submittedAt} />
              .
            </p>
          )}
          {builds.data?.items.length ? (
            builds.data.items.map(build => (
              <div className={styles.invitation} key={build.versionId}>
                <span>
                  {build.title} · Iteration {build.version}
                </span>
                <button
                  type="button"
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    run(
                      () => sprintsApi.submit(sprint.slug, build.artifactId, build.versionId),
                      "Build submitted."
                    )
                  }
                >
                  Submit This Build
                </button>
              </div>
            ))
          ) : (
            <p className="small muted">
              Share a playable build on the Workbench in your team Hub to submit it here.
            </p>
          )}
        </div>
      )}
      {myTeam.captain &&
        sprint.phase !== "ended" &&
        (team?.members.length || 0) < sprint.teamSize && (
          <div className="form-stack">
            <h3>Team Finder</h3>
            <div className="form-grid">
              <Field label="Role">
                <select value={role} onChange={event => setRole(event.target.value)}>
                  <option value="">Any Role</option>
                  {sprint.roles.map(item => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </Field>
              <Field label="At Least This Many Hours">
                <input
                  type="number"
                  min={0}
                  max={72}
                  value={minHours}
                  onChange={event => setMinHours(Number(event.target.value))}
                />
              </Field>
            </div>
            {finder.data?.items.length ? (
              <ul className={styles.finder}>
                {finder.data.items.map(item => (
                  <li key={item.profile.id}>
                    <div>
                      <Link to={profilePath(item.profile)}>{item.profile.name}</Link>
                      <span className="small muted">
                        {item.roles.join(", ") || "Any role"} · {item.weekendHours} hours
                        {item.note ? ` · ${item.note}` : ""}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="button subtle"
                      disabled={task.pending || myTeam.invitedIds.includes(item.profile.id)}
                      onClick={() =>
                        run(
                          () => sprintsApi.invite(sprint.slug, item.profile.id),
                          "Invitation sent."
                        )
                      }
                    >
                      {myTeam.invitedIds.includes(item.profile.id) ? "Invited" : "Invite"}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small muted">No one matching is looking for a team right now.</p>
            )}
          </div>
        )}
      {(!myTeam.captain || (team?.members.length || 0) === 1) && (
        <button
          type="button"
          className="text-link"
          disabled={task.pending}
          onClick={() => run(() => sprintsApi.leaveTeam(sprint.slug), "You left the team.")}
        >
          {myTeam.captain ? "End This Team" : "Leave Team"}
        </button>
      )}
      <ErrorBox error={task.error} />
    </section>
  );
}

function TeamObservations({
  detail,
  teamId,
  own
}: {
  detail: SprintDetail;
  teamId: string;
  own: boolean;
}) {
  const task = useTask();
  const list = useExpansion(`sprint-observations:${teamId}`, () =>
    sprintsApi.observations(detail.sprint.slug, teamId)
  );
  const mine = list.data?.items.find(item => item.own);
  const [worked, setWorked] = useState(""),
    [improve, setImprove] = useState(""),
    [issue, setIssue] = useState("");
  useEffect(() => {
    if (!mine) return;
    setWorked(mine.worked);
    setImprove(mine.improve);
    setIssue(mine.issue);
  }, [mine]);
  return (
    <div className="form-stack">
      {list.data?.items.map(item => (
        <article className={styles.observation} key={item.id}>
          <strong>{item.own ? "Your Observation" : item.author}</strong>
          <p>
            <span className="small muted">What worked: </span>
            {item.worked}
          </p>
          <p>
            <span className="small muted">What to improve: </span>
            {item.improve}
          </p>
          {item.issue && (
            <p>
              <span className="small muted">Issue: </span>
              {item.issue}
            </p>
          )}
        </article>
      ))}
      {!own && detail.entry && (
        <form
          className="form-stack"
          onSubmit={event => {
            event.preventDefault();
            void task.run(async () => {
              await sprintsApi.observe(detail.sprint.slug, teamId, { worked, improve, issue });
              await list.refresh();
            }, "Observation saved.");
          }}
        >
          <Field label="What Worked" required>
            <textarea
              rows={2}
              minLength={10}
              maxLength={1500}
              required
              value={worked}
              onChange={event => setWorked(event.target.value)}
            />
          </Field>
          <Field label="What to Improve" required>
            <textarea
              rows={2}
              minLength={10}
              maxLength={1500}
              required
              value={improve}
              onChange={event => setImprove(event.target.value)}
            />
          </Field>
          <Field label="Issue You Ran Into (Optional)">
            <textarea
              rows={2}
              maxLength={1500}
              value={issue}
              onChange={event => setIssue(event.target.value)}
            />
          </Field>
          <button className="button subtle" disabled={task.pending}>
            {mine ? "Update Observation" : "Leave Observation"}
          </button>
        </form>
      )}
      <ErrorBox error={task.error || list.error} />
    </div>
  );
}

export function SprintPage() {
  const { slug = "" } = useParams();
  const person = usePerson();
  const task = useTask();
  const state = useExpansion(`sprint:${slug}`, () => sprintsApi.detail(slug));
  const [open, setOpen] = useState<string>();
  const [reporting, setReporting] = useState(false),
    [reason, setReason] = useState("");
  const detail = state.data;
  const sprint = detail?.sprint;
  return (
    <PageFrame className={`expansion-page learning-page ${styles.page}`}>
      <Link className="back-link" to="/learning/sprints">
        <ArrowLeft size={16} aria-hidden="true" />
        Sprints
      </Link>
      <DataState
        loading={state.loading}
        hasData={!!detail}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {detail && sprint && (
          <>
            <SprintPhase sprint={sprint} />
            <PageHead
              title={sprint.title}
              titleAccessory={
                sprint.state === "published" ? (
                  <ShareButton path={sprintPath(sprint.slug)} title={sprint.title} />
                ) : undefined
              }
              body={sprint.summary}
              actions={
                sprint.host && sprint.phase === "upcoming" ? (
                  <Link className="button subtle" to={`${sprintPath(sprint.slug)}/edit`}>
                    Edit Sprint
                  </Link>
                ) : undefined
              }
            />
            <LearningNavigation active="sprints" />
            <div className="recruitment-detail">
              <div className="form-stack">
                <section className="panel">
                  <h2>Theme</h2>
                  <div className={styles.themeBox}>
                    <p className={styles.theme}>
                      {sprint.theme || "Revealed when the Sprint starts."}
                    </p>
                    {sprint.phase === "upcoming" && (
                      <Countdown to={sprint.startsAt} label="Starts in" />
                    )}
                    {sprint.phase === "running" && (
                      <Countdown to={sprint.endsAt} label="Ends in" />
                    )}
                  </div>
                  <p className="small muted">
                    <DateLabel value={sprint.startsAt} /> to <DateLabel value={sprint.endsAt} /> ·
                    Teams of up to {sprint.teamSize} · {detail.entrants}{" "}
                    {detail.entrants === 1 ? "entrant" : "entrants"}
                  </p>
                  {sprint.rules && (
                    <>
                      <h3>Rules</h3>
                      <p className="preserve-lines">{sprint.rules}</p>
                    </>
                  )}
                </section>
                <section className="panel" aria-labelledby="sprint-teams">
                  <h2 id="sprint-teams">Teams and Submissions</h2>
                  {detail.teams.length ? (
                    <ul className={styles.teamList}>
                      {detail.teams.map(team => {
                        const own = detail.myTeam?.id === team.id;
                        return (
                          <li key={team.id}>
                            <div className={styles.teamHead}>
                              <strong>{team.name}</strong>
                              <span className="small muted">
                                {team.members.map(member => member.name).join(", ")}
                                {team.open && sprint.phase !== "ended" ? " · Has room" : ""}
                              </span>
                            </div>
                            {team.submission ? (
                              <div className="actions wrap">
                                <span className="small">{team.submission.title}</span>
                                <button
                                  type="button"
                                  className="button subtle"
                                  disabled={task.pending}
                                  onClick={() =>
                                    void task.run(async () => {
                                      const { url } = await sprintsApi.play(sprint.slug, team.id);
                                      window.open(url, "_blank", "noopener");
                                    })
                                  }
                                >
                                  Play Build
                                </button>
                                {person && (detail.entry || own) && (
                                  <button
                                    type="button"
                                    className="text-link"
                                    onClick={() => setOpen(open === team.id ? undefined : team.id)}
                                  >
                                    {own ? `Observations (${team.observations})` : "Observations"}
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="small muted">No submission yet.</span>
                            )}
                            {open === team.id && (
                              <TeamObservations detail={detail} teamId={team.id} own={own} />
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p>No teams yet.</p>
                  )}
                  <ErrorBox error={task.error} />
                </section>
              </div>
              <aside className="form-stack">
                {person ? (
                  <>
                    <EntryPanel detail={detail} refresh={state.refresh} />
                    <TeamPanel detail={detail} refresh={state.refresh} />
                  </>
                ) : (
                  <section className="panel">
                    <p>
                      <Link to={`/sign-in?next=${encodeURIComponent(sprintPath(sprint.slug))}`}>
                        Sign in
                      </Link>{" "}
                      to join this Sprint.
                    </p>
                  </section>
                )}
                {person && !sprint.host && sprint.state === "published" && (
                  <section className="panel">
                    {reporting ? (
                      <form
                        className="form-stack"
                        onSubmit={event => {
                          event.preventDefault();
                          void task.run(async () => {
                            await sprintsApi.report(sprint.slug, reason);
                            setReporting(false);
                            setReason("");
                          }, "Report sent to Foundry moderators.");
                        }}
                      >
                        <Field label="What Is the Concern?">
                          <textarea
                            rows={3}
                            minLength={10}
                            maxLength={2000}
                            required
                            value={reason}
                            onChange={event => setReason(event.target.value)}
                          />
                        </Field>
                        <button className="button subtle" disabled={task.pending}>
                          Send Report
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => setReporting(true)}
                      >
                        Report This Sprint
                      </button>
                    )}
                  </section>
                )}
              </aside>
            </div>
          </>
        )}
      </DataState>
    </PageFrame>
  );
}
