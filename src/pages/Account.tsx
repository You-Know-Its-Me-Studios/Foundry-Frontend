import {
  DisciplineSelect,
  WeeklyEditor,
} from "../components/CollaborationFields";
import { weeklyOf } from "../domain/collaboration";
import { uiLabel } from "../domain/labels";
import { enumLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { categoryOptions, MultiSelect } from "../components/ProfileFeatures";
import { OPENNESS_OPTIONS } from "../domain/labels";
import type { ProjectCategory, OpennessKind } from "../domain/labels";
import { useState } from "react";
import { isDemoSite } from "../services/api";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowRight,
  Check,
  Flask,
  User,
  Users,
  ShieldCheck,
} from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import type { Profile } from "../domain/models";
import { COMPENSATION_KINDS, DISCIPLINES } from "../domain/validation";
import {
  Avatar,
  Confirm,
  ErrorBox,
  Field,
  PageHead,
  Pending,
  RequireSession,
} from "../components/ui";
const destination = (value: string | null) =>
  value?.startsWith("/") && !value.startsWith("//") ? value : "/workspace";
export function SignIn({ register = false }: { register?: boolean }) {
  const { data, services, refresh } = useApp();
  const [params] = useSearchParams();
  const next = destination(params.get("next"));
  const task = useTask();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [intent, setIntent] = useState<Profile["intent"]>("both");
  return (
    <div className="account-page container section">
      <div className="account-intro">
        <p className="eyebrow">Your Foundry Workspace</p>
        <h1>{register ? "Create a Demo Profile" : "Demo Sign-In"}</h1>
        <p className="lede">
          {register
            ? "Use fictional details for this concept."
            : "Choose a sample persona. No credentials required."}
        </p>
        <Link className="text-link" to="/projects">
          Keep Exploring Projects <ArrowRight size={17} />
        </Link>
      </div>
      <div className="account-form panel">
        <h2>{register ? "Create a demo profile" : "Enter a demo workspace"}</h2>
        {register ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                await services.session.register({ name, handle, intent });
                await refresh();
                navigate(`/onboarding?next=${encodeURIComponent(next)}`);
              });
            }}
          >
            <Field label="Display Name" required>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={2}
                maxLength={80}
                required
                autoComplete="off"
                placeholder="Use a fictional name"
              />
            </Field>
            <Field
              label="Handle"
              required
              hint="3–30 lowercase letters, numbers or underscores."
            >
              <div className="input-prefix">
                <span>@</span>
                <input
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase())}
                  pattern="[a-z0-9_]{3,30}"
                  minLength={3}
                  maxLength={30}
                  required
                  autoComplete="off"
                />
              </div>
            </Field>
            <Field label="What brings you here?">
              <select
                value={intent}
                onChange={(e) => setIntent(e.target.value as Profile["intent"])}
              >
                <option value="contribute">Looking for Projects</option>
                <option value="recruit">Recruiting Collaborators</option>
                <option value="both">Both</option>
              </select>
            </Field>
            <ErrorBox error={task.error} />
            <button className="button full" disabled={task.pending}>
              {controlLabel(task.pending ? <Pending /> : "Create demo profile")}
            </button>
          </form>
        ) : (
          <>
            <div className="persona-cards">
              {(
                [
                  [
                    "morgan",
                    "Project owner",
                    "Review applications and manage Afterlight, Threadline and Relay.",
                  ],
                  [
                    "avery",
                    "Contributor",
                    "Apply to a role, review offers and explore invitations.",
                  ],
                  [
                    "jules",
                    "Moderator",
                    "Review reports and manage sample listing visibility.",
                  ],
                ] as const
              ).map(([id, title, description]) => {
                const p = data.profiles.find((p) => p.id === id)!;
                return (
                  <button
                    className="persona-card"
                    key={id}
                    disabled={task.pending}
                    onClick={() => {
                      void task.run(async () => {
                        await services.session.enter(id);
                        await refresh();
                        navigate(next);
                      });
                    }}
                  >
                    <Avatar person={p} />
                    <span>
                      <strong>
                        {p?.name ||
                          {
                            morgan: "Morgan Vale",
                            avery: "Avery Chen",
                            jules: "Jules Reed",
                          }[id]}
                      </strong>
                      <span className="accent small">{enumLabel(title)}</span>
                      <small>{description}</small>
                    </span>
                    <ArrowRight size={18} />
                  </button>
                );
              })}
            </div>
            <ErrorBox error={task.error} />
          </>
        )}
        <div className="account-bottom">
          {isDemoSite && (
            <div className="actions">
              <Link className="button subtle" to="/demo/identity/google">
                Demo Google Sign-In
              </Link>
              <Link className="button subtle" to="/demo/identity/github">
                Demo GitHub Sign-In
              </Link>
            </div>
          )}
          {register ? "Already exploring?" : "Want your own sample profile?"}{" "}
          <Link
            to={`${register ? "/sign-in" : "/register"}?next=${encodeURIComponent(next)}`}
          >
            {controlLabel(
              register ? "Choose a demo persona" : "Create a demo profile",
            )}
          </Link>
        </div>
      </div>
    </div>
  );
}
export function Onboarding() {
  return (
    <RequireSession>
      <OnboardingForm />
    </RequireSession>
  );
}
function OnboardingForm() {
  const profile = usePerson()!;
  const { services } = useApp();
  const task = useTask();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = destination(params.get("next"));
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(profile);
  const update = (p: Partial<Profile>) => setDraft((v) => ({ ...v, ...p }));
  return (
    <div className="container narrow section">
      <p className="eyebrow">A Few Useful Details · {step + 1} Of 3</p>
      <PageHead
        title={
          [
            "How would you like to take part?",
            "What would you bring to a project?",
            "What working arrangement fits?",
          ][step]
        }
      />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void task.run(async () => {
            await services.profiles.update({
              ...draft,
              onboardingComplete: step === 2,
            });
            if (step < 2) setStep(step + 1);
            else navigate(next);
          });
        }}
      >
        {step === 0 ? (
          <>
            <fieldset>
              <legend>I’m Here For</legend>
              {(
                [
                  ["contribute", "Looking for projects"],
                  ["recruit", "Recruiting collaborators"],
                  ["both", "Both"],
                ] as const
              ).map(([v, label]) => (
                <label className="radio-option" key={v}>
                  <input
                    type="radio"
                    checked={draft.intent === v}
                    onChange={() => update({ intent: v })}
                  />
                  <span>{uiLabel(label)}</span>
                </label>
              ))}
            </fieldset>
            <div className="form-row">
              <Field label="Display Name">
                <input
                  value={draft.name}
                  required
                  minLength={2}
                  onChange={(e) => update({ name: e.target.value })}
                />
              </Field>
              <Field label="Handle">
                <input
                  value={draft.handle}
                  required
                  pattern="[a-z0-9_]{3,30}"
                  onChange={(e) => update({ handle: e.target.value })}
                />
              </Field>
            </div>
          </>
        ) : step === 1 ? (
          <>
            <Field label="A Short Bio">
              <textarea
                value={draft.bio}
                rows={4}
                onChange={(e) => update({ bio: e.target.value })}
                placeholder="The work you enjoy and a contribution you could own…"
              />
            </Field>
            <DisciplineSelect
              value={draft.disciplines}
              onChange={(disciplines) => update({ disciplines })}
            />
            <Field label="Skills" hint="Comma-separated">
              <input
                value={draft.skills.join(", ")}
                onChange={(e) =>
                  update({
                    skills: e.target.value.split(",").map((x) => x.trimStart()),
                  })
                }
              />
            </Field>
            <Field label="Tools and AI Workflow">
              <textarea
                value={draft.aiWorkflow}
                rows={3}
                onChange={(e) => update({ aiWorkflow: e.target.value })}
              />
            </Field>
          </>
        ) : (
          <>
            <div className="form-row">
              <WeeklyEditor
                value={weeklyOf(draft)}
                onChange={(weeklyCommitment) =>
                  update({ weeklyCommitment, hours: weeklyCommitment.max ?? 0 })
                }
              />
              <Field label="Availability">
                <select
                  value={draft.availability}
                  onChange={(e) =>
                    update({
                      availability: e.target.value as Profile["availability"],
                    })
                  }
                >
                  <option value="open">Open to Projects</option>
                  <option value="limited">Limited</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </Field>
            </div>
            <Field
              label="Working Window"
              hint="Describe actual availability, including UTC hours if possible."
            >
              <input
                value={draft.workingHours}
                onChange={(e) => update({ workingHours: e.target.value })}
              />
            </Field>
            <MultiSelect
              label="Project Interests"
              options={categoryOptions}
              value={draft.projectInterests}
              onChange={(values) =>
                update({ projectInterests: values as ProjectCategory[] })
              }
            />
            <MultiSelect
              label="What I’m Open To"
              options={OPENNESS_OPTIONS.map(([value, label]) => ({
                value,
                label,
              }))}
              value={draft.openness.map((p) => p.kind)}
              onChange={(values) =>
                update({
                  openness: values.map(
                    (kind) =>
                      draft.openness.find((x) => x.kind === kind) || {
                        kind: kind as OpennessKind,
                        preferred: false,
                        conditions: "",
                      },
                  ),
                })
              }
            />
            <Field label="Profile Visibility">
              <select
                value={draft.visibility}
                onChange={(e) =>
                  update({
                    visibility: e.target.value as Profile["visibility"],
                  })
                }
              >
                <option value="public">Public</option>
                <option value="members">Signed-In Members</option>
                <option value="private">Private</option>
              </select>
            </Field>
          </>
        )}
        <ErrorBox error={task.error} />
        <div className="actions between">
          <button
            type="button"
            className="text-link"
            onClick={() => {
              void task.run(async () => {
                await services.profiles.update({ onboardingComplete: true });
                navigate(next);
              });
            }}
          >
            Finish Later
          </button>
          <div className="actions">
            {step > 0 && (
              <button
                type="button"
                className="button subtle"
                onClick={() => setStep(step - 1)}
              >
                Back
              </button>
            )}
            <button className="button" disabled={task.pending}>
              {controlLabel(
                task.pending ? (
                  <Pending />
                ) : step === 2 ? (
                  "Open workspace"
                ) : (
                  "Continue"
                ),
              )}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
