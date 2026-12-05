import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { CheckCircle, FileText, LinkSimple } from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { Link } from "../components/ApplicationNavigation";
import { DataState, recordPath } from "../components/ExpansionUI";
import { PageFrame } from "../components/PageFrame";
import { DateLabel, ErrorBox, Field, PageHead } from "../components/ui";
import { UploadDropZone } from "../components/ui/upload-drop-zone";
import { profilePath } from "../domain/profile-path";
import { downloadResult } from "../services/open-result";
import {
  challengeSolutionsApi,
  solutionPath,
  type ChallengeSolution as Solution
} from "../services/challengeSolutions";
import { uploadFiles, useUploadPicker } from "../uploads/hooks";
import styles from "./ChallengeSolution.module.css";

/** What Foundry can stand behind: this account submitted this solution at this time. Nobody grades it. */
export function SubmittedLabel({ at }: { at: string }) {
  return (
    <span className={styles.submitted}>
      <CheckCircle size={16} weight="fill" aria-hidden="true" />
      Submitted on Foundry <DateLabel value={at} />
    </span>
  );
}

function SolutionFiles({ solution }: { solution: Solution }) {
  const task = useTask();
  if (!solution.files.length) return null;
  return (
    <ul className={styles.files}>
      {solution.files.map(file => (
        <li key={file.mediaId}>
          <FileText size={18} aria-hidden="true" />
          <button
            type="button"
            className="text-link"
            disabled={task.pending}
            onClick={() =>
              void task.run(() =>
                downloadResult(
                  () => challengeSolutionsApi.file(solution.id, file.mediaId),
                  file.name
                )
              )
            }
          >
            {file.name}
          </button>
        </li>
      ))}
      <ErrorBox error={task.error} />
    </ul>
  );
}

