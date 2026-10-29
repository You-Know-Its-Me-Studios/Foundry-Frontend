import {
  useEffect,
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
import { useApp, usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { alloyApi, type Community, type Member, type Person } from "./api";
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
} from "./ui";

type DraftValue = string | number | string[];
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
  const { home, loading } = useAlloy();
  if (loading) return <Loading />;
  return (
    <div className="alloy-page">
      <PageTitle eyebrow="COMMUNITIES" title="A place for your people.">
        <Link className="alloy-primary" to="/alloy/communities/new">
          <Plus size={18} /> Create space
        </Link>
      </PageTitle>
      <p className="alloy-lede">
        Keep the conversation and the work together, with room for everyone
        involved.
      </p>
      {home?.communities.length ? (
        <div className="alloy-card-grid">
          {home.communities.map((community) => (
            <Link
              key={community.id}
              className="alloy-panel alloy-community-card"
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
              <h2>{community.name}</h2>
              <p>
                {community.description ||
                  "Open the community to see its rooms and members."}
              </p>
              <span>
                {community.listingVisibility && (
                  <>{community.listingVisibility === "listed" ? "Listed" : "Unlisted"} · </>
                )}
                {membershipLabels[community.visibility]}
                <ArrowUpRight size={16} />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <Empty title="Your next community starts here">
          <p>
            Create a team, community, or study group. You can shape its rooms and
            roles as you go.
          </p>
          <Link className="alloy-secondary" to="/alloy/communities/new">
            Create your first space
          </Link>
        </Empty>
      )}
    </div>
  );
}

const membershipLabels: Record<Community["visibility"], string> = {
  private: "Invite only",
  restricted: "Request to join",
  public: "Open joining",
};
const communityNameLimit = 100;
const communityDescriptionLimit = 4000;
const permissionLabels: Record<string, string> = {
  read: "Read rooms",
  send: "Send messages",
  call: "Calls (unavailable)",
  manageRooms: "Manage rooms",
  manageMembers: "Manage members",
  manageInvites: "Manage invitations",
  manageMessages: "Moderate messages",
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
    label: "Invite only",
    description:
      "People join through an invitation from someone authorized to invite members.",
  },
  {
    value: "request",
    label: "Request to join",
    description:
      "People request membership, and someone authorized to manage membership approves or declines.",
  },
  {
    value: "open",
    label: "Open joining",
    description: "Anyone signed in can join without approval.",
  },
] as const;
const listingOptions = [
  {
    value: "listed",
    label: "Listed",
    description: "Appears in Alloy’s space directory and discovery search.",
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
      setJoiningError("Choose how people can join your space.");
      return;
    }
    go("visibility");
  }
  function continueVisibility(event: FormEvent) {
    event.preventDefault();
    if (!selectedListing) {
      setVisibilityError("Choose where people can find this space.");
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
      setJoiningError("Choose how people can join your space.");
      go("joining");
      return;
    }
    if (!createdId && !selectedListing) {
      setVisibilityError("Choose where people can find this space.");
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
          : `/alloy/communities/${result.id}?view=rooms`,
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
      <PageTitle title="Create a space" />
      <p className="alloy-lede">
        {step === "type"
          ? "Choose the kind of space you want to create."
          : selectedTemplate
            ? selectedTemplate.name
            : createdId
              ? "Your created space"
              : "Loading space types…"}
      </p>
      <ol className="alloy-creation-progress" aria-label="Creation progress">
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
          Your space was created.{" "}
          {step === "review" ? (
            "Continue to open it."
          ) : (
            <button type="button" onClick={() => go("review")}>
              Continue to space
            </button>
          )}
        </p>
      )}
      {!!submissionStarted && !createdId && !action.pending && (
        <p role="status" className="alloy-form-feedback">
          Creation has not been confirmed. Your answers are kept unchanged so
          retrying cannot create a second space.
          {step !== "review" && (
            <>
              {" "}
              <button type="button" onClick={() => go("review")}>
                Review and retry
              </button>
            </>
          )}
        </p>
      )}
      {!templatesReady ? (
        loading ? (
          <Loading label="Loading space types…" />
        ) : (
          !homeError && (
            <ErrorNotice
              error="Space types could not be loaded."
              retry={() => void refresh()}
            />
          )
        )
      ) : step === "type" ? (
        <section className="alloy-creation-step" aria-label="Choose a space">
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
          aria-label="Space details"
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
                <option value="" disabled>Select a purpose</option>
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
          aria-label="Space joining"
          onSubmit={continueJoining}
          noValidate
        >
          <h2 ref={title} tabIndex={-1}>
            How can people join?
          </h2>
          <fieldset
            className="alloy-membership-options"
            disabled={locked}
            aria-label="How can people join?"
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
          aria-label="Space visibility"
          onSubmit={continueVisibility}
          noValidate
        >
          <h2 ref={title} tabIndex={-1}>
            Where can people find this space?
          </h2>
          <fieldset
            className="alloy-membership-options"
            disabled={locked}
            aria-label="Where can people find this space?"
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
          aria-label="Create space"
          onSubmit={create}
        >
          <h2 ref={title} tabIndex={-1}>
            Review and create
          </h2>
          <div className="alloy-panel alloy-space-review">
            <section className="alloy-space-review-section">
              <header>
                <h2>Space type</h2>
                {edit("type", "Edit space type")}
              </header>
              <p>{selectedTemplate?.name || "Previously created space"}</p>
            </section>
            <section className="alloy-space-review-section">
              <header>
                <h2>Details</h2>
                {edit("details", "Edit space details")}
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
                  ? "Open your space to see how people can join."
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
                <h2>Starting channels</h2>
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
                <p>Open your space to see its channels.</p>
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
                  ? "Opening space…"
                  : "Creating space…"
                : createdId
                  ? "Continue to space"
                  : "Create space"}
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
  const { refresh } = useAlloy(),
    { services } = useApp();
  const draft = useCommunityDraft(`${community.id}/settings/appearance`, {
    name: community.name,
    description: community.description,
    visibility: community.visibility,
    artworkMediaId: community.artworkMediaId || "",
    artworkName: "",
  });
  const { name, description, visibility, artworkMediaId, artworkName } =
    draft.value;
  const action = useAction(),
    upload = useAction(),
    active = useActivePage();
  const fileInput = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File>();
  const [errors, setErrors] = useState({ name: "", description: "" });
  const [saved, setSaved] = useState(false);
  function update(field: "name" | "description", value: string) {
    draft.update((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: "" }));
    setSaved(false);
  }
  async function uploadArtwork(file: File) {
    setSelectedFile(file);
    await upload.run(async () => {
      if (!file.size || file.size > 10 * 1024 * 1024)
        throw new Error("Choose a non-empty image up to 10 MB.");
      if (
        !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
          file.type,
        )
      )
        throw new Error("Choose a PNG, JPEG, WebP, or GIF image.");
      const media = await services.media.upload(file);
      if (!active.current) return;
      draft.update((current) => ({
        ...current,
        artworkMediaId: media.id,
        artworkName: media.name,
      }));
      setSelectedFile(undefined);
      setSaved(false);
      if (fileInput.current) fileInput.current.value = "";
    });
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
        throw new Error("Choose who can join your community.");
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
          artworkMediaId: artworkMediaId || undefined,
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
    <div className="alloy-community-setup">
      <form
        className="alloy-stack"
        onSubmit={submit}
        aria-label="Community appearance"
      >
        <ErrorNotice error={action.error || draft.error} />
        {saved && (
          <p role="status" className="alloy-form-feedback">
            Community changes saved.
          </p>
        )}
        <fieldset
          className="alloy-stack"
          disabled={action.pending || upload.pending}
        >
          <DetailsFields
            name={name}
            description={description}
            descriptionLabel="What brings you together?"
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
          <Field label="Community artwork">
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadArtwork(file);
              }}
            />
          </Field>
          {artworkName && <p className="alloy-muted">{artworkName} uploaded</p>}
        </fieldset>
        <ErrorNotice error={upload.error} />
        {upload.error && selectedFile && (
          <button
            type="button"
            className="alloy-secondary"
            disabled={action.pending || upload.pending}
            onClick={() => void uploadArtwork(selectedFile)}
          >
            Retry image upload
          </button>
        )}
        {upload.pending && <p role="status">Uploading image…</p>}
        <div className="alloy-actions">
          <button
            className="alloy-primary"
            disabled={action.pending || upload.pending}
          >
            {action.pending ? "Saving…" : "Save changes"}
          </button>
          <Link to={`/alloy/communities/${community.id}`}>
            Back to community
          </Link>
        </div>
      </form>
      <aside
        className="alloy-panel alloy-community-preview"
        aria-label="Community preview"
      >
        <div className="alloy-community-preview-banner">
          {artworkMediaId ? (
            <CommunityArtwork
              mediaId={artworkMediaId}
              name={name || "Your community"}
            />
          ) : (
            <span
              className="alloy-community-preview-initial"
              aria-hidden="true"
            >
              {Array.from(name.trim() || "C")[0].toLocaleUpperCase()}
            </span>
          )}
        </div>
        <div className="alloy-community-preview-copy">
          <p className="alloy-eyebrow">Preview</p>
          <h2>{name.trim() || "Your community"}</h2>
          <p>{description || "Your community description will appear here."}</p>
          <p className="alloy-muted">{membershipLabels[visibility]}</p>
        </div>
      </aside>
    </div>
  );
}

