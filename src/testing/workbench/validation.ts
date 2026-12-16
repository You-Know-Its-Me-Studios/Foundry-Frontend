import {
  TESTING_LIMITS,
  formatDurationClock,
  getWebDeviceMismatch,
  type ClaimWorkbenchResponse,
  type PublicTestRecording,
  type SubmissionEnvironment,
  type testingApi
} from "../../services/testing";
import type { AttachedProof, BugDraftState, ScenarioDraftState } from "./draft";

type SubmitClaimPayload = Parameters<typeof testingApi.submitClaim>[1];

export function computeStepCompletionFlags({
  scenarios,
  scenarioDrafts,
  attachedMedia,
  hasReadySessionRecording
}: {
  scenarios: ClaimWorkbenchResponse["request"]["scenarios"];
  scenarioDrafts: ScenarioDraftState[];
  attachedMedia: AttachedProof[];
  hasReadySessionRecording: boolean;
}): boolean[] {
  const mediaByIdForSteps = new Map(attachedMedia.map(m => [m.id, m]));
  return scenarios.map((scenario, idx) => {
    const draft = scenarioDrafts[idx];
    if (!draft) return false;
    if (!scenario.required && draft.skipped) return true;
    if (scenario.responseType === "yes_no" && draft.yesNo === null) return false;
    const len = draft.note.trim().length;
    const minChars = scenario.minChars || TESTING_LIMITS.minScenarioNoteChars;
    if (len < minChars) return false;
    if (scenario.maxChars && len > scenario.maxChars) return false;
    if (scenario.evidenceType === "screenshot") {
      return draft.evidenceMediaIds.some(id => mediaByIdForSteps.get(id)?.mime.startsWith("image/"));
    }
    if (scenario.evidenceType === "clip") {
      return (
        hasReadySessionRecording ||
        draft.evidenceMediaIds.some(id => {
          const mime = mediaByIdForSteps.get(id)?.mime || "";
          return mime.startsWith("video/") || mime.startsWith("audio/");
        })
      );
    }
    return true;
  });
}

