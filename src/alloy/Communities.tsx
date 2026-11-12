import { alloyPath, legacyAlloyPath } from "../domain/origins";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type SetStateAction,
} from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import {
  Check,
  CheckCircle,
  ChatCircle,
  LockSimple,
  MagnifyingGlass,
  Plus,
  SlidersHorizontal,
  UsersThree,
  X
} from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import {
  alloyApi,
} from "./api";
import { useAction, useAlloy, useResource, useTaskScope, errorText } from "./state";
import { useAlloyPreferences } from "./preferences";
import {
  CommunityArtwork,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  PageTitle,
  Select,
  spaceTypeLabel,
  spacePurposeLabel,
  membershipLabels
} from "./ui";

import { InlineLoader } from "../components/loading/Loaders";
import "./hubs.css";

type DraftValue = string | number | boolean | string[];
export function useActivePage() {
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return active;
}
export function invitationDate(value: string) {
  return Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric"
      }).format(new Date(value))
    : "";
}
export function useCommunityDraft<T extends Record<string, DraftValue>>(route: string, initial: T) {
  const person = usePerson()!;
  const key = `foundry:alloy:community-draft:${person.id}:${route}`;
  const [restored] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      const saved = JSON.parse(stored || "null");
      if (saved === null) return { value: initial, error: "", stored };
      if (typeof saved !== "object" || Array.isArray(saved)) throw new Error("Invalid draft");
      const restored = { ...initial };
      for (const [field, fallback] of Object.entries(initial)) {
        const candidate = saved[field];
        if (
          Array.isArray(fallback)
            ? Array.isArray(candidate) && candidate.every(item => typeof item === "string")
            : typeof candidate === typeof fallback &&
              (typeof candidate !== "number" || Number.isFinite(candidate))
        )
          (restored as Record<string, DraftValue>)[field] = candidate;
      }
      return { value: restored, error: "", stored };
    } catch {
      return {
        value: initial,
        stored: null,
        error: "This browser could not restore your draft. Review the fields before continuing."
      };
    }
  });
  const [error, setError] = useState(restored.error);
  const [value, setValue] = useState<T>(restored.value);
  const lastStored = useRef(restored.stored);
  const current = useRef(value);
  current.current = value;
  function update(next: SetStateAction<T>) {
    const updated = typeof next === "function" ? next(current.current) : next;
    current.current = updated;
    setValue(updated);
    try {
      const serialized = JSON.stringify(updated);
      localStorage.setItem(key, serialized);
      lastStored.current = serialized;
      setError("");
    } catch {
      setError("This browser could not save your draft. Keep this page open until you finish.");
    }
  }
  function matches(expected: T) {
    return JSON.stringify(current.current) === JSON.stringify(expected);
  }
  function updateIfUnchanged(next: T, expected: T) {
    if (!matches(expected)) return false;
    try {
      if (localStorage.getItem(key) !== lastStored.current) {
        setError("This draft changed in another tab. Reload to use the latest answers.");
        return false;
      }
    } catch {
      // With browser storage unavailable, retain the in-memory draft and its existing warning.
    }
    update(next);
    return true;
  }
  function clear(expected: T = current.current) {
    try {
      if (matches(expected) && localStorage.getItem(key) === JSON.stringify(expected))
        localStorage.removeItem(key);
    } catch {
      setError("Your changes were saved, but this browser could not clear the local draft.");
    }
  }
  return { value, update, clear, matches, updateIfUnchanged, error };
}

