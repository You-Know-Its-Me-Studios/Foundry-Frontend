import React from "react";
import { Link } from "../../components/ApplicationNavigation";
import {
  AI_STACK_OPTIONS,
  ENGINE_OPTIONS,
  resolveSelectWithOther,
  SelectWithOtherField,
} from "../CreatorToolSelect";
import type {
  CreatorShowdown,
  ShowdownApplicant,
  ShowdownBuilder,
} from "../api";
import type { ApplySlotFormState } from "./useShowdownArena";

interface ArenaContextBannersProps {
  sd: CreatorShowdown;
  isHost: boolean;
  viewerProfileId: string | null | undefined;
  viewerBuilder: ShowdownBuilder | null;
  viewerApplicant: ShowdownApplicant | null;
  openSlots: (1 | 2 | 3 | 4)[];
  canApplyForOpenSlot: boolean;
  inviteBusy: boolean;
  showApplyForm: boolean;
  setShowApplyForm: (show: boolean) => void;
  applyForm: ApplySlotFormState;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplySlotFormState>>;
  stationAiChoice: string;
  setStationAiChoice: (value: string) => void;
  stationAiOther: string;
  setStationAiOther: (value: string) => void;
  stationAiBusy: boolean;
  onRespondInvite: (decision: "accept" | "decline") => void;
  onUpdateStationAi: (nextStack: string[]) => Promise<void>;
  onApplySlot: (e: React.FormEvent) => void;
}

