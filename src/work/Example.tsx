import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./work.css";
/** Authored demonstration, isolated from accounts, discovery records and community metrics. */
export function WorkshopExample({ compact = false }: { compact?: boolean }) {
  const [version, setVersion] = useState(2),
    [remaining, setRemaining] = useState(300),
    [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const end = Date.now() + remaining * 1000;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setRunning(false);
    }, 250);
    return () => window.clearInterval(timer);
  }, [running]);
  return (
    <figure className="work-example">
      <figcaption>
        <strong>Interactive demonstration</strong>
        <span>Authored example, not member activity</span>
      </figcaption>
      <div className="work-example-top">
        <span>FOCUS TIMER</span>
        <span>Experiment · Web app</span>
      </div>
      <h2>One task. Five quiet minutes.</h2>
      <p>
        A small AI-assisted timer. Try both versions and see what changed after
        feedback.
      </p>
      <div
        className="work-example-versions"
        role="group"
        aria-label="Example version"
      >
        {[1, 2].map((value) => (
          <button
            key={value}
            aria-pressed={version === value}
            onClick={() => {
              setVersion(value);
              setRunning(false);
              setRemaining(300);
            }}
          >
            {value === 1 ? "1 · Original" : "2 · Revised"}
          </button>
        ))}
      </div>
      <div className="work-timer">
        <output aria-label="Time remaining">
          {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, "0")}
        </output>
        <button
          className="button primary"
          onClick={() => {
            if (!remaining) setRemaining(300);
            setRunning(!running);
          }}
        >
          {version === 1
            ? "Go"
            : running
              ? "Pause focus timer"
              : remaining < 300 && remaining > 0
                ? "Resume focus timer"
                : "Start 5-minute focus"}
        </button>
        {version === 2 && (
          <button
            onClick={() => {
              setRunning(false);
              setRemaining(300);
            }}
          >
            Reset timer
          </button>
        )}
      </div>
      <div className="work-example-note">
        <span>EXAMPLE FEEDBACK · VERSION 1</span>
        <p>
          “Does Go start the timer or move to the next task? I need a clearer
          label.”
        </p>
      </div>
      <div className="work-example-note">
        <span>
          {version === 1 ? "REQUESTED FOCUS" : "REVISION · VERSION 2"}
        </span>
        <p>
          {version === 1
            ? "Can you start a five-minute session without an explanation?"
            : "Names the action and duration. Adds Pause, Resume and Reset controls. Feedback remains attached to version 1."}
        </p>
      </div>
      {!compact && (
        <>
          <div className="work-example-note">
            <span>EXAMPLE REVIEWER RECHECK · VERSION 2</span>
            <p>
              Authored demonstration: “The start action is clear now. I have not
              checked screen-reader announcements or timer accuracy in a
              background tab.”
            </p>
          </div>
          <p>
            Process: AI assisted with this interface implementation. The
            displayed timer runs in your browser. It stores no activity and
            sends no notifications. This example is not an independently
            validated productivity tool.
          </p>
        </>
      )}
      <Link to={compact ? "/work-example" : "/share"}>
        {compact
          ? "Inspect the full example →"
          : "Share something you are making →"}
      </Link>
    </figure>
  );
}
export function WorkExamplePage() {
  return (
    <div className="work-page">
      <header className="work-page-head">
        <p className="work-eyebrow">A clearly labeled demonstration</p>
        <h1>Show the work. Keep the context.</h1>
        <p>
          Explore a small creation, a specific question and the revision that
          responds to it. The feedback below is authored to explain the
          workflow.
        </p>
      </header>
      <WorkshopExample />
      <Link to="/explore">Explore member work</Link>
    </div>
  );
}
