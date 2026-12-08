import { useCallback, useEffect, useId, useState, type ReactNode } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { ArrowRight, GameController, MagnifyingGlass, X } from "@/components/icons";
import { Link, useNavigate } from "../components/ApplicationNavigation";
import { ResponsiveMedia } from "../components/ResponsiveMedia";
import { PackageXRayBadge, ProoflineBadge } from "../components/BrandMarks";
import { useApp } from "../app/state";
import { authenticationPath } from "../domain/application";
import { glintUrl } from "../domain/origins";
import { pulseIsLive, pulseLabel } from "../domain/project-pulse";
import { Avatar, ErrorNotice } from "./ui";
import { errorText } from "./state";
import { homeApi, type HomeRail, type RailBuilder } from "./homeApi";
import { useOptimisticToggle } from "./homeToggle";
import { useProductImpression } from "../app/impressions";
import { feedPath, isFeedPath, personPath } from "./HomePosts";

/** Search for Pulse. It narrows the feed it is on, or opens the feed from a post or profile. */
export function HomeSearch({
  className = "",
  autoFocus = false,
  onDone
}: {
  className?: string;
  autoFocus?: boolean;
  onDone?: () => void;
}) {
  const [params] = useSearchParams();
  const location = useLocation(),
    navigate = useNavigate();
  const active = params.get("q") || "";
  const [value, setValue] = useState(active);
  useEffect(() => setValue(active), [active]);
  const search = (q: string) => {
    // The feed keeps its tab and tag; Activity and Bookmarks are not searched, so they give way.
    const next = new URLSearchParams(isFeedPath(location.pathname) ? params : undefined);
    if (["activity", "bookmarks"].includes(next.get("tab") || "")) next.delete("tab");
    if (q) next.set("q", q);
    else next.delete("q");
    navigate(feedPath(next));
  };
  return (
    <form
      role="search"
      className={`alloy-home-search${className ? ` ${className}` : ""}`}
      onSubmit={event => {
        event.preventDefault();
        search(value.trim());
        onDone?.();
      }}
    >
      <MagnifyingGlass size={18} aria-hidden="true" />
      <input
        type="search"
        aria-label="Search Pulse"
        placeholder="Search Pulse"
        enterKeyHint="search"
        maxLength={100}
        autoFocus={autoFocus}
        value={value}
        onChange={event => setValue(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Escape") onDone?.();
        }}
      />
      {(value || onDone) && (
        <button
          type="button"
          aria-label={value ? "Clear Search" : "Close Search"}
          onClick={() => {
            if (value) {
              setValue("");
              if (active) search("");
            } else {
              onDone?.();
            }
          }}
        >
          <X size={14} weight="bold" />
        </button>
      )}
    </form>
  );
}

/** Follow and Following, changed on the tap and saved in the background. */
export function FollowButton({
  personId,
  name,
  following,
  onFollow
}: {
  personId: string;
  name: string;
  following: boolean;
  onFollow: (on: boolean) => void;
}) {
  const { data } = useApp(),
    location = useLocation();
  const follow = useOptimisticToggle(following, on => homeApi.follow(personId, on), onFollow);
  if (!data.session.profileId)
    return (
      <Link
        className="alloy-home-follow"
        to={authenticationPath("/sign-in", "alloy", location.pathname + location.search)}
      >
        Follow
      </Link>
    );
  return (
    <>
      <button
        type="button"
        className={`alloy-home-follow${following ? " is-following" : ""}`}
        aria-pressed={following}
        aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
        onClick={follow.toggle}
      >
        <span className="alloy-home-follow-state">{following ? "Following" : "Follow"}</span>
        {following && <span className="alloy-home-follow-undo">Unfollow</span>}
      </button>
      {follow.error && (
        <p className="alloy-home-follow-error" role="alert">
          {follow.error}
        </p>
      )}
    </>
  );
}