function useHubsEntry() {
  const location = useLocation(),
    navigate = useNavigate(),
    person = usePerson(),
    { refresh } = useAlloy();
  const personId = person?.id;
  const { preferences } = useAlloyPreferences();
  const initial = useRef({
    profileId: personId,
    completed: preferences.hubsEntryCompleted === true
  });
  if (initial.current.profileId !== personId)
    initial.current = { profileId: personId, completed: preferences.hubsEntryCompleted === true };
  const generic =
    /^\/alloy\/communities\/?$/.test(legacyAlloyPath(location.pathname)) &&
    !location.search &&
    !location.hash;
  const needed = generic && !initial.current.completed && !!personId;
  const [attempt, setAttempt] = useState(0),
    [state, setState] = useState({ loading: needed, error: "" });
  const pending = useRef<{
    profileId: string;
    attempt: number;
    promise: ReturnType<typeof alloyApi.enterHubs>;
  } | null>(null);
  useEffect(() => {
    if (!needed || !personId) return;
    let current = true;
    setState({ loading: true, error: "" });
    // Reuse only this mounted visit's request through Strict Mode effect replay.
    // Server-side membership and the account marker remain authoritative.
    if (
      !pending.current ||
      pending.current.profileId !== personId ||
      pending.current.attempt !== attempt
    )
      pending.current = { profileId: personId, attempt, promise: alloyApi.enterHubs() };
    const operation = pending.current;
    void operation.promise.then(
      result => {
        if (initial.current.profileId === operation.profileId && result.entryCompleted)
          initial.current.completed = true;
        if (pending.current === operation) pending.current = null;
        if (!current || initial.current.profileId !== operation.profileId) return;
        setState({ loading: false, error: "" });
        if (result.redirectCommunityId) {
          navigate(
            alloyPath(`/alloy/communities/${encodeURIComponent(result.redirectCommunityId)}`),
            { replace: true }
          );
          void refresh();
        }
      },
      error => {
        if (current) setState({ loading: false, error: errorText(error) });
      }
    );
    return () => {
      current = false;
    };
  }, [needed, personId, attempt, navigate, refresh]);
  return {
    loading: needed && state.loading,
    error: generic ? state.error : "",
    retry: () => {
      setState({ loading: true, error: "" });
      setAttempt(value => value + 1);
    }
  };
}

