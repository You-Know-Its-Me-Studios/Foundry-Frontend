import { PageNavigation } from "./PageNavigation";
import { PricingCard } from "@/components/ui/bento-pricing";
import { useState } from "react";
import { isDemoMode } from "../services/api";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { expansionServices, useExpansion } from "../app/expansion";
import type { CommunityKind } from "../domain/expansion";
import { Badge, DateLabel, Field, ProjectMedia } from "./ui";
import {
  PurchaseButton,
  dollars,
  label,
  recordPath,
  decimalCents,
  DataState,
  ResourceCard,
} from "./ExpansionUI";
export function TextSection({
  title,
  text,
  id,
}: {
  title: string;
  text?: string;
  id?: string;
}) {
  return text ? (
    <section className="resource-section" id={id}>
      <h2>{title}</h2>
      <p className="preserve-lines">{text}</p>
    </section>
  ) : null;
}
export function CommunityBody({
  kind,
  record: r,
  own,
  administrator,
  fullAccess = false,
  open,
  act,
  pending,
  task,
  retry,
}: {
  kind: CommunityKind;
  record: any;
  own: boolean;
  administrator: boolean;
  fullAccess?: boolean;
  open: (a: string, p?: string) => void;
  act: (a: string, input?: Record<string, unknown>) => Promise<unknown>;
  pending: boolean;
  task: ReturnType<typeof useTask>;
  retry?: () => void;
}) {
  const person = usePerson(),
    { data: app } = useApp(),
    navigate = useNavigate(),
    [amount, setAmount] = useState("5.00");
  const project = app.projects.find((p) => p.id === r.projectId),
    memberName = (id: string) =>
      app.profiles.find((p) => p.id === id)?.name || "Member";
  const button = (action: string, title: string) => (
    <button
      className="button subtle"
      disabled={pending}
      onClick={() => open(action)}
    >
      {title}
    </button>
  );
  const perform = (action: string, input: Record<string, unknown> = {}) =>
    void task.run(() => act(action, input));
  if (kind === "resources")
    return <ResourceBody r={r} task={task} fullAccess={fullAccess} />;
  if (kind === "products")
    return (
      <>
        <TextSection title="Product Preview" text={r.preview} />
        {project && (
          <div className="product-preview">
            <ProjectMedia project={project} large />
          </div>
        )}
        <TextSection title="License / Permitted Use" text={r.license} />
        <TextSection title="Updates & Support" text={r.updateTerms} />
        <p className="small">
          Versions Included: {label(r.updateAccess || "all-versions")}
        </p>
        {r.previewUrl && (
          <a
            className="text-link"
            href={r.previewUrl}
            target="_blank"
            rel="noreferrer"
          >
            Open Demonstration
            <ArrowUpRight size={16} />
          </a>
        )}
        <h2>Versions</h2>
        {r.files.map((f: any) => (
          <article className="record-row" key={f.id}>
            <div>
              <strong>Version {f.version}</strong>
              <p>{f.notes}</p>
            </div>
            <button
              className="button subtle"
              disabled={pending}
              onClick={() =>
                void task.run(async () => {
                  const result = await expansionServices.community.download(
                    "products",
                    r.id,
                    f.id,
                  );
                  window.open(result.url, "_blank", "noopener,noreferrer");
                })
              }
            >
              Download
              <ArrowUpRight size={16} />
            </button>
          </article>
        ))}
      </>
    );
  if (kind === "contributions")
    return (
      <>
        <div className="credit-status">
          <Badge>
            {r.status === "confirmed" && r.confirmations.length
              ? "Collaborator-Confirmed"
              : label(r.status)}
          </Badge>
          <span>{memberName(r.memberId)}</span>
        </div>
        <TextSection title="Contribution" text={r.deliverable} />
        {r.evidenceUrl && (
          <a
            className="text-link"
            href={r.evidenceUrl}
            target="_blank"
            rel="noreferrer"
          >
            Supporting Work
            <ArrowUpRight size={16} />
          </a>
        )}
        {r.confirmations.map((c: any) => (
          <section className="confirmation-note" key={c.personId}>
            <strong>Confirmed by {memberName(c.personId)}</strong>
            <p>{c.note}</p>
            <DateLabel value={c.at} />
          </section>
        ))}
        {r.confirmationHistory?.length > 0 && (
          <details>
            <summary>Previous Confirmations</summary>
            {r.confirmationHistory.map((c: any, i: number) => (
              <section className="confirmation-note" key={i}>
                <strong>{memberName(c.personId)}</strong>
                <p>{c.deliverable}</p>
                <p>{c.note}</p>
                <span className="small muted">
                  Superseded <DateLabel value={c.correctedAt} />
                </span>
              </section>
            ))}
          </details>
        )}
        {r.corrections.map((c: any, i: number) => (
          <section className="confirmation-note" key={i}>
            <strong>Correction · {memberName(c.personId)}</strong>
            <p>{c.text}</p>
          </section>
        ))}
        {person && (
          <div className="actions">
            {person.id !== r.memberId &&
              r.status !== "withdrawn" &&
              button("confirm", "Confirm Contribution")}
            {button("correct", "Suggest a Correction")}
          </div>
        )}
      </>
    );
  if (kind === "reviews")
    return (
      <>
        <TextSection title="Question" text={r.question} />
        {r.evidenceUrl && (
          <a
            className="text-link"
            href={r.evidenceUrl}
            target="_blank"
            rel="noreferrer"
          >
            Review the Evidence
            <ArrowUpRight size={16} />
          </a>
        )}
        {r.reviewMode === "professional" && (
          <div className="panel">
            <p>Requested Reviewer: {memberName(r.expertId)}</p>
            <p>Review Fee: {dollars(r.price.amount)}</p>
            {own && (
              <Link
                className="button subtle"
                to={`/workspace/editor/engagements/new?reviewId=${r.id}&buyerId=${r.ownerId}&sellerId=${r.expertId}`}
              >
                Propose Review Scope
              </Link>
            )}
          </div>
        )}
        <h2>Responses</h2>
        {!r.responses.length && <p>No responses yet.</p>}
        {r.responses.map((f: any) => (
          <Feedback key={f.id} feedback={f} memberName={memberName} />
        ))}
        {person &&
          r.ownerId !== person.id &&
          r.status !== "resolved" &&
          button("respond", "Give Feedback")}
        {own && r.status !== "resolved" && button("resolve", "Resolve Request")}
        <TextSection title="Resolution" text={r.resolution} />
      </>
    );
  if (kind === "submissions")
    return (
      <>
        <Link className="text-link" to={`/learning/${r.resourceId}`}>
          Practice Brief
          <ArrowRight size={16} />
        </Link>
        <TextSection title="Self-Assessment" text={r.selfAssessment} />
        {r.evidenceUrl && (
          <a
            className="text-link"
            href={r.evidenceUrl}
            target="_blank"
            rel="noreferrer"
          >
            Open Submission
            <ArrowUpRight size={16} />
          </a>
        )}
        <h2>Peer Feedback</h2>
        {!r.feedback.length && <p>No peer feedback yet.</p>}
        {r.feedback.map((f: any) => (
          <Feedback key={f.id} feedback={f} memberName={memberName} />
        ))}
        {person &&
          r.ownerId !== person.id &&
          button("respond", "Give Feedback")}
        {own && (
          <div className="actions">
            {button("complete", "Mark Self-Reported Completion")}
            {!r.portfolioId &&
              button("publish-portfolio", "Publish to Portfolio")}
          </div>
        )}
      </>
    );
  if (kind === "references")
    return (
      <>
        <p className="small muted">
          Collaboration With {memberName(r.subjectId)}
          {project && ` · ${project.name}`}
        </p>
        {Object.entries({
          communication: "Communication",
          clarity: "Clarity",
          feedback: "Feedback",
          scope: "Scope Management",
        }).map(([key, title]) => (
          <TextSection key={key} title={title} text={r[key]} />
        ))}
        <TextSection title="Owner Response" text={r.response} />
        {person?.id === r.subjectId && button("respond", "Write a Response")}
      </>
    );
  return (
    <ExtendedBody
      {...{
        kind,
        r,
        own,
        administrator,
        open,
        act,
        pending,
        button,
        perform,
        memberName,
        person,
        app,
        navigate,
        task,
        retry,
        amount,
        setAmount,
      }}
    />
  );
}
function Feedback({
  feedback: f,
  memberName,
}: {
  feedback: any;
  memberName: (id: string) => string;
}) {
  return (
    <article className="feedback-note">
      <strong>{memberName(f.personId)}</strong>
      <p className="preserve-lines">{f.text}</p>
      {f.resourceIds.map((id: string) => (
        <Link className="text-link small" key={id} to={`/learning/${id}`}>
          Suggested Resource
          <ArrowUpRight size={14} />
        </Link>
      ))}
      <DateLabel value={f.at} />
    </article>
  );
}
function ExtendedBody(props: any) {
  const {
    kind,
    r,
    own,
    administrator,
    open,
    act,
    pending,
    button,
    perform,
    memberName,
    person,
    app,
    navigate,
    task,
    amount,
    setAmount,
  } = props;
  if (kind === "crews")
    return (
      <>
        <h2>Members</h2>
        {r.members.map((m: any) => (
          <div className="record-row" key={m.personId}>
            <Link to={`/people/${m.personId}`}>{memberName(m.personId)}</Link>
            <Badge>{label(m.permission)}</Badge>
            <span>{label(m.status)}</span>
            {own && m.personId !== r.ownerId && (
              <select
                aria-label={`Permission for ${memberName(m.personId)}`}
                value={m.permission}
                onChange={(e) =>
                  perform("permission", {
                    personId: m.personId,
                    permission: e.target.value,
                  })
                }
              >
                <option value="member">Member</option>
                <option value="manager">Manager</option>
              </select>
            )}
          </div>
        ))}
        <div className="actions">
          {own && button("invite", "Invite a Member")}
          {r.viewerMembership?.status === "invited" && (
            <button className="button" onClick={() => perform("join")}>
              Accept Hub Invitation
            </button>
          )}
          {r.viewerMembership?.status === "active" &&
            person?.id !== r.ownerId &&
            button("leave", "Leave Hub")}
          {own && button("transfer", "Transfer Ownership")}
        </div>
        <h2>Collective Work</h2>
        {r.projectIds.length ? (
          r.projectIds.map((id: string) => (
            <p key={id}>
              <Link to={`/projects/${id}`}>
                {app.projects.find((p: any) => p.id === id)?.name || "Project"}
                <ArrowUpRight size={15} />
              </Link>
            </p>
          ))
        ) : (
          <p>No linked projects.</p>
        )}
        {r.website && (
          <a
            className="text-link"
            href={r.website}
            target="_blank"
            rel="noreferrer"
          >
            Hub Website
            <ArrowUpRight size={16} />
          </a>
        )}
      </>
    );
  if (kind === "sessions") return <SessionBody {...props} />;
  if (kind === "engagements") return <EngagementBody {...props} />;
  if (kind === "rolePlans")
    return (
      <>
        <TextSection
          title="First Useful Deliverable"
          text={r.firstDeliverable}
        />
        <TextSection title="Responsibilities" text={r.responsibilities} />
        {r.mentoring && (
          <section>
            <h2>Mentoring</h2>
            <p>
              {memberName(r.mentorId)} ·{" "}
              {r.mentorConfirmed
                ? "Confirmed Mentor"
                : "Awaiting Mentor Confirmation"}
            </p>
            <TextSection
              title="Expected Starting Ability"
              text={r.startingAbility}
            />
            <ul>
              {r.objectives.map((o: string, i: number) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
            <TextSection
              title="Support & Review Availability"
              text={r.supportAvailability}
            />
            {person?.id === r.mentorId && !r.mentorConfirmed && (
              <button
                className="button"
                onClick={() => perform("confirm-mentor")}
              >
                Confirm Mentoring Commitment
              </button>
            )}
          </section>
        )}
        {r.requirements.length > 0 && <h2>Working Setup</h2>}
        {r.requirements.length
          ? r.requirements.map((q: any, i: number) => (
              <article className="record-row" key={i}>
                <div>
                  <strong>{q.name}</strong>
                  <p>{q.details}</p>
                  <span>
                    {q.provided ? "Access Provided" : "Bring Your Own Access"} ·
                    Costs: {label(q.costPayer)}
                  </span>
                </div>
              </article>
            ))
          : null}
        <h2>Screening</h2>
        {r.questions.map((q: any) => (
          <details className="screening-question" key={q.id}>
            <summary>
              {q.question}
              <Badge>{label(q.qualification)}</Badge>
            </summary>
            <dl>
              <dt>Why It Matters</dt>
              <dd>{q.rationale}</dd>
              <dt>Evidence to Request</dt>
              <dd>{q.evidence}</dd>
              <dt>Strong Answer Indicators</dt>
              <dd>{q.strongAnswer}</dd>
              <dt>Follow-Up</dt>
              <dd>{q.followUp}</dd>
            </dl>
          </details>
        ))}
        {r.rubric.length > 0 && (
          <section className="resource-section">
            <h2>Evaluation Rubric</h2>
            {r.rubric.map((c: any) => (
              <article className="rubric-row" key={c.id}>
                <strong>
                  {c.label}
                  <span>Weight {c.weight}</span>
                </strong>
                <p>{c.guidance}</p>
              </article>
            ))}
          </section>
        )}
        {own && (
          <div className="actions">
            <Link
              className="button subtle"
              to={`/workspace/editor/rolePlans/${r.id}`}
            >
              Customize Screening
            </Link>
            <button
              className="button subtle"
              onClick={() => perform("reconfirm")}
            >
              Reconfirm Opening
            </button>
          </div>
        )}
        {r.reconfirmedAt && (
          <p className="small muted">
            Recruitment Reconfirmed <DateLabel value={r.reconfirmedAt} />
          </p>
        )}
      </>
    );
  if (kind === "wrapUps")
    return (
      <>
        <Badge>{label(r.outcome)}</Badge>
        <TextSection title="What Was Completed" text={r.result} />
        <TextSection title="Lessons" text={r.lessons} />
        <TextSection title="Remaining Work" text={r.remainingWork} />
        {r.contributionIds.map((id: string) => (
          <p key={id}>
            <Link to={recordPath("contributions", id)}>
              Contribution Credit
              <ArrowRight size={15} />
            </Link>
          </p>
        ))}
        {own && (
          <button
            className="button subtle"
            disabled={pending}
            onClick={() =>
              void task.run(async () => {
                const result = await expansionServices.collaboration.breakdown(
                  r.id,
                );
                navigate(`/workspace/editor/resources/${result.id}`);
              })
            }
          >
            Reuse in a Draft Breakdown
          </button>
        )}
      </>
    );
  return <CommercialBody {...props} />;
}
function ResourceBody({
  r,
  task,
  fullAccess,
}: {
  r: any;
  task: ReturnType<typeof useTask>;
  fullAccess: boolean;
}) {
  return (
    <>
      {r.contents.length > 0 &&
        (isDemoMode || !r.accessGranted || r.sections.length > 4) && (
          <section
            className={
              !isDemoMode
                ? "resource-contents live-resource-contents"
                : "resource-contents"
            }
          >
            <h2>Contents</h2>
            <ol>
              {(isDemoMode || !r.accessGranted
                ? r.contents
                : r.sections.map((s: any) => s.heading)
              ).map((c: string, i: number) => (
                <li key={i}>
                  {!isDemoMode && r.accessGranted ? (
                    <a href={`#resource-section-${i}`}>{c}</a>
                  ) : (
                    c
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
      {r.accessGranted ? (
        <>
          {!isDemoMode && r.kind === "practice" && (
            <>
              <h2>Objectives</h2>
              <ul>
                {r.objectives.map((o: string, i: number) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
              <TextSection title="Constraints" text={r.constraints} />
              <TextSection title="Deliverables" text={r.deliverables} />
            </>
          )}
          {r.sections.map((s: any, i: number) => (
            <TextSection
              id={!isDemoMode ? `resource-section-${i}` : undefined}
              title={s.heading}
              text={s.body}
              key={i}
            />
          ))}
          {r.questions.length > 0 && (
            <section className="resource-section">
              <h2>Screening Questions</h2>
              {r.questions.map((q: any, i: number) => (
                <details
                  className="screening-question"
                  key={q.id}
                  open={i === 0}
                >
                  <summary>
                    {i + 1}. {q.question}
                    <Badge>{label(q.qualification)}</Badge>
                  </summary>
                  <dl>
                    <dt>Why It Matters</dt>
                    <dd>{q.rationale}</dd>
                    <dt>Evidence to Request</dt>
                    <dd>{q.evidence}</dd>
                    <dt>Strong Answer Indicators</dt>
                    <dd>{q.strongAnswer}</dd>
                    <dt>Follow-Up</dt>
                    <dd>{q.followUp}</dd>
                  </dl>
                </details>
              ))}
            </section>
          )}
          {r.rubric.length > 0 && (
            <section className="resource-section">
              <h2>Evaluation Rubric</h2>
              {r.rubric.map((c: any) => (
                <article className="rubric-row" key={c.id}>
                  <strong>
                    {c.label}
                    <span>Weight {c.weight}</span>
                  </strong>
                  <p>{c.guidance}</p>
                </article>
              ))}
            </section>
          )}
          {r.kind === "practice" && isDemoMode && (
            <>
              <h2>Objectives</h2>
              <ul>
                {r.objectives.map((o: string, i: number) => (
                  <li key={i}>{o}</li>
                ))}
              </ul>
              <TextSection title="Constraints" text={r.constraints} />
              <TextSection title="Deliverables" text={r.deliverables} />
              <Link
                className="button"
                to={`/workspace/editor/submissions/new?resourceId=${r.id}`}
              >
                Submit Practice Work
                <ArrowRight size={17} />
              </Link>
            </>
          )}
          {r.kind === "practice" && !isDemoMode && (
            <Link
              className="button"
              to={`/workspace/editor/submissions/new?resourceId=${r.id}&returnTo=${encodeURIComponent(`/learning/${r.id}`)}`}
            >
              Submit Practice Work
              <ArrowRight size={17} />
            </Link>
          )}
          {r.kind === "breakdown" &&
            Object.entries({
              problem: "Problem",
              approach: "Approach",
              aiInvolvement: "AI Involvement",
              humanDecisions: "Human Decisions",
              failures: "Failures and Changes",
              verification: "Verification",
              outcome: "Outcome",
            }).map(([key, title]) => (
              <TextSection key={key} title={title} text={r[key]} />
            ))}
          {r.files.length > 0 && (
            <section className="resource-section">
              <h2>Downloads</h2>
              {r.files.map((f: any) => (
                <button
                  key={f.id}
                  className="download-row text-link"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      const result = await expansionServices.community.download(
                        "resources",
                        r.id,
                        f.id,
                      );
                      window.open(result.url, "_blank", "noopener,noreferrer");
                    })
                  }
                >
                  {f.version} · {f.notes || "Download"}
                  <ArrowUpRight size={16} />
                </button>
              ))}
            </section>
          )}
          {r.sources?.filter(Boolean).length > 0 && (
            <section className="resource-section">
              <h2>Sources</h2>
              <ul>
                {r.sources.filter(Boolean).map((s: string) => (
                  <li key={s}>
                    <a href={s} target="_blank" rel="noreferrer">
                      {new URL(s).hostname}
                      <ArrowUpRight size={14} />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <PricingCard className="locked-resource" titleBadge={fullAccess ? r.price.amount > 0 ? "Purchase Access" : "Access Unavailable" : r.plusIncluded ? "Included With Plus" : "Purchase Access"} priceLabel={r.price.amount > 0 ? dollars(r.price.amount) : undefined}>
          {r.price.amount > 0 && (
            <PurchaseButton
              kind="resource"
              targetId={r.id}
              title="Review Resource Purchase"
            />
          )}
          {r.plusIncluded && !fullAccess && (
            <Link className="text-link" to="/pricing">
              Compare Plus
              <ArrowRight size={16} />
            </Link>
          )}
        </PricingCard>
      )}
    </>
  );
}
function SessionBody({
  r,
  person,
  button,
  perform,
  memberName,
  own,
  pending,
  open,
  retry,
}: any) {
  return (
    <>
      <dl className="session-facts">
        <div>
          <dt>Starts</dt>
          <dd>
            {new Date(r.startsAt).toLocaleString(undefined, {
              timeZoneName: "short",
            })}
          </dd>
        </div>
        <div>
          <dt>Ends</dt>
          <dd>
            {new Date(r.endsAt).toLocaleString(undefined, {
              timeZoneName: "short",
            })}
          </dd>
        </div>
        <div>
          <dt>Places</dt>
          <dd>
            {r.registrationCount ??
              r.registrations.filter((x: any) => x.status !== "cancelled")
                .length}{" "}
            / {r.capacity}
          </dd>
        </div>
        {typeof r.booking?.availablePlaces === "number" && <div><dt>Available Places</dt><dd>{r.booking.availablePlaces}</dd></div>}
      </dl>
      <TextSection title="Agenda / Deliverables" text={r.deliverables} />
      <TextSection title="Eligibility" text={r.eligibility} />
      {r.prize && (
        <TextSection title="Confirmed Prize / Credits" text={r.prize} />
      )}
      {r.cancellationPolicy && <section className="info-box"><h3>Cancellation &amp; Refunds</h3><p>{r.cancellationPolicy}</p></section>}
      {r.cancelledAt && <p className="info-box">The host cancelled this {r.kind === "challenge" ? "Challenge" : "Session"}. New bookings are closed.</p>}
      {r.cancellationRefund && r.cancellationRefund.status !== "not-applicable" && <p className="info-box" role="status">{{
        "not-eligible": "Your registration is cancelled. This cancellation does not qualify for an automatic refund under the 24-hour rule. Other refund grounds and administrative remedies remain available.",
        pending: "Your registration is cancelled. Your automatic full refund is pending confirmation.",
        completed: "Your registration is cancelled and your full refund is confirmed.",
        "needs-attention": "Your registration is cancelled, but the automatic refund needs attention. Check your order or contact support.",
      }[r.cancellationRefund.status as "not-eligible" | "pending" | "completed" | "needs-attention"]}</p>}
      <div className="actions">
        {r.viewerRegistration?.status === "cancelled" && <Badge>Previous Registration Cancelled</Badge>}
        {r.cancelledAt ? <p>Bookings are closed because the host cancelled this event. Existing participation and payment history are preserved.</p> : (r.viewerRegistration && r.viewerRegistration.status !== "cancelled") ? (
          <>
            <Badge>{r.viewerRegistration.status === "registered" ? "Registered" : "Registration Pending"}</Badge>
            {r.viewerRegistration.status === "registered" && r.meetingUrl && (
              <a
                className="button"
                href={r.meetingUrl}
                target="_blank"
                rel="noreferrer"
              >
                Open Meeting
                <ArrowUpRight size={17} />
              </a>
            )}
            {r.viewerRegistration.status === "registered" && r.kind === "challenge" && button("submit", "Submit Work")}
            {button("cancel-registration", "Cancel Registration")}
          </>
        ) : r.booking?.state !== "open" ? (
          <div>{r.booking ? <p>{r.booking.reason || (r.booking.state === "full" ? "All places are currently registered or reserved." : "Registration is closed.")}</p> : <><p role="status">Booking availability has not been confirmed.</p>{retry && <button className="button subtle" type="button" onClick={retry}>Retry Availability Check</button>}</>}</div>
        ) : r.price.amount ? (
          <PricingCard className="bento-pricing-inline" titleBadge="Session Place" priceLabel={dollars(r.price.amount)} action={<PurchaseButton kind="session" targetId={r.id} title="Review Place" />} />
        ) : person ? (
          <button
            className="button"
            disabled={pending}
            onClick={() => perform("register")}
          >
            {r.viewerRegistration?.status === "cancelled" ? "Register Again Free" : "Register Free"}
          </button>
        ) : (
          <Link
            className="button"
            to={`/sign-in?next=${encodeURIComponent(recordPath("sessions", r.id))}`}
          >
            Sign In to Register
          </Link>
        )}
      </div>
      {r.submissions.length > 0 && (
        <section>
          <h2>Submissions</h2>
          {r.submissions.map((s: any) => (
            <article className="record-row" key={s.personId}>
              <div>
                <strong>{memberName(s.personId)}</strong>
                <p>{s.notes}</p>
                <a href={s.url} target="_blank" rel="noreferrer">
                  Open Work
                </a>
                {s.feedback && <p>{s.feedback}</p>}
              </div>
              {own && (
                <button
                  className="button subtle"
                  onClick={() => open("feedback", s.personId)}
                >
                  Give Feedback
                </button>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  );
}
function EngagementBody({ r, person, memberName, button }: any) {
  return (
    <>
      <dl className="session-facts">
        <div>
          <dt>Buyer</dt>
          <dd>{memberName(r.buyerId)}</dd>
        </div>
        <div>
          <dt>Contributor / Expert</dt>
          <dd>{memberName(r.sellerId)}</dd>
        </div>
        <div>
          <dt>Cash Fee</dt>
          <dd>{dollars(r.price.amount)}</dd>
        </div>
        <div>
          <dt>Delivery Due</dt>
          <dd>
            <DateLabel value={r.dueAt} />
          </dd>
        </div>
      </dl>
      <TextSection title="Deliverables" text={r.deliverables} />
      <TextSection title="Review Process" text={r.reviewProcess} />
      {r.financials && (
        <section className="panel">
          <h2>Agreed Financial Terms</h2>
          <dl className="price-breakdown">
            <div>
              <dt>Cash Fee</dt>
              <dd>{dollars(r.financials.amount)}</dd>
            </div>
            <div>
              <dt>Platform Fee</dt>
              <dd>{dollars(r.financials.platformFee)}</dd>
            </div>
            <div>
              <dt>Seller Proceeds</dt>
              <dd>{dollars(r.financials.sellerProceeds)}</dd>
            </div>
          </dl>
          <details>
            <summary>Refund & Dispute Policies</summary>
            <p>{r.financials.refundPolicy}</p>
            <p>{r.financials.disputePolicy}</p>
          </details>
        </section>
      )}
      <div className="actions">
        {person?.id === r.sellerId &&
          r.status === "proposed" &&
          button("agree", "Agree to This Scope")}
        {person?.id === r.buyerId && r.status === "agreed" && (
          <PurchaseButton
            kind="engagement"
            targetId={r.id}
            title="Review Payment & Fees"
          />
        )}
        {person?.id === r.sellerId &&
          ["funded", "changes-requested"].includes(r.status) &&
          button("deliver", "Submit Delivery")}
        {person?.id === r.buyerId && r.status === "delivered" && (
          <>
            {button("accept", "Accept Delivery")}
            {button("request-changes", "Request Changes")}
          </>
        )}
        {person?.id === r.buyerId &&
          ["funded", "delivered", "changes-requested"].includes(r.status) &&
          button("dispute", "Record a Dispute")}
        {["proposed", "agreed"].includes(r.status) &&
          button("cancel", "Cancel Proposal")}
      </div>
      {r.deliveries.map((d: any) => (
        <section className="confirmation-note" key={d.id}>
          <h3>
            Delivery <DateLabel value={d.at} />
          </h3>
          <p>{d.text}</p>
          {d.url && (
            <a href={d.url} target="_blank" rel="noreferrer">
              Open Delivery
            </a>
          )}
        </section>
      ))}
      <TextSection title="Review Notes" text={r.reviewNotes} />
      <p className="small muted">
        Payments use the provider's collection and payout flow. Delivery review
        is separate; this is not escrow.
      </p>
    </>
  );
}
function CommercialBody({
  kind,
  r,
  own,
  administrator,
  button,
  perform,
  task,
  pending,
  amount,
  setAmount,
}: any) {
  if (kind === "campaigns")
    return (
      <>
        <dl className="session-facts">
          <div>
            <dt>Budget</dt>
            <dd>{dollars(r.budget)}</dd>
          </div>
          <div>
            <dt>Funded</dt>
            <dd>{dollars(r.funded)}</dd>
          </div>
          <div>
            <dt>Delivered Spend</dt>
            <dd>{dollars(r.spent)}</dd>
          </div>
          <div>
            <dt>Impressions / Clicks</dt>
            <dd>
              {r.impressions} / {r.clicks}
            </dd>
          </div>
        </dl>
        <div className="creative-preview">
          <span className="eyebrow">Sponsored · Creative Preview</span>
          <h3>{r.title}</h3>
          <p>{r.summary}</p>
        </div>
        <div className="actions">
          {own &&
            r.status === "draft" &&
            button("submit", "Submit for Approval")}
          {administrator &&
            r.status === "submitted" &&
            button("approve", "Approve Campaign")}
          {own && r.status === "approved" && (
            <PurchaseButton
              kind="campaign"
              targetId={r.id}
              title="Review Campaign Budget"
            />
          )}
          {own && r.status === "running" && button("pause", "Pause Delivery")}
          {own && r.status === "paused" && button("resume", "Resume Delivery")}
        </div>
      </>
    );
  if (kind === "sponsorships")
    return (
      <>
        <TextSection title="Sponsor" text={r.sponsorName} />
        <TextSection title="Deliverables" text={r.deliverables} />
        <TextSection title="Eligibility" text={r.eligibility} />
        <TextSection title="Confirmed Prize / Credits" text={r.prize} />
        <p>Agreed Fee: {dollars(r.price.amount)}</p>
        <div className="actions">
          {administrator &&
            r.status === "proposal" &&
            button("approve", "Confirm Sponsor & Approve")}
          {administrator &&
            r.status === "approved" &&
            button("invoice", "Create Sponsorship Invoice")}
          {own && r.status === "invoiced" && (
            <PurchaseButton
              kind="sponsorship"
              targetId={r.id}
              title="Review Sponsorship Invoice"
            />
          )}
          {administrator &&
            r.status === "paid" &&
            button("fulfill", "Record Fulfillment")}
        </div>
        <TextSection title="Fulfillment" text={r.fulfillment} />
      </>
    );
  if (kind === "support")
    return (
      <>
        <TextSection title="Support Purpose" text={r.purpose} />
        <TextSection
          title="What Supporters Receive"
          text={r.supporterReceives}
        />
        <TextSection title="Refund Policy" text={r.refundsPolicy} />
        <SupportTotals id={r.id} target={r.target} />
        <Field label="Support Amount (USD)">
          <input
            type="number"
            min="1"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </Field>
        <PurchaseButton
          kind="support"
          targetId={r.id}
          amount={decimalCents(amount)}
          title="Review Voluntary Support"
        />
      </>
    );
  if (kind === "partners")
    return (
      <>
        <TextSection title="Tool / Provider" text={r.tool} />
        <TextSection title="Disclosure" text={r.disclosure} />
        <TextSection title="Access / Discount Details" text={r.eligibility} />
        {r.expiresAt && (
          <p>
            Expires <DateLabel value={r.expiresAt} />
          </p>
        )}
        <button
          className="button"
          disabled={pending}
          onClick={() =>
            void task.run(async () => {
              const result = await expansionServices.promotion.partner(r.id);
              window.open(result.url, "_blank", "noopener,noreferrer");
            })
          }
        >
          {r.kind === "discount" ? "View Offer" : "Visit Tool"}
          <ArrowUpRight size={16} />
        </button>
        {!!r.relatedResources?.length && (
          <section className="resource-section">
            <h2>Related Resources</h2>
            <div className="learning-grid">
              {r.relatedResources.map((resource: any) => (
                <ResourceCard key={resource.id} resource={resource} />
              ))}
            </div>
          </section>
        )}
      </>
    );
  if (kind === "inventory")
    return (
      <>
        <dl className="session-facts">
          <div>
            <dt>Placement</dt>
            <dd>{label(r.placement)}</dd>
          </div>
          <div>
            <dt>Rate</dt>
            <dd>
              {dollars(r.unitPrice)} · {label(r.billing)}
            </dd>
          </div>
          <div>
            <dt>Concurrent Campaigns</dt>
            <dd>{r.capacity}</dd>
          </div>
        </dl>
        <Link
          className="button"
          to={`/workspace/editor/campaigns/new?inventoryId=${r.id}`}
        >
          Draft a Campaign
        </Link>
      </>
    );
  if (kind === "alerts")
    return (
      <>
        <p>
          {label(r.kind)} · {r.enabled ? "Enabled" : "Disabled"}
        </p>
        <p className="small">{r.query}</p>
        {r.lastRunAt && <DateLabel value={r.lastRunAt} />}
      </>
    );
  if (kind === "portfolios")
    return (
      <>
        <p>Presentation: {label(r.theme)}</p>
        <div className="actions">
          <Link className="button" to={`/portfolio/${r.ownerId}`}>
            Preview Portfolio
            <ArrowRight size={17} />
          </Link>
          <Link className="text-link" to="/workspace/publishing">
            Publishing & Domain Settings
          </Link>
        </div>
      </>
    );
  return <p>{r.summary}</p>;
}
function SupportTotals({ id, target }: { id: string; target: number }) {
  const [page, setPage] = useState(1);
  const state = useExpansion(`support-totals:${id}:${page}`, () =>
    expansionServices.collaboration.support(id, page),
  );
  return (
    <DataState
      loading={state.loading} hasData={state.data !== undefined}
      error={state.error}
      retry={() => void state.refresh()}
    >
      {state.data && (
        <section className="support-totals panel">
          <h2>
            {dollars(state.data.total)} Supported
            {target > 0 && (
              <span className="small muted"> / {dollars(target)}</span>
            )}
          </h2>
          {target > 0 && (
            <progress
              max={target}
              value={Math.min(target, state.data.total)}
              aria-label="Net Successful Support"
            />
          )}
          {state.data.contributions.length ? (
            state.data.contributions.map((c, i) => (
              <div className="ledger-row" key={i}>
                <span>{c.name}</span>
                <strong>{dollars(c.amount)}</strong>
                <DateLabel value={c.createdAt} />
              </div>
            ))
          ) : (
            <p>No completed support payments.</p>
          )}
          <PageNavigation page={state.data.page} pageSize={state.data.pageSize} total={state.data.contributionsTotal} pending={state.loading} onPage={setPage} />
        </section>
      )}
    </DataState>
  );
}
