import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { useApp } from "../../app/state";
import { useConfirmSupportCheckout } from "../../video/CreatorSupportControls";
import {
  backCreatorSprint,
  castSprintBallot,
  createSprintVote,
  getCreatorSprint,
  postSprintLog,
  updateSprintState,
  type CreatorSprintDetail,
  type SprintMilestone,
} from "../api";
import { formatCountdownParts } from "../CreatorShell";
import {
  formatShortShipDelta,
  useConditionalClockTick,
  type MobileSprintTab,
  type VoteRailTab,
} from "./helpers";

export interface SprintLogFormState {
  dayNumber: string;
  title: string;
  body: string;
  milestoneLabel: string;
  captureImageUrl: string;
  captureCaption: string;
}

export interface SprintVoteFormState {
  dayNumber: string;
  question: string;
  subtitle: string;
  optionsText: string;
}

export function useSprintDetail() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const [detail, setDetail] = useState<CreatorSprintDetail | null>(null);
  const [selectedTier, setSelectedTier] = useState<number>(0);
  const [voteTab, setVoteTab] = useState<VoteRailTab>("today");
  const [mobileTab, setMobileTab] = useState<MobileSprintTab>("logs");
  const [showStudio, setShowStudio] = useState(false);
  const [deliverableUrlInput, setDeliverableUrlInput] = useState("");
  const [logForm, setLogForm] = useState<SprintLogFormState>({
    dayNumber: "1",
    title: "",
    body: "",
    milestoneLabel: "",
    captureImageUrl: "",
    captureCaption: "",
  });
  const [voteForm, setVoteForm] = useState<SprintVoteFormState>({
    dayNumber: "1",
    question: "",
    subtitle: "The winner gets built next.",
    optionsText: "Option A | Short description\nOption B | Short description",
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getCreatorSprint(slug)
      .then((res) => {
        setDetail(res);
        setSelectedTier((prev) =>
          res.sprint.pledgeTiersCents.includes(prev) ? prev : (res.sprint.pledgeTiersCents[0] ?? 0),
        );
        setLogForm((prev) => ({ ...prev, dayNumber: String(res.currentDay) }));
        setVoteForm((prev) => ({ ...prev, dayNumber: String(res.currentDay) }));
        if (!res.activeVote && res.earlierVotes.length > 0) {
          setVoteTab("past");
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load sprint."));
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  const shouldTickClock = useMemo(() => {
    if (!detail || detail.sprint.status !== "active") return false;
    const now = Date.now();
    const unlocksMs = Date.parse(detail.sprint.unlocksAt);
    const voteClosesMs = detail.activeVote?.closesAt ? Date.parse(detail.activeVote.closesAt) : 0;
    return unlocksMs > now || voteClosesMs > now;
  }, [detail]);

  const nowMs = useConditionalClockTick(shouldTickClock, 1000);

  const handleBackingConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
    },
    [load],
  );
  const handleBackingError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleBackingConfirmed, handleBackingError);

  async function handleBack() {
    setError(null);
    setNotice(null);
    try {
      const res = await backCreatorSprint(slug, selectedTier);
      if (res.checkoutUrl) {
        window.location.assign(res.checkoutUrl);
        return;
      }
      setNotice("Backed. Daily backer votes are now open for this sprint.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not back sprint.");
    }
  }

  async function handlePostLog(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await postSprintLog(slug, {
        dayNumber: Number(logForm.dayNumber) || 1,
        title: logForm.title,
        body: logForm.body,
        milestoneLabel: logForm.milestoneLabel.trim() || null,
        captureImageUrl: logForm.captureImageUrl.trim() || null,
        captureCaption: logForm.captureCaption.trim() || null,
      });
      setLogForm((prev) => ({
        ...prev,
        title: "",
        body: "",
        milestoneLabel: "",
        captureImageUrl: "",
        captureCaption: "",
      }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish daily log.");
    }
  }

  async function handleCreateVote(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const options = voteForm.optionsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [title, description] = line.split("|").map((p) => p.trim());
        return { title: title || line, description: description || "Option for the next day's build." };
      });
    try {
      await createSprintVote(slug, {
        dayNumber: Number(voteForm.dayNumber) || 1,
        question: voteForm.question,
        subtitle: voteForm.subtitle,
        closesAt: new Date(Date.now() + 12 * 3600_000).toISOString(),
        options,
      });
      setVoteForm((prev) => ({ ...prev, question: "" }));
      setVoteTab("today");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish daily vote.");
    }
  }

  async function handleBallot(voteId: string, optionId: string) {
    setError(null);
    try {
      await castSprintBallot(slug, voteId, optionId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not cast vote.");
    }
  }

  async function handleToggleMilestone(milestoneId: string, currentStatus: string) {
    setError(null);
    const nextStatus = currentStatus === "done" ? "in_progress" : "done";
    try {
      await updateSprintState(slug, {
        milestoneId,
        milestoneStatus: nextStatus,
        completedDay: nextStatus === "done" ? (detail?.currentDay ?? 1) : null,
      });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update milestone.");
    }
  }

  async function handleUnlockBuild(e: React.FormEvent) {
    e.preventDefault();
    if (!deliverableUrlInput.trim()) return;
    setError(null);
    try {
      await updateSprintState(slug, { status: "unlocked", deliverableUrl: deliverableUrlInput.trim() });
      setDeliverableUrlInput("");
      setNotice("Finished build released to backers.");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not release sprint build.");
    }
  }

  function jumpToDayLog(day: number) {
    setMobileTab("logs");
    window.requestAnimationFrame(() => {
      document.getElementById(`sprint-log-day-${day}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  const sprint = detail?.sprint;
  const countdown = formatCountdownParts(sprint?.unlocksAt ?? null, nowMs);
  const fundedPct =
    sprint && sprint.goalCents > 0 ? Math.round((sprint.raisedCents / sprint.goalCents) * 100) : 0;
  const milestonesDone = sprint ? sprint.milestones.filter((m) => m.status === "done").length : 0;
  const voteCloseDelta = detail?.activeVote ? formatShortShipDelta(detail.activeVote.closesAt, nowMs) : null;
  const isShipped = sprint?.status === "unlocked";

  const logsByDay = useMemo(() => {
    const map = new Map<number, string>();
    for (const log of detail?.logs ?? []) {
      if (!map.has(log.dayNumber)) map.set(log.dayNumber, log.id);
    }
    return map;
  }, [detail?.logs]);

  const milestonesByDay = useMemo(() => {
    const map = new Map<number, { index: number; milestone: SprintMilestone }[]>();
    (sprint?.milestones ?? []).forEach((m, idx) => {
      const target = m.status === "done" && m.completedDay ? m.completedDay : m.targetDay;
      const list = map.get(target) ?? [];
      list.push({ index: idx + 1, milestone: m });
      map.set(target, list);
    });
    return map;
  }, [sprint?.milestones]);

  const milestoneIndexByTitle = useMemo(() => {
    const map = new Map<string, { index: number; targetDay: number }>();
    (sprint?.milestones ?? []).forEach((m, idx) => {
      map.set(m.title.trim().toLowerCase(), { index: idx + 1, targetDay: m.targetDay });
    });
    return map;
  }, [sprint?.milestones]);

  const hasFreeRsvpTier = Boolean(sprint?.pledgeTiersCents.includes(0));

  return {
    signedIn: Boolean(data.session.profileId),
    detail,
    sprint,
    selectedTier,
    setSelectedTier,
    voteTab,
    setVoteTab,
    mobileTab,
    setMobileTab,
    showStudio,
    setShowStudio,
    deliverableUrlInput,
    setDeliverableUrlInput,
    logForm,
    setLogForm,
    voteForm,
    setVoteForm,
    error,
    notice,
    countdown,
    fundedPct,
    milestonesDone,
    voteCloseDelta,
    isShipped,
    logsByDay,
    milestonesByDay,
    milestoneIndexByTitle,
    hasFreeRsvpTier,
    handleBack,
    handlePostLog,
    handleCreateVote,
    handleBallot,
    handleToggleMilestone,
    handleUnlockBuild,
    jumpToDayLog,
  };
}
