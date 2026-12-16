import { useCallback, useEffect, useState } from "react";
import { useApp } from "../../app/state";
import { CreatorShell } from "../CreatorShell";
import { listCreatorStreams, type CreatorStreamSummary } from "../api";
import { CreateStreamForm } from "./CreateStreamForm";
import { StreamDirectorySections } from "./StreamDirectorySections";

export function CreatorStreamDirectoryPage() {
  const { data } = useApp();
  const [streams, setStreams] = useState<CreatorStreamSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const refresh = useCallback(() => {
    setLoading(true);
    listCreatorStreams()
      .then((res) => setStreams(res.items))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load streams."))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const liveStreams = streams.filter((s) => s.status === "live");
  const scheduledStreams = streams.filter((s) => s.status === "scheduled");
  const endedStreams = streams.filter((s) => s.status === "ended");
  const hasLive = liveStreams.length > 0;

  useEffect(() => {
    if (!hasLive) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasLive]);

  const totalWatching = liveStreams.reduce((sum, s) => sum + (s.viewerCount ?? 0), 0);
  const featuredLive = liveStreams[0] ?? null;
  const secondaryLive = liveStreams.slice(1);

  return (
    <CreatorShell surface="live" register="theater">
      <div className="cp-container cwm-page">
        <div className="cwm-dir-header">
          <div className="cwm-dir-title-group">
            <div className="cwm-dir-heading-row">
              {hasLive && <span className="cwm-live-sq" aria-hidden="true" />}
              <h1 className="cp-display cp-display-xl cwm-dir-title">
                {hasLive ? "Live now" : "Code with Me"}
              </h1>
              {hasLive && (
                <span className="cp-mono cwm-dir-summary">
                  {liveStreams.length} session{liveStreams.length === 1 ? "" : "s"}
                  {totalWatching > 0 ? ` · ${totalWatching.toLocaleString("en-US")} watching` : ""}
                </span>
              )}
            </div>
          </div>
          {data.session.profileId && (
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-sm"
              onClick={() => setShowCreate((v) => !v)}
            >
              {showCreate ? "Cancel" : "Start a stream"}
            </button>
          )}
        </div>

        {error && <div className="cp-error">{error}</div>}

        {showCreate && <CreateStreamForm onError={setError} />}

        {loading ? (
          <p className="cp-muted">Loading creator streams…</p>
        ) : streams.length === 0 ? (
          <div className="cp-empty-row">
            <span className="cp-muted" style={{ fontSize: 13 }}>
              No build streams are running right now.
            </span>
          </div>
        ) : (
          <StreamDirectorySections
            featuredLive={featuredLive}
            secondaryLive={secondaryLive}
            scheduledStreams={scheduledStreams}
            endedStreams={endedStreams}
            nowMs={nowMs}
          />
        )}
      </div>
    </CreatorShell>
  );
}
