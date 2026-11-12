import { useEffect, useState } from "react";
import { usePerson, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { AccountIdentity } from "../components/AccountIdentity";
import { PageNavigation } from "../components/PageNavigation";
import { Tabs, TabPanel } from "../components/Tabs";
import { Badge, DateLabel, ErrorBox, Field, Pending } from "../components/ui";
import { DataState, dollars } from "../components/ExpansionUI";
import {
  approvalLabels,
  partnershipApi,
  payoutLabels,
  percent,
  type AgreementTerms,
  type ApplicationAnswers,
  type ContentKind,
  type CreatorOverview,
  type Submission
} from "./api";
import "../pages/foundry-workspace.css";

export function termsRows(terms: AgreementTerms): [string, string][] {
  return [
    [
      "Partnership Term",
      `${terms.term.startsAt.slice(0, 10)} to ${terms.term.endsAt.slice(0, 10)} (UTC)`
    ],
    [
      "Subscription Revenue Share Pool",
      `${percent(terms.compensation.poolRateBps)} of qualifying net subscription revenue from members who use included partner content, shared among participating creators`
    ],
    [
      "Statements",
      `Monthly, finalized at least ${terms.compensation.statementHoldDays} days after each month ends, then paid with your weekly seller payouts`
    ],
    [
      "License",
      `${terms.licensing.exclusive ? "Exclusive" : "Nonexclusive"}; you keep ownership${terms.licensing.independentSalesPermitted ? " and may keep selling your content" : ""}`
    ],
    ["Withdrawal Notice", `${terms.withdrawal.creatorNoticeDays} days`],
    [
      "Content Review",
      `Each submission is reviewed individually; quality reviews about every ${terms.review.qualityReviewMonths} months; ${terms.review.correctionDays}-day correction period`
    ]
  ];
}
export function TermsList({ terms }: { terms: AgreementTerms }) {
  return (
    <dl className="price-breakdown">
      {termsRows(terms).map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
const statusTone = (value: string) =>
  ["active", "approved", "paid", "provisionally-approved", "resolved"].includes(value)
    ? "active"
    : ["declined", "restricted", "ended", "needs-attention"].includes(value)
      ? "danger"
      : "neutral";
const blankAnswers = (): ApplicationAnswers => ({
  summary: "",
  audience: "",
  plannedContent: "",
  samples: []
});

/** The creator's own partnership: apply, follow review, verify identity when approved,
 * sign the issued agreement, then offer individual items and read finalized statements. */
export function CreatorPartnership() {
  const person = usePerson();
  const state = useExpansion(`partnership:me:${person?.id}`, () => partnershipApi.overview());
  const [open, setOpen] = useState(false);
  const data = state.data,
    record = data?.partnership;
  return (
    <section
      className="panel form-stack"
      id="creator-partnership"
      aria-labelledby="creator-partnership-title"
    >
      <div className="section-heading">
        <h2 id="creator-partnership-title">Creator Partnership</h2>
        {record && (
          <Badge
            tone={statusTone(
              record.partnershipStatus === "inactive"
                ? record.approvalStatus
                : record.partnershipStatus
            )}
          >
            {record.partnershipStatus === "inactive"
              ? approvalLabels[record.approvalStatus]
              : record.partnershipStatus === "active"
                ? "Partnership Active"
                : record.partnershipStatus === "restricted"
                  ? "Partnership Restricted"
                  : "Term Ended"}
          </Badge>
        )}
      </div>
      <DataState
        loading={state.loading}
        hasData={!!data}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {data && !record && !open && (
          <>
            <p>
              Offer your paid courses and resources to Plus and Pro members. You keep ownership and
              can keep selling them. Each item you offer is reviewed individually.
            </p>
            <div className="actions">
              <button className="button subtle" onClick={() => setOpen(true)}>
                Learn More and Apply
              </button>
            </div>
          </>
        )}
        {data && !record && open && (
          <ApplicationForm
            onSaved={() => void state.refresh()}
            onCancel={() => setOpen(false)}
            intro
          />
        )}
        {data && record && <PartnershipStatus data={data} refresh={() => void state.refresh()} />}
      </DataState>
    </section>
  );
}

function ApplicationForm({
  initial,
  onSaved,
  onCancel,
  intro = false
}: {
  initial?: ApplicationAnswers;
  onSaved: () => void;
  onCancel?: () => void;
  intro?: boolean;
}) {
  const task = useTask(),
    [answers, setAnswers] = useState<ApplicationAnswers>(initial || blankAnswers()),
    [requestId] = useState(() => crypto.randomUUID());
  const courses = useExpansion("partnership:samples:course", () =>
      partnershipApi.content("course")
    ),
    resources = useExpansion("partnership:samples:resource", () =>
      partnershipApi.content("resource")
    );
  const samples = [...(courses.data?.items || []), ...(resources.data?.items || [])];
  const fields: Record<string, string> = task.error?.fields || {};
  const toggle = (kind: ContentKind, id: string, checked: boolean) =>
    setAnswers(previous => ({
      ...previous,
      samples: checked
        ? [...previous.samples, { kind, id }]
        : previous.samples.filter(row => !(row.kind === kind && row.id === id))
    }));
  return (
    <form
      className="form-stack"
      onSubmit={event => {
        event.preventDefault();
        void task.run(async () => {
          await partnershipApi.apply(answers, requestId);
          onSaved();
        });
      }}
    >
      {intro && (
        <div className="info-box">
          <p>
            <strong>How it works.</strong> Foundry reviews your application. If it is provisionally
            approved, you verify your identity and receive a partnership agreement to review and
            sign. After signing, you choose which paid courses and resources to offer; each one is
            reviewed before Plus and Pro members can use it.
          </p>
          <p>
            Inclusion is nonexclusive: you keep ownership and your ordinary sales continue under
            your existing marketplace terms. Subscription revenue sharing details are part of the
            agreement you would review before signing.
          </p>
        </div>
      )}
      <Field
        label="About Your Teaching or Creator Work"
        required
        name="answers.summary"
        error={fields["answers.summary"]}
      >
        <textarea
          required
          minLength={40}
          maxLength={2000}
          rows={4}
          value={answers.summary}
          onChange={event => setAnswers({ ...answers, summary: event.target.value })}
        />
      </Field>
      <Field
        label="Who Your Content Is For"
        required
        name="answers.audience"
        error={fields["answers.audience"]}
      >
        <textarea
          required
          minLength={20}
          maxLength={1000}
          rows={3}
          value={answers.audience}
          onChange={event => setAnswers({ ...answers, audience: event.target.value })}
        />
      </Field>
      <Field
        label="Content You Plan to Offer"
        required
        name="answers.plannedContent"
        error={fields["answers.plannedContent"]}
      >
        <textarea
          required
          minLength={20}
          maxLength={2000}
          rows={3}
          value={answers.plannedContent}
          onChange={event => setAnswers({ ...answers, plannedContent: event.target.value })}
        />
      </Field>
      {samples.length > 0 && (
        <fieldset className="form-stack">
          <legend>Examples of Your Published Work (Optional)</legend>
          {samples.slice(0, 20).map(item => (
            <label className="check-label" key={`${item.kind}:${item.id}`}>
              <input
                type="checkbox"
                checked={answers.samples.some(row => row.kind === item.kind && row.id === item.id)}
                disabled={
                  !answers.samples.some(row => row.kind === item.kind && row.id === item.id) &&
                  answers.samples.length >= 10
                }
                onChange={event => toggle(item.kind, item.id, event.target.checked)}
              />
              {item.title}{" "}
              <span className="muted small">{item.kind === "course" ? "Course" : "Resource"}</span>
            </label>
          ))}
        </fieldset>
      )}
      <ErrorBox error={task.error} hideFields />
      <div className="actions">
        <button className="button" disabled={task.pending}>
          {task.pending ? (
            <Pending label="Submitting…" />
          ) : initial ? (
            "Resubmit Application"
          ) : (
            "Submit Application"
          )}
        </button>
        {onCancel && (
          <button type="button" className="text-link" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function PartnershipStatus({ data, refresh }: { data: CreatorOverview; refresh: () => void }) {
  const record = data.partnership!;
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<"content" | "earnings" | "agreements">("content");
  const signedAny = data.agreements.length > 0;
  return (
    <>
      {record.feedback && (
        <div
          className={record.feedback.kind === "decline" ? "error-box error-box-inline" : "info-box"}
          role="status"
        >
          <strong>
            {record.feedback.kind === "information"
              ? "Information Requested"
              : record.feedback.kind === "decline"
                ? "Review Feedback"
                : "Message from Foundry"}
          </strong>
          <p className="preserve-lines">{record.feedback.message}</p>
        </div>
      )}
      {record.restriction && record.partnershipStatus === "restricted" && (
        <div className="error-box error-box-inline" role="status">
          <strong>Partnership Restricted</strong>
          <p className="preserve-lines">{record.restriction.reason}</p>
        </div>
      )}
      {record.approvalStatus === "submitted" && (
        <p>
          Your application is awaiting review. You will be notified of the decision. Submitted{" "}
          <DateLabel value={record.submittedAt} />.
        </p>
      )}
      {["information-requested", "declined"].includes(record.approvalStatus) &&
        (editing ? (
          <ApplicationForm
            initial={record.application}
            onSaved={() => {
              setEditing(false);
              refresh();
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className="actions">
            <button className="button subtle" onClick={() => setEditing(true)}>
              {record.approvalStatus === "declined"
                ? "Update and Request Reconsideration"
                : "Add Information and Resubmit"}
            </button>
          </div>
        ))}
      {record.approvalStatus === "provisionally-approved" && data.identity.required && (
        <>
          <p>
            Your application is provisionally approved. Verify your identity so Foundry can issue
            your partnership agreement.
          </p>
          <AccountIdentity onVerified={refresh} />
        </>
      )}
      {record.approvalStatus === "provisionally-approved" &&
        !data.identity.required &&
        !data.pendingAgreement &&
        !signedAny && (
          <p role="status">
            Your identity is verified. Foundry is preparing your partnership agreement; you will be
            notified when it is ready to sign.
          </p>
        )}
      {data.pendingAgreement &&
        (data.identity.verified ? (
          <SignAgreement data={data} onSigned={refresh} />
        ) : (
          <p>Verify your identity above to sign the agreement Foundry issued.</p>
        ))}
      {signedAny && (
        <>
          {data.activeAgreement && (
            <p className="small muted">
              Current term through <DateLabel value={data.activeAgreement.terms.term.endsAt} />.
            </p>
          )}
          <Tabs
            id="creator-partnership-tabs"
            label="Creator Partnership"
            value={tab}
            onChange={setTab}
            items={[
              { value: "content", label: "Included Content" },
              { value: "earnings", label: "Royalty Statements" },
              { value: "agreements", label: "Agreements" }
            ]}
          />
          <TabPanel id="creator-partnership-tabs" value="content" active={tab === "content"}>
            <PartnershipContent data={data} />
          </TabPanel>
          <TabPanel id="creator-partnership-tabs" value="earnings" active={tab === "earnings"}>
            <RoyaltyStatements />
          </TabPanel>
          <TabPanel id="creator-partnership-tabs" value="agreements" active={tab === "agreements"}>
            <ul className="content-stack">
              {data.agreements.map(row => (
                <li key={row.id}>
                  <strong>{row.title}</strong> · Version {row.version} ·{" "}
                  <DateLabel value={row.startsAt} /> to <DateLabel value={row.endsAt} />
                  {row.signatureId && (
                    <>
                      {" "}
                      ·{" "}
                      <a className="text-link" href={partnershipApi.signedCopyUrl(row.signatureId)}>
                        Download Signed Copy
                      </a>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </TabPanel>
        </>
      )}
      {data.events.length > 0 && (
        <details>
          <summary>Status History</summary>
          <ol className="content-stack">
            {data.events.map(event => (
              <li key={event.id}>
                <DateLabel value={event.at} /> ·{" "}
                {event.actor === "administrator" ? "Foundry" : "You"}:{" "}
                {event.action.replace(/[.-]/g, " ")}
                {event.message && <p className="preserve-lines small">{event.message}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}

function SignAgreement({ data, onSigned }: { data: CreatorOverview; onSigned: () => void }) {
  const agreement = data.pendingAgreement!,
    task = useTask(),
    [accepted, setAccepted] = useState(false);
  return (
    <form
      className="form-stack"
      onSubmit={event => {
        event.preventDefault();
        void task.run(async () => {
          await partnershipApi.sign(agreement.id, agreement.digest, data.consent.signing);
          onSigned();
        });
      }}
    >
      <h3>{agreement.document.title}</h3>
      <p className="small muted">
        Version {agreement.document.version} · Issued <DateLabel value={agreement.issuedAt} /> ·
        Agreement SHA-256 <code>{agreement.digest}</code>
      </p>
      <div
        className="panel preserve-lines"
        tabIndex={0}
        aria-label="Agreement Text"
        style={{ maxHeight: "24rem", overflow: "auto" }}
      >
        {agreement.document.body}
      </div>
      <h4>Commercial Terms</h4>
      <TermsList terms={agreement.terms} />
      <label className="check-label">
        <input
          type="checkbox"
          required
          checked={accepted}
          onChange={event => setAccepted(event.target.checked)}
        />
        {data.consent.signing}
      </label>
      <ErrorBox error={task.error} />
      <button className="button" disabled={task.pending || !accepted}>
        {task.pending ? <Pending label="Signing…" /> : "Sign Agreement"}
      </button>
    </form>
  );
}

function PartnershipContent({ data }: { data: CreatorOverview }) {
  const person = usePerson(),
    [page, setPage] = useState(1);
  const list = useExpansion(`partnership:submissions:${person?.id}:${page}`, () =>
    partnershipApi.submissions(page)
  );
  const active = data.partnership?.partnershipStatus === "active";
  return (
    <div className="form-stack">
      {active ? (
        <SubmitContent consent={data.consent.submission} onSubmitted={() => void list.refresh()} />
      ) : (
        <p>
          Content submissions are paused while your partnership is{" "}
          {data.partnership?.partnershipStatus === "restricted"
            ? "restricted"
            : "outside a signed term"}
          .
        </p>
      )}
      <DataState
        loading={list.loading}
        hasData={!!list.data}
        error={list.error}
        retry={() => void list.refresh()}
      >
        {list.data &&
          (!list.data.items.length ? (
            <p className="muted">No content submitted yet.</p>
          ) : (
            <div className="managed-records">
              {list.data.items.map(row => (
                <SubmissionRow key={row.id} row={row} refresh={() => void list.refresh()} />
              ))}
            </div>
          ))}
        {list.data && (
          <PageNavigation
            {...list.data}
            pending={list.loading}
            onPage={setPage}
            label="Submission Pages"
          />
        )}
      </DataState>
    </div>
  );
}

function SubmitContent({ consent, onSubmitted }: { consent: string; onSubmitted: () => void }) {
  const task = useTask(),
    [kind, setKind] = useState<ContentKind>("course"),
    [page, setPage] = useState(1),
    [itemId, setItemId] = useState(""),
    [note, setNote] = useState(""),
    [accepted, setAccepted] = useState(false),
    [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const items = useExpansion(`partnership:eligible:${kind}:${page}`, () =>
    partnershipApi.content(kind, page)
  );
  useEffect(() => {
    setItemId("");
  }, [kind, page]);
  const available = (items.data?.items || []).filter(item => !item.submission);
  return (
    <form
      className="form-stack"
      onSubmit={event => {
        event.preventDefault();
        void task.run(async () => {
          await partnershipApi.submit({ kind, itemId, note, consentText: consent }, requestId);
          setItemId("");
          setNote("");
          setAccepted(false);
          setRequestId(crypto.randomUUID());
          await items.refresh();
          onSubmitted();
        });
      }}
    >
      <h3>Offer Content for Subscribers</h3>
      <Field label="Content Type">
        <select
          value={kind}
          onChange={event => {
            setKind(event.target.value as ContentKind);
            setPage(1);
          }}
        >
          <option value="course">Paid Course</option>
          <option value="resource">Paid Resource</option>
        </select>
      </Field>
      <DataState
        loading={items.loading}
        hasData={!!items.data}
        error={items.error}
        retry={() => void items.refresh()}
      >
        {items.data &&
          (!available.length && page === 1 && items.data.total <= items.data.pageSize ? (
            <p className="muted">
              {items.data.total
                ? "Every published paid item of this type has already been submitted."
                : `Publish a paid ${kind} to offer it here. Free content is already available to everyone.`}
            </p>
          ) : (
            <Field label="Content" required>
              <select required value={itemId} onChange={event => setItemId(event.target.value)}>
                <option value="">Choose Content</option>
                {available.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </Field>
          ))}
        {items.data && items.data.total > items.data.pageSize && (
          <PageNavigation
            {...items.data}
            pending={items.loading}
            onPage={setPage}
            label="Content Choices"
          />
        )}
      </DataState>
      <Field label="Note for Reviewers">
        <textarea
          rows={2}
          maxLength={2000}
          value={note}
          onChange={event => setNote(event.target.value)}
        />
      </Field>
      <label className="check-label">
        <input
          type="checkbox"
          required
          checked={accepted}
          onChange={event => setAccepted(event.target.checked)}
        />
        {consent}
      </label>
      <ErrorBox error={task.error} />
      <button className="button subtle" disabled={task.pending || !itemId || !accepted}>
        {task.pending ? <Pending label="Submitting…" /> : "Submit for Review"}
      </button>
    </form>
  );
}

function SubmissionRow({ row, refresh }: { row: Submission; refresh: () => void }) {
  const task = useTask(),
    [note, setNote] = useState(row.note),
    [response, setResponse] = useState("");
  const status = row.withdrawalEffective ? "withdrawn" : row.status;
  const review = row.reviews?.find(item =>
    ["open", "corrections-requested", "restricted", "correction-submitted"].includes(item.status)
  );
  return (
    <article className="managed-record">
      <div className="form-stack">
        <div>
          <Badge tone={statusTone(status)}>
            {status === "approved"
              ? row.included
                ? "Included for Subscribers"
                : "Approved, Currently Restricted"
              : status.replace(/-/g, " ")}
          </Badge>{" "}
          <span className="muted small">{row.kind === "course" ? "Course" : "Resource"}</span>
        </div>
        <h3>{row.title}</h3>
        {row.feedback && (
          <p className="preserve-lines">
            <strong>Feedback:</strong> {row.feedback.message}
          </p>
        )}
        {row.withdrawal && !row.withdrawalEffective && (
          <p className="small">
            Withdrawal scheduled; available to subscribers until{" "}
            <DateLabel value={row.withdrawal.effectiveAt} />.
          </p>
        )}
        {status === "approved" && row.nextReviewAt && (
          <p className="small muted">
            Next quality review around <DateLabel value={row.nextReviewAt} />.
          </p>
        )}
        {review && (
          <div className="info-box">
            <strong>Quality Review: {review.status.replace(/-/g, " ")}</strong>
            {review.findings && <p className="preserve-lines">{review.findings}</p>}
            {review.correction && (
              <p className="preserve-lines">
                <strong>Requested corrections</strong> (due{" "}
                <DateLabel value={review.correction.dueAt} />
                ): {review.correction.request}
              </p>
            )}
            {["corrections-requested", "restricted"].includes(review.status) && (
              <form
                className="form-stack"
                onSubmit={event => {
                  event.preventDefault();
                  void task.run(async () => {
                    await partnershipApi.respond(review.id, response, review.revision);
                    setResponse("");
                    refresh();
                  });
                }}
              >
                <Field label="Describe Your Corrections" required>
                  <textarea
                    required
                    minLength={20}
                    maxLength={4000}
                    rows={3}
                    value={response}
                    onChange={event => setResponse(event.target.value)}
                  />
                </Field>
                <button
                  className="button subtle"
                  disabled={task.pending || response.trim().length < 20}
                >
                  Send Corrections for Review
                </button>
              </form>
            )}
          </div>
        )}
        {status === "changes-requested" && (
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              void task.run(async () => {
                await partnershipApi.resubmit(row.id, note, row.revision);
                refresh();
              });
            }}
          >
            <Field label="What Changed">
              <textarea
                rows={2}
                maxLength={2000}
                value={note}
                onChange={event => setNote(event.target.value)}
              />
            </Field>
            <button className="button subtle" disabled={task.pending}>
              Resubmit for Review
            </button>
          </form>
        )}
        <ErrorBox error={task.error} />
      </div>
      {(["submitted", "changes-requested"].includes(status) ||
        (status === "approved" && !row.withdrawal)) && (
        <div className="actions">
          <button
            className="text-link"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                await partnershipApi.withdraw(row.id, row.revision);
                refresh();
              })
            }
          >
            {status === "approved" ? "Withdraw from Subscriptions" : "Withdraw Submission"}
          </button>
        </div>
      )}
    </article>
  );
}

function RoyaltyStatements() {
  const person = usePerson(),
    [page, setPage] = useState(1);
  const state = useExpansion(`partnership:earnings:${person?.id}:${page}`, () =>
    partnershipApi.earnings(page)
  );
  return (
    <DataState
      loading={state.loading}
      hasData={!!state.data}
      error={state.error}
      retry={() => void state.refresh()}
    >
      {state.data && !state.data.operational && !state.data.items.length && (
        <p>
          Subscription revenue sharing has not started yet. Foundry does not calculate or estimate
          earnings before the program begins; finalized monthly statements will appear here once it
          does.
        </p>
      )}
      {state.data && state.data.operational && !state.data.items.length && (
        <p className="muted">
          No finalized statements yet. Statements appear after each month is finalized.
        </p>
      )}
      {state.data && state.data.items.length > 0 && (
        <table className="administration-orders-table">
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Amount</th>
              <th scope="col">Engaged Members</th>
              <th scope="col">Pool Rate</th>
              <th scope="col">Payout</th>
            </tr>
          </thead>
          <tbody>
            {state.data.items.map(row => (
              <tr key={row.id}>
                <td>{row.period}</td>
                <td>{dollars(row.amount)}</td>
                <td>{row.members}</td>
                <td>{percent(row.poolRateBps)}</td>
                <td>
                  <Badge tone={statusTone(row.payout)}>
                    {payoutLabels[row.payout] || row.payout}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {state.data && state.data.items.length > 0 && (
        <p className="small muted">
          Payouts are marked paid only after Stripe confirms the bank payout. Payout details are in
          Billing under Payouts.
        </p>
      )}
      {state.data && (
        <PageNavigation
          {...state.data}
          pending={state.loading}
          onPage={setPage}
          label="Statement Pages"
        />
      )}
    </DataState>
  );
}
