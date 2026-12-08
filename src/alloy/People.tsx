import { useEffect, useId, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Link } from "../components/ApplicationNavigation";
import {
  ArrowLeft,
  ArrowUpRight,
  ChatCircle,
  MagnifyingGlass,
  Pulse,
  UserPlus,
  UsersThree,
  X
} from "@/components/icons";
import { usePerson } from "../app/state";
import { alloyApi, type Person } from "./api";
import { homeApi, type HomeProfile } from "./homeApi";
import { personMessageDestination } from "./conversations";
import { InboxShell } from "./ConversationDirectory";
import { useAction, useAlloy, useResource } from "./state";
import { Avatar, ErrorNotice, Loading } from "./ui";
import { useAlloyBreadcrumbs } from "./PageContext";
import { profilePath } from "../domain/profile-path";
import "./people.css";

function CollaboratorQuickCard({
  person,
  actorId,
  conversations,
  onBack
}: {
  person: Person;
  actorId: string;
  conversations: NonNullable<ReturnType<typeof useAlloy>["home"]>["conversations"];
  onBack: () => void;
}) {
  const [pulseProfile, setPulseProfile] = useState<HomeProfile | null>(null);
  const [following, setFollowing] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [followError, setFollowError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setPulseProfile(null);
    setFollowing(false);
    setFollowError("");
    void homeApi
      .person(person.id, controller.signal)
      .then(profile => {
        if (!controller.signal.aborted) {
          setPulseProfile(profile);
          setFollowing(profile.viewerFollows);
        }
      })
      .catch(() => {
        // Optional social summary; directory identity still renders cleanly.
      });
    return () => controller.abort();
  }, [person.id]);

  async function toggleFollow() {
    if (followBusy || person.id === actorId) return;
    const next = !following;
    setFollowing(next);
    setFollowBusy(true);
    setFollowError("");
    try {
      const result = await homeApi.follow(person.id, next);
      setFollowing(result.on);
      setPulseProfile(current =>
        current
          ? {
              ...current,
              viewerFollows: result.on,
              followers: Math.max(0, current.followers + (result.on ? 1 : -1))
            }
          : current
      );
    } catch (cause) {
      setFollowing(!next);
      setFollowError(cause instanceof Error ? cause.message : "Could not update follow status.");
    } finally {
      setFollowBusy(false);
    }
  }

  return (
    <div className="alloy-inbox-detail-card-wrap">
      <button type="button" className="alloy-inbox-mobile-back" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to People
      </button>
      <article className="alloy-inbox-detail-card alloy-person-card">
        <div className="alloy-person-card-head">
          <Avatar person={person} initials />
          <div className="alloy-person-card-identity">
            <div className="alloy-person-card-name-row">
              <h2>{person.name}</h2>
              {person.demo && <span className="alloy-status">Sample</span>}
            </div>
            {(person.handle || person.role) && (
              <p className="alloy-person-card-meta">
                {person.handle && `@${person.handle}`}
                {person.handle && person.role && " · "}
                {person.role}
              </p>
            )}
          </div>
        </div>

        {pulseProfile?.person.headline && (
          <p className="alloy-person-card-headline">{pulseProfile.person.headline}</p>
        )}

        {pulseProfile && (
          <div className="alloy-person-card-stats">
            <span>
              <strong>{pulseProfile.followers}</strong> Followers
            </span>
            <span>
              <strong>{pulseProfile.following}</strong> Following
            </span>
          </div>
        )}

        <ErrorNotice error={followError} />

        <div className="alloy-person-card-actions">
          <Link
            className="alloy-primary"
            to={personMessageDestination(person.id, actorId, conversations)}
          >
            <ChatCircle size={16} aria-hidden="true" />
            Start Message
          </Link>
          {person.id !== actorId && (
            <button
              type="button"
              className="alloy-secondary"
              aria-pressed={following}
              disabled={followBusy}
              onClick={() => void toggleFollow()}
            >
              <UserPlus size={16} aria-hidden="true" />
              {following ? "Following on Pulse" : "Follow on Pulse"}
            </button>
          )}
          <Link
            className="alloy-secondary"
            to={profilePath(person)}
            target="_blank"
            rel="noopener noreferrer"
          >
            View Foundry Profile
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>

        <div className="alloy-person-card-foot">
          <Link className="alloy-text-action" to={`/alloy/people/${encodeURIComponent(person.id)}`}>
            <Pulse size={15} aria-hidden="true" />
            View Pulse Posts
          </Link>
        </div>
      </article>
    </div>
  );
}