/** The rail is read once a minute at most; moving between the feed, posts and profiles reuses it. */
let railMemory: { viewer: string; at: number; rail: HomeRail } | undefined;
const RAIL_FRESH = 60_000;
function useRail(viewer: string) {
  const cached = () =>
    railMemory && railMemory.viewer === viewer && Date.now() - railMemory.at < RAIL_FRESH
      ? railMemory.rail
      : undefined;
  const [rail, setRail] = useState(cached);
  const [error, setError] = useState("");
  const load = useCallback(
    async (signal?: AbortSignal) => {
      setError("");
      try {
        const value = await homeApi.rail(signal);
        railMemory = { viewer, at: Date.now(), rail: value };
        setRail(value);
      } catch (cause) {
        if (!signal?.aborted) setError(errorText(cause));
      }
    },
    [viewer]
  );
  useEffect(() => {
    const fresh =
      railMemory && railMemory.viewer === viewer && Date.now() - railMemory.at < RAIL_FRESH;
    if (fresh) {
      setRail(railMemory!.rail);
      return;
    }
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [viewer, load]);
  const followed = (personId: string, on: boolean) =>
    setRail(current => {
      if (!current) return current;
      const next = {
        ...current,
        builders: current.builders.map(person =>
          person.id === personId ? { ...person, following: on } : person
        )
      };
      if (railMemory?.viewer === viewer) railMemory = { ...railMemory, rail: next };
      return next;
    });
  return { rail, error, retry: () => void load(), followed };
}

/** A rail product row; seeing it is a discovery impression. */
function RailProductLink({ to, productId, children }: { to: string; productId: string; children: ReactNode }) {
  const seen = useProductImpression(productId);
  return (
    <Link ref={seen} className="alloy-home-rail-item" to={to}>
      {children}
    </Link>
  );
}

function RailSection({
  title,
  children,
  more
}: {
  title: string;
  children: ReactNode;
  more?: { to: string; label: string };
}) {
  const id = useId();
  return (
    <section className="alloy-home-rail-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
      {more && (
        <Link className="alloy-home-rail-more" to={more.to}>
          {more.label} <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
    </section>
  );
}

function Builder({ person, onFollow }: { person: RailBuilder; onFollow: (on: boolean) => void }) {
  return (
    <li className="alloy-home-rail-builder">
      <Link className="alloy-home-rail-person" to={personPath(person.id)}>
        <Avatar person={person} initials />
        <span className="alloy-home-rail-copy">
          <strong>
            <span>{person.name}</span>
            {person.prooflineEarned && (
              <ProoflineBadge size="small" iconSize={15} />
            )}
          </strong>
          {person.handle && <small>@{person.handle}</small>}
        </span>
      </Link>
      <FollowButton
        personId={person.id}
        name={person.name}
        following={person.following}
        onFollow={onFollow}
      />
    </li>
  );
}

function GlintDestination({
  href,
  className,
  children
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  if (/^https?:\/\//i.test(href)) {
    return (
      <a className={className} href={href}>
        {children}
      </a>
    );
  }
  return (
    <Link className={className} to={href}>
      {children}
    </Link>
  );
}

/** Social and Foundry/Glint discovery beside the Pulse stream on wide screens. Empty sections stay hidden. */
export function HomeRightRail() {
  const { data } = useApp();
  const { rail, error, retry, followed } = useRail(data.session.profileId || "");
  const glintHome = glintUrl("/");
  return (
    <aside className="alloy-home-rail" aria-label="Foundry and Glint discovery">
      <ErrorNotice error={error} retry={retry} />
      {!!rail?.builders.length && (
        <RailSection title="Builders to Follow">
          <ul className="alloy-home-rail-list">
            {rail.builders.map(person => (
              <Builder key={person.id} person={person} onFollow={on => followed(person.id, on)} />
            ))}
          </ul>
        </RailSection>
      )}
      {!!rail?.projects.length && (
        <RailSection title="Active Foundry Projects" more={{ to: "/projects", label: "Browse All" }}>
          <ul className="alloy-home-rail-list">
            {rail.projects.map(project => {
              // The rail keeps to the activity itself; the project page has the details.
              const pulse = pulseLabel(
                project.pulse && { ...project.pulse, tasksClosedLast7d: 0 }
              );
              return (
                <li key={project.id}>
                  <Link className="alloy-home-rail-item" to={project.href}>
                    <span className="alloy-home-rail-copy">
                      <strong>{project.name}</strong>
                      <small>
                        {pulse && (
                          <span
                            className={`alloy-home-pulse${pulseIsLive(project.pulse) ? " is-live" : ""}`}
                          >
                            {pulse}
                          </span>
                        )}
                        {project.openRoles > 0 && (
                          <span>
                            {project.openRoles}{" "}
                            {project.openRoles === 1 ? "Open Role" : "Open Roles"}
                          </span>
                        )}
                      </small>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </RailSection>
      )}
      {!!rail?.marketplace.length && (
        <RailSection title="Fresh on Marketplace" more={{ to: "/marketplace", label: "Browse All" }}>
          <ul className="alloy-home-rail-list">
            {rail.marketplace.map(item => (
              <li key={item.id}>
                <RailProductLink to={item.href} productId={item.id}>
                  {item.thumbnailMediaId ? (
                    <ResponsiveMedia
                      className="alloy-home-rail-thumb"
                      mediaId={item.thumbnailMediaId}
                      alt=""
                      imageWidth={128}
                      sizes="40px"
                      loading="lazy"
                      retryable={false}
                      fallback={<span className="alloy-home-rail-thumb" aria-hidden="true" />}
                    />
                  ) : (
                    <span className="alloy-home-rail-thumb" aria-hidden="true" />
                  )}
                  <span className="alloy-home-rail-copy">
                    <strong>{item.title}</strong>
                    <small>{[item.ownerName, item.priceLabel].filter(Boolean).join(" · ")}</small>
                  </span>
                  {item.hasXRay && (
                    <PackageXRayBadge size="small" iconSize={16} />
                  )}
                </RailProductLink>
              </li>
            ))}
          </ul>
        </RailSection>
      )}
      {!!rail?.glint?.length && (
        <RailSection title="Playable on Glint">
          <ul className="alloy-home-rail-list">
            {rail.glint.map(game => {
              const target = /^https?:\/\//i.test(game.href)
                ? game.href
                : game.href.startsWith("/glint")
                  ? game.href
                  : glintUrl(game.href.startsWith("/") ? game.href : `/games/${encodeURIComponent(game.slug || game.id)}`);
              return (
                <li key={game.id}>
                  <GlintDestination className="alloy-home-rail-item" href={target}>
                    {game.thumbnailMediaId ? (
                      <ResponsiveMedia
                        className="alloy-home-rail-thumb"
                        mediaId={game.thumbnailMediaId}
                        alt=""
                        imageWidth={128}
                        sizes="40px"
                        loading="lazy"
                        retryable={false}
                        fallback={
                          <span className="alloy-home-rail-thumb alloy-home-rail-thumb-icon" aria-hidden="true">
                            <GameController size={18} />
                          </span>
                        }
                      />
                    ) : (
                      <span className="alloy-home-rail-thumb alloy-home-rail-thumb-icon" aria-hidden="true">
                        <GameController size={18} />
                      </span>
                    )}
                    <span className="alloy-home-rail-copy">
                      <strong>{game.title}</strong>
                      <small>
                        {[game.genreLabel || game.authorName, game.priceLabel].filter(Boolean).join(" · ") || "Play on Glint"}
                      </small>
                    </span>
                  </GlintDestination>
                </li>
              );
            })}
          </ul>
          <GlintDestination className="alloy-home-rail-more" href={glintHome}>
            Explore Glint <ArrowRight size={14} aria-hidden="true" />
          </GlintDestination>
        </RailSection>
      )}
      <nav className="alloy-home-rail-links" aria-label="Foundry and Glint">
        <Link to="/marketplace">Marketplace</Link>
        <Link to="/projects">Projects</Link>
        <Link to="/learning">Courses</Link>
        <GlintDestination href={glintHome}>Glint</GlintDestination>
        <Link to="/help/foundry/security-and-trust">Security &amp; Trust</Link>
      </nav>
    </aside>
  );
}
