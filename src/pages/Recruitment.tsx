import { useRouteData } from "../app/data";
import { useExpansion } from "../app/expansion";
import { request } from "../services/api";
import { PageNavigation } from "../components/PageNavigation";
import "./foundry-workspace.css";
import "../home.css";
import { openAlloyConversation } from "../alloy/navigation";
import { InterestList } from "../components/Interest";

import { recruitmentPolicy } from "../domain/collaboration";
import { enumLabel, uiLabel } from "../domain/labels";
import { controlLabel } from "../components/ui";
import { OpportunityEditor, PreferenceSummary } from "../components/ProfileFeatures";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowLeft, ArrowRight, ChatCircle, CheckCircle, FileText, Folder, UsersThree } from "@/components/icons";
import { SurfaceHubBar } from "../components/SurfaceHubBar";
import { useApp, usePerson, useTask } from "../app/state";
import type { Application, Invitation, Offer, OfferInput, Role } from "../domain/models";
import {
  Avatar,
  Badge,
  Confirm,
  DateLabel,
  Empty,
  ErrorBox,
  Field,
  MediaLink,
  ProjectMedia,
  Modal,
  PageHead,
  Unavailable
} from "../components/ui";
import { TermsSummary } from "../components/ui/TermsSummary";
import { CompensationEditor, TermsEditor } from "../components/TermsEditor";
import { ProjectHubLink } from "../components/ProjectHubLink";
import { weeklySummary } from "../domain/collaboration";
import { compensationLabel } from "../domain/validation";
/** A record's status in the state colours: under review is info, waiting on a decision is a
 * warning, moving forward is success, and a closed record stays neutral. */
