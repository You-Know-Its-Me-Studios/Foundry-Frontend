import { ChallengeAccess } from "../courses/ChallengeBody";
import { ListingImageCarousel, listingImageIds } from "../components/ListingImages";
import {
  LearningDetailFrame,
  LearningRecordLayout,
  LearningRecordAside,
  SessionArtwork,
  SessionRelatedResource
} from "../courses/LearningRecordLayout";
import { PageNavigation } from "../components/PageNavigation";
import { BrowseReturn } from "../components/BrowseReturn";
import { PersonSelect } from "../components/PersonSelect";
import { RelatedData, mergeView, useRelatedData } from "../app/data";
import { buttonVariants } from "@/components/ui/button";
import { workspaceServices } from "../services/workspace";
import { useState, useEffect } from "react";

import { editorReturn } from "../domain/live-ux";
import { resourceTypeLabel, resourceFormatLabel } from "../domain/learning";
import { useParams, useSearchParams } from "react-router-dom";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ArrowRight, ArrowUpRight, BookmarkSimple } from "@/components/icons";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind, CommunityMap, RecordBase } from "../domain/expansion";
import { DateLabel, ErrorBox, Field, Modal, PageHead, Avatar } from "../components/ui";
import { ShareButton } from "../components/ShareButton";
import { DataState, PurchaseButton, dollars, label, recordPath } from "../components/ExpansionUI";
import { MultiSelect } from "../components/ProfileMultiSelect";
import { CommunityBody } from "../components/CommunityBodies";
import { profilePath } from "../domain/profile-path";
import { ChallengeSolutionPanel } from "../courses/ChallengeSolution";

type CommunityRecord = CommunityMap[CommunityKind];
type CommunityRecordKeys<T> = T extends unknown ? keyof T : never;
type CommunityRecordValue<T, K extends PropertyKey> = T extends unknown
  ? K extends keyof T
    ? T[K]
    : never
  : never;
type CommunityViewRecord = RecordBase & {
  [K in Exclude<CommunityRecordKeys<CommunityRecord>, keyof RecordBase>]?: CommunityRecordValue<
    CommunityRecord,
    K
  >;
};
type RecordDetailEntry = {
  [K in CommunityKind]: { kind: K; record: CommunityMap[K] };
}[CommunityKind];

