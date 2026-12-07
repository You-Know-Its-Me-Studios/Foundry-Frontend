import { useEffect, useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { Link } from "../components/ApplicationNavigation";
import { Badge, DateLabel, ErrorBox, Field } from "../components/ui";
import { usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { authenticationPath } from "../domain/application";
import { glintPath, glintUrl, isGlintPage } from "../domain/origins";
import "../styles/toolkit-primitives.css";

type JamSummary = {
  id: string;
  slug: string;
  title: string;
  theme: string;
  description: string;
  accentColor: string;
  startsAt: string;
  submissionsCloseAt: string;
  votingClosesAt: string;
  badgeTitle: string;
  submissionCount?: number;
};

type JamDetail = {
  jam: JamSummary;
  host: { id: string; name: string; handle: string } | null;
  submissions: {
    id: string;
    gameId: string;
    gameTitle: string;
    gameSlug: string;
    authorName: string;
    pitch: string;
    voteCount: number;
    averageScore: number;
  }[];
};

type OwnedGlintGame = {
  id: string;
  title: string;
  slug: string;
  state: string;
};

export function GlintJamsPage() {
  const { slug } = useParams();
  const location = useLocation();
  const person = usePerson();
  const task = useTask();
  const registerUrl = authenticationPath(
    isGlintPage(location.pathname) ? glintPath("/register") : "/register",
    "foundry",
    location.pathname + location.search
  );
  const [list, setList] = useState<JamSummary[]>([]);
  const [detail, setDetail] = useState<JamDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [ownedGames, setOwnedGames] = useState<OwnedGlintGame[]>([]);
  const [gameId, setGameId] = useState("");
  const [pitch, setPitch] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    setLoading(true);
    setNotFound(false);
    try {
      if (slug) {
        const res = await request<JamDetail>(`/glint/jams/${encodeURIComponent(slug)}`);
        setDetail(res);
      } else {
        const res = await request<{ items: JamSummary[] }>("/glint/jams");
        setList(res.items || []);
      }
    } catch {
      if (slug) setNotFound(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [slug]);

  useEffect(() => {
    if (!person || !slug) return;
    request<{ games: OwnedGlintGame[] }>("/member-tools/toolkit-context")
      .then(ctx => {
        const published = (ctx.games || []).filter(g => g.state === "published");
        const candidates = published.length ? published : ctx.games || [];
        setOwnedGames(candidates);
        if (candidates.length && !gameId) setGameId(candidates[0].id);
      })
      .catch(() => undefined);
  }, [person, slug]);

  if (slug && notFound) {
    return (
      <PageFrame>
        <section className="toolkit-card" style={{ maxWidth: 560, margin: "40px auto" }}>
          <h1 style={{ margin: 0 }}>Game Jam Not Found</h1>
          <p className="muted" style={{ margin: 0 }}>
            This game jam link may have expired or been mistyped.
          </p>
          <div className="toolkit-actions">
            <Link className="button subtle small" to={glintPath("/jams")}>
              Browse All Game Jams
            </Link>
          </div>
        </section>
      </PageFrame>
    );
  }

  if (slug && detail) {
    const accent = /^#[0-9a-fA-F]{6}$/.test(detail.jam.accentColor || "")
      ? detail.jam.accentColor
      : "var(--accent)";
    return (
      <PageFrame>
        <div className="studio-toolkit-root">
          <BrowseHeader
            title={detail.jam.title}
            body={`Theme: ${detail.jam.theme} · Participant Badge: ${detail.jam.badgeTitle}`}
            actions={
              <Link className="button subtle small" to={glintPath("/jams")}>
                All Game Jams
              </Link>
            }
          />
          <section
            className="toolkit-card"
            style={{ padding: 0, overflow: "hidden", gap: 0 }}
          >
            <div style={{ height: 3, background: accent }} aria-hidden="true" />
            <div style={{ padding: "20px 22px", display: "grid", gap: 16 }}>
              <p style={{ margin: 0, lineHeight: 1.55 }}>{detail.jam.description}</p>
            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13.5 }} className="muted">
              <span>
                Starts: <DateLabel value={detail.jam.startsAt} />
              </span>
              <span>
                Submissions close: <DateLabel value={detail.jam.submissionsCloseAt} />
              </span>
              <span>
                Voting closes: <DateLabel value={detail.jam.votingClosesAt} />
              </span>
              {detail.host && <span>Hosted by {detail.host.name}</span>}
            </div>

            {person ? (
              <div className="toolkit-divider">
                <strong style={{ fontSize: 15 }}>Submit Your Browser Game</strong>
                {ownedGames.length === 0 ? (
                  <div className="toolkit-empty">
                    <p>
                      You don&apos;t have a published Glint browser game yet. Publish one in Glint
                      Studio to enter this jam and earn the <strong>{detail.jam.badgeTitle}</strong>{" "}
                      badge.
                    </p>
                    <a className="button subtle small" href={glintUrl("/studio")}>
                      Open Glint Studio
                    </a>
                  </div>
                ) : (
                  <form
                    className="toolkit-stack"
                    style={{ gap: 12 }}
                    onSubmit={e => {
                      e.preventDefault();
                      void task.run(async () => {
                        await request(`/glint/jams/${encodeURIComponent(slug)}/submit`, "POST", {
                          gameId,
                          pitch: pitch.trim()
                        });
                        setPitch("");
                        setNotice("Entry submitted! Your participant badge has been awarded.");
                        await load();
                      });
                    }}
                  >
                    <div className="toolkit-grid-2">
                      <Field label="Select Your Glint Game">
                        <select value={gameId} onChange={e => setGameId(e.target.value)} required>
                          {ownedGames.map(g => (
                            <option key={g.id} value={g.id}>
                              {g.title} {g.state !== "published" ? `(${g.state})` : ""}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Short Pitch">
                        <input
                          value={pitch}
                          onChange={e => setPitch(e.target.value)}
                          placeholder="Built in 48 hours! Press Space to rewind."
                        />
                      </Field>
                    </div>
                    <div className="toolkit-actions">
                      <button className="button small" disabled={task.pending || !gameId}>
                        Submit Game Entry
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div
                className="toolkit-divider"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12
                }}
              >
                <div style={{ flex: "1 1 260px", minWidth: 0 }}>
                  <strong style={{ fontSize: 15 }}>Submit a Browser Game or Vote</strong>
                  <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>
                    Join free to submit your Glint game, vote on entries, and earn the{" "}
                    <strong>{detail.jam.badgeTitle}</strong> profile badge.
                  </p>
                </div>
                <Link className="button small" to={registerUrl}>
                  Create a free account to submit or vote
                </Link>
              </div>
            )}
            {notice && <p className="info-box" style={{ margin: 0 }}>{notice}</p>}
            <ErrorBox error={task.error} />
            </div>
          </section>

          <section className="toolkit-stack" style={{ gap: 12 }}>
            <h2 style={{ margin: 0 }}>Submitted Browser Games ({detail.submissions.length})</h2>
            {detail.submissions.length === 0 && (
              <div className="toolkit-empty">
                <p>No games submitted yet. Be the first to ship an entry!</p>
              </div>
            )}
            {detail.submissions.map(sub => (
              <article key={sub.id} className="toolkit-row">
                <div className="toolkit-row-main">
                  <strong>{sub.gameTitle}</strong> <span className="muted">by {sub.authorName}</span>
                  {sub.pitch && <p style={{ margin: "4px 0 0", fontSize: 14 }}>{sub.pitch}</p>}
                  <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                    Score: {sub.averageScore.toFixed(2)} / 5 ({sub.voteCount}{" "}
                    {sub.voteCount === 1 ? "vote" : "votes"})
                  </div>
                </div>
                <div className="toolkit-row-actions">
                  <a
                    className="button subtle small"
                    href={glintUrl(`/games/${encodeURIComponent(sub.gameSlug)}`)}
                  >
                    Play in Browser
                  </a>
                  {person ? (
                    <div style={{ display: "flex", gap: 4 }}>
                      {[1, 2, 3, 4, 5].map(score => (
                        <button
                          key={score}
                          type="button"
                          className="button subtle small"
                          disabled={task.pending}
                          onClick={() =>
                            void task.run(async () => {
                              await request(`/glint/jams/${encodeURIComponent(slug)}/vote`, "POST", {
                                submissionId: sub.id,
                                score
                              });
                              setNotice(`Voted ${score}/5 for ${sub.gameTitle}.`);
                              await load();
                            })
                          }
                        >
                          {score}★
                        </button>
                      ))}
                    </div>
                  ) : (
                    <Link className="button subtle small" to={registerUrl}>
                      Create a free account to vote
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </section>
        </div>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <div className="studio-toolkit-root">
        <BrowseHeader
          title="Glint Game Jams"
          body="Branded community and studio game jams with instant browser-playable galleries, voting, and permanent participant profile badges."
          actions={
            <>
              {!person && (
                <Link className="button small" to={registerUrl}>
                  Create a free account to submit or vote
                </Link>
              )}
              <a className={person ? "button small" : "button subtle small"} href={glintUrl("/studio/jams")}>
                Host a Game Jam
              </a>
            </>
          }
        />
        <div className="toolkit-stack" style={{ gap: 14 }}>
          {!loading && list.length === 0 && (
            <section className="toolkit-card">
              <h2 style={{ margin: 0 }}>No Active Game Jams Yet</h2>
              <p className="muted" style={{ margin: 0 }}>
                Host the first branded Glint Game Jam with Studio (unlimited), Creator (1/quarter),
                or a $14.99 Game Jam Host Pass.
              </p>
              <div className="toolkit-actions">
                <a className="button subtle small" href={glintUrl("/studio/jams")}>
                  Host a Jam in Glint Studio
                </a>
              </div>
            </section>
          )}
          {list.map(jam => {
            const accent = /^#[0-9a-fA-F]{6}$/.test(jam.accentColor || "")
              ? jam.accentColor
              : "var(--accent)";
            return (
              <article
                key={jam.id}
                className="toolkit-card"
                style={{ padding: 0, overflow: "hidden", gap: 0 }}
              >
                <div style={{ height: 3, background: accent }} aria-hidden="true" />
                <div
                  style={{
                    padding: "20px 22px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 16
                  }}
                >
                  <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                    <h2 style={{ margin: "0 0 6px", fontSize: 20 }}>{jam.title}</h2>
                    <p style={{ margin: "0 0 6px", fontSize: 14 }}>
                      <strong>Theme:</strong> {jam.theme} ·{" "}
                      <Badge>
                        {jam.submissionCount ?? 0} {(jam.submissionCount ?? 0) === 1 ? "entry" : "entries"}
                      </Badge>
                    </p>
                    <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                      {jam.description}
                    </p>
                  </div>
                  <div className="toolkit-actions">
                    <Link className="button subtle small" to={glintPath(`/jams/${encodeURIComponent(jam.slug)}`)}>
                      Open Jam
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </PageFrame>
  );
}
