import { FeatureGate, TemplateControls, useUpgradeDraft } from "../components/MembershipTools";
import {
  ListingImageManager,
  listingImageIds,
  uploadBatchPosition
} from "../components/ListingImages";
import { FoundryRichTextEditor } from "../components/FoundryRichTextEditor";
import { FoundryRichText } from "../components/FoundryRichText";
import { RESOURCE_LICENSES } from "../domain/resource-licenses";
import { ResourceLicense } from "../components/ResourceLicense";
import { challengeFormErrors } from "../domain/challenge-validation";
import { resourceFormErrors, resourceServerErrors } from "../domain/resource-validation";
import { ServiceError } from "../domain/models";
import { PersonSelect } from "../components/PersonSelect";
import { PageNavigation } from "../components/PageNavigation";
import { mergeView, useRelatedData } from "../app/data";
import { readData } from "../services/data";
import { editorGuidance, resourceHints } from "../domain/editor-guidance";
import { Prerequisite } from "../components/JourneyControls";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { isDemoMode } from "../services/api";
import { editorTitles, editorReturn, safeReturnPath } from "../domain/live-ux";
import { RESOURCE_TYPES, resourceFormats, sessionTypeFromEntry } from "../domain/learning";
import { searchSummary } from "../components/LiveControls";
import { useParams, useSearchParams, useBlocker } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { Plus, Trash, ArrowUp, ArrowDown, ArrowRight } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind, CommunityInput } from "../domain/expansion";
import {
  communityFields,
  challengeFields,
  type FieldDefinition
} from "../components/CommunityFields";
import { label, recordPath, DataState, MoneyInput } from "../components/ExpansionUI";
import { MultiSelect, categoryOptions } from "../components/ProfileFeatures";
import { DisciplineSelect } from "../components/CollaborationFields";
import {
  PageHead,
  Field,
  ErrorBox,
  Pending,
  Badge,
  Confirm,
  UploadField,
  Unavailable,
  Empty
} from "../components/ui";
import {
  SellingRequirementsPrompt,
  sellingRequirementsOf
} from "../components/SellingRequirements";
function stateKindFromEntry(params: URLSearchParams) {
  const kind = params.get("sessionType") || params.get("kind");
  return kind === "challenge" ? kind : sessionTypeFromEntry(kind);
}
function ArrayEditor({
  type,
  value,
  onChange,
  errors = {},
  disabled = false
}: {
  type: string;
  value: any[];
  onChange: (v: any[]) => void;
  errors?: Record<string, string>;
  disabled?: boolean;
}) {
  const definition: Record<
    string,
    { key: string; title: string; options?: string[]; type?: string }[]
  > = {
    questions: [
      { key: "question", title: "Question", type: "area" },
      { key: "rationale", title: "Why It Matters", type: "area" },
      { key: "evidence", title: "Evidence to Request", type: "area" },
      { key: "strongAnswer", title: "Strong Answer Indicators", type: "area" },
      { key: "followUp", title: "Follow-Up Questions", type: "area" },
      {
        key: "qualification",
        title: "Qualification",
        options: ["required", "preferred"]
      }
    ],
    rubric: [
      { key: "label", title: "Criterion" },
      { key: "weight", title: "Weight", type: "number" },
      { key: "guidance", title: "Evaluation Guidance", type: "area" }
    ],
    files: [
      { key: "version", title: "Version" },
      { key: "notes", title: "Release Notes", type: "area" }
    ],
    requirements: [
      { key: "name", title: "Requirement" },
      {
        key: "kind",
        title: "Type",
        options: ["tool", "subscription", "hardware", "access"]
      },
      { key: "provided", title: "Access Provided", type: "boolean" },
      {
        key: "costPayer",
        title: "Usage Costs Paid By",
        options: ["owner", "contributor", "none"]
      },
      { key: "details", title: "Details", type: "area" }
    ]
  };
  const current = useRef(value);
  current.current = value;
  const change = useRef(onChange);
  change.current = onChange;
  const batches = useRef(new Map<string, Map<number, string>>());
  const activeBatches = useRef(new Map<string, string>());
  const commit = (next: any[]) => {
    current.current = next;
    change.current(next);
  };
  const update = (id: string | number, patch: object) =>
    commit(current.current.map((v, index) => ((v.id ?? index) === id ? { ...v, ...patch } : v)));
  const attach = (
    anchorId: string,
    mediaId: string,
    name: string,
    index = 0,
    batchId: string = crypto.randomUUID()
  ) => {
    const key = `${anchorId}:${batchId}`,
      batch = batches.current.get(key) || new Map<number, string>();
    if (batch.has(index)) return;
    const anchor = current.current.find(v => v.id === anchorId);
    if (!anchor)
      throw new Error(
        "This file-version entry was removed. Your uploaded file remains in My Files."
      );
    if (
      !index &&
      (!activeBatches.current.has(anchorId) || activeBatches.current.get(anchorId) === batchId)
    ) {
      batch.set(0, anchorId);
      batches.current.set(key, batch);
      update(anchorId, {
        mediaId,
        notes: anchor.notes || name,
        createdAt: new Date().toISOString()
      });
      return;
    }
    if (current.current.length >= 30)
      throw new Error(
        "This resource already has 30 file versions. Remove an entry before adding another. Your upload remains in My Files."
      );
    const entry = {
      id: crypto.randomUUID(),
      mediaId,
      notes: name,
      version: "",
      createdAt: new Date().toISOString()
    };
    const peers = new Map(batch);
    if (index && !peers.has(0)) peers.set(0, anchorId);
    const next = [...current.current];
    next.splice(
      uploadBatchPosition(
        next.map(v => v.id),
        peers,
        index
      ),
      0,
      entry
    );
    batch.set(index, entry.id);
    batches.current.set(key, batch);
    commit(next);
  };
  const add = () =>
    commit([
      ...current.current,
      {
        id: crypto.randomUUID(),
        ...(type === "questions"
          ? { qualification: "required" }
          : type === "rubric"
            ? { weight: 1 }
            : type === "requirements"
              ? { kind: "tool", provided: false, costPayer: "none" }
              : {})
      }
    ]);
  return (
    <div className="array-editor">
      {value.map((item, i) => (
        <details
          key={item.id || i}
          className={`editor-record${Object.keys(errors).some(path => path.startsWith(`${type}.${i}.`)) ? " editor-record-invalid" : ""}`}
          data-resource-field={`${type}.${i}`}
          open={
            value.length < 3 || Object.keys(errors).some(path => path.startsWith(`${type}.${i}.`))
          }
        >
          <summary>
            {item.question ||
              item.label ||
              item.name ||
              item.version ||
              (!isDemoMode
                ? (
                    {
                      questions: "New Question",
                      rubric: "New Criterion",
                      files: "New File Version",
                      requirements: "New Requirement"
                    } as Record<string, string>
                  )[type]
                : "New Entry")}
          </summary>
          <div className="actions end">
            <button
              type="button"
              className="icon-button"
              aria-label={`Move Entry ${i + 1} Up`}
              disabled={!i}
              onClick={() => {
                const n = [...current.current];
                [n[i - 1], n[i]] = [n[i], n[i - 1]];
                commit(n);
              }}
            >
              <ArrowUp size={17} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Move Entry ${i + 1} Down`}
              disabled={i === value.length - 1}
              onClick={() => {
                const n = [...current.current];
                [n[i + 1], n[i]] = [n[i], n[i + 1]];
                commit(n);
              }}
            >
              <ArrowDown size={17} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove Entry ${i + 1}`}
              onClick={() =>
                commit(current.current.filter((v, index) => (v.id ?? index) !== (item.id ?? i)))
              }
            >
              <Trash size={17} />
            </button>
          </div>
          {definition[type]?.map(f => (
            <Field
              key={f.key}
              label={f.title}
              name={`${type}.${i}.${f.key}`}
              error={errors[`${type}.${i}.${f.key}`]}
            >
              {f.options ? (
                <select
                  value={item[f.key] || f.options[0]}
                  onChange={e => update(item.id ?? i, { [f.key]: e.target.value })}
                >
                  {f.options.map(v => (
                    <option key={v} value={v}>
                      {label(v)}
                    </option>
                  ))}
                </select>
              ) : f.type === "area" && f.key !== "question" ? (
                <FoundryRichTextEditor
                  value={item[f.key] || ""}
                  onChange={value => update(item.id ?? i, { [f.key]: value })}
                  disabled={disabled}
                />
              ) : f.type === "area" ? (
                <textarea
                  rows={3}
                  value={item[f.key] || ""}
                  onChange={e => update(item.id ?? i, { [f.key]: e.target.value })}
                />
              ) : f.type === "boolean" ? (
                <input
                  type="checkbox"
                  checked={!!item[f.key]}
                  onChange={e => update(item.id ?? i, { [f.key]: e.target.checked })}
                />
              ) : (
                <input
                  type={f.type || "text"}
                  value={item[f.key] ?? ""}
                  min={f.type === "number" ? 1 : undefined}
                  max={f.type === "number" ? 100 : undefined}
                  step={f.type === "number" ? 1 : undefined}
                  onChange={e =>
                    update(item.id ?? i, {
                      [f.key]: f.type === "number" ? Number(e.target.value) : e.target.value
                    })
                  }
                />
              )}
            </Field>
          ))}
          {type === "files" && (
            <>
              {(isDemoMode || item.mediaId) && (
                <p className="small">{item.mediaId ? "Stored File Attached" : "Choose a File"}</p>
              )}
              <UploadField
                destinationKey={`community-file:${item.id}`}
                archive
                multiple
                maxFiles={1 + Math.max(0, 30 - value.length)}
                onSelection={batchId => activeBatches.current.set(item.id, batchId)}
                name={`${type}.${i}.mediaId`}
                error={errors[`${type}.${i}.mediaId`]}
                initialMediaId={item.mediaId}
                required
                label={!isDemoMode ? "File" : undefined}
                onStored={(mediaId, name, index, batchId) =>
                  attach(item.id, mediaId, name, index, batchId)
                }
              />
            </>
          )}
        </details>
      ))}
      <button
        type="button"
        className="button subtle"
        disabled={type === "files" && value.length >= 30}
        onClick={add}
      >
        <Plus size={16} />
        {type === "questions"
          ? "Add Question"
          : type === "rubric"
            ? "Add Criterion"
            : type === "files"
              ? "Add File Version"
              : type === "requirements"
                ? "Add Requirement"
                : "Add Item"}
      </button>
      {type === "files" && value.length >= 30 && (
        <p role="status">30-file-version limit reached. Remove an entry to add another.</p>
      )}
    </div>
  );
}
export function CommunityEditor() {
  const { kind } = useParams();
  return kind === "alerts" ? (
    <FeatureGate feature="matching-alerts">
      <CommunityEditorContent />
    </FeatureGate>
  ) : (
    <CommunityEditorContent />
  );
}
function CommunityEditorContent() {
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
    [form, setForm] = useState<Record<string, any>>(),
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
  const definitions = challenge ? challengeFields : communityFields[kind] || [];
  const materialEditor = kind === "resources" || challenge;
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
        projectId: form?.projectId || params.get("projectId") || undefined,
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
  const app = mergeView(mergeView(base, optionsState.data), selectedPeople.data);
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
      enabled:
        definitions.some(
          field =>
            ["resource", "resources"].includes(field.type || "") ||
            ["learningIds", "resourceIds"].includes(field.key)
        ) || false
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
            ...(k === "contributions" ? { projectId: form?.projectId } : {}),
            ...(kind === "sponsorships" && k === "sessions"
              ? { sessionGroup: "sessions" as const }
              : {})
          })
        )
      );
      return {
        records: Object.fromEntries(kinds.map((k, i) => [k, values[i].items])) as Record<
          string,
          any[]
        >,
        pages: Object.fromEntries(
          kinds.map((k, i) => [
            k,
            { page: values[i].page, pageSize: values[i].pageSize, total: values[i].total }
          ])
        )
      };
    }
  );
  useEffect(() => {
    if (!communityFields[kind]) return;
    if (formIdentity.current !== editorIdentity) {
      formIdentity.current = editorIdentity;
      editorSession.current++;
      dirty.current = false;
      setFieldErrors({});
      setNotice("");
      task.clearError();
      attempted.current = undefined;
    }
    if (dirty.current) return;
    if (id === "new") {
      const initial: Record<string, any> = {
        title: "",
        summary: "",
        visibility: kind === "engagements" ? "private" : "public"
      };
      for (const f of definitions) if (f.type === "select") initial[f.key] = f.options?.[0];
      for (const key of [
        "projectId",
        "roleId",
        "milestoneId",
        "offerId",
        "resourceId",
        "sessionId",
        "sellerId",
        "buyerId",
        "targetId"
      ])
        if (!challenge && params.get(key) && !(kind === "products" && key === "projectId"))
          initial[key] = params.get(key);
      if (params.get("kind")) initial.kind = params.get("kind");
      if (
        kind === "campaigns" &&
        ["project", "product", "portfolio"].includes(params.get("targetKind") || "")
      )
        initial.targetKind = params.get("targetKind");
      if (params.get("offerRevision")) initial.offerRevision = Number(params.get("offerRevision"));
      if (params.get("inventoryId")) initial.inventoryId = params.get("inventoryId");
      if (kind === "alerts" && params.has("query")) initial.query = params.get("query");
      if (!isDemoMode && kind === "alerts")
        Object.assign(initial, {
          visibility: "private",
          title:
            params.get("title") || `${initial.kind === "people" ? "People" : "Project"} Search`,
          summary: "New matches for the selected discovery filters.",
          enabled: true
        });
      if (kind === "contributions") initial.memberId = person.id;
      if (kind === "engagements") initial.buyerId ||= person.id;
      if (kind === "sessions") {
        if (stateKindFromEntry(params) === "challenge")
          Object.assign(initial, {
            kind: "challenge",
            access: "free",
            price: { amount: 0, currency: "usd" },
            files: []
          });
        else
          Object.assign(initial, {
            capacity: 20,
            kind: sessionTypeFromEntry(stateKindFromEntry(params))
          });
      }
      if (kind === "references" && initial.projectId)
        initial.subjectId = app.projects.find(p => p.id === initial.projectId)?.ownerId;
      const source = person.portfolio.find(p => p.id === params.get("portfolioId"));
      if (source && kind === "resources") {
        Object.assign(initial, {
          kind: "example",
          title: source.title,
          summary: source.description,
          aiInvolvement: source.aiContribution || "",
          humanDecisions: source.humanContribution || "",
          verification: source.review || "",
          visibility: "private"
        });
      }
      setForm(initial);
      dirty.current = false;
    } else if (state.data && !dirty.current) {
      setForm(state.data as any);
      dirty.current = false;
    }
  }, [kind, id, entryType, state.data, person.id]);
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
      if (!isDemoMode && key === "projectId") {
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
          if (!isDemoMode) {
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
  if (!communityFields[kind]) return <Unavailable label="Editor" />;
  const ownedProjects = app.projects.filter(p => p.ownerId === person.id),
    projects = ["rolePlans", "wrapUps", "support"].includes(kind)
      ? ownedProjects
      : app.projects
          .filter(
            p =>
              p.ownerId === person.id ||
              app.memberships.some(m => m.projectId === p.id && m.profileId === person.id)
          )
          .filter(p => isDemoMode || kind !== "references" || p.ownerId !== person.id);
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
    try {
      const saved = await expansionServices.community.save(
        kind,
        submitted as CommunityInput<typeof kind>,
        form?.id || (id === "new" ? undefined : id)
      );
      const changedDuringSave = editRevision.current !== submittedRevision;
      dirty.current = changedDuringSave;
      // Adopt server identity/revision while retaining edits and inspection completions
      // that arrived after this request began. They remain visibly unsaved.
      pageResources.get(`editor:${kind}:${saved.id}`).set(() => saved);
      setForm(current => {
        if (!changedDuringSave) return saved as any;
        const merged: Record<string, any> = { ...saved };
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
        if (editRevision.current === submittedRevision) navigate(recordPath(kind, next.id));
        else {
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
    }
  };
  const publicationRequired = (key: string) => {
    if (challenge) return form?.access === "paid" && ["price", "files"].includes(key);
    if (kind !== "resources") return false;
    if (key === "contents" || (key === "access" && form?.access === "plus")) return true;
    if (form?.format === "video" && ["sources", "files"].includes(key))
      return key === "sources" ? !form?.files?.length : !form?.sources?.length;
    if (form?.kind === "example") {
      if (form?.objectives?.length && ["objectives", "deliverables"].includes(key)) return true;
      if (
        !form?.objectives?.length &&
        form?.problem &&
        ["problem", "approach", "humanDecisions", "failures", "verification", "outcome"].includes(
          key
        )
      )
        return true;
    }
    return form?.access === "paid" && key === "price";
  };
  const render = (f: FieldDefinition) => {
    const value = form?.[f.key];
    const error = Object.entries(fieldErrors).find(
      ([path]) => path === f.key || path.startsWith(f.key + ".")
    )?.[1];
    if (kind === "resources" && f.key === "license")
      return (
        <div key={f.key}>
          <Field
            label={f.label}
            name="license"
            error={error}
            hint="Choose a software license for code, or a Creative Commons license for creative material."
          >
            <select value={value || ""} onChange={event => update("license", event.target.value)}>
              <option value="">No license selected</option>
              {["Software", "Creative work"].map(family => (
                <optgroup key={family} label={family}>
                  {RESOURCE_LICENSES.filter(license => license.family === family).map(license => (
                    <option key={license.id} value={license.id}>
                      {license.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <ResourceLicense id={value} />
          {form?.reuseTerms && (
            <div className="resource-saved-terms">
              <h3>Previously Saved Reuse Terms</h3>
              <FoundryRichText text={form.reuseTerms} />
            </div>
          )}
        </div>
      );

    const selectOptions: {
      value: string;
      label: string;
      disabled?: boolean;
    }[] =
      kind === "resources" && f.key === "format"
        ? resourceFormats(form?.format)
        : (f.options || []).map(option => ({
            value: option,
            label: label(option)
          }));
    let options: { value: string; label: string }[] = [];
    if (f.type === "tax-classification") {
      options = (account.data?.taxCodeOptions || [])
        .filter(option => kind === "support" || option.id !== "txcd_90000001")
        .map(option => ({ value: option.id, label: option.label }));
      if (value && !options.some(option => option.value === value))
        options.push({ value, label: value });
    }
    if (["learningIds", "resourceIds"].includes(f.key))
      return (
        <MultiSelect
          key={f.key}
          label={f.key === "learningIds" ? "Onboarding Resources" : "Related Resources"}
          options={(resources.data?.items || [])
            .filter(r => r.state === "published")
            .map(r => ({ value: r.id, label: r.title }))}
          value={value || []}
          onChange={v => update(f.key, v)}
          searchable
        />
      );
    if (f.key === "contributionIds")
      return (
        <MultiSelect
          key={f.key}
          label="Project Credits"
          options={(related.data?.records.contributions || [])
            .filter(r => r.projectId === form?.projectId && r.state === "published")
            .map(r => ({ value: r.id, label: r.title }))}
          value={value || []}
          onChange={v => update(f.key, v)}
          searchable
        />
      );
    if (f.type === "project") options = projects.map(p => ({ value: p.id, label: p.name }));
    if (f.type === "person")
      return (
        <Field key={f.key} label={f.label}>
          <PersonSelect
            value={value || ""}
            onChange={next => update(f.key, next)}
            exclude={
              ["buyerId", "mentorId", "subjectId", "sellerId"].includes(f.key)
                ? undefined
                : person.id
            }
          />
        </Field>
      );
    if (f.type === "milestone")
      options = app.milestones
        .filter(m => m.projectId === form?.projectId)
        .map(m => ({ value: m.id, label: m.title }));
    if (f.type === "role")
      options = app.roles
        .filter(r => r.projectId === form?.projectId)
        .map(r => ({ value: r.id, label: r.title }));
    if (f.type === "resource")
      options = (resources.data?.items || [])
        .filter(
          r =>
            f.key !== "resourceId" ||
            kind !== "submissions" ||
            (r.kind === "example" && !!r.objectives.length)
        )
        .map(r => ({ value: r.id, label: r.title }));
    if (f.type === "disciplines")
      return (
        <DisciplineSelect
          key={f.key}
          label={f.label}
          error={error}
          value={value || []}
          onChange={v => update(f.key, v)}
        />
      );
    if (f.type === "categories")
      return (
        <MultiSelect
          key={f.key}
          label={f.label}
          error={error}
          options={categoryOptions}
          value={value || []}
          onChange={v => update(f.key, v)}
          searchable
        />
      );
    if (f.type === "work")
      return (
        <MultiSelect
          key={f.key}
          label={f.label}
          error={error}
          options={projects.map(p => ({ value: p.id, label: p.name }))}
          value={value || []}
          onChange={v => update(f.key, v)}
          searchable
        />
      );
    if (f.type === "portfolio" && !person.portfolio.length)
      return (
        <Prerequisite
          key={f.key}
          title="Add a Work Sample"
          body="Add a work sample to your profile first."
          to={`/workspace/settings?tab=portfolio&returnTo=${encodeURIComponent(editorPath(id))}`}
          action="Add Work Sample"
        />
      );

    if (f.type === "portfolio")
      options = person.portfolio.map(p => ({ value: p.id, label: p.title }));
    if (["questions", "rubric", "files", "requirements"].includes(f.type || ""))
      return (
        <div
          key={f.key}
          className={`field array-field${error ? " field-invalid" : ""}`}
          data-field={f.key}
        >
          <h3>
            {f.label}
            {publicationRequired(f.key) && (
              <>
                <span aria-hidden="true"> *</span>
                <span className="sr-only"> (Required to publish)</span>
              </>
            )}
          </h3>
          {resourceHints[f.key] && <p className="small muted">{resourceHints[f.key]}</p>}
          {kind === "resources" && form?.format === "video" && f.key === "files" && (
            <p className="hint">
              Provide at least one video source link or a downloadable file. Either option meets
              this requirement.
            </p>
          )}
          {f.type === "questions" && (
            <TemplateControls
              content={{
                kind: "screening",
                questions: (value || []).map((row: any) => ({
                  question: row.question || "",
                  rationale: row.rationale || "",
                  evidence: row.evidence || "",
                  strongAnswer: row.strongAnswer || "",
                  followUp: row.followUp || "",
                  qualification: row.qualification || "required"
                }))
              }}
              apply={content => {
                if (content.kind === "screening")
                  update(
                    f.key,
                    content.questions.map(question => ({ ...question, id: crypto.randomUUID() }))
                  );
              }}
            />
          )}
          <ArrayEditor
            type={f.type!}
            value={value || []}
            onChange={v => update(f.key, v)}
            errors={fieldErrors}
            disabled={materialEditor && task.pending}
          />
          {fieldErrors[f.key] && <p className="field-error">{fieldErrors[f.key]}</p>}
        </div>
      );
    if (f.key === "inventoryId")
      options = (related.data?.records.inventory || []).map(r => ({
        value: r.id,
        label: `${r.title} · ${isDemoMode ? r.unitPrice + " Cents" : "$" + (r.unitPrice / 100).toFixed(2)} / ${label(r.billing)}`
      }));
    if (f.key === "offerId")
      options = app.offers
        .filter(
          o =>
            o.status === "accepted" &&
            o.revisions.some(
              r => r.revision === o.acceptedRevision && r.compensation.kinds.includes("cash")
            ) &&
            (o.senderId === person.id || o.recipientId === person.id)
        )
        .map(o => ({
          value: o.id,
          label: app.roles.find(r => r.id === o.roleId)?.title || "Accepted Offer"
        }));
    if (f.key === "sessionId")
      options = (related.data?.records.sessions || []).map(r => ({
        value: r.id,
        label: r.title
      }));
    if (f.key === "targetId")
      options =
        form?.targetKind === "project"
          ? ownedProjects.map(p => ({ value: p.id, label: p.name }))
          : form?.targetKind === "product"
            ? (related.data?.records.products || []).map(p => ({
                value: p.id,
                label: p.title
              }))
            : (related.data?.records.portfolios || []).map(p => ({
                value: p.id,
                label: p.title
              }));
    return (
      <Field
        required={!!publicationRequired(f.key)}
        key={f.key}
        name={f.key}
        error={error}
        hint={
          kind === "resources" && f.key === "format" && form?.format === "video"
            ? "Add the video URL under Source Links. Videos open on the linked site; files are available as downloads."
            : !isDemoMode && options.length === 0 && f.key === "offerId"
              ? "Choose an accepted cash offer."
              : !isDemoMode && related.data && options.length === 0 && f.key === "inventoryId"
                ? "No promotion placements are available."
                : challenge && f.key === "access"
                  ? "Free access or a one-time purchase."
                  : resourceHints[f.key]
        }
        label={
          !isDemoMode
            ? f.type === "date"
              ? f.label.replace("(UTC)", `(${Intl.DateTimeFormat().resolvedOptions().timeZone})`)
              : f.label.replace("(Cents)", "(USD)").replace("(Cents Per Unit)", "(USD Per Unit)")
            : f.label
        }
      >
        {f.type === "tax-classification" ||
        options.length ||
        ["project", "person", "milestone", "role", "resource", "portfolio"].includes(
          f.type || ""
        ) ||
        ["inventoryId", "targetId", "offerId", "sessionId"].includes(f.key) ? (
          <select value={value || ""} onChange={e => update(f.key, e.target.value)}>
            <option value="">Select…</option>
            {options.map(o => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        ) : f.type === "select" ? (
          <select value={value || f.options?.[0]} onChange={e => update(f.key, e.target.value)}>
            {selectOptions.map(option => (
              <option key={option.value} value={option.value} disabled={option.disabled}>
                {option.label}
              </option>
            ))}
          </select>
        ) : f.type === "area" ? (
          <FoundryRichTextEditor
            value={value || ""}
            onChange={value => update(f.key, value)}
            disabled={materialEditor && task.pending}
          />
        ) : f.type === "list" ? (
          <textarea
            rows={3}
            value={(value || []).join("\n")}
            onChange={event => update(f.key, event.target.value.split("\n"))}
            aria-description="One entry per line"
          />
        ) : f.type === "boolean" ? (
          <input
            type="checkbox"
            checked={!!value}
            onChange={e => update(f.key, e.target.checked)}
          />
        ) : f.type === "money" ? (
          <MoneyInput value={value} onChange={v => update(f.key, v)} />
        ) : !isDemoMode && ["budget", "target", "unitPrice"].includes(f.key) ? (
          <MoneyInput
            value={value === undefined ? undefined : { amount: value, currency: "usd" }}
            onChange={v => update(f.key, v.amount)}
          />
        ) : f.type === "date" ? (
          <input
            type="datetime-local"
            value={
              value
                ? isDemoMode
                  ? new Date(value).toISOString().slice(0, 16)
                  : new Date(
                      new Date(value).getTime() - new Date(value).getTimezoneOffset() * 60000
                    )
                      .toISOString()
                      .slice(0, 16)
                : ""
            }
            onChange={e =>
              update(
                f.key,
                e.target.value
                  ? isDemoMode
                    ? e.target.value + ":00.000Z"
                    : new Date(e.target.value).toISOString()
                  : ""
              )
            }
          />
        ) : (
          <input
            type={f.type === "number" ? "number" : f.type === "url" ? "url" : "text"}
            value={value ?? ""}
            min={f.type === "number" ? 0 : undefined}
            step={f.type === "number" ? 1 : undefined}
            onChange={e =>
              update(
                f.key,
                f.type === "number"
                  ? e.target.value
                    ? Number(e.target.value)
                    : undefined
                  : e.target.value
              )
            }
          />
        )}
        {f.type === "resource" && resources.data && (
          <PageNavigation
            {...resources.data}
            pending={resources.loading}
            onPage={setResourcePage}
            label="Resource Choices"
          />
        )}
        {f.type === "project" && optionsState.data?.pages.projects && (
          <PageNavigation
            {...optionsState.data.pages.projects}
            pending={optionsState.loading}
            onPage={setOptionsPage}
            label="Project Choices"
          />
        )}
      </Field>
    );
  };
  const fields = definitions.filter(f => {
    if (challenge && ["price", "taxCode"].includes(f.key)) return form?.access === "paid";
    if (!isDemoMode) {
      if (kind === "alerts") return false;
      if (kind === "references" && f.key === "subjectId") return false;
      if (kind === "engagements") {
        if (f.key === "offerRevision" || f.key === "buyerId") return false;
        if (["projectId", "sellerId"].includes(f.key)) return false;
      }
    }
    if (kind === "resources") {
      if (f.key === "kind") return false;
      if (f.group === "Practice") return form?.kind === "example";
      if (f.group === "Breakdown") return form?.kind === "example";
      if (f.key === "price" || f.key === "taxCode") return form?.access === "paid";
      if (f.key === "plusIncluded")
        return form?.access !== "free" && (!!account.data?.administrator || !!form?.plusIncluded);
    }
    if (kind === "rolePlans" && f.group === "Mentoring" && f.key !== "mentoring")
      return !!form?.mentoring;
    return true;
  });
  return (
    <div className="editor-page expansion-editor">
      <ErrorBox error={related.error} />
      {related.error && (
        <button className="text-link" onClick={() => void related.refresh()}>
          Retry Related Choices
        </button>
      )}
      {related.data &&
        Object.entries(related.data.pages).map(([key, info]) => (
          <section key={key}>
            <p className="muted">{label(key)}</p>
            <PageNavigation
              {...info}
              pending={related.loading}
              onPage={value => setRelatedPages(previous => ({ ...previous, [key]: value }))}
              label={`${label(key)} Choices`}
            />
          </section>
        ))}
      {optionsState.data?.pages.offers && (
        <PageNavigation
          {...optionsState.data.pages.offers}
          pending={optionsState.loading}
          onPage={setOptionsPage}
          label="Accepted Offer Choices"
        />
      )}
      <ErrorBox error={resources.error} />
      {resources.error && (
        <button className="text-link" onClick={() => void resources.refresh()}>
          Retry Resource Choices
        </button>
      )}
      {resources.data && (
        <PageNavigation
          {...resources.data}
          pending={resources.loading}
          onPage={setResourcePage}
          label="Resource Choices"
        />
      )}
      <ErrorBox error={optionsState.error} />
      {optionsState.error && (
        <button className="text-link" onClick={() => void optionsState.refresh()}>
          Retry Project Options
        </button>
      )}
      <Link className="back-link" to={backPath}>
        {isDemoMode ? "Workspace" : params.has("returnTo") ? "Back" : back.label}
      </Link>
      <PageHead
        eyebrow={id === "new" ? "New Draft" : "Edit"}
        title={
          isDemoMode && !["resources", "sessions", "partners"].includes(kind)
            ? label(kind)
            : id === "new"
              ? kind === "sessions" && form?.kind === "challenge"
                ? "Create a Challenge"
                : editorTitles[kind]
              : `Edit ${form?.title || label(kind)}`
        }
        body={
          challenge
            ? "Share learning materials people can work through at their own pace. Offer free access or a one-time purchase."
            : editorGuidance[kind]?.body
        }
        actions={state.data ? <Badge>{label(state.data.state)}</Badge> : undefined}
      />
      <DataState
        loading={state.loading && id !== "new"}
        hasData={!!form && (id === "new" || form.id === id)}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {!isDemoMode && id === "new" && kind === "submissions" && !params.get("resourceId") ? (
          <Prerequisite
            title="Choose a Practice Brief"
            body="Open the brief to see its objectives, constraints and deliverables before submitting work."
            to="/learning/resources?kind=example"
            action="Find a Practice Brief"
          />
        ) : !isDemoMode &&
          id === "new" &&
          kind === "engagements" &&
          optionsState.data?.counts?.acceptedOffers === 0 ? (
          <Prerequisite
            title="Agree on the Work First"
            body="Paid engagements start from an accepted cash offer."
            to="/workspace/recruitment?tab=offers&direction=all"
            action="Review Your Offers"
          />
        ) : !isDemoMode &&
          id === "new" &&
          kind === "campaigns" &&
          related.data &&
          related.data.pages.inventory?.total === 0 ? (
          <Prerequisite
            title="Choose an Available Placement"
            body="A promotion needs a published listing you manage and available placement inventory."
            to={account.data?.administrator ? "/administration?tab=inventory" : backPath}
            action={account.data?.administrator ? "Manage Placements" : "Return to Your Listings"}
          />
        ) : !isDemoMode &&
          ["contributions", "references", "rolePlans", "wrapUps", "support"].includes(kind) &&
          !projects.length ? (
          <Empty
            title={
              kind === "references"
                ? "Join a Project Before Writing a Reference"
                : ["contributions"].includes(kind)
                  ? "Choose a Project You Contribute To"
                  : "Start with a Project"
            }
            body={
              ["contributions", "references"].includes(kind)
                ? "Join a project before recording collaboration work."
                : "Create a project before adding this work."
            }
            action={
              <Link
                className="button"
                to={
                  ["contributions", "references"].includes(kind)
                    ? "/projects"
                    : `/projects/new?returnTo=${encodeURIComponent(editorPath(id))}`
                }
              >
                {["contributions", "references"].includes(kind)
                  ? "Explore Projects"
                  : "Start a Project"}
              </Link>
            }
          />
        ) : (
          form && (
            <form
              ref={editorForm}
              className={`form-stack${materialEditor ? " resource-editor" : ""}`}
              noValidate={materialEditor}
              onSubmit={e => {
                e.preventDefault();
                void task.run(() => save());
              }}
            >
              <fieldset
                key={editorSession.current}
                disabled={materialEditor && task.pending}
                className="resource-form-controls"
              >
                {materialEditor && (
                  <p className="hint">
                    Fields marked * are required to publish. You can save an incomplete draft.
                  </p>
                )}
                {kind === "resources" && (
                  <fieldset
                    className={`panel resource-type-fieldset${fieldErrors.kind ? " editor-fieldset-invalid" : ""}`}
                    data-field="kind"
                  >
                    <legend>Resource Type</legend>
                    <div className="resource-type-options">
                      {RESOURCE_TYPES.map(option => (
                        <label
                          key={option.value}
                          className={form.kind === option.value ? "selected" : ""}
                        >
                          <input
                            type="radio"
                            name="resource-type"
                            value={option.value}
                            aria-label={option.label}
                            checked={form.kind === option.value}
                            onChange={() => update("kind", option.value)}
                          />
                          <span>
                            <strong>{option.label}</strong>
                            <span>{option.description}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                    {fieldErrors.kind && <p className="field-error">{fieldErrors.kind}</p>}
                  </fieldset>
                )}
                <section
                  className={`panel${["title", "summary", "visibility"].some(key => fieldErrors[key]) ? " resource-panel-invalid" : ""}`}
                >
                  <Field
                    name="title"
                    error={fieldErrors.title}
                    label={!isDemoMode && kind === "alerts" ? "Alert Name" : "Title"}
                    required
                  >
                    <input
                      required={!materialEditor}
                      maxLength={180}
                      value={form.title || ""}
                      onChange={e => update("title", e.target.value)}
                    />
                  </Field>
                  {(isDemoMode || kind !== "alerts") && (
                    <Field label="Summary" required name="summary" error={fieldErrors.summary}>
                      <textarea
                        rows={3}
                        maxLength={2000}
                        value={form.summary || ""}
                        onChange={e => update("summary", e.target.value)}
                      />
                    </Field>
                  )}
                  {kind === "resources" && account.data?.administrator && (
                    <label className="check-label">
                      <input
                        type="checkbox"
                        checked={form.authorKind === "foundry"}
                        onChange={e =>
                          update("authorKind", e.target.checked ? "foundry" : "member")
                        }
                      />
                      Publish as Foundry
                    </label>
                  )}
                  {(isDemoMode || !["alerts", "engagements"].includes(kind)) && (
                    <Field label="Visibility" name="visibility" error={fieldErrors.visibility}>
                      <select
                        value={form.visibility || "public"}
                        onChange={e => update("visibility", e.target.value)}
                      >
                        {["public", "members", "private"].map(v => (
                          <option key={v} value={v}>
                            {label(v)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                </section>
                {!isDemoMode && kind === "alerts" && (
                  <section className="panel">
                    <h2>{form.kind === "people" ? "People Search" : "Project Search"}</h2>
                    <div className="tags">
                      {searchSummary(form.query || "").length ? (
                        searchSummary(form.query || "").map(f => (
                          <span key={`${f.key}:${f.value}`}>{f.label}</span>
                        ))
                      ) : (
                        <span>All Public {form.kind === "people" ? "Profiles" : "Projects"}</span>
                      )}
                    </div>
                    <Link
                      className="text-link"
                      to={`${form.kind === "people" ? "/people" : "/projects"}${form.query ? "?" + form.query : ""}`}
                    >
                      Edit Search Filters
                    </Link>
                    <Field label="Enable Matching Alert">
                      <input
                        type="checkbox"
                        checked={!!form.enabled}
                        onChange={e => update("enabled", e.target.checked)}
                      />
                    </Field>
                    {account.data && !account.data.entitlements.matchingAlerts && (
                      <p>
                        Matching alerts are included with Plus.{" "}
                        <Link to="/pricing">View Plans & Availability</Link>
                      </p>
                    )}
                  </section>
                )}
                {!isDemoMode && kind === "engagements" && form.offerId && (
                  <section className="panel">
                    <dl className="compact-definition">
                      <div>
                        <dt>Buyer</dt>
                        <dd>{app.profiles.find(p => p.id === form.buyerId)?.name}</dd>
                      </div>
                      <div>
                        <dt>Contributor / Expert</dt>
                        <dd>{app.profiles.find(p => p.id === form.sellerId)?.name}</dd>
                      </div>
                    </dl>
                  </section>
                )}
                {["resources", "sessions", "engagements"].includes(kind) &&
                  Number(form.price?.amount) > 0 &&
                  (kind !== "resources" || form.access === "paid") && (
                    <section className="panel form-stack">
                      <h2>Creator Payment Setup</h2>
                      <p>
                        Before publishing this paid offer or accepting the paid agreement, its
                        seller must have current payment readiness. The server checks the actual
                        seller and offer when you proceed.
                      </p>
                      <Link className="text-link" to="/workspace/billing?tab=creator">
                        Review Creator Payments in Billing & Project Bids
                      </Link>
                    </section>
                  )}
                {["resources", "sessions", "products"].includes(kind) && (
                  <fieldset
                    className={`panel editor-fieldset${fieldErrors.thumbnailMediaId || fieldErrors.imageMediaIds ? " editor-fieldset-invalid" : ""}`}
                    data-field={kind === "resources" ? "thumbnailMediaId" : "imageMediaIds"}
                  >
                    <legend>
                      {kind === "resources" ? (
                        <>
                          Resource Thumbnail &amp; Images <span aria-hidden="true">*</span>
                          <span className="sr-only"> (Required to publish)</span>
                        </>
                      ) : (
                        "Listing Images"
                      )}
                    </legend>
                    {kind === "resources" && (
                      <p className="hint">
                        A thumbnail is required to publish. You can save a draft without images.
                      </p>
                    )}
                    <ListingImageManager
                      ids={listingImageIds(form)}
                      destinationKey={thumbnailUpload.current.key}
                      thumbnail={kind === "resources"}
                      error={fieldErrors.thumbnailMediaId || fieldErrors.imageMediaIds}
                      onChange={imageMediaIds => update("imageMediaIds", imageMediaIds)}
                    />
                  </fieldset>
                )}
                {[...new Set(fields.map(f => f.group || "Details"))].map(group => (
                  <fieldset
                    className={`panel editor-fieldset${fields.some(f => (f.group || "Details") === group && Object.keys(fieldErrors).some(path => path === f.key || path.startsWith(f.key + "."))) ? " editor-fieldset-invalid" : ""}`}
                    key={group}
                  >
                    <legend>
                      {fields.some(
                        f => (f.group || "Details") === group && publicationRequired(f.key)
                      ) && (
                        <span className="required" aria-label="Required to publish">
                          *{" "}
                        </span>
                      )}
                      {!isDemoMode && group === "Details"
                        ? kind === "engagements"
                          ? "Work & Fee"
                          : kind === "sessions"
                            ? form.kind === "challenge"
                              ? "Challenge Details"
                              : "Session Details"
                            : "Requirements"
                        : group}
                    </legend>
                    {fields
                      .filter(f => (f.group || "Details") === group)
                      .map(field => (
                        <div key={field.key} data-field={field.key}>
                          {render(field)}
                        </div>
                      ))}
                  </fieldset>
                ))}
                {kind === "resources" && (
                  <details className="panel">
                    <summary>Preview Resource</summary>
                    <h2>{form.title || "Untitled Resource"}</h2>
                    <p>{form.summary}</p>
                    <ul>
                      {(form.contents || []).map((v: string, i: number) => (
                        <li key={i}>{v}</li>
                      ))}
                    </ul>
                  </details>
                )}
                {materialEditor && Object.keys(fieldErrors).length > 0 ? (
                  <div className="error-box resource-error-summary" role="alert" tabIndex={-1}>
                    <strong>Check the highlighted fields.</strong>
                    <ul>
                      {Object.entries(fieldErrors).map(([path, message]) => {
                        const [key, index, child] = path.split("."),
                          definition = definitions.find(field => field.key === key);
                        const title =
                          key === "thumbnailMediaId"
                            ? "Resource Thumbnail"
                            : key === "files" && index !== undefined
                              ? `File Versions · File ${Number(index) + 1}${child ? ` · ${{ mediaId: "File", version: "Version", notes: "Release Notes", createdAt: "Upload Details" }[child] || "Details"}` : ""}`
                              : `${definition?.group || (key === "title" || key === "summary" ? (challenge ? "Challenge Details" : "Resource Details") : "Requirements")} · ${definition?.label || ({ title: "Title", summary: "Summary" } as Record<string, string>)[key] || label(key)}`;
                        return (
                          <li key={path}>
                            <button
                              type="button"
                              className="text-link"
                              onClick={() => setFocusPath(path)}
                            >
                              {title}
                            </button>
                            : {message}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  <ErrorBox error={task.error} />
                )}
                <SellingRequirementsPrompt error={task.error} retry={() => save(true)} />
                {notice && <p role="status">{notice}</p>}
                <div className="editor-save-bar">
                  <button className="button" disabled={task.pending}>
                    {task.pending ? <Pending /> : id === "new" ? "Save Draft" : "Save Changes"}
                  </button>
                  {id !== "new" && (
                    <Link className="button subtle" to={recordPath(kind, id)}>
                      Preview
                    </Link>
                  )}
                  <button
                    type="button"
                    className="button subtle"
                    disabled={task.pending}
                    onClick={e => {
                      if (!materialEditor && !isDemoMode && !e.currentTarget.form?.reportValidity())
                        return;
                      void task.run(() => save(true));
                    }}
                  >
                    {kind === "sessions" && form?.kind === "challenge"
                      ? "Publish Challenge"
                      : editorGuidance[kind]?.action || "Publish"}
                    <ArrowRight size={17} />
                  </button>
                </div>
              </fieldset>
            </form>
          )
        )}
      </DataState>
      {blocker.state === "blocked" && (
        <Confirm
          title="Leave Unsaved Changes?"
          body="Your changes have not been saved."
          confirmLabel="Leave Editor"
          onClose={() => blocker.reset()}
          onConfirm={async () => {
            dirty.current = false;
            blocker.proceed();
          }}
        />
      )}
    </div>
  );
}
