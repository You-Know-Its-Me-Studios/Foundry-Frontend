import { Link } from "../../components/ApplicationNavigation";
import type { StudioStateResponse } from "../api";

interface LiveStudioTabProps {
  channel: StudioStateResponse["channel"];
  quota: StudioStateResponse["quota"];
  providerConfigured: boolean;
  liveBusy: boolean;
  routeBusy: boolean;
  revealedKey: string | null;
  setRevealedKey: (key: string | null) => void;
  routingShowdowns: NonNullable<StudioStateResponse["routingOptions"]>["showdowns"];
  onProvisionLive: () => void;
  onRevealKey: () => void;
  onRotateKey: () => void;
  onCopyText: (text: string, label: string) => void;
  onRespondShowdownInvite: (showdownSlug: string, decision: "accept" | "decline") => void;
}

export function LiveStudioTab({
  channel,
  quota,
  providerConfigured,
  liveBusy,
  routeBusy,
  revealedKey,
  setRevealedKey,
  routingShowdowns,
  onProvisionLive,
  onRevealKey,
  onRotateKey,
  onCopyText,
  onRespondShowdownInvite,
}: LiveStudioTabProps) {
  return (
    <section className="fv-studio-panel">
      <div className="fv-studio-head">
        <div>
          <h2 className="fv-h2">Native Livestreaming (OBS / RTMP)</h2>
          <p className="fv-muted" style={{ margin: "4px 0 0", fontSize: 13 }}>
            Stream from OBS Studio into Foundry. Once OBS connects, this page updates automatically so you can route your feed to Code with Me or an invited Showdown.
          </p>
        </div>
        <span className={`fv-pill ${channel.liveStatus === "live" ? "fv-pill-live" : ""}`}>
          {channel.liveStatus}
        </span>
      </div>

      {!channel.hasLiveInput ? (
        <div className="fv-empty-box">
          <p className="fv-muted" style={{ margin: 0, fontSize: 13.5 }}>
            Generate your private Foundry RTMP server URL and stream key to start broadcasting.
          </p>
          <button
            type="button"
            className="fv-btn fv-btn-primary"
            disabled={liveBusy || !providerConfigured}
            onClick={onProvisionLive}
          >
            {liveBusy ? "Setting up..." : "Enable Live Streaming"}
          </button>
        </div>
      ) : (
        <div className="fv-stack">
          <div className="fv-field">
            <span className="fv-label">OBS Server (RTMPS URL)</span>
            <div className="fv-key-box">
              <span style={{ flex: 1 }}>{channel.ingestUrl}</span>
              {channel.ingestUrl && (
                <button
                  type="button"
                  className="fv-btn fv-btn-sm"
                  onClick={() => onCopyText(channel.ingestUrl!, "Server URL")}
                >
                  Copy
                </button>
              )}
            </div>
          </div>

          <div className="fv-field">
            <span className="fv-label">Stream Key (keep secret)</span>
            <div className="fv-key-box">
              <span style={{ flex: 1 }}>
                {revealedKey ?? `••••••••••••••••••••${channel.streamKeyLast4 || ""}`}
              </span>
              {revealedKey ? (
                <>
                  <button
                    type="button"
                    className="fv-btn fv-btn-sm"
                    onClick={() => onCopyText(revealedKey, "Stream key")}
                  >
                    Copy
                  </button>
                  <button
                    type="button"
                    className="fv-btn fv-btn-sm"
                    onClick={() => setRevealedKey(null)}
                  >
                    Hide
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="fv-btn fv-btn-sm"
                  disabled={liveBusy}
                  onClick={onRevealKey}
                >
                  Reveal key
                </button>
              )}
              <button
                type="button"
                className="fv-btn fv-btn-sm fv-btn-danger"
                disabled={liveBusy}
                onClick={onRotateKey}
              >
                Rotate key
              </button>
            </div>
          </div>

          <div className="fv-notice">
            <strong>Recommended OBS Settings:</strong> Service: Custom · Paste the RTMPS URL and Stream Key · Output Keyframe Interval: <code>2s</code> · Max session length: {quota.maxLiveMinutesPerSession} minutes.
          </div>

          {channel.liveStatus !== "live" && routingShowdowns.length > 0 && (
            <div className="fv-route-card">
              <span className="fv-kicker">YOUR SHOWDOWN STATIONS</span>
              {routingShowdowns.map((sd) => (
                <div key={sd.id} className="fv-route-list-row">
                  <div className="fv-stack-sm" style={{ gap: 2 }}>
                    <div className="fv-row">
                      <strong>{sd.theme}</strong>
                      <span className="fv-pill">Station 0{sd.slot}</span>
                      <span className="fv-pill fv-pill-accent">
                        {sd.inviteStatus === "accepted" ? "Accepted" : "Invited"}
                      </span>
                    </div>
                    <span className="fv-muted" style={{ fontSize: 12 }}>
                      Start OBS to route your live feed into Station 0{sd.slot}.
                    </span>
                  </div>
                  <div className="fv-row">
                    {sd.inviteStatus === "invited" ? (
                      <>
                        <button
                          type="button"
                          className="fv-btn fv-btn-primary fv-btn-sm"
                          disabled={routeBusy}
                          onClick={() => onRespondShowdownInvite(sd.slug, "accept")}
                        >
                          Accept Invite
                        </button>
                        <button
                          type="button"
                          className="fv-btn fv-btn-sm fv-btn-danger"
                          disabled={routeBusy}
                          onClick={() => onRespondShowdownInvite(sd.slug, "decline")}
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <Link to={`/showdowns/${encodeURIComponent(sd.slug)}`} className="fv-btn fv-btn-sm">
                        Open Arena
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
