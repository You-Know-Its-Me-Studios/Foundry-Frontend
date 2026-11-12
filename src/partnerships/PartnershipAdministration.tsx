import { useState } from "react";
import { useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { PageNavigation } from "../components/PageNavigation";
import { Tabs, TabPanel } from "../components/Tabs";
import { Badge, DateLabel, ErrorBox, Field, Pending } from "../components/ui";
import { DataState, dollars } from "../components/ExpansionUI";
import {
  approvalLabels,
  partnershipApi,
  percent,
  type AdminApplicationDetail,
  type QualityReview,
  type RoyaltyRun,
  type Submission
} from "./api";
import { TermsList } from "./CreatorPartnership";

type Section = "applications" | "content" | "reviews" | "documents" | "revenue";
const reasons = [
  ["scheduled", "Scheduled Review"],
  ["complaint", "Complaint"],
  ["inaccuracy", "Reported Inaccuracy"],
  ["policy", "Policy Concern"],
  ["safety-legal-rights", "Serious Safety, Legal or Rights Issue (Restricts Immediately)"]
] as const;
const name = (row: { creator?: { name: string; handle: string } | null }) =>
  row.creator ? `${row.creator.name} (@${row.creator.handle})` : "Creator";

/** Administrator queue for Creator Partnerships. The server repeats the administrator
 * and authenticator checks on every request; this view only presents the workflow. */
export function PartnershipAdministration() {
  const [section, setSection] = useState<Section>("applications");
  const overview = useExpansion("partnership-admin:overview", () =>
    partnershipApi.administration.overview()
  );
  const o = overview.data;
  return (
    <section className="content-stack">
      <h2>Creator Partnerships</h2>
      {o && (
        <p className="small muted">
          {o.applications.submitted} applications awaiting review · {o.submissions} content
          submissions awaiting review · {o.reviews.due} quality reviews due · {o.reviews.open} open
          reviews{o.reviews.overdue ? ` · ${o.reviews.overdue} overdue corrections` : ""} · Revenue
          sharing {o.operational ? "operational" : "not operational"}
        </p>
      )}
      <ErrorBox error={overview.error} retry={() => void overview.refresh()} />
      <Tabs
        id="partnership-admin"
        label="Creator Partnership Administration"
        value={section}
        onChange={setSection}
        items={[
          { value: "applications", label: "Applications", count: o?.applications.submitted },
          { value: "content", label: "Content Review", count: o?.submissions },
          {
            value: "reviews",
            label: "Quality Reviews",
            count: o ? o.reviews.due + o.reviews.open : undefined
          },
          { value: "documents", label: "Agreement Documents" },
          { value: "revenue", label: "Revenue Sharing" }
        ]}
      />
      <TabPanel id="partnership-admin" value="applications" active={section === "applications"}>
        <Applications onChange={() => void overview.refresh()} />
      </TabPanel>
      <TabPanel id="partnership-admin" value="content" active={section === "content"}>
        <ContentQueue onChange={() => void overview.refresh()} />
      </TabPanel>
      <TabPanel id="partnership-admin" value="reviews" active={section === "reviews"}>
        <Reviews onChange={() => void overview.refresh()} />
      </TabPanel>
      <TabPanel id="partnership-admin" value="documents" active={section === "documents"}>
        <Documents />
      </TabPanel>
      <TabPanel id="partnership-admin" value="revenue" active={section === "revenue"}>
        <Revenue onChange={() => void overview.refresh()} />
      </TabPanel>
    </section>
  );
}

function Applications({ onChange }: { onChange: () => void }) {
  const [status, setStatus] = useState("submitted"),
    [page, setPage] = useState(1),
    [selected, setSelected] = useState<string>();
  const list = useExpansion(`partnership-admin:applications:${status}:${page}`, () =>
    partnershipApi.administration.applications(status, page)
  );
  return (
    <div className="administration-orders-grid">
      <section className="form-stack">
        <Field label="Application Status">
          <select
            value={status}
            onChange={event => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            {[...Object.entries(approvalLabels), ["all", "All Applications"]].map(
              ([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              )
            )}
          </select>
        </Field>
        <DataState
          loading={list.loading}
          hasData={!!list.data}
          error={list.error}
          retry={() => void list.refresh()}
        >
          {list.data &&
            (!list.data.items.length ? (
              <p>No applications in this status.</p>
            ) : (
              list.data.items.map(row => (
                <article className="record-row" key={row.id}>
                  <div>
                    <strong>{name(row)}</strong>
                    <p className="small">
                      Submitted <DateLabel value={row.submittedAt} />
                    </p>
                    <Badge>{approvalLabels[row.approvalStatus]}</Badge>{" "}
                    {row.partnershipStatus !== "inactive" && (
                      <Badge tone="active">{row.partnershipStatus}</Badge>
                    )}
                  </div>
                  <button
                    className="button subtle"
                    aria-pressed={selected === row.profileId}
                    onClick={() => setSelected(row.profileId)}
                  >
                    Review
                  </button>
                </article>
              ))
            ))}
          {list.data && (
            <PageNavigation
              {...list.data}
              pending={list.loading}
              onPage={setPage}
              label="Application Pages"
            />
          )}
        </DataState>
      </section>
      {selected ? (
        <ApplicationDetail
          key={selected}
          profileId={selected}
          onChange={() => {
            void list.refresh();
            onChange();
          }}
        />
      ) : (
        <aside className="administration-order-context">
          <h3>Application Detail</h3>
          <p className="muted">Select an application to review it.</p>
        </aside>
      )}
    </div>
  );
}

function ApplicationDetail({ profileId, onChange }: { profileId: string; onChange: () => void }) {
  const detail = useExpansion(`partnership-admin:application:${profileId}`, () =>
    partnershipApi.administration.application(profileId)
  );
  const documents = useExpansion("partnership-admin:documents:1", () =>
    partnershipApi.administration.documents(1)
  );
  const task = useTask(),
    [message, setMessage] = useState(""),
    [issue, setIssue] = useState({
      documentId: "",
      termMonths: 12,
      creatorNoticeDays: 30,
      correctionDays: 30,
      qualityReviewMonths: 6
    });
  const run = (work: (row: AdminApplicationDetail) => Promise<unknown>) =>
    void task.run(async () => {
      await work(detail.data!);
      setMessage("");
      await detail.refresh();
      onChange();
    });
  const d = detail.data,
    pending = d?.agreements.find(row => row.status === "issued");
  return (
    <aside className="administration-order-context form-stack">
      <DataState
        loading={detail.loading}
        hasData={!!d}
        error={detail.error}
        retry={() => void detail.refresh()}
      >
        {d && (
          <>
            <h3>{name(d)}</h3>
            <p>
              <Badge>{approvalLabels[d.approvalStatus]}</Badge> · Agreement{" "}
              {d.agreementStatus.replace("-", " ")} · Partnership {d.partnershipStatus} · Identity{" "}
              {d.identity.verified ? "verified" : d.identity.status.replace("-", " ")}
            </p>
            <dl className="price-breakdown">
              <div>
                <dt>About Their Work</dt>
                <dd className="preserve-lines">{d.application.summary}</dd>
              </div>
              <div>
                <dt>Audience</dt>
                <dd className="preserve-lines">{d.application.audience}</dd>
              </div>
              <div>
                <dt>Planned Content</dt>
                <dd className="preserve-lines">{d.application.plannedContent}</dd>
              </div>
              {d.samples.length > 0 && (
                <div>
                  <dt>Examples</dt>
                  <dd>
                    {d.samples.map(sample => (
                      <span key={`${sample.kind}:${sample.id}`}>
                        {sample.title} ({sample.kind}){" "}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
            {["submitted", "information-requested", "provisionally-approved", "declined"].includes(
              d.approvalStatus
            ) &&
              d.agreementStatus !== "signed" && (
                <>
                  <Field
                    label="Message to Creator"
                    hint="Required to decline, request information or reconsider."
                  >
                    <textarea
                      rows={3}
                      maxLength={4000}
                      value={message}
                      onChange={event => setMessage(event.target.value)}
                    />
                  </Field>
                  <div className="actions">
                    {d.approvalStatus === "submitted" && (
                      <button
                        className="button"
                        disabled={task.pending}
                        onClick={() =>
                          run(row =>
                            partnershipApi.administration.decide(
                              profileId,
                              "approve",
                              message,
                              row.revision
                            )
                          )
                        }
                      >
                        Provisionally Approve
                      </button>
                    )}
                    {d.approvalStatus === "submitted" && (
                      <button
                        className="button subtle"
                        disabled={task.pending || message.trim().length < 20}
                        onClick={() =>
                          run(row =>
                            partnershipApi.administration.decide(
                              profileId,
                              "request-information",
                              message,
                              row.revision
                            )
                          )
                        }
                      >
                        Request Information
                      </button>
                    )}
                    {d.approvalStatus !== "declined" && (
                      <button
                        className="button danger"
                        disabled={task.pending || message.trim().length < 20}
                        onClick={() =>
                          run(row =>
                            partnershipApi.administration.decide(
                              profileId,
                              "decline",
                              message,
                              row.revision
                            )
                          )
                        }
                      >
                        Decline with Feedback
                      </button>
                    )}
                    {d.approvalStatus === "declined" && (
                      <button
                        className="button subtle"
                        disabled={task.pending || message.trim().length < 20}
                        onClick={() =>
                          run(row =>
                            partnershipApi.administration.decide(
                              profileId,
                              "reconsider",
                              message,
                              row.revision
                            )
                          )
                        }
                      >
                        Reconsider
                      </button>
                    )}
                  </div>
                </>
              )}
            {d.approvalStatus === "provisionally-approved" &&
              !pending &&
              (!d.identity.verified ? (
                <p className="info-box">
                  The creator has been asked to verify their identity. An agreement can be issued
                  after verification.
                </p>
              ) : (
                <form
                  className="form-stack"
                  onSubmit={event => {
                    event.preventDefault();
                    run(row =>
                      partnershipApi.administration.issue(profileId, {
                        ...issue,
                        revision: row.revision
                      })
                    );
                  }}
                >
                  <h4>
                    {d.agreementStatus === "signed"
                      ? "Issue Next Term"
                      : "Issue Partnership Agreement"}
                  </h4>
                  <Field label="Agreement Document" required>
                    <select
                      required
                      value={issue.documentId}
                      onChange={event => setIssue({ ...issue, documentId: event.target.value })}
                    >
                      <option value="">Choose a Document Version</option>
                      {documents.data?.items.map(doc => (
                        <option key={doc.id} value={doc.id}>
                          {doc.title} · Version {doc.version}
                        </option>
                      ))}
                    </select>
                  </Field>
                  {!documents.loading && !documents.data?.items.length && (
                    <p className="small">
                      Add the administrator-authored agreement text under Agreement Documents first.
                    </p>
                  )}
                  <Field label="Term Length (Months)">
                    <input
                      type="number"
                      min={1}
                      max={36}
                      required
                      value={issue.termMonths}
                      onChange={event =>
                        setIssue({ ...issue, termMonths: Number(event.target.value) })
                      }
                    />
                  </Field>
                  <Field label="Creator Withdrawal Notice (Days)">
                    <input
                      type="number"
                      min={0}
                      max={180}
                      required
                      value={issue.creatorNoticeDays}
                      onChange={event =>
                        setIssue({ ...issue, creatorNoticeDays: Number(event.target.value) })
                      }
                    />
                  </Field>
                  <Field label="Correction Period (Days)">
                    <input
                      type="number"
                      min={7}
                      max={90}
                      required
                      value={issue.correctionDays}
                      onChange={event =>
                        setIssue({ ...issue, correctionDays: Number(event.target.value) })
                      }
                    />
                  </Field>
                  <Field label="Quality Review Interval (Months)">
                    <input
                      type="number"
                      min={1}
                      max={24}
                      required
                      value={issue.qualityReviewMonths}
                      onChange={event =>
                        setIssue({ ...issue, qualityReviewMonths: Number(event.target.value) })
                      }
                    />
                  </Field>
                  <p className="small muted">
                    The current program's pool rate and statement hold are captured in the agreement
                    when it is issued.
                  </p>
                  <button className="button" disabled={task.pending || !issue.documentId}>
                    Issue Agreement
                  </button>
                </form>
              ))}
            {["active", "restricted"].includes(d.partnershipStatus) && (
              <form
                className="form-stack"
                onSubmit={event => {
                  event.preventDefault();
                  run(row =>
                    partnershipApi.administration.status(
                      profileId,
                      d.partnershipStatus === "active" ? "restrict" : "reinstate",
                      message,
                      row.revision
                    )
                  );
                }}
              >
                <Field
                  label={
                    d.partnershipStatus === "active" ? "Restriction Reason" : "Reinstatement Reason"
                  }
                  required
                >
                  <textarea
                    required
                    minLength={20}
                    rows={2}
                    value={message}
                    onChange={event => setMessage(event.target.value)}
                  />
                </Field>
                <button
                  className={d.partnershipStatus === "active" ? "button danger" : "button subtle"}
                  disabled={task.pending || message.trim().length < 20}
                >
                  {d.partnershipStatus === "active"
                    ? "Restrict Partnership"
                    : "Reinstate Partnership"}
                </button>
              </form>
            )}
            <ErrorBox error={task.error} />
            {d.agreements.length > 0 && (
              <>
                <h4>Agreements</h4>
                <ul className="content-stack">
                  {d.agreements.map(row => (
                    <li key={row.id}>
                      <Badge>{row.status}</Badge> {row.document.title} v{row.document.version} ·
                      Issued <DateLabel value={row.issuedAt} />
                      {row.signatureId && (
                        <>
                          {" "}
                          ·{" "}
                          <a
                            className="text-link"
                            href={partnershipApi.signedCopyUrl(row.signatureId)}
                          >
                            Signed Copy
                          </a>
                        </>
                      )}
                      <details>
                        <summary>Commercial Terms</summary>
                        <TermsList terms={row.terms} />
                      </details>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <h4>History</h4>
            <ol className="administration-order-history">
              {d.events.map(event => (
                <li key={event.id}>
                  <DateLabel value={event.at} /> · {event.actor}: {event.action}
                  {event.message && <p className="small preserve-lines">{event.message}</p>}
                </li>
              ))}
            </ol>
          </>
        )}
      </DataState>
    </aside>
  );
}

function ContentQueue({ onChange }: { onChange: () => void }) {
  const [status, setStatus] = useState("submitted"),
    [page, setPage] = useState(1);
  const list = useExpansion(`partnership-admin:submissions:${status}:${page}`, () =>
    partnershipApi.administration.submissions(status, page)
  );
  return (
    <div className="form-stack">
      <Field label="Submission Status">
        <select
          value={status}
          onChange={event => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          {[
            "submitted",
            "changes-requested",
            "approved",
            "declined",
            "withdrawn",
            "ended",
            "all"
          ].map(value => (
            <option key={value} value={value}>
              {value.replace(/-/g, " ")}
            </option>
          ))}
        </select>
      </Field>
      <DataState
        loading={list.loading}
        hasData={!!list.data}
        error={list.error}
        retry={() => void list.refresh()}
      >
        {list.data &&
          (!list.data.items.length ? (
            <p>No submissions in this status.</p>
          ) : (
            list.data.items.map(row => (
              <SubmissionReview
                key={row.id}
                row={row}
                onChange={() => {
                  void list.refresh();
                  onChange();
                }}
              />
            ))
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

function SubmissionReview({ row, onChange }: { row: Submission; onChange: () => void }) {
  const task = useTask(),
    [message, setMessage] = useState(""),
    [reason, setReason] = useState("complaint"),
    [details, setDetails] = useState("");
  const href =
    row.kind === "course"
      ? `/learning/courses/${encodeURIComponent(row.itemId)}`
      : `/learning/${encodeURIComponent(row.itemId)}`;
  const decide = (action: "approve" | "decline" | "request-changes") =>
    void task.run(async () => {
      await partnershipApi.administration.decideSubmission(row.id, action, message, row.revision);
      onChange();
    });
  return (
    <article className="panel form-stack">
      <div>
        <Badge>{row.status.replace(/-/g, " ")}</Badge> <strong>{row.title}</strong> · {row.kind} ·{" "}
        {name(row)} ·{" "}
        <a className="text-link" href={href} target="_blank" rel="noopener noreferrer">
          Open Content
        </a>
      </div>
      {row.note && <p className="preserve-lines small">Creator note: {row.note}</p>}
      {row.status === "submitted" && (
        <>
          <Field label="Feedback to Creator" hint="Required to decline or request changes.">
            <textarea
              rows={2}
              maxLength={4000}
              value={message}
              onChange={event => setMessage(event.target.value)}
            />
          </Field>
          <div className="actions">
            <button className="button" disabled={task.pending} onClick={() => decide("approve")}>
              Approve for Subscribers
            </button>
            <button
              className="button subtle"
              disabled={task.pending || message.trim().length < 20}
              onClick={() => decide("request-changes")}
            >
              Request Changes
            </button>
            <button
              className="button danger"
              disabled={task.pending || message.trim().length < 20}
              onClick={() => decide("decline")}
            >
              Decline
            </button>
          </div>
        </>
      )}
      {row.status === "approved" && (
        <details>
          <summary>Open a Quality Review</summary>
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              void task.run(async () => {
                await partnershipApi.administration.openReview(row.id, reason, details);
                setDetails("");
                onChange();
              });
            }}
          >
            <Field label="Reason">
              <select value={reason} onChange={event => setReason(event.target.value)}>
                {reasons.map(([value, text]) => (
                  <option key={value} value={value}>
                    {text}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Details" required>
              <textarea
                required
                minLength={20}
                rows={3}
                value={details}
                onChange={event => setDetails(event.target.value)}
              />
            </Field>
            <button className="button subtle" disabled={task.pending || details.trim().length < 20}>
              Open Review
            </button>
          </form>
        </details>
      )}
      <ErrorBox error={task.error} />
    </article>
  );
}

function Reviews({ onChange }: { onChange: () => void }) {
  const [filter, setFilter] = useState<"due" | "open" | "all">("open"),
    [page, setPage] = useState(1);
  const list = useExpansion(`partnership-admin:reviews:${filter}:${page}`, () =>
    partnershipApi.administration.reviews(filter, page)
  );
  const changed = () => {
    void list.refresh();
    onChange();
  };
  return (
    <div className="form-stack">
      <Field label="Show">
        <select
          value={filter}
          onChange={event => {
            setFilter(event.target.value as typeof filter);
            setPage(1);
          }}
        >
          <option value="open">Open Reviews</option>
          <option value="due">Scheduled Reviews Due</option>
          <option value="all">All Reviews</option>
        </select>
      </Field>
      <DataState
        loading={list.loading}
        hasData={!!list.data}
        error={list.error}
        retry={() => void list.refresh()}
      >
        {list.data &&
          (!list.data.items.length ? (
            <p>Nothing to review.</p>
          ) : list.data.kind === "due" ? (
            list.data.items.map(row => (
              <DueReview key={row.id} row={row as Submission} onChange={changed} />
            ))
          ) : (
            list.data.items.map(row => (
              <ReviewCase key={row.id} review={row as QualityReview} onChange={changed} />
            ))
          ))}
        {list.data && (
          <PageNavigation
            {...list.data}
            pending={list.loading}
            onPage={setPage}
            label="Review Pages"
          />
        )}
      </DataState>
    </div>
  );
}

function DueReview({ row, onChange }: { row: Submission; onChange: () => void }) {
  const task = useTask(),
    [details, setDetails] = useState("");
  return (
    <article className="panel form-stack">
      <div>
        <strong>{row.title}</strong> · {name(row)} · due <DateLabel value={row.nextReviewAt!} />
      </div>
      <Field label="Review Scope" required>
        <textarea
          required
          minLength={20}
          rows={2}
          value={details}
          onChange={event => setDetails(event.target.value)}
        />
      </Field>
      <button
        className="button subtle"
        disabled={task.pending || details.trim().length < 20}
        onClick={() =>
          void task.run(async () => {
            await partnershipApi.administration.openReview(row.id, "scheduled", details);
            onChange();
          })
        }
      >
        Start Scheduled Review
      </button>
      <ErrorBox error={task.error} />
    </article>
  );
}

function ReviewCase({ review, onChange }: { review: QualityReview; onChange: () => void }) {
  const task = useTask(),
    [findings, setFindings] = useState(review.findings || ""),
    [correction, setCorrection] = useState("");
  const open = !["resolved"].includes(review.status);
  const act = (action: "request-corrections" | "restrict" | "resolve" | "end-inclusion") =>
    void task.run(async () => {
      await partnershipApi.administration.reviewAction(review.id, {
        action,
        findings,
        correction,
        revision: review.revision
      });
      onChange();
    });
  return (
    <article className="panel form-stack">
      <div>
        <Badge tone={review.status === "restricted" ? "danger" : "neutral"}>
          {review.status.replace(/-/g, " ")}
        </Badge>{" "}
        <strong>{review.submission?.title || "Content"}</strong> · {name(review)} ·{" "}
        {review.reason.replace(/-/g, " ")} · opened <DateLabel value={review.openedAt} />
        {review.overdue && (
          <>
            {" "}
            · <strong>Correction period ended</strong>
          </>
        )}
      </div>
      <p className="preserve-lines small">{review.details}</p>
      {review.correction && (
        <p className="preserve-lines small">
          Requested: {review.correction.request} (due <DateLabel value={review.correction.dueAt} />)
        </p>
      )}
      {review.response && (
        <p className="preserve-lines small">Creator response: {review.response.text}</p>
      )}
      {open && (
        <>
          <Field label="Documented Findings" required>
            <textarea
              required
              minLength={20}
              rows={3}
              value={findings}
              onChange={event => setFindings(event.target.value)}
            />
          </Field>
          <Field label="Required Corrections" hint="Used when requesting corrections.">
            <textarea
              rows={2}
              value={correction}
              onChange={event => setCorrection(event.target.value)}
            />
          </Field>
          <div className="actions">
            <button
              className="button subtle"
              disabled={
                task.pending || findings.trim().length < 20 || correction.trim().length < 20
              }
              onClick={() => act("request-corrections")}
            >
              Request Corrections
            </button>
            {review.status !== "restricted" && (
              <button
                className="button danger"
                disabled={task.pending || findings.trim().length < 20}
                onClick={() => act("restrict")}
              >
                Restrict Now
              </button>
            )}
            <button
              className="button"
              disabled={task.pending || findings.trim().length < 20}
              onClick={() => act("resolve")}
            >
              Resolve, Meets Standards
            </button>
            <button
              className="text-link"
              disabled={task.pending || findings.trim().length < 20}
              onClick={() => act("end-inclusion")}
            >
              End Subscriber Inclusion
            </button>
          </div>
        </>
      )}
      {!open && review.findings && (
        <p className="preserve-lines small">Findings: {review.findings}</p>
      )}
      <ErrorBox error={task.error} />
    </article>
  );
}

function Documents() {
  const [page, setPage] = useState(1),
    list = useExpansion(`partnership-admin:documents:${page}`, () =>
      partnershipApi.administration.documents(page)
    );
  const task = useTask(),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [requestId, setRequestId] = useState(() => crypto.randomUUID());
  return (
    <div className="form-stack">
      <p className="small muted">
        Agreement wording must be written or approved by Foundry's administrator. Each saved version
        is permanent; issued agreements keep the exact version and its SHA-256 digest.
      </p>
      <DataState
        loading={list.loading}
        hasData={!!list.data}
        error={list.error}
        retry={() => void list.refresh()}
      >
        {list.data &&
          (!list.data.items.length ? (
            <p>No agreement documents yet.</p>
          ) : (
            list.data.items.map(doc => (
              <details key={doc.id} className="panel">
                <summary>
                  {doc.title} · Version {doc.version} · <DateLabel value={doc.createdAt} />
                </summary>
                <p className="small">
                  <code>{doc.digest}</code>
                </p>
                <p className="preserve-lines">{doc.body}</p>
              </details>
            ))
          ))}
        {list.data && (
          <PageNavigation
            {...list.data}
            pending={list.loading}
            onPage={setPage}
            label="Document Pages"
          />
        )}
      </DataState>
      <form
        className="form-stack"
        onSubmit={event => {
          event.preventDefault();
          void task.run(async () => {
            await partnershipApi.administration.createDocument(title, body, requestId);
            setTitle("");
            setBody("");
            setRequestId(crypto.randomUUID());
            await list.refresh();
          });
        }}
      >
        <h3>Save a New Document Version</h3>
        <Field label="Title" required>
          <input
            required
            minLength={5}
            maxLength={200}
            value={title}
            onChange={event => setTitle(event.target.value)}
          />
        </Field>
        <Field
          label="Agreement Text"
          required
          hint="Paragraphs are separated by blank lines. Commercial terms are added from structured fields when the agreement is issued."
        >
          <textarea
            required
            minLength={200}
            rows={12}
            value={body}
            onChange={event => setBody(event.target.value)}
          />
        </Field>
        <ErrorBox error={task.error} />
        <button className="button" disabled={task.pending}>
          {task.pending ? <Pending /> : "Save Document Version"}
        </button>
      </form>
    </div>
  );
}

function RunSummary({ run }: { run: RoyaltyRun }) {
  return (
    <div className="panel form-stack">
      <p>
        <Badge>{run.kind === "final" ? "Final" : "Dry Run"}</Badge> {run.period} · Qualifying
        revenue {dollars(run.outputs.qualifyingRevenue)} · Allocated{" "}
        {dollars(run.outputs.allocated)} ·{" "}
        {run.complete
          ? "All revenue components recorded"
          : `Incomplete: tax missing on ${run.missing.tax}, processing fees missing on ${run.missing.processingFee} invoices`}
        {run.heldInvoices ? ` · ${run.heldInvoices} held invoices excluded` : ""}
      </p>
      {run.inputs && (
        <p className="small muted">
          Counted engagements {run.inputs.engagements.counted}; excluded{" "}
          {Object.entries(run.inputs.engagements.excluded)
            .map(([key, value]) => `${key} ${value}`)
            .join(", ")}
        </p>
      )}
      {run.outputs.creators?.length ? (
        <table className="administration-orders-table">
          <thead>
            <tr>
              <th scope="col">Creator</th>
              <th scope="col">Rate</th>
              <th scope="col">Members</th>
              <th scope="col">Units</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {run.outputs.creators.map(row => (
              <tr key={`${row.creatorId}:${row.agreementId}`}>
                <td>{row.creatorId}</td>
                <td>{percent(row.poolRateBps)}</td>
                <td>{row.members}</td>
                <td>{row.units}</td>
                <td>{dollars(row.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="small">No creator allocations.</p>
      )}
      <p className="small muted">
        Run {run.id} · SHA-256 <code>{run.digest}</code>
      </p>
    </div>
  );
}

function Revenue({ onChange }: { onChange: () => void }) {
  const program = useExpansion("partnership-admin:program", () =>
    partnershipApi.administration.program()
  );
  const [page, setPage] = useState(1),
    runs = useExpansion(`partnership-admin:runs:${page}`, () =>
      partnershipApi.administration.runs(page)
    );
  const task = useTask(),
    [rate, setRate] = useState(""),
    [hold, setHold] = useState(""),
    [reason, setReason] = useState(""),
    [period, setPeriod] = useState(""),
    [result, setResult] = useState<RoyaltyRun>(),
    [selected, setSelected] = useState<string>();
  const detail = useExpansion(
    `partnership-admin:run:${selected}`,
    () => partnershipApi.administration.run(selected!),
    { enabled: !!selected }
  );
  const p = program.data;
  const refresh = async () => {
    await program.refresh();
    await runs.refresh();
    onChange();
  };
  return (
    <DataState
      loading={program.loading}
      hasData={!!p}
      error={program.error}
      retry={() => void program.refresh()}
    >
      {p && (
        <div className="form-stack">
          <p>
            Program version {p.program.version}: pool {percent(p.program.poolRateBps)} of qualifying
            net subscription revenue; statements finalized at least {p.program.statementHoldDays}{" "}
            days after month end. Formula {p.formulaVersion}, allocation {p.allocation}. Signed
            agreements keep the rate they captured.
          </p>
          <p className="small muted">Referral incentive: {p.referral.reason}</p>
          <form
            className="form-stack"
            onSubmit={event => {
              event.preventDefault();
              void task.run(async () => {
                await partnershipApi.administration.setOperational(
                  !p.settings.operational,
                  p.settings.revision,
                  reason
                );
                setReason("");
                await refresh();
              });
            }}
          >
            <h3>Revenue Sharing Is {p.settings.operational ? "Operational" : "Not Operational"}</h3>
            <p className="small">
              {p.settings.operational
                ? "Creators see finalized statements and months can be finalized."
                : "No earnings are calculated or shown to creators. Dry runs remain available to administrators."}
            </p>
            <Field label="Reason" required>
              <textarea
                required
                minLength={15}
                rows={2}
                value={reason}
                onChange={event => setReason(event.target.value)}
              />
            </Field>
            <button
              className={p.settings.operational ? "button danger" : "button"}
              disabled={task.pending || reason.trim().length < 15}
            >
              {p.settings.operational ? "Stop Revenue Sharing" : "Start Revenue Sharing"}
            </button>
          </form>
          <details>
            <summary>Save Program Terms for Future Agreements</summary>
            <form
              className="form-stack"
              onSubmit={event => {
                event.preventDefault();
                void task.run(async () => {
                  await partnershipApi.administration.saveProgram({
                    poolRateBps: Math.round(Number(rate) * 100),
                    statementHoldDays: Number(hold),
                    reason
                  });
                  setReason("");
                  await refresh();
                });
              }}
            >
              <Field label="Pool Rate (%)" required>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.01}
                  required
                  value={rate}
                  placeholder={String(p.program.poolRateBps / 100)}
                  onChange={event => setRate(event.target.value)}
                />
              </Field>
              <Field label="Statement Hold After Month End (Days)" required>
                <input
                  type="number"
                  min={0}
                  max={120}
                  required
                  value={hold}
                  placeholder={String(p.program.statementHoldDays)}
                  onChange={event => setHold(event.target.value)}
                />
              </Field>
              <Field label="Reason" required>
                <textarea
                  required
                  minLength={15}
                  rows={2}
                  value={reason}
                  onChange={event => setReason(event.target.value)}
                />
              </Field>
              <button
                className="button subtle"
                disabled={task.pending || rate === "" || hold === ""}
              >
                Save New Program Version
              </button>
            </form>
          </details>
          <form className="form-stack" onSubmit={event => event.preventDefault()}>
            <h3>Monthly Calculation</h3>
            <Field label="Month" required>
              <input
                type="month"
                required
                value={period}
                onChange={event => setPeriod(event.target.value)}
              />
            </Field>
            <div className="actions">
              <button
                type="button"
                className="button subtle"
                disabled={task.pending || !period}
                onClick={() =>
                  void task.run(async () => {
                    setResult(await partnershipApi.administration.dryRun(period));
                    await runs.refresh();
                  })
                }
              >
                Dry Run
              </button>
              {p.settings.operational && (
                <button
                  type="button"
                  className="button"
                  disabled={task.pending || !period}
                  onClick={() =>
                    void task.run(async () => {
                      await partnershipApi.administration.finalize(period);
                      setResult(undefined);
                      await runs.refresh();
                    })
                  }
                >
                  Finalize Month and Record Statements
                </button>
              )}
              <button
                type="button"
                className="text-link"
                disabled={task.pending}
                onClick={() =>
                  void task.run(async () => {
                    await partnershipApi.administration.post();
                  })
                }
              >
                Post Statements Awaiting Payout Setup
              </button>
            </div>
            <p className="small muted">
              Finalizing records creator earnings in the seller payout ledger. It does not send
              money; weekly payouts are marked paid only after Stripe confirms them.
            </p>
          </form>
          <ErrorBox error={task.error} />
          {result && <RunSummary run={result} />}
          <h3>Calculation History</h3>
          <DataState
            loading={runs.loading}
            hasData={!!runs.data}
            error={runs.error}
            retry={() => void runs.refresh()}
          >
            {runs.data &&
              (!runs.data.items.length ? (
                <p>No calculations yet.</p>
              ) : (
                runs.data.items.map(row => (
                  <article className="record-row" key={row.id}>
                    <div>
                      <Badge>{row.kind === "final" ? "Final" : "Dry Run"}</Badge> {row.period} ·{" "}
                      {dollars(row.outputs.allocated)} allocated ·{" "}
                      <DateLabel value={row.createdAt} />
                    </div>
                    <button
                      className="button subtle"
                      aria-pressed={selected === row.id}
                      onClick={() => setSelected(row.id)}
                    >
                      Details
                    </button>
                  </article>
                ))
              ))}
            {runs.data && (
              <PageNavigation
                {...runs.data}
                pending={runs.loading}
                onPage={setPage}
                label="Calculation Pages"
              />
            )}
          </DataState>
          {selected && (
            <DataState
              loading={detail.loading}
              hasData={!!detail.data}
              error={detail.error}
              retry={() => void detail.refresh()}
            >
              {detail.data && <RunSummary run={detail.data} />}
            </DataState>
          )}
        </div>
      )}
    </DataState>
  );
}
