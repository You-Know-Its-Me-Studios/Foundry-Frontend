import React, { useCallback, useEffect, useState } from "react";
import { useConfirmSupportCheckout } from "../../video/CreatorSupportControls";
import { createShowdownInteractionCheckout } from "../../video/monetizationApi";
import { formatCountdownParts } from "../CreatorShell";
import { AI_STACK_OPTIONS, resolveSelectWithOther } from "../CreatorToolSelect";
import {
  applyToShowdown,
  controlShowdown,
  getShowdown,
  inviteShowdownBuilder,
  postShowdownMessage,
  respondShowdownInvite,
  subscribeCreatorEvents,
  updateShowdownStation,
  voteShowdownFinal,
  voteShowdownTwist,
  type ShowdownDetail,
} from "../api";
import {
  activeBuildersFor,
  formatElapsedMatch,
  formatHmsClock,
  openSlotsFor,
  stationSlotsFor,
  useConditionalClockTick,
  type ArenaRailTab,
} from "./helpers";

export type ArenaLayout = "focus" | "all";

export type ShowdownHostAction =
  | "start-live"
  | "open-twist"
  | "lock-twist"
  | "tools-down"
  | "reveal-winner"
  | "reopen-live";

export interface ApplySlotFormState {
  gameTitle: string;
  gamePitch: string;
  engine: string;
  engineOther: string;
  note: string;
}

export interface InviteBuilderFormState {
  handle: string;
  gameTitle: string;
  engine: string;
  engineOther: string;
}

