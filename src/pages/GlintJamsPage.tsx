import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { PageFrame } from "../components/PageFrame";
import { BrowseHeader } from "../components/browse/BrowseLayout";
import { Link } from "../components/ApplicationNavigation";
import { Badge, DateLabel, ErrorBox, Field } from "../components/ui";
import { usePerson, useTask } from "../app/state";
import { request } from "../services/api";
import { glintUrl } from "../domain/origins";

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

export function GlintJamsPage() {
  const { slug } = useParams();
  const person = usePerson();
  const task = useTask();
  const [list, setList] = useState<JamSummary[]>([]);
  const [detail, setDetail] = useState<JamDetail | null>(null);
  const [gameId, setGameId] = useState("");
  const [pitch, setPitch] = useState("");
  const [notice, setNotice] = useState("");

  const load = async () => {
    if (slug) {
      const res = await request<JamDetail>(`/glint/jams/${encodeURIComponent(slug)}`);
      setDetail(res);
    } else {
      const res = await request<{ items: JamSummary[] }>("/glint/jams");
      setList(res.items || []);
    }
  };

  useEffect(() => {
    void load().catch(() => undefined);
  }, [slug]);

  if (slug && detail) {
    return (
      <PageFrame>
        <BrowseHeader
          title={detail.jam.title}
          body={`Theme: ${detail.jam.theme} · Participant Badge: ${detail.jam.badgeTitle}`}
          actions={
            <Link className="button subtle small" to="/jams">
              All Game Jams
            </Link>
          }
        />
        <section className="panel" style={{ display: "grid", gap: 14, marginBottom: 24 }}>
          <p style={{ margin: 0 }}>{detail.jam.description}</p>
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap", fontSize: 14 }} className="muted">
            <span>
              Starts: <DateLabel value={detail.jam.startsAt} />
            </span>
            <span>
              Submissions close: <DateLabel value={detail.jam.submissionsCloseAt} />
            </span>
            <span>
              Voting closes: <DateLabel value={detail.jam.votingClosesAt} />
            </span>
          </div>
          {person && (
            <form
              style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap", paddingTop: 12, borderTop: "1px solid var(--line)" }}
              onSubmit={e => {
                e.preventDefault();
                void task.run(async () => {
                  await request(`/glint/jams/${encodeURIComponent(slug)}/submit`, "POST", {
                    gameId: gameId.trim(),
                    pitch: pitch.trim()
                  });
                  setGameId("");
                  setPitch("");
                  setNotice("Entry submitted! Your participant badge has been awarded.");
                  await load();
                });
              }}
            >
              <Field label="Published Glint Game ID">
                <input
                  value={gameId}
                  onChange={e => setGameId(e.target.value)}
                  placeholder="prod-..."
                  required
                />
              </Field>
              <Field label="Short Pitch">
                <input value={pitch} onChange={e => setPitch(e.target.value)} placeholder="Built in 48 hours!" />
              </Field>
              <button className="button small" disabled={task.pending || !gameId.trim()}>
                Submit Game Entry
              </button>
            </form>
          )}
          {notice && <p className="info-box">{notice}</p>}
          <ErrorBox error={task.error} />
        </section>

        <section style={{ display: "grid", gap: 12 }}>
          <h2>Submitted Browser Games ({detail.submissions.length})</h2>
          {detail.submissions.length === 0 && (
            <p className="muted">No games submitted yet. Be the first to ship an entry!</p>
          )}
          {detail.submissions.map(sub => (
            <article
              key={sub.id}
              className="panel"
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}
            >
              <div>
                <strong>{sub.gameTitle}</strong> <span className="muted">by {sub.authorName}</span>
                {sub.pitch && <p style={{ margin: "4px 0 0", fontSize: 14 }}>{sub.pitch}</p>}
                <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
                  Score: {sub.averageScore.toFixed(2)} / 5 ({sub.voteCount} votes)
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <a className="button subtle small" href={glintUrl(`/game/${encodeURIComponent(sub.gameSlug)}`)}>
                  Play in Browser
                </a>
                {person && (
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
                )}
              </div>
            </article>
          ))}
        </section>
      </PageFrame>
    );
  }

  return (
    <PageFrame>
      <BrowseHeader
        title="Glint Game Jams"
        body="Branded community and studio game jams with instant browser-playable galleries, voting, and permanent participant profile badges."
        actions={
          <Link className="button small" to="/workspace/toolkit?tab=jams">
            Host a Game Jam
          </Link>
        }
      />
      <div style={{ display: "grid", gap: 16 }}>
        {list.length === 0 && (
          <section className="panel">
            <h2>No Active Game Jams Yet</h2>
            <p className="muted">
              Host the first branded Glint Game Jam with Foundry Studio (unlimited), Creator (1/quarter),
              or a $14.99 Game Jam Host Pass.
            </p>
            <Link className="button subtle small" to="/workspace/toolkit?tab=jams">
              Launch a Jam in Toolkit
            </Link>
          </section>
        )}
        {list.map(jam => (
          <article key={jam.id} className="panel" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 14 }}>
            <div>
              <h2 style={{ margin: "0 0 4px" }}>{jam.title}</h2>
              <p style={{ margin: "0 0 6px" }}>
                <strong>Theme:</strong> {jam.theme} · <Badge>{jam.submissionCount ?? 0} entries</Badge>
              </p>
              <p className="muted" style={{ margin: 0, fontSize: 14 }}>
                {jam.description}
              </p>
            </div>
            <Link className="button subtle small" to={`/jams/${encodeURIComponent(jam.slug)}`}>
              Open Jam
            </Link>
          </article>
        ))}
      </div>
    </PageFrame>
  );
}
