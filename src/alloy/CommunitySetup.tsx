import { alloyPath } from "../domain/origins";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { useNavigate } from "../components/ApplicationNavigation";
import {
  Check,
  ChatCircle,
  Cube,
  GraduationCap,
  Hash,
  Kanban,
  Stack,
  UsersThree
} from "@/components/icons";
import { usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { alloyApi } from "./api";
import { useAction, useAlloy } from "./state";
import { ErrorNotice, Field, Loading, PageTitle, Select } from "./ui";

import { InlineLoader } from "../components/loading/Loaders";
import "./hubs.css";

import {
  useActivePage,
  useCommunityDraft,
  detailsErrors,
  communityNameLimit
} from "./communityShared";
// Two steps: choose the Hub type, then name it and set how people join and find it. "review" is
// only the confirmation shown once a Hub exists or while an unconfirmed creation is retried.
const creationSteps = ["type", "details", "review"] as const;
type CreationStep = (typeof creationSteps)[number];
const progressSteps: CreationStep[] = ["type", "details"];
const stepLabels: Record<CreationStep, string> = {
  type: "Hub Type",
  details: "Name, Purpose, Joining & Visibility",
  review: "Review"
};
const joiningOptions = [
  {
    value: "invite-only",
    label: "Invite Only",
    description: "People can join only when invited by a member with invite access."
  },
  {
    value: "request",
    label: "Request to Join",
    description:
      "People request to join, and a member with approval access approves or declines."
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
const templateDisplayName = (template?: { id: string; name: string }) =>
  template ? (template.id === "project" ? "Team Hub" : template.name) : "";

function TemplateGlyph({ id }: { id: string }) {
  if (id === "project" || id === "studio") return <Kanban size={20} aria-hidden="true" />;
  if (id === "study-group") return <GraduationCap size={20} aria-hidden="true" />;
  if (id === "community") return <UsersThree size={20} aria-hidden="true" />;
  return <Stack size={20} aria-hidden="true" />;
}

export function CommunitySetup() {
  const person = usePerson()!;
  return <SpaceCreation key={person.id} />;
}
function SpaceCreation() {
  const { home, loading, error: homeError, refresh } = useAlloy();
  const [query, setQuery] = useSearchParams();
  const location = useLocation();
  const pathnameRef = useRef(location.pathname);
  pathnameRef.current = location.pathname;
  const navigate = useNavigate();
  const action = useAction();
  const active = useActivePage();
  const [openingHub, setOpeningHub] = useState(false);
  const openingRef = useRef(false);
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
  const activeSteps = progressSteps;
  // The review screen comes after both steps, so both show as complete there.
  const rawStep = query.get("step") || "type";
  // Older links named the joining and visibility steps; both now live in the details step.
  const requestedStep: CreationStep = ["joining", "visibility"].includes(rawStep)
    ? "details"
    : creationSteps.includes(rawStep as CreationStep)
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
  const inFlight = action.pending || openingHub || openingRef.current;
  const step: CreationStep =
    createdId && !inFlight
      ? "review"
      : templatesReady && !selectedTemplate
        ? "type"
        : requestedStep === "review" && !submissionStarted
          ? "details"
          : requestedStep;
  const progressIndex = step === "review" ? activeSteps.length : activeSteps.indexOf(step);
  function go(next: CreationStep, replace = false) {
    setQuery(next === "type" ? {} : { step: next }, { replace });
  }
  useEffect(() => {
    if (templatesReady && !action.pending && !openingHub && !openingRef.current && step !== rawStep)
      setQuery(step === "type" ? {} : { step }, { replace: true });
  }, [templatesReady, action.pending, openingHub, step, rawStep, setQuery]);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [step]);
  function update(field: "name" | "purpose", value: string) {
    draft.update(current => ({ ...current, [field]: value }));
    setErrors(current => ({ ...current, [field]: "" }));
    action.clearError();
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    if (step === "type" || (!createdId && !selectedTemplate)) {
      go("type");
      return;
    }
    if (!createdId) {
      // Every answer is on one page, so each problem is shown beside its field.
      setErrors(invalid);
      setJoiningError(selectedJoining ? "" : "Choose how people can join your hub.");
      setVisibilityError(selectedListing ? "" : "Choose where people can find this hub.");
      if (invalid.name || invalid.purpose || !selectedJoining || !selectedListing) {
        if (step !== "details") go("details");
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
      const setupPath = alloyPath("/alloy/communities/new");
      const stillActive = () =>
        active.current && pathnameRef.current === setupPath && draft.matches(acknowledged);
      await refresh();
      if (!stillActive()) return;
      const created = await alloyApi.community(result.id, undefined, false, "rooms");
      if (!stillActive()) return;
      const initialRoom =
        created.rooms.find(room => room.subject === selectedTemplate?.rooms[0]) || created.rooms[0];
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
  const locked = action.pending || openingHub || !!createdId || !!submissionStarted;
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
    <div className="alloy-page alloy-pane-page alloy-space-create">
      <PageTitle
        title="Create a Hub"
        description={
          step === "review" ? undefined : step === "type" ? (
            "Choose the kind of hub you want to create."
          ) : selectedTemplate ? (
            templateDisplayName(selectedTemplate)
          ) : createdId ? (
            "Your created hub"
          ) : (
            <InlineLoader label="Loading hub types…" />
          )
        }
      />
      <div className="alloy-pane-body alloy-space-create-body">
        <ol className="alloy-creation-progress" aria-label="Creation Progress">
          {activeSteps.map((item, index) => (
            <li
              key={item}
              data-current={step === item}
              data-complete={index < progressIndex}
              aria-current={step === item ? "step" : undefined}
            >
              <span className="alloy-creation-step-label">
                <span className="alloy-creation-step-mark" aria-hidden="true">
                  {index < progressIndex ? <Check size={12} weight="bold" /> : index + 1}
                </span>
                {stepLabels[item]}
              </span>
            </li>
          ))}
        </ol>
        <ErrorNotice error={action.error || draft.error} />
        <ErrorNotice error={homeError} retry={() => void refresh()} />
        {createdId && !inFlight && (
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
            We could not confirm the Hub was created. Your answers are unchanged, and retrying will
            not create a second Hub.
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
          <section className="alloy-creation-step alloy-creation-step-types" aria-label="Choose a Hub">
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
                  <div className="alloy-space-type-card-head">
                    <span className="alloy-space-type-icon" aria-hidden="true">
                      <TemplateGlyph id={item.id} />
                    </span>
                    <div>
                      <strong>{templateDisplayName(item)}</strong>
                      <span className="alloy-space-type-tools">
                        Briefing · Board · Workbench
                      </span>
                    </div>
                  </div>
                  {item.description && <p>{item.description}</p>}
                  {!!item.rooms.length && (
                    <div className="alloy-space-type-rooms" aria-label="Starter rooms">
                      <span className="alloy-space-type-rooms-label">Starter Rooms</span>
                      <ul className="alloy-starter-room-chips">
                        {item.rooms.map(room => (
                          <li key={room}>
                            <Hash size={12} aria-hidden="true" />
                            <span>{room}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="alloy-space-type-card-foot">
                    <span>
                      <Cube size={13} aria-hidden="true" />
                      {item.joiningPolicies.includes("open")
                        ? "Open, Request, or Invite"
                        : "Invite or Request"}
                    </span>
                    <span className="alloy-space-type-select-cue">Select</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ) : step === "details" ? (
          <form
            className="alloy-stack alloy-creation-step"
            aria-label="Hub Details"
            onSubmit={create}
            noValidate
          >
            <h2 ref={title} tabIndex={-1}>
              Name, Purpose, Joining &amp; Visibility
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
            <fieldset
              className="alloy-membership-options"
              disabled={locked}
              aria-label="How Can People Join?"
              aria-invalid={!!joiningError}
              aria-describedby={joiningError ? "space-joining-error" : undefined}
            >
              <legend>How Can People Join?</legend>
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
            {/* Invite-only Hubs are always unlisted, so there is no visibility choice. */}
            {!inviteOnly && (
              <>
                <fieldset
                  className="alloy-membership-options"
                  disabled={locked}
                  aria-label="Where Can People Find This Hub?"
                  aria-invalid={!!visibilityError}
                  aria-describedby={visibilityError ? "space-visibility-error" : undefined}
                >
                  <legend>Where Can People Find This Hub?</legend>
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
              </>
            )}
            {!!selectedTemplate?.rooms.length && (
              <section className="alloy-space-review-section" aria-labelledby="space-starting-rooms">
                <h3 id="space-starting-rooms">Starting Rooms</h3>
                <ul className="alloy-starter-room-grid">
                  {selectedTemplate.rooms.map(room => (
                    <li key={room} className="alloy-starter-room-card">
                      <ChatCircle size={15} aria-hidden="true" />
                      <span>#{room}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="alloy-actions">
              <button
                type="button"
                className="alloy-secondary"
                disabled={action.pending}
                onClick={() => go("type")}
              >
                Back
              </button>
              <button className="alloy-primary" disabled={locked}>
                {inFlight ? (createdId ? "Opening Hub…" : "Creating Hub…") : "Create Hub"}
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
                <p>{selectedTemplate ? templateDisplayName(selectedTemplate) : "Previously created hub"}</p>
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
                  {edit("details", "Edit joining")}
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
                  {!inviteOnly && edit("details", "Edit visibility")}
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
                    <ul className="alloy-starter-room-grid">
                      {selectedTemplate.rooms.map(room => (
                        <li key={room} className="alloy-starter-room-card">
                          <ChatCircle size={15} aria-hidden="true" />
                          <span>#{room}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="alloy-muted">Default rooms created with this Hub.</p>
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
                onClick={() => go("details")}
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
                    : "Create Hub"}
              </button>
              {!createdId && (
                <span className="alloy-muted">You can manage rooms and members after creation.</span>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