export function useShowdownArena(slug: string) {
  const [detail, setDetail] = useState<ShowdownDetail | null>(null);
  const [layout, setLayout] = useState<ArenaLayout>("focus");
  const [focusedSlot, setFocusedSlot] = useState<number>(1);
  const [audioSlot, setAudioSlot] = useState<number | "muted">(1);
  const [railTab, setRailTab] = useState<ArenaRailTab>("chat");
  const [hostControlsOpen, setHostControlsOpen] = useState(true);
  const [chatBody, setChatBody] = useState("");
  const [twistPitch, setTwistPitch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteBusy, setInviteBusy] = useState(false);
  const [backingSlot, setBackingSlot] = useState<1 | 2 | 3 | 4 | null>(null);
  const [interactionBusy, setInteractionBusy] = useState(false);
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [applyForm, setApplyForm] = useState<ApplySlotFormState>({
    gameTitle: "",
    gamePitch: "",
    engine: "",
    engineOther: "",
    note: "",
  });
  const [inviteForm, setInviteForm] = useState<InviteBuilderFormState>({
    handle: "",
    gameTitle: "",
    engine: "",
    engineOther: "",
  });
  const [stationAiChoice, setStationAiChoice] = useState("None");
  const [stationAiOther, setStationAiOther] = useState("");
  const [stationAiBusy, setStationAiBusy] = useState(false);

  const load = useCallback(() => {
    if (!slug) return;
    getShowdown(slug)
      .then((res) => {
        setDetail(res);
        const firstSlot = res.showdown.builders[0]?.slot ?? 1;
        setFocusedSlot((prev) =>
          res.showdown.builders.some((b) => b.slot === prev) ? prev : firstSlot,
        );
        setAudioSlot((prev) => {
          if (prev === "muted") return prev;
          return res.showdown.builders.some((b) => b.slot === prev) ? prev : firstSlot;
        });
        const currentTool = res.viewerBuilder?.aiStack?.[0]?.trim() ?? "";
        if (!currentTool) {
          setStationAiChoice("None");
          setStationAiOther("");
        } else if ((AI_STACK_OPTIONS as readonly string[]).includes(currentTool)) {
          setStationAiChoice(currentTool);
          setStationAiOther("");
        } else {
          setStationAiChoice("__other__");
          setStationAiOther(currentTool);
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load showdown."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!slug) return;
    return subscribeCreatorEvents(`/creator-platform/showdowns/${encodeURIComponent(slug)}/events`, load);
  }, [slug, load]);

  const handleCheckoutConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
    },
    [load],
  );
  const handleCheckoutError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleCheckoutConfirmed, handleCheckoutError);

  const sd = detail?.showdown ?? null;
  const shouldTick = sd?.status === "live" || sd?.status === "voting";
  const nowMs = useConditionalClockTick(shouldTick, 1000);

  const openSlots = sd?.status === "scheduled" ? (detail?.openSlots ?? openSlotsFor(sd)) : [];
  const pendingApplicants = (detail?.applicants ?? []).filter((a) => a.status === "pending");
  const viewerBuilder = detail?.viewerBuilder ?? null;
  const viewerApplicant = detail?.viewerApplicant ?? null;
  const allSlots = sd ? stationSlotsFor(sd) : [];
  const activeBuilders = sd ? activeBuildersFor(sd) : [];
  const focusedBuilder =
    activeBuilders.find((b) => b.slot === focusedSlot) ?? activeBuilders[0] ?? sd?.builders[0] ?? null;
  const sideSlots = allSlots.filter((entry) => entry.slot !== focusedBuilder?.slot);
  const activeTwist = sd?.twists.find((t) => t.status === "voting") ?? null;
  const lockedTwists = sd?.twists.filter((t) => t.status === "locked") ?? [];
  const clockTarget = sd?.status === "live" ? sd.endsAt : sd?.status === "voting" ? sd.votingEndsAt : null;
  const clock = formatCountdownParts(clockTarget, nowMs);
  const twistClock = formatHmsClock(activeTwist?.votingClosesAt ?? null, nowMs);
  const elapsed = sd ? formatElapsedMatch(sd.startedAt, sd.endsAt, sd.durationMinutes, nowMs) : null;

  const canApplyForOpenSlot =
    Boolean(sd) &&
    sd!.status === "scheduled" &&
    openSlots.length > 0 &&
    !detail?.isHost &&
    (!viewerBuilder || viewerBuilder.inviteStatus === "declined") &&
    viewerApplicant?.status !== "pending" &&
    viewerApplicant?.status !== "declined";

  const liveStationCount = activeBuilders.filter((b) => b.liveStatus === "live").length;
  const replayStationCount = activeBuilders.filter((b) => Boolean(b.replayPlaybackUrl)).length;

  const voteTabLabel =
    sd?.status === "live" && activeTwist
      ? "Twist Vote"
      : sd?.status === "voting"
        ? "Final Vote"
        : sd?.status === "completed"
          ? "Final Results"
          : "Pitch a Twist";

  const hasPinnedBallot =
    (sd?.status === "live" && Boolean(activeTwist)) || sd?.status === "voting";

  async function handleVoteTwist(twistId: string, optionId: string) {
    setError(null);
    try {
      await voteShowdownTwist(slug, twistId, optionId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit twist vote.");
    }
  }

  async function handleFinalVote(slot: 1 | 2 | 3 | 4) {
    setError(null);
    try {
      await voteShowdownFinal(slug, slot);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit final vote.");
    }
  }

  async function handleControl(action: ShowdownHostAction, twistId?: string) {
    setError(null);
    try {
      await controlShowdown(slug, action, twistId);
      if (action === "tools-down") {
        setLayout("all");
        setAudioSlot("muted");
        setRailTab("vote");
      }
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not run host action.");
    }
  }

  async function handleUpdateStationAi(nextStack: string[]) {
    if (!viewerBuilder) return;
    setStationAiBusy(true);
    setError(null);
    setNotice(null);
    try {
      await updateShowdownStation(slug, { slot: viewerBuilder.slot, aiStack: nextStack });
      setNotice(
        nextStack.length > 0
          ? `Station 0${viewerBuilder.slot} AI tools updated to ${nextStack.join(", ")}.`
          : `Station 0${viewerBuilder.slot} switched to No AI.`,
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update station AI tools.");
    } finally {
      setStationAiBusy(false);
    }
  }

  async function handleChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatBody.trim()) return;
    setError(null);
    try {
      await postShowdownMessage(slug, chatBody.trim());
      setChatBody("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send arena message.");
    }
  }

  async function handleSuperPitchTwist(amountCents: number) {
    if (!slug) return;
    if (twistPitch.trim().length < 4) {
      setError("Enter a curveball pitch (at least 4 characters) first.");
      return;
    }
    setInteractionBusy(true);
    setError(null);
    try {
      const res = await createShowdownInteractionCheckout(slug, {
        mode: "twist_pitch",
        body: twistPitch.trim(),
        amountCents,
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start Super-Pitch checkout.");
      setInteractionBusy(false);
    }
  }

  async function handleBackStation(slot: 1 | 2 | 3 | 4, amountCents: number) {
    if (!slug) return;
    setInteractionBusy(true);
    setError(null);
    try {
      const res = await createShowdownInteractionCheckout(slug, {
        mode: "station_back",
        slot,
        amountCents,
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start Station Backing checkout.");
      setInteractionBusy(false);
    }
  }

  async function handlePitchTwist(e: React.FormEvent) {
    e.preventDefault();
    if (!twistPitch.trim()) return;
    setError(null);
    try {
      await postShowdownMessage(slug, `[Twist pitch] ${twistPitch.trim()}`);
      setTwistPitch("");
      setNotice("Twist pitch posted to the arena feed.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit twist pitch.");
    }
  }

  async function handleRespondInvite(decision: "accept" | "decline") {
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await respondShowdownInvite(slug, decision);
      setNotice(
        decision === "accept"
          ? `Invite accepted for Station 0${res.slot}. Open Channel Studio to route your OBS stream here.`
          : `You declined Station 0${res.slot}.`,
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not respond to Showdown invite.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function handleApplySlot(e: React.FormEvent) {
    e.preventDefault();
    const engine = resolveSelectWithOther(applyForm.engine, applyForm.engineOther);
    if (!applyForm.gameTitle.trim() || !applyForm.gamePitch.trim() || !engine) {
      setError("Enter your game title, pitch, and engine to apply.");
      return;
    }
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      await applyToShowdown(slug, {
        gameTitle: applyForm.gameTitle.trim(),
        gamePitch: applyForm.gamePitch.trim(),
        engine,
        note: applyForm.note.trim(),
      });
      setShowApplyForm(false);
      setApplyForm({ gameTitle: "", gamePitch: "", engine: "", engineOther: "", note: "" });
      setNotice("Application sent. Waiting for the Showdown host to approve your station.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit Showdown application.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function handleHostInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteForm.handle.trim()) {
      setError("Enter a Foundry @handle to invite.");
      return;
    }
    const engine = resolveSelectWithOther(inviteForm.engine, inviteForm.engineOther);
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await inviteShowdownBuilder(slug, {
        handle: inviteForm.handle.trim(),
        ...(inviteForm.gameTitle.trim() ? { gameTitle: inviteForm.gameTitle.trim() } : {}),
        ...(engine ? { engine } : {}),
      });
      setInviteForm({ handle: "", gameTitle: "", engine: "", engineOther: "" });
      setNotice(
        res.builder
          ? `Invited @${res.builder.handle} to Station 0${res.builder.slot}.`
          : "Showdown invite sent.",
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not invite creator.");
    } finally {
      setInviteBusy(false);
    }
  }

  async function handleReviewApplicant(applicantId: string, decision: "approve" | "decline") {
    setInviteBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await inviteShowdownBuilder(slug, { applicantId, decision });
      setNotice(
        decision === "approve" && res.builder
          ? `Approved @${res.builder.handle} for Station 0${res.builder.slot}.`
          : "Application declined.",
      );
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not review application.");
    } finally {
      setInviteBusy(false);
    }
  }

  return {
    detail,
    sd,
    nowMs,
    layout,
    setLayout,
    focusedSlot,
    setFocusedSlot,
    audioSlot,
    setAudioSlot,
    railTab,
    setRailTab,
    hostControlsOpen,
    setHostControlsOpen,
    chatBody,
    setChatBody,
    twistPitch,
    setTwistPitch,
    error,
    notice,
    inviteBusy,
    backingSlot,
    setBackingSlot,
    interactionBusy,
    showApplyForm,
    setShowApplyForm,
    applyForm,
    setApplyForm,
    inviteForm,
    setInviteForm,
    stationAiChoice,
    setStationAiChoice,
    stationAiOther,
    setStationAiOther,
    stationAiBusy,
    openSlots,
    pendingApplicants,
    viewerBuilder,
    viewerApplicant,
    allSlots,
    activeBuilders,
    focusedBuilder,
    sideSlots,
    activeTwist,
    lockedTwists,
    clock,
    twistClock,
    elapsed,
    canApplyForOpenSlot,
    liveStationCount,
    replayStationCount,
    voteTabLabel,
    hasPinnedBallot,
    handleVoteTwist,
    handleFinalVote,
    handleControl,
    handleUpdateStationAi,
    handleChat,
    handleSuperPitchTwist,
    handleBackStation,
    handlePitchTwist,
    handleRespondInvite,
    handleApplySlot,
    handleHostInvite,
    handleReviewApplicant,
  };
}