export function CommunityScreen() {
  const { communityId = "" } = useParams(),
    [query] = useSearchParams(),
    navigate = useNavigate(),
    person = usePerson()!,
    global = useAlloy();
  const state = useResource(
    (signal) => alloyApi.community(communityId, signal),
    communityId,
    15000,
  );
  const action = useAction(async () => {
    await state.refresh();
    await global.refresh();
  });
  if (state.loading) return <Loading />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/communities">Back to communities</Link>
      </div>
    );
  const {
    community,
    rooms,
    permissions,
    joined,
    requested,
    artifacts = [],
  } = state.data;
  const view = query.get("view") || "overview";
  const isOverview = !["conversations", "work", "rooms"].includes(view);
  return (
    <div className="alloy-page">
      <ErrorNotice error={state.error || action.error} />
      {!joined && (
        <section className="alloy-stack">
          <h2>{community.name}</h2>
          <p>{community.description}</p>
          {community.visibility === "private" ? (
            <p className="alloy-muted">
              Invite only. Ask someone authorized to invite members for an invitation.
            </p>
          ) : (
            <button
              className="alloy-primary"
              disabled={action.pending || !!requested}
              onClick={() =>
                void action.run(() =>
                  alloyApi.communityAction(communityId, "join"),
                )
              }
            >
              {requested
                ? "Membership requested"
                : community.visibility === "restricted"
                  ? "Request to join"
                  : "Join community"}
            </button>
          )}
        </section>
      )}
      {isOverview && (
        <section className="alloy-section alloy-stack">
          <h2>Community overview</h2>
          {joined && community.description && <p>{community.description}</p>}
          <p className="alloy-muted">
            {membershipLabels[community.visibility]}
            {community.listingVisibility && (
              <> · {community.listingVisibility === "listed" ? "Listed" : "Unlisted"}</>
            )}
          </p>
          {joined && (
            <div className="alloy-actions">
              <Link to={`/alloy/communities/${communityId}/settings/members`}>
                <UsersThree size={18} /> Members
              </Link>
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
                  Leave community
                </button>
              )}
            </div>
          )}
        </section>
      )}
      {(isOverview || view === "conversations" || view === "rooms") && (
        <section className="alloy-section">
          <div className="alloy-section-title">
            <h2>{view === "conversations" ? "Conversations" : "Rooms"}</h2>
            {permissions.manageRooms && (
              <Link to={`/alloy/communities/${communityId}/settings/rooms`}>
                <Plus size={17} /> Create room
              </Link>
            )}
          </div>
          {view === "rooms" && (
            <p className="alloy-muted">
              Rooms keep this community’s messages and shared work together.
            </p>
          )}
          {rooms.length ? (
            <div className="alloy-card-grid">
              {rooms.map((room) => (
                <ConversationCard conversation={room} key={room.id} />
              ))}
            </div>
          ) : (
            <Empty
              title={
                joined
                  ? permissions.manageRooms
                    ? "There’s room to begin"
                    : "No rooms are available to you"
                  : "Join to open this community’s rooms"
              }
            >
              {permissions.manageRooms && (
                <Link
                  className="alloy-secondary"
                  to={`/alloy/communities/${communityId}/settings/rooms`}
                >
                  Create a room
                </Link>
              )}
            </Empty>
          )}
        </section>
      )}
      {(isOverview || view === "work") && (
        <section className="alloy-section">
          <div className="alloy-section-title">
            <h2>Shared work</h2>
          </div>
          {artifacts.length ? (
            <div className="alloy-card-grid">
              {artifacts.map((artifact) => (
                <Link
                  className="alloy-panel"
                  key={artifact.id}
                  to={`/alloy/messages/${artifact.conversationId}?artifact=${artifact.id}`}
                >
                  <h3>{artifact.title}</h3>
                  <p>
                    {artifact.kind} · Version {artifact.latestVersion}
                  </p>
                </Link>
              ))}
            </div>
          ) : (
            <Empty
              title={
                joined
                  ? "No shared work here yet"
                  : "Join to see this community’s shared work"
              }
            >
              <p>
                {joined
                  ? "Work shared in rooms you can access will appear here."
                  : "Shared work is available to members with room access."}
              </p>
            </Empty>
          )}
        </section>
      )}
    </div>
  );
}