export function RecordDetail({ kind: fixedKind }: { kind?: CommunityKind }) {
  const [search, setSearch] = useSearchParams();
  const page = Math.max(1, Number(search.get("page")) || 1),
    collection = search.get("collection") || undefined;
  const selectPage = (key: string, value: number) => {
    const next = new URLSearchParams(search);
    next.set("collection", key);
    value > 1 ? next.set("page", String(value)) : next.delete("page");
    setSearch(next);
  };
  const params = useParams(),
    kind = fixedKind || (params.kind as CommunityKind),
    id = params.id!,
    person = usePerson(),
    { data: base } = useApp(),
    task = useTask(),
    navigate = useNavigate();
  const savedResources = useExpansion(
    `saved-resources:${person?.id}:${id}`,
    () =>
      person && kind === "resources"
        ? workspaceServices.resources(1, 1, id)
        : Promise.resolve(undefined),
    { enabled: !!person && kind === "resources" }
  );
  const savedSessions = useExpansion(
    `saved-sessions:${person?.id}:${id}`,
    () =>
      person && kind === "sessions"
        ? workspaceServices.sessions(1, 1, id)
        : Promise.resolve(undefined),
    { enabled: !!person && kind === "sessions" }
  );
  const state = useExpansion(`record:${kind}:${id}:${collection}:${page}`, () =>
    expansionServices.community.get(kind, id, { collection, page, pageSize: 20 })
  );
  const account = useExpansion(`detail-account:${person?.id}`, async () =>
    person ? expansionServices.commerce.account() : undefined
  );
  const [dialog, setDialog] = useState<string>(),
    [text, setText] = useState(""),
    [url, setUrl] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [personId, setPersonId] = useState("");
  const [resourcePage, setResourcePage] = useState(1);
  const resources = useExpansion(
    `feedback-resources:${kind}:${resourcePage}`,
    () => expansionServices.community.list("resources", { page: resourcePage, pageSize: 20 }),
    { enabled: dialog === "respond" && kind === "submissions" }
  );
  const detail = state.data ? ({ kind, record: state.data } as RecordDetailEntry) : undefined;
  const record = detail?.record as CommunityViewRecord | undefined;
  const joined = useRelatedData(
    {
      profileIds: [
        record?.ownerId,
        record?.memberId,
        record?.subjectId,
        record?.buyerId,
        record?.sellerId,
        record?.mentorId,
        ...(
          ["confirmations", "corrections", "feedback", "submissions"] as const
        ).flatMap(key =>
          (Array.isArray(record?.[key]) ? record[key] : []).map((member: unknown) => {
            if (typeof member === "string") return member;
            if (!member || typeof member !== "object") return undefined;
            const ids = member as { profileId?: unknown; personId?: unknown };
            return typeof ids.profileId === "string"
              ? ids.profileId
              : typeof ids.personId === "string"
                ? ids.personId
                : undefined;
          })
        )
      ]
        .filter(Boolean)
        .join(","),
      projectIds:
        kind === "products"
          ? ""
          : [record?.projectId].filter(Boolean).join(",")
    },
    !!record && !record.related
  );
  const app = mergeView(base, record?.related || joined.data);
  const challenge = kind === "sessions" && record?.kind === "challenge";
  // Resources, Sessions and Challenges share the Learning detail layout.
  const learning = kind === "resources" || kind === "sessions";
  const r = record,
    own = !!person && r?.ownerId === person.id,
    author = app.profiles.find(p => p.id === r?.ownerId),
    project =
      kind === "products" || challenge ? undefined : app.projects.find(p => p.id === r?.projectId),
    // Learning resources, sessions and challenges offer Share once published for everyone.
    shareable =
      (kind === "resources" || kind === "sessions") &&
      r?.state === "published" &&
      r.visibility === "public";
  const act = async (action: string, input: Record<string, unknown> = {}) => {
    const result = await expansionServices.community.action(kind, id, action, input);
    await state.refresh();
    return result;
  };
  useEffect(() => {
    if (r?.title) {
      document.querySelector('meta[property="og:title"]')?.setAttribute("content", r.title);
    }
  }, [r?.title]);
  const open = (action: string, recipient?: string) => {
    setText("");
    setUrl("");
    setPersonId(recipient || "");
    setSelected([]);
    setDialog(action);
  };
  return (
    <RelatedData related={record?.related || joined.data}>
      <LearningDetailFrame
        kind={kind}
        className={`container section expansion-page community-detail detail-page ${kind === "sessions" ? "session-detail" : ""}`}
      >
        <ErrorBox error={joined.error} />
        {joined.error && (
          <button className="text-link" onClick={() => void joined.refresh()}>
            Retry Linked Details
          </button>
        )}
        <BrowseReturn
          paths={
            kind === "resources"
              ? ["/learning/resources"]
              : kind === "sessions"
                ? [r?.kind === "challenge" ? "/learning/challenges" : "/learning/sessions"]
                : []
          }
          fallback={
            kind === "resources"
              ? "/learning/resources"
              : kind === "sessions"
                ? r?.kind === "challenge"
                  ? "/learning/challenges"
                  : "/learning/sessions"
                : kind === "partners"
                  ? "/learning/tools"
                  : r?.projectId &&
                      [
                        "contributions",
                        "references",
                        "rolePlans",
                        "wrapUps",
                        "support",
                        "engagements"
                      ].includes(kind)
                      ? `/manage/${r.projectId}/work?tab=${kind}`
                      : editorReturn(kind).to
          }
          label={`Back to ${
            kind === "resources"
              ? "Resources"
              : kind === "sessions"
                ? r?.kind === "challenge"
                  ? "Challenges"
                  : "Sessions"
                : kind === "partners"
                  ? "Tools"
                  : "Workspace"
          }`}
        />
        <DataState
          loading={state.loading}
          hasData={state.data !== undefined}
          error={state.error}
          retry={() => void state.refresh()}
        >
          {r && (
            <>
              <LearningRecordLayout
                kind={kind}
                header={
                  <header className="community-header content-stack">
                    {learning ? (
                      <ul className="learning-pills" aria-label="Listing details">
                        <li>
                          {detail?.kind === "resources"
                            ? resourceTypeLabel(detail.record.kind) || "Resource"
                            : challenge
                              ? "Challenge"
                              : "Session"}
                        </li>
                        {r.demo && <li data-tone="sample">Sample</li>}
                        {r.state !== "published" && <li>{label(r.state)}</li>}
                        {r.status && <li>{label(r.status)}</li>}
                      </ul>
                    ) : (
                      <div className="tags">
                        {r.demo && <span>Sample</span>}
                        <span>{label(kind)}</span>
                        {r.kind && <span>{label(r.kind)}</span>}
                        {r.state !== "published" && <span>{label(r.state)}</span>}
                        {r.status && <span>{label(r.status)}</span>}
                      </div>
                    )}
                    <PageHead
                      title={r.title}
                      titleAccessory={
                        shareable ? (
                          <ShareButton path={recordPath(kind, r.id, r.kind)} title={r.title} />
                        ) : undefined
                      }
                      body={kind === "resources" ? undefined : r.summary}
                      actions={
                        own ? (
                          <Link
                            className="button subtle"
                            to={`/workspace/editor/${kind}/${r.id}${`?returnTo=${encodeURIComponent(recordPath(kind, r.id, r.kind))}`}`}
                          >
                            Edit
                          </Link>
                        ) : undefined
                      }
                    />
                    {kind === "resources" && (
                      <div className="learning-record-actions">
                        <button
                          type="button"
                          className="learning-save-toggle"
                          disabled={task.pending || (!!person && savedResources.loading)}
                          onClick={() => {
                            if (!person) {
                              navigate(`/sign-in?next=${encodeURIComponent(recordPath("resources", id))}`);
                              return;
                            }
                            void task.run(async () => {
                              await workspaceServices.saveResource(
                                id,
                                !savedResources.data?.items.some(s => s.id === id)
                              );
                              await savedResources.refresh();
                            });
                          }}
                        >
                          <BookmarkSimple
                            size={18}
                            weight={
                              savedResources.data?.items.some(s => s.id === id) ? "fill" : "regular"
                            }
                            aria-hidden="true"
                          />
                          {savedResources.data?.items.some(s => s.id === id)
                            ? "Remove from Saved"
                            : "Save Resource"}
                        </button>
                      </div>
                    )}
                    {kind === "sessions" && (
                      <div className="learning-record-actions">
                        <button
                          type="button"
                          className="learning-save-toggle"
                          aria-pressed={!!savedSessions.data?.items.some(item => item.id === id)}
                          disabled={task.pending || (!!person && savedSessions.loading)}
                          onClick={() => {
                            if (!person) {
                              navigate(
                                `/sign-in?next=${encodeURIComponent(`/learning/sessions/${id}`)}`
                              );
                              return;
                            }
                            void task.run(async () => {
                              await workspaceServices.saveSession(
                                id,
                                !savedSessions.data?.items.some(item => item.id === id)
                              );
                              await savedSessions.refresh();
                            });
                          }}
                        >
                          <BookmarkSimple
                            size={18}
                            weight={
                              savedSessions.data?.items.some(item => item.id === id)
                                ? "fill"
                                : "regular"
                            }
                            aria-hidden="true"
                          />
                          {savedSessions.data?.items.some(item => item.id === id)
                            ? challenge
                              ? "Remove Saved Challenge"
                              : "Remove Saved Session"
                            : challenge
                              ? "Save Challenge"
                              : "Save Session"}
                        </button>
                        {!challenge && own && (
                          <Link
                            className="text-link"
                            to={`/workspace/editor/sponsorships/new?sessionId=${id}&returnTo=${encodeURIComponent(`/learning/sessions/${id}`)}`}
                          >
                            Propose a Sponsorship
                          </Link>
                        )}
                      </div>
                    )}
                    <div className="resource-byline">
                      {r.authorKind === "foundry" ? (
                        <span>
                          by <strong>Foundry</strong>
                        </span>
                      ) : author ? (
                        <span>
                          by{" "}
                          <Link to={profilePath(author)}>
                            <Avatar person={author} size="small" />
                            {author.name}
                          </Link>
                        </span>
                      ) : (
                        <span>by Member</span>
                      )}
                      <span>
                        Updated <DateLabel value={r.updatedAt} />
                      </span>
                      {project && (
                        <Link to={`/projects/${project.id}`}>
                          {project.name}
                          <ArrowUpRight size={14} />
                        </Link>
                      )}
                    </div>
                  </header>
                }
              >
                <article className="resource-body content-stack">
                  {["resources", "sessions", "products"].includes(kind) &&
                  listingImageIds(r).length > 0 ? (
                    <ListingImageCarousel
                      key={`${kind}:${r.id}`}
                      title={r.title}
                      images={listingImageIds(r).map(mediaId => ({
                        id: mediaId,
                        mediaId,
                        media:
                          r.images?.find((item: { id: string }) => item.id === mediaId) ||
                          (r.thumbnail?.id === mediaId ? r.thumbnail : undefined)
                      }))}
                    />
                  ) : kind === "sessions" && !challenge ? (
                    <SessionArtwork />
                  ) : null}
                  {detail && (
                    <CommunityBody
                      {...detail}
                      sessionPart={detail.kind === "sessions" && !challenge ? "content" : undefined}
                      own={own}
                      fullAccess={account.data?.entitlements.fullAccess === true}
                      open={open}
                      act={act}
                      pending={task.pending}
                      task={task}
                      retry={() => void state.refresh()}
                    />
                  )}
                  {kind === "sessions" && !challenge && author && (
                    <section className="learning-session-facilitator">
                      <h2>Your Facilitator</h2>
                      <Link to={profilePath(author)}>
                        <Avatar person={author} />
                        <div>
                          <strong>{author.name}</strong>
                          {author.headline && <span>{author.headline}</span>}
                        </div>
                      </Link>
                    </section>
                  )}
                  {kind === "sessions" && !challenge && r.resourceId && (
                    <SessionRelatedResource id={r.resourceId} />
                  )}
                  {detail?.kind === "sessions" && detail.record.kind === "challenge" && !own && (
                    <ChallengeSolutionPanel
                      challengeId={detail.record.id}
                      challengeTitle={detail.record.title}
                    />
                  )}
                  <ErrorBox error={task.error} />
                </article>
                <aside className="resource-aside">
                  <LearningRecordAside
                    kind={kind}
                    valueKind={
                      kind === "resources" &&
                      (r.access === "free" || r.plusIncluded || !r.price?.amount)
                        ? "text"
                        : challenge && (r.access === "free" || !r.price?.amount)
                          ? "text"
                          : "amount"
                    }
                    titleBadge={
                      detail?.kind === "resources"
                        ? resourceFormatLabel(detail.record.format)
                        : kind === "products"
                          ? "Digital Product"
                          : kind === "sessions"
                            ? challenge
                              ? "Challenge Access"
                              : "Session Details"
                            : label(kind)
                    }
                    priceLabel={
                      challenge
                        ? r.access === "free" || !r.price?.amount
                          ? "Free"
                          : dollars(r.price.amount)
                        : kind === "resources"
                          ? r.access === "free"
                            ? "Free"
                            : r.plusIncluded
                              ? `${r.price && r.price.amount > 0 ? dollars(r.price.amount) + " · " : ""}Included With Membership`
                              : r.price
                                ? r.price.amount > 0
                                  ? dollars(r.price.amount)
                                  : "Free"
                                : "Free"
                          : kind === "products"
                            ? r.price
                              ? r.price.amount > 0
                                ? dollars(r.price.amount)
                                : "Free"
                              : "Price unavailable"
                            : undefined
                    }
                  >
                    {detail?.kind === "sessions" && detail.record.kind === "challenge" && (
                      <ChallengeAccess challenge={detail.record} />
                    )}
                    {detail?.kind === "sessions" && !challenge && (
                      <CommunityBody
                        kind="sessions"
                        sessionPart="booking"
                        record={detail.record}
                        own={own}
                        fullAccess={account.data?.entitlements.fullAccess === true}
                        open={open}
                        act={act}
                        pending={task.pending}
                        task={task}
                        retry={() => void state.refresh()}
                      />
                    )}
                    {detail?.kind === "resources" ? (
                      <>
                        <div className="tags">
                          <span>{label(detail.record.difficulty)}</span>
                          {detail.record.tools.map(t => (
                            <span key={t}>{t}</span>
                          ))}
                        </div>

                        {r.plusIncluded &&
                          !account.loading &&
                          !account.error &&
                          !account.data?.entitlements.plus && (
                            <Link className="text-link" to="/pricing">
                              Membership Plans
                              <ArrowRight size={15} />
                            </Link>
                          )}
                      </>
                    ) : kind === "products" ? (
                      <>
                        <PurchaseButton
                          kind="product"
                          targetId={id}
                          title="Review Product Purchase"
                          className={buttonVariants()}
                        />
                      </>
                    ) : kind === "sessions" ? null : (
                      <>
                        <p className="eyebrow">{label(kind)}</p>
                        <p>
                          Listing Created: <DateLabel value={r.createdAt} />
                        </p>
                      </>
                    )}
                    {own && (
                      <div className="record-management">
                        {r.state !== "published" && (
                          <button
                            className="button subtle"
                            disabled={task.pending}
                            onClick={() => void task.run(() => act("publish"))}
                          >
                            Publish
                          </button>
                        )}
                        {r.state === "published" && (
                          <button className="button subtle" onClick={() => open("withdraw")}>
                            Withdraw Listing
                          </button>
                        )}
                        {kind === "sessions" &&
                          !challenge &&
                          !r.cancelledAt &&
                          r.state !== "draft" && (
                            <button
                              className="button danger"
                              type="button"
                              disabled={task.pending}
                              onClick={() => open("cancel-session")}
                            >
                              Cancel Session
                            </button>
                          )}
                      </div>
                    )}
                    {person && !learning && (
                      <button className="text-link small" onClick={() => open("report")}>
                        Report This Listing
                      </button>
                    )}
                  </LearningRecordAside>
                  {person && learning && (
                    <button
                      type="button"
                      className="text-link learning-report-listing"
                      onClick={() => open("report")}
                    >
                      Report This Listing
                    </button>
                  )}
                </aside>
              </LearningRecordLayout>
            </>
          )}
        </DataState>
        {record?.listPages && (
          <div className="content-stack">
            {Object.entries(
              record.listPages as Record<string, { page: number; pageSize: number; total: number }>
            )
              .filter(([, value]) => value.total > value.pageSize)
              .map(([key, info]) => (
                <section key={key}>
                  <p className="muted">{label(key)}</p>
                  <PageNavigation
                    {...info}
                    pending={state.loading}
                    onPage={value => selectPage(key, value)}
                    label={`${label(key)} Pages`}
                  />
                </section>
              ))}
          </div>
        )}
        {dialog && (
          <Modal
            title={
              {
                confirm: "Confirm Contribution",
                correct: "Suggest a Correction",
                respond: "Write a Response",
                invite: "Invite a Hub Member",
                transfer: "Transfer Hub Ownership",
                deliver: "Submit Delivery",
                report: "Report Listing",
                "cancel-session": "Cancel Session",
                "cancel-registration": "Cancel Your Registration"
              }[dialog] || label(dialog)
            }
            onClose={() => setDialog(undefined)}
          >
            <form
              className="form-stack"
              onSubmit={e => {
                e.preventDefault();
                void task.run(
                  async () => {
                    await act(dialog, {
                      text,
                      url,
                      resourceIds: selected,
                      personId
                    });
                    setDialog(undefined);
                  },
                  dialog === "report" ? "Thanks for the report. We'll look into it." : undefined
                );
              }}
            >
              {["invite", "transfer"].includes(dialog) && (
                <Field label="Person" required>
                  <PersonSelect
                    value={personId}
                    onChange={setPersonId}
                    exclude={person?.id}
                    required
                  />
                </Field>
              )}
              {![
                "publish-portfolio",
                "complete",
                "leave",
                "transfer",
                "invite",
                "approve",
                "invoice",
                "pause",
                "resume",
                "submit",
                "cancel-registration",
                "withdraw",
                "agree",
                "cancel"
              ].includes(dialog) && (
                <Field
                  label={
                    dialog === "deliver"
                      ? "Delivery Notes"
                      : dialog === "report"
                        ? "Reason"
                        : "Note"
                  }
                  required
                >
                  <textarea
                    minLength={10}
                    required
                    value={text}
                    onChange={e => setText(e.target.value)}
                    rows={5}
                  />
                </Field>
              )}
              {dialog === "deliver" && (
                <Field label="Work Link">
                  <input type="url" value={url} onChange={e => setUrl(e.target.value)} />
                </Field>
              )}
              {dialog === "respond" && kind === "submissions" && (
                <MultiSelect
                  label="Suggested Resources"
                  options={(resources.data?.items || [])
                    .filter(r => r.state === "published")
                    .map(r => ({ value: r.id, label: r.title }))}
                  value={selected}
                  onChange={setSelected}
                  searchable
                />
              )}
              {dialog === "respond" && kind === "submissions" && (
                <>
                  <ErrorBox error={resources.error} />
                  {resources.data && (
                    <PageNavigation
                      {...resources.data}
                      pending={resources.loading}
                      onPage={setResourcePage}
                      label="Suggested Resource Choices"
                    />
                  )}
                </>
              )}
              {dialog === "publish-portfolio" && (
                <p>This adds the selected work to your public profile portfolio.</p>
              )}
              {dialog === "withdraw" && (
                <p>
                  {kind === "sessions" && !challenge
                    ? "This hides the listing and stops new bookings without canceling the Session or issuing refunds. To cancel and refund attendees, use Cancel Session instead."
                    : "New signups and purchases will stop. People who already bought access will keep it."}
                </p>
              )}
              {dialog === "cancel-registration" && (
                <>
                  <p>Your registration will be canceled.</p>
                  <p>{r?.cancellationPolicy}</p>
                </>
              )}
              {dialog === "cancel-session" && (
                <p>
                  This cancels the Session and stops new bookings. Paid attendees will receive
                  automatic full refunds once processing finishes.
                </p>
              )}
              <ErrorBox error={task.error} />
              <button className="button" disabled={task.pending}>
                {"Confirm"}
              </button>
            </form>
          </Modal>
        )}
      </LearningDetailFrame>
    </RelatedData>
  );
}