function recruitmentStatusTone(status: string) {
  if (status === "accepted") return "active";
  if (status === "shortlisted" || status === "offered") return "success";
  if (status === "pending" || status === "changes requested") return "warning";
  if (status === "submitted" || status === "conversation") return "info";
  return "neutral";
}
export function Recruitment() {
  const route = useRouteData();
  const { data } = useApp();
  const person = usePerson()!;
  const [params, setParams] = useSearchParams();
  const tab =
    params.get("tab") === "incoming" ? "applications" : params.get("tab") || "applications";
  // All Activity by default, so an owner sees new applicants and their own applications together.
  const direction =
    params.get("direction") || (params.get("tab") === "incoming" ? "incoming" : "all");
  const project = params.get("project") || "";
  const set = (key: string, value: string) =>
    setParams(
      p => {
        const q = new URLSearchParams(p);
        value ? q.set(key, value) : q.delete(key);
        q.delete("page");
        return q;
      },
      { preventScrollReset: true }
    );
  const owned = data.projects.filter(p => p.ownerId === person.id);
  const applications = data.applications.filter(
    a =>
      (!project || a.projectId === project) &&
      (direction === "all" ||
        (direction === "outgoing" ? a.applicantId === person.id : a.applicantId !== person.id))
  );
  const invitations = data.invitations.filter(
    i =>
      (!project || i.projectId === project) &&
      (direction === "all" ||
        (direction === "outgoing" ? i.senderId === person.id : i.recipientId === person.id))
  );
  const offers = data.offers.filter(
    o =>
      (!project || o.projectId === project) &&
      (direction === "all" ||
        (direction === "outgoing" ? o.senderId === person.id : o.recipientId === person.id))
  );
  const items = tab === "invitations" ? invitations : tab === "offers" ? offers : applications;
  const [selectedId, setSelectedId] = useState<string>("");
  const selectedItem = items.find(item => item.id === selectedId) || items[0];
  const selectedMeta = selectedItem
    ? (() => {
        const applicant = "applicantId" in selectedItem;
        const invitation = "message" in selectedItem && !applicant;
        const senderId = applicant
          ? selectedItem.applicantId
          : (selectedItem as Invitation | Offer).senderId;
        const recipientId = applicant
          ? data.projects.find(proj => proj.id === selectedItem.projectId)?.ownerId
          : (selectedItem as Invitation | Offer).recipientId;
        const other = data.profiles.find(
          profile => profile.id === (senderId === person.id ? recipientId : senderId)
        );
        const role = data.roles.find(r => r.id === selectedItem.roleId);
        const proj = data.projects.find(p => p.id === selectedItem.projectId);
        const path = applicant ? "applications" : invitation ? "invitations" : "offers";
        const createdAt =
          "createdAt" in selectedItem
            ? selectedItem.createdAt
            : selectedItem.revisions[0]?.createdAt;
        const latestNote = applicant
          ? (selectedItem as Application).message
          : invitation
            ? (selectedItem as Invitation).message
            : (selectedItem as Offer).revisions[(selectedItem as Offer).revisions.length - 1]?.note ||
              (selectedItem as Offer).changeRequest ||
              "";
        const availability = applicant ? (selectedItem as Application).availability : "";
        return { other, role, proj, path, createdAt, latestNote, availability, isIncoming: senderId !== person.id };
      })()
    : null;
  return (
    <div className="recruitment-page">
      <PageHead
        variant="operational"
        title="Recruitment"
        body="Manage applications, invitations, offers, and interest messages."
        actions={
          <Link className="text-link quiet-link" to="/workspace/collaboration-history">
            Collaboration history
          </Link>
        }
      />
      <SurfaceHubBar
        label="Work"
        ariaLabel="Work views"
        items={[
          { label: "My Projects", to: "/workspace/projects", Icon: Folder },
          { label: "Recruitment", to: "/workspace/recruitment", active: true, Icon: UsersThree }
        ]}
      />
      <div className="sub-filter-pills" role="group" aria-label="Recruitment Type">
        {["applications", "invitations", "offers", "interest"].map(t => (
          <button
            type="button"
            className={tab === t ? "active" : undefined}
            aria-pressed={tab === t}
            key={t}
            onClick={() => set("tab", t)}
          >
            {t === "interest" ? "Interest Messages" : controlLabel(t)}
          </button>
        ))}
      </div>
      <p className="recruitment-tab-note">
        {tab === "invitations"
          ? "An invitation opens a conversation about a role; it does not add someone to a team."
          : tab === "offers"
            ? "An offer sets the work and terms. Accept the current revision to join."
            : tab === "interest"
              ? "Express interest before a specific opening exists. This is not a role application."
              : "Applications you sent or received for open roles."}
      </p>
      <div className="recruitment-filters">
        <Field label="Direction">
          <select value={direction} onChange={e => set("direction", e.target.value)}>
            <option value="all">All Activity</option>
            <option value="incoming">
              {tab === "applications" ? "Applicants to My Projects" : "Received by Me"}
            </option>
            <option value="outgoing">
              {tab === "applications" ? "My Applications" : "Sent by Me"}
            </option>
          </select>
        </Field>
        <Field label="Project">
          <select value={project} onChange={e => set("project", e.target.value)}>
            <option value="">All Projects</option>
            {Array.from(
              new Set([
                ...owned.map(p => p.id),
                ...data.applications.map(a => a.projectId),
                ...data.expressionsOfInterest.map(e => e.projectId),
                ...data.invitations.map(i => i.projectId),
                ...data.offers.map(o => o.projectId)
              ])
            ).map(id => (
              <option key={id} value={id}>
                {enumLabel(data.projects.find(p => p.id === id)?.name || "Unavailable project")}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {tab === "interest" ? (
        <InterestList projectId={project || undefined} direction={direction} />
      ) : items.length ? (
        <div className="recruitment-master-detail">
          <div className="recruitment-table-wrap">
            <table className="recruitment-table">
              <thead>
                <tr>
                  <th>{tab === "applications" ? "Applicant & Role" : "Person & Role"}</th>
                  <th>Project</th>
                  <th>Submitted</th>
                  <th>Status</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map(item => {
                  const applicant = "applicantId" in item;
                  const invitation = "message" in item && !applicant;
                  const senderId = applicant
                    ? item.applicantId
                    : (item as Invitation | Offer).senderId;
                  const recipientId = applicant
                    ? data.projects.find(project => project.id === item.projectId)?.ownerId
                    : (item as Invitation | Offer).recipientId;
                  const other = data.profiles.find(
                    profile => profile.id === (senderId === person.id ? recipientId : senderId)
                  );
                  const role = data.roles.find(role => role.id === item.roleId);
                  const path = applicant ? "applications" : invitation ? "invitations" : "offers";
                  const isSelected = selectedItem?.id === item.id;
                  return (
                    <tr
                      key={item.id}
                      className={isSelected ? "is-selected" : undefined}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <td>
                        <div className="recruitment-person">
                          <Avatar person={other} />
                          <div>
                            <strong>{role?.title || "Unavailable Role"}</strong>
                            <span>{other?.name || "Private Profile"}</span>
                          </div>
                        </div>
                      </td>
                      <td data-label="Project">
                        {data.projects.find(project => project.id === item.projectId)?.name ||
                          "Unavailable Project"}
                      </td>
                      <td data-label="Submitted">
                        <DateLabel
                          value={"createdAt" in item ? item.createdAt : item.revisions[0]?.createdAt}
                        />
                      </td>
                      <td data-label="Status">
                        <Badge tone={recruitmentStatusTone(item.status)}>
                          {enumLabel(item.status)}
                        </Badge>
                      </td>
                      <td>
                        <div className="recruitment-row-actions">
                          <button
                            type="button"
                            className={`button subtle small project-preview-trigger${isSelected ? " is-selected" : ""}`}
                            aria-pressed={isSelected}
                            onClick={event => {
                              event.stopPropagation();
                              setSelectedId(item.id);
                            }}
                          >
                            Preview
                          </button>
                          <Link className="text-link" to={`/workspace/${path}/${item.id}`}>
                            Review
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selectedItem && selectedMeta && (
            <aside className="project-preview-pane recruitment-preview-pane" aria-label="Selected recruitment record">
              <div className="project-preview-head">
                <Badge tone={recruitmentStatusTone(selectedItem.status)}>
                  {enumLabel(selectedItem.status)}
                </Badge>
                <span className="project-preview-chip">
                  {selectedMeta.isIncoming ? "Incoming" : "Outgoing"}
                </span>
              </div>

              <div className="recruitment-preview-person">
                <Avatar person={selectedMeta.other} />
                <div>
                  <h2>{selectedMeta.role?.title || "Unavailable Role"}</h2>
                  <p className="project-preview-owner">
                    {selectedMeta.other?.name || "Private Profile"}
                  </p>
                </div>
              </div>

              <dl className="project-preview-specs">
                <div>
                  <dt>Project</dt>
                  <dd>{selectedMeta.proj?.name || "Unavailable Project"}</dd>
                </div>
                {selectedMeta.createdAt && (
                  <div>
                    <dt>Submitted</dt>
                    <dd>
                      <DateLabel value={selectedMeta.createdAt} />
                    </dd>
                  </div>
                )}
                {selectedMeta.availability && (
                  <div>
                    <dt>Availability</dt>
                    <dd>{selectedMeta.availability}</dd>
                  </div>
                )}
              </dl>

              {selectedMeta.latestNote && (
                <div className="project-preview-section">
                  <h3>Message / Notes</h3>
                  <p className="recruitment-preview-note">{selectedMeta.latestNote}</p>
                </div>
              )}

              <div className="project-preview-actions">
                <Link className="button" to={`/workspace/${selectedMeta.path}/${selectedItem.id}`}>
                  Open Full Review
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                {selectedMeta.proj && (
                  <Link className="button subtle" to={`/projects/${selectedMeta.proj.id}`}>
                    View Project
                  </Link>
                )}
              </div>
            </aside>
          )}
        </div>
      ) : (
        <Empty
          title={`No ${params.size > (params.has("tab") ? 1 : 0) ? "Matching " : ""}${uiLabel(tab)}`}
          body={""}
          action={
            <Link className="button" to={tab === "invitations" ? "/people" : "/projects"}>
              {controlLabel(tab === "invitations" ? "Explore creators" : "Explore projects")}
              <ArrowRight size={17} />
            </Link>
          }
        />
      )}{" "}
      {tab !== "interest" && route.pages[tab] && (
        <PageNavigation
          {...route.pages[tab]}
          pending={route.loading}
          onPage={page =>
            setParams(previous => {
              const next = new URLSearchParams(previous);
              page > 1 ? next.set("page", String(page)) : next.delete("page");
              return next;
            })
          }
        />
      )}
    </div>
  );
}
type OfferEditorProps = {
  application?: Application;
  invitation?: Invitation;
  offer?: Offer;
  onClose: () => void;
};
export function OfferEditor(props: OfferEditorProps) {
  const { data } = useApp();
  const { application, invitation, offer, onClose } = props;
  const role = data.roles.find(
    item => item.id === (application?.roleId || invitation?.roleId || offer?.roleId)
  );
  const recipientId = application?.applicantId || invitation?.recipientId || offer?.recipientId;
  if (!role || !recipientId)
    return (
      <Modal title="Offer unavailable" onClose={onClose}>
        <p role="alert">The role or recipient for this offer is no longer available.</p>
        <button type="button" className="button subtle" onClick={onClose}>
          Close
        </button>
      </Modal>
    );
  return <OfferEditorForm {...props} role={role} recipientId={recipientId} />;
}
function OfferEditorForm({
  application,
  invitation,
  offer,
  onClose,
  role,
  recipientId
}: OfferEditorProps & { role: Role; recipientId: string }) {
  const { data, services } = useApp();
  const navigate = useNavigate();
  const task = useTask();
  const latest = offer?.revisions.at(-1);
  const [compensation, setCompensation] = useState(latest?.compensation || role.compensation);
  const [terms, setTerms] = useState(latest?.terms || role.terms);
  const [opportunities, setOpportunities] = useState(latest?.opportunities || role.opportunities);
  const [note, setNote] = useState(
    latest?.note ||
      `Proposed scope for ${role.title}. Please review each part of the terms and flag anything that needs discussion.`
  );
  return (
    <Modal
      title={offer ? `Revise offer · revision ${offer.revisions.length + 1}` : "Propose an Offer"}
      onClose={onClose}
      wide
    >
      <p className="muted">
        {role.title} · {data.profiles.find(p => p.id === recipientId)?.name}
      </p>
      <form
        className="form-stack"
        noValidate
        onSubmit={e => {
          e.preventDefault();
          void task.run(
            async () => {
              const input: OfferInput = {
                roleId: role.id,
                recipientId,
                applicationId: application?.id || offer?.applicationId,
                invitationId: invitation?.id || offer?.invitationId,
                compensation,
                terms,
                opportunities,
                note
              };
              const o = await services.recruitment.offer(input, offer?.id);
              onClose();
              navigate(`/workspace/offers/${o.id}`);
            },
            offer ? "New offer revision sent." : "Offer sent for review."
          );
        }}
      >
        <CompensationEditor value={compensation} onChange={setCompensation} />
        <OpportunityEditor value={opportunities} onChange={setOpportunities} />
        <h3 className="form-section-title">Work and Collaboration Terms</h3>
        <TermsEditor value={terms} onChange={setTerms} />
        <Field label="Offer Note" required>
          <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} />
        </Field>
        <ErrorBox error={task.error} />
        <div className="actions end">
          <button type="button" className="button subtle" onClick={onClose}>
            Cancel
          </button>
          <button className="button" disabled={task.pending}>
            {controlLabel(offer ? "Send new revision" : "Send offer")}
            <ArrowRight size={17} />
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function ApplicationDetail() {
  const { counts } = useRouteData();
  const { applicationId } = useParams();
  const { data, services } = useApp();
  const person = usePerson()!;
  const a = data.applications.find(a => a.id === applicationId);
  const task = useTask();
  const [compose, setCompose] = useState(false);
  const [confirm, setConfirm] = useState(false);
  if (!a) return <Unavailable label="Application" />;
  const p = data.projects.find(p => p.id === a.projectId);
  const r = data.roles.find(r => r.id === a.roleId);
  const applicant = data.profiles.find(p => p.id === a.applicantId);
  const owner = p?.ownerId === person.id;
  const offers = data.offers.filter(o => o.applicationId === a.id);
  const active = ["submitted", "shortlisted"].includes(a.status);
  const canOffer =
    !!(
      p &&
      r &&
      recruitmentPolicy(
        p,
        r,
        counts?.[`role:${r.id}`] ?? data.memberships.filter(member => member.roleId === r.id).length
      ).offer
    ) && r?.status === "open";
  return (
    <div className="recruitment-record">
      <Link className="back-link" to="/workspace/recruitment">
        <ArrowLeft size={16} />
        Recruitment
      </Link>
      <PageHead
        variant="operational"
        eyebrow={owner ? "Incoming Application" : "Your Application"}
        title={r?.title || "Application"}
        actions={<Badge tone={recruitmentStatusTone(a.status)}>{enumLabel(a.status)}</Badge>}
      />
      <div className="recruitment-detail">
        <div>
          <section className="panel">
            <h3>Application</h3>
            <p className="preserve-lines">{a.message}</p>
            <h3>Availability</h3>
            <p>{enumLabel(a.availability)}</p>
            <h3>Submitted Evidence</h3>
            {a.portfolioIds.map(id => {
              const item = applicant?.portfolio.find(p => p.id === id);
              return (
                <div className="portfolio-item" key={id}>
                  <FileText size={20} />
                  <div>
                    <strong>{item?.title || "Portfolio example no longer public"}</strong>
                    <p>{item?.description}</p>
                    {item?.url && (
                      <a
                        className="text-link small"
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Read example <ArrowRight size={14} />
                      </a>
                    )}
                    {item?.mediaId && <MediaLink mediaId={item.mediaId} label="Open Attachment" />}
                  </div>
                </div>
              );
            })}
            {applicant && owner && <ContributorTrackRecord profileId={applicant.id} showEmpty />}
          </section>
          <section className="recruitment-record-section" aria-labelledby="application-offers">
            <h2 id="application-offers">Offers for This Application</h2>
            {offers.length ? (
              <div className="recruitment-record-rows">
                {offers.map(o => (
                  <Link className="activity-row" key={o.id} to={`/workspace/offers/${o.id}`}>
                    <div>
                      <h3>Offer Revision {o.revisions.length}</h3>
                      <span className="muted">{o.revisions.at(-1)?.note}</span>
                    </div>
                    <Badge tone={recruitmentStatusTone(o.status)}>{enumLabel(o.status)}</Badge>
                    <ArrowRight size={18} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="recruitment-record-note">No offer has been sent yet.</p>
            )}
          </section>
        </div>
        <aside>
          <section className="panel">
            <h2>{owner ? "Review Application" : "Application Status"}</h2>
            <div className="team-person">
              <Avatar person={applicant} />
              <div>
                <strong>{applicant?.name || "Private Profile"}</strong>
                <p>{applicant?.headline}</p>
                {applicant && (
                  <Link className="text-link small" to={profilePath(applicant)}>
                    View Profile <ArrowRight size={15} />
                  </Link>
                )}
              </div>
            </div>
            {applicant && <PreferenceSummary profile={applicant} />}
            <dl className="recruitment-facts">
              <div>
                <dt>Project</dt>
                <dd>{p?.name || "Unavailable project"}</dd>
              </div>
              <div>
                <dt>Role</dt>
                <dd>{r?.title || "Unavailable Role"}</dd>
              </div>
              <div>
                <dt>Submitted</dt>
                <dd>
                  <DateLabel value={a.createdAt} />
                </dd>
              </div>
            </dl>
            {owner ? (
              <>
                {active && (
                  <>
                    <button
                      className="button full"
                      onClick={() => setCompose(true)}
                      disabled={task.pending || !canOffer}
                    >
                      Send Offer
                    </button>
                    <button
                      className="button subtle full"
                      disabled={task.pending || a.status === "shortlisted"}
                      onClick={() => {
                        void task.run(
                          () => services.recruitment.review(a.id, "shortlisted"),
                          "Applicant shortlisted."
                        );
                      }}
                    >
                      Shortlist
                    </button>
                  </>
                )}
                <button
                  aria-label="Open Conversation in Alloy (Opens in a New Tab)"
                  className="button subtle full"
                  disabled={task.pending}
                  onClick={() => {
                    void task.run(async () => {
                      await openAlloyConversation(() =>
                        services.messaging.start(a.projectId, a.applicantId, a.roleId)
                      );
                    });
                  }}
                >
                  <ChatCircle size={18} aria-hidden="true" />
                  Begin a Conversation
                </button>
                {active && (
                  <button
                    type="button"
                    className="text-link quiet-link"
                    disabled={task.pending}
                    onClick={() => setConfirm(true)}
                  >
                    Decline
                  </button>
                )}
              </>
            ) : (
              <>
                {["submitted", "shortlisted", "offered"].includes(a.status) && (
                  <button className="button subtle full" onClick={() => setConfirm(true)}>
                    Withdraw Application
                  </button>
                )}
              </>
            )}
            <ErrorBox error={task.error} />
            {p && r && (
              <Link className="text-link" to={`/projects/${p.id}/roles/${r.id}`}>
                Read the Role <ArrowRight size={16} />
              </Link>
            )}
          </section>
        </aside>
      </div>
      {compose && <OfferEditor application={a} onClose={() => setCompose(false)} />}
      {r && <FitPanel roleId={r.id} personId={a.applicantId} />}
      <ApplicationFeedback applicationId={a.id} owner={owner} />
      {confirm && (
        <Confirm
          title={owner ? "Decline This Application?" : "Withdraw Your Application?"}
          body={
            owner
              ? "The applicant will see the decision and receive a notification."
              : "Your application will no longer be active. Any open offer for it will be withdrawn."
          }
          confirmLabel={owner ? "Decline application" : "Withdraw application"}
          onClose={() => setConfirm(false)}
          onConfirm={() =>
            owner
              ? services.recruitment.review(a.id, "declined")
              : services.recruitment.withdraw(a.id)
          }
        />
      )}
    </div>
  );
}
export function InvitationDetail() {
  const { counts } = useRouteData();
  const { invitationId } = useParams();
  const { data, services } = useApp();
  const person = usePerson()!;
  const task = useTask();
  const [compose, setCompose] = useState(false);
  const i = data.invitations.find(i => i.id === invitationId);
  if (!i) return <Unavailable label="Invitation" />;
  const p = data.projects.find(p => p.id === i.projectId);
  const r = data.roles.find(r => r.id === i.roleId);
  const recipient = i.recipientId === person.id;
  const sender = data.profiles.find(p => p.id === i.senderId);
  const to = data.profiles.find(p => p.id === i.recipientId);
  const offers = data.offers.filter(o => o.invitationId === i.id);
  const other = recipient ? sender : to;
  return (
    <div className="recruitment-record">
      <Link className="back-link" to="/workspace/recruitment?tab=invitations">
        <ArrowLeft size={16} />
        Invitations
      </Link>
      <PageHead
        variant="operational"
        eyebrow={recipient ? "Your Invitation" : "Sent Invitation"}
        title={r?.title || "Invitation"}
        actions={<Badge tone={recruitmentStatusTone(i.status)}>{enumLabel(i.status)}</Badge>}
      />
      <div className="recruitment-detail">
        <div>
          <section className="panel">
            <h2>A Note From {sender?.name.split(" ")[0]}</h2>
            {to && <PreferenceSummary profile={to} />}
            <p className="body-large preserve-lines">{i.message}</p>
            <p className="small muted">
              An invitation opens a conversation about a role; it does not add someone to a team.
            </p>
            {r && (
              <>
                <hr />
                <TermsSummary
                  compensation={r.compensation}
                  terms={r.terms}
                  opportunities={r.opportunities}
                />
              </>
            )}
            {offers.map(o => (
              <Link className="activity-row" to={`/workspace/offers/${o.id}`} key={o.id}>
                <span>Offer Revision {o.revisions.length}</span>
                <Badge tone={recruitmentStatusTone(o.status)}>{enumLabel(o.status)}</Badge>
                <ArrowRight size={17} />
              </Link>
            ))}
          </section>
        </div>
        <aside className="panel fit">
          <h2>{recipient ? "Review the Invitation" : "What Happens Next"}</h2>
          <div className="team-person">
            <Avatar person={other} />
            <div>
              <strong>{other?.name || "Private Profile"}</strong>
              <p>{other?.headline}</p>
            </div>
          </div>
          <dl className="recruitment-facts">
            <div>
              <dt>Project</dt>
              <dd>{p?.name || "Unavailable project"}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{r?.title || "Unavailable Role"}</dd>
            </div>
            <div>
              <dt>From</dt>
              <dd>{sender?.name || "Private Profile"}</dd>
            </div>
            <div>
              <dt>To</dt>
              <dd>{to?.name || "Private Profile"}</dd>
            </div>
            <div>
              <dt>Sent</dt>
              <dd>
                <DateLabel value={i.createdAt} />
              </dd>
            </div>
          </dl>
          {recipient && i.status === "pending" && (
            <div className="stack-actions">
              <button
                aria-label="Accept Invitation and Chat in Alloy (Opens in a New Tab)"
                className="button"
                disabled={task.pending || p?.status !== "published" || p.hidden}
                onClick={() => {
                  void task.run(async () => {
                    await openAlloyConversation(() =>
                      services.recruitment.respondInvitation(i.id, true)
                    );
                  }, "Invitation accepted.");
                }}
              >
                Accept and Chat <ArrowRight size={17} />
              </button>
              <button
                className="button subtle"
                disabled={task.pending}
                onClick={() => {
                  void task.run(
                    () => services.recruitment.respondInvitation(i.id, false),
                    "Invitation declined."
                  );
                }}
              >
                Decline Invitation
              </button>
            </div>
          )}
          {i.status === "conversation" && (
            <>
              <button
                aria-label="Open Conversation in Alloy (Opens in a New Tab)"
                className="button subtle full"
                disabled={task.pending}
                onClick={() => {
                  void task.run(async () => {
                    await openAlloyConversation(() =>
                      services.messaging.start(
                        i.projectId,
                        recipient ? i.senderId : i.recipientId,
                        i.roleId
                      )
                    );
                  });
                }}
              >
                <ChatCircle size={18} aria-hidden="true" />
                Open Conversation
              </button>
              {!recipient &&
                !offers.some(o =>
                  ["pending", "changes requested", "accepted"].includes(o.status)
                ) && (
                  <button
                    className="button full"
                    onClick={() => setCompose(true)}
                    disabled={
                      !(
                        p &&
                        r &&
                        recruitmentPolicy(
                          p,
                          r,
                          counts?.[`role:${r.id}`] ??
                            data.memberships.filter(member => member.roleId === r.id).length
                        ).offer
                      ) || r?.status !== "open"
                    }
                  >
                    Propose an Offer
                  </button>
                )}
            </>
          )}
          <ErrorBox error={task.error} />
          {p && (
            <Link className="text-link" to={`/projects/${p.id}`}>
              Review Project <ArrowRight size={16} />
            </Link>
          )}
        </aside>
      </div>
      {compose && <OfferEditor invitation={i} onClose={() => setCompose(false)} />}
    </div>
  );
}
export function OfferDetail() {
  const { counts } = useRouteData();
  const { offerId } = useParams();
  const { data, services } = useApp();
  const person = usePerson()!;
  const o = data.offers.find(o => o.id === offerId);
  const task = useTask();
  const [revision, setRevision] = useState<number>();
  const [reviewed, setReviewed] = useState(false);
  const [edit, setEdit] = useState(false);
  const [requestChanges, setRequest] = useState(false);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<"decline" | "withdraw">();
  const handoffQuery = useExpansion(
    `offer-handoff:${o?.id || ""}:${o?.status || ""}`,
    () =>
      request<{
        handoff: {
          id: string;
          hubId: string;
          hubName: string;
          roomId: string;
          taskId: string;
          contributionId: string;
          state: string;
        } | null;
        destinationHub: { id: string; name: string } | null;
      }>(`/offers/${encodeURIComponent(o!.id)}/handoff`),
    { enabled: !!o?.id }
  );
  useEffect(() => {
    setReviewed(false);
  }, [o?.revisions.length]);
  if (!o) return <Unavailable label="Offer" />;
  const handoff = handoffQuery.data?.handoff || null;
  const destinationHub = handoffQuery.data?.destinationHub || null;
  const selected =
    o.revisions.find(r => r.revision === (revision || o.revisions.length)) || o.revisions.at(-1)!;
  const latest = selected.revision === o.revisions.length;
  const p = data.projects.find(p => p.id === o.projectId);
  const r = data.roles.find(r => r.id === o.roleId);
  const recipient = o.recipientId === person.id;
  const available =
    !!p &&
    !!r &&
    recruitmentPolicy(
      p,
      r,
      counts?.[`role:${r.id}`] ?? data.memberships.filter(member => member.roleId === r.id).length
    ).offer;
  return (
    <div className="foundry-offer recruitment-record">
      <Link className="back-link" to="/workspace/recruitment?tab=offers">
        <ArrowLeft size={16} />
        Offers
      </Link>
      <PageHead
        variant="operational"
        title="Review Offer"
        body={`${r?.title || "Role"} · ${p?.name || "Unavailable Project"}`}
        actions={<Badge tone={recruitmentStatusTone(o.status)}>{enumLabel(o.status)}</Badge>}
      />
      {o.status === "accepted" && (
        <section className="success-box offer-accepted-receipt" role="status">
          <CheckCircle size={24} aria-hidden="true" />
          <div className="offer-accepted-body">
            <strong>Offer accepted · Revision {o.acceptedRevision}</strong>
            <p>
              {r?.title || "Role"} on {p?.name || "Project"}
              {(o.revisions.find(rev => rev.revision === o.acceptedRevision)?.createdAt || selected.createdAt) ? (
                <>
                  {" "}
                  · Accepted <DateLabel value={o.revisions.find(rev => rev.revision === o.acceptedRevision)?.createdAt || selected.createdAt} />
                </>
              ) : null}
            </p>
            {handoff && (
              <p className="small muted">
                Your Alloy workspace is ready in <strong>{handoff.hubName}</strong> with an onboarding Backlog card and a private draft contribution.
              </p>
            )}
            <div className="actions">
              {handoff ? (
                <Link
                  className="button"
                  to={`/alloy/communities/${encodeURIComponent(handoff.hubId)}`}
                >
                  Continue to Alloy <ArrowRight size={16} aria-hidden="true" />
                </Link>
              ) : p ? (
                <ProjectHubLink
                  projectId={p.id}
                  primary
                  label={`Open ${p.name} in Alloy`}
                />
              ) : null}
              <Link className="text-link" to={`/manage/${o.projectId}/team`}>
                View Project Team
              </Link>
            </div>
          </div>
        </section>
      )}
      {o.status === "accepted" && selected.compensation.kinds.includes("cash") && (
        <p>
          <Link
            className="button subtle"
            to={`/workspace/editor/engagements/new?projectId=${o.projectId}&offerId=${o.id}&offerRevision=${o.acceptedRevision}&buyerId=${o.senderId}&sellerId=${o.recipientId}`}
          >
            Define a Paid Engagement
            <ArrowRight size={16} />
          </Link>
        </p>
      )}
      {!available && o.status === "pending" && (
        <div className="info-box">
          This role is currently closed. You can accept the offer once the project reopens
          recruitment and this role.
        </div>
      )}
      <div className="recruitment-detail">
        <div>
          <section className="offer-current-summary">
            {p && (
              <div className="offer-project-media">
                <ProjectMedia project={p} />
              </div>
            )}
            <div>
              <p className="eyebrow">
                {latest ? "Current Offer" : "Previous Revision"} · Revision {selected.revision}
              </p>
              <h2>{r?.title || "Not specified"}</h2>
              <dl className="offer-fixed-facts">
                <div>
                  <dt>Sender</dt>
                  <dd>
                    {data.profiles.find(profile => profile.id === o.senderId)?.name || "Not specified"}
                  </dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>{r?.title || "Not specified"}</dd>
                </div>
                <div>
                  <dt>Commitment</dt>
                  <dd>{weeklySummary(selected.terms) || "Not specified"}</dd>
                </div>
                <div>
                  <dt>Compensation</dt>
                  <dd>{compensationLabel(selected.compensation) || "Not specified"}</dd>
                </div>
                <div>
                  <dt>Destination Hub</dt>
                  <dd>
                    {handoff
                      ? `${handoff.hubName} (ready in Alloy)`
                      : destinationHub
                        ? `${destinationHub.name} in Alloy`
                        : "A private Alloy Team Hub is created automatically when you accept"}
                  </dd>
                </div>
              </dl>
            </div>
          </section>
          <section className="panel">
            <div className="section-heading">
              <h2>Offer Terms</h2>
              <Field label="Offer Revision">
                <select
                  value={selected.revision}
                  onChange={e => {
                    setRevision(Number(e.target.value));
                    setReviewed(false);
                  }}
                >
                  {o.revisions.map(rev => (
                    <option key={rev.revision} value={rev.revision}>
                      Revision {enumLabel(rev.revision)}
                      {enumLabel(rev.revision === o.revisions.length ? " · Current" : "")}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            {!latest && (
              <div className="info-box">
                You’re reading a previous revision. Only the current revision can be accepted.
              </div>
            )}
            <p className="preserve-lines">{selected.note}</p>
            <p className="small muted">
              <DateLabel value={selected.createdAt} />
            </p>
            <TermsSummary
              compensation={selected.compensation}
              terms={selected.terms}
              opportunities={selected.opportunities}
            />
          </section>
          <section className="panel">
            <h2>Revision History</h2>
            {o.revisions.map(rev => (
              <div className="revision-row" key={rev.revision}>
                <span className="revision-number">{rev.revision}</span>
                <div>
                  <strong>
                    {rev.revision === 1 ? "Initial Proposal" : `Revised Proposal ${rev.revision}`}
                  </strong>
                  <p>{rev.note}</p>
                  <DateLabel value={rev.createdAt} />
                </div>
                <button
                  className="text-link small"
                  onClick={() => {
                    setRevision(rev.revision);
                    setReviewed(false);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  Read Revision
                </button>
              </div>
            ))}
          </section>
        </div>
        <aside className="panel fit">
          <h2>{recipient ? "Your Decision" : "Offer Management"}</h2>
          <p className="small muted">
            Expires <DateLabel value={o.expiresAt} />.{" "}
          </p>
          {o.changeRequest && (
            <div className="info-box">
              <strong>Requested changes</strong>
              <p>{o.changeRequest}</p>
            </div>
          )}
          {recipient && o.status === "pending" && (
            <>
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={reviewed}
                  onChange={e => setReviewed(e.target.checked)}
                />
                <span>
                  I’ve reviewed revision {selected.revision}, including the compensation conditions
                  and contribution terms.
                </span>
              </label>
              <button
                className="button full"
                disabled={task.pending || !reviewed || !latest || !available}
                onClick={() => {
                  void task.run(
                    () => services.recruitment.respondOffer(o.id, selected.revision, "accept"),
                    "Offer accepted. You're on the team."
                  );
                }}
              >
                {controlLabel(`Accept revision ${selected.revision}`)}
              </button>
              <div className="actions wrap">
                <button className="text-link" onClick={() => setRequest(!requestChanges)}>
                  Request Changes
                </button>
                <button className="text-link muted" onClick={() => setConfirm("decline")}>
                  Decline Offer
                </button>
              </div>
              {requestChanges && (
                <form
                  className="form-stack"
                  onSubmit={e => {
                    e.preventDefault();
                    void task.run(
                      () =>
                        services.recruitment.respondOffer(
                          o.id,
                          o.revisions.length,
                          "changes",
                          note
                        ),
                      "Change request sent."
                    );
                  }}
                >
                  <Field label="What Needs Changing?" required>
                    <textarea
                      rows={4}
                      value={note}
                      onChange={e => setNote(e.target.value)}
                      minLength={10}
                      required
                    />
                  </Field>
                  <button className="button subtle" disabled={task.pending}>
                    Send Change Request
                  </button>
                </form>
              )}
            </>
          )}
          {!recipient && ["pending", "changes requested"].includes(o.status) && (
            <>
              <button className="button full" onClick={() => setEdit(true)} disabled={!available}>
                Edit and Send New Revision
              </button>
              <button className="text-link muted" onClick={() => setConfirm("withdraw")}>
                Withdraw Offer
              </button>
            </>
          )}
          {p && r && o.status !== "accepted" && (
            <button
              className="button subtle full"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await openAlloyConversation(() =>
                    services.messaging.start(p.id, recipient ? o.senderId : o.recipientId, r.id)
                  );
                })
              }
            >
              Ask about terms in Alloy
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          )}
          <ErrorBox error={task.error} />
          {task.error && /revision|changed|conflict|updated/i.test(task.error.message) && (
            <div className="info-box">
              <strong>A newer offer revision is available.</strong>
              <p className="small muted">
                Reload to review the latest terms before accepting.
              </p>
              <button
                type="button"
                className="button subtle small"
                onClick={() => {
                  setRevision(undefined);
                  setReviewed(false);
                  window.location.reload();
                }}
              >
                Reload latest revision
              </button>
            </div>
          )}
          {p && (
            <Link className="text-link" to={`/projects/${p.id}`}>
              View Project <ArrowRight size={16} />
            </Link>
          )}
        </aside>
      </div>
      {edit && <OfferEditor offer={o} onClose={() => setEdit(false)} />}{" "}
      {confirm && (
        <Confirm
          title={confirm === "decline" ? "Decline This Offer?" : "Withdraw This Offer?"}
          body="This closes the offer and notifies the other person. No one will be added to the team."
          confirmLabel={confirm === "decline" ? "Decline offer" : "Withdraw offer"}
          onClose={() => setConfirm(undefined)}
          onConfirm={() =>
            confirm === "decline"
              ? services.recruitment.respondOffer(o.id, o.revisions.length, "decline")
              : services.recruitment.withdrawOffer(o.id)
          }
        />
      )}
    </div>
  );
}
import { ApplicationFeedback, FitPanel } from "../components/CollaborationExtras";
import { profilePath } from "../domain/profile-path";
import { ContributorTrackRecord } from "../member-tools/Reliability";
