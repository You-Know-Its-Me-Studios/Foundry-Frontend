import { ChallengeBody } from "../courses/ChallengeBody";
import { LearningInstruction } from "../courses/LearningInstruction";
import { FoundryRichText } from "./FoundryRichText";
import { ResourceBody } from "../courses/ResourceReaderBody";
import { useState } from "react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "./ApplicationNavigation";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarBlank,
  Clock,
  Globe,
  Monitor,
  Tag
} from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { expansionServices } from "../app/expansion";
import type {
  CommunityKind,
  CommunityMap,
  Contribution,
  Crew,
  Engagement,
  Feedback as SubmissionFeedback,
  FileVersion,
  LearningResource,
  MemberSession,
  RubricCriterion,
  ScreeningQuestion,
  WorkingRequirement
} from "../domain/expansion";
import type { Profile, Project } from "../domain/models";
import { Badge, DateLabel } from "./ui";
import { PurchaseButton, dollars, label, recordPath, ResourceCard } from "./ExpansionUI";
export function TextSection({ title, text, id }: { title: string; text?: string; id?: string }) {
  return text ? (
    <section className="resource-section" id={id}>
      <h2>{title}</h2>
      <FoundryRichText text={text} />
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
  sessionPart
}: {
  own: boolean;
  administrator: boolean;
  fullAccess?: boolean;
  open: (a: string, p?: string) => void;
  act: (a: string, input?: Record<string, unknown>) => Promise<unknown>;
  pending: boolean;
  task: ReturnType<typeof useTask>;
  retry?: () => void;
  sessionPart?: "content" | "booking";
} & { [K in CommunityKind]: { kind: K; record: CommunityMap[K] } }[CommunityKind]) {
  const person = usePerson(),
    { data: app } = useApp(),
    navigate = useNavigate(),
    [amount, setAmount] = useState("5.00");
  const projectId = "projectId" in r && typeof r.projectId === "string" ? r.projectId : undefined;
  const project = kind === "products" ? undefined : app.projects.find(p => p.id === projectId),
    memberName = (id?: string) =>
      (id ? app.profiles.find(p => p.id === id)?.name : undefined) || "Member";
  const button = (action: string, title: string) => (
    <button className="button subtle" disabled={pending} onClick={() => open(action)}>
      {title}
    </button>
  );
  const perform = (action: string, input: Record<string, unknown> = {}) =>
    void task.run(() => act(action, input));
  if (kind === "sessions" && r.kind === "challenge")
    return <ChallengeBody challenge={r} task={task} />;
  if (kind === "resources") return <ResourceBody r={r} task={task} fullAccess={fullAccess} />;
  if (kind === "products")
    return (
      <>
        <TextSection title="Product Preview" text={r.preview} />
        <TextSection title="License / Permitted Use" text={r.license} />
        <TextSection title="Updates & Support" text={r.updateTerms} />
        <p className="small">Versions Included: {label(r.updateAccess || "all-versions")}</p>
        {r.previewUrl && (
          <a className="text-link" href={r.previewUrl} target="_blank" rel="noreferrer">
            Open Demonstration
            <ArrowUpRight size={16} />
          </a>
        )}
        <h2>Versions</h2>
        {r.files.map((f: FileVersion) => (
          <article className="record-row" key={f.id}>
            <div>
              <strong>Version {f.version}</strong>
              {f.notes && <FoundryRichText text={f.notes} />}
            </div>
            <button
              className="button subtle"
              disabled={pending}
              onClick={() =>
                void task.run(async () => {
                  const result = await expansionServices.community.download("products", r.id, f.id);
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
          <a className="text-link" href={r.evidenceUrl} target="_blank" rel="noreferrer">
            Supporting Work
            <ArrowUpRight size={16} />
          </a>
        )}
        {r.confirmations.map((c: Contribution["confirmations"][number]) => (
          <section className="confirmation-note" key={c.personId}>
            <strong>Confirmed by {memberName(c.personId)}</strong>
            <p>{c.note}</p>
            <DateLabel value={c.at} />
          </section>
        ))}
        {(r.confirmationHistory?.length ?? 0) > 0 && (
          <details>
            <summary>Previous Confirmations</summary>
            {r.confirmationHistory?.map(
              (c: NonNullable<Contribution["confirmationHistory"]>[number], i: number) => (
                <section className="confirmation-note" key={i}>
                  <strong>{memberName(c.personId)}</strong>
                  <p>{c.deliverable}</p>
                  <p>{c.note}</p>
                  <span className="small muted">
                    Superseded <DateLabel value={c.correctedAt} />
                  </span>
                </section>
              )
            )}
          </details>
        )}
        {r.corrections.map((c: Contribution["corrections"][number], i: number) => (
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
  if (kind === "submissions")
    return (
      <>
        <Link className="text-link" to={`/learning/${r.resourceId}`}>
          Practice Brief
          <ArrowRight size={16} />
        </Link>
        <TextSection title="Self-Assessment" text={r.selfAssessment} />
        {r.evidenceUrl && (
          <a className="text-link" href={r.evidenceUrl} target="_blank" rel="noreferrer">
            Open Submission
            <ArrowUpRight size={16} />
          </a>
        )}
        <h2>Peer Feedback</h2>
        {!r.feedback.length && <p>No peer feedback yet.</p>}
        {r.feedback.map((f: SubmissionFeedback) => (
          <Feedback key={f.id} feedback={f} memberName={memberName} />
        ))}
        {person && r.ownerId !== person.id && button("respond", "Give Feedback")}
        {own && (
          <div className="actions">
            {button("complete", "Mark Self-Reported Completion")}
            {!r.portfolioId && button("publish-portfolio", "Publish to Portfolio")}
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
        {(
          [
            ["communication", "Communication"],
            ["clarity", "Clarity"],
            ["feedback", "Feedback"],
            ["scope", "Scope Management"]
          ] as const
        ).map(([key, title]) => (
          <TextSection key={key} title={title} text={r[key]} />
        ))}
        <TextSection title="Owner Response" text={r.response} />
        {person?.id === r.subjectId && button("respond", "Write a Response")}
      </>
    );
  return (
    <ExtendedBody
      {...({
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
        part: sessionPart,
        amount,
        setAmount
      } as ExtendedBodyProps)}
    />
  );
}
function Feedback({
  feedback: f,
  memberName
}: {
  feedback: SubmissionFeedback;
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
type ExtendedKind = Exclude<
  CommunityKind,
  "resources" | "products" | "contributions" | "submissions" | "references"
>;
type ExtendedBodyProps = {
  own: boolean;
  administrator: boolean;
  open: (action: string, personId?: string) => void;
  pending: boolean;
  button: (action: string, title: string) => ReactNode;
  perform: (action: string, input?: Record<string, unknown>) => void;
  memberName: (id?: string) => string;
  person?: Profile;
  app: ReturnType<typeof useApp>["data"];
  navigate: ReturnType<typeof useNavigate>;
  task: ReturnType<typeof useTask>;
  retry?: () => void;
  part?: "content" | "booking";
} & { [K in ExtendedKind]: { kind: K; r: CommunityMap[K] } }[ExtendedKind];

function ExtendedBody(props: ExtendedBodyProps) {
  const { kind, r, own, pending, button, perform, memberName, person, app, navigate, task } = props;
  if (kind === "crews")
    return (
      <>
        <h2>Members</h2>
        {r.members.map((m: Crew["members"][number]) => (
          <div className="record-row" key={m.personId}>
            <Link to={`/people/${m.personId}`}>{memberName(m.personId)}</Link>
            <Badge>{label(m.permission)}</Badge>
            <span>{label(m.status)}</span>
            {own && m.personId !== r.ownerId && (
              <select
                aria-label={`Permission for ${memberName(m.personId)}`}
                value={m.permission}
                onChange={e =>
                  perform("permission", {
                    personId: m.personId,
                    permission: e.target.value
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
                {app.projects.find((p: Project) => p.id === id)?.name || "Project"}
                <ArrowUpRight size={15} />
              </Link>
            </p>
          ))
        ) : (
          <p>No linked projects.</p>
        )}
        {r.website && (
          <a className="text-link" href={r.website} target="_blank" rel="noreferrer">
            Hub Website
            <ArrowUpRight size={16} />
          </a>
        )}
      </>
    );
  if (kind === "sessions")
    return r.kind === "challenge" ? (
      <ChallengeBody challenge={r} task={task} />
    ) : (
      <SessionBody
        r={r}
        person={person}
        button={button}
        perform={perform}
        memberName={memberName}
        own={own}
        pending={pending}
        open={props.open}
        retry={props.retry}
        part={props.part}
      />
    );
  if (kind === "engagements") return <EngagementBody {...props} />;
  if (kind === "rolePlans")
    return (
      <>
        <TextSection title="First Useful Deliverable" text={r.firstDeliverable} />
        <TextSection title="Responsibilities" text={r.responsibilities} />
        {r.mentoring && (
          <section>
            <h2>Mentoring</h2>
            <p>
              {memberName(r.mentorId)} ·{" "}
              {r.mentorConfirmed ? "Confirmed Mentor" : "Awaiting Mentor Confirmation"}
            </p>
            <TextSection title="Expected Starting Ability" text={r.startingAbility} />
            <ul>
              {r.objectives.map((o: string, i: number) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
            <TextSection title="Support & Review Availability" text={r.supportAvailability} />
            {person?.id === r.mentorId && !r.mentorConfirmed && (
              <button className="button" onClick={() => perform("confirm-mentor")}>
                Confirm Mentoring Commitment
              </button>
            )}
          </section>
        )}
        {r.requirements.length > 0 && <h2>Working Setup</h2>}
        {r.requirements.length
          ? r.requirements.map((q: WorkingRequirement, i: number) => (
              <article className="record-row" key={i}>
                <div>
                  <strong>{q.name}</strong>
                  {q.details && <FoundryRichText text={q.details} />}
                  <span>
                    {q.provided ? "Access Provided" : "Bring Your Own Access"} · Costs:{" "}
                    {label(q.costPayer)}
                  </span>
                </div>
              </article>
            ))
          : null}
        <h2>Screening</h2>
        {r.questions.map((q: ScreeningQuestion) => (
          <details className="screening-question" key={q.id}>
            <summary>
              {q.question}
              <Badge>{label(q.qualification)}</Badge>
            </summary>
            <dl>
              <dt>Why It Matters</dt>
              <dd>
                <FoundryRichText text={q.rationale || ""} />
              </dd>
              <dt>Evidence to Request</dt>
              <dd>
                <FoundryRichText text={q.evidence || ""} />
              </dd>
              <dt>Strong Answer Indicators</dt>
              <dd>
                <FoundryRichText text={q.strongAnswer || ""} />
              </dd>
              <dt>Follow-Up</dt>
              <dd>
                <FoundryRichText text={q.followUp || ""} />
              </dd>
            </dl>
          </details>
        ))}
        {r.rubric.length > 0 && (
          <section className="resource-section">
            <h2>Evaluation Rubric</h2>
            {r.rubric.map((c: RubricCriterion) => (
              <article className="rubric-row" key={c.id}>
                <strong>
                  {c.label}
                  <span>Weight {c.weight}</span>
                </strong>
                {c.guidance && <FoundryRichText text={c.guidance} />}
              </article>
            ))}
          </section>
        )}
        {own && (
          <div className="actions">
            <Link className="button subtle" to={`/workspace/editor/rolePlans/${r.id}`}>
              Customize Screening
            </Link>
            <button className="button subtle" onClick={() => perform("reconfirm")}>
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
                const result = await expansionServices.collaboration.breakdown(r.id);
                navigate(`/workspace/editor/resources/${result.id}`);
              })
            }
          >
            Reuse in a Draft Breakdown
          </button>
        )}
      </>
    );
  if (kind === "support") return null;
  return <CommercialBody {...props} />;
}
function SessionTextSection({ title, text }: { title: string; text?: string }) {
  return text ? (
    <section className="resource-section">
      <h2>{title}</h2>
      <LearningInstruction text={text} />
    </section>
  ) : null;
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
  part = "all"
}: {
  r: MemberSession & {
    registrationCount?: number;
    viewerRegistration?: MemberSession["registrations"][number];
  };
  person?: Profile;
  button: (action: string, title: string) => ReactNode;
  perform: (action: string, input?: Record<string, unknown>) => void;
  memberName: (id: string) => string;
  own: boolean;
  pending: boolean;
  open: (action: string, personId?: string) => void;
  retry?: () => void;
  part?: "content" | "booking" | "all";
}) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const facts = (
    <dl className="session-facts">
      <div>
        <dt>
          <CalendarBlank size={20} aria-hidden="true" />
          <span className="sr-only">Date</span>
        </dt>
        <dd>
          <time dateTime={r.startsAt}>
            {new Intl.DateTimeFormat(undefined, {
              weekday: "long",
              month: "short",
              day: "numeric",
              year: "numeric"
            }).format(new Date(r.startsAt))}
          </time>
        </dd>
      </div>
      <div>
        <dt>
          <Clock size={20} aria-hidden="true" />
          <span className="sr-only">Time</span>
        </dt>
        <dd>
          {new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(r.startsAt))}–
          {new Intl.DateTimeFormat(undefined, { timeStyle: "short" }).format(new Date(r.endsAt))}
        </dd>
      </div>
      <div>
        <dt>
          <Globe size={20} aria-hidden="true" />
          <span className="sr-only">Times Shown In</span>
        </dt>
        <dd>{timeZone}</dd>
      </div>
      <div>
        <dt>
          <Monitor size={20} aria-hidden="true" />
          <span className="sr-only">Format</span>
        </dt>
        <dd>Online</dd>
      </div>
      <div>
        <dt>
          <Tag size={20} aria-hidden="true" />
          <span className="sr-only">Price</span>
        </dt>
        <dd>{r.price.amount ? dollars(r.price.amount) : "Free"}</dd>
      </div>
      <div className="learning-session-capacity">
        <dt>Places</dt>
        <dd>
          {r.registrationCount ??
            r.registrations.filter(
              (item: MemberSession["registrations"][number]) => item.status !== "cancelled"
            ).length}{" "}
          / {r.capacity}
          {typeof r.booking?.availablePlaces === "number" && (
            <> · {r.booking.availablePlaces} available</>
          )}
        </dd>
      </div>
    </dl>
  );
  const booking = (
    <>
      <div className="actions">
        {r.viewerRegistration?.status === "cancelled" && (
          <Badge>Previous Registration Canceled</Badge>
        )}
        {r.cancelledAt ? (
          <p>
            Bookings are closed because the host canceled this event. Existing participation and
            payment history are preserved.
          </p>
        ) : r.viewerRegistration && r.viewerRegistration.status !== "cancelled" ? (
          <>
            <Badge>
              {r.viewerRegistration.status === "registered" ? "Registered" : "Registration Pending"}
            </Badge>
            {r.viewerRegistration.status === "registered" && r.meetingUrl && (
              <a className="button" href={r.meetingUrl} target="_blank" rel="noreferrer">
                Open Meeting
                <ArrowUpRight size={17} />
              </a>
            )}
            {button("cancel-registration", "Cancel Registration")}
          </>
        ) : r.booking?.state !== "open" ? (
          <div>
            {r.booking ? (
              <p>
                {r.booking.reason ||
                  (r.booking.state === "full"
                    ? "All places are currently registered or reserved."
                    : "Registration is closed.")}
              </p>
            ) : (
              <>
                <p role="status">Booking availability has not been confirmed.</p>
                {retry && (
                  <button className="button subtle" type="button" onClick={retry}>
                    Retry Availability Check
                  </button>
                )}
              </>
            )}
          </div>
        ) : r.price.amount ? (
          <PurchaseButton kind="session" targetId={r.id} title="Review Place" />
        ) : person ? (
          <button className="button" disabled={pending} onClick={() => perform("register")}>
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
    </>
  );
  const content = (
    <div className="learning-session-content">
      <SessionTextSection title="Agenda / Deliverables" text={r.deliverables} />
      <SessionTextSection title="Eligibility" text={r.eligibility} />
      {r.prize && <SessionTextSection title="Confirmed Prize / Credits" text={r.prize} />}
      {r.cancellationPolicy && (
        <section className="info-box">
          <h3>Cancellation &amp; Refunds</h3>
          <p>{r.cancellationPolicy}</p>
        </section>
      )}
      {r.cancelledAt && (
        <p className="info-box">The host canceled this Session. New bookings are closed.</p>
      )}
      {r.cancellationRefund && r.cancellationRefund.status !== "not-applicable" && (
        <p className="info-box" role="status">
          {
            {
              "not-eligible":
                "Your registration is canceled. This cancellation does not qualify for an automatic refund under the 24-hour rule. Other refund grounds and administrative remedies remain available.",
              pending:
                "Your registration is canceled. Your automatic full refund is pending confirmation.",
              completed: "Your registration is canceled and your full refund is confirmed.",
              "needs-attention":
                "Your registration is canceled, but the automatic refund needs attention. Check your order or contact support."
            }[
              r.cancellationRefund.status as
                "not-eligible" | "pending" | "completed" | "needs-attention"
            ]
          }
        </p>
      )}
      {r.submissions.length > 0 && (
        <section>
          <h2>Submissions</h2>
          {r.submissions.map((s: MemberSession["submissions"][number]) => (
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
                <button className="button subtle" onClick={() => open("feedback", s.personId)}>
                  Give Feedback
                </button>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
  return part === "booking" ? (
    <section className="learning-session-booking">
      {facts}
      {booking}
    </section>
  ) : (
    <>
      {part === "all" && facts}
      {content}
      {part === "all" && booking}
    </>
  );
}
function EngagementBody({
  r,
  person,
  memberName,
  button
}: {
  r: Engagement;
  person?: Profile;
  memberName: (id: string) => string;
  button: (action: string, title: string) => ReactNode;
}) {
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
          <PurchaseButton kind="engagement" targetId={r.id} title="Review Payment & Fees" />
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
        {["proposed", "agreed"].includes(r.status) && button("cancel", "Cancel Proposal")}
      </div>
      {r.deliveries.map((d: Engagement["deliveries"][number]) => (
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
        Payments use the provider's collection and payout flow. Delivery review is separate; this is
        not escrow.
      </p>
    </>
  );
}
type CommercialKind =
  "campaigns" | "sponsorships" | "partners" | "inventory" | "alerts" | "portfolios";
type CommercialBodyProps = {
  [K in CommercialKind]: {
    kind: K;
    r: CommunityMap[K];
    own: boolean;
    administrator: boolean;
    button: (action: string, title: string) => ReactNode;
    task: ReturnType<typeof useTask>;
    pending: boolean;
  };
}[CommercialKind];
function CommercialBody({
  kind,
  r,
  own,
  administrator,
  button,
  task,
  pending
}: CommercialBodyProps) {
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
          {own && r.status === "draft" && button("submit", "Submit for Approval")}
          {administrator && r.status === "submitted" && button("approve", "Approve Campaign")}
          {own && r.status === "approved" && (
            <PurchaseButton kind="campaign" targetId={r.id} title="Review Campaign Budget" />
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
            <PurchaseButton kind="sponsorship" targetId={r.id} title="Review Sponsorship Invoice" />
          )}
          {administrator && r.status === "paid" && button("fulfill", "Record Fulfillment")}
        </div>
        <TextSection title="Fulfillment" text={r.fulfillment} />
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
              {r.relatedResources.map((resource: LearningResource) => (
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
        <Link className="button" to={`/workspace/editor/campaigns/new?inventoryId=${r.id}`}>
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
  return null;
}
