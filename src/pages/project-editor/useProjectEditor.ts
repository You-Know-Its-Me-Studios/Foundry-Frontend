import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useBeforeUnload, useBlocker, useParams, useSearchParams } from "react-router-dom";
import { trackWorkflow } from "../../app/siteActivity";
import { useApp, usePerson, useTask } from "../../app/state";
import { useNavigate } from "../../components/ApplicationNavigation";
import { useUpgradeDraft } from "../../components/MembershipTools";
import { categoryOptions } from "../../components/ProfileFeatures";
import { enumLabel } from "../../domain/labels";
import {
  blankRole,
  blankTerms,
  liveProjectDraft,
  presetRole,
  safeReturnPath,
  type RolePreset
} from "../../domain/live-ux";
import {
  ServiceError,
  type Evidence,
  type Project,
  type ProjectInput,
  type Role as ProjectRole,
  type RoleInput
} from "../../domain/models";
import { projectListingImageIds } from "../../domain/project-media";
import { defaultTerms, publicationChecklist } from "../../domain/validation";
import { readData } from "../../services/data";
import {
  blank,
  ensureDefaultOwnershipTerms,
  evidenceLimit,
  GUEST_GITHUB_IMPORT_DRAFT_KEY,
  isTechnicalNote,
  readGuestGithubImportDraft,
  resolvedAiUsage,
  STAGES,
  type PublishedNotice,
  type ReadinessItem
} from "./helpers";

export function useProjectEditor() {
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
  const readiness: ReadinessItem[] = [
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
  const [publishedNotice, setPublishedNotice] = useState<PublishedNotice | null>(null);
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

  const handleDraftDeleted = () => {
    allowLeave.current = true;
    navigate("/workspace/projects", { replace: true });
  };

  const handlePublish = () =>
    void task.run(
      () => save(true),
      recruiting ? "Project published and recruiting." : "Showcase published."
    );

  const technicalNotes = input.evidence.filter(isTechnicalNote);
  const links = input.evidence.filter(item => !item.mediaId && !isTechnicalNote(item));
  const clips = input.evidence.filter(item => Boolean(item.mediaId));
  const stageLabel =
    STAGES.find(([value]) => value === input.stage)?.[1] || enumLabel(input.stage);
  const categoryLabel = categoryOptions.find(option => option.value === input.categories[0])?.label;

  return {
    projectId,
    person,
    params,
    existing,
    savedId,
    saved,
    published,
    galleryUploadKey: galleryUploadKey.current,
    reloadConfirmation,
    setReloadConfirmation,
    preview,
    setPreview,
    task,
    input,
    setInput,
    roles,
    setRoles,
    dirty,
    blocker,
    set,
    recruiting,
    addRole,
    addEvidence,
    setEvidence,
    model,
    modeledRoles,
    missing,
    openRoles,
    aiUsage,
    readiness,
    publishing,
    publishedNotice,
    setPublishedNotice,
    save,
    reloadProject,
    handleDraftDeleted,
    handlePublish,
    technicalNotes,
    links,
    clips,
    stageLabel,
    categoryLabel
  };
}
