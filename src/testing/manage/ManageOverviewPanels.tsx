import { Copy, Plus } from "@/components/icons";
import {
  formatCents,
  formatTargetBadge,
  type ManageSubmissionsResponse,
  type TestInviteCode
} from "../../services/testing";
import { PackageXRaySafetyCard } from "../shared";

export interface ManageOverviewPanelsProps {
  request: ManageSubmissionsResponse["request"];
  isPaid: boolean;
  awaitingCount: number;
  paidCount: number;
  totalPaidCents: number;
  inviteCodes: TestInviteCode[];
  actionBusy: string | null;
  onUploadReplacementBuild: (file: File | null) => Promise<void>;
  onGenerateInviteCodes: () => Promise<void>;
  onCopyInviteCode: (code: string) => void;
}

export function ManageOverviewPanels({
  request,
  isPaid,
  awaitingCount,
  paidCount,
  totalPaidCents,
  inviteCodes,
  actionBusy,
  onUploadReplacementBuild,
  onGenerateInviteCodes,
  onCopyInviteCode
}: ManageOverviewPanelsProps) {
  return (
    <>
      {/* Slot & Payment Progress */}
      <section className="testing-panel" aria-label="Slot and payment progress">
        <div className="testing-row-between">
          <h2>{isPaid ? "Slot & Direct Payment Progress" : "Slot Progress"}</h2>
          <span className="testing-muted testing-num">
            {request.completedSlots} completed · {request.claimedSlots} claimed · {request.openSlots}{" "}
            open ({request.totalSlots} total)
          </span>
        </div>

        <div className="testing-escrow-grid">
          <div className="testing-stat-tile">
            <span className="testing-stat-label">Total Slots</span>
            <strong className="testing-stat-value">{request.totalSlots}</strong>
          </div>
          <div className="testing-stat-tile">
            <span className="testing-stat-label">Open Slots</span>
            <strong className="testing-stat-value">{request.openSlots}</strong>
          </div>
          <div className="testing-stat-tile">
            <span className="testing-stat-label">
              {isPaid ? "Awaiting Payment" : "Awaiting Review"}
            </span>
            <strong className="testing-stat-value">{awaitingCount}</strong>
          </div>
          <div className="testing-stat-tile">
            <span className="testing-stat-label">
              {isPaid ? `Paid (${paidCount})` : "Completed"}
            </span>
            <strong className="testing-stat-value">
              {isPaid ? formatCents(totalPaidCents) : request.completedSlots}
            </strong>
          </div>
        </div>
      </section>

      {/* Binary X-Ray card for APK/ZIP */}
      {(request.targetKind === "apk" || request.targetKind === "desktop_zip") && (
        <section className="testing-panel">
          <div className="testing-row-between">
            <h2>Binary Package ({formatTargetBadge(request)})</h2>
            <label className="button subtle small" style={{ cursor: "pointer" }}>
              <span>{actionBusy === "upload-build" ? "Uploading..." : "Upload New Build"}</span>
              <input
                type="file"
                accept={request.targetKind === "apk" ? ".apk" : ".zip"}
                disabled={Boolean(actionBusy)}
                onChange={e => {
                  void onUploadReplacementBuild(e.target.files?.[0] || null);
                  e.target.value = "";
                }}
                style={{ display: "none" }}
              />
            </label>
          </div>
          <PackageXRaySafetyCard
            requestId={request.id}
            scanState={request.buildScanState}
            xraySummary={request.xraySummary}
            canDownload
          />
        </section>
      )}

      {/* Invite Codes for Invite-Only Requests */}
      {request.visibility === "invite_only" && (
        <section className="testing-panel" aria-labelledby="manage-invites-heading">
          <div className="testing-row-between">
            <div>
              <h2 id="manage-invites-heading">Private Invite Codes</h2>
              <p className="testing-muted">
                Testers redeem codes at My Tests (/workspace/testing). Invite-only vaults carry 0 public rank weight.
              </p>
            </div>
            <button
              type="button"
              className="button subtle small"
              disabled={actionBusy === "invites"}
              onClick={() => void onGenerateInviteCodes()}
            >
              <Plus size={14} aria-hidden="true" />
              {actionBusy === "invites" ? "Generating..." : "Generate 5 Codes"}
            </button>
          </div>

          {inviteCodes.length === 0 ? (
            <p className="testing-muted">No invite codes generated yet.</p>
          ) : (
            <div className="testing-table-wrap">
              <table className="testing-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Uses</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {inviteCodes.map(entry => (
                    <tr key={entry.code}>
                      <td className="testing-mono">{entry.code}</td>
                      <td className="testing-num">
                        {entry.uses} / {entry.maxUses}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="button subtle small"
                          onClick={() => onCopyInviteCode(entry.code)}
                        >
                          <Copy size={13} aria-hidden="true" />
                          Copy
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Known Issues summary */}
      {request.knownIssues && request.knownIssues.length > 0 && (
        <section className="testing-panel" aria-labelledby="manage-known-issues-heading">
          <h2 id="manage-known-issues-heading">
            Known Issues Shown to Testers ({request.knownIssues.length})
          </h2>
          <ul style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 4 }}>
            {request.knownIssues.map((issue, idx) => (
              <li key={idx} className="testing-muted">
                {issue}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