export function Preview() {
  const { data, services } = useApp();
  const person = usePerson();
  const task = useTask();
  const navigate = useNavigate();
  const [reset, setReset] = useState(false);
  const [latency, setLatency] = useState(String(data.config.latency));
  const [failure, setFailure] = useState("messaging.send");
  const [persona, setPersona] = useState(person?.id || "morgan");
  return (
    <div className="container section preview-page">
      <PageHead
        eyebrow={
          isDemoSite ? "DEMO · SAMPLE DATA" : "LOCAL CONCEPT · SAMPLE DATA"
        }
        title="Preview Controls"
        body={
          isDemoSite
            ? "This shared demo is separate from live Foundry. Do not enter personal or confidential information."
            : "Controls for this browser’s demo."
        }
      />
      <div className="preview-grid">
        {isDemoSite && (
          <section className="panel">
            <h2>Demo Features</h2>
            <div className="control-list">
              <Link className="button subtle" to="/demo/controls">
                Commercial Scenarios
              </Link>
              <Link className="button subtle" to="/demo/inbox">
                Demo Inbox
              </Link>
              <Link className="button subtle" to="/administration">
                Administration · Morgan Persona
              </Link>
              <a className="text-link" href="https://joinfoundry.xyz">
                Open Live Foundry
              </a>
            </div>
          </section>
        )}
        <section className="panel">
          <h2>Preview Persona</h2>
          <p className="muted">
            Morgan owns Afterlight, Threadline and Relay. Avery is the
            contributor. Jules can review reports. Other sample people let you
            inspect their side of seeded conversations and offers.
          </p>
          <Field label="Active Persona">
            <select
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
            >
              {data.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {enumLabel(p.name)}
                  {enumLabel(
                    p.id === "morgan"
                      ? " · Owner"
                      : p.id === "avery"
                        ? " · Contributor"
                        : p.id === "jules"
                          ? " · Moderator"
                          : "",
                  )}
                </option>
              ))}
            </select>
          </Field>
          <div className="actions">
            <button
              className="button"
              disabled={task.pending}
              onClick={() => {
                void task.run(
                  () => services.session.enter(persona),
                  "Preview persona changed.",
                );
              }}
            >
              Switch Persona
            </button>
            {person && (
              <button
                className="button subtle"
                disabled={task.pending}
                onClick={() => {
                  void task.run(
                    () => services.session.leave(),
                    "Demo session ended.",
                  );
                }}
              >
                Sign Out
              </button>
            )}
          </div>
          <p className="small muted">
            Current session: {person?.name || "Signed out"}. Session state is
            separate from project data.
          </p>
          <div className="actions wrap">
            <Link className="text-link" to="/workspace">
              Open Workspace <ArrowRight size={17} />
            </Link>
            {person?.moderator && (
              <Link className="text-link" to="/moderation">
                Review Reports <ArrowRight size={17} />
              </Link>
            )}
          </div>
        </section>
        <section className="panel">
          <h2>Latency & Targeted Errors</h2>
          <p className="muted">
            Normal browsing never fails randomly. A targeted error is consumed
            once, before the action changes data.
          </p>
          <Field label="Mock Latency">
            <select
              value={latency}
              onChange={(e) => setLatency(e.target.value)}
            >
              <option value="0">Instant</option>
              <option value="80">80 ms · Default</option>
              <option value="500">500 ms · Loading States</option>
              <option value="1500">1.5 Seconds · Pending States</option>
            </select>
          </Field>
          <button
            className="button subtle"
            disabled={task.pending}
            onClick={() => {
              void task.run(
                () => services.preview.configure({ latency: Number(latency) }),
                "Mock latency updated.",
              );
            }}
          >
            Apply Latency
          </button>
          <hr />
          <Field label="Fail the Next Matching Operation">
            <select
              value={failure}
              onChange={(e) => setFailure(e.target.value)}
            >
              {[
                ["messaging.send", "Send message"],
                ["recruitment.apply", "Submit application"],
                ["recruitment.expressInterest", "Send Introduction"],
                ["recruitment.reviewInterest", "Review Introduction"],
                ["library.saveSearch", "Save Search"],
                ["recruitment.offer", "Send or revise offer"],
                ["projects.save", "Save project draft"],
                ["projects.publish", "Publish project"],
                ["catalog.projects", "Search projects"],
                ["catalog.people", "Search people"],
                ["profiles.update", "Save profile"],
                ["media.upload", "Store attachment"],
                ["progress.saveUpdate", "Post progress update"],
              ].map(([value, label]) => (
                <option key={value} value={value}>
                  {enumLabel(label)}
                </option>
              ))}
            </select>
          </Field>
          <div className="actions">
            <button
              className="button subtle"
              disabled={task.pending}
              onClick={() => {
                void task.run(
                  () => services.preview.configure({ failNext: failure }),
                  "One targeted failure is armed.",
                );
              }}
            >
              Arm One Failure
            </button>
            {data.config.failNext && (
              <button
                className="text-link"
                onClick={() => {
                  void task.run(
                    () => services.preview.configure({ failNext: null }),
                    "Failure cleared.",
                  );
                }}
              >
                Clear Failure
              </button>
            )}
          </div>
          <p className="small accent" role="status">
            {data.config.failNext
              ? `Armed: ${data.config.failNext}`
              : "No failure armed"}
          </p>
        </section>
        <section className="panel">
          <h2>What This Preview Simulates</h2>
          <ul className="plain-list">
            <li>Local session entry and profile creation.</li>
            <li>Recruitment, offer revisions and team membership.</li>
            <li>Messages, notifications, media and moderation.</li>
            <li>Publication checks based on supplied evidence details.</li>
          </ul>
          <p className="small muted">
            No server, OAuth, repository integrations, model calls, email
            delivery, payments, identity checks or electronic signatures. Terms
            are editable demonstration records.
          </p>
        </section>
        <section className="panel reset-panel">
          <h2>Restore the Original Sample</h2>
          <p className="muted">
            {isDemoSite
              ? "Reset removes shared demo changes, simulated purchases and demo attachments for everyone. Live Foundry is unaffected."
              : "Reset removes local changes and attachments, then restores the sample data."}
          </p>
          <button className="button danger" onClick={() => setReset(true)}>
            Reset Demo Data
          </button>
          <p className="small muted">
            Schema version {data.schemaVersion} · Data revision {data.revision}
          </p>
        </section>
      </div>
      <ErrorBox error={task.error} />
      {reset && (
        <Confirm
          title={
            isDemoSite ? "Reset the Shared Demo?" : "Reset This Browser’s Demo?"
          }
          body={
            isDemoSite
              ? "All shared demo changes and attachments will be removed. Sample data will be restored. This cannot be undone."
              : "All local changes and stored attachments will be removed. The original sample data will be restored."
          }
          confirmLabel="Reset demo data"
          onClose={() => setReset(false)}
          onConfirm={async () => {
            await services.preview.reset();
            await services.session.leave();
            navigate("/");
          }}
        />
      )}
    </div>
  );
}