export function CommunitySettings() {
  const { communityId = "", section = "appearance" } = useParams(),
    person = usePerson()!,
    global = useAlloy();
  const state = useResource(
    (signal) => alloyApi.community(communityId, signal),
    communityId,
    15000,
  );
  const done = async () => {
    await state.refresh();
    await global.refresh();
  };
  if (state.loading) return <Loading />;
  if (!state.data)
    return (
      <div className="alloy-page">
        <ErrorNotice error={state.error} retry={() => void state.refresh()} />
        <Link to="/alloy/communities">Back to communities</Link>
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
  const active = sections.find((item) => item.id === section);
  return (
    <div className="alloy-page">
      <Link className="alloy-back" to={`/alloy/communities/${communityId}`}>
        <ArrowLeft size={17} /> Back to community
      </Link>
      <PageTitle
        eyebrow="COMMUNITY SETTINGS"
        title={active?.label || "Page unavailable"}
      />
      <ErrorNotice error={state.error} />
      <div className="alloy-settings-layout">
        <nav
          className="alloy-settings-navigation"
          aria-label="Community settings"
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
            <Empty title="This settings page is unavailable" />
          ) : !active.allowed ? (
            <Empty title="You don’t have permission to open these settings">
              <p>Your community role controls which settings you can manage.</p>
            </Empty>
          ) : (
            <>
              {section === "appearance" && (
                <>
                  <CommunityAppearanceForm community={community} done={done} />
                  <DeleteCommunity community={community} />
                </>
              )}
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
                    <h2>Existing rooms</h2>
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
        Delete community
      </button>
      {open && (
        <Modal
          title="Delete community"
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
              This removes the community and access to its rooms. Type{" "}
              <strong>{community.name}</strong> to confirm.
            </p>
            <Field label="Community name">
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
              Delete community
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
    read: [] as string[],
    send: [] as string[],
  });
  const action = useAction(),
    navigate = useNavigate();
  const active = useActivePage();
  const [nameError, setNameError] = useState("");
  return (
    <form
      className="alloy-stack"
      aria-label="Create room"
      onSubmit={(event) => {
        event.preventDefault();
        if (!draft.value.subject.trim()) {
          setNameError("Enter a room name.");
          return;
        }
        setNameError("");
        void action.run(async () => {
          const result = await alloyApi.createRoom(community.id, {
            subject: draft.value.subject.trim(),
            permissions: Object.fromEntries(
              (["read", "send"] as const)
                .map((permission) => [permission, draft.value[permission]])
                .filter(([, ids]) => ids.length),
            ),
          });
          draft.clear();
          if (active.current) {
            navigate(`/alloy/messages/${result.id}`);
            await done();
          }
        });
      }}
    >
      <h2>Create a room</h2>
      <ErrorNotice error={action.error || draft.error} />
      <fieldset className="alloy-stack" disabled={action.pending}>
        <Field label="Room name">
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
        <p className="alloy-muted">
          Members still need the matching community permission. Select roles
          below to further limit this room; leaving a list empty adds no
          room-specific restriction.
        </p>
        {(["read", "send"] as const).map((permission) => (
          <fieldset key={permission}>
            <legend>
              {permission === "read"
                ? "Who can read?"
                : "Who can send messages?"}
            </legend>
            {community.roles.map((role) => (
              <label className="alloy-check" key={role.id}>
                <input
                  type="checkbox"
                  checked={draft.value[permission].includes(role.id)}
                  onChange={(event) =>
                    draft.update((current) => ({
                      ...current,
                      [permission]: event.target.checked
                        ? [...current[permission], role.id]
                        : current[permission].filter((id) => id !== role.id),
                    }))
                  }
                />
                {role.name}
              </label>
            ))}
          </fieldset>
        ))}
        <button className="alloy-primary" disabled={action.pending}>
          {action.pending ? "Creating…" : "Create room"}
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
        <h2>Existing invitations</h2>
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
  const { hours, uses, roles } = draft.value;
  const [url, setUrl] = useState(""),
    [copied, setCopied] = useState(false);
  const action = useAction();
  const active = useActivePage();
  return (
    <form
      className="alloy-stack"
      aria-label="Create invitation"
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
      <h2>Create an invitation</h2>
      <ErrorNotice error={action.error || draft.error} />
      {url ? (
        <>
          <Field label="Invitation link">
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
              {copied ? "Copied" : "Copy invitation"}
            </button>
            <button
              type="button"
              onClick={() => {
                setUrl("");
                setCopied(false);
              }}
            >
              Create another invitation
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
            <Field label="Expires after">
              <Select
                value={String(hours)}
                onChange={(event) =>
                  draft.update((current) => ({
                    ...current,
                    hours: Number(event.target.value),
                  }))
                }
              >
                <option value={1}>1 hour</option>
                <option value={24}>24 hours</option>
                <option value={168}>7 days</option>
              </Select>
            </Field>
            <Field label="Maximum uses">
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
            <legend>Roles on joining</legend>
            <p className="alloy-muted">
              People accepting this link receive the selected roles and their
              permissions.
            </p>
            {community.roles.map((role) => (
              <label key={role.id} className="alloy-check">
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
            ))}
          </fieldset>
          <button className="alloy-primary" disabled={action.pending}>
            {action.pending ? "Creating…" : "Create invitation"}
          </button>
        </fieldset>
      )}
    </form>
  );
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
    action = useAction(done),
    [transfer, setTransfer] = useState("");
  return (
    <section aria-label="Community members">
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
                      <strong>{profile?.name || "Community member"}</strong>
                      <p>
                        {member.profileId === community.ownerId
                          ? "Owner"
                          : member.state === "requested"
                            ? "Requested membership"
                            : member.roleIds
                                .map(
                                  (id) =>
                                    community.roles.find((r) => r.id === id)
                                      ?.name,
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
                    Approve membership
                  </button>
                )}
                {person.id === community.ownerId &&
                  member.state === "active" &&
                  member.profileId !== community.ownerId && (
                    <div className="alloy-role-options">
                      {community.roles.map((role) => (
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
                {person.id === community.ownerId &&
                  member.state === "active" &&
                  member.profileId !== person.id && (
                    <button
                      disabled={action.pending}
                      onClick={() => setTransfer(member.profileId)}
                    >
                      Transfer ownership to {profile?.name || "this member"}
                    </button>
                  )}
              </div>
            );
          })}
        {transfer && (
          <div className="alloy-confirm">
            <p>
              Transfer ownership to{" "}
              {profiles.find((p) => p.id === transfer)?.name || "this member"}?
              They will control the community, roles, and deletion.
            </p>
            <div className="alloy-actions">
              <button
                className="alloy-primary"
                disabled={action.pending}
                onClick={() =>
                  void action.run(async () => {
                    await alloyApi.communityAction(community.id, "transfer", {
                      profileId: transfer,
                    });
                    setTransfer("");
                  })
                }
              >
                Transfer ownership
              </button>
              <button onClick={() => setTransfer("")}>Cancel</button>
            </div>
          </div>
        )}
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
  const draft = useCommunityDraft(`${community.id}/settings/roles`, {
    id: "",
    name: "",
    permissions: ["read", "send"],
  });
  const { value: editing, update: setEditing } = draft;
  const active = useActivePage();
  const action = useAction(async () => {
    if (active.current) await done();
  });
  return (
    <section aria-label="Community roles">
      <div className="alloy-stack">
        <div className="alloy-actions">
          {community.roles.map((role) => (
            <button
              className="alloy-secondary"
              key={role.id}
              disabled={action.pending}
              onClick={() => setEditing({ ...role })}
            >
              {role.name}
            </button>
          ))}
          <button
            disabled={action.pending}
            onClick={() =>
              setEditing({ id: "", name: "", permissions: ["read", "send"] })
            }
          >
            <Plus size={16} /> New role
          </button>
        </div>
        <form
          className="alloy-stack"
          onSubmit={(e) => {
            e.preventDefault();
            void action.run(async () => {
              await alloyApi.saveRole(community.id, {
                ...editing,
                id: editing.id || undefined,
              });
              draft.clear();
              if (active.current) {
                setEditing({ id: "", name: "", permissions: ["read", "send"] });
                draft.clear();
              }
            });
          }}
        >
          <ErrorNotice error={action.error || draft.error} />
          <Field label="Role name">
            <input
              required
              disabled={action.pending}
              maxLength={60}
              value={editing.name}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
          </Field>
          <fieldset>
            <legend>Permissions</legend>
            {[
              { id: "read", label: "Read rooms" },
              { id: "send", label: "Send messages" },
              { id: "manageRooms", label: "Manage rooms" },
              { id: "manageMembers", label: "Manage members" },
              { id: "manageInvites", label: "Manage invitations" },
              { id: "manageMessages", label: "Moderate messages" },
            ].map((p) => (
              <label className="alloy-check" key={p.id}>
                <input
                  type="checkbox"
                  disabled={action.pending}
                  checked={editing.permissions.includes(p.id)}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      permissions: e.target.checked
                        ? [...editing.permissions, p.id]
                        : editing.permissions.filter((id) => id !== p.id),
                    })
                  }
                />
                {p.label}
              </label>
            ))}
          </fieldset>
          <button className="alloy-primary" disabled={action.pending}>
            {editing.id ? "Update role" : "Create role"}
          </button>
        </form>
      </div>
    </section>
  );
}
export function InviteScreen() {
  const { inviteId = "" } = useParams(),
    navigate = useNavigate(),
    global = useAlloy();
  const state = useResource(() => alloyApi.inviteInfo(inviteId), inviteId),
    action = useAction();
  if (state.loading) return <Loading label="Opening invitation…" />;
  return (
    <div className="alloy-page alloy-narrow">
      <ErrorNotice
        error={state.error || action.error}
        retry={() => void state.refresh()}
      />
      {state.data && (
        <div className="alloy-panel alloy-stack">
          <span className="alloy-eyebrow">YOU’RE INVITED</span>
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
              ? "Invitation expired"
              : action.pending
                ? "Joining…"
                : "Accept invitation"}
          </button>
          <Link to="/alloy">Back to your space</Link>
        </div>
      )}
    </div>
  );
}
