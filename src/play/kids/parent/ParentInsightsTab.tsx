import { Clock, Plus, Sun } from "@/components/icons";
import type { KidParentDashboard } from "../api";
import { ConstellationBloom } from "../ConstellationBloom";

export function ParentInsightsTab({
  hasKids,
  dashLoading,
  dashboard,
  onCreateKid,
}: {
  hasKids: boolean;
  dashLoading: boolean;
  dashboard: KidParentDashboard | null;
  onCreateKid: () => void;
}) {
  if (!hasKids) {
    return (
      <div className="kids-hero">
        <p className="kids-eyebrow">Step 1</p>
        <h1>Create Your First Child Profile</h1>
        <p className="kids-muted">
          Add a nickname, pick a friendly mascot avatar, choose an age group, and set a daily play limit. No real name or email
          is collected.
        </p>
        <button type="button" className="kids-btn kids-btn-primary" style={{ marginTop: 12 }} onClick={onCreateKid}>
          <Plus size={16} /> Create Child Profile
        </button>
      </div>
    );
  }

  if (dashLoading || !dashboard) {
    return <div className="kids-card">Loading today&apos;s play summary...</div>;
  }

  return (
    <div className="kids-stack">
      <section className="kids-card">
        <div className="kids-row-between">
          <div>
            <p className="kids-eyebrow">Today&apos;s Play Summary</p>
            <h2>{dashboard.fieldNote.headline}</h2>
          </div>
          <div className="kids-row">
            <span className="kids-pill">
              <Clock size={14} /> {dashboard.fieldNote.activeMinutesToday}m active today
            </span>
            <span className={`kids-pill ${dashboard.fieldNote.tuckInCompletedToday ? "" : "kids-pill-muted"}`}>
              <Sun size={14} /> Bedtime Wind-Down: {dashboard.fieldNote.tuckInCompletedToday ? "Completed" : "Waiting"}
            </span>
          </div>
        </div>
        <p style={{ marginTop: 10 }}>{dashboard.fieldNote.breakthroughMoment}</p>

        {dashboard.fieldNote.comicPanels.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <p className="kids-eyebrow" style={{ marginBottom: 8 }}>
              Today&apos;s Play Highlights
            </p>
            <div className="kids-comic-strip">
              {dashboard.fieldNote.comicPanels.map(p => (
                <div className="kids-comic-panel" key={p.panelIndex}>
                  <img src={p.imageDataUrl} alt={p.caption} />
                  <div className="kids-comic-caption">{p.caption}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="kids-card-soft" style={{ marginTop: 16 }}>
          <strong>Conversation starters for tonight:</strong>
          <ol style={{ margin: "8px 0 0", paddingLeft: 20 }}>
            {dashboard.fieldNote.dinnerTablePrompts.map((prompt, i) => (
              <li key={i} style={{ marginBottom: 6 }}>
                {prompt}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="kids-card">
        <p className="kids-eyebrow">Personal Progress (Not a Grade)</p>
        <h2>Strengths &amp; Interests</h2>
        <p className="kids-muted" style={{ marginBottom: 16 }}>
          Shows how {dashboard.kid.nickname} is growing across six areas of play, with no rankings or comparison to other kids.
        </p>
        <ConstellationBloom petals={dashboard.constellation} />
      </section>

      <div className="kids-grid kids-grid-2">
        <section className="kids-card">
          <p className="kids-eyebrow">Play Style</p>
          <h3>How {dashboard.kid.nickname} Plays</h3>
          <div className="kids-stack" style={{ marginTop: 12 }}>
            <div className="kids-card-soft">
              <strong>Handling Surprises</strong>
              <p className="kids-muted" style={{ margin: "4px 0 0", fontSize: "0.88rem" }}>
                {dashboard.thinkingStyle.surpriseResilience.summary}
              </p>
            </div>
            <div className="kids-card-soft">
              <strong>Thinking Ahead</strong>
              <p className="kids-muted" style={{ margin: "4px 0 0", fontSize: "0.88rem" }}>
                {dashboard.thinkingStyle.pauseBeforeLeap.summary}
              </p>
            </div>
            <div className="kids-card-soft">
              <strong>Style: {dashboard.thinkingStyle.explorationVsExploitation.label}</strong>
              <p className="kids-muted" style={{ margin: "4px 0 0", fontSize: "0.88rem" }}>
                Exploration balance: {Math.round(dashboard.thinkingStyle.explorationVsExploitation.ratio * 100)}% open discovery.
              </p>
            </div>
            {dashboard.thinkingStyle.curiosityMagnets.length > 0 && (
              <div className="kids-row">
                <span className="kids-muted" style={{ fontSize: "0.84rem" }}>
                  Favorite themes:
                </span>
                {dashboard.thinkingStyle.curiosityMagnets.map(m => (
                  <span key={m.channel} className="kids-pill">
                    {m.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="kids-stack">
          <section className="kids-card">
            <p className="kids-eyebrow">Adaptive Difficulty</p>
            <h3>Current Challenge Level</h3>
            <p className="kids-muted" style={{ fontSize: "0.88rem", marginBottom: 12 }}>
              Automatically tunes upcoming Glint Kids games so puzzles stay fun and approachable for {dashboard.kid.nickname}.
            </p>
            <div className="kids-row">
              <span className="kids-pill">Counting up to {dashboard.skillHints.subitizingMax}</span>
              <span className="kids-pill">Reading: {dashboard.skillHints.readingStage.replace(/_/g, " ")}</span>
              <span className="kids-pill">Cause &amp; effect L{dashboard.skillHints.causalLevel}</span>
              <span className="kids-pill">Focus L{dashboard.skillHints.inhibitionLevel}</span>
              <span className="kids-pill">Empathy L{dashboard.skillHints.empathyLevel}</span>
              <span className="kids-pill">Logic L{dashboard.skillHints.logicLevel}</span>
            </div>
          </section>

          <section className="kids-card">
            <p className="kids-eyebrow">Screen-Time Balance</p>
            <h3>Daily Play Rhythm</h3>
            <div className="kids-grid kids-grid-2" style={{ marginTop: 12 }}>
              <div className="kids-card-soft">
                <strong>
                  {dashboard.screenTimeRhythm.activeMinutesToday} / {dashboard.screenTimeRhythm.dailyBudgetMinutes}m
                </strong>
                <div className="kids-muted" style={{ fontSize: "0.82rem" }}>
                  Today&apos;s play limit
                </div>
              </div>
              <div className="kids-card-soft">
                <strong>{dashboard.screenTimeRhythm.activeAgencyRatio}%</strong>
                <div className="kids-muted" style={{ fontSize: "0.82rem" }}>
                  Interactive play (7 days)
                </div>
              </div>
              <div className="kids-card-soft">
                <strong>{dashboard.screenTimeRhythm.tuckInCompleted7d}</strong>
                <div className="kids-muted" style={{ fontSize: "0.82rem" }}>
                  Calm bedtime wrap-ups (7 days)
                </div>
              </div>
              <div className="kids-card-soft">
                <strong>{dashboard.screenTimeRhythm.coPlaySessions7d}</strong>
                <div className="kids-muted" style={{ fontSize: "0.82rem" }}>
                  Family Co-Play sessions
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
