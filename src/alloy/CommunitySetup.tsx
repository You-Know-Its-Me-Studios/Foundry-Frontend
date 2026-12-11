import { alloyPath } from "../domain/origins";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useNavigate } from "../components/ApplicationNavigation";
import { usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { request } from "../services/api";
import { alloyApi, type Home } from "./api";

type CommunityTemplate = NonNullable<Home["templates"]>[number];
type OwnedProjectOption = { id: string; name: string; status: string };
import { useAction, useAlloy } from "./state";
import { ErrorNotice, Field, Loading, PageTitle, Select } from "./ui";
import "./hubs.css";
import {
  useActivePage,
  useCommunityDraft,
  detailsErrors,
  communityNameLimit
} from "./communityShared";

type HubAccess = "private" | "open";

const ACCESS_OPTIONS: { value: HubAccess; label: string; description: string }[] = [
  {
    value: "private",
    label: "Private (invite-only)",
    description: "Unlisted team space. People join only through an invitation."
  },
  {
    value: "open",
    label: "Open",
    description: "Listed in Alloy discovery. Anyone signed in can join."
  }
];

function resolveTemplateForAccess(templates: CommunityTemplate[], access: HubAccess) {
  if (access === "open") {
    const match =
      templates.find(item => item.id === "community" && item.joiningPolicies.includes("open")) ||
      templates.find(item => item.joiningPolicies.includes("open")) ||
      templates[0];
    const purpose =
      match?.purposes.find(option => option.id === "showcase-feedback")?.id ||
      match?.purposes[0]?.id ||
      "discussion";
    return {
      template: match,
      templateId: match?.id || "community",
      purpose,
      joiningPolicy: match?.joiningPolicies.includes("open") ? ("open" as const) : ("invite-only" as const),
      listingVisibility: match?.joiningPolicies.includes("open") ? ("listed" as const) : ("unlisted" as const)
    };
  }
  const match =
    templates.find(item => item.id === "project" && item.joiningPolicies.includes("invite-only")) ||
    templates.find(item => item.joiningPolicies.includes("invite-only")) ||
    templates[0];
  const purpose =
    match?.purposes.find(option => option.id === "ongoing-work")?.id ||
    match?.purposes[0]?.id ||
    "ongoing-work";
  return {
    template: match,
    templateId: match?.id || "project",
    purpose,
    joiningPolicy: "invite-only" as const,
    listingVisibility: "unlisted" as const
  };
}

export function CommunitySetup() {
  const person = usePerson()!;
  const [searchParams] = useSearchParams();
  const initialProjectId = (searchParams.get("projectId") || "").trim();
  const initialName = (searchParams.get("name") || "").trim().slice(0, communityNameLimit);
  return (
    <SpaceCreation
      key={`${person.id}:${initialProjectId}`}
      initialProjectId={initialProjectId}
      initialName={initialName}
    />
  );
}

function SpaceCreation({
  initialProjectId,
  initialName
}: {
  initialProjectId: string;
  initialName: string;
}) {
  const { home, loading, error: homeError, refresh } = useAlloy();
  const location = useLocation();
  const pathnameRef = useRef(location.pathname);
  pathnameRef.current = location.pathname;
  const navigate = useNavigate();
  const action = useAction();
  const active = useActivePage();
  const [openingHub, setOpeningHub] = useState(false);
  const openingRef = useRef(false);
  const [ownedProjects, setOwnedProjects] = useState<OwnedProjectOption[]>([]);
  const draft = useCommunityDraft(
    initialProjectId ? `new:project:${initialProjectId}` : "new",
    {
      name: initialName,
      access: "private" as HubAccess,
      projectId: initialProjectId,
      clientId: crypto.randomUUID(),
      createdId: "",
      submissionStarted: 0
    }
  );
  const name = draft.value.name || "";
  const access: HubAccess = draft.value.access === "open" ? "open" : "private";
  const projectId = draft.value.projectId || "";
  const { createdId, submissionStarted } = draft.value;

  useEffect(() => {
    const controller = new AbortController();
    request<{ items: OwnedProjectOption[] }>("/alloy/projects", "GET", undefined, {
      signal: controller.signal
    })
      .then(res => {
        if (!controller.signal.aborted && Array.isArray(res?.items)) {
          setOwnedProjects(res.items);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  const prefilledName = useRef(false);
  useEffect(() => {
    if (prefilledName.current || !initialName || createdId || submissionStarted) return;
    prefilledName.current = true;
    if (!draft.value.name.trim()) {
      draft.update(current => (current.name.trim() ? current : { ...current, name: initialName }));
    }
  }, [initialName, createdId, submissionStarted, draft]);

  const templates = home?.templates || [];
  const templatesReady = !!home?.templates;
  const resolved = resolveTemplateForAccess(templates, access);
  const [nameError, setNameError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const inFlight = action.pending || openingHub || openingRef.current;
  const locked = inFlight || !!createdId || !!submissionStarted;

  function updateName(value: string) {
    draft.update(current => ({ ...current, name: value }));
    setNameError("");
    action.clearError();
  }

  function updateAccess(next: HubAccess) {
    draft.update(current => ({ ...current, access: next }));
    action.clearError();
  }

  function updateProjectId(next: string) {
    draft.update(current => ({ ...current, projectId: next }));
    action.clearError();
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    if (!createdId) {
      const error = detailsErrors(name, "").name;
      setNameError(error);
      if (error) {
        inputRef.current?.focus();
        return;
      }
    }
    const before = draft.value;
    const submitted = { ...before, submissionStarted: 1 };
    await action.run(async () => {
      // Freeze these answers until the same request's outcome is confirmed.
      if (!draft.updateIfUnchanged(submitted, before)) return;
      let result: { id: string };
      try {
        result = submitted.createdId
          ? { id: submitted.createdId }
          : await alloyApi.saveCommunity({
              clientId: submitted.clientId,
              name: submitted.name.trim(),
              purpose: resolved.purpose,
              joiningPolicy: resolved.joiningPolicy,
              listingVisibility: resolved.listingVisibility,
              template: resolved.templateId,
              accent: "#B5472E",
              ...(submitted.projectId.trim() ? { projectId: submitted.projectId.trim() } : {})
            });
      } catch (error) {
        if (active.current && error instanceof ServiceError && error.code === "VALIDATION")
          draft.updateIfUnchanged({ ...submitted, submissionStarted: 0 }, submitted);
        throw error;
      }
      if (!active.current) return;
      const acknowledged = { ...submitted, createdId: result.id };
      if (!draft.updateIfUnchanged(acknowledged, submitted)) return;
      const setupPath = alloyPath("/alloy/communities/new");
      const stillActive = () =>
        active.current && pathnameRef.current === setupPath && draft.matches(acknowledged);
      await refresh();
      if (!stillActive()) return;
      const created = await alloyApi.community(result.id, undefined, false, "rooms");
      if (!stillActive()) return;
      const initialRoom =
        created.rooms.find(room => room.subject === resolved.template?.rooms[0]) || created.rooms[0];
      openingRef.current = true;
      setOpeningHub(true);
      draft.clear(acknowledged);
      navigate(
        initialRoom
          ? alloyPath(`/alloy/messages/${initialRoom.id}`)
          : alloyPath(`/alloy/communities/${result.id}`),
        { replace: true }
      );
    });
  }

  return (
    <div className="alloy-page alloy-pane-page alloy-space-create">
      <PageTitle
        title="New Hub"
        description="Name your team space, pick Private (invite-only) or Open, and go straight into the room."
      />
      <div className="alloy-pane-body alloy-space-create-body">
        <ErrorNotice error={action.error || draft.error} />
        <ErrorNotice error={homeError} retry={() => void refresh()} />
        {createdId && !inFlight && (
          <p role="status" className="alloy-form-feedback">
            Your Hub was created. Continue to open it.
          </p>
        )}
        {!!submissionStarted && !createdId && !action.pending && (
          <p role="status" className="alloy-form-feedback">
            We could not confirm the Hub was created. Your answers are unchanged, and retrying will
            not create a second Hub.
          </p>
        )}
        {!templatesReady ? (
          loading ? (
            <Loading label="Loading Hub Setup…" />
          ) : (
            !homeError && (
              <ErrorNotice error="Hub setup could not be loaded." retry={() => void refresh()} />
            )
          )
        ) : (
          <form
            className="alloy-stack alloy-creation-step"
            aria-label="New Hub"
            onSubmit={create}
            noValidate
          >
            <fieldset className="alloy-stack alloy-form-fields" disabled={locked}>
              <Field label="Hub Name" hint={`${name.length}/${communityNameLimit} characters`}>
                <input
                  ref={inputRef}
                  required
                  maxLength={communityNameLimit}
                  placeholder="Core Engine Team"
                  value={name}
                  onChange={event => updateName(event.target.value)}
                  aria-invalid={!!nameError}
                  aria-describedby={nameError ? "space-name-error" : undefined}
                />
              </Field>
              {nameError && (
                <p id="space-name-error" className="alloy-error-text" role="alert">
                  {nameError}
                </p>
              )}
              {(ownedProjects.length > 0 || !!projectId) && (
                <Field
                  label="Linked Foundry Project (optional)"
                  hint="Connect a Foundry project you own so its team page links directly to this Hub."
                >
                  <Select
                    value={projectId}
                    onChange={event => updateProjectId(event.target.value)}
                  >
                    <option value="">None (standalone Hub)</option>
                    {projectId && !ownedProjects.some(item => item.id === projectId) && (
                      <option value={projectId}>
                        {initialName ? `${initialName} (${projectId})` : projectId}
                      </option>
                    )}
                    {ownedProjects.map(project => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                        {project.status === "draft" ? " (Draft)" : ""}
                      </option>
                    ))}
                  </Select>
                </Field>
              )}
            </fieldset>

            <fieldset className="alloy-membership-options" disabled={locked} aria-label="Hub Access">
              <legend>Access</legend>
              {ACCESS_OPTIONS.map(option => (
                <label
                  key={option.value}
                  className="alloy-membership-option"
                  data-selected={access === option.value}
                >
                  <input
                    type="radio"
                    name="hub-access"
                    value={option.value}
                    checked={access === option.value}
                    onChange={() => updateAccess(option.value)}
                  />
                  <span>
                    <strong>{option.label}</strong>
                    <br />
                    <span className="alloy-muted">{option.description}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div className="alloy-actions">
              <button className="alloy-primary" disabled={inFlight}>
                {inFlight
                  ? createdId
                    ? "Opening Hub…"
                    : "Creating Hub…"
                  : createdId
                    ? "Continue to Hub"
                    : submissionStarted
                      ? "Retry Create Hub"
                      : "Create Hub"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
