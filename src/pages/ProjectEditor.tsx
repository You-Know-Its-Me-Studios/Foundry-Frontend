import { ImportExistingProject } from "../member-tools/ImportProject";
import { useUpgradeDraft } from "../components/MembershipTools";
import { projectListingImageIds } from "../domain/project-media";
import { ListingImageManager } from "../components/ListingImages";
import { PageFrame } from "../components/PageFrame";
import "./foundry-workspace.css";
import "./foundry-creator.css";
import "../components/NextStepBar.css";
import { readData } from "../services/data";
import { skillOptions, toolOptions } from "../domain/profile-options";
import { DisciplineSelect } from "../components/CollaborationFields";
import { roleDisciplines, weeklySummary } from "../domain/collaboration";
import { enumLabel } from "../domain/labels";
import { ServiceError } from "../domain/models";
import { categoryOptions, OpportunityEditor } from "../components/ProfileFeatures";
import { MultiSelect } from "../components/ProfileMultiSelect";
import type { ProjectCategory } from "../domain/labels";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useBeforeUnload, useBlocker, useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { alloyPath } from "../domain/origins";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Clock, LinkSimple, Plus, Trash, X } from "@/components/icons";
import { LoadingIcon, PublishingOverlay } from "../components/loading/Loaders";
import { useApp, usePerson, useTask } from "../app/state";
import type { Evidence, Project, ProjectInput, RoleInput, Role as ProjectRole } from "../domain/models";
import { compensationLabel, defaultTerms, publicationChecklist } from "../domain/validation";
import {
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
import { CompensationEditor, TermsEditor } from "../components/TermsEditor";
import { trackWorkflow } from "../app/siteActivity";
import { BuiltWithEditor } from "../components/MarketTrust";
import { DeleteProjectDraft, canDeleteDraft } from "../components/DeleteProjectDraft";
import { AssetActionRail, AssetEditorShell } from "../components/AssetActionRail";
import {
  blankRole,
  blankTerms,
  presetRole,
  type RolePreset,
  liveProjectDraft,
  safeReturnPath
} from "../domain/live-ux";

const evidenceLimit = 30;
const GUEST_GITHUB_IMPORT_DRAFT_KEY = "foundry:guest-github-import-draft:v1";
const GUEST_GITHUB_IMPORT_TTL_MS = 24 * 60 * 60_000;

type GuestGithubImportDraft = {
  version: 1;
  savedAt?: string | number;
  name?: string;
  tagline?: string;
  overview?: string;
  repoUrl?: string;
  topics?: unknown;
  suggestedRoles?: unknown;
};

function readGuestGithubImportDraft(): { input: ProjectInput; roles: RoleInput[] } | null {
  try {
    const raw = window.localStorage.getItem(GUEST_GITHUB_IMPORT_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestGithubImportDraft>;
    if (!parsed || parsed.version !== 1) return null;
    if (parsed.savedAt !== undefined) {
      const savedMs =
        typeof parsed.savedAt === "number" ? parsed.savedAt : Date.parse(String(parsed.savedAt));
      if (Number.isFinite(savedMs) && Date.now() - savedMs > GUEST_GITHUB_IMPORT_TTL_MS) {
        return null;
      }
    }
    const base = liveProjectDraft(blank());
    const topics = Array.isArray(parsed.topics)
      ? parsed.topics
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map(item => item.trim().slice(0, 60))
          .slice(0, 12)
      : [];
    const repoUrl =
      typeof parsed.repoUrl === "string" && /^https?:\/\//i.test(parsed.repoUrl.trim())
        ? parsed.repoUrl.trim().slice(0, 2048)
        : "";
    const nextInput: ProjectInput = {
      ...base,
      name: typeof parsed.name === "string" ? parsed.name.trim().slice(0, 200) : base.name,
      tagline: typeof parsed.tagline === "string" ? parsed.tagline.trim().slice(0, 200) : base.tagline,
      overview:
        typeof parsed.overview === "string" ? parsed.overview.trim().slice(0, 12000) : base.overview,
      stack: topics.length ? topics : base.stack,
      evidence: repoUrl
        ? [
            {
              id: `evidence-${crypto.randomUUID()}`,
              title: "GitHub Repo",
              description: "Imported source link; ownership and rights are not verified.",
              kind: "technical / design work",
              visibility: "public",
              url: repoUrl
            }
          ]
        : base.evidence
    };
    const roles: RoleInput[] = Array.isArray(parsed.suggestedRoles)
      ? parsed.suggestedRoles
          .slice(0, 5)
          .map((item): RoleInput | null => {
            const title =
              typeof item === "string"
                ? item.trim()
                : item && typeof item === "object" && typeof (item as { title?: unknown }).title === "string"
                  ? (item as { title: string }).title.trim()
                  : "";
            if (!title) return null;
            const role = blankRole();
            const discipline =
              item &&
              typeof item === "object" &&
              typeof (item as { discipline?: unknown }).discipline === "string"
                ? (item as { discipline: string }).discipline.trim()
                : "";
            return {
              ...role,
              id: `role-${crypto.randomUUID()}`,
              title: title.slice(0, 120),
              ...(discipline ? { discipline: discipline.slice(0, 80), disciplines: [discipline.slice(0, 80)] } : {})
            };
          })
          .filter((role): role is RoleInput => role !== null)
      : [];
    return { input: nextInput, roles };
  } catch {
    return null;
  }
}
const blank = (): ProjectInput => ({
  name: "",
  categories: [],
  tagline: "",
  overview: "",
  category: "software",
  stage: "prototype",
  // A new project starts as a showcase that publishes from its basics. Turning recruiting on
  // requires the full checklist before anyone can apply.
  recruitment: "closed",
  applicationAccess: "open-applications",
  recruitmentType: "fixed",
  // The editor no longer asks for funding or early access; these stay valid defaults.
  earlyAccess: false,
  funding: "self-funded",
  status: "draft",
  visibility: "private",
  stack: [],
  platforms: "Web",
  cover: "",
  preview: "software",
  nextMilestone: "",
  aiUsage: "none",
  aiTools: "",
  aiResponsibilities: "",
  humanReview: "",
  expectations:
    "Weekly async updates, written deliverable reviews, and advance notice before scope changes.",
  evidence: [],
  terms: defaultTerms()
});
const isTechnicalNote = (item: Evidence) =>
  item.kind === "technical / design work" && !item.mediaId && item.url === undefined;
function resolvedAiUsage(
  value: Pick<ProjectInput, "aiUsage" | "aiTools">
): "none" | "assisted" | "generated" {
  if (value.aiUsage === "none" || value.aiUsage === "assisted" || value.aiUsage === "generated") {
    return value.aiUsage;
  }
  const tools = (value.aiTools || "").trim();
  if (!tools || /^(none|no ai|none used|n\/a)$/i.test(tools)) return "none";
  return "assisted";
}
function ensureDefaultOwnershipTerms(terms: ProjectInput["terms"]): ProjectInput["terms"] {
  const defaults = defaultTerms();
  return {
    ...terms,
    ownership: terms.ownership?.trim() ? terms.ownership : defaults.ownership,
    portfolioUse: terms.portfolioUse?.trim() ? terms.portfolioUse : defaults.portfolioUse,
    credit: terms.credit?.trim() ? terms.credit : defaults.credit,
    access: terms.access?.trim() ? terms.access : defaults.access,
    departure: terms.departure?.trim() ? terms.departure : defaults.departure,
    review: terms.review?.trim() ? terms.review : defaults.review,
    duration: terms.duration?.trim() ? terms.duration : defaults.duration,
    hours: terms.hours || defaults.hours
  };
}
/** The four stages the editor offers, mapped to the stored stage values. */
const STAGES: [Project["stage"], string][] = [
  ["prototype", "Prototype"],
  ["active development", "In Development"],
  ["open-beta", "Beta"],
  ["released", "Shipped"]
];
const STACK_CHOICES = ["TypeScript", "React", "Unity", "Unreal", "Godot", "Blender", "Figma", "Docker"];
const AI_TOOL_CHOICES = ["Claude Code", "Codex", "Cursor", "ChatGPT", "ComfyUI"];
const PLATFORM_CHOICES = ["Web", "Windows", "macOS", "Linux", "Mobile"];
const LINK_TYPES: [string, Evidence["kind"]][] = [
  ["GitHub Repo", "technical / design work"],
  ["Live Demo", "implemented interface"],
  ["Playable Build", "prototype"],
  ["Design Doc", "technical / design work"]
];
const REVIEW_RULES = [
  [
    "AI-assisted + Human Review",
    "AI tools may assist. A person reviews and tests every change before it is accepted."
  ],
  ["Human-Only Work", "No AI-generated work. Every contribution is made and reviewed by people."],
  [
    "Hive-Coding: Owner Approves",
    "Contributors and their coding agents propose changes. The project owner reviews and approves each one before it ships."
  ]
] as const;
const ROLE_PRESET_BUTTONS: [RolePreset, string][] = [
  ["unpaid", "+ Hobby / Unpaid"],
  ["revenue-share", "+ Rev-Share"],
  ["paid-contract", "+ Paid Contract"]
];
const toolNames = toolOptions.map(option => option.value);
const splitList = (value: string) =>
  value
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);

/** Toggle chips for a short list of common choices, plus an optional field for others. */
function ChipPicker({
  label,
  choices,
  value,
  onChange,
  required = false,
  other,
  name
}: {
  label: string;
  choices: { value: string; label: string }[];
  value: string[];
  onChange: (value: string[]) => void;
  required?: boolean;
  /** Suggestions for the "add another" field; omit to allow only the listed choices. */
  other?: string[];
  name?: string;
}) {
  const [draft, setDraft] = useState("");
  const listId = useRef(`chip-options-${crypto.randomUUID()}`).current;
  const extra = value.filter(item => !choices.some(choice => choice.value === item));
  const toggle = (item: string) =>
    onChange(value.includes(item) ? value.filter(v => v !== item) : [...value, item]);
  const add = () => {
    const next = draft.trim();
    if (next && !value.includes(next)) onChange([...value, next]);
    setDraft("");
  };
  return (
    <fieldset className="project-chip-picker" data-field={name}>
      <legend className="field-label">
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </legend>
      <div className="project-chips">
        {[...choices, ...extra.map(item => ({ value: item, label: item }))]
          .sort((a, b) =>
            a.label.localeCompare(b.label, undefined, { sensitivity: "base", numeric: true })
          )
          .map(choice => (
          <button
            key={choice.value}
            type="button"
            className="project-chip"
            aria-pressed={value.includes(choice.value)}
            onClick={() => toggle(choice.value)}
          >
            {choice.label}
          </button>
        ))}
      </div>
      {other && (
        <div className="project-chip-other">
          <input
            value={draft}
            list={listId}
            placeholder="Add another"
            aria-label={`Add another ${label}`}
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <datalist id={listId}>
            {other.map(item => (
              <option key={item} value={item} />
            ))}
          </datalist>
          <button type="button" className="button subtle small" onClick={add}>
            Add
          </button>
        </div>
      )}
    </fieldset>
  );
}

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
  const [params] = useSearchParams();
  const existing = data.projects.find(p => p.id === projectId);
  const [savedId, setSavedId] = useState(projectId);
  const saved = data.projects.find(p => p.id === savedId);
  const published = saved?.status === "published";
  const expectedRevision = useRef(existing?.editingRevision ?? 0);
  const galleryUploadKey = useRef(
    `project-images:${person.id}:${projectId || crypto.randomUUID()}`
  );
  const [reloadConfirmation, setReloadConfirmation] = useState(false);
  const [preview, setPreview] = useState(false);
  const task = useTask();
  const [initialGuestImport] = useState(() =>
    !existing && !projectId ? readGuestGithubImportDraft() : null
  );
  useEffect(() => {
    if (!initialGuestImport) return;
    try {
      window.localStorage.removeItem(GUEST_GITHUB_IMPORT_DRAFT_KEY);
    } catch {
      // Storage unavailable.
    }
  }, [initialGuestImport]);
  const [input, setInput] = useState<ProjectInput>(
    existing
      ? { ...structuredClone(existing), aiUsage: resolvedAiUsage(existing) }
      : initialGuestImport
        ? {
            ...structuredClone(initialGuestImport.input),
            aiUsage: "none",
            terms: ensureDefaultOwnershipTerms(initialGuestImport.input.terms)
          }
        : {
            ...liveProjectDraft(blank()),
            aiUsage: "none",
            terms: defaultTerms()
          }
  );
  const [roles, setRoles] = useState<RoleInput[]>(
    existing
      ? data.roles.filter(r => r.projectId === projectId).map(r => structuredClone(r))
      : initialGuestImport?.roles.length
        ? structuredClone(initialGuestImport.roles)
        : []
  );
  // Roles already saved start folded; new roles open.
  const [savedRoleIds] = useState(
    () =>
      new Set(
        data.roles.filter(r => r.projectId === projectId).flatMap(r => (r.id ? [r.id] : []))
      )
  );
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify({
      input: existing
        ? { ...structuredClone(existing), aiUsage: resolvedAiUsage(existing) }
        : { ...liveProjectDraft(blank()), aiUsage: "none", terms: defaultTerms() },
      roles: data.roles.filter(r => r.projectId === projectId).map(r => structuredClone(r))
    })
  );
  const allowLeave = useRef(false),
    alive = useRef(true),
    inputRevision = useRef(0);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    trackWorkflow("project-publish", "editor-open", "enter");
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
  const addRole = (preset?: RolePreset) => {
    const start = preset ? presetRole(preset) : undefined;
    const defaults = ensureDefaultOwnershipTerms(input.terms);
    setRoles(current => [
      ...current,
      {
        ...blankRole(),
        ...(start ? { relationship: start.relationship, compensation: start.compensation } : {}),
        id: `role-${crypto.randomUUID()}`,
        terms: {
          ...blankTerms(),
          ownership: defaults.ownership,
          portfolioUse: defaults.portfolioUse,
          credit: defaults.credit,
          access: defaults.access,
          departure: defaults.departure,
          review: defaults.review,
          duration: defaults.duration,
          hours: defaults.hours,
          weeklyCommitment: { min: 5, max: 10, flexible: true },
          ...(start?.terms || {}),
          deliverables: input.nextMilestone || "Deliverables for the agreed milestone."
        }
      }
    ]);
  };
  const addEvidence = (mediaId?: string, title = "") => {
    if (mediaId && input.evidence.some(artifact => artifact.mediaId === mediaId)) return;
    if (input.evidence.length >= evidenceLimit)
      throw new Error("Remove a link or clip before adding another. Your file remains in My Files.");
    const artifact: Evidence = {
      id: `evidence-${crypto.randomUUID()}`,
      title,
      kind: mediaId ? "walkthrough" : "technical / design work",
      description: "",
      visibility: "public",
      ...(mediaId ? { mediaId } : { url: "" })
    };
    inputRevision.current++;
    setInput(current => ({ ...current, evidence: [...current.evidence, artifact] }));
  };
  const setEvidence = (id: string, patch: Partial<Evidence>) =>
    set({ evidence: input.evidence.map(item => (item.id === id ? { ...item, ...patch } : item)) });
  /** The values sent to the server. Save Draft keeps a draft private and Publish makes it
   * public; No AI projects send empty AI fields while assisted/generated carry AI tools. */
  const prepare = (value: ProjectInput, publish: boolean): ProjectInput => {
    const aiUsage = resolvedAiUsage(value);
    const terms = ensureDefaultOwnershipTerms(value.terms);
    return {
      ...value,
      aiUsage,
      aiTools: aiUsage === "none" ? "" : value.aiTools,
      aiResponsibilities:
        aiUsage === "none"
          ? ""
          : value.aiResponsibilities.trim()
            ? value.aiResponsibilities
            : value.humanReview,
      humanReview: aiUsage === "none" ? "" : value.humanReview,
      visibility: published ? value.visibility : publish ? "public" : "private",
      terms: { ...terms, deliverables: value.nextMilestone || terms.deliverables }
    };
  };
  const model = {
    ...prepare(input, true),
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
  })) as ProjectRole[];
  // The same checks the server applies on publish: basics for a showcase, everything for recruiting.
  const missing = publicationChecklist(model, modeledRoles);
  const openRoles = roles.filter(role => role.status === "open");
  const aiUsage = resolvedAiUsage(input);
  const readiness = [
    { label: "Project Name", complete: input.name.trim().length >= 3 },
    { label: "Pitch", complete: input.tagline.trim().length >= 15 },
    { label: "Overview", complete: input.overview.trim().length >= 40 },
    {
      label: "Open Role Title",
      complete: openRoles.some(r => r.title.trim().length >= 3)
    },
    {
      label: "Compensation & Weekly Commitment",
      complete: openRoles.length > 0 && !missing.some(item => item.startsWith("Role "))
    },
    { label: "Category", complete: input.categories.length > 0 || !!input.legacyCategory }
  ];
  const [publishing, setPublishing] = useState(false);
  const [publishedNotice, setPublishedNotice] = useState<{
    id: string;
    name: string;
    recruiting: boolean;
  } | null>(null);
  const save = async (publish = false) => {
    const submittedRevision = inputRevision.current;
    if (publish && missing.length)
      throw new Error("Complete the missing items before publishing.");
    if (publish) setPublishing(true);
    let navigatingAway = false;
    try {
      const current = prepare(input, publish);
      const preparedRoles = roles.map(r => ({
        ...r,
        terms: ensureDefaultOwnershipTerms({
          ...current.terms,
          ...r.terms,
          ownership: r.terms.ownership?.trim() ? r.terms.ownership : current.terms.ownership,
          portfolioUse: r.terms.portfolioUse?.trim() ? r.terms.portfolioUse : current.terms.portfolioUse,
          credit: r.terms.credit?.trim() ? r.terms.credit : current.terms.credit,
          access: r.terms.access?.trim() ? r.terms.access : current.terms.access,
          departure: r.terms.departure?.trim() ? r.terms.departure : current.terms.departure,
          review: r.terms.review?.trim() ? r.terms.review : current.terms.review,
          duration: r.terms.duration?.trim() ? r.terms.duration : current.terms.duration
        })
      }));
      const p = await services.projects.save(
        current,
        preparedRoles,
        savedId,
        undefined,
        savedId ? expectedRevision.current : undefined
      );
      if (!alive.current) return p;
      expectedRevision.current = p.editingRevision ?? 0;
      setSavedId(p.id);
      const savedView = await readData("project", { targetId: p.id, collection: "edit" });
      if (savedView.session.profileId !== person.id)
        throw new ServiceError("PERMISSION", "Your account changed. Reopen the project from your workspace.");
      const savedProject = savedView.projects.find(project => project.id === p.id);
      if (!savedProject || (savedProject.editingRevision ?? 0) !== expectedRevision.current)
        throw new ServiceError(
          "CONFLICT",
          "The project changed again after saving. Your edits are still here, so reload the saved version before continuing."
        );
      const savedRoles = savedView.roles.filter(r => r.projectId === p.id);
      if (!alive.current) return p;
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
            "More changes happened while saving. Your edits are still here, so save once more before publishing."
          );
        await services.projects.publish(p.id);
        await refresh();
        if (!alive.current) return p;
        const returnTo = params.get("returnTo");
        if (returnTo) {
          allowLeave.current = true;
          navigatingAway = true;
          navigate(safeReturnPath(returnTo, `/projects/${p.id}`));
        } else {
          setPublishedNotice({ id: p.id, name: p.name, recruiting });
          if (!savedId) {
            allowLeave.current = true;
            navigate(`/projects/${p.id}/edit`, { replace: true });
            setTimeout(() => {
              allowLeave.current = false;
            }, 0);
          }
          window.scrollTo?.({ top: 0, behavior: "smooth" });
        }
      } else if (!savedId) {
        allowLeave.current = true;
        navigate(
          `/projects/${p.id}/edit${params.get("returnTo") ? `?returnTo=${encodeURIComponent(params.get("returnTo")!)}` : ""}`,
          { replace: true }
        );
        setTimeout(() => {
          allowLeave.current = false;
        }, 0);
      }
      return p;
    } finally {
      if (publish && !navigatingAway && alive.current) setPublishing(false);
    }
  };
  // A new project's private draft is created as soon as it has a name and its first media.
  const mediaCount =
    projectListingImageIds(input).length + input.evidence.filter(item => item.mediaId).length;
  const autoSaved = useRef(false);
  const autoSaveDraft = useEffectEvent(() => {
    if (savedId || autoSaved.current || !mediaCount || input.name.trim().length < 3 || task.pending)
      return;
    autoSaved.current = true;
    void task.run(() => save(), "Private draft created.");
  });
  useEffect(() => {
    autoSaveDraft();
  }, [mediaCount]);
  const reloadProject = () =>
    task.run(async () => {
      if (!savedId) return;
      const latest = await readData("project", { targetId: savedId, collection: "edit" });
      if (!alive.current) return;
      if (latest.session.profileId !== person.id)
        throw new ServiceError("PERMISSION", "Your account changed. Reopen the project from your workspace.");
      const project = latest.projects.find(item => item.id === savedId);
      if (!project || project.ownerId !== person.id)
        throw new ServiceError("PERMISSION", "This project is no longer available for you to edit.");
      const nextInput = structuredClone(project),
        nextRoles = latest.roles
          .filter(role => role.projectId === savedId)
          .map(role => structuredClone(role));
      expectedRevision.current = project.editingRevision ?? 0;
      setInput(nextInput);
      setRoles(nextRoles);
      setBaseline(JSON.stringify({ input: nextInput, roles: nextRoles }));
      setReloadConfirmation(false);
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
  const technicalNotes = input.evidence.filter(isTechnicalNote);
  const links = input.evidence.filter(item => !item.mediaId && !isTechnicalNote(item));
  const clips = input.evidence.filter(item => Boolean(item.mediaId));
  const stageLabel =
    STAGES.find(([value]) => value === input.stage)?.[1] || enumLabel(input.stage);
  const categoryLabel = categoryOptions.find(option => option.value === input.categories[0])?.label;
  const projectRail = (
    <AssetActionRail
      eyebrow="Project"
      ariaLabel="Project summary and actions"
      status={
        <Badge tone={published ? "active" : "warning"}>
          {published ? "Live" : "Private Draft"}
        </Badge>
      }
      statusNote={
        <span className="project-save-state" role="status">
          {dirty ? "Unsaved changes" : savedId ? "All changes saved" : "New draft"}
        </span>
      }
      summary={[
        { label: "Stage", value: stageLabel },
        { label: "Category", value: categoryLabel || "Not set" },
        {
          label: "Mode",
          value: recruiting
            ? `Recruiting · ${openRoles.length} ${openRoles.length === 1 ? "role" : "roles"}`
            : "Showcase"
        },
        {
          label: "Media",
          value: `${projectListingImageIds(input).length} images · ${links.length} links`
        }
      ]}
      readiness={
        <div>
          <p className="asset-rail-readiness-title" data-ready={!missing.length}>
            {missing.length ? (
              <Clock size={14} weight="bold" aria-hidden="true" />
            ) : (
              <Check size={14} weight="bold" aria-hidden="true" />
            )}
            {missing.length
              ? `${missing.length} ${missing.length === 1 ? "item" : "items"} left`
              : `Ready to publish ${recruiting ? "and recruit" : "showcase"}`}
          </p>
          {recruiting && (
            <ul className="asset-rail-checklist" aria-label="Recruiting Readiness">
              {readiness.map(item => (
                <li key={item.label} data-complete={item.complete}>
                  {item.complete ? (
                    <Check size={14} weight="bold" aria-hidden="true" />
                  ) : (
                    <Clock size={14} weight="bold" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                  <span className="sr-only">
                    {item.complete ? ", complete" : ", not complete"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {missing.length > 0 && (
            <p className="small muted" style={{ margin: "8px 0 0" }}>
              Missing: {missing.slice(0, 3).join("; ")}
              {missing.length > 3 && `; and ${missing.length - 3} more`}
            </p>
          )}
        </div>
      }
      actions={
        <>
          {!published && (
            <button
              type="button"
              className="button"
              disabled={task.pending || publishing || missing.length > 0}
              onClick={() =>
                void task.run(
                  () => save(true),
                  recruiting ? "Project published and recruiting." : "Showcase published."
                )
              }
            >
              {publishing ? (
                <>
                  <LoadingIcon size={16} />
                  Publishing…
                </>
              ) : recruiting ? (
                "Publish & Open Recruiting"
              ) : (
                "Publish Showcase"
              )}
            </button>
          )}
          <button
            form="foundry-project-editor"
            className={published ? "button" : "button subtle"}
            disabled={task.pending || publishing}
          >
            {task.pending && !publishing && <LoadingIcon size={16} />}
            {task.pending && !publishing ? "Saving…" : published ? "Save Changes" : "Keep Private"}
          </button>
          <button
            className="button subtle"
            type="button"
            onClick={() => setPreview(true)}
          >
            Preview as an Applicant
          </button>
        </>
      }
      footerActions={
        saved && canDeleteDraft(saved) ? (
          <DeleteProjectDraft
            project={saved}
            onDeleted={() => {
              allowLeave.current = true;
              navigate("/workspace/projects", { replace: true });
            }}
          />
        ) : undefined
      }
      below={
        <details className="asset-rail-card project-preview-drawer">
          <summary className="asset-rail-eyebrow">Live Card Preview</summary>
          <article className="browse-card project-card-preview">
            <ProjectMedia project={model} retryable={false} />
            <h3>{input.name || "Your Project Name"}</h3>
            <p className="browse-card-description">
              {input.tagline || "Your one-sentence pitch appears here."}
            </p>
            <p className="browse-card-footer">
              {[
                stageLabel,
                categoryLabel,
                recruiting && openRoles.length
                  ? `${openRoles.length} Open ${openRoles.length === 1 ? "Role" : "Roles"}`
                  : "Not Recruiting"
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </article>
        </details>
      }
    />
  );
  return (
    <PageFrame className="foundry-page project-editor-page">
      {reloadConfirmation && (
        <Modal title="Reload the Saved Project?" onClose={() => setReloadConfirmation(false)}>
          <p>
            This replaces your unsaved project and role edits with the last saved version.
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
              Reload Saved Project
            </button>
          </div>
        </Modal>
      )}
      <Link className="back-link" to="/workspace/projects">
        <ArrowLeft size={16} aria-hidden="true" />
        Projects
      </Link>
      <PageHead
        variant="operational"
        title={savedId ? input.name || "Edit Project" : "New Project"}
        body={savedId ? undefined : "Draft your showcase or open collaborative roles."}
      />
      {publishedNotice && (
        <section className="next-step-bar" role="status" aria-label="Project published next steps">
          <div className="next-step-bar-head">
            <div className="next-step-bar-copy">
              <span className="next-step-bar-eyebrow">Published</span>
              <h2 className="next-step-bar-title">
                {publishedNotice.recruiting
                  ? "Your project is live and recruiting"
                  : "Your project showcase is live"}
              </h2>
              <p className="next-step-bar-body">
                Launch a linked Team Hub in Alloy for team rooms, Kanban, and Workbench, or share on
                Pulse.
              </p>
            </div>
            <button
              type="button"
              className="next-step-bar-dismiss"
              aria-label="Dismiss next steps"
              onClick={() => setPublishedNotice(null)}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="next-step-bar-actions">
            <Link
              className="button small"
              to={alloyPath(
                `/alloy/communities/new?projectId=${encodeURIComponent(publishedNotice.id)}&name=${encodeURIComponent(publishedNotice.name)}`
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Launch Team Hub
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link
              className="button subtle small"
              to={alloyPath("/alloy/pulse")}
              target="_blank"
              rel="noopener noreferrer"
            >
              Share on Pulse
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
            <Link className="button subtle small" to={`/projects/${publishedNotice.id}`}>
              View Project Page
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </section>
      )}
      {task.error instanceof ServiceError && task.error.code === "CONFLICT" && (
        <section className="info-box">
          <p>
            Your edits are still here. Reload the saved project to get the latest version.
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
      <AssetEditorShell rail={projectRail}>
        <form
          id="foundry-project-editor"
          className="project-editor-form"
          noValidate
          onSubmit={e => {
            e.preventDefault();
            void task.run(() => save(), published ? "Changes saved." : "Draft saved.");
          }}
        >
          <div className="project-import-strip">
            <LinkSimple size={18} aria-hidden="true" />
            <p>
              <strong>Import from GitHub.</strong> Fill in the name, pitch, overview and links from a
              public README or pasted Markdown.
            </p>
            <ImportExistingProject
              initiallyOpen={params.get("import") === "1"}
              create={async imported => {
                set({
                  name: imported.name.slice(0, 80),
                  tagline: imported.tagline,
                  overview: imported.overview,
                  evidence: [
                    ...input.evidence,
                    ...[
                      ...(imported.source
                        ? [{ title: "GitHub Repo", url: imported.source }]
                        : []),
                      ...imported.links
                    ]
                      .filter(link => !input.evidence.some(item => item.url === link.url))
                      .slice(0, Math.max(0, evidenceLimit - input.evidence.length))
                      .map(link => ({
                        id: `evidence-${crypto.randomUUID()}`,
                        title: link.title,
                        description: "Imported source link; ownership and rights are not verified.",
                        kind: "technical / design work" as const,
                        visibility: "public" as const,
                        url: link.url
                      }))
                  ]
                });
              }}
            />
          </div>
          <fieldset disabled={task.pending} className="project-editor-fields">
            {!existing && !savedId && (
              <section className="project-editor-section" aria-label="Starter structure templates">
                <h2>Start From a Structure</h2>
                <p className="small muted">
                  Pick a starter template to pre-fill basic fields, or start blank.
                </p>
                <div className="project-option-cards">
                  <button
                    type="button"
                    className="project-option-card"
                    onClick={() =>
                      set({
                        category: "game",
                        stage: "prototype",
                        platforms: input.platforms || "Web / PC",
                        nextMilestone:
                          input.nextMilestone ||
                          "Playable vertical slice with core loop, controls, and test build."
                      })
                    }
                  >
                    <strong>Game feature</strong>
                    <span>Playable vertical slice with core loop, controls, and test build.</span>
                  </button>
                  <button
                    type="button"
                    className="project-option-card"
                    onClick={() =>
                      set({
                        category: "software",
                        stage: "active development",
                        platforms: input.platforms || "Web / CLI",
                        nextMilestone:
                          input.nextMilestone ||
                          "Working end-to-end milestone with test suite and usage notes."
                      })
                    }
                  >
                    <strong>Software milestone</strong>
                    <span>Working end-to-end milestone with test suite and usage notes.</span>
                  </button>
                  <button
                    type="button"
                    className="project-option-card"
                    onClick={() =>
                      set({
                        name: "",
                        tagline: "",
                        overview: "",
                        nextMilestone: ""
                      })
                    }
                  >
                    <strong>Start blank</strong>
                  </button>
                </div>
              </section>
            )}
            <section className="project-editor-section">
              <h2>What Are You Building?</h2>
              <div className="form-row">
                <Field label="Project Name" name="name" required>
                  <input
                    value={input.name}
                    onChange={e => set({ name: e.target.value })}
                    maxLength={80}
                    placeholder="Your project’s name"
                  />
                </Field>
                <Field label="Stage">
                  <select
                    value={input.stage}
                    onChange={e => set({ stage: e.target.value as Project["stage"] })}
                  >
                    {!STAGES.some(([value]) => value === input.stage) && (
                      <option value={input.stage}>{enumLabel(input.stage)}</option>
                    )}
                    {STAGES.map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field
                label="One-Sentence Pitch"
                name="tagline"
                required
                hint="For example: an offline field notebook for environmental researchers."
              >
                <input
                  value={input.tagline}
                  onChange={e => set({ tagline: e.target.value })}
                  maxLength={200}
                />
              </Field>
              <ChipPicker
                label="Category"
                name="categories"
                required
                choices={categoryOptions}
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
              <Field
                label="Overview"
                name="overview"
                required={recruiting}
                hint={
                  recruiting
                    ? "At least 40 characters: what you are building and what a collaborator would work on."
                    : "Optional for a showcase."
                }
              >
                <textarea
                  value={input.overview}
                  onChange={e => set({ overview: e.target.value })}
                  rows={5}
                />
              </Field>
              <div className="project-media-row">
                <div className="project-media-panel">
                  <h3>Cover & Demo Media</h3>
                  <p className="small muted">
                    The first image is the card cover (16:10). Add a short MP4 or WebM clip to show
                    it working.
                  </p>
                  {/* The private draft is created with the first media, which needs a name. */}
                  {!savedId && input.name.trim().length < 3 && (
                    <p className="info-box" role="status">
                      Enter a project name (3+ characters) before uploading media.
                    </p>
                  )}
                  <ListingImageManager
                    ids={projectListingImageIds(input)}
                    destinationKey={galleryUploadKey.current}
                    onChange={imageMediaIds => set({ imageMediaIds })}
                  />
                  <UploadField
                    label="Demo Clip"
                    actionLabel="Upload Clip"
                    existingLabel="From My Files"
                    videoOnly
                    single
                    destinationKey={`${galleryUploadKey.current}:video`}
                    onStored={addEvidence}
                  />
                  {clips.map(clip => (
                    <div className="project-clip" key={clip.id}>
                      <MediaLink mediaId={clip.mediaId!} label={clip.title || "Demo Clip"} />
                      <button
                        type="button"
                        className="text-link"
                        onClick={() =>
                          set({ evidence: input.evidence.filter(item => item.id !== clip.id) })
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <div className="project-links-panel">
                  <h3>Project Links</h3>
                  {links.map(link => (
                    <div className="project-link-row" key={link.id}>
                      <select
                        aria-label="Link Type"
                        value={link.title}
                        onChange={e =>
                          setEvidence(link.id, {
                            title: e.target.value,
                            kind:
                              LINK_TYPES.find(([label]) => label === e.target.value)?.[1] ||
                              link.kind
                          })
                        }
                      >
                        {!LINK_TYPES.some(([label]) => label === link.title) && (
                          <option value={link.title}>{link.title || "Link"}</option>
                        )}
                        {LINK_TYPES.map(([label]) => (
                          <option key={label} value={label}>
                            {label}
                          </option>
                        ))}
                      </select>
                      <input
                        aria-label={`${link.title || "Link"} URL`}
                        value={link.url || ""}
                        placeholder="https://…"
                        onChange={e => setEvidence(link.id, { url: e.target.value })}
                      />
                      <button
                        type="button"
                        className="icon-button"
                        aria-label={`Remove ${link.title || "Link"}`}
                        onClick={() =>
                          set({ evidence: input.evidence.filter(item => item.id !== link.id) })
                        }
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                  ))}
                  <div className="actions">
                    <button
                      type="button"
                      className="button subtle small"
                      disabled={input.evidence.length >= evidenceLimit}
                      onClick={() => addEvidence(undefined, "GitHub Repo")}
                    >
                      <Plus size={15} /> Add Link
                    </button>
                    <button
                      type="button"
                      className="button subtle small"
                      disabled={input.evidence.length >= evidenceLimit}
                      onClick={() =>
                        set({
                          evidence: [
                            ...input.evidence,
                            {
                              id: `evidence-${crypto.randomUUID()}`,
                              title: "Technical Note",
                              description: "",
                              kind: "technical / design work",
                              visibility: "public"
                            }
                          ]
                        })
                      }
                    >
                      <Plus size={15} /> Write a Technical Note
                    </button>
                  </div>
                  {technicalNotes.map(note => (
                      <div className="project-technical-note" key={note.id}>
                        <Field
                          label="Technical Note (Public)"
                          hint="At least 40 characters describing architecture, current progress, or what an applicant can inspect."
                        >
                          <textarea
                            rows={4}
                            value={note.description}
                            placeholder="Describe what already works, key technical decisions, and how a collaborator will test their contribution…"
                            onChange={e => setEvidence(note.id, { description: e.target.value })}
                          />
                        </Field>
                        <button
                          type="button"
                          className="text-link small"
                          onClick={() =>
                            set({ evidence: input.evidence.filter(item => item.id !== note.id) })
                          }
                        >
                          Remove note
                        </button>
                      </div>
                    ))}
                </div>
              </div>
              <BuiltWithEditor
                value={input.builtWith || []}
                onChange={builtWith => setInput(current => ({ ...current, builtWith }))}
              />
            </section>
            <section className="project-editor-section">
              <h2>Stack, Platforms &amp; AI Disclosure</h2>
              <ChipPicker
                label="Tech Stack / Engine"
                name="stack"
                required={recruiting}
                choices={STACK_CHOICES.map(item => ({ value: item, label: item }))}
                other={toolNames}
                value={input.stack}
                onChange={stack => set({ stack })}
              />
              <ChipPicker
                label="Platforms"
                name="platforms"
                required={recruiting}
                choices={PLATFORM_CHOICES.map(item => ({ value: item, label: item }))}
                value={splitList(input.platforms)}
                onChange={platforms => set({ platforms: platforms.join(", ") })}
              />
              <fieldset className="project-access-choice" data-field="aiUsage">
                <legend className="field-label">
                  AI Disclosure{recruiting && <span aria-hidden="true"> *</span>}
                </legend>
                <div className="project-option-cards" role="radiogroup" aria-label="AI Disclosure">
                  {(
                    [
                      ["none", "No AI", "Human-made work. No AI tools or prompts required."],
                      ["assisted", "AI-Assisted", "People create and review; AI tools help with drafts or tasks."],
                      ["generated", "AI-Generated", "Substantial code, art, or media is generated with AI tools."]
                    ] as const
                  ).map(([choice, title, desc]) => (
                    <label
                      key={choice}
                      className="project-option-card"
                      data-selected={aiUsage === choice || undefined}
                    >
                      <input
                        type="radio"
                        name="project-ai-usage"
                        checked={aiUsage === choice}
                        onChange={() =>
                          set(
                            choice === "none"
                              ? { aiUsage: "none", aiTools: "", aiResponsibilities: "", humanReview: "" }
                              : { aiUsage: choice }
                          )
                        }
                      />
                      <strong>{title}</strong>
                      <span>{desc}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {aiUsage !== "none" && (
                <>
                  <ChipPicker
                    label="AI Tools Used"
                    name="aiTools"
                    required={recruiting}
                    choices={AI_TOOL_CHOICES.map(item => ({ value: item, label: item }))}
                    other={toolNames}
                    value={splitList(input.aiTools).filter(t => !/^none$/i.test(t))}
                    onChange={tools => set({ aiTools: tools.join(", ") })}
                  />
                  <Field
                    label="Human Review Rule (Optional)"
                    name="humanReview"
                    hint="Optional note on how AI-assisted contributions are reviewed."
                  >
                    <div
                      className="project-option-cards is-stacked"
                      role="group"
                      aria-label="Review Rule Presets"
                    >
                      {REVIEW_RULES.filter(([label]) => label !== "Human-Only Work").map(([label, text]) => (
                        <button
                          key={label}
                          type="button"
                          className="project-option-card"
                          aria-pressed={input.humanReview === text}
                          onClick={() => set({ humanReview: text })}
                        >
                          <strong>{label}</strong>
                          <span>{text}</span>
                        </button>
                      ))}
                    </div>
                    <input
                      value={input.humanReview}
                      aria-label="Human Review Rule"
                      maxLength={500}
                      placeholder="Optional: explain how changes are reviewed before shipping"
                      onChange={e => set({ humanReview: e.target.value })}
                    />
                  </Field>
                </>
              )}
            </section>
            <section className="project-editor-section">
              <div className="project-section-heading">
                <h2>Looking for Collaborators?</h2>
                <div className="project-mode-toggle" role="radiogroup" aria-label="Project Mode">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!recruiting}
                    onClick={() => set({ recruitment: "closed" })}
                  >
                    Showcase Only
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={recruiting}
                    onClick={() =>
                      set({
                        recruitment: "active",
                        terms: ensureDefaultOwnershipTerms(input.terms)
                      })
                    }
                  >
                    Recruiting
                  </button>
                </div>
              </div>
              {!recruiting ? (
                <p className="small muted">
                  Your project appears as a showcase. Switch to Recruiting when you want people to
                  apply.
                </p>
              ) : (
                <>
                  <fieldset className="project-access-choice">
                    <legend className="field-label">Who Can Join</legend>
                    <label className="checkbox-label">
                      <input
                        type="radio"
                        name="applicationAccess"
                        checked={input.applicationAccess !== "invite-only"}
                        onChange={() => set({ applicationAccess: "open-applications" })}
                      />
                      Accepting Applications
                    </label>
                    <label className="checkbox-label">
                      <input
                        type="radio"
                        name="applicationAccess"
                        checked={input.applicationAccess === "invite-only"}
                        onChange={() => set({ applicationAccess: "invite-only" })}
                      />
                      Invite Only
                    </label>
                  </fieldset>
                  <div className="project-roles" data-field="roles">
                    <h3>
                      Open Roles <span aria-hidden="true">*</span>
                    </h3>
                    <div className="actions" role="group" aria-label="Add an Open Role">
                      {ROLE_PRESET_BUTTONS.map(([preset, label]) => (
                        <button
                          key={preset}
                          type="button"
                          className="button subtle small"
                          onClick={() => addRole(preset)}
                        >
                          {label}
                        </button>
                      ))}
                      <button type="button" className="button subtle small" onClick={() => addRole()}>
                        <Plus size={18} aria-hidden="true" />
                        Start From Blank
                      </button>
                    </div>
                    {roles.map((r, i) => (
                      <details
                        className="project-role-card"
                        key={r.id}
                        open={!(r.id && savedRoleIds.has(r.id))}
                      >
                        <summary>
                          <span>{r.title || "Open Role"}</span>
                          <span className="small muted">
                            {r.compensation.kinds.map(enumLabel).join(", ") || "Compensation not set"}
                          </span>
                        </summary>
                        <div className="project-role-fields">
                          <Field label="Role Title" required>
                            <input
                              value={r.title}
                              placeholder="e.g., Gameplay Programmer or 3D Environment Artist"
                              onChange={e =>
                                setRoles(
                                  roles.map((x, n) => (n === i ? { ...x, title: e.target.value } : x))
                                )
                              }
                            />
                          </Field>
                          <CompensationEditor
                            value={r.compensation}
                            onChange={compensation =>
                              setRoles(roles.map((x, n) => (n === i ? { ...x, compensation } : x)))
                            }
                          />
                          <TermsEditor
                            full={false}
                            value={r.terms}
                            onChange={terms =>
                              setRoles(current =>
                                current.map((x, n) => (n === i ? { ...x, terms } : x))
                              )
                            }
                          />
                          <details className="project-role-advanced">
                            <summary>
                              Optional Role Details (Disciplines, Scope, Deliverables, Seats &amp; Custom Terms)
                            </summary>
                            <div className="project-role-fields" style={{ marginTop: 12 }}>
                              <DisciplineSelect
                                label="Disciplines"
                                collapsible={false}
                                value={roleDisciplines(r)}
                                onChange={disciplines =>
                                  setRoles(
                                    roles.map((x, n) =>
                                      n === i ? { ...x, disciplines, discipline: disciplines[0] || "" } : x
                                    )
                                  )
                                }
                              />
                              <MultiSelect
                                label="Relevant Skills"
                                collapsible={false}
                                searchable
                                allowCustom
                                options={skillOptions}
                                value={r.skills}
                                onChange={skills =>
                                  setRoles(roles.map((x, n) => (n === i ? { ...x, skills } : x)))
                                }
                              />
                              <Field label="Role Scope">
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
                              <Field label="Responsibilities">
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
                              <Field label="Expected Duration">
                                <input
                                  value={r.terms.duration}
                                  placeholder="e.g., 6 weeks"
                                  onChange={e =>
                                    setRoles(current =>
                                      current.map((x, n) =>
                                        n === i ? { ...x, terms: { ...x.terms, duration: e.target.value } } : x
                                      )
                                    )
                                  }
                                />
                              </Field>
                              <Field label="Deliverables">
                                <textarea
                                  rows={2}
                                  value={r.terms.deliverables}
                                  onChange={e =>
                                    setRoles(current =>
                                      current.map((x, n) =>
                                        n === i ? { ...x, terms: { ...x.terms, deliverables: e.target.value } } : x
                                      )
                                    )
                                  }
                                />
                              </Field>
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
                              <OpportunityEditor
                                value={r.opportunities}
                                onChange={opportunities =>
                                  setRoles(roles.map((x, n) => (n === i ? { ...x, opportunities } : x)))
                                }
                              />
                              <TermsEditor
                                principlesOnly={true}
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
                              <div className="form-row">
                                <Field label="Role Status">
                                  <select
                                    value={r.status}
                                    onChange={e =>
                                      setRoles(
                                        roles.map((x, n) =>
                                          n === i
                                            ? { ...x, status: e.target.value as RoleInput["status"] }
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
                          </details>
                          <button
                            type="button"
                            className="text-link"
                            onClick={() => setRoles(roles.filter((_, n) => n !== i))}
                          >
                            <Trash size={16} /> Remove Role
                          </button>
                        </div>
                      </details>
                    ))}
                  </div>
                  <Field
                    label="Next Milestone (Optional)"
                    name="nextMilestone"
                    hint="For example: implement keyboard navigation for the inventory screen."
                  >
                    <textarea
                      value={input.nextMilestone}
                      rows={3}
                      onChange={e => set({ nextMilestone: e.target.value })}
                    />
                  </Field>
                  <details className="project-shared-terms">
                    <summary>IP, Ownership &amp; Departure Terms (Quiet Project Defaults)</summary>
                    <TermsEditor
                      principlesOnly={true}
                      value={{
                        ...input.terms,
                        deliverables: input.nextMilestone || input.terms.deliverables
                      }}
                      onChange={terms => set({ terms })}
                    />
                  </details>
                </>
              )}
            </section>
            <ErrorBox
              error={task.error}
              hideFields={task.error?.code === "CONFLICT" && !!task.error.fields.expectedRevision}
            />
          </fieldset>
        </form>
      </AssetEditorShell>
      {preview && (
        <Modal title="Applicant Preview" onClose={() => setPreview(false)}>
          <div className="project-draft-preview">
            <p className="info-box" role="status">
              Private preview (only visible to you). This is what applicants will see.
            </p>
            <ProjectMedia project={model} />
            <h2>{model.name || "Untitled Project"}</h2>
            <p className="lede">{model.tagline}</p>
            <p className="preserve-lines">{model.overview}</p>
            {recruiting && (
              <>
                <h3>Next Milestone</h3>
                <p className="preserve-lines">{model.nextMilestone}</p>
              </>
            )}
            <h3>Applicant-Inspectable Evidence</h3>
            {model.evidence.filter(item => item.kind !== "cover").length === 0 ? (
              <p className="small muted">
                No optional work samples added yet. You can add a technical note, demo clip, or
                public link if you want applicants to inspect more.
              </p>
            ) : (
              <ul>
                {model.evidence
                  .filter(item => item.kind !== "cover")
                  .map(item => (
                    <li key={item.id}>
                      <strong>{item.title || "Untitled evidence"}</strong>
                      {item.visibility !== "public" ? (
                        <p className="small">
                          Team-only. Set this to public or pick another item for applicants to see.
                        </p>
                      ) : item.url ? (
                        <p className="small">
                          Public link:{" "}
                          <a href={item.url} target="_blank" rel="noopener noreferrer">
                            {item.url}
                          </a>
                        </p>
                      ) : item.description ? (
                        <p className="small preserve-lines">{item.description}</p>
                      ) : (
                        <p className="small muted">Public media attachment</p>
                      )}
                    </li>
                  ))}
              </ul>
            )}
            {recruiting &&
              modeledRoles
                .filter(role => role.status === "open")
                .map(role => (
                  <section key={role.id}>
                    <h3>{role.title || "Untitled Role"}</h3>
                    <p>{role.description}</p>
                    <p className="small muted">
                      Commitment: {weeklySummary(role.terms) || "Flexible"} · Compensation: {compensationLabel(role.compensation) || "Not specified"}
                    </p>
                  </section>
                ))}
            <div className="actions">
              <button
                type="button"
                className="button subtle"
                onClick={() => setPreview(false)}
              >
                Keep Private
              </button>
              {!published && (
                <button
                  type="button"
                  className="button"
                  disabled={task.pending || publishing || missing.length > 0}
                  onClick={() => {
                    setPreview(false);
                    void task.run(
                      () => save(true),
                      recruiting ? "Project published and recruiting." : "Showcase published."
                    );
                  }}
                >
                  {publishing ? (
                    <>
                      <LoadingIcon size={16} />
                      Publishing…
                    </>
                  ) : missing.length > 0 ? (
                    "Review for Publication"
                  ) : (
                    "Publish Now"
                  )}
                </button>
              )}
            </div>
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
      <PublishingOverlay active={publishing} label="Publishing project…" />
    </PageFrame>
  );
}
