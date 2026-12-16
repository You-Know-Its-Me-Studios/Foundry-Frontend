import React, { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useApp } from "../../app/state";
import { useConfirmSupportCheckout } from "../../video/CreatorSupportControls";
import { createPitchBoostCheckout } from "../../video/monetizationApi";
import { AI_STACK_OPTIONS, resolveSelectWithOther } from "../CreatorToolSelect";
import {
  getCreatorStream,
  postStreamMessage,
  setStreamActivePitch,
  shipStreamFeature,
  submitStreamPitch,
  subscribeCreatorEvents,
  toggleStreamPitchVote,
  updateCreatorStream,
  type CreatorStreamDetail,
} from "../api";

export function useStreamDetail() {
  const { slug = "" } = useParams();
  const { data } = useApp();
  const [detail, setDetail] = useState<CreatorStreamDetail | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [railTab, setRailTab] = useState<"chat" | "pitches">("chat");
  const [mobileTab, setMobileTab] = useState<"chat" | "pitches" | "checkpoints">("chat");
  const [sort, setSort] = useState<"top" | "new">("top");
  const [pitchesOnlyChat, setPitchesOnlyChat] = useState(false);
  const [pitchInput, setPitchInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [shipSummary, setShipSummary] = useState("");
  const [hostAiTool, setHostAiTool] = useState("");
  const [hostAiOther, setHostAiOther] = useState("");
  const [aiSaving, setAiSaving] = useState(false);
  const [showHostControls, setShowHostControls] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [boostingPitchId, setBoostingPitchId] = useState<string | null>(null);
  const [boostBusy, setBoostBusy] = useState(false);
  const [seekTarget, setSeekTarget] = useState<{ seconds: number; reqId: number } | null>(null);
  const playerSectionRef = useRef<HTMLDivElement | null>(null);

  function handleJumpToChapter(seconds: number) {
    setSeekTarget((prev) => ({ seconds, reqId: (prev?.reqId ?? 0) + 1 }));
    playerSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const load = useCallback(() => {
    if (!slug) return;
    getCreatorStream(slug, sort)
      .then((res) => {
        setDetail(res);
        const currentAi = res.stream.aiTool.trim();
        if (!currentAi) {
          setHostAiTool("None");
          setHostAiOther("");
        } else if ((AI_STACK_OPTIONS as readonly string[]).includes(currentAi)) {
          setHostAiTool(currentAi);
          setHostAiOther("");
        } else {
          setHostAiTool("__other__");
          setHostAiOther(currentAi);
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load stream."));
  }, [slug, sort]);

  useEffect(() => {
    load();
  }, [load]);

  const isLiveStream = detail?.stream.status === "live";
  useEffect(() => {
    if (!isLiveStream) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isLiveStream]);

  useEffect(() => {
    if (!slug) return;
    return subscribeCreatorEvents(`/creator-platform/streams/${encodeURIComponent(slug)}/events`, load);
  }, [slug, load]);

  const handleSupportConfirmed = useCallback(
    (msg: string) => {
      setNotice(msg);
      load();
    },
    [load],
  );
  const handleSupportError = useCallback((msg: string) => setError(msg), []);
  useConfirmSupportCheckout(handleSupportConfirmed, handleSupportError);

  async function handleBoostPitch(amountCents: number, pitchId?: string) {
    if (!slug) return;
    if (!pitchId && pitchInput.trim().length < 4) {
      setError("Enter a pitch idea (at least 4 characters) to boost.");
      return;
    }
    setBoostBusy(true);
    setError(null);
    try {
      const res = await createPitchBoostCheckout(slug, {
        ...(pitchId ? { pitchId } : { body: pitchInput.trim() }),
        amountCents,
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not start Pitch Boost checkout.");
      setBoostBusy(false);
    }
  }

  async function handleSubmitPitch(e: React.FormEvent) {
    e.preventDefault();
    if (!pitchInput.trim()) return;
    setError(null);
    try {
      await submitStreamPitch(slug, pitchInput.trim());
      setPitchInput("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not submit pitch.");
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setError(null);
    try {
      await postStreamMessage(slug, chatInput.trim());
      setChatInput("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not send chat message.");
    }
  }

  async function handleVote(pitchId: string) {
    setError(null);
    try {
      await toggleStreamPitchVote(slug, pitchId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update vote.");
    }
  }

  async function handleActivatePitch(pitchId: string | null) {
    setError(null);
    try {
      await setStreamActivePitch(slug, pitchId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update active build.");
    }
  }

  async function handleShip(e: React.FormEvent) {
    e.preventDefault();
    const summary = shipSummary.trim() || detail?.activePitch?.body || "";
    if (!summary) return;
    setError(null);
    try {
      await shipStreamFeature(slug, { summary, pitchId: detail?.activePitch?.id ?? null });
      setShipSummary("");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not log shipped item.");
    }
  }

  async function handleEndStream() {
    if (!detail) return;
    setError(null);
    try {
      await updateCreatorStream(slug, { status: "ended" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not end stream.");
    }
  }

  async function handleUpdateAiTool(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    const resolved = resolveSelectWithOther(hostAiTool, hostAiOther);
    const nextAiTool = !resolved || resolved === "None" ? "" : resolved;
    setAiSaving(true);
    setError(null);
    try {
      await updateCreatorStream(slug, { aiTool: nextAiTool });
      setNotice(nextAiTool ? `Live AI stack updated to ${nextAiTool}.` : "AI tools cleared (streaming without AI).");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update AI tool.");
    } finally {
      setAiSaving(false);
    }
  }

  async function handleTurnOffAi() {
    setAiSaving(true);
    setError(null);
    try {
      await updateCreatorStream(slug, { aiTool: "" });
      setNotice("AI tools turned off (streaming without AI).");
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not clear AI tool.");
    } finally {
      setAiSaving(false);
    }
  }

  const stream = detail?.stream;
  const signedIn = Boolean(data.session.profileId);
  const visibleMessages = (detail?.messages ?? []).filter((m) =>
    !pitchesOnlyChat ? true : m.kind === "pitch" || m.kind === "boost",
  );
  const canBoostPitches = Boolean(
    detail &&
      !detail.isHost &&
      signedIn &&
      detail.support?.tippingEnabled &&
      stream?.status !== "ended",
  );
  const pitchVoteMap = new Map((detail?.pitches ?? []).map((p) => [p.id, p]));
  const topPitch = detail?.pitches[0] ?? null;
  const shippedChrono = detail ? [...detail.shipped].reverse() : [];
  const nextCheckpointNum = (detail?.shipped.length ?? 0) + 1;

  function openPitchQueue() {
    setRailTab("pitches");
    setMobileTab("pitches");
  }

  return {
    detail,
    stream,
    signedIn,
    nowMs,
    railTab,
    setRailTab,
    mobileTab,
    setMobileTab,
    sort,
    setSort,
    pitchesOnlyChat,
    setPitchesOnlyChat,
    pitchInput,
    setPitchInput,
    chatInput,
    setChatInput,
    shipSummary,
    setShipSummary,
    hostAiTool,
    setHostAiTool,
    hostAiOther,
    setHostAiOther,
    aiSaving,
    showHostControls,
    setShowHostControls,
    error,
    setError,
    notice,
    setNotice,
    boostingPitchId,
    setBoostingPitchId,
    boostBusy,
    seekTarget,
    playerSectionRef,
    visibleMessages,
    canBoostPitches,
    pitchVoteMap,
    topPitch,
    shippedChrono,
    nextCheckpointNum,
    load,
    handleJumpToChapter,
    handleBoostPitch,
    handleSubmitPitch,
    handleSendChat,
    handleVote,
    handleActivatePitch,
    handleShip,
    handleEndStream,
    handleUpdateAiTool,
    handleTurnOffAi,
    openPitchQueue,
  };
}
