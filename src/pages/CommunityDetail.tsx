import { workspaceServices } from "../services/workspace";
import { useState, useEffect } from "react";
import { isDemoMode } from "../services/api";
import { editorReturn } from "../domain/live-ux";
import { resourceTypeLabel, resourceFormatLabel } from "../domain/learning";
import { DiscordShare } from "../components/Discord";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react";
import { useApp, usePerson, useTask } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import type { CommunityKind } from "../domain/expansion";
import {
  Badge,
  DateLabel,
  ErrorBox,
  Field,
  Modal,
  PageHead,
  Pending,
  Avatar,
} from "../components/ui";
import {
  DataState,
  PurchaseButton,
  dollars,
  label,
  recordPath,
} from "../components/ExpansionUI";
import { MultiSelect } from "../components/ProfileFeatures";
import { CommunityBody } from "../components/CommunityBodies";
import {
  useIntroductionCost,
  IntroductionCost,
  introductionAllowed,
} from "../components/CollaborationExtras";
export function CommunityDetail({ kind: fixedKind }: { kind?: CommunityKind }) {
  const params = useParams(),
    kind = fixedKind || (params.kind as CommunityKind),
    id = params.id!,
    person = usePerson(),
    { data: app } = useApp(),
    task = useTask(),
    navigate = useNavigate();
  const savedResources = useExpansion(`saved-resources:${person?.id}`, () =>
    person ? workspaceServices.resources() : Promise.resolve([]),
  );
  const state = useExpansion(`record:${kind}:${id}`, () =>
    expansionServices.community.get(kind, id),
  );
  const account = useExpansion(`detail-account:${person?.id}`, async () =>
    person ? expansionServices.commerce.account() : undefined,
  );
  const resources = useExpansion(`feedback-resources:${kind}`, () =>
    expansionServices.community.list("resources", { pageSize: 50 }),
  );
  const [dialog, setDialog] = useState<string>(),
    [text, setText] = useState(""),
    [url, setUrl] = useState(""),
    [selected, setSelected] = useState<string[]>([]),
    [personId, setPersonId] = useState("");
  const introduction = useIntroductionCost(
    dialog === "invite" ? personId : undefined,
  );
  const r = state.data as any,
    administrator = (account.data as any)?.administrator,
    own = !!person && (r?.ownerId === person.id || administrator),
    author = app.profiles.find((p) => p.id === r?.ownerId),
    project = app.projects.find((p) => p.id === r?.projectId);
  const act = async (action: string, input: Record<string, unknown> = {}) => {
    const result = await expansionServices.community.action(
      kind,
      id,
      action,
      input,
    );
    await state.refresh();
    return result;
  };
  useEffect(() => {
    if (!isDemoMode && r?.title) {
      document.title = `${r.title} | Foundry`;
      document
        .querySelector('meta[property="og:title"]')
        ?.setAttribute("content", document.title);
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
    <div
      className={`container section expansion-page community-detail ${kind === "sessions" ? "session-detail" : ""}`}
    >
      <Link
        className="back-link"
        to={
          kind === "resources"
            ? "/learning"
            : kind === "sessions"
              ? "/learning/sessions"
              : kind === "reviews"
                ? "/learning/reviews"
                : kind === "partners"
                  ? "/learning/tools"
                  : !isDemoMode
                    ? r?.projectId &&
                      [
                        "contributions",
                        "references",
                        "rolePlans",
                        "wrapUps",
                        "support",
                        "engagements",
                      ].includes(kind)
                      ? `/manage/${r.projectId}/work?tab=${kind}`
                      : editorReturn(kind).to
                    : "/workspace/learning"
        }
      >
        Back to{" "}
        {kind === "resources"
          ? "Learning"
          : kind === "sessions"
            ? "Sessions & Challenges"
            : kind === "reviews"
              ? "Get Feedback"
              : kind === "partners"
                ? "Tools"
                : "Workspace"}
      </Link>
      <DataState
        loading={state.loading}
        error={state.error}
        retry={() => void state.refresh()}
      >
        {r && (
          <>
            {["reviews", "sessions", "products", "resources"].includes(
              kind,
            ) && (
              <DiscordShare
                kind={
                  (
                    {
                      reviews: "review",
                      sessions: "session",
                      products: "product",
                      resources: "resource",
                    } as const
                  )[kind as "reviews" | "sessions" | "products" | "resources"]
                }
                id={id}
                owner={!!own}
                eligible={r.state === "published" && r.price?.amount > 0}
              />
            )}
            <header className="community-header content-stack">
              <div className="tags">
                {r.demo && <span>Demo</span>}
                <span>{label(kind)}</span>
                {r.kind && (
                  <span>
                    {kind === "resources"
                      ? resourceTypeLabel(r.kind)
                      : label(r.kind)}
                  </span>
                )}
                {r.state !== "published" && <span>{label(r.state)}</span>}
                {r.status && <span>{label(r.status)}</span>}
              </div>
              <PageHead
                title={r.title}
                body={r.summary}
                actions={
                  own ? (
                    <Link
                      className="button subtle"
                      to={`/workspace/editor/${kind}/${r.id}${!isDemoMode ? `?returnTo=${encodeURIComponent(recordPath(kind, r.id))}` : ""}`}
                    >
                      Edit
                    </Link>
                  ) : undefined
                }
              />
              {kind === "resources" && (
                <div className="actions">
                  <button
                    className="button subtle"
                    disabled={task.pending}
                    onClick={() => {
                      if (!person) {
                        navigate(
                          `/sign-in?next=${encodeURIComponent(`/learning/${id}`)}`,
                        );
                        return;
                      }
                      void task.run(async () => {
                        await workspaceServices.saveResource(
                          id,
                          !savedResources.data?.some((s) => s.id === id),
                        );
                        await savedResources.refresh();
                      });
                    }}
                  >
                    {savedResources.data?.some((s) => s.id === id)
                      ? "Remove from Saved"
                      : "Save Resource"}
                  </button>
                </div>
              )}
              {kind === "sessions" && own && (
                <Link
                  className="text-link"
                  to={`/workspace/editor/sponsorships/new?sessionId=${id}&returnTo=${encodeURIComponent(`/learning/sessions/${id}`)}`}
                >
                  Propose a Sponsorship
                </Link>
              )}
              <div className="resource-byline">
                {r.authorKind === "foundry" ? (
                  <strong>Foundry</strong>
                ) : author ? (
                  <Link to={`/people/${author.id}`}>
                    <Avatar person={author} size="small" />
                    {author.name}
                  </Link>
                ) : (
                  <span>Member</span>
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
            <div
              className={`resource-layout${!isDemoMode && kind === "resources" && r.accessGranted ? " live-readable-resource" : ""}`}
            >
              <article className="resource-body content-stack">
                <CommunityBody
                  kind={kind}
                  record={r}
                  own={own}
                  administrator={administrator}
                  open={open}
                  act={act}
                  pending={task.pending}
                  task={task}
                />
                <ErrorBox error={task.error} />
              </article>
              <aside className="resource-aside">
                <section className="panel form-stack">
                  {kind === "resources" ? (
                    <>
                      <p className="eyebrow">{resourceFormatLabel(r.format)}</p>
                      <h2>
                        {r.access === "free"
                          ? "Free"
                          : r.plusIncluded
                            ? `${r.price.amount > 0 ? dollars(r.price.amount) + " · " : ""}Included With Plus`
                            : dollars(r.price.amount)}
                      </h2>
                      <div className="tags">
                        <span>{label(r.difficulty)}</span>
                        {r.tools.map((t: string) => (
                          <span key={t}>{t}</span>
                        ))}
                      </div>
                      {r.kind === "screening" && r.accessGranted && (
                        <Link
                          className="button subtle"
                          to={
                            isDemoMode
                              ? "/workspace/creator?tab=rolePlans"
                              : `/workspace/editor/rolePlans/new?templateId=${r.id}&returnTo=${encodeURIComponent(`/learning/${r.id}`)}`
                          }
                        >
                          Use in Recruitment
                          <ArrowRight size={16} />
                        </Link>
                      )}
                      {r.plusIncluded && !account.data?.entitlements.plus && (
                        <Link className="text-link" to="/pricing">
                          Plus Plans
                          <ArrowRight size={15} />
                        </Link>
                      )}
                    </>
                  ) : kind === "products" ? (
                    <>
                      <p className="eyebrow">Digital Product</p>
                      <h2>{dollars(r.price.amount)}</h2>
                      <PurchaseButton
                        kind="product"
                        targetId={id}
                        title="Review Product Purchase"
                      />
                    </>
                  ) : (
                    <>
                      <p className="eyebrow">{label(kind)}</p>
                      <p>
                        <DateLabel value={r.createdAt} />
                      </p>
                    </>
                  )}
                  {own && (
                    <div className="record-management">
                      <Link
                        className="text-link"
                        to={`/workspace/editor/${kind}/${id}`}
                      >
                        Edit
                      </Link>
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
                        <button
                          className="button subtle"
                          onClick={() => open("withdraw")}
                        >
                          Withdraw Listing
                        </button>
                      )}
                      {["resources", "products"].includes(kind) &&
                        r.reviewState !== "approved" && (
                          <button
                            className="button subtle"
                            disabled={task.pending}
                            onClick={() =>
                              void task.run(() => act("submit-review"))
                            }
                          >
                            Submit for Publication Review
                          </button>
                        )}
                      {administrator && r.reviewState === "pending" && (
                        <button
                          className="button subtle"
                          disabled={task.pending}
                          onClick={() => void task.run(() => act("approve"))}
                        >
                          Approve for Publication
                        </button>
                      )}
                      {administrator && r.reviewState === "pending" && (
                        <button
                          className="text-link"
                          onClick={() => open("reject")}
                        >
                          Return With Feedback
                        </button>
                      )}
                      {administrator && kind === "partners" && !r.confirmed && (
                        <button
                          className="button subtle"
                          onClick={() => open("confirm-offer")}
                        >
                          Confirm Tool Listing
                        </button>
                      )}
                    </div>
                  )}
                  {person && (
                    <button
                      className="text-link small"
                      onClick={() => open("report")}
                    >
                      Report This Listing
                    </button>
                  )}
                </section>
              </aside>
            </div>
          </>
        )}
      </DataState>
      {dialog && (
        <Modal
          title={
            {
              confirm: "Confirm Contribution",
              correct: "Suggest a Correction",
              respond: "Write a Response",
              resolve: "Resolve Request",
              invite: "Invite a Crew Member",
              transfer: "Transfer Crew Ownership",
              deliver: "Submit Delivery",
              report: "Report Listing",
              "confirm-offer": "Confirm Tool Listing",
            }[dialog] || label(dialog)
          }
          onClose={() => setDialog(undefined)}
        >
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void task.run(async () => {
                await act(dialog, {
                  text,
                  url,
                  resourceIds: selected,
                  personId,
                });
                setDialog(undefined);
              });
            }}
          >
            {["invite", "transfer"].includes(dialog) && (
              <Field label="Person" required>
                <select
                  required
                  value={personId}
                  onChange={(e) => setPersonId(e.target.value)}
                >
                  <option value="">Choose a Person</option>
                  {app.profiles
                    .filter((p) => p.id !== person?.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </Field>
            )}
            {dialog === "invite" && <IntroductionCost state={introduction} />}
            {(![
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
              "confirm-offer",
              "withdraw",
              "agree",
              "cancel",
            ].includes(dialog) ||
              (dialog === "submit" && kind === "sessions")) && (
              <Field
                label={dialog === "deliver" ? "Delivery Notes" : "Note"}
                required
              >
                <textarea
                  minLength={10}
                  required
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  rows={5}
                />
              </Field>
            )}
            {(dialog === "deliver" ||
              (dialog === "submit" && kind === "sessions")) && (
              <Field label="Work Link">
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              </Field>
            )}
            {dialog === "respond" &&
              ["reviews", "submissions"].includes(kind) && (
                <MultiSelect
                  label="Suggested Resources"
                  options={(resources.data?.items || [])
                    .filter((r) => r.state === "published")
                    .map((r) => ({ value: r.id, label: r.title }))}
                  value={selected}
                  onChange={setSelected}
                  searchable
                />
              )}
            {dialog === "publish-portfolio" && (
              <p>
                This adds the selected work to your public profile portfolio.
              </p>
            )}
            {dialog === "withdraw" && (
              <p>
                The listing stops accepting new purchases or participation.
                Existing purchased access is preserved.
              </p>
            )}
            <ErrorBox error={task.error} />
            <button
              className="button"
              disabled={
                task.pending ||
                (dialog === "invite" && !introductionAllowed(introduction))
              }
            >
              {task.pending ? <Pending /> : "Confirm"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
