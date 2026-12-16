import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import {
  ENGINE_OPTIONS,
  OTHER_OPTION_VALUE,
} from "../../creator-platform/CreatorToolOptions";
import type { StudioStateResponse } from "../api";
import { FoundryVideoPlayer } from "../FoundryVideoPlayer";
import type { RouteStreamFormState } from "./useStudioLive";

interface LiveRoutingPanelProps {
  channel: StudioStateResponse["channel"];
  activeRouteKind: "code_with_me" | "showdown" | null;
  isRoutedLive: boolean;
  activeDestinationHref: string | null;
  activeDestinationLabel: string | null;
  routingStreams: NonNullable<StudioStateResponse["routingOptions"]>["streams"];
  routingShowdowns: NonNullable<StudioStateResponse["routingOptions"]>["showdowns"];
  routeBusy: boolean;
  routeStreamForm: RouteStreamFormState;
  setRouteStreamForm: React.Dispatch<React.SetStateAction<RouteStreamFormState>>;
  onUnrouteLive: () => void;
  onRouteToExistingStream: (streamSlug: string) => void;
  onRouteToNewCodeWithMe: (e: React.FormEvent) => void;
  onRouteToShowdown: (showdownSlug: string) => void;
  onRespondShowdownInvite: (showdownSlug: string, decision: "accept" | "decline") => void;
}

