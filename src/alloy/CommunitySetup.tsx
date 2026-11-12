import { alloyPath } from "../domain/origins";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useNavigate } from "../components/ApplicationNavigation";
import { Check, ChatCircle } from "@phosphor-icons/react";
import { usePerson } from "../app/state";
import { ServiceError } from "../domain/models";
import { alloyApi } from "./api";
import { useAction, useAlloy, useTaskScope } from "./state";
import { ErrorNotice, Field, Loading, PageTitle, Select } from "./ui";

import { InlineLoader } from "../components/loading/Loaders";
import "./hubs.css";

import { useActivePage, useCommunityDraft, detailsErrors, communityNameLimit } from "./communityShared";
const creationSteps = ["type", "details", "joining", "visibility", "review"] as const;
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