/** A member's own solution to a Challenge: submit, edit, choose to show it, or withdraw it. */
export function ChallengeSolutionPanel({
  challengeId,
  challengeTitle
}: {
  challengeId: string;
  challengeTitle: string;
}) {
  const person = usePerson(),
    { services } = useApp(),
    task = useTask(),
    // The router's location, not window.location: this panel also renders on the server.
    location = useLocation();
  const state = useExpansion(
    `challenge-solution:${challengeId}`,
    () => challengeSolutionsApi.mineFor(challengeId),
    { enabled: !!person }
  );
  const solution = state.data?.solution;
  const [editing, setEditing] = useState(false),
    [writeUp, setWriteUp] = useState(""),
    [links, setLinks] = useState(""),
    [files, setFiles] = useState<{ id: string; name: string }[]>([]),
    [showcased, setShowcased] = useState(true);
  const openPicker = useUploadPicker();
  useEffect(() => {
    if (!solution) return;
    setWriteUp(solution.writeUp);
    setLinks(solution.links.join("\n"));
    setFiles(solution.files.map(file => ({ id: file.mediaId, name: file.name })));
    setShowcased(solution.showcased);
  }, [solution]);
  if (!person)
    return (
      <section className="detail-section">
        <h2>Your Solution</h2>
        <p>
          <Link to={`/sign-in?next=${encodeURIComponent(location.pathname)}`}>Sign in</Link>{" "}
          to submit your solution to {challengeTitle}.
        </p>
      </section>
    );
  const standing = solution && !solution.withdrawnAt;
  const form = (
    <form
      className="form-stack"
      onSubmit={event => {
        event.preventDefault();
        void task.run(async () => {
          await challengeSolutionsApi.save(challengeId, {
            writeUp,
            links: links
              .split(/\s+/)
              .map(value => value.trim())
              .filter(Boolean),
            mediaIds: files.map(file => file.id),
            showcased
          });
          setEditing(false);
          await state.refresh();
        }, "Solution saved.");
      }}
    >
      <Field
        label="Write-Up"
        hint="What you built, how you approached it and what you learned. At least 40 characters."
      >
        <textarea
          required
          minLength={40}
          maxLength={5000}
          rows={6}
          value={writeUp}
          onChange={event => setWriteUp(event.target.value)}
        />
      </Field>
      <Field
        label="Links (Optional)"
        hint="Up to five links, one per line, such as a repository or a playable build."
      >
        <textarea rows={3} value={links} onChange={event => setLinks(event.target.value)} />
      </Field>
      <div className="form-stack">
        <span className="field-label">Files (Optional)</span>
        {files.length > 0 && (
          <ul className={styles.files}>
            {files.map(file => (
              <li key={file.id}>
                <FileText size={18} aria-hidden="true" />
                {file.name}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setFiles(current => current.filter(item => item.id !== file.id))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        {files.length < 5 && (
          <UploadDropZone
            compact
            disabled={task.pending}
            label="Add Files"
            dropLabel="Drag & drop files here, or"
            onBrowse={() =>
              openPicker({
                destination: "Challenge Solution",
                hint: "Up to five files, 10 MB each.",
                choose: picked =>
                  task.run(() =>
                    uploadFiles(picked.slice(0, 5 - files.length), async file => {
                      const media = await services.media.upload(file, {
                        destination: {
                          key: `challenge-solution:${challengeId}:${crypto.randomUUID()}`,
                          label: "Challenge Solution",
                          href: window.location.pathname,
                          silent: true
                        }
                      });
                      setFiles(current => [...current, { id: media.id, name: media.name }]);
                    })
                  )
              })
            }
            onDropFiles={droppedFiles =>
              openPicker({
                destination: "Challenge Solution",
                hint: "Up to five files, 10 MB each.",
                initialFiles: droppedFiles,
                choose: picked =>
                  task.run(() =>
                    uploadFiles(picked.slice(0, 5 - files.length), async file => {
                      const media = await services.media.upload(file, {
                        destination: {
                          key: `challenge-solution:${challengeId}:${crypto.randomUUID()}`,
                          label: "Challenge Solution",
                          href: window.location.pathname,
                          silent: true
                        }
                      });
                      setFiles(current => [...current, { id: media.id, name: media.name }]);
                    })
                  )
              })
            }
          />
        )}
      </div>
      <label className="check-label">
        <input
          type="checkbox"
          checked={showcased}
          onChange={event => setShowcased(event.target.checked)}
        />
        Show this solution on my profile
      </label>
      <ErrorBox error={task.error} />
      <div className="actions">
        <button className="button" disabled={task.pending}>
          {standing ? "Save Changes" : "Submit Solution"}
        </button>
        {(editing || solution?.withdrawnAt) && standing && (
          <button type="button" className="button subtle" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
  return (
    <section className="detail-section" aria-labelledby="your-solution-heading">
      <h2 id="your-solution-heading">Your Solution</h2>
      <DataState
        loading={state.loading}
        hasData={!!state.data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {state.data &&
          (!state.data.canSubmit && !standing ? (
            <p>{state.data.refusal?.message}</p>
          ) : standing && !editing ? (
            <div className="form-stack">
              <SubmittedLabel at={solution.submittedAt} />
              {solution.hiddenAt && (
                <p className="info-box">
                  A Foundry moderator hid this solution after a report, so it cannot be shown on
                  your profile.
                </p>
              )}
              <p className="preserve-lines">{solution.writeUp}</p>
              <SolutionFiles solution={solution} />
              <p className="small muted">
                {solution.showcased ? "Shown on your profile." : "Only you can see this solution."}
              </p>
              <ErrorBox error={task.error} />
              <div className="actions">
                {state.data.canSubmit && (
                  <button type="button" className="button subtle" onClick={() => setEditing(true)}>
                    Edit Solution
                  </button>
                )}
                {!solution.hiddenAt && (
                  <button
                    type="button"
                    className="button subtle"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(async () => {
                        await challengeSolutionsApi.showcase(solution.id, !solution.showcased);
                        await state.refresh();
                      })
                    }
                  >
                    {solution.showcased ? "Remove From Profile" : "Show on Profile"}
                  </button>
                )}
                <button
                  type="button"
                  className="text-link"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await challengeSolutionsApi.withdraw(solution.id);
                      await state.refresh();
                    }, "Solution withdrawn.")
                  }
                >
                  Withdraw Solution
                </button>
                <Link className="text-link" to={solutionPath(solution.id)}>
                  Open Solution Page
                </Link>
              </div>
            </div>
          ) : (
            <>
              {solution?.withdrawnAt && (
                <p className="small muted">
                  You withdrew your previous solution. Submitting again sets a new submission time.
                </p>
              )}
              {form}
            </>
          ))}
      </DataState>
    </section>
  );
}

/** The page for one solution, for its author and for anyone allowed to see it on a profile. */
export function ChallengeSolutionPage() {
  const { solutionId = "" } = useParams();
  const person = usePerson(),
    task = useTask(),
    { data } = useApp();
  const state = useExpansion(`challenge-solution-page:${solutionId}`, () =>
    challengeSolutionsApi.get(solutionId)
  );
  const [reporting, setReporting] = useState(false),
    [reason, setReason] = useState("");
  const solution = state.data;
  const author = solution && data.profiles.find(profile => profile.id === solution.profileId);
  return (
    <PageFrame className="detail-page">
      <PageHead
        eyebrow="Challenge Solution"
        title={solution ? solution.challenge.title : "Challenge Solution"}
        body={author ? `By ${author.name}` : undefined}
      />
      <DataState
        loading={state.loading}
        hasData={!!solution}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {solution && (
          <article className="detail-section form-stack">
            <SubmittedLabel at={solution.submittedAt} />
            {solution.challenge.available && (
              <Link
                className="text-link"
                to={recordPath("sessions", encodeURIComponent(solution.challengeId), "challenge")}
              >
                View the Challenge
              </Link>
            )}
            {author && (
              <Link className="text-link" to={profilePath(author)}>
                View {author.name}'s Profile
              </Link>
            )}
            <p className="preserve-lines">{solution.writeUp}</p>
            {solution.links.length > 0 && (
              <ul className={styles.files}>
                {solution.links.map(link => (
                  <li key={link}>
                    <LinkSimple size={18} aria-hidden="true" />
                    <a href={link} target="_blank" rel="noopener noreferrer nofollow">
                      {link}
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <SolutionFiles solution={solution} />
            {person && !solution.own && (
              <>
                {reporting ? (
                  <form
                    className="form-stack"
                    onSubmit={event => {
                      event.preventDefault();
                      void task.run(async () => {
                        await challengeSolutionsApi.report(solution.id, reason);
                        setReporting(false);
                        setReason("");
                      }, "Report sent to Foundry moderators.");
                    }}
                  >
                    <Field label="What Is the Concern?">
                      <textarea
                        required
                        minLength={10}
                        maxLength={2000}
                        rows={3}
                        value={reason}
                        onChange={event => setReason(event.target.value)}
                      />
                    </Field>
                    <div className="actions">
                      <button className="button" disabled={task.pending}>
                        Send Report
                      </button>
                      <button
                        type="button"
                        className="button subtle"
                        onClick={() => setReporting(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button type="button" className="text-link" onClick={() => setReporting(true)}>
                    Report This Solution
                  </button>
                )}
                <ErrorBox error={task.error} />
              </>
            )}
          </article>
        )}
      </DataState>
    </PageFrame>
  );
}

/** Solutions a member chose to show on their profile. */
export function ShowcasedSolutions({ profileId }: { profileId: string }) {
  const state = useExpansion(`showcased-solutions:${profileId}`, () =>
    challengeSolutionsApi.forProfile(profileId)
  );
  if (!state.data?.items.length && !state.error) return null;
  return (
    <section className="detail-section" aria-labelledby={`solutions-${profileId}`}>
      <h2 id={`solutions-${profileId}`}>Challenge Solutions</h2>
      <ErrorBox error={state.error} />
      <ul className={styles.list}>
        {state.data?.items.map(item => (
          <li key={item.id}>
            <Link to={solutionPath(item.id)}>{item.challengeTitle}</Link>
            <SubmittedLabel at={item.submittedAt} />
          </li>
        ))}
      </ul>
    </section>
  );
}