export function ArenaContextBanners({
  sd,
  isHost,
  viewerProfileId,
  viewerBuilder,
  viewerApplicant,
  openSlots,
  canApplyForOpenSlot,
  inviteBusy,
  showApplyForm,
  setShowApplyForm,
  applyForm,
  setApplyForm,
  stationAiChoice,
  setStationAiChoice,
  stationAiOther,
  setStationAiOther,
  stationAiBusy,
  onRespondInvite,
  onUpdateStationAi,
  onApplySlot,
}: ArenaContextBannersProps) {
  return (
    <>
      {/* Invited Builder Accept / Decline Banner (scheduled pre-match lobby only) */}
      {viewerBuilder?.inviteStatus === "invited" && sd.status === "scheduled" && (
        <div className="cp-card cp-card-accent sd-context-bar">
          <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 10 }}>
            <div>
              <span className="cp-kicker">SHOWDOWN INVITE</span>
              <div style={{ fontWeight: 700, marginTop: 2 }}>
                You are invited to Station 0{viewerBuilder.slot} ({viewerBuilder.gameTitle})
              </div>
              <p className="cp-muted" style={{ margin: "2px 0 0", fontSize: 12.5 }}>
                Accept to unlock live OBS routing into this Showdown arena.
              </p>
            </div>
            <div className="cp-row">
              <button
                type="button"
                className="cp-btn cp-btn-sm cp-btn-primary"
                disabled={inviteBusy}
                onClick={() => onRespondInvite("accept")}
              >
                Accept Invite
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-sm"
                disabled={inviteBusy}
                onClick={() => onRespondInvite("decline")}
              >
                Decline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmed Builder OBS Routing Hint & Optional AI Tools Toggle */}
      {viewerBuilder?.inviteStatus === "accepted" &&
        (sd.status === "scheduled" || sd.status === "live") && (
          <div className="cp-card sd-context-bar sd-builder-tools-bar">
            {viewerBuilder.liveStatus !== "live" && (
              <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 10 }}>
                <div>
                  <span className="cp-kicker">STATION 0{viewerBuilder.slot} CONFIRMED</span>
                  <div className="cp-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                    Start streaming in OBS, then route your broadcast to Station 0{viewerBuilder.slot} from Channel Studio.
                  </div>
                </div>
                <Link to="/workspace/channel?tab=live" className="cp-btn cp-btn-primary cp-btn-sm">
                  Go to Channel Studio
                </Link>
              </div>
            )}
            <form
              className="sd-station-ai-row"
              onSubmit={(e) => {
                e.preventDefault();
                const resolved = resolveSelectWithOther(stationAiChoice, stationAiOther);
                void onUpdateStationAi(!resolved || resolved === "None" ? [] : [resolved]);
              }}
            >
              <SelectWithOtherField
                label={`Station 0${viewerBuilder.slot} AI tools (optional, turn on or off anytime)`}
                value={stationAiChoice}
                otherValue={stationAiOther}
                options={AI_STACK_OPTIONS}
                placeholder="No AI"
                otherPlaceholder="Enter AI tool"
                onChange={(value) => setStationAiChoice(value)}
                onOtherChange={(value) => setStationAiOther(value)}
              />
              <div className="sd-station-ai-actions">
                <button type="submit" className="cp-btn cp-btn-sm cp-btn-primary" disabled={stationAiBusy}>
                  {stationAiBusy ? "Saving..." : "Update AI status"}
                </button>
                {viewerBuilder.aiStack.length > 0 && (
                  <button
                    type="button"
                    className="cp-btn cp-btn-sm cp-btn-ghost"
                    disabled={stationAiBusy}
                    onClick={() => void onUpdateStationAi([])}
                  >
                    Turn off AI
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

      {/* Applicant Pending / Declined Status (pre-match lobby only) */}
      {sd.status === "scheduled" &&
        !isHost &&
        (!viewerBuilder || viewerBuilder.inviteStatus === "declined") &&
        (viewerApplicant?.status === "pending" || viewerApplicant?.status === "declined") && (
          <div className="cp-card sd-context-bar">
            {viewerApplicant.status === "pending" ? (
              <div className="cp-row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                <div>
                  <span className="cp-kicker">OPEN STATION APPLICATION PENDING</span>
                  <div className="cp-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                    Waiting for the Showdown host to approve your entry ({viewerApplicant.gameTitle}).
                  </div>
                </div>
                <span className="cp-pill cp-pill-accent">Pending Approval</span>
              </div>
            ) : (
              <div className="cp-muted" style={{ fontSize: 12.5 }}>
                Your request for an open station in this Showdown was declined by the host.
              </div>
            )}
          </div>
        )}

      {/* Collapsible Open-Slot Application Form */}
      {showApplyForm && canApplyForOpenSlot && viewerProfileId && (
        <form className="cp-card cp-card-accent sd-context-bar" onSubmit={onApplySlot}>
          <div className="cp-row-between" style={{ marginBottom: 10 }}>
            <div>
              <span className="cp-kicker">APPLY FOR STATION 0{openSlots[0]}</span>
              <div className="cp-muted" style={{ fontSize: 12.5, marginTop: 2 }}>
                Once approved by the host, route your OBS feed live from Channel Studio.
              </div>
            </div>
            <button
              type="button"
              className="cp-btn cp-btn-sm cp-btn-ghost"
              onClick={() => setShowApplyForm(false)}
            >
              Close
            </button>
          </div>
          <div className="cp-form-grid">
            <div className="cp-field">
              <label className="cp-label">Game title</label>
              <input
                className="cp-input"
                required
                maxLength={80}
                placeholder="What are you building?"
                value={applyForm.gameTitle}
                onChange={(e) => setApplyForm({ ...applyForm, gameTitle: e.target.value })}
              />
            </div>
            <SelectWithOtherField
              label="Engine"
              required
              value={applyForm.engine}
              otherValue={applyForm.engineOther}
              options={ENGINE_OPTIONS}
              placeholder="Select an engine"
              otherPlaceholder="Enter engine name"
              onChange={(value) => setApplyForm((prev) => ({ ...prev, engine: value }))}
              onOtherChange={(value) => setApplyForm((prev) => ({ ...prev, engineOther: value }))}
            />
            <div className="cp-field">
              <label className="cp-label">Short pitch</label>
              <input
                className="cp-input"
                required
                maxLength={200}
                placeholder="One-sentence concept"
                value={applyForm.gamePitch}
                onChange={(e) => setApplyForm({ ...applyForm, gamePitch: e.target.value })}
              />
            </div>
            <div className="cp-field">
              <label className="cp-label">Note to host (optional)</label>
              <input
                className="cp-input"
                maxLength={240}
                placeholder="OBS ready, experience, etc."
                value={applyForm.note}
                onChange={(e) => setApplyForm({ ...applyForm, note: e.target.value })}
              />
            </div>
          </div>
          <div style={{ marginTop: 10 }}>
            <button type="submit" className="cp-btn cp-btn-primary cp-btn-sm" disabled={inviteBusy}>
              {inviteBusy ? "Submitting..." : "Submit Application"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
