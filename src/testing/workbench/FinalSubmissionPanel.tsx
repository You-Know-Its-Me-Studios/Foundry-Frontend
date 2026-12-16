import {
  formatDurationClock,
  type ClaimWorkbenchResponse,
  type SubmissionEnvironment
} from "../../services/testing";

interface FinalSubmissionPanelProps {
  envInfo: SubmissionEnvironment;
  webDeviceTarget: ClaimWorkbenchResponse["request"]["webDeviceTarget"];
  submitting: boolean;
  hasPendingProof: boolean;
  deviceMismatch: string | null;
  minTimeRemainingSec: number;
}

export function FinalSubmissionPanel({
  envInfo,
  webDeviceTarget,
  submitting,
  hasPendingProof,
  deviceMismatch,
  minTimeRemainingSec
}: FinalSubmissionPanelProps) {
  return (
    <section className="testing-panel">
      <div className="testing-row-between">
        <div>
          <strong>Auto-Captured Environment</strong>
          <div className="testing-row" style={{ marginTop: 6 }}>
            {envInfo.os && <span className="testing-chip">{envInfo.os}</span>}
            {envInfo.browser && <span className="testing-chip">{envInfo.browser}</span>}
            {envInfo.viewport && (
              <span className="testing-chip testing-mono">{envInfo.viewport}</span>
            )}
            {envInfo.device && <span className="testing-chip">{envInfo.device}</span>}
          </div>
        </div>
        <button
          type="submit"
          className="button"
          disabled={
            submitting ||
            hasPendingProof ||
            Boolean(deviceMismatch) ||
            minTimeRemainingSec > 0
          }
        >
          {submitting
            ? "Submitting Report..."
            : deviceMismatch
              ? webDeviceTarget === "desktop"
                ? "Desktop Browser Required"
                : "Mobile Browser Required"
              : minTimeRemainingSec > 0
                ? `Wait ${formatDurationClock(minTimeRemainingSec)} (Min Test Time)`
                : hasPendingProof
                  ? "Scanning Proof Files..."
                  : "Submit Test Report"}
        </button>
      </div>
    </section>
  );
}
