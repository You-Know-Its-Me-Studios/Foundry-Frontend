import React from "react";
import { ENGINE_OPTIONS, SelectWithOtherField } from "../CreatorToolSelect";
import type { CreatorShowdown, ShowdownDetail } from "../api";
import type { InviteBuilderFormState, ShowdownHostAction } from "./useShowdownArena";

interface ArenaHostControlsProps {
  sd: CreatorShowdown;
  activeTwist: CreatorShowdown["twists"][number] | null;
  pendingApplicants: NonNullable<ShowdownDetail["applicants"]>;
  openSlots: (1 | 2 | 3 | 4)[];
  inviteBusy: boolean;
  inviteForm: InviteBuilderFormState;
  setInviteForm: React.Dispatch<React.SetStateAction<InviteBuilderFormState>>;
  onControl: (action: ShowdownHostAction, twistId?: string) => void;
  onReviewApplicant: (applicantId: string, decision: "approve" | "decline") => void;
  onHostInvite: (e: React.FormEvent) => void;
}

export function ArenaHostControls({
  sd,
  activeTwist,
  pendingApplicants,
  openSlots,
  inviteBusy,
  inviteForm,
  setInviteForm,
  onControl,
  onReviewApplicant,
  onHostInvite,
}: ArenaHostControlsProps) {
  return (
    <div className="cp-card cp-card-accent sd-context-bar">
      <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 8 }}>
        <span className="cp-kicker">HOST ARENA CONTROLS</span>
        <div className="cp-row" style={{ flexWrap: "wrap", gap: 6 }}>
          {sd.status === "scheduled" && (
            <button
              type="button"
              className="cp-btn cp-btn-sm cp-btn-primary"
              onClick={() => onControl("start-live")}
            >
              Lock roster &amp; start live
            </button>
          )}
          {sd.status === "live" && activeTwist && (
            <button
              type="button"
              className="cp-btn cp-btn-sm cp-btn-primary"
              onClick={() => onControl("lock-twist", activeTwist.id)}
            >
              Lock Twist {activeTwist.order}
            </button>
          )}
          {sd.status === "live" &&
            sd.twists
              .filter((t) => t.status === "upcoming")
              .slice(0, 1)
              .map((nextT) => (
                <button
                  key={nextT.id}
                  type="button"
                  className="cp-btn cp-btn-sm"
                  onClick={() => onControl("open-twist", nextT.id)}
                >
                  Open Twist {nextT.order}
                </button>
              ))}
          {sd.status === "live" && (
            <button
              type="button"
              className="cp-btn cp-btn-sm cp-btn-primary"
              onClick={() => onControl("tools-down")}
            >
              Tools down (start final vote)
            </button>
          )}
          {sd.status === "voting" && (
            <button
              type="button"
              className="cp-btn cp-btn-sm cp-btn-primary"
              onClick={() => onControl("reveal-winner")}
            >
              Unseal tally &amp; announce winner
            </button>
          )}
          {(sd.status === "voting" || sd.status === "completed") && (
            <button
              type="button"
              className="cp-btn cp-btn-sm cp-btn-ghost"
              onClick={() => onControl("reopen-live")}
            >
              Reset to live
            </button>
          )}
        </div>
      </div>

      {sd.status === "scheduled" && (pendingApplicants.length > 0 || openSlots.length > 0) && (
        <div
          className="cp-stack-sm"
          style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--cp-border)" }}
        >
          {pendingApplicants.length > 0 && (
            <div className="cp-stack-sm">
              <span className="cp-kicker">
                PENDING STATION APPLICATIONS ({pendingApplicants.length})
              </span>
              {pendingApplicants.map((app) => (
                <div
                  key={app.id}
                  className="cp-card-recessed cp-row-between"
                  style={{ padding: 10, flexWrap: "wrap", gap: 8 }}
                >
                  <div>
                    <div className="cp-row">
                      <strong>{app.name}</strong>
                      <span className="cp-mono cp-muted" style={{ fontSize: 12 }}>
                        @{app.handle}
                      </span>
                      <span className="cp-tag">{app.engine}</span>
                    </div>
                    <div style={{ fontSize: 12.5, marginTop: 2 }}>
                      <strong>{app.gameTitle}</strong> ·{" "}
                      <span className="cp-muted">{app.gamePitch}</span>
                    </div>
                    {app.note && (
                      <div className="cp-muted" style={{ fontSize: 12, marginTop: 2 }}>
                        {app.note}
                      </div>
                    )}
                  </div>
                  <div className="cp-row">
                    {openSlots.length > 0 && (
                      <button
                        type="button"
                        className="cp-btn cp-btn-primary cp-btn-sm"
                        disabled={inviteBusy}
                        onClick={() => onReviewApplicant(app.id, "approve")}
                      >
                        Approve (Station 0{openSlots[0]})
                      </button>
                    )}
                    <button
                      type="button"
                      className="cp-btn cp-btn-sm"
                      disabled={inviteBusy}
                      onClick={() => onReviewApplicant(app.id, "decline")}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {openSlots.length > 0 && (
            <form className="cp-stack-sm" onSubmit={onHostInvite}>
              <span className="cp-kicker">
                INVITE BUILDER BY @HANDLE ({openSlots.length} OPEN SLOT{openSlots.length === 1 ? "" : "S"})
              </span>
              <div className="cp-form-grid">
                <div className="cp-field">
                  <label className="cp-label">Foundry @handle</label>
                  <input
                    className="cp-input"
                    required
                    placeholder="@creatorhandle"
                    value={inviteForm.handle}
                    onChange={(e) => setInviteForm({ ...inviteForm, handle: e.target.value })}
                  />
                </div>
                <div className="cp-field">
                  <label className="cp-label">Game title (optional)</label>
                  <input
                    className="cp-input"
                    maxLength={80}
                    placeholder="Entry title"
                    value={inviteForm.gameTitle}
                    onChange={(e) => setInviteForm({ ...inviteForm, gameTitle: e.target.value })}
                  />
                </div>
                <SelectWithOtherField
                  label="Engine (optional)"
                  value={inviteForm.engine}
                  otherValue={inviteForm.engineOther}
                  options={ENGINE_OPTIONS}
                  placeholder="Select an engine"
                  otherPlaceholder="Enter engine name"
                  onChange={(value) => setInviteForm((prev) => ({ ...prev, engine: value }))}
                  onOtherChange={(value) => setInviteForm((prev) => ({ ...prev, engineOther: value }))}
                />
              </div>
              <div>
                <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm" disabled={inviteBusy}>
                  {inviteBusy ? "Sending..." : `Send Invite (Station 0${openSlots[0]})`}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
