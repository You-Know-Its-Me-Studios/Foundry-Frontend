import { useRecruitment } from "./useRecruitment";
import { PageNavigation } from "./PageNavigation";
import { ScopedData, useRouteData } from "../app/data";
import { openAlloyConversation } from "../alloy/navigation";
import { useEffect, useState } from "react";
import { isDemoMode } from "../services/api";
import { useLocation, useSearchParams } from "react-router-dom";
import { Link } from "./ApplicationNavigation";
import { useApp, usePerson, useTask } from "../app/state";
import type { Project } from "../domain/models";
import { enumLabel } from "../domain/labels";
import { Badge, Empty, ErrorBox, Field, Modal, Pending } from "./ui";
import { SectionLoader } from "./loading/Loaders";

export function InterestAction({
  project,
  autoOpen = true
}: {
  project: Project;
  autoOpen?: boolean;
}) {
  const { services } = useApp(),
    person = usePerson(),
    task = useTask();
  const [params] = useSearchParams();
  const [open, setOpen] = useState(autoOpen && !!person && params.get("interest") === "1");
  const [message, setMessage] = useState("");
  const location = useLocation(),
    availability = useRecruitment(project);
  const wantsInterest = params.get("interest") === "1";
  useEffect(() => {
    if (autoOpen && wantsInterest && person?.id) setOpen(true);
  }, [autoOpen, wantsInterest, person?.id]);
  const returnQuery = new URLSearchParams(location.search);
  returnQuery.set("interest", "1");
  const returnTo = `${location.pathname}?${returnQuery}${location.hash}`;
  if (availability.state === "interest-sent")
    return (
      <Link className="button subtle" to={availability.href!}>
        View Your Interest
      </Link>
    );
  if (availability.state === "verify")
    return (
      <Link className="button subtle" to={`/verify-email?next=${encodeURIComponent(returnTo)}`}>
        Verify Email to Send Interest
      </Link>
    );
  if (availability.state !== "interest") return null;
  if (!person)
    return (
      <Link className="button" to={`/sign-in?next=${encodeURIComponent(returnTo)}`}>
        Sign In to Express Interest
      </Link>
    );
  return (
    <>
      <button className="button" onClick={() => setOpen(true)}>
        Express Interest
      </button>
      {open && (
        <Modal title="Express Interest" onClose={() => setOpen(false)}>
          <form
            className="form-stack"
            onSubmit={e => {
              e.preventDefault();
              void task.run(async () => {
                await services.recruitment.expressInterest({
                  projectId: project.id,
                  message
                });
                setOpen(false);
              }, "Interest sent.");
            }}
          >
            <Field
              label="Your Interest Message"
              required
              hint="Describe a contribution you could make. At least 30 characters."
            >
              <textarea
                value={message}
                rows={5}
                minLength={30}
                required
                onChange={e => setMessage(e.target.value)}
              />
            </Field>
            <ErrorBox error={task.error} />
            <p className="small muted">
              Interest messages are free. Project bids are not open in this recruitment state.
            </p>
            <button className="button" disabled={task.pending}>
              {task.pending ? <Pending /> : "Express Interest"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
export function InterestList(props: { projectId?: string; direction?: string }) {
  const [page, setPage] = useState(1);
  if (props.projectId)
    return (
      <ScopedData
        scope="recruitment"
        query={{
          collection: "expressionsOfInterest",
          projectId: props.projectId,
          direction: props.direction || "all",
          page,
          pageSize: 20
        }}
        wait
      >
        <InterestListBody {...props} onPage={setPage} />
      </ScopedData>
    );
  return <InterestListBody {...props} />;
}
function InterestListBody({
  projectId,
  direction = "all",
  onPage
}: {
  projectId?: string;
  direction?: string;
  onPage?: (page: number) => void;
}) {
  const state = useRouteData();
  const { data, services } = useApp(),
    person = usePerson()!,
    task = useTask();
  const items = data.expressionsOfInterest.filter(
    e =>
      (!projectId || e.projectId === projectId) &&
      (direction === "all" ||
        (direction === "outgoing" ? e.personId === person.id : e.personId !== person.id))
  );
  if (state.loading) return <SectionLoader label="Loading Expressions of Interest…" />;
  if (state.error && !items.length)
    return (
      <>
        <ErrorBox error={state.error} />
        <button type="button" className="button subtle" onClick={() => void state.refresh()}>
          Retry Expressions of Interest
        </button>
      </>
    );
  if (!items.length)
    return (
      <Empty
        title="No Interest Messages Yet"
        body="Free interest messages to interest-only projects will appear here."
        action={
          !isDemoMode ? (
            <Link className="button" to="/projects?recruitments=interest">
              Explore Projects Open to Interest
            </Link>
          ) : undefined
        }
      />
    );
  return (
    <div className="interest-list">
      <ErrorBox error={state.error} />
      <ErrorBox error={task.error} />
      {items.map(e => {
        const p = data.projects.find(p => p.id === e.projectId),
          author = data.profiles.find(p => p.id === e.personId),
          owner = p?.ownerId === person.id;
        return (
          <article className="panel" key={e.id}>
            <div className="section-heading">
              <div>
                <Link to={`/projects/${e.projectId}`}>{p?.name || "Unavailable Project"}</Link>
                <h3>{author?.name || "Private Profile"}</h3>
              </div>
              <Badge>{enumLabel(e.status)}</Badge>
            </div>
            <p>{e.message}</p>
            <div className="actions">
              {owner && (
                <Link className="button subtle" to={`/people/${e.personId}`}>
                  View Profile
                </Link>
              )}
              {owner && e.status !== "withdrawn" && (
                <button
                  aria-label="Open Conversation in Alloy (Opens in a New Tab)"
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(async () => {
                      await openAlloyConversation(() =>
                        services.messaging.start(e.projectId, e.personId)
                      );
                    })
                  }
                >
                  Begin Conversation
                </button>
              )}
              {owner && e.status === "submitted" && (
                <button
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(() => services.recruitment.reviewInterest(e.id, "reviewed"))
                  }
                >
                  Mark Reviewed
                </button>
              )}
              {!owner && e.status !== "withdrawn" && (
                <button
                  className="button subtle"
                  disabled={task.pending}
                  onClick={() =>
                    void task.run(() => services.recruitment.reviewInterest(e.id, "withdrawn"))
                  }
                >
                  Withdraw Interest
                </button>
              )}
            </div>
          </article>
        );
      })}
      {onPage && state.pages.expressionsOfInterest && (
        <PageNavigation
          {...state.pages.expressionsOfInterest}
          pending={state.loading}
          onPage={onPage}
        />
      )}
    </div>
  );
}
