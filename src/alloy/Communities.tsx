import { HubBoard } from "./Board";
import { HubBriefing } from "./Briefing";
import { contributionPath } from "./workbenchNavigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type SetStateAction,
} from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Hash,
  Plus,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { alloyApi, assignableRole, type Role, type Community, type Member, type Person } from "./api";
import {
  useAction,
  useAlloy,
  useResource,
  useTaskScope,
  humanDate,
} from "./state";
import {
  Avatar,
  CommunityArtwork,
  ConversationCard,
  Empty,
  ErrorNotice,
  Field,
  Loading,
  Modal,
  PageTitle,
  Select,
  spaceTypeLabel,
  spacePurposeLabel,
  spaceListingLabel,
  membershipLabels,
} from "./ui";

import { RoomAccessFields, validateRoomAccess, type RoomAccess } from "./RoomAccess";

type DraftValue = string | number | boolean | string[];
function useActivePage() {
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  return active;
}
function useCommunityDraft<T extends Record<string, DraftValue>>(
  route: string,
  initial: T,
) {
  const person = usePerson()!;
  const key = `foundry:alloy:community-draft:${person.id}:${route}`;
  const [restored] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      const saved = JSON.parse(stored || "null");
      if (saved === null) return { value: initial, error: "", stored };
      if (typeof saved !== "object" || Array.isArray(saved))
        throw new Error("Invalid draft");
      const restored = { ...initial };
      for (const [field, fallback] of Object.entries(initial)) {
        const candidate = saved[field];
        if (
          Array.isArray(fallback)
            ? Array.isArray(candidate) &&
              candidate.every((item) => typeof item === "string")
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
        error:
          "This browser could not restore your draft. Review the fields before continuing.",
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
      setError(
        "This browser could not save your draft. Keep this page open until you finish.",
      );
    }
  }
  function matches(expected: T) {
    return JSON.stringify(current.current) === JSON.stringify(expected);
  }
  function updateIfUnchanged(next: T, expected: T) {
    if (!matches(expected)) return false;
    try {
      if (localStorage.getItem(key) !== lastStored.current) {
        setError(
          "This draft changed in another tab. Reload to use the latest answers.",
        );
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
      if (
        matches(expected) &&
        localStorage.getItem(key) === JSON.stringify(expected)
      )
        localStorage.removeItem(key);
    } catch {
      setError(
        "Your changes were saved, but this browser could not clear the local draft.",
      );
    }
  }
  return { value, update, clear, matches, updateIfUnchanged, error };
}

export function Communities() {
  const { home, loading, loadPage } = useAlloy(), paging = useAction();
  useEffect(() => { if (home && !Object.hasOwn(home.pages || {}, "discover")) void paging.run(() => loadPage("discover")); }, [home]);
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle title="Explore Hubs">
        <Link className="alloy-primary" to="/alloy/communities/new">
          <Plus size={18} /> Create a Hub
        </Link>
      </PageTitle>
      <p className="alloy-lede">
        Keep the conversation and the work together, with room for everyone
        involved.
      </p>
      <ErrorNotice error={paging.error} />
      {home?.communities.length ? (
        <div className="alloy-hub-list">
          {home.communities.map((community) => (
            <Link
              key={community.id}
              className="alloy-hub-list-row"
              to={`/alloy/communities/${community.id}`}
            >
              {community.artworkMediaId ? (
                <CommunityArtwork
                  mediaId={community.artworkMediaId}
                  name={community.name}
                />
              ) : (
                <UsersThree size={32} weight="light" />
              )}
              <div className="alloy-hub-list-copy">
              <h2>{community.name}</h2>
              <span className="alloy-eyebrow">{spaceTypeLabel(community.template)}</span>
              <p>
                {spacePurposeLabel(community, home.templates) ||
                  community.description ||
                  "Open this hub to see its members and Workbench."}
              </p>
              <span>
                {spaceListingLabel(community)} ·{" "}
                {membershipLabels[community.visibility]}
              </span>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <Empty title="Your Next Hub Starts Here">
          <p>
            Create a team, community, or study group. You can shape its rooms and
            roles as you go.
          </p>
          <Link className="alloy-secondary" to="/alloy/communities/new">
            Create Your First Hub
          </Link>
        </Empty>
      )}
      {home?.pages?.hubs && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(() => loadPage("hubs", undefined, home.pages?.hubs))}>More Joined Hubs</button>}
      {home?.pages?.discover && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(() => loadPage("discover", undefined, home.pages?.discover))}>More Hubs</button>}
    </div>
  );
}

const communityNameLimit = 100;
const communityDescriptionLimit = 4000;
const permissionLabels: Record<string, string> = {
  read: "Read Rooms",
  send: "Send Messages",
  call: "Calls (Unavailable)",
  manageRooms: "Manage Rooms",
  manageMembers: "Manage Members",
  manageInvites: "Manage Invitations",
  manageMessages: "Moderate Messages",
};
const creationSteps = ["type", "details", "joining", "visibility", "review"] as const;
type CreationStep = (typeof creationSteps)[number];
const stepLabels: Record<CreationStep, string> = {
  type: "Type",
  details: "Details",
  joining: "Joining",
  visibility: "Visibility",
  review: "Review",
};
const joiningOptions = [
  {
    value: "invite-only",
    label: "Invite Only",
    description:
      "People join through an invitation from someone authorized to invite members.",
  },
  {
    value: "request",
    label: "Request to Join",
    description:
      "People request membership, and someone authorized to manage membership approves or declines.",
  },
  {
    value: "open",
    label: "Open Joining",
    description: "Anyone signed in can join without approval.",
  },
] as const;
const listingOptions = [
  {
    value: "listed",
    label: "Listed",
    description: "Appears in Alloy’s hub directory and discovery search.",
  },
  {
    value: "unlisted",
    label: "Unlisted",
    description:
      "Does not appear in discovery. People reach it through a direct link or invitation.",
  },
] as const;
function detailsErrors(name: string, description: string) {
  return {
    name: !name.trim()
      ? "Enter a name."
      : name.trim().length > communityNameLimit
        ? `Use ${communityNameLimit} characters or fewer for the name.`
        : "",
    description:
      description.length > communityDescriptionLimit
        ? `Use ${communityDescriptionLimit} characters or fewer for the description.`
        : "",
  };
}
function DetailsFields({
  name,
  description,
  descriptionLabel,
  update,
  errors,
  rows = 3,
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
      <Field
        label="Name"
        hint={`${name.length}/${communityNameLimit} characters`}
      >
        <input
          required
          maxLength={communityNameLimit}
          value={name}
          onChange={(event) => update("name", event.target.value)}
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? "space-name-error" : undefined}
        />
      </Field>
      {errors.name && (
        <p id="space-name-error" role="alert" className="alloy-error-text">
          {errors.name}
        </p>
      )}
      <Field
        label={descriptionLabel}
        hint={`Optional · ${description.length}/${communityDescriptionLimit} characters`}
      >
        <textarea
          rows={rows}
          maxLength={communityDescriptionLimit}
          value={description}
          onChange={(event) => update("description", event.target.value)}
          aria-invalid={!!errors.description}
          aria-describedby={
            errors.description ? "space-description-error" : undefined
          }
        />
      </Field>
      {errors.description && (
        <p
          id="space-description-error"
          role="alert"
          className="alloy-error-text"
        >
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
    submissionStarted: 0,
  });
  const {
    name,
    purpose,
    joiningPolicy,
    listingVisibility,
    template,
    createdId,
    submissionStarted,
  } = draft.value;
  const templates = home?.templates || [];
  const selectedTemplate = templates.find((item) => item.id === template);
  const selectedPurpose = selectedTemplate?.purposes.find(
    (item) => item.id === purpose,
  );
  const availableJoiningOptions = joiningOptions.filter((option) =>
    selectedTemplate?.joiningPolicies.includes(option.value),
  );
  const selectedJoining = availableJoiningOptions.find(
    (option) => option.value === joiningPolicy,
  );
  const selectedListing = listingOptions.find(
    (option) => option.value === listingVisibility,
  );
  const rawStep = query.get("step") || "type";
  const requestedStep: CreationStep = creationSteps.includes(
    rawStep as CreationStep,
  )
    ? (rawStep as CreationStep)
    : "type";
  const invalid = {
    name: detailsErrors(name, "").name,
    purpose: selectedPurpose ? "" : "Select a purpose.",
  };
  const [errors, setErrors] = useState({ name: "", purpose: "" });
  const [joiningError, setJoiningError] = useState("");
  const [visibilityError, setVisibilityError] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const templatesReady = !!home?.templates;
  const step: CreationStep =
    createdId
      ? "review"
      : templatesReady && !selectedTemplate
        ? "type"
        : ["joining", "visibility", "review"].includes(requestedStep) &&
          (invalid.name || invalid.purpose)
          ? "details"
          : ["visibility", "review"].includes(requestedStep) && !selectedJoining
            ? "joining"
            : requestedStep === "review" && !selectedListing
              ? "visibility"
              : requestedStep;
  function go(next: CreationStep, replace = false) {
    setQuery(next === "type" ? {} : { step: next }, { replace });
  }
  useEffect(() => {
    if (templatesReady && step !== rawStep) go(step, true);
  }, [templatesReady, step, rawStep]);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [step]);
  function update(field: "name" | "purpose", value: string) {
    draft.update((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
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
    go("visibility");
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
              listingVisibility: submitted.listingVisibility,
              template: submitted.template,
              accent: "#FFBF00",
            });
      } catch (error) {
        if (
          active.current &&
          error instanceof ServiceError &&
          error.code === "VALIDATION"
        )
          draft.updateIfUnchanged(
            { ...submitted, submissionStarted: 0 },
            submitted,
          );
        throw error;
      }
      if (!active.current) return;
      const acknowledged = { ...submitted, createdId: result.id };
      if (!draft.updateIfUnchanged(acknowledged, submitted)) return;
      await refresh();
      if (!isCurrentTask() || !draft.matches(acknowledged)) return;
      const created = await alloyApi.community(result.id);
      if (!isCurrentTask() || !draft.matches(acknowledged)) return;
      const initialRoom =
        created.rooms.find(
          (room) => room.subject === selectedTemplate?.rooms[0],
        ) || created.rooms[0];
      draft.clear(acknowledged);
      navigate(
        initialRoom
          ? `/alloy/messages/${initialRoom.id}`
          : `/alloy/communities/${result.id}`,
        { replace: true },
      );
    });
  }
  const locked = action.pending || !!createdId || !!submissionStarted;
  const edit = (target: CreationStep, label: string) => (
    <button
      type="button"
      className="alloy-secondary"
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
      <p className="alloy-lede">
        {step === "type"
          ? "Choose the kind of hub you want to create."
          : selectedTemplate
            ? selectedTemplate.name
            : createdId
              ? "Your created hub"
              : "Loading hub types…"}
      </p>
      <ol className="alloy-creation-progress" aria-label="Creation Progress">
        {creationSteps.map((item, index) => (
          <li
            key={item}
            data-current={step === item}
            aria-current={step === item ? "step" : undefined}
          >
            {index > 0 && (
              <span className="alloy-creation-arrow" aria-hidden="true">
                →
              </span>
            )}
            <span>{stepLabels[item]}</span>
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
          Creation has not been confirmed. Your answers are kept unchanged so
          retrying cannot create a second hub.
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
            <ErrorNotice
              error="Hub types could not be loaded."
              retry={() => void refresh()}
            />
          )
        )
      ) : step === "type" ? (
        <section className="alloy-creation-step" aria-label="Choose a Hub">
          <div className="alloy-space-types">
            {templates.map((item) => (
              <button
                key={item.id}
                type="button"
                className="alloy-space-type-card"
                data-selected={template === item.id}
                aria-pressed={template === item.id}
                disabled={locked}
                onClick={() => {
                  draft.update((current) => ({
                    ...current,
                    template: item.id,
                    purpose: item.purposes.some(
                      (option) => option.id === current.purpose,
                    )
                      ? current.purpose
                      : "",
                    joiningPolicy: item.joiningPolicies.some(
                      (policy) => policy === current.joiningPolicy,
                    )
                      ? current.joiningPolicy
                      : "",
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
          <fieldset className="alloy-stack" disabled={locked}>
            <Field
              label="Name"
              hint={`${name.length}/${communityNameLimit} characters`}
            >
              <input
                required
                maxLength={communityNameLimit}
                value={name}
                onChange={(event) => update("name", event.target.value)}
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
                aria-describedby={
                  errors.purpose ? "space-purpose-error" : undefined
                }
                onChange={(event) => update("purpose", event.target.value)}
              >
                <option value="" disabled>Select a Purpose</option>
                {(selectedTemplate?.purposes || []).map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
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
            {availableJoiningOptions.map((option) => (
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
                    draft.update((current) => ({
                      ...current,
                      joiningPolicy: option.value,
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
            aria-describedby={
              visibilityError ? "space-visibility-error" : undefined
            }
          >
            {listingOptions.map((option) => (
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
                    draft.update((current) => ({
                      ...current,
                      listingVisibility: option.value,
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
            <p
              id="space-visibility-error"
              role="alert"
              className="alloy-error-text"
            >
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
            Review and Create
          </h2>
          <div className="alloy-panel alloy-space-review">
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
              <dl className="alloy-space-review-details">
                <dt>Name</dt>
                <dd>{name.trim()}</dd>
                <dt>Purpose</dt>
                <dd>{selectedPurpose?.label || "Not set at creation."}</dd>
              </dl>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Joining</h2>
                {edit("joining", "Edit joining")}
              </header>
              <p>
                {createdId && !selectedListing
                  ? "Open your hub to see how people can join."
                  : selectedJoining?.label || "Not set at creation."}
              </p>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Visibility</h2>
                {edit("visibility", "Edit visibility")}
              </header>
              <p>{selectedListing?.label || "Not set at creation."}</p>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Starting Rooms</h2>
              </header>
              {selectedTemplate?.rooms.length ? (
                <ul className="alloy-space-review-channels">
                  {selectedTemplate.rooms.map((room) => (
                    <li key={room}>
                      <Hash size={16} aria-hidden="true" />
                      {room}
                    </li>
                  ))}
                </ul>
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
              {action.pending
                ? createdId
                  ? "Opening Hub…"
                  : "Creating Hub…"
                : createdId
                  ? "Continue to Hub"
                  : "Create a Hub"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function CommunityAppearanceForm({
  community,
  done,
}: {
  community: Community;
  done?: () => Promise<void>;
}) {
  const { refresh } = useAlloy();
  const draft = useCommunityDraft(`${community.id}/settings/appearance`, {
    name: community.name,
    description: community.description,
    visibility: community.visibility,
  });
  const { name, description, visibility } =
    draft.value;
  const action = useAction(),
    active = useActivePage();
  const [errors, setErrors] = useState({ name: "", description: "" });
  const [saved, setSaved] = useState(false);
  function update(field: "name" | "description", value: string) {
    draft.update((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setSaved(false);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = detailsErrors(name, description);
    setErrors(invalid);
    if (invalid.name || invalid.description) return;
    const submitted = draft.value;
    draft.update(submitted);
    await action.run(async () => {
      if (!Object.hasOwn(membershipLabels, visibility))
        throw new Error("Choose who can join your hub.");
      if (
        community.listingVisibility &&
        community.template === "project" &&
        visibility === "public"
      )
        throw new Error("Teams support invitations or membership requests.");
      await alloyApi.saveCommunity(
        {
          name: name.trim(),
          description,
          visibility,
          accent: "#FFBF00",
        },
        community.id,
      );
      await refresh();
      if (!active.current || !draft.matches(submitted)) return;
      draft.clear(submitted);
      setSaved(true);
      await done?.();
    });
  }
  return (
    <div className="alloy-hub-edit">
      <div>
      <form
        className="alloy-stack"
        onSubmit={submit}
        aria-label="Hub Appearance"
      >
        <ErrorNotice error={action.error || draft.error} />
        {saved && (
          <p role="status" className="alloy-form-feedback">
            Hub changes saved.
          </p>
        )}
        <fieldset
          className="alloy-stack"
          disabled={action.pending}
        >
          <DetailsFields
            name={name}
            description={description}
            descriptionLabel="What Brings You Together?"
            rows={4}
            update={update}
            errors={errors}
          />
          <Field label="Joining">
            <Select
              value={visibility}
              onChange={(event) => {
                draft.update((current) => ({
                  ...current,
                  visibility: event.target.value as Community["visibility"],
                }));
                setSaved(false);
              }}
            >
              {Object.entries(membershipLabels)
                .filter(([value]) =>
                  value !== "public" ||
                  !community.listingVisibility ||
                  community.template !== "project",
                )
                .map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
            </Select>
          </Field>
        </fieldset>
        <div className="alloy-hub-save-actions">
          <button
            className="alloy-primary"
            disabled={action.pending}
          >
            {action.pending ? "Saving…" : "Save Changes"}
          </button>
          <Link to={`/alloy/communities/${community.id}`}>
            Back to Hub
          </Link>
        </div>
      </form>
      <DeleteCommunity community={community} />
      </div>

    </div>
  );
}

export function CommunityScreen() {
  const { communityId = "" } = useParams(), [query] = useSearchParams();
  return query.get("view") === "board" ? <HubBoard key={communityId} communityId={communityId} /> : <CommunityWorkspace />;
}
function CommunityWorkspace() {
  const { communityId = "" } = useParams(),
    [query] = useSearchParams(),
    navigate = useNavigate(),
    person = usePerson()!,
    global = useAlloy();
  const accessEpoch = useRef(0), isCurrentTask = useTaskScope(communityId);
  const briefingVisitId = useMemo(() => crypto.randomUUID(), [communityId]);
  const state = useResource(
    (signal) => alloyApi.community(communityId, signal, !query.has("view") || query.get("view") === "overview", "work"),
    `${communityId}:${query.get("view") || "overview"}`,
  );
  useEffect(() => global.messaging.onEvent(event => {
    if (event.type === "reset" || event.type === "conversation.revoked" || /^(access|membership|community)\./.test(event.type)) { accessEpoch.current++; state.invalidate(); void state.refresh(); }
    else if ((event.communityId === communityId || event.conversation?.communityId === communityId) && query.get("view") === "work" && /^(artifact|request|pin)\./.test(event.type)) void state.refresh();
  }), [communityId, query.get("view"), global.messaging, state.refresh]);
  const paging = useAction();
  async function loadMoreWork() {
    const next = state.data?.next; if (!next) return;
    const epoch = accessEpoch.current;
    const page = await alloyApi.community(communityId, undefined, false, "work", next);
    if (!isCurrentTask() || epoch !== accessEpoch.current) return;
    state.setData(previous => previous ? { ...page, artifacts: [...new Map([...previous.artifacts, ...page.artifacts].map(a => [a.id, a])).values()] } : page);
  }
  const action = useAction(async () => {
    await state.refresh();
    await global.refresh();
  });
  if (state.loading) return <Loading />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/communities">Explore Hubs</Link>
      </div>
    );
  const { community, joined, requested, artifacts = [] } = state.data;
  const view = query.get("view") || "overview";
  const isOverview = view === "overview";
  if (!isOverview && view !== "work")
    return (
      <div className="alloy-page">
        <Empty title="This Page Is Unavailable">
          <Link to={`/alloy/communities/${communityId}`}>Back to Briefing</Link>
        </Empty>
      </div>
    );
  const typeLabel = spaceTypeLabel(community.template);
  const purposeLabel = spacePurposeLabel(community, global.home?.templates);
  const membershipControls = !joined ? (
    community.visibility === "private" ? (
      <p className="alloy-muted">
        Invite only. Ask someone authorized to invite members for an invitation.
      </p>
    ) : (
      <button
        className="alloy-primary"
        disabled={action.pending || !!requested}
        onClick={() =>
          void action.run(() => alloyApi.communityAction(communityId, "join"))
        }
      >
        {requested
          ? "Membership Requested"
          : community.visibility === "restricted"
            ? "Request to Join"
            : `Join ${typeLabel.toLowerCase()}`}
      </button>
    )
  ) : (
    <div className="alloy-actions">
      {person.id !== community.ownerId && (
        <button
          disabled={action.pending}
          onClick={() =>
            void action.run(async () => {
              await alloyApi.communityAction(communityId, "leave");
              navigate("/alloy/communities");
            })
          }
        >
          Leave {typeLabel.toLowerCase()}
        </button>
      )}
    </div>
  );
  return (
    <div className="alloy-page">
      <ErrorNotice error={state.error || action.error || paging.error} />
      {isOverview && joined ? <HubBriefing key={communityId} visitId={briefingVisitId} community={community} purpose={purposeLabel || community.description || ""} controls={membershipControls} /> : isOverview ? (
        <section className="alloy-section alloy-stack alloy-space-overview">
          <div>
            <p className="alloy-eyebrow">{typeLabel}</p>
            <h2>Briefing</h2>
          </div>
          {community.description && <p>{community.description}</p>}
          <dl className="alloy-space-overview-details">
            <div>
              <dt>Name</dt>
              <dd>{community.name}</dd>
            </div>
            {community.purpose && (
              <div>
                <dt>Purpose</dt>
                <dd>
                  {purposeLabel ||
                    (global.loading ? "Loading purpose…" : "Purpose unavailable")}
                </dd>
              </div>
            )}
            <div>
              <dt>Joining</dt>
              <dd>{membershipLabels[community.visibility]}</dd>
            </div>
            <div>
              <dt>Visibility</dt>
              <dd>{spaceListingLabel(community)}</dd>
            </div>
            {typeof community.memberCount === "number" && (
              <div>
                <dt>Members</dt>
                <dd>{community.memberCount}</dd>
              </div>
            )}
          </dl>
          {community.projectId && (
            <Link
              to={`/projects/${encodeURIComponent(community.projectId)}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open Foundry Project (Opens in a New Tab)"
            >
              Open Foundry Project <ArrowUpRight size={18} />
            </Link>
          )}
          {membershipControls}
        </section>
      ) : (
        <section className="alloy-section">
          <div className="alloy-section-title">
            <h2>Workbench</h2>
          </div>
          {artifacts.length ? (
            <div className="alloy-card-grid">
              {artifacts.map((artifact) => (
                <Link
                  className="alloy-panel"
                  key={artifact.id}
                  to={contributionPath(artifact.conversationId, artifact.id, `/alloy/communities/${communityId}?view=work`)}
                >
                  <h3>{artifact.title}</h3>
                  <p>
                    {artifact.kind} · Iteration {artifact.latestVersion}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <Empty
              title={
                joined
                  ? "No Contributions Here Yet"
                  : "Join to See This Hub’s Workbench"
              }
            >
              <p>
                {joined
                  ? "Contributions in rooms you can access will appear here."
                  : "Workbench is available to members with room access."}
              </p>
            </Empty>
          )}
          {state.data.next && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(loadMoreWork)}>More Contributions</button>}
          {!joined && membershipControls}
        </section>
      )}
    </div>
  );
}

export function CommunitySettings() {
  const { communityId = "", section = "appearance" } = useParams(),
    person = usePerson()!,
    global = useAlloy();
  const accessEpoch = useRef(0), isCurrentTask = useTaskScope(communityId);
  const state = useResource(
    (signal) => alloyApi.community(communityId, signal, false, section),
    `${communityId}:${section}`,
  );
  useEffect(() => global.messaging.onEvent(event => {
    if (event.communityId === communityId || event.type === "reset" || /^(access|membership)\./.test(event.type)) { accessEpoch.current++; state.invalidate(); void state.refresh(); }
  }), [communityId, section, global.messaging, state.refresh]);
  const paging = useAction();
  async function loadMore() {
    const next = state.data?.next; if (!next) return;
    const epoch = accessEpoch.current;
    const page = await alloyApi.community(communityId, undefined, false, section, next);
    if (!isCurrentTask() || epoch !== accessEpoch.current) return;
    state.setData(previous => previous ? { ...page,
      members: [...new Map([...previous.members, ...page.members].map(m => [m.profileId, m])).values()],
      profiles: [...new Map([...previous.profiles, ...page.profiles].map(p => [p.id, p])).values()],
      rooms: [...new Map([...previous.rooms, ...page.rooms].map(r => [r.id, r])).values()],
      invites: [...new Map([...previous.invites, ...page.invites].map(i => [i.id, i])).values()],
    } : page);
  }
  const done = async () => {
    await state.refresh();
    await global.refresh();
  };
  if (state.loading) return <Loading />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/communities">Explore Hubs</Link>
      </div>
    );
  const { community, members, profiles, permissions, invites, rooms, joined } =
    state.data;
  const sections = [
    { id: "appearance", label: "Appearance", allowed: permissions.owner },
    { id: "members", label: "Members", allowed: joined },
    { id: "roles", label: "Roles", allowed: permissions.owner },
    {
      id: "invitations",
      label: "Invitations",
      allowed: permissions.manageInvites,
    },
    { id: "rooms", label: "Rooms", allowed: permissions.manageRooms },
  ];
  const active = section === "ownership" ? { id: "ownership", label: "Transfer Ownership", allowed: permissions.owner } : sections.find((item) => item.id === section);
  return (
    <div className="alloy-page alloy-hub-settings-page">
      <Link className="alloy-back" to={`/alloy/communities/${communityId}`}>
        <ArrowLeft size={17} /> Back to Hub
      </Link>
      <PageTitle
        eyebrow={`${spaceTypeLabel(community.template)} Settings`}
        title={active?.label || "Page Unavailable"}
      >
        {permissions.owner && section !== "ownership" && <Link className="alloy-secondary" to={`/alloy/communities/${communityId}/settings/ownership`}>Transfer Ownership</Link>}
      </PageTitle>
      <ErrorNotice error={state.error || paging.error} />
      <div className="alloy-settings-layout alloy-hub-settings">
        <nav
          className="alloy-hub-settings-nav"
          aria-label="Hub Settings"
        >
          {sections
            .filter((item) => item.allowed)
            .map((item) => (
              <Link
                key={item.id}
                className={item.id === section ? "active" : undefined}
                aria-current={item.id === section ? "page" : undefined}
                to={`/alloy/communities/${communityId}/settings${item.id === "appearance" ? "" : `/${item.id}`}`}
              >
                {item.label}
              </Link>
            ))}
        </nav>
        <div
          className="alloy-settings-content"
          key={`${person.id}:${communityId}:${section}`}
        >
          {!active ? (
            <Empty title="This Settings Page Is Unavailable" />
          ) : !active.allowed ? (
            <Empty title="You Don’t Have Permission to Open These Settings">
              <p>Your hub role controls which settings you can manage.</p>
            </Empty>
          ) : (
            <>
              {section === "appearance" && (
                <>
                  <CommunityAppearanceForm community={community} done={done} />
                </>
              )}
              {section === "ownership" && <TransferOwnership community={community} members={members} profiles={profiles} done={done} />}
              {section === "members" && (
                <MembersPanel
                  community={community}
                  members={members}
                  profiles={profiles}
                  canManage={permissions.manageMembers}
                  done={done}
                />
              )}
              {section === "roles" && (
                <RolesPanel community={community} done={done} />
              )}
              {section === "invitations" && (
                <Invitations
                  community={community}
                  invites={invites}
                  done={done}
                />
              )}
              {section === "rooms" && (
                <>
                  <RoomEditor community={community} done={done} />
                  <section className="alloy-section">
                    <h2>Existing Rooms</h2>
                    <div className="alloy-card-grid">
                      {rooms.map((room) => (
                        <ConversationCard key={room.id} conversation={room} />
                      ))}
                    </div>
                  </section>
                </>
              )}
            </>
          )}
          {state.data.next && <button className="alloy-secondary" disabled={paging.pending} onClick={() => void paging.run(loadMore)}>Load More</button>}
        </div>
      </div>
    </div>
  );
}

function DeleteCommunity({ community }: { community: Community }) {
  const active = useActivePage();
  const [open, setOpen] = useState(false),
    [confirmName, setConfirmName] = useState("");
  const navigate = useNavigate(),
    global = useAlloy(),
    action = useAction();
  return (
    <div className="alloy-danger-zone">
      <button
        onClick={() => {
          setConfirmName("");
          setOpen(true);
        }}
      >
        Delete Hub
      </button>
      {open && (
        <Modal
          title="Delete Hub"
          close={() => {
            if (!action.pending) setOpen(false);
          }}
        >
          <form
            className="alloy-stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (confirmName !== community.name) return;
              void action.run(async () => {
                await alloyApi.communityAction(community.id, "delete");
                if (active.current)
                  navigate("/alloy/communities", { replace: true });
                await global.refresh();
              });
            }}
          >
            <p>
              This removes the hub and access to its rooms. Type{" "}
              <strong>{community.name}</strong> to confirm.
            </p>
            <Field label="Hub Name">
              <input
                value={confirmName}
                disabled={action.pending}
                onChange={(event) => setConfirmName(event.target.value)}
              />
            </Field>
            <ErrorNotice error={action.error} />
            <button
              className="alloy-danger"
              disabled={confirmName !== community.name || action.pending}
            >
              Delete Hub
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}

function RoomEditor({
  community,
  done,
}: {
  community: Community;
  done: () => Promise<void>;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/rooms`, {
    subject: "",
    fluxEnabled: false as boolean,
    readMode: "",
    sendMode: "",
    read: [] as string[],
    send: [] as string[],
  });
  const action = useAction(),
    navigate = useNavigate();
  const active = useActivePage();
  const [nameError, setNameError] = useState("");
  const permissions: RoomAccess = {
    ...(draft.value.readMode === "selected" || (!draft.value.readMode && draft.value.read.length) ? { read: draft.value.read } : {}),
    ...(draft.value.sendMode === "selected" || (!draft.value.sendMode && draft.value.send.length) ? { send: draft.value.send } : {}),
  };
  return (
    <form
      className="alloy-stack"
      aria-label="Create a Room"
      onSubmit={(event) => {
        event.preventDefault();
        if (!draft.value.subject.trim()) {
          setNameError("Enter a room name.");
          return;
        }
        setNameError("");
        void action.run(async () => {
          validateRoomAccess(permissions);
          const result = await alloyApi.createRoom(community.id, {
            subject: draft.value.subject.trim(),
            fluxEnabled: !!community.permissions?.owner && draft.value.fluxEnabled === true,
            permissions,
          });
          draft.clear();
          if (active.current) {
            navigate(`/alloy/messages/${result.id}`);
            await done();
          }
        });
      }}
    >
      <h2>Create a Room</h2>
      <ErrorNotice error={action.error || draft.error} />
      <fieldset className="alloy-stack" disabled={action.pending}>
        <Field label="Room Name">
          <input
            required
            maxLength={100}
            value={draft.value.subject}
            aria-invalid={!!nameError}
            aria-describedby={nameError ? "room-name-error" : undefined}
            onChange={(event) =>
              draft.update((current) => ({
                ...current,
                subject: event.target.value,
              }))
            }
          />
        </Field>
        {nameError && (
          <p className="alloy-error-text" id="room-name-error" role="alert">
            {nameError}
          </p>
        )}
        <RoomAccessFields roles={community.roles} value={permissions} onChange={next => draft.update(current => ({
          ...current, readMode: next.read === undefined ? "default" : "selected", sendMode: next.send === undefined ? "default" : "selected", read: next.read || [], send: next.send || [],
        }))} />
        {community.permissions?.owner && <label className="alloy-check"><input type="checkbox" checked={draft.value.fluxEnabled === true} onChange={event => draft.update(current => ({ ...current, fluxEnabled: event.target.checked }))} />Allow Flux AI in This Room</label>}
        <button className="alloy-primary" disabled={action.pending}>
          {action.pending ? "Creating…" : "Create a Room"}
        </button>
      </fieldset>
    </form>
  );
}

function Invitations({
  community,
  invites,
  done,
}: {
  community: Community;
  invites: Awaited<ReturnType<typeof alloyApi.community>>["invites"];
  done: () => Promise<void>;
}) {
  const action = useAction(done);
  return (
    <div className="alloy-stack">
      <InviteCreator community={community} done={done} />
      <section className="alloy-section alloy-stack">
        <h2>Existing Invitations</h2>
        <ErrorNotice error={action.error} />
        {invites.length ? (
          invites.map((invite) => (
            <div className="alloy-list-row" key={invite.id}>
              <div>
                <strong>Invitation</strong>
                <p>Expires {humanDate(invite.expiresAt)}</p>
              </div>
              <button
                className="alloy-secondary"
                disabled={action.pending || !!invite.revokedAt}
                onClick={() =>
                  void action.run(() =>
                    alloyApi.revokeInvite(community.id, invite.id),
                  )
                }
              >
                {invite.revokedAt ? "Revoked" : "Revoke"}
              </button>
            </div>
          ))
        ) : (
          <p className="alloy-muted">No invitations have been created.</p>
        )}
      </section>
    </div>
  );
}

function InviteCreator({
  community,
  done,
}: {
  community: Community;
  done: () => Promise<void>;
}) {
  const draft = useCommunityDraft(`${community.id}/settings/invitations`, {
    hours: 24,
    uses: 1,
    roles: community.roles.some((role) => role.id === "member")
      ? ["member"]
      : ([] as string[]),
  });
  const { hours, uses } = draft.value;
  const roles = draft.value.roles.filter(id => id !== "owner");
  const [url, setUrl] = useState(""),
    [copied, setCopied] = useState(false);
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-stack"
      aria-label="Create Invitation"
      onSubmit={(event) => {
        event.preventDefault();
        if (url) return;
        void action.run(async () => {
          const result = await alloyApi.invite(community.id, {
            expiresInHours: hours,
            maxUses: uses,
            roleIds: roles,
          });
          if (active.current)
            setUrl(
              `${window.location.origin}/alloy/invites/${encodeURIComponent(result.token)}`,
            );
          draft.clear();
          if (active.current) await done();
        });
      }}
    >
      <h2>Create an Invitation</h2>
      <ErrorNotice error={action.error || draft.error} />
      {url ? (
        <>
          <Field label="Invitation Link">
            <input
              readOnly
              value={url}
              onFocus={(event) => event.target.select()}
            />
          </Field>
          <div className="alloy-actions">
            <button
              type="button"
              className="alloy-primary"
              disabled={action.pending}
              onClick={() =>
                void action.run(async () => {
                  await navigator.clipboard.writeText(url);
                  setCopied(true);
                })
              }
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
              {copied ? "Copied" : "Copy Invitation"}
            </button>
            <button
              type="button"
              onClick={() => {
                setUrl("");
                setCopied(false);
              }}
            >
              Create Another Invitation
            </button>
          </div>
          <p className="alloy-muted">
            The link expires in {hours} hours and can be used {uses}{" "}
            {uses === 1 ? "time" : "times"}. Anyone you share it with can accept
            it.
          </p>
        </>
      ) : (
        <fieldset className="alloy-stack" disabled={action.pending}>
          <div className="alloy-form-row">
            <Field label="Expires After">
              <Select
                value={String(hours)}
                onChange={(event) =>
                  draft.update((current) => ({
                    ...current,
                    hours: Number(event.target.value),
                  }))
                }
              >
                <option value={1}>1 Hour</option>
                <option value={24}>24 Hours</option>
                <option value={168}>7 Days</option>
              </Select>
            </Field>
            <Field label="Maximum Uses">
              <input
                type="number"
                min={1}
                max={100}
                required
                value={uses}
                onChange={(event) =>
                  draft.update((current) => ({
                    ...current,
                    uses: Number(event.target.value),
                  }))
                }
              />
            </Field>
          </div>
          <fieldset>
            <legend>Roles on Joining</legend>
            <p className="alloy-muted">
              People accepting this link receive the selected roles and their
              permissions.
            </p>
            <div className="alloy-invitation-role-options">{community.roles.filter(assignableRole).map((role) => (
              <label key={role.id} className="alloy-invitation-role-option">
                <input
                  type="checkbox"
                  checked={roles.includes(role.id)}
                  onChange={(event) =>
                    draft.update((current) => ({
                      ...current,
                      roles: event.target.checked
                        ? [...current.roles, role.id]
                        : current.roles.filter((id) => id !== role.id),
                    }))
                  }
                />
                <span>
                  {role.name}
                  <small>
                    {role.permissions
                      .map(
                        (permission) =>
                          permissionLabels[permission] || permission,
                      )
                      .join(", ") || "No permissions"}
                  </small>
                </span>
              </label>
            ))}</div>
          </fieldset>
          <button className="alloy-primary" disabled={action.pending}>
            {action.pending ? "Creating…" : "Create Invitation"}
          </button>
        </fieldset>
      )}
    </form>
  );
}

function TransferOwnership({ community, members, profiles, done }: {
  community: Community; members: Member[]; profiles: Person[]; done: () => Promise<void>;
}) {
  const person = usePerson()!, navigate = useNavigate(), action = useAction(), active = useActivePage();
  const [recipientId, setRecipientId] = useState("");
  const [review, setReview] = useState(false);
  const eligible = members.filter(member => member.state === "active" && member.profileId !== community.ownerId)
    .flatMap(member => { const profile = profiles.find(profile => profile.id === member.profileId); return profile ? [profile] : []; });
  const recipient = eligible.find(profile => profile.id === recipientId);
  if (person.id !== community.ownerId) return <ErrorNotice error="Only the current hub owner can transfer ownership." />;
  return <section className="alloy-stack" aria-label="Transfer Ownership">
    <ErrorNotice error={action.error} />
    {!eligible.length ? <>
      <p>Add another member to transfer ownership.</p>
      <div className="alloy-actions"><Link className="alloy-secondary" to={`/alloy/communities/${community.id}/settings/invitations`}>Invite Member</Link></div>
    </> : <form className="alloy-stack" onSubmit={event => {
      event.preventDefault();
      if (!recipient || action.pending) return;
      if (!review) { setReview(true); return; }
      void action.run(async () => {
        await alloyApi.communityAction(community.id, "transfer", { profileId: recipient.id });
        if (active.current) navigate(`/alloy/communities/${community.id}/settings/members`, { replace: true });
        await done();
      });
    }}>
      <Field label="New Owner"><Select value={recipientId} disabled={action.pending || review} onChange={event => { setRecipientId(event.target.value); setReview(false); }}>
        <option value="" disabled>Select a Member</option>
        {eligible.map(profile => <option key={profile.id} value={profile.id}>{profile.name}{profile.handle ? ` (@${profile.handle})` : ""}</option>)}
      </Select></Field>
      {review && recipient && <div className="alloy-stack" role="region" aria-label="Confirm Ownership Transfer">
        <h2>Confirm Transfer</h2>
        <div className="alloy-person"><Avatar person={recipient} /><div><strong>{recipient.name}</strong>{recipient.handle && <p>@{recipient.handle}</p>}</div></div>
        <p>{recipient.name} will own this hub and control its roles, settings, and deletion. You will no longer be the owner.</p>
      </div>}
      <div className="alloy-actions">
        <button className="alloy-primary" disabled={!recipient || action.pending}>{action.pending ? "Transferring…" : review ? "Confirm Transfer" : "Review Transfer"}</button>
        {review ? <button type="button" disabled={action.pending} onClick={() => setReview(false)}>Cancel</button> : <Link to={`/alloy/communities/${community.id}/settings`}>Cancel</Link>}
      </div>
    </form>}
  </section>;
}

function MembersPanel({
  community,
  members,
  profiles,
  canManage,
  done,
}: {
  community: Community;
  members: Member[];
  profiles: Person[];
  canManage: boolean;
  done: () => Promise<void>;
}) {
  const person = usePerson()!,
    action = useAction(done);
  return (
    <section aria-label="Hub Members">
      <ErrorNotice error={action.error} />
      <div className="alloy-stack">
        {members
          .filter((m) => m.state !== "removed")
          .map((member) => {
            const profile = profiles.find((p) => p.id === member.profileId);
            return (
              <div className="alloy-member" key={member.profileId}>
                <div className="alloy-list-row">
                  <div className="alloy-person">
                    <Avatar person={profile} />
                    <div>
                      <strong>{profile?.name || "Hub member"}</strong>
                      <p>
                        {member.profileId === community.ownerId
                          ? "Owner"
                          : member.state === "requested"
                            ? "Requested membership"
                            : member.roleIds
                                .map(
                                  (id) =>
                                    community.roles.find((role) => role.id === id)?.name,
                                )
                                .filter(Boolean)
                                .join(", ") || "Member"}
                      </p>
                    </div>
                  </div>
                  {canManage &&
                    member.profileId !== community.ownerId &&
                    member.profileId !== person.id && (
                      <button
                        aria-label={`Remove ${profile?.name || "member"}`}
                        className="alloy-icon"
                        disabled={action.pending}
                        onClick={() =>
                          void action.run(() =>
                            alloyApi.communityAction(
                              community.id,
                              "remove-member",
                              { profileId: member.profileId },
                            ),
                          )
                        }
                      >
                        <X size={19} />
                      </button>
                    )}
                </div>
                {canManage && member.state === "requested" && (
                  <button
                    className="alloy-secondary"
                    disabled={action.pending}
                    onClick={() =>
                      void action.run(() =>
                        alloyApi.communityAction(
                          community.id,
                          "approve-member",
                          { profileId: member.profileId },
                        ),
                      )
                    }
                  >
                    Approve Membership
                  </button>
                )}
                {person.id === community.ownerId &&
                  member.state === "active" &&
                  member.profileId !== community.ownerId && (
                    <div className="alloy-role-options">
                      {community.roles.filter(assignableRole).map((role) => (
                        <label className="alloy-check" key={role.id}>
                          <input
                            type="checkbox"
                            disabled={action.pending}
                            checked={member.roleIds.includes(role.id)}
                            onChange={(e) =>
                              void action.run(() =>
                                alloyApi.communityAction(
                                  community.id,
                                  "set-roles",
                                  {
                                    profileId: member.profileId,
                                    roleIds: e.target.checked
                                      ? [...member.roleIds, role.id]
                                      : member.roleIds.filter(
                                          (id) => id !== role.id,
                                        ),
                                  },
                                ),
                              )
                            }
                          />
                          {role.name}
                        </label>
                      ))}
                    </div>
                  )}

              </div>
            );
          })}

      </div>
    </section>
  );
}
function RolesPanel({
  community,
  done,
}: {
  community: Community;
  done: () => Promise<void>;
}) {
  const [selected, setSelected] = useState<Role | null>(
    () =>
      community.roles.find((role) => !assignableRole(role)) ||
      community.roles[0] ||
      null,
  );
  const [creating, setCreating] = useState(false);
  const [pending, setPending] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const role =
    community.roles.find((role) => role.id === selected?.id) || selected;
  const roles = [...community.roles].sort(
    (a, b) => Number(assignableRole(a)) - Number(assignableRole(b)),
  );
  useEffect(() => {
    if (creating) nameInput.current?.focus();
  }, [creating]);
  return (
    <section aria-label="Hub Roles" className="alloy-stack">
      <div className="alloy-actions">
        {roles.map((item) => (
          <button
            key={item.id}
            className="alloy-secondary"
            aria-pressed={!creating && role?.id === item.id}
            disabled={pending}
            onClick={() => {
              setSelected(item);
              setCreating(false);
            }}
          >
            {item.name}
          </button>
        ))}
        <button
          disabled={pending}
          onClick={() => {
            if (creating) nameInput.current?.focus();
            else setCreating(true);
          }}
        >
          <Plus size={16} /> New Role
        </button>
      </div>
      {!creating && role && !assignableRole(role) ? (
        <section className="alloy-stack">
          <h3>Owner</h3>
          <Link to={`/alloy/communities/${community.id}/settings/ownership`}>Transfer Ownership</Link>
          <fieldset disabled>
            <legend>Permissions (Read-Only)</legend>
            {Object.entries(permissionLabels).map(([id, label]) => (
              <label key={id} className="alloy-check">
                <input
                  type="checkbox"
                  checked={role.permissions.includes(id)}
                  readOnly
                />
                {label}
              </label>
            ))}
          </fieldset>
        </section>
      ) : (
        (creating || role) && (
          <RoleEditor
            key={creating ? "new" : role!.id}
            communityId={community.id}
            role={creating ? undefined : role!}
            nameInput={nameInput}
            pending={pending}
            setPending={setPending}
            cancel={() => setCreating(false)}
            saved={async (result) => {
              setSelected(result);
              setCreating(false);
              await done();
            }}
          />
        )
      )}
    </section>
  );
}
function RoleEditor({
  communityId,
  role,
  nameInput,
  pending,
  setPending,
  cancel,
  saved,
}: {
  communityId: string;
  role?: Role;
  nameInput: React.RefObject<HTMLInputElement | null>;
  pending: boolean;
  setPending: (pending: boolean) => void;
  cancel: () => void;
  saved: (role: Role) => Promise<void>;
}) {
  // IDs come exclusively from the selected saved role, never from a restored form draft.
  const draft = useCommunityDraft(
    `${communityId}/settings/roles/${role?.id || "new"}`,
    {
      name: role?.name || "",
      permissions: role?.permissions || ["read", "send"],
    },
  );
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-stack"
      onSubmit={(event) => {
        event.preventDefault();
        void action.run(async () => {
          if (!draft.value.name.trim()) throw new Error("Enter a role name.");
          setPending(true);
          try {
            const result = await alloyApi.saveRole(communityId, {
              ...(role ? { id: role.id } : {}),
              name: draft.value.name.trim(),
              permissions: draft.value.permissions,
            });
            draft.clear();
            if (active.current) await saved(result);
          } finally {
            setPending(false);
          }
        });
      }}
    >
      <h3>{role ? "Edit Role" : "New Role"}</h3>
      <ErrorNotice error={action.error || draft.error} />
      <Field label="Role Name">
        <input
          ref={nameInput}
          required
          maxLength={100}
          disabled={pending}
          value={draft.value.name}
          onChange={(event) =>
            draft.update((current) => ({
              ...current,
              name: event.target.value,
            }))
          }
        />
      </Field>
      <fieldset disabled={pending}>
        <legend>Permissions</legend>
        {Object.entries(permissionLabels)
          .filter(([id]) => id !== "call")
          .map(([id, label]) => (
            <label className="alloy-check" key={id}>
              <input
                type="checkbox"
                checked={draft.value.permissions.includes(id)}
                onChange={(event) =>
                  draft.update((current) => ({
                    ...current,
                    permissions: event.target.checked
                      ? [...current.permissions, id]
                      : current.permissions.filter((value) => value !== id),
                  }))
                }
              />
              {label}
            </label>
          ))}
      </fieldset>
      <div className="alloy-actions">
        <button className="alloy-primary" disabled={pending || action.pending}>
          {pending ? "Saving…" : role ? "Update Role" : "Create Role"}
        </button>
        {!role && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              draft.clear();
              cancel();
            }}
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
export function InviteScreen() {
  const { inviteId = "" } = useParams(),
    navigate = useNavigate(),
    global = useAlloy();
  const state = useResource(() => alloyApi.inviteInfo(inviteId), inviteId),
    action = useAction();
  if (state.loading) return <Loading label="Opening Invitation…" />;
  return (
    <div className="alloy-page alloy-narrow">
      <ErrorNotice
        error={state.error || action.error}
        retry={() => void state.refresh()}
      />
      {state.data && (
        <div className="alloy-panel alloy-stack">
          <span className="alloy-eyebrow">You’re Invited</span>
          <h1>{state.data.community.name}</h1>
          <p>{state.data.community.description}</p>
          <p className="alloy-muted">
            Expires {humanDate(state.data.invite.expiresAt)}
          </p>
          <button
            className="alloy-primary"
            disabled={
              action.pending ||
              Date.parse(state.data.invite.expiresAt) < Date.now()
            }
            onClick={() =>
              void action.run(async () => {
                const result = await alloyApi.acceptInvite(inviteId);
                await global.refresh();
                navigate(
                  `/alloy/communities/${result.communityId || state.data!.community.id}`,
                );
              })
            }
          >
            {Date.parse(state.data.invite.expiresAt) < Date.now()
              ? "Invitation Expired"
              : action.pending
                ? "Joining…"
                : "Accept Invitation"}
          </button>
          <Link to="/alloy">Back to Home Base</Link>
        </div>
      )}
    </div>
  );
}