export function PeopleDirectory() {
  const actor = usePerson()!,
    { home } = useAlloy();
  useAlloyBreadcrumbs([]);
  const [params, setParams] = useSearchParams(),
    query = (params.get("q") || "").trim().slice(0, 200);
  const [input, setInput] = useState(query);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const searchId = useId();

  useEffect(() => setInput(query), [query]);

  const results = useResource(
    signal => alloyApi.directory(query, undefined, signal),
    `alloy-directory:${actor.id}:${query}`,
    { searchOnly: true }
  );
  const paging = useAction();
  const people = (results.data?.people || []).filter(
    person => !person.service && person.kind !== "bot"
  );
  const nextCursor = results.data?.next;

  const selectedPerson =
    people.find(person => person.id === selectedId) || people[0] || undefined;

  const masterBody = (
    <>
      <form
        role="search"
        aria-label="People directory"
        className="alloy-inbox-filter"
        onSubmit={event => {
          event.preventDefault();
          const q = input.trim();
          setParams(q ? { q } : {});
        }}
      >
        <label className="sr-only" htmlFor={searchId}>
          Search people by name or handle
        </label>
        <div className="alloy-inbox-filter-field">
          <MagnifyingGlass size={15} aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            value={input}
            maxLength={200}
            placeholder="Search people or handles…"
            onChange={event => setInput(event.target.value)}
          />
          {(input || query) && (
            <button
              className="alloy-inbox-filter-clear"
              type="button"
              aria-label="Clear Search"
              onClick={() => {
                setInput("");
                setParams({});
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </form>
      <div className="alloy-inbox-master-list">
        <ErrorNotice error={results.error} retry={() => void results.refresh()} />
        {results.loading && <Loading label={query ? "Searching people…" : "Loading people…"} />}
        {results.loaded && people.length > 0 && (
          <p className="alloy-people-master-status" role="status">
            {query ? `Results for "${query}"` : `${people.length} people`}
            {results.refreshing ? " · Updating…" : ""}
          </p>
        )}
        {people.map(person => {
          const active = selectedPerson?.id === person.id;
          return (
            <button
              key={person.id}
              type="button"
              className="alloy-inbox-row"
              aria-selected={active}
              onClick={() => {
                setSelectedId(person.id);
                setMobileDetailOpen(true);
              }}
            >
              <Avatar person={person} small initials />
              <span className="alloy-inbox-row-copy">
                <span className="alloy-inbox-row-top">
                  <span className="alloy-inbox-row-title">{person.name}</span>
                  {person.demo && <span className="alloy-status">Sample</span>}
                </span>
                {(person.role || person.handle) && (
                  <span className="alloy-inbox-row-preview">
                    {person.handle && `@${person.handle}`}
                    {person.handle && person.role && " · "}
                    {person.role}
                  </span>
                )}
              </span>
            </button>
          );
        })}
        {results.loaded && !people.length && !results.error && (
          <p className="alloy-inbox-master-empty">
            {query
              ? "No people match this search. Try another name or handle."
              : "No people are available right now."}
          </p>
        )}
        <ErrorNotice error={paging.error} />
        {nextCursor && (
          <button
            className="alloy-secondary alloy-inbox-master-more"
            type="button"
            disabled={paging.pending}
            onClick={() =>
              void paging.run(() =>
                results.loadMore(
                  signal => alloyApi.directory(query, nextCursor, signal),
                  (previous, page) => ({
                    ...page,
                    people: [
                      ...new Map(
                        [...(previous?.people || []), ...page.people].map(person => [
                          person.id,
                          person
                        ])
                      ).values()
                    ]
                  })
                )
              )
            }
          >
            {paging.pending ? "Loading More…" : "Load More People"}
          </button>
        )}
      </div>
    </>
  );

  return (
    <InboxShell
      activeTab="people"
      detailOpen={mobileDetailOpen && !!selectedPerson}
      masterBody={masterBody}
    >
      {selectedPerson ? (
        <CollaboratorQuickCard
          person={selectedPerson}
          actorId={actor.id}
          conversations={home?.conversations || []}
          onBack={() => setMobileDetailOpen(false)}
        />
      ) : (
        <div className="alloy-inbox-detail-empty">
          <UsersThree size={28} aria-hidden="true" />
          <h2>{query ? "No Matching People" : "Find Collaborators"}</h2>
          <p>
            {query
              ? "Try another name or handle, or clear your search to browse."
              : "Select a person from the directory to start a message, follow them on Pulse, or open their Foundry profile."}
          </p>
        </div>
      )}
    </InboxShell>
  );
}
