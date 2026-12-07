import { useId, useState } from "react";
import type { Profile } from "../domain/models";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { portfolioDestination } from "../services/portfolioDestination";
import { receiptsApi } from "../services/receipts";
import { Link } from "../components/ApplicationNavigation";
import { ErrorBox, Modal } from "../components/ui";
import {
  buildResume,
  emptyResumeChoices,
  isChosen,
  resumeOptions,
  setChoice,
  type ResumeChoices,
  type ResumeFormat,
  type ResumeOption
} from "./resume/model";
import { ResumePreview } from "./resume/ResumePreview";
import "./member-tools.css";

/**
 * Converts the signed-in member's own profile into a resume. Other people's
 * profiles never render the converter, and the resume is built from the
 * session's own profile record and account rather than the viewed profile.
 */
export function ProfessionalProfile({
  profile,
  label = "Convert Profile to Resume",
  buttonClassName = "button subtle"
}: {
  profile: Profile;
  label?: string;
  buttonClassName?: string;
}) {
  const { account } = useApp();
  const person = usePerson();
  const owner = person?.id === profile.id ? person : undefined;
  const [open, setOpen] = useState(false);
  const [choices, setChoices] = useState<ResumeChoices>(emptyResumeChoices);
  const task = useTask();
  const previewId = useId();
  const destination = useExpansion(
    `portfolio:destination:${profile.id}:public`,
    () => portfolioDestination.resolve(profile.id),
    { enabled: !!owner && open }
  );
  const confirmed = useExpansion(
    `confirmed-contributions:${profile.id}`,
    () => receiptsApi.confirmed(profile.id),
    { enabled: !!owner && open }
  );
  if (!owner) return null;
  const button = (
    <button
      className={buttonClassName}
      type="button"
      onClick={() => {
        task.clearError();
        setOpen(true);
      }}
    >
      {label}
    </button>
  );
  if (!open) return button;

  const context = {
    origin: window.location.origin,
    email: account?.email,
    portfolioUrl:
      destination.data && destination.data.mode !== "profile" ? destination.data.url : undefined,
    confirmedContributions: confirmed.data?.receipts
  };
  const options = resumeOptions(owner, context),
    resume = buildResume(owner, choices, context);
  const toggle = (option: ResumeOption, chosen: boolean) =>
    setChoices(current => setChoice(current, option, chosen));
  const choice = (option: ResumeOption, disabled = false) => (
    <label className="check-row" key={option.key}>
      <input
        type="checkbox"
        checked={isChosen(choices, option)}
        disabled={disabled}
        onChange={event => toggle(option, event.target.checked)}
      />
      <span>
        {option.label}
        {option.detail && <small>{option.detail}</small>}
      </span>
    </label>
  );
  const download = (kind: ResumeFormat) => {
    void task.run(
      async () => {
        // Vite resolves this browser-only module. The shared profile view also
        // renders in Wrangler, which must not bundle the PDF library or font URLs.
        const load = import.meta.glob<typeof import("./resume/download")>("./resume/download.ts")[
          "./resume/download.ts"
        ];
        if (!load)
          throw new Error("The resume download could not start. Reload the page and try again.");
        const { downloadResume } = await load();
        await downloadResume(resume, kind);
      },
      kind === "pdf" ? "Resume PDF downloaded." : "Resume Word document downloaded."
    );
  };
  const empty = !resume.sections.length;
  return (
    <>
      {button}
      <Modal
        title="Convert Profile to Resume"
        wide
        className="resume-dialog"
        onClose={() => setOpen(false)}
      >
        <p>
          Choose what to include. Resume files are generated on your device and never uploaded.
        </p>
        <div className="resume-converter" data-clarity-mask="true">
          <div className="resume-options">
            <fieldset className="resume-choice-group">
              <legend>Contact Details</legend>
              {options.contact.map(option => choice(option))}
              {!options.contact.length && !destination.loading && (
                <p className="small muted">No shareable contact details are available.</p>
              )}
              {destination.loading && (
                <p className="small muted" role="status">
                  Checking your portfolio link…
                </p>
              )}
              {destination.error && (
                <ErrorBox
                  variant="inline"
                  error="Your portfolio link could not load."
                  retry={() => void destination.refresh()}
                />
              )}
            </fieldset>
            {options.sections.map(section => {
              const included = isChosen(choices, section);
              return (
                <fieldset className="resume-choice-group" key={section.id}>
                  <legend>{choice(section)}</legend>
                  {section.items.length > 1 && (
                    <div className="resume-choice-items">
                      {section.items.map(item => choice(item, !included))}
                    </div>
                  )}
                </fieldset>
              );
            })}
            {options.missing.length > 0 && (
              <section className="resume-missing" aria-labelledby={`${previewId}-missing`}>
                <h3 id={`${previewId}-missing`}>Missing From Your Profile</h3>
                <ul>
                  {options.missing.map(item => (
                    <li key={item.id}>
                      {item.message}{" "}
                      <Link className="text-link" to={item.href}>
                        {item.action}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <div className="resume-preview-pane">
            <h3 id={previewId}>Resume Preview</h3>
            {empty && (
              <p className="small muted">
                Only your name{resume.contact.length ? " and contact details are" : " is"} included.
                Select sections or add details to your profile.
              </p>
            )}
            <ResumePreview document={resume} labelledBy={previewId} />
          </div>
        </div>
        <div className="actions">
          <button
            className="button"
            type="button"
            disabled={task.pending}
            onClick={() => download("pdf")}
          >
            {"Download PDF"}
          </button>
          <button
            className="button subtle"
            type="button"
            disabled={task.pending}
            onClick={() => download("docx")}
          >
            {"Download Word Document"}
          </button>
        </div>
        <ErrorBox error={task.error} />
      </Modal>
    </>
  );
}
