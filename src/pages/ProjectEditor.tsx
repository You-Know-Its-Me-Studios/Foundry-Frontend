import { ImportExistingProject } from "../member-tools/ImportProject";
import { useUpgradeDraft } from "../components/MembershipTools";
import { projectListingImageIds } from "../domain/project-media";
import { ListingImageManager } from "../components/ListingImages";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import { readData } from "../services/data";
import {
  availableStep,
  prerequisiteIssues,
  projectWorkflowIssues
} from "../domain/editor-workflow";
import { skillOptions, toolOptions } from "../domain/profile-options";
import {
  DisciplineSelect,
  StageFields,
  RecruitmentFields
} from "../components/CollaborationFields";
import { roleDisciplines } from "../domain/collaboration";
import { enumLabel, uiLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { ServiceError } from "../domain/models";
import { categoryOptions, OpportunityEditor } from "../components/ProfileFeatures";
import { MultiSelect } from "../components/ProfileMultiSelect";
import type { ProjectCategory } from "../domain/labels";
import { useEffect, useRef, useState } from "react";
import { useBeforeUnload, useBlocker, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, Check, CheckCircle, Plus, Trash } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import type {
  Evidence,
  Project,
  ProjectInput,
  RoleInput,
  Role as ProjectRole
} from "../domain/models";
import { defaultTerms, recruitmentChecklist } from "../domain/validation";
import {
  Avatar,
  Badge,
  ErrorBox,
  Field,
  MediaLink,
  Modal,
  PageHead,
  ProjectMedia,
  RequireSession,
  Unavailable
} from "../components/ui";
import { UploadField } from "../components/ui/upload-field";
import { TermsSummary } from "../components/ui/TermsSummary";
import { CompensationEditor, TermsEditor } from "../components/TermsEditor";

import { trackWorkflow } from "../app/siteActivity";
import { SuggestedPrepEditor } from "../courses/SuggestedPrep";
import { RoleTrialEditor } from "../components/ScopedTrial";
import { BuiltWithEditor } from "../components/MarketTrust";
import {
  blankRole,
  blankTerms,
  presetRole,
  ROLE_PRESETS,
  type RolePreset,
  liveProjectDraft,
  checklistDestination,
  safeReturnPath
} from "../domain/live-ux";
const steps = ["Basics", "Evidence", "Scope", "Workflow", "Team", "Open roles", "Publish"];
/** One line of guidance at the top of each step. */
const stepHints = [
  "Name the project, give it a one-sentence pitch and choose its categories.",
  "Show work that already exists. Recruiting needs at least one public artifact showing real work.",
  "Set the next milestone, how collaborators work with you, and the shared ownership terms.",
  "Say which engine, platforms and AI tools you use, and how people review the work.",
  "Check who is already on the project.",
  "Describe each role you are recruiting for, with its pay, hours and terms.",
  "Review the draft. It stays private until you publish."
];
const evidenceLimit = 30;
const blank = (): ProjectInput => ({
  name: "",
  categories: [],
  tagline: "",
  overview: "",
  category: "software",
  stage: "prototype",
  // A new project starts as a showcase that publishes from its basics. Adding an open role
  // starts recruitment, which requires the full checklist.
  recruitment: "closed",
  applicationAccess: "open-applications",
  recruitmentType: "fixed",
  earlyAccess: false,
  funding: "self-funded",
  status: "draft",
  visibility: "public",
  stack: [],
  platforms: "Web",
  cover: "",
  preview: "software",
  nextMilestone: "",
  aiTools: "",
  aiResponsibilities: "",
  humanReview: "",
  expectations:
    "Weekly asynchronous progress notes, a written review of deliverables and advance notice for changes in scope.",
  evidence: [],
  terms: defaultTerms()
});
export function ProjectEditor() {
  return (
    <RequireSession>
      <Editor />
    </RequireSession>
  );
}
function Editor() {
  const { projectId } = useParams();
  const { data, services, refresh } = useApp();
  const person = usePerson()!;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const existing = data.projects.find(p => p.id === projectId);
  const [savedId, setSavedId] = useState(projectId);
  const expectedRevision = useRef(existing?.editingRevision ?? 0);
  const galleryUploadKey = useRef(
    `project-images:${person.id}:${projectId || crypto.randomUUID()}`
  );
  const [reloadConfirmation, setReloadConfirmation] = useState(false);
  const [preview, setPreview] = useState(false);
  const [expandedArtifact, setExpandedArtifact] = useState<string>();
  const task = useTask();
  const [input, setInput] = useState<ProjectInput>(
    existing ? structuredClone(existing) : liveProjectDraft(blank())
  );
  const [roles, setRoles] = useState<RoleInput[]>(
    data.roles.filter(r => r.projectId === projectId).map(r => structuredClone(r))
  );
  // Roles already saved start with their pay and terms folded; new roles open them.
  const [savedRoleIds] = useState(
    () => new Set(data.roles.filter(r => r.projectId === projectId).flatMap(r => (r.id ? [r.id] : [])))
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify({
      input: existing
        ? structuredClone(existing)
        : liveProjectDraft(blank()),
      roles: data.roles.filter(r => r.projectId === projectId).map(r => structuredClone(r))
    })
  );
  const allowLeave = useRef(false),
    alive = useRef(true),
    inputRevision = useRef(0);
  const editorContentRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useUpgradeDraft(
    `project:${projectId || "new"}:${expectedRevision.current}`,
    { input, roles },
    value => {
      setInput(value.input);
      setRoles(
        value.roles.map(role => (role.id ? role : { ...role, id: `role-${crypto.randomUUID()}` }))
      );
    }
  );
  const workflow = projectWorkflowIssues(input as Project, roles as ProjectRole[]);
  const maxStep = availableStep(workflow);
  const rawStep = Math.max(0, Math.min(6, Number(params.get("step") ?? maxStep) || 0));
  const allowedStep = Math.min(rawStep, maxStep);
  const step = allowedStep;
  const observedStep = useRef<string | undefined>(undefined);
  useEffect(() => {
    const value = String(step);
    if (observedStep.current === value) return;
    trackWorkflow("project-publish", value, observedStep.current === undefined ? "enter" : "step");
    observedStep.current = value;
  }, [step]);
  useEffect(() => {
    if (!params.has("step") || step !== rawStep)
      setParams(
        previous => {
          const next = new URLSearchParams(previous);
          next.set("step", String(step));
          return next;
        },
        { replace: true }
      );
  }, [rawStep, step, params, setParams]);
  const visibleSteps = steps.map((label, index) => ({ label, index }));
  const previousStep = useRef(step);
  useEffect(() => {
    if (previousStep.current !== step) {
      requestAnimationFrame(() => {
        const heading = editorContentRef.current?.querySelector<HTMLElement>("h2[tabindex]");
        heading?.scrollIntoView({ block: "start" });
        heading?.focus({ preventScroll: true });
      });
    }
    previousStep.current = step;
  }, [step]);
  const dirty = JSON.stringify({ input, roles }) !== baseline;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !allowLeave.current && currentLocation.pathname !== nextLocation.pathname
  );
  useBeforeUnload(e => {
    if (dirty) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
  const set = (p: Partial<ProjectInput>) => {
    inputRevision.current++;
    const terms = p.terms;
    if (terms)
      setRoles(current =>
        current.map(r =>
          r.ownershipOverride === false
            ? {
                ...r,
                terms: {
                  ...r.terms,
                  ...Object.fromEntries(
                    ["ownership", "portfolioUse", "credit", "access", "departure"].map(k => [
                      k,
                      terms[k as keyof typeof terms]
                    ])
                  )
                }
              }
            : r
        )
      );
    setInput(v => ({ ...v, ...p }));
  };
  const recruiting = ["active", "interest"].includes(input.recruitment);
  const [choosingRole, setChoosingRole] = useState(false);
  const addRole = (preset?: RolePreset) => {
    const start = preset ? presetRole(preset) : undefined;
    const base = blankRole();
    setRoles(current => [
      ...current,
      {
        ...base,
        ...(start ? { relationship: start.relationship, compensation: start.compensation } : {}),
        id: `role-${crypto.randomUUID()}`,
        terms: {
          ...blankTerms(),
          ownership: input.terms.ownership,
          portfolioUse: input.terms.portfolioUse,
          credit: input.terms.credit,
          access: input.terms.access,
          departure: input.terms.departure,
          ...(start?.terms || {}),
          deliverables: input.nextMilestone
        }
      }
    ]);
    // An unpublished showcase starts recruiting with its first role. Publishing then requires
    // the full checklist; a published project changes recruitment from the Publish step.
    if (!recruiting && input.status !== "published") set({ recruitment: "active" });
    setChoosingRole(false);
  };
  const addEvidence = (mediaId?: string, title = "") => {
    if (mediaId && input.evidence.some(artifact => artifact.mediaId === mediaId)) return;
    if (input.evidence.length >= evidenceLimit)
      throw new Error(
        "Remove an evidence artifact before adding another. Your file remains in My Files."
      );
    const id = `evidence-${crypto.randomUUID()}`;
    const artifact: Evidence = {
      id,
      title,
      kind: mediaId ? "walkthrough" : "technical / design work",
      description: "",
      visibility: "public",
      mediaId
    };
    inputRevision.current++;
    setInput(current => ({ ...current, evidence: [...current.evidence, artifact] }));
    setExpandedArtifact(id);
  };
  const setStep = (s: number) => {
    const returnTo = params.get("returnTo");
    setParams({
      ...(returnTo ? { returnTo } : {}),
      step: String(s)
    });
  };
  const model = {
    ...input,
    id: savedId || "draft-preview",
    ownerId: person.id,
    hidden: false,
    termsHistory: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  } as Project;
  const modeledRoles = roles.map((r, i) => ({
    ...r,
    id: `draft-role-${i}`,
    projectId: model.id
  }));
  const missing = recruitmentChecklist(model, modeledRoles);
  const showProblems = (fields: Record<string, string>) => {
    setFieldErrors(fields);
    requestAnimationFrame(() => {
      const key = Object.keys(fields)[0];
      const region = editorContentRef.current?.querySelector<HTMLElement>(
        `[data-field="${key}"], [data-workflow-field="${key}"]`
      );
      const fallbackLabel =
        key === "roles" ? "Add Open Role" : key === "evidence" ? "Add Evidence Artifact" : "";
      const fallback = fallbackLabel
        ? Array.from(
            editorContentRef.current?.querySelectorAll<HTMLButtonElement>("button") || []
          ).find(button => button.textContent?.trim() === fallbackLabel)
        : undefined;
      (
        region?.querySelector<HTMLElement>("input, textarea, select, button") ||
        region ||
        fallback
      )?.focus();
    });
  };
  const move = (requested: number) => {
    const target = requested;
    if (target <= step) {
      setFieldErrors({});
      setStep(target);
      return;
    }
    const fields = prerequisiteIssues(workflow, target);
    if (Object.keys(fields).length) {
      showProblems(fields);
      return;
    }
    void task.run(async () => {
      const saved = await save(false, target);
      if (!alive.current) return;
      setFieldErrors({});
      setStep(saved.editingStep ?? Math.min(target, maxStep));
    });
  };
  const save = async (publish = false, advanceTo?: number) => {
    const submittedRevision = inputRevision.current;
    if (publish && (missing.length || input.visibility !== "public")) {
      throw new Error("Complete the linked recruitment requirements before publishing.");
    }
    const current = {
      ...input,
      editingStep: Math.min(step, maxStep),
      terms: {
        ...input.terms,
        deliverables: input.nextMilestone || input.terms.deliverables
      }
    };
    const p = await services.projects.save(
      current,
      roles,
      savedId,
      advanceTo,
      savedId ? expectedRevision.current : undefined
    );
    if (!alive.current) return p;
    expectedRevision.current = p.editingRevision ?? 0;
    setSavedId(p.id);
    const savedView = await readData("project", { targetId: p.id, collection: "edit" });
    if (savedView.session.profileId !== person.id)
      throw new ServiceError(
        "PERMISSION",
        "Your account changed. Reopen the project from your workspace."
      );
    const savedProject = savedView.projects.find(project => project.id === p.id);
    if (!savedProject || (savedProject.editingRevision ?? 0) !== expectedRevision.current)
      throw new ServiceError(
        "CONFLICT",
        "The project changed again after saving. Your input is preserved; reload the saved project to continue."
      );
    const savedRoles = savedView.roles.filter(r => r.projectId === p.id);
    if (!alive.current) return p;
    setSavedId(p.id);
    setInput(latest => {
      // Inspection callbacks can attach a finished upload while the save/readback is in flight.
      const changed = Object.fromEntries(
        Object.keys(latest)
          .filter(
            key =>
              JSON.stringify(latest[key as keyof ProjectInput]) !==
              JSON.stringify(input[key as keyof ProjectInput])
          )
          .map(key => [key, latest[key as keyof ProjectInput]])
      );
      return { ...current, ...changed };
    });
    setRoles(savedRoles);
    setBaseline(JSON.stringify({ input: current, roles: savedRoles }));
    await refresh();
    if (!alive.current) return p;
    if (publish) {
      if (inputRevision.current !== submittedRevision)
        throw new ServiceError(
          "CONFLICT",
          "New changes arrived while saving. Save those changes before publishing; your input has been preserved."
        );
      await services.projects.publish(p.id);
      await refresh();
      if (!alive.current) return p;
      if (inputRevision.current !== submittedRevision)
        throw new ServiceError(
          "CONFLICT",
          "The saved version was published. New changes arrived during publication and remain unsaved in this editor."
        );
      allowLeave.current = true;
      navigate(safeReturnPath(params.get("returnTo"), `/projects/${p.id}`));
    } else if (!savedId) {
      allowLeave.current = true;
      navigate(
        `/projects/${p.id}/edit?step=${step}${params.get("returnTo") ? `&returnTo=${encodeURIComponent(params.get("returnTo")!)}` : ""}`,
        { replace: true }
      );
      setTimeout(() => {
        allowLeave.current = false;
      }, 0);
    }
    return p;
  };
  const reloadProject = () =>
    task.run(async () => {
      if (!savedId) return;
      const latest = await readData("project", { targetId: savedId, collection: "edit" });
      if (!alive.current) return;
      if (latest.session.profileId !== person.id)
        throw new ServiceError(
          "PERMISSION",
          "Your account changed. Reopen the project from your workspace."
        );
      const project = latest.projects.find(item => item.id === savedId);
      if (!project || project.ownerId !== person.id)
        throw new ServiceError(
          "PERMISSION",
          "This project is no longer available for you to edit."
        );
      const nextInput = structuredClone(project),
        nextRoles = latest.roles
          .filter(role => role.projectId === savedId)
          .map(role => structuredClone(role));
      expectedRevision.current = project.editingRevision ?? 0;
      setInput(nextInput);
      setRoles(nextRoles);
      setBaseline(JSON.stringify({ input: nextInput, roles: nextRoles }));
      setFieldErrors({});
      setReloadConfirmation(false);
      setParams(
        previous => {
          const next = new URLSearchParams(previous);
          next.set("step", String(project.editingStep ?? 0));
          return next;
        },
        { replace: true }
      );
      await refresh();
    }, "Saved project reloaded.");
  if (projectId && !existing) return <Unavailable label="Project Draft" />;
  if (existing && existing.ownerId !== person.id)
    return (
      <div className="container narrow section">
        <ErrorBox error="Only the project owner can edit this draft." />
        <Link className="button subtle" to={`/projects/${existing.id}`}>
          View Project
        </Link>
      </div>
    );
  if (!savedId)
    return (
      <PageFrame className="foundry-page project-editor-start">
        <PageHead
          variant="operational"
          title="Start a Project"
          body="Give it a name to save a private draft. Prepare the evidence and opening when you are ready."
        />
        <ImportExistingProject
          initiallyOpen={params.get("import") === "1"}
          create={async imported => {
            const next: ProjectInput = {
              ...liveProjectDraft(blank()),
              name: imported.name.slice(0, 80),
              tagline: imported.tagline,
              overview: imported.overview,
              visibility: "private",
              status: "draft",
              evidence: [
                ...(imported.source
                  ? [{ title: "Imported Source Repository", url: imported.source }]
                  : []),
                ...imported.links
              ]
                .slice(0, 25)
                .map(link => ({
                  id: `evidence-${crypto.randomUUID()}`,
                  title: link.title,
                  description: "Imported source link; ownership and rights are not verified.",
                  kind: "technical / design work" as const,
                  visibility: "private" as const,
                  url: link.url
                }))
            };
            const project = await services.projects.save(next, [], undefined, 0);
            setInput(next);
            setRoles([]);
            setSavedId(project.id);
            expectedRevision.current = project.editingRevision ?? 0;
            setBaseline(JSON.stringify({ input: next, roles: [] }));
            allowLeave.current = true;
            navigate(`/projects/${project.id}/edit?step=0`, { replace: true });
            setTimeout(() => {
              allowLeave.current = false;
            }, 0);
          }}
        />
        <form
          className="panel form-stack"
          onSubmit={e => {
            e.preventDefault();
            void task.run(() => save(), "Private draft created.");
          }}
        >
          <Field label="Project Name" name="name" error={fieldErrors.name} required>
            <input
              value={input.name}
              disabled={task.pending}
              minLength={3}
              maxLength={80}
              required
              onChange={e => set({ name: e.target.value })}
              autoFocus
            />
          </Field>
          <ErrorBox error={task.error} />
          <button className="button" disabled={task.pending}>
            {"Save Private Draft"}
          </button>
        </form>
        {blocker.state === "blocked" && (
          <Modal title="Leave Unsaved Draft?" onClose={() => blocker.reset()}>
            <p>Your project name has not been saved.</p>
            <button
              className="button"
              onClick={() => {
                allowLeave.current = true;
                blocker.proceed();
              }}
            >
              Leave Without Saving
            </button>
          </Modal>
        )}
      </PageFrame>
    );
  return (
    <PageFrame className="foundry-page editor-page project-editor-operational">
      {reloadConfirmation && (
        <Modal title="Reload the Saved Project?" onClose={() => setReloadConfirmation(false)}>
          <p>
            This replaces your unsaved project and role edits with the current saved version. Your
            entered text stays here until the saved version loads successfully.
          </p>
          <ErrorBox error={task.error} />
          <div className="actions">
            <button
              className="button subtle"
              type="button"
              disabled={task.pending}
              onClick={() => setReloadConfirmation(false)}
            >
              Keep My Edits
            </button>
            <button
              className="button"
              type="button"
              disabled={task.pending}
              onClick={() => void reloadProject()}
            >
              {"Reload Saved Project"}
            </button>
          </div>
        </Modal>
      )}
      {task.error instanceof ServiceError && task.error.code === "CONFLICT" && (
        <section className="info-box">
          <p>
            Your edits have been preserved. Reload the saved project to use its current project and
            role state.
          </p>
          <button
            className="button subtle"
            type="button"
            disabled={task.pending}
            onClick={() => setReloadConfirmation(true)}
          >
            Review Reload
          </button>
        </section>
      )}
      <PageHead
        variant="operational"
        title={savedId ? "Edit Project" : "Start a Project"}
        body={`${input.name || "Untitled Project"} · ${existing?.status === "published" ? "Published" : "Private Draft"}`}
        actions={
          <>
            <button className="button subtle" type="button" onClick={() => setPreview(true)}>
              Preview
            </button>
            <button
              className="button"
              disabled={task.pending}
              onClick={() => {
                void task.run(
                  () => save(),
                  existing?.status === "published" ? "Changes saved." : "Draft saved."
                );
              }}
            >
              {controlLabel(
                existing?.status === "published" ? (
                  "Save Changes"
                ) : (
                  "Save Draft"
                )
              )}
            </button>
          </>
        }
      />
      <div className="editor-layout">
        <label className="mobile-editor-stage">
          Project Step
          <select
            value={step}
            disabled={task.pending}
            onChange={event => move(Number(event.target.value))}
          >
            {visibleSteps.map(({ label, index }, position) => (
              <option key={index} value={index} disabled={index > maxStep}>
                {position + 1}. {controlLabel(label)}
              </option>
            ))}
          </select>
        </label>
        <nav className="editor-steps" aria-label="Project Submission Steps">
          {visibleSteps.map(({ label: s, index: i }, position) => (
            <button
              className={step === i ? "active" : ""}
              key={s}
              aria-current={step === i ? "step" : undefined}
              data-completed={i < step || undefined}
              disabled={task.pending || i > maxStep}
              onClick={() => move(i)}
            >
              <span>{i < step ? <Check size={18} aria-label="Completed" /> : position + 1}</span>
              {controlLabel(s)}
            </button>
          ))}
        </nav>
        <div className="editor-content ink" ref={editorContentRef}>
          <form
            id="foundry-project-editor"
            className="form-stack"
            noValidate
            onSubmit={e => {
              e.preventDefault();
              if (step < 6) move(step + 1);
              else void task.run(() => save(true), "Project published and recruiting.");
            }}
          >
            <fieldset disabled={task.pending} className="project-step-fields">
              <p className="eyebrow">
                Step {visibleSteps.findIndex(s => s.index === step) + 1} / {visibleSteps.length}
              </p>
              <h2 tabIndex={-1}>{uiLabel(steps[step])}</h2>
              <p className="project-step-hint">{stepHints[step]}</p>
              {fieldErrors.categories && (
                <p className="field-error" role="alert">
                  {fieldErrors.categories}
                </p>
              )}
              {fieldErrors.evidence && (
                <p className="field-error" role="alert">
                  {fieldErrors.evidence}
                </p>
              )}
              {fieldErrors.roles && (
                <p className="field-error" role="alert">
                  {fieldErrors.roles}
                </p>
              )}
              {step === 0 ? (
                <>
                  <Field label="Project Name" name="name" error={fieldErrors.name} required>
                    <input
                      value={input.name}
                      onChange={e => set({ name: e.target.value })}
                      maxLength={80}
                      placeholder="Your project’s name"
                    />
                  </Field>
                  <Field
                    label="One-Sentence Pitch"
                    name="tagline"
                    error={fieldErrors.tagline}
                    required
                    hint="For example: an offline field notebook for environmental researchers."
                  >
                    <input
                      value={input.tagline}
                      onChange={e => set({ tagline: e.target.value })}
                      maxLength={200}
                    />
                  </Field>
                  <div className="form-row">
                    <MultiSelect
                      label="Project Categories"
                      name="categories"
                      error={fieldErrors.categories}
                      options={categoryOptions}
                      value={input.categories}
                      onChange={values =>
                        set({
                          categories: values as ProjectCategory[],
                          category: values.includes("games") ? "game" : "software",
                          preview:
                            input.preview === "product"
                              ? "product"
                              : values.includes("games")
                                ? "image"
                                : "software"
                        })
                      }
                    />
                    <StageFields value={input} onChange={set} />
                  </div>
                  <Field
                    label="Overview"
                    name="overview"
                    error={fieldErrors.overview}
                    required
                    hint="Describe the product, who it serves and the work a collaborator would take on."
                  >
                    <textarea
                      value={input.overview}
                      onChange={e => set({ overview: e.target.value })}
                      rows={6}
                    />
                  </Field>
                  <Field label="Funding Source">
                    <select
                      value={input.funding}
                      onChange={e => set({ funding: e.target.value as Project["funding"] })}
                    >
                      {["self-funded", "crowdfunded", "grant", "unfunded"].map(s => (
                        <option value={s} key={s}>
                          {enumLabel(s)}
                        </option>
                      ))}
                    </select>
                  </Field>
                </>
              ) : step === 1 ? (
                <>
                  <p className="muted">
                    Upload images or videos, or share a link to work people can inspect.
                  </p>
                  <section data-workflow-field="evidence">
                    <h3>Images</h3>
                    <div data-workflow-field="imageMediaIds">
                      <ListingImageManager
                        ids={projectListingImageIds(input)}
                        destinationKey={galleryUploadKey.current}
                        error={fieldErrors.imageMediaIds}
                        onChange={imageMediaIds => set({ imageMediaIds })}
                      />
                    </div>
                  </section>
                  <fieldset
                    className="project-evidence-video"
                    disabled={input.evidence.length >= evidenceLimit}
                  >
                    <UploadField
                      label="Add Video"
                      videoOnly
                      destinationKey={`${galleryUploadKey.current}:video`}
                      onStored={addEvidence}
                    />
                  </fieldset>
                  {input.evidence.map((artifact, artifactIndex) => (
                    <details
                      open={
                        expandedArtifact ? artifact.id === expandedArtifact : artifactIndex === 0
                      }
                      className="evidence-editor"
                      data-workflow-field="evidence"
                      tabIndex={-1}
                      key={artifact.id}
                      role="group"
                      aria-label={artifact.title || "Evidence Artifact"}
                    >
                      <summary>
                        Evidence Artifact<span className="small muted">{artifact.title}</span>
                      </summary>
                      <div className="evidence-editor-fields">
                        <Field label="Artifact Title" required>
                          <input
                            value={artifact.title}
                            onChange={e =>
                              set({
                                evidence: input.evidence.map(a =>
                                  a.id === artifact.id ? { ...a, title: e.target.value } : a
                                )
                              })
                            }
                          />
                        </Field>
                        <div className="form-row">
                          <Field label="Artifact Type">
                            <select
                              value={artifact.kind}
                              onChange={e =>
                                set({
                                  evidence: input.evidence.map(a =>
                                    a.id === artifact.id
                                      ? {
                                          ...a,
                                          kind: e.target.value as Evidence["kind"]
                                        }
                                      : a
                                  )
                                })
                              }
                            >
                              {[
                                "prototype",
                                "walkthrough",
                                "implemented interface",
                                "completed assets",
                                "technical / design work",
                                "cover"
                              ].map(x => (
                                <option value={x} key={x}>
                                  {enumLabel(x)}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Artifact Visibility">
                            <select
                              value={artifact.visibility}
                              onChange={e =>
                                set({
                                  evidence: input.evidence.map(a =>
                                    a.id === artifact.id
                                      ? {
                                          ...a,
                                          visibility: e.target.value as Evidence["visibility"]
                                        }
                                      : a
                                  )
                                })
                              }
                            >
                              <option value="public">Public Evidence</option>
                              <option value="private">Private Supporting Material</option>
                            </select>
                          </Field>
                        </div>
                        <Field
                          label="Artifact Description"
                          hint="Optional. Describe what people can inspect."
                        >
                          <textarea
                            value={artifact.description}
                            rows={4}
                            onChange={e =>
                              set({
                                evidence: input.evidence.map(a =>
                                  a.id === artifact.id ? { ...a, description: e.target.value } : a
                                )
                              })
                            }
                          />
                        </Field>
                        <Field
                          label="Artifact Link"
                          hint="HTTP(S) URL or a stored attachment below."
                        >
                          <input
                            value={artifact.url || ""}
                            onChange={e =>
                              set({
                                evidence: input.evidence.map(a =>
                                  a.id === artifact.id ? { ...a, url: e.target.value } : a
                                )
                              })
                            }
                            placeholder="https://…"
                          />
                        </Field>
                        {artifact.mediaId && (
                          <MediaLink mediaId={artifact.mediaId} label="Open Stored Attachment" />
                        )}
                        <UploadField
                          destinationKey={`project-evidence:${artifact.id}`}
                          onStored={(mediaId, name) =>
                            set({
                              evidence: input.evidence.map(a =>
                                a.id === artifact.id ? { ...a, mediaId, title: a.title || name } : a
                              )
                            })
                          }
                        />
                        <div className="actions end">
                          {artifact.mediaId && (
                            <button
                              type="button"
                              className="text-link"
                              onClick={() =>
                                set({
                                  evidence: input.evidence.map(item =>
                                    item.id === artifact.id ? { ...item, mediaId: undefined } : item
                                  )
                                })
                              }
                            >
                              Remove Attachment
                            </button>
                          )}
                          <button
                            type="button"
                            className="text-link"
                            aria-label={`Remove ${artifact.title || "Evidence Artifact"}`}
                            onClick={() =>
                              set({
                                evidence: input.evidence.filter(item => item.id !== artifact.id)
                              })
                            }
                          >
                            <Trash size={16} />
                            Remove Artifact
                          </button>
                        </div>
                      </div>
                    </details>
                  ))}
                  <button
                    type="button"
                    className="button subtle"
                    disabled={input.evidence.length >= evidenceLimit}
                    onClick={() => addEvidence()}
                  >
                    <Plus size={17} />
                    Add Evidence Artifact
                  </button>
                  <BuiltWithEditor
                    value={input.builtWith || []}
                    onChange={builtWith => setInput(current => ({ ...current, builtWith }))}
                  />
                </>
              ) : step === 2 ? (
                <>
                  <Field
                    label="Next Milestone"
                    name="nextMilestone"
                    error={fieldErrors.nextMilestone}
                    required
                    hint="For example: implement keyboard navigation for the existing inventory screen, with a short usability check."
                  >
                    <textarea
                      value={input.nextMilestone}
                      rows={4}
                      onChange={e => set({ nextMilestone: e.target.value })}
                    />
                  </Field>
                  <Field label="Public Collaboration Expectations">
                    <textarea
                      rows={5}
                      value={input.expectations}
                      onChange={e => set({ expectations: e.target.value })}
                    />
                  </Field>
                  {recruiting || roles.length > 0 ? (
                    <>
                      <h3>
                        {"Shared Ownership & Access Terms"}
                      </h3>
                      <TermsEditor
                        principlesOnly={true}
                        value={{
                          ...input.terms,
                          deliverables: input.nextMilestone || input.terms.deliverables
                        }}
                        onChange={terms => set({ terms })}
                      />
                    </>
                  ) : (
                    <p className="small muted">
                      Ownership and access terms appear when you add an open role.
                    </p>
                  )}
                </>
              ) : step === 3 ? (
                <>
                  <MultiSelect
                    label="Engine or Stack"
                    name="stack"
                    error={fieldErrors.stack}
                    required
                    searchable
                    allowCustom
                    options={toolOptions}
                    value={input.stack}
                    onChange={stack => set({ stack })}
                  />

                  <Field label="Platforms" name="platforms" error={fieldErrors.platforms} required>
                    <input
                      value={input.platforms}
                      onChange={e => set({ platforms: e.target.value })}
                    />
                  </Field>
                  <Field label="AI Tools" name="aiTools" error={fieldErrors.aiTools} required>
                    <textarea
                      value={input.aiTools}
                      rows={3}
                      onChange={e => set({ aiTools: e.target.value })}
                    />
                  </Field>
                  <Field
                    label="AI and Contributor Responsibilities"
                    name="aiResponsibilities"
                    error={fieldErrors.aiResponsibilities}
                    required
                    hint="Who owns tasks? How is generated material identified?"
                  >
                    <textarea
                      rows={4}
                      value={input.aiResponsibilities}
                      onChange={e => set({ aiResponsibilities: e.target.value })}
                    />
                  </Field>
                  <Field
                    label="Human Review Process"
                    name="humanReview"
                    error={fieldErrors.humanReview}
                    required
                  >
                    <textarea
                      rows={4}
                      value={input.humanReview}
                      onChange={e => set({ humanReview: e.target.value })}
                    />
                  </Field>
                </>
              ) : step === 4 ? (
                <>
                  <div className="team-person panel">
                    <Avatar person={person} />
                    <div>
                      <h3>{person.name}</h3>
                      <Badge>Project owner · full management access</Badge>
                    </div>
                  </div>
                  {data.memberships
                    .filter(m => m.projectId === savedId && m.permission !== "owner")
                    .map(m => (
                      <div className="team-person panel" key={m.id}>
                        <Avatar person={data.profiles.find(p => p.id === m.profileId)} />
                        <div>
                          <h3>
                            {data.profiles.find(p => p.id === m.profileId)?.name ||
                              "Private Profile"}
                          </h3>
                          <p>{m.title}</p>
                          <Badge>Member</Badge>
                        </div>
                      </div>
                    ))}
                  <div className="info-box">
                    You can invite people to a specific open role once the project is publicly
                    recruiting. An invitation alone does not add a team member.
                  </div>
                </>
              ) : step === 5 ? (
                <>
                  {roles.map((r, i) => (
                    <div
                      className="panel role-editor"
                      key={r.id}
                      role="group"
                      aria-label={r.title || "Open Role"}
                    >
                      <div className="section-heading">
                        <h3>{r.title || "Open Role"}</h3>
                        <button
                          type="button"
                          className="icon-button"
                          aria-label={`Remove ${r.title || "Open Role"}`}
                          onClick={() => setRoles(roles.filter((_, n) => n !== i))}
                        >
                          <Trash size={18} />
                        </button>
                      </div>
                      <Field label="Role Title" required>
                        <input
                          value={r.title}
                          onChange={e =>
                            setRoles(
                              roles.map((x, n) => (n === i ? { ...x, title: e.target.value } : x))
                            )
                          }
                        />
                      </Field>
                      <DisciplineSelect
                          label="Disciplines"
                          value={roleDisciplines(r)}
                          onChange={disciplines =>
                            setRoles(
                              roles.map((x, n) =>
                                n === i
                                  ? {
                                      ...x,
                                      disciplines,
                                      discipline: disciplines[0] || ""
                                    }
                                  : x
                              )
                            )
                          }
                        />
                      <div className="form-row">
                        <Field label="Relationship">
                          <select
                            value={r.relationship}
                            onChange={e =>
                              setRoles(
                                roles.map((x, n) =>
                                  n === i
                                    ? {
                                        ...x,
                                        relationship: e.target.value as RoleInput["relationship"]
                                      }
                                    : x
                                )
                              )
                            }
                          >
                            {[
                              "cofounder",
                              "ongoing collaborator",
                              "contractor",
                              "scoped contributor"
                            ].map(s => (
                              <option value={s} key={s}>
                                {enumLabel(s)}
                              </option>
                            ))}
                          </select>
                        </Field>
                      </div>
                      <MultiSelect
                        label="Relevant Skills"
                        required
                        searchable
                        allowCustom
                        options={skillOptions}
                        value={r.skills}
                        onChange={skills =>
                          setRoles(roles.map((x, n) => (n === i ? { ...x, skills } : x)))
                        }
                      />
                      <Field label="Role Scope" required>
                        <textarea
                          rows={3}
                          value={r.description}
                          onChange={e =>
                            setRoles(
                              roles.map((x, n) =>
                                n === i ? { ...x, description: e.target.value } : x
                              )
                            )
                          }
                        />
                      </Field>
                      <Field label="Responsibilities" required>
                        <textarea
                          rows={3}
                          value={r.responsibilities}
                          onChange={e =>
                            setRoles(
                              roles.map((x, n) =>
                                n === i ? { ...x, responsibilities: e.target.value } : x
                              )
                            )
                          }
                        />
                      </Field>
                      <RoleTrialEditor
                        value={r.trial}
                        onChange={trial =>
                          setRoles(roles.map((x, n) => (n === i ? { ...x, trial } : x)))
                        }
                      />
                      <SuggestedPrepEditor
                        value={r.suggestedPrepIds || []}
                        onChange={suggestedPrepIds =>
                          setRoles(roles.map((x, n) => (n === i ? { ...x, suggestedPrepIds } : x)))
                        }
                      />
                      <details open={!(r.id && savedRoleIds.has(r.id))}>
                        <summary>Compensation</summary>
                        <CompensationEditor
                          value={r.compensation}
                          onChange={compensation =>
                            setRoles(roles.map((x, n) => (n === i ? { ...x, compensation } : x)))
                          }
                        />
                        <OpportunityEditor
                          value={r.opportunities}
                          onChange={opportunities =>
                            setRoles(roles.map((x, n) => (n === i ? { ...x, opportunities } : x)))
                          }
                        />
                      </details>
                      <details open={!(r.id && savedRoleIds.has(r.id))}>
                        <summary>Hours, Deliverables & Terms</summary>
                        <TermsEditor
                          ownershipDefaults={input.terms}
                          ownershipOverride={r.ownershipOverride}
                          onOverrideChange={ownershipOverride =>
                            setRoles(current =>
                              current.map((role, n) =>
                                n === i ? { ...role, ownershipOverride } : role
                              )
                            )
                          }
                          value={r.terms}
                          onChange={terms =>
                            setRoles(current =>
                              current.map((x, n) => (n === i ? { ...x, terms } : x))
                            )
                          }
                        />
                      </details>
                      <div className="form-row">
                        <Field label="Role Status">
                          <select
                            value={r.status}
                            onChange={e =>
                              setRoles(
                                roles.map((x, n) =>
                                  n === i
                                    ? {
                                        ...x,
                                        status: e.target.value as RoleInput["status"]
                                      }
                                    : x
                                )
                              )
                            }
                          >
                            <option value="open">Open</option>
                            <option value="closed">Closed</option>
                          </select>
                        </Field>
                        {input.recruitmentType !== "ongoing" && (
                          <Field label="Seats">
                            <input
                              type="number"
                              min={1}
                              max={20}
                              value={r.seats}
                              onChange={e =>
                                setRoles(
                                  roles.map((x, n) =>
                                    n === i ? { ...x, seats: Number(e.target.value) } : x
                                  )
                                )
                              }
                            />
                          </Field>
                        )}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="button subtle"
                    aria-expanded={choosingRole}
                    aria-controls="project-role-presets"
                    onClick={() => setChoosingRole(open => !open)}
                  >
                    <Plus size={17} />
                    Add Open Role
                  </button>
                  {choosingRole && (
                    <div
                      id="project-role-presets"
                      className="actions"
                      role="group"
                      aria-label="Start the Role From"
                    >
                      {ROLE_PRESETS.map(preset => (
                        <button
                          key={preset.id}
                          type="button"
                          className="button subtle"
                          onClick={() => addRole(preset.id)}
                        >
                          {preset.label}
                        </button>
                      ))}
                      <button type="button" className="text-link" onClick={() => addRole()}>
                        Start From Blank
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <Field label="Project Visibility">
                    <select
                      value={input.visibility}
                      onChange={e =>
                        set({
                          visibility: e.target.value as Project["visibility"]
                        })
                      }
                    >
                      <option value="public">Public</option>
                      <option value="private">Private Draft / Owner Only</option>
                    </select>
                  </Field>
                  <RecruitmentFields value={input} onChange={set} />
                  <section className="publication-checklist">
                    <h3>Recruitment Checklist</h3>
                    {missing.length ? (
                      <>
                        <ul>
                          {missing.map(m => (
                            <li key={m}>
                              {(
                                <button
                                  className="checklist-link"
                                  type="button"
                                  onClick={() => move(checklistDestination(m))}
                                >
                                  {m}
                                </button>
                              )}
                            </li>
                          ))}
                          {input.visibility !== "public" && <li>Public project visibility</li>}
                        </ul>
                      </>
                    ) : (
                      <div className="success-box">
                        <CheckCircle size={23} />
                        <span>
                          Required details are complete.
                          {input.visibility !== "public"
                            ? " Choose public visibility to publish."
                            : " Ready for your review."}
                        </span>
                      </div>
                    )}
                    <p className="small muted">
                      Evidence is supplied by the owner; it is not independently verified.
                    </p>
                  </section>
                  <details className="draft-preview" open>
                    <summary>Public Page Preview</summary>
                    <ProjectMedia project={model} />
                    <h2>{input.name || "Untitled Project"}</h2>
                    <p className="lede">{input.tagline || "Add a one-sentence pitch in Basics."}</p>
                    <p>{input.overview || "Your project overview will appear here."}</p>
                    <h3>Work You Can Inspect</h3>
                    {input.evidence
                      .filter(e => e.visibility === "public")
                      .map(e => (
                        <div className="evidence-card" key={e.id}>
                          <div>
                            <strong>{e.title || "Untitled evidence"}</strong>
                            <p>{e.description}</p>
                            <Badge>{enumLabel(e.kind)}</Badge>
                          </div>
                        </div>
                      ))}
                    {roles
                      .filter(r => r.status === "open")
                      .map(r => (
                        <div className="role-card" key={r.id}>
                          <div>
                            <h3>{r.title || "Untitled Role"}</h3>
                            <p>{r.description}</p>
                            <TermsSummary
                              compensation={r.compensation}
                              terms={r.terms}
                              opportunities={r.opportunities}
                            />
                          </div>
                        </div>
                      ))}
                  </details>
                </>
              )}
              <ErrorBox
                error={task.error}
                hideFields={task.error?.code === "CONFLICT" && !!task.error.fields.expectedRevision}
              />
            </fieldset>
          </form>
        </div>
      </div>
      <div className="editor-footer">
        <button
          type="button"
          className="button subtle"
          onClick={() => move(step - 1)}
          disabled={step === 0 || task.pending}
        >
          Previous
        </button>
        <span className="small muted" role="status">
          {dirty ? "Unsaved changes" : savedId ? "All changes saved" : "New draft"}
        </span>
        <div className="actions">
          <button
            form="foundry-project-editor"
            className="button"
            disabled={
              task.pending ||
              (step === 6 && (missing.length > 0 || input.visibility !== "public"))
            }
          >
            {controlLabel(
              step === 6 ? "Publish project" : "Save & Continue"
            )}
            <ArrowRight size={17} />
          </button>
        </div>
      </div>
      {preview && (
        <Modal title="Project Preview" onClose={() => setPreview(false)}>
          <div className="project-draft-preview">
            <ProjectMedia project={model} />
            <h2>{model.name || "Untitled Project"}</h2>
            <p className="lede">{model.tagline}</p>
            <p className="preserve-lines">{model.overview}</p>
            <h3>Next Milestone</h3>
            <p className="preserve-lines">{model.nextMilestone}</p>
            <h3>Public Evidence</h3>
            {model.evidence
              .filter(artifact => artifact.visibility === "public")
              .map(artifact => (
                <section key={artifact.id}>
                  <h4>{artifact.title}</h4>
                  <p>{artifact.description}</p>
                  <Badge>{enumLabel(artifact.kind)}</Badge>
                  {artifact.mediaId && (
                    <MediaLink mediaId={artifact.mediaId} label="Open Stored Attachment" />
                  )}
                </section>
              ))}
            {modeledRoles
              .filter(role => role.status === "open")
              .map(role => (
                <section key={role.id}>
                  <h3>{role.title || "Untitled Role"}</h3>
                  <p>{role.description}</p>
                </section>
              ))}
          </div>
        </Modal>
      )}
      {blocker.state === "blocked" && (
        <Modal title="Leave with Unsaved Changes?" onClose={() => blocker.reset?.()}>
          <p className="muted">Your latest edits have not been saved.</p>
          <div className="actions end">
            <button className="button subtle" onClick={() => blocker.reset?.()}>
              Keep Editing
            </button>
            <button className="button danger" onClick={() => blocker.proceed?.()}>
              Leave Without Saving
            </button>
          </div>
        </Modal>
      )}
    </PageFrame>
  );
}