export function validateAndBuildSubmission({
  data,
  liveEnv,
  minTimeRemainingSec,
  recordingBusy,
  sessionRecording,
  hasReadySessionRecording,
  attachedMedia,
  hasPendingProof,
  hasFailedProof,
  mediaRequirementMet,
  scenarioDrafts,
  bugs
}: {
  data: ClaimWorkbenchResponse;
  liveEnv: SubmissionEnvironment;
  minTimeRemainingSec: number;
  recordingBusy: boolean;
  sessionRecording: PublicTestRecording | null;
  hasReadySessionRecording: boolean;
  attachedMedia: AttachedProof[];
  hasPendingProof: boolean;
  hasFailedProof: boolean;
  mediaRequirementMet: boolean;
  scenarioDrafts: ScenarioDraftState[];
  bugs: BugDraftState[];
}): { error: string } | { payload: SubmitClaimPayload } {
  const submitDeviceMismatch = getWebDeviceMismatch(data.request, liveEnv);
  if (submitDeviceMismatch) {
    return { error: submitDeviceMismatch };
  }

  if (minTimeRemainingSec > 0) {
    return {
      error: `Spend at least ${data.request.minTestMinutes} minutes testing before submitting (${formatDurationClock(minTimeRemainingSec)} remaining).`
    };
  }

  if (recordingBusy) {
    return {
      error: "Stop and finish saving your active session recording before submitting your report."
    };
  }

  const recReq = data.request.recordingRequirement || "optional";
  if (recReq === "screen_and_mic") {
    if (!hasReadySessionRecording || !sessionRecording?.hasVideo || !sessionRecording?.hasMicAudio) {
      return {
        error:
          "This test requires a full session recording with both screen video and microphone audio."
      };
    }
  } else if (recReq === "screen_only") {
    if (!hasReadySessionRecording || !sessionRecording?.hasVideo) {
      return { error: "This test requires a screen session recording before submitting." };
    }
  } else if (recReq === "voice_only") {
    if (!hasReadySessionRecording || !sessionRecording?.hasMicAudio) {
      return { error: "This test requires a voice narration recording before submitting." };
    }
  }

  if (
    (recReq === "screen_and_mic" || recReq === "voice_only") &&
    sessionRecording &&
    sessionRecording.durationSec >= TESTING_LIMITS.minSpeechCheckDurationSec &&
    typeof sessionRecording.speechActivityRatio === "number" &&
    sessionRecording.speechActivityRatio < TESTING_LIMITS.minSpeechActivityRatio
  ) {
    return {
      error:
        "Your session recording appears silent (under 3% microphone speech activity). Unmute your mic and re-record before submitting."
    };
  }

  const mediaById = new Map(attachedMedia.map(m => [m.id, m]));

  for (let i = 0; i < data.request.scenarios.length; i++) {
    const scenario = data.request.scenarios[i];
    const item = scenarioDrafts[i];
    if (!item) continue;
    if (!scenario.required && item.skipped) continue;

    if (scenario.responseType === "yes_no" && item.yesNo === null) {
      return { error: `Task ${i + 1} (${scenario.title}): choose Yes or No.` };
    }

    const len = item.note.trim().length;
    const minChars = scenario.minChars || TESTING_LIMITS.minScenarioNoteChars;
    if (len < minChars) {
      return {
        error: `Task ${i + 1} (${scenario.title}) requires at least ${minChars} characters (currently ${len}).`
      };
    }
    if (scenario.maxChars && len > scenario.maxChars) {
      return {
        error: `Task ${i + 1} (${scenario.title}) exceeds the ${scenario.maxChars}-character limit (currently ${len}).`
      };
    }

    if (scenario.evidenceType === "screenshot") {
      const hasShot = item.evidenceMediaIds.some(id => mediaById.get(id)?.mime.startsWith("image/"));
      if (!hasShot) {
        return { error: `Task ${i + 1} (${scenario.title}) requires an attached screenshot.` };
      }
    } else if (scenario.evidenceType === "clip") {
      const hasClip =
        hasReadySessionRecording ||
        item.evidenceMediaIds.some(id => {
          const mime = mediaById.get(id)?.mime || "";
          return mime.startsWith("video/") || mime.startsWith("audio/");
        });
      if (!hasClip) {
        return {
          error: `Task ${i + 1} (${scenario.title}) requires an attached video or voice clip (or a saved session recording).`
        };
      }
    }
  }

  if (hasPendingProof) {
    return {
      error:
        "Wait a moment for your uploaded proof files to finish safety inspection before submitting."
    };
  }

  if (hasFailedProof) {
    return {
      error: "Remove proof files that failed safety inspection before submitting your report."
    };
  }

  if (data.request.targetKind !== "glint" && !mediaRequirementMet) {
    return {
      error:
        "Attach at least 1 screen/voice recording clip OR at least 2 unique screenshots as Proof of Work."
    };
  }

  const parsedBugs = [];
  for (let i = 0; i < bugs.length; i++) {
    const bug = bugs[i];
    if (bug.summary.trim().length < 4 || bug.reproSteps.trim().length < 10) {
      return {
        error: `Bug #${i + 1} needs a summary (4+ chars) and reproduction steps (10+ chars).`
      };
    }
    const ts = bug.clipTimestampSec.trim() ? Number(bug.clipTimestampSec) : undefined;
    parsedBugs.push({
      category: bug.category,
      severity: bug.severity,
      summary: bug.summary.trim(),
      reproSteps: bug.reproSteps.trim(),
      ...(ts !== undefined && Number.isFinite(ts) && ts >= 0 ? { clipTimestampSec: ts } : {})
    });
  }

  return {
    payload: {
      scenarioResults: data.request.scenarios.map((scenario, idx) => {
        const draft = scenarioDrafts[idx];
        if (!scenario.required && draft?.skipped) {
          return {
            scenarioId: scenario.id,
            skipped: true,
            note: "",
            evidenceMediaIds: []
          };
        }
        return {
          scenarioId: scenario.id,
          ...(scenario.responseType === "verdict" ? { verdict: draft?.verdict || "pass" } : {}),
          ...(scenario.responseType === "rating" ? { rating: draft?.rating || 4 } : {}),
          ...(scenario.responseType === "yes_no" ? { yesNo: Boolean(draft?.yesNo) } : {}),
          note: (draft?.note || "").trim(),
          evidenceMediaIds: draft?.evidenceMediaIds || []
        };
      }),
      bugs: parsedBugs,
      mediaIds: attachedMedia.map(m => m.id),
      ...(hasReadySessionRecording && sessionRecording ? { sessionRecordingId: sessionRecording.id } : {}),
      environment: liveEnv,
      glintSessionIds: data.claim.glintSessionIds || []
    }
  };
}