export function Communities() {
  const { home, refresh } = useAlloy(),
    paging = useAction();
  const entry = useHubsEntry();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") || "",
    scope = params.get("view") === "joined" ? "joined" : "explore";
  const [input, setInput] = useState(query),
    [filtersOpen, setFiltersOpen] = useState(false);
  const action = useAction(refresh);
  const joining =
    scope === "explore" && Object.hasOwn(discoveryJoiningLabels, params.get("joining") || "")
      ? (params.get("joining") as keyof typeof discoveryJoiningLabels)
      : undefined;
  const filters = {
    q: query.trim() || undefined,
    template: params.get("type") || undefined,
    visibility: joining
  };
  const collection = scope === "joined" ? "hubs" : "discover";
  const results = useResource(
    signal => alloyApi.navigation(collection, filters, signal),
    `alloy-search:hubs:${scope}:${query}:${filters.template || ""}:${filters.visibility || ""}`,
    { searchOnly: true, enabled: !entry.loading }
  );
  useEffect(() => setInput(query), [query]);
  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    value ? next.set(key, value) : next.delete(key);
    setParams(next, { preventScrollReset: true });
  }
  async function moreSearch() {
    if (!results.data?.next) return;
    await results.loadMore(
      signal => alloyApi.navigation(collection, { ...filters, after: results.data?.next }, signal),
      (previous, page) =>
        previous
          ? {
              ...page,
              communities: [
                ...new Map(
                  [...previous.communities, ...page.communities].map(hub => [hub.id, hub])
                ).values()
              ]
            }
          : page
    );
  }
  const hubs = results.data?.communities || [];
  if (entry.loading)
    return (
      <div className="alloy-page alloy-hub-directory">
        <PageTitle title="Hubs" />
        <Loading page label="Opening Hubs…" />
      </div>
    );
  return (
    <div className="alloy-page alloy-hub-directory">
      <PageTitle
        title={scope === "joined" ? "Your Hubs" : "Explore Hubs"}
        description="Find the people and spaces you want to build with."
      >
        <Link className="alloy-primary" to={alloyPath("/alloy/communities/new")}>
          <Plus size={18} /> Create a Hub
        </Link>
      </PageTitle>
      <ErrorNotice error={entry.error} retry={entry.retry} />
      <div className="alloy-hub-directory-toolbar">
        <form
          className="alloy-hub-search"
          onSubmit={event => {
            event.preventDefault();
            updateFilter("q", input.trim());
          }}
        >
          <MagnifyingGlass size={21} />
          <input
            aria-label="Search Hubs"
            placeholder="Search Hubs"
            maxLength={200}
            value={input}
            onChange={event => setInput(event.target.value)}
          />
          {input && (
            <button
              type="button"
              className="alloy-icon"
              aria-label="Clear Hub Search"
              onClick={() => {
                setInput("");
                updateFilter("q", "");
              }}
            >
              <X size={18} />
            </button>
          )}
        </form>
        <div className="alloy-hub-directory-scope" aria-label="Hub Collection">
          {(
            [
              ["explore", "Explore"],
              ["joined", "Your Hubs"]
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={scope === value}
              onClick={() => {
                const next = new URLSearchParams(params);
                if (value === "joined") {
                  next.set("view", value);
                  next.delete("joining");
                } else next.delete("view");
                setParams(next, { preventScrollReset: true });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="alloy-secondary"
          aria-expanded={filtersOpen}
          aria-controls="alloy-hub-filters"
          onClick={() => setFiltersOpen(value => !value)}
        >
          <SlidersHorizontal size={20} />
          Filters
        </button>
      </div>
      {filtersOpen && (
        <div id="alloy-hub-filters" className="alloy-hub-directory-filters">
          <Field label="Hub Type">
            <Select
              value={params.get("type") || ""}
              onChange={event => updateFilter("type", event.target.value)}
            >
              <option value="">All Types</option>
              {(home?.templates || []).map(template => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </Select>
          </Field>
          {scope === "explore" && (
            <Field label="Joining">
              <Select
                value={joining || ""}
                onChange={event => updateFilter("joining", event.target.value)}
              >
                <option value="">All Joining Options</option>
                {Object.entries(discoveryJoiningLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      )}
      <ErrorNotice
        error={paging.error || results.error || action.error}
        retry={() => void results.refresh()}
      />
      {results.loading && !results.data ? (
        <Loading label={query ? "Searching Hubs…" : "Loading Hubs…"} />
      ) : hubs.length ? (
        <div className="alloy-hub-cards">
          {hubs.map(community => (
            <article className="alloy-hub-card" key={community.id}>
              <Link
                className="alloy-hub-card-main"
                to={alloyPath(`/alloy/communities/${community.id}`)}
              >
                <div className="alloy-hub-card-artwork">
                  {community.artworkMediaId ? (
                    <CommunityArtwork mediaId={community.artworkMediaId} name={community.name} />
                  ) : (
                    <UsersThree size={42} weight="light" />
                  )}
                </div>
                <div>
                  <h2>{community.name}</h2>
                  <span className="alloy-hub-type">{spaceTypeLabel(community.template)}</span>
                  <p>
                    {community.description ||
                      spacePurposeLabel(community, home?.templates) ||
                      "A place to share the conversation and the work."}
                  </p>
                </div>
              </Link>
              <footer>
                <span data-joined={!!community.joined}>
                  {community.joined ? (
                    <CheckCircle size={21} weight="fill" />
                  ) : community.visibility === "public" ? (
                    <UsersThree size={21} />
                  ) : (
                    <LockSimple size={21} />
                  )}
                  {community.joined ? "Joined" : membershipLabels[community.visibility]}
                </span>
                {community.joined || community.visibility === "private" ? (
                  <Link
                    className="alloy-secondary"
                    to={alloyPath(`/alloy/communities/${community.id}`)}
                  >
                    Open Hub
                  </Link>
                ) : (
                  <button
                    className="alloy-primary"
                    disabled={action.pending || community.requested}
                    onClick={() =>
                      void action.run(async () => {
                        await alloyApi.communityAction(community.id, "join");
                        await results.refresh();
                      })
                    }
                  >
                    {community.requested
                      ? "Requested"
                      : community.visibility === "restricted"
                        ? "Request to Join"
                        : "Join Hub"}
                  </button>
                )}
              </footer>
            </article>
          ))}
        </div>
      ) : (
        !results.error && (
          <Empty
            title={
              query || params.has("type") || joining
                ? "No Hubs Match These Filters"
                : scope === "joined"
                  ? "You Haven’t Joined a Hub Yet"
                  : "Your Next Hub Starts Here"
            }
          >
            <p>
              Create a team, community, or study group. You can shape its rooms and roles as you go.
            </p>
            <Link className="alloy-secondary" to={alloyPath("/alloy/communities/new")}>
              Create Your First Hub
            </Link>
          </Empty>
        )
      )}
      {results.data?.next && (
        <button
          className="alloy-secondary"
          disabled={paging.pending}
          onClick={() => void paging.run(moreSearch)}
        >
          More Hubs
        </button>
      )}
    </div>
  );
}
const communityNameLimit = 100;
const communityDescriptionLimit = 4000;
const creationSteps = ["type", "details", "joining", "visibility", "review"] as const;
/** Joining policies a non-member can act on from Explore. Invite-only Hubs are never listed. */
const discoveryJoiningLabels = { public: "Open Joining", restricted: "Request to Join" } as const;
type CreationStep = (typeof creationSteps)[number];
const stepLabels: Record<CreationStep, string> = {
  type: "Type",
  details: "Details",
  joining: "Joining",
  visibility: "Visibility",
  review: "Review"
};
const joiningOptions = [
  {
    value: "invite-only",
    label: "Invite Only",
    description: "People join through an invitation from someone authorized to invite members."
  },
  {
    value: "request",
    label: "Request to Join",
    description:
      "People request membership, and someone authorized to manage membership approves or declines."
  },
  {
    value: "open",
    label: "Open Joining",
    description: "Anyone signed in can join without approval."
  }
] as const;
const listingOptions = [
  {
    value: "listed",
    label: "Listed",
    description: "Appears in Alloy’s hub directory and discovery search."
  },
  {
    value: "unlisted",
    label: "Unlisted",
    description:
      "Does not appear in discovery. People reach it through a direct link or invitation."
  }
] as const;
export function detailsErrors(name: string, description: string) {
  return {
    name: !name.trim()
      ? "Enter a name."
      : name.trim().length > communityNameLimit
        ? `Use ${communityNameLimit} characters or fewer for the name.`
        : "",
    description:
      description.length > communityDescriptionLimit
        ? `Use ${communityDescriptionLimit} characters or fewer for the description.`
        : ""
  };
}
export function DetailsFields({
  name,
  description,
  descriptionLabel,
  update,
  errors,
  rows = 3
}: {
  name: string;
  description: string;
  descriptionLabel: string;
  update: (field: "name" | "description", value: string) => void;
  errors: { name: string; description: string };
  rows?: number;
}) {
  return (
    <>
      <Field label="Hub Name">
        <input
          required
          maxLength={communityNameLimit}
          value={name}
          onChange={event => update("name", event.target.value)}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "space-name-error" : undefined}
        />
      </Field>
      {errors.name && (
        <p id="space-name-error" role="alert" className="alloy-error-text">
          {errors.name}
        </p>
      )}
      <Field label={descriptionLabel}>
        <textarea
          rows={rows}
          maxLength={communityDescriptionLimit}
          value={description}
          onChange={event => update("description", event.target.value)}
          aria-invalid={!!errors.description}
          aria-describedby={errors.description ? "space-description-error" : undefined}
        />
      </Field>
      {errors.description && (
        <p id="space-description-error" role="alert" className="alloy-error-text">
          {errors.description}
        </p>
      )}
    </>
  );
}

export function CommunitySetup() {
  const person = usePerson()!;
  return <SpaceCreation key={person.id} />;
}
function SpaceCreation() {
  const { home, loading, error: homeError, refresh } = useAlloy();
  const [query, setQuery] = useSearchParams();
  const navigate = useNavigate();
  const action = useAction();
  const isCurrentTask = useTaskScope("space-creation");
  const active = useActivePage();
  const draft = useCommunityDraft("new", {
    name: "",
    purpose: "",
    joiningPolicy: "invite-only",
    listingVisibility: "",
    template: "",
    clientId: crypto.randomUUID(),
    createdId: "",
    submissionStarted: 0
  });
  const {
    name,
    purpose,
    joiningPolicy,
    listingVisibility,
    template,
    createdId,
    submissionStarted
  } = draft.value;
  const templates = home?.templates || [];
  const selectedTemplate = templates.find(item => item.id === template);
  const selectedPurpose = selectedTemplate?.purposes.find(item => item.id === purpose);
  const availableJoiningOptions = joiningOptions.filter(option =>
    selectedTemplate?.joiningPolicies.includes(option.value)
  );
  const selectedJoining = availableJoiningOptions.find(option => option.value === joiningPolicy);
  const inviteOnly = joiningPolicy === "invite-only";
  const effectiveListing = inviteOnly ? "unlisted" : listingVisibility;
  const selectedListing = listingOptions.find(option => option.value === effectiveListing);
  const activeSteps = creationSteps.filter(item => !(inviteOnly && item === "visibility"));
  const rawStep = query.get("step") || "type";
  const requestedStep: CreationStep = creationSteps.includes(rawStep as CreationStep)
    ? (rawStep as CreationStep)
    : "type";
  const invalid = {
    name: detailsErrors(name, "").name,
    purpose: selectedPurpose ? "" : "Select a purpose."
  };
  const [errors, setErrors] = useState({ name: "", purpose: "" });
  const [joiningError, setJoiningError] = useState("");
  const [visibilityError, setVisibilityError] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const templatesReady = !!home?.templates;
  const step: CreationStep = createdId
    ? "review"
    : templatesReady && !selectedTemplate
      ? "type"
      : ["joining", "visibility", "review"].includes(requestedStep) &&
          (invalid.name || invalid.purpose)
        ? "details"
        : ["visibility", "review"].includes(requestedStep) && !selectedJoining
          ? "joining"
          : requestedStep === "visibility" && inviteOnly
            ? "review"
            : requestedStep === "review" && !selectedListing
              ? "visibility"
              : requestedStep;
  function go(next: CreationStep, replace = false) {
    setQuery(next === "type" ? {} : { step: next }, { replace });
  }
  useEffect(() => {
    if (templatesReady && step !== rawStep)
      setQuery(step === "type" ? {} : { step }, { replace: true });
  }, [templatesReady, step, rawStep, setQuery]);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [step]);
  function update(field: "name" | "purpose", value: string) {
    draft.update(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: "" }));
    action.clearError();
  }
  function continueDetails(event: FormEvent) {
    event.preventDefault();
    setErrors(invalid);
    if (!invalid.name && !invalid.purpose) go("joining");
  }
  function continueJoining(event: FormEvent) {
    event.preventDefault();
    if (!selectedJoining) {
      setJoiningError("Choose how people can join your hub.");
      return;
    }
    go(inviteOnly ? "review" : "visibility");
  }
  function continueVisibility(event: FormEvent) {
    event.preventDefault();
    if (!selectedListing) {
      setVisibilityError("Choose where people can find this hub.");
      return;
    }
    go("review");
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    if (step !== "review" || (!createdId && !selectedTemplate)) {
      go("type");
      return;
    }
    if (!createdId && (invalid.name || invalid.purpose)) {
      setErrors(invalid);
      go("details");
      return;
    }
    if (!createdId && !selectedJoining) {
      setJoiningError("Choose how people can join your hub.");
      go("joining");
      return;
    }
    if (!createdId && !selectedListing) {
      setVisibilityError("Choose where people can find this hub.");
      go("visibility");
      return;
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
              purpose: submitted.purpose,
              joiningPolicy: submitted.joiningPolicy,
              listingVisibility:
                submitted.joiningPolicy === "invite-only"
                  ? "unlisted"
                  : submitted.listingVisibility,
              template: submitted.template,
              accent: "#B5472E"
            });
      } catch (error) {
        if (active.current && error instanceof ServiceError && error.code === "VALIDATION")
          draft.updateIfUnchanged({ ...submitted, submissionStarted: 0 }, submitted);
        throw error;
      }
      if (!active.current) return;
      const acknowledged = { ...submitted, createdId: result.id };
      if (!draft.updateIfUnchanged(acknowledged, submitted)) return;
      await refresh();
      if (!isCurrentTask() || !draft.matches(acknowledged)) return;
      const created = await alloyApi.community(result.id, undefined, false, "rooms");
      if (!isCurrentTask() || !draft.matches(acknowledged)) return;
      const initialRoom =
        created.rooms.find(room => room.subject === selectedTemplate?.rooms[0]) || created.rooms[0];
      draft.clear(acknowledged);
      navigate(
        initialRoom
          ? alloyPath(`/alloy/messages/${initialRoom.id}`)
          : alloyPath(`/alloy/communities/${result.id}`),
        { replace: true }
      );
    });
  }
  const locked = action.pending || !!createdId || !!submissionStarted;
  const edit = (target: CreationStep, label: string) => (
    <button
      type="button"
      className="alloy-text-action"
      disabled={locked}
      onClick={() => go(target)}
      aria-label={label}
    >
      Edit
    </button>
  );
  return (
    <div className="alloy-page alloy-space-create">
      <PageTitle title="Create a Hub" />
      {step !== "review" && (
        <p className="alloy-lede">
          {step === "type" ? (
            "Choose the kind of hub you want to create."
          ) : selectedTemplate ? (
            selectedTemplate.name
          ) : createdId ? (
            "Your created hub"
          ) : (
            <InlineLoader label="Loading hub types…" />
          )}
        </p>
      )}
      <ol className="alloy-creation-progress" aria-label="Creation Progress">
        {activeSteps.map((item, index) => (
          <li
            key={item}
            data-current={step === item}
            data-complete={index < activeSteps.indexOf(step)}
            aria-current={step === item ? "step" : undefined}
          >
            {index > 0 && (
              <span className="alloy-creation-arrow" aria-hidden="true">
                →
              </span>
            )}
            <span className="alloy-creation-step-label">
              <span className="alloy-creation-step-mark" aria-hidden="true">
                {index < activeSteps.indexOf(step) ? <Check size={14} weight="bold" /> : index + 1}
              </span>
              {stepLabels[item]}
            </span>
          </li>
        ))}
      </ol>
      <ErrorNotice error={action.error || draft.error} />
      <ErrorNotice error={homeError} retry={() => void refresh()} />
      {createdId && (
        <p role="status" className="alloy-form-feedback">
          Your hub was created.{" "}
          {step === "review" ? (
            "Continue to open it."
          ) : (
            <button type="button" onClick={() => go("review")}>
              Continue to Hub
            </button>
          )}
        </p>
      )}
      {!!submissionStarted && !createdId && !action.pending && (
        <p role="status" className="alloy-form-feedback">
          Creation has not been confirmed. Your answers are kept unchanged so retrying cannot create
          a second hub.
          {step !== "review" && (
            <>
              {" "}
              <button type="button" onClick={() => go("review")}>
                Review and Retry
              </button>
            </>
          )}
        </p>
      )}
      {!templatesReady ? (
        loading ? (
          <Loading label="Loading Hub Types…" />
        ) : (
          !homeError && (
            <ErrorNotice error="Hub types could not be loaded." retry={() => void refresh()} />
          )
        )
      ) : step === "type" ? (
        <section className="alloy-creation-step" aria-label="Choose a Hub">
          <div className="alloy-space-types">
            {templates.map(item => (
              <button
                key={item.id}
                type="button"
                className="alloy-space-type-card"
                data-selected={template === item.id}
                aria-pressed={template === item.id}
                disabled={locked}
                onClick={() => {
                  draft.update(current => ({
                    ...current,
                    template: item.id,
                    purpose: item.purposes.some(option => option.id === current.purpose)
                      ? current.purpose
                      : "",
                    joiningPolicy: item.joiningPolicies.some(
                      policy => policy === current.joiningPolicy
                    )
                      ? current.joiningPolicy
                      : ""
                  }));
                  setErrors({ name: "", purpose: "" });
                  setJoiningError("");
                  action.clearError();
                  go("details");
                }}
              >
                <strong>{item.name}</strong>
                <p>{item.description}</p>
              </button>
            ))}
          </div>
        </section>
      ) : step === "details" ? (
        <form
          className="alloy-stack alloy-creation-step"
          aria-label="Hub Details"
          onSubmit={continueDetails}
          noValidate
        >
          <h2 ref={title} tabIndex={-1}>
            Details
          </h2>
          <fieldset className="alloy-stack alloy-form-fields" disabled={locked}>
            <Field label="Name" hint={`${name.length}/${communityNameLimit} characters`}>
              <input
                required
                maxLength={communityNameLimit}
                value={name}
                onChange={event => update("name", event.target.value)}
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "space-name-error" : undefined}
              />
            </Field>
            {errors.name && (
              <p id="space-name-error" className="alloy-error-text" role="alert">
                {errors.name}
              </p>
            )}
            <Field label="Purpose">
              <Select
                aria-label="Purpose"
                value={selectedPurpose ? purpose : ""}
                required
                disabled={locked}
                aria-invalid={!!errors.purpose}
                aria-describedby={errors.purpose ? "space-purpose-error" : undefined}
                onChange={event => update("purpose", event.target.value)}
              >
                <option value="" disabled>
                  Select a Purpose
                </option>
                {(selectedTemplate?.purposes || []).map(option => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>
            {errors.purpose && (
              <p id="space-purpose-error" className="alloy-error-text" role="alert">
                {errors.purpose}
              </p>
            )}
          </fieldset>
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() => go("type")}
            >
              Back
            </button>
            <button className="alloy-primary" disabled={action.pending}>
              Continue
            </button>
          </div>
        </form>
      ) : step === "joining" ? (
        <form
          className="alloy-stack alloy-creation-step"
          aria-label="Hub Joining"
          onSubmit={continueJoining}
          noValidate
        >
          <h2 ref={title} tabIndex={-1}>
            How Can People Join?
          </h2>
          <fieldset
            className="alloy-membership-options"
            disabled={locked}
            aria-label="How Can People Join?"
            aria-invalid={!!joiningError}
            aria-describedby={joiningError ? "space-joining-error" : undefined}
          >
            {availableJoiningOptions.map(option => (
              <label
                key={option.value}
                className="alloy-membership-option"
                data-selected={joiningPolicy === option.value}
              >
                <input
                  type="radio"
                  name="space-joining"
                  value={option.value}
                  checked={joiningPolicy === option.value}
                  onChange={() => {
                    draft.update(current => ({
                      ...current,
                      joiningPolicy: option.value
                    }));
                    setJoiningError("");
                    action.clearError();
                  }}
                  required
                />
                <span>
                  <strong>{option.label}</strong>
                  <br />
                  <span className="alloy-muted">{option.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {joiningError && (
            <p id="space-joining-error" role="alert" className="alloy-error-text">
              {joiningError}
            </p>
          )}
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() => go("details")}
            >
              Back
            </button>
            <button className="alloy-primary" disabled={action.pending}>
              Continue
            </button>
          </div>
        </form>
      ) : step === "visibility" ? (
        <form
          className="alloy-stack alloy-creation-step"
          aria-label="Hub Visibility"
          onSubmit={continueVisibility}
          noValidate
        >
          <h2 ref={title} tabIndex={-1}>
            Where Can People Find This Hub?
          </h2>
          <fieldset
            className="alloy-membership-options"
            disabled={locked}
            aria-label="Where Can People Find This Hub?"
            aria-invalid={!!visibilityError}
            aria-describedby={visibilityError ? "space-visibility-error" : undefined}
          >
            {listingOptions.map(option => (
              <label
                key={option.value}
                className="alloy-membership-option"
                data-selected={listingVisibility === option.value}
              >
                <input
                  type="radio"
                  name="space-visibility"
                  value={option.value}
                  checked={listingVisibility === option.value}
                  onChange={() => {
                    draft.update(current => ({
                      ...current,
                      listingVisibility: option.value
                    }));
                    setVisibilityError("");
                    action.clearError();
                  }}
                  required
                />
                <span>
                  <strong>{option.label}</strong>
                  <br />
                  <span className="alloy-muted">{option.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {visibilityError && (
            <p id="space-visibility-error" role="alert" className="alloy-error-text">
              {visibilityError}
            </p>
          )}
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending}
              onClick={() => go("joining")}
            >
              Back
            </button>
            <button className="alloy-primary" disabled={action.pending}>
              Continue
            </button>
          </div>
        </form>
      ) : (
        <form
          className="alloy-stack alloy-creation-step"
          aria-label="Create a Hub"
          onSubmit={create}
        >
          <h2 ref={title} tabIndex={-1}>
            Review your Hub
          </h2>
          <div className="alloy-space-review">
            <section className="alloy-space-review-section">
              <header>
                <h2>Hub Type</h2>
                {edit("type", "Edit hub type")}
              </header>
              <p>{selectedTemplate?.name || "Previously created hub"}</p>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Details</h2>
                {edit("details", "Edit hub details")}
              </header>
              <div>
                <strong>{name.trim()}</strong>
                <p>{selectedPurpose?.label || "Not set at creation."}</p>
              </div>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Joining</h2>
                {edit("joining", "Edit joining")}
              </header>
              <div>
                <strong>
                  {createdId && !selectedListing
                    ? "Open your hub to see how people can join."
                    : selectedJoining?.label || "Not set at creation."}
                </strong>
                <p>
                  {joiningPolicy === "invite-only"
                    ? "People join through an invitation."
                    : joiningPolicy === "request"
                      ? "Membership requests must be approved."
                      : "People can join without approval."}
                </p>
              </div>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Visibility</h2>
                {!inviteOnly && edit("visibility", "Edit visibility")}
              </header>
              <div>
                <strong>{selectedListing?.label || "Not set at creation."}</strong>
                <p>
                  {inviteOnly
                    ? "Invite-only Hubs are unlisted. People reach this Hub through an invitation."
                    : selectedListing?.description}
                </p>
              </div>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Starting Rooms</h2>
              </header>
              {selectedTemplate?.rooms.length ? (
                <div>
                  <ul className="alloy-space-review-channels">
                    {selectedTemplate.rooms.map(room => (
                      <li key={room}>
                        <ChatCircle size={20} aria-hidden="true" />#{room}
                      </li>
                    ))}
                  </ul>
                  <p className="alloy-muted">Default rooms for this Hub type.</p>
                </div>
              ) : (
                <p>Open your hub to see its rooms.</p>
              )}
            </section>
          </div>
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-secondary"
              disabled={action.pending || !!createdId}
              onClick={() => go("visibility")}
            >
              Back
            </button>
            <button className="alloy-primary" disabled={action.pending}>
              {action.pending ? (
                createdId ? (
                  <InlineLoader label="Opening Hub…" />
                ) : (
                  <InlineLoader label="Creating Hub…" />
                )
              ) : createdId ? (
                "Continue to Hub"
              ) : (
                "Create Hub"
              )}
            </button>
            {!createdId && (
              <span className="alloy-muted">You can manage rooms and members after creation.</span>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
