import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useParams, useSearchParams } from "react-router-dom";
import { mergeView, useRelatedData } from "../../app/data";
import { expansionServices, useExpansion } from "../../app/expansion";
import { useApp, usePerson, useTask } from "../../app/state";
import { useNavigate } from "../../components/ApplicationNavigation";
import { challengeFields, communityFields } from "../../components/CommunityFields";
import { recordPath } from "../../components/ExpansionUI";
import { useUpgradeDraft } from "../../components/MembershipTools";
import { useSellerFeeTerms } from "../../components/SellerNetPreview";
import { sellingRequirementsOf } from "../../components/SellingRequirements";
import { challengeFormErrors } from "../../domain/challenge-validation";
import type { CommunityInput, CommunityKind, CommunityMap } from "../../domain/expansion";
import { editorReturn, safeReturnPath } from "../../domain/live-ux";
import { ServiceError } from "../../domain/models";
import { resourceFormErrors, resourceServerErrors } from "../../domain/resource-validation";
import { readData } from "../../services/data";
import {
  buildInitialNewForm,
  filterVisibleFields,
  isPublicationRequired,
  stateKindFromEntry,
  textValue
} from "./helpers";

export function useCommunityEditor() {
  const { kind: rawKind, id = "new" } = useParams(),
    kind = rawKind as CommunityKind,
    person = usePerson()!,
    { data: base, resources: pageResources } = useApp(),
    [params] = useSearchParams(),
    navigate = useNavigate(),
    task = useTask();

  const entryType = kind === "sessions" && id === "new" ? stateKindFromEntry(params) : undefined;
  const editorIdentity = `${kind}:${id}${entryType ? `:${entryType}` : ""}`;
  const editorForm = useRef<HTMLFormElement>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [focusPath, setFocusPath] = useState("");
  const [publishing, setPublishing] = useState(false);
  const attempted = useRef<boolean | undefined>(undefined);

  useLayoutEffect(() => {
    if (!focusPath || task.pending) return;
    let path = focusPath,
      target: HTMLElement | null = null;
    while (path && !target) {
      target =
        editorForm.current?.querySelector<HTMLElement>(`[data-field="${CSS.escape(path)}"]`) ||
        null;
      path = path.includes(".") ? path.slice(0, path.lastIndexOf(".")) : "";
    }
    target ||=
      editorForm.current?.querySelector<HTMLElement>(".resource-error-summary,.error-box") || null;
    if (target) {
      for (
        let node: HTMLElement | null = target;
        node && node !== editorForm.current;
        node = node.parentElement
      )
        if (node instanceof HTMLDetailsElement) node.open = true;
      const control =
        target.querySelector<HTMLElement>('[role="textbox"][contenteditable="true"]') ||
        target.querySelector<HTMLElement>(
          '[aria-invalid="true"]:is(input,select,textarea,button),input:not([type="hidden"]):not(:disabled),select:not(:disabled),textarea:not(:disabled)'
        ) ||
        target.querySelector<HTMLElement>("button:not(:disabled)") ||
        target;
      if (control === target) control.tabIndex = -1;
      control.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center", behavior: "instant" });
    }
    setFocusPath("");
  }, [focusPath, task.pending, fieldErrors]);

  const formIdentity = useRef(editorIdentity);
  // First-save ID adoption updates formIdentity without starting a new editor session.
  const editorSession = useRef(0);
  const editRevision = useRef(0);
  const adoptingDraft = useRef<string | undefined>(undefined);
  const dirty = useRef(false),
    [form, setForm] = useState<Record<string, unknown>>(),
    [notice, setNotice] = useState("");

  useUpgradeDraft(
    `community:${kind}:${id}`,
    form,
    value => {
      if (value) {
        setForm(value);
        dirty.current = true;
      }
    },
    !!form
  );

  const challenge = kind === "sessions" && (id === "new" ? entryType : form?.kind) === "challenge";
  const definitions = useMemo(
    () => (challenge ? challengeFields : communityFields[kind] || []),
    [challenge, kind]
  );
  const materialEditor = kind === "resources" || challenge;
  // Resources, sessions and challenges are sold at the member's own fee; other kinds are not.
  const sellerTerms = useSellerFeeTerms(kind === "resources" || kind === "sessions");
  const formErrors = challenge ? challengeFormErrors : resourceFormErrors;

  const thumbnailUpload = useRef({
    record: editorIdentity,
    key: `resource-thumbnail:${crypto.randomUUID()}`
  });
  if (thumbnailUpload.current.record !== editorIdentity) {
    // A first save adopts the saved record without abandoning an inspecting upload.
    if (form?.id !== id) thumbnailUpload.current.key = `resource-thumbnail:${crypto.randomUUID()}`;
    thumbnailUpload.current.record = editorIdentity;
  }

  const [optionsPage, setOptionsPage] = useState(1);
  const optionsState = useExpansion(
    `data:options:community:${kind}:${challenge}:${form?.projectId || params.get("projectId") || ""}:${optionsPage}`,
    () =>
      readData("options", {
        collection: kind === "engagements" ? "accepted-offers" : "community",
        projectId: textValue(form?.projectId) || params.get("projectId") || undefined,
        page: optionsPage,
        pageSize: 20
      }),
    { enabled: !challenge }
  );
  const selectedPeople = useRelatedData({
    profileIds: [form?.buyerId, form?.sellerId, form?.subjectId, form?.mentorId]
      .filter(Boolean)
      .join(",")
  });
  const app = useMemo(
    () => mergeView(mergeView(base, optionsState.data), selectedPeople.data),
    [base, optionsState.data, selectedPeople.data]
  );
  const back = editorReturn(kind);
  const backPath = safeReturnPath(params.get("returnTo"), back.to);
  const editorPath = (recordId: string) =>
    `/workspace/editor/${kind}/${recordId}?returnTo=${encodeURIComponent(backPath)}`;

  const state = useExpansion(`editor:${kind}:${id}`, async () =>
    id === "new" ? undefined : expansionServices.community.get(kind, id, { purpose: "edit" })
  );
  const [resourcePage, setResourcePage] = useState(1);
  const resources = useExpansion(
    `editor-resources:${kind}:${challenge}:${resourcePage}`,
    () => expansionServices.community.list("resources", { page: resourcePage, pageSize: 20 }),
    {
      enabled: definitions.some(
        field =>
          ["resource", "resources"].includes(field.type || "") ||
          ["learningIds", "resourceIds"].includes(field.key)
      )
    }
  );
  const account = useExpansion("editor-account", () => expansionServices.commerce.account());
  const [relatedPages, setRelatedPages] = useState<Record<string, number>>({});
  const related = useExpansion(
    `editor-related:${kind}:${challenge}:${form?.projectId || ""}:${form?.targetKind || ""}:${JSON.stringify(relatedPages)}`,
    async () => {
      const kinds: CommunityKind[] =
        kind === "campaigns"
          ? [
              "inventory",
              ...(form?.targetKind === "product"
                ? ["products" as const]
                : form?.targetKind === "portfolio"
                  ? ["portfolios" as const]
                  : [])
            ]
          : kind === "wrapUps"
            ? ["contributions"]
            : kind === "sponsorships"
              ? ["sessions"]
              : [];
      const values = await Promise.all(
        kinds.map(k =>
          expansionServices.community.list(k, {
            mine: !["inventory", "contributions"].includes(k),
            page: relatedPages[k] || 1,
            pageSize: 20,
            ...(k === "contributions" ? { projectId: textValue(form?.projectId) } : {}),
            ...(kind === "sponsorships" && k === "sessions"
              ? { sessionGroup: "sessions" as const }
              : {})
          })
        )
      );
      return {
        records: Object.fromEntries(kinds.map((k, i) => [k, values[i].items])) as Partial<{
          [K in CommunityKind]: CommunityMap[K][];
        }>,
        pages: Object.fromEntries(
          kinds.map((k, i) => [
            k,
            { page: values[i].page, pageSize: values[i].pageSize, total: values[i].total }
          ])
        )
      };
    }
  );

  const clearTaskError = task.clearError;
  useEffect(() => {
    if (!communityFields[kind]) return;
    if (formIdentity.current !== editorIdentity) {
      formIdentity.current = editorIdentity;
      editorSession.current++;
      dirty.current = false;
      setFieldErrors({});
      setNotice("");
      clearTaskError();
      attempted.current = undefined;
    }
    if (dirty.current) return;
    if (id === "new") {
      const initial = buildInitialNewForm({
        kind,
        challenge,
        definitions,
        params,
        personId: person.id,
        personPortfolio: person.portfolio,
        projects: app.projects
      });
      setForm(initial);
      dirty.current = false;
    } else if (state.data && !dirty.current) {
      setForm({ ...state.data });
      dirty.current = false;
    }
  }, [
    kind,
    id,
    entryType,
    state.data,
    person.id,
    person.portfolio,
    app.projects,
    challenge,
    definitions,
    editorIdentity,
    params,
    clearTaskError
  ]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        (kind === "sessions" &&
          id === "new" &&
          stateKindFromEntry(new URLSearchParams(currentLocation.search)) !==
            stateKindFromEntry(new URLSearchParams(nextLocation.search)))) &&
      nextLocation.pathname !== adoptingDraft.current
  );

  const update = (key: string, value: unknown) => {
    editRevision.current++;
    dirty.current = true;
    setNotice("");
    if (materialEditor) task.clearError();
    setForm(v => {
      const next = { ...v };
      if (
        value === undefined ||
        (value === "" &&
          [
            "projectId",
            "roleId",
            "milestoneId",
            "resourceId",
            "mentorId",
            "portfolioId",
            "offerId",
            "sessionId",
            "taxCode"
          ].includes(key))
      )
        delete next[key];
      else next[key] = value;
      if (kind === "resources" && key === "imageMediaIds")
        next.thumbnailMediaId = (value as string[])[0] || "";
      if (materialEditor && key === "access") {
        if (value === "free") {
          next.price = { amount: 0, currency: "usd" };
          if (!challenge) next.plusIncluded = false;
        }
        if (!challenge && value === "plus") next.plusIncluded = true;
      }
      if (key === "roleId") {
        const role = app.roles.find(r => r.id === value);
        if (role) next.projectId = role.projectId;
      }
      if (key === "projectId") {
        delete next.milestoneId;
        delete next.roleId;
      }
      if (key === "projectId" && kind === "references")
        next.subjectId = app.projects.find(p => p.id === value)?.ownerId;
      if (key === "offerId" && kind === "engagements") {
        const offer = app.offers.find(o => o.id === value);
        if (offer) {
          next.projectId = offer.projectId;
          next.buyerId = offer.senderId;
          next.sellerId = offer.recipientId;
          next.offerRevision = offer.acceptedRevision;
          {
            const revision = offer.revisions.find(r => r.revision === offer.acceptedRevision);
            next.deliverables = revision?.terms.deliverables || "";
            next.reviewProcess = revision?.terms.review || "";
          }
        }
      }
      return next;
    });
    if (materialEditor)
      setFieldErrors(current => {
        const affected =
          kind === "resources" && key === "imageMediaIds"
            ? ["imageMediaIds", "thumbnailMediaId"]
            : challenge && key === "access"
              ? ["access", "price", "taxCode", "files"]
              : [key];
        const matches = (path: string) =>
          affected.some(field => path === field || path.startsWith(field + "."));
        const remaining = Object.fromEntries(
          Object.entries(current).filter(([path]) => !matches(path))
        );
        const corrected =
          attempted.current === undefined
            ? {}
            : formErrors(
                {
                  ...form,
                  [key]: value,
                  ...(kind === "resources" && key === "imageMediaIds"
                    ? { thumbnailMediaId: (value as string[])[0] || "" }
                    : {})
                },
                attempted.current
              );
        return {
          ...remaining,
          ...Object.fromEntries(Object.entries(corrected).filter(([path]) => matches(path)))
        };
      });
  };

  const ownedProjects = app.projects.filter(p => p.ownerId === person.id),
    projects = ["rolePlans", "wrapUps", "support"].includes(kind)
      ? ownedProjects
      : app.projects
          .filter(
            p =>
              p.ownerId === person.id ||
              app.memberships.some(m => m.projectId === p.id && m.profileId === person.id)
          )
          .filter(p => kind !== "references" || p.ownerId !== person.id);

  const save = async (publish = false) => {
    if (materialEditor) {
      attempted.current = publish;
      const errors = formErrors(form || {}, publish);
      setFieldErrors(errors);
      if (Object.keys(errors).length) {
        setFocusPath(Object.keys(errors)[0]);
        throw new ServiceError("VALIDATION", "Check the highlighted fields.", errors);
      }
    }
    const submittedRevision = editRevision.current,
      submitted = structuredClone(form || {});
    if (publish) setPublishing(true);
    let navigatingAway = false;
    try {
      const saved = await expansionServices.community.save(
        kind,
        submitted as CommunityInput<typeof kind>,
        textValue(form?.id) || (id === "new" ? undefined : id)
      );
      const changedDuringSave = editRevision.current !== submittedRevision;
      dirty.current = changedDuringSave;
      // Adopt server identity/revision while retaining edits and inspection completions
      // that arrived after this request began. They remain visibly unsaved.
      pageResources.get(`editor:${kind}:${saved.id}`).set(() => saved);
      setForm(current => {
        if (!changedDuringSave) return { ...saved };
        const merged: Record<string, unknown> = { ...saved };
        for (const key of new Set([...Object.keys(submitted), ...Object.keys(current || {})]))
          if (JSON.stringify(current?.[key]) !== JSON.stringify(submitted[key])) {
            if (current?.[key] === undefined) delete merged[key];
            else merged[key] = current[key];
          }
        return merged;
      });
      if (id === "new") formIdentity.current = `${kind}:${saved.id}`;
      setNotice(changedDuringSave ? "Draft saved. New changes are ready to save." : "Saved.");
      if (publish && !changedDuringSave) {
        const next = await expansionServices.community.action(kind, saved.id, "publish");
        if (editRevision.current === submittedRevision) {
          navigatingAway = true;
          navigate(recordPath(kind, next.id, challenge ? "challenge" : undefined));
        } else {
          dirty.current = true;
          setForm(current => ({
            ...current,
            id: next.id,
            state: next.state,
            revision: next.revision,
            updatedAt: next.updatedAt
          }));
          setNotice("Published. New changes are ready to save.");
          if (id === "new") {
            const destination = editorPath(saved.id);
            adoptingDraft.current = destination.split("?")[0];
            pageResources.position(`document:${destination}`, {
              x: window.scrollX,
              y: window.scrollY
            });
            navigate(destination, { replace: true });
          }
        }
      } else if (id === "new") {
        const destination = editorPath(saved.id);
        adoptingDraft.current = destination.split("?")[0];
        pageResources.position(`document:${destination}`, { x: window.scrollX, y: window.scrollY });
        navigate(destination, { replace: true });
      }
      return saved;
    } catch (error) {
      // Missing paid-selling requirements are a workflow, not field errors.
      if (sellingRequirementsOf(error)) throw error;
      if (materialEditor && error instanceof ServiceError && Object.keys(error.fields).length) {
        const errors = resourceServerErrors(error.fields);
        setFieldErrors(errors);
        setFocusPath(Object.keys(errors)[0]);
      } else if (materialEditor) setFocusPath("form");
      throw error;
    } finally {
      if (publish && !navigatingAway) setPublishing(false);
    }
  };

  const publicationRequired = (key: string) => isPublicationRequired(kind, challenge, form, key);
  const fields = filterVisibleFields(definitions, kind, challenge, form);

  return {
    kind,
    id,
    person,
    params,
    task,
    editorForm,
    fieldErrors,
    setFocusPath,
    publishing,
    editorSession,
    dirty,
    form,
    notice,
    challenge,
    definitions,
    materialEditor,
    sellerTerms,
    thumbnailUpload,
    optionsState,
    setOptionsPage,
    app,
    back,
    backPath,
    editorPath,
    state,
    resources,
    setResourcePage,
    account,
    related,
    setRelatedPages,
    blocker,
    update,
    ownedProjects,
    projects,
    save,
    publicationRequired,
    fields
  };
}

export type CommunityEditorController = ReturnType<typeof useCommunityEditor>;
