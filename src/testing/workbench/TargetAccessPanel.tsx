import {
  ArrowSquareOut,
  Copy,
  GameController,
  LockSimple
} from "@/components/icons";
import {
  formatDurationClock,
  formatTargetBadge,
  type ClaimWorkbenchResponse,
  type GlintClaimLaunchResponse
} from "../../services/testing";
import { PackageXRaySafetyCard } from "../shared";

interface TargetAccessPanelProps {
  claim: ClaimWorkbenchResponse["claim"];
  request: ClaimWorkbenchResponse["request"];
  crashes: ClaimWorkbenchResponse["crashes"];
  glintLaunch: GlintClaimLaunchResponse | null;
  glintLaunching: boolean;
  verifiedSeconds: number;
  minGlintSeconds: number;
  playtimeRatio: number;
  onGlintLaunch: () => void;
  onRefresh: () => void;
  onCopyCredentials: (credential: string) => void;
}

export function TargetAccessPanel({
  claim,
  request,
  crashes,
  glintLaunch,
  glintLaunching,
  verifiedSeconds,
  minGlintSeconds,
  playtimeRatio,
  onGlintLaunch,
  onRefresh,
  onCopyCredentials
}: TargetAccessPanelProps) {
  return (
    <section className="testing-panel" aria-labelledby="workbench-target-heading">
      <div className="testing-row-between">
        <h2 id="workbench-target-heading">1. Launch &amp; Inspect Target Build</h2>
        <span className="testing-chip">{formatTargetBadge(request)}</span>
      </div>
      <p className="testing-muted" style={{ whiteSpace: "pre-wrap" }}>
        {request.instructions}
      </p>

      {request.targetKind === "glint" && (
        <div className="testing-stack-sm">
          <div className="testing-subpanel">
            <div className="testing-row-between">
              <strong>
                Verified Glint Playtime:{" "}
                <span className="testing-num">
                  {formatDurationClock(verifiedSeconds)} / {formatDurationClock(minGlintSeconds)}
                </span>
              </strong>
              <div className="testing-row">
                <button
                  type="button"
                  className="button small"
                  disabled={glintLaunching}
                  onClick={onGlintLaunch}
                >
                  <GameController size={15} aria-hidden="true" />
                  {glintLaunching
                    ? "Preparing Grant..."
                    : glintLaunch
                      ? "Relaunch Build"
                      : "Launch Glint Build Inline"}
                </button>
                <button
                  type="button"
                  className="button subtle small"
                  onClick={onRefresh}
                >
                  Refresh Playtime
                </button>
              </div>
            </div>
            <div className="testing-progress-track" aria-label="Verified Glint playtime progress">
              <div
                className={`testing-progress-fill ${verifiedSeconds >= minGlintSeconds ? "is-complete" : ""}`.trim()}
                style={{ width: `${playtimeRatio}%` }}
              />
            </div>
          </div>

          {glintLaunch && (
            <div className="testing-glint-stage">
              <iframe
                src={glintLaunch.url}
                title={`Glint Playtest: ${request.title}`}
                allow="fullscreen; gamepad; autoplay; cross-origin-isolated"
                sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-popups"
              />
            </div>
          )}

          {crashes.length > 0 && (
            <div className="testing-banner is-warning">
              <strong>Auto-Attached Glint Crashes ({crashes.length})</strong>
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {crashes.map(crash => (
                  <li key={crash.id} className="testing-mono">
                    {crash.message} ({new Date(crash.occurredAt).toLocaleTimeString()})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {(request.targetKind === "web" || request.targetKind === "testflight") &&
        request.targetUrl && (
          <div className="testing-subpanel">
            <div className="testing-row-between">
              <code className="testing-mono">{request.targetUrl}</code>
              <a
                className="button small"
                href={request.targetUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open Target Build
                <ArrowSquareOut size={15} aria-hidden="true" />
              </a>
            </div>
          </div>
        )}

      {(request.targetKind === "apk" || request.targetKind === "desktop_zip") && (
        <PackageXRaySafetyCard
          requestId={request.id}
          scanState={request.buildScanState}
          xraySummary={request.xraySummary}
          canDownload
        />
      )}

      {claim.assignedCredential && (
        <div className="testing-subpanel" aria-label="Assigned private test credentials">
          <div className="testing-row-between">
            <div className="testing-stack-sm" style={{ gap: 4 }}>
              <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <LockSimple size={14} aria-hidden="true" />
                Your Assigned Private Test Credentials (Slot #{(claim.credentialSlotIndex ?? 0) + 1})
              </strong>
              <code className="testing-mono" style={{ fontSize: 13 }}>
                {claim.assignedCredential}
              </code>
            </div>
            <button
              type="button"
              className="button subtle small"
              onClick={() => onCopyCredentials(claim.assignedCredential || "")}
            >
              <Copy size={13} aria-hidden="true" />
              Copy Credentials
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