export function LiveRoutingPanel({
  channel,
  activeRouteKind,
  isRoutedLive,
  activeDestinationHref,
  activeDestinationLabel,
  routingStreams,
  routingShowdowns,
  routeBusy,
  routeStreamForm,
  setRouteStreamForm,
  onUnrouteLive,
  onRouteToExistingStream,
  onRouteToNewCodeWithMe,
  onRouteToShowdown,
  onRespondShowdownInvite,
}: LiveRoutingPanelProps) {
  return (
    <section className="fv-route-panel" aria-label="Live broadcast destination">
      {isRoutedLive ? (
        <div className="fv-studio-head">
          <div className="fv-stack-sm" style={{ gap: 4 }}>
            <div className="fv-row">
              <span className="fv-pill fv-pill-live">LIVE ON AIR</span>
              <h2 className="fv-h2">
                {activeRouteKind === "showdown"
                  ? `Broadcasting in Showdown${channel.activeShowdownSlot ? ` (Station 0${channel.activeShowdownSlot})` : ""}`
                  : "Broadcasting in Code with Me"}
              </h2>
            </div>
            <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
              Your OBS stream is live to viewers now. You can return to private preview without disconnecting OBS.
            </p>
          </div>
          <div className="fv-row">
            {activeDestinationHref && activeDestinationLabel && (
              <Link to={activeDestinationHref} className="fv-btn fv-btn-primary fv-btn-sm">
                {activeDestinationLabel}
              </Link>
            )}
            <button
              type="button"
              className="fv-btn fv-btn-sm"
              disabled={routeBusy}
              onClick={onUnrouteLive}
            >
              {routeBusy ? "Updating..." : "Return to Private Preview"}
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="fv-studio-head">
            <div className="fv-stack-sm" style={{ gap: 4 }}>
              <div className="fv-row">
                <span className="fv-pill fv-pill-live">OBS CONNECTED</span>
                <span className="fv-pill fv-pill-accent">PRIVATE PREVIEW</span>
              </div>
              <h2 className="fv-h2">Choose Where to Route Your Live Stream</h2>
              <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                Your signal is live from OBS and stays private here until you pick Code with Me or an invited Showdown.
              </p>
            </div>
          </div>

          {channel.livePlaybackUrl && (
            <div className="fv-route-preview">
              <FoundryVideoPlayer
                src={channel.livePlaybackUrl}
                title="Private OBS preview"
                isLive
                muted
                autoPlay
              />
            </div>
          )}

          <div className="fv-route-grid">
            <div className="fv-route-card">
              <div>
                <span className="fv-kicker">DESTINATION 1</span>
                <h3 className="fv-h2" style={{ marginTop: 4 }}>Code with Me</h3>
              </div>

              {routingStreams.length > 0 && (
                <div className="fv-stack-sm">
                  <span className="fv-label">Your scheduled rooms</span>
                  {routingStreams.map((room) => (
                    <div key={room.id} className="fv-route-list-row">
                      <div className="fv-stack-sm" style={{ gap: 2 }}>
                        <strong>{room.title}</strong>
                        <span className="fv-muted" style={{ fontSize: 12 }}>
                          {room.projectTitle}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="fv-btn fv-btn-primary fv-btn-sm"
                        disabled={routeBusy}
                        onClick={() => onRouteToExistingStream(room.slug)}
                      >
                        Go Live Here
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form className="fv-stack-sm" onSubmit={onRouteToNewCodeWithMe}>
                <div className="fv-field">
                  <label className="fv-label" htmlFor="fv-route-title">Stream title</label>
                  <input
                    id="fv-route-title"
                    className="fv-input"
                    required
                    maxLength={120}
                    placeholder="Enter stream title"
                    value={routeStreamForm.title}
                    onChange={(e) =>
                      setRouteStreamForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                  />
                </div>
                <div className="fv-field">
                  <label className="fv-label" htmlFor="fv-route-project">Game or project</label>
                  <input
                    id="fv-route-project"
                    className="fv-input"
                    required
                    maxLength={100}
                    placeholder="Enter project or game name"
                    value={routeStreamForm.projectTitle}
                    onChange={(e) =>
                      setRouteStreamForm((prev) => ({ ...prev, projectTitle: e.target.value }))
                    }
                  />
                </div>
                <div className="fv-field">
                  <label className="fv-label" htmlFor="fv-route-engine">Engine</label>
                  <select
                    id="fv-route-engine"
                    className="fv-select"
                    required
                    value={routeStreamForm.engine}
                    onChange={(e) =>
                      setRouteStreamForm((prev) => ({
                        ...prev,
                        engine: e.target.value,
                        engineOther: e.target.value === OTHER_OPTION_VALUE ? prev.engineOther : "",
                      }))
                    }
                  >
                    <option value="">Select an engine</option>
                    {ENGINE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                    <option value={OTHER_OPTION_VALUE}>Other</option>
                  </select>
                  {routeStreamForm.engine === OTHER_OPTION_VALUE && (
                    <input
                      className="fv-input"
                      required
                      placeholder="Enter engine name"
                      aria-label="Custom engine"
                      value={routeStreamForm.engineOther}
                      onChange={(e) =>
                        setRouteStreamForm((prev) => ({ ...prev, engineOther: e.target.value }))
                      }
                    />
                  )}
                </div>
                <button type="submit" className="fv-btn fv-btn-primary" disabled={routeBusy}>
                  {routeBusy ? "Going live..." : "Go Live in Code with Me"}
                </button>
              </form>
            </div>

            <div className="fv-route-card">
              <div>
                <span className="fv-kicker">DESTINATION 2</span>
                <h3 className="fv-h2" style={{ marginTop: 4 }}>Join a Showdown</h3>
              </div>

              {routingShowdowns.length === 0 ? (
                <div className="fv-stack-sm">
                  <p className="fv-muted" style={{ margin: 0, fontSize: 13 }}>
                    You can join a Showdown once the host invites your handle or approves your application for an open station.
                  </p>
                  <Link to="/showdowns" className="fv-btn fv-btn-sm">
                    Browse Showdowns
                  </Link>
                </div>
              ) : (
                <div className="fv-stack-sm">
                  {routingShowdowns.map((sd) => (
                    <div key={sd.id} className="fv-route-list-row">
                      <div className="fv-stack-sm" style={{ gap: 2 }}>
                        <div className="fv-row">
                          <strong>{sd.theme}</strong>
                          <span className="fv-pill">Station 0{sd.slot}</span>
                          {sd.inviteStatus === "invited" && (
                            <span className="fv-pill fv-pill-accent">Pending Invite</span>
                          )}
                        </div>
                        <span className="fv-muted" style={{ fontSize: 12 }}>
                          {sd.gameTitle}
                        </span>
                      </div>
                      <div className="fv-row">
                        {sd.inviteStatus === "accepted" ? (
                          <button
                            type="button"
                            className="fv-btn fv-btn-primary fv-btn-sm"
                            disabled={routeBusy}
                            onClick={() => onRouteToShowdown(sd.slug)}
                          >
                            Join Station 0{sd.slot}
                          </button>
                        ) : (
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
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
