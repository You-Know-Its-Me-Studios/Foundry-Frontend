import React, { useCallback, useEffect, useMemo, useState } from "react";
import { getVideoStudioState, type CreatorVideoItem } from "../../video/api";
import { formatCountdownParts } from "../CreatorShell";
import {
  addSeriesEpisode,
  createSeriesPoll,
  getEpisodicSeries,
  postSeriesTheory,
  setEpisodeProgress,
  setTheoryVerdict,
  toggleSeriesFollow,
  toggleTheoryVote,
  updateSeriesEpisode,
  voteSeriesPoll,
  type EpisodicSeriesDetail,
  type EpisodicSeriesTrackItem,
  type EpisodicTheory,
} from "../api";
import {
  deriveDetailStatus,
  useConditionalClockTick,
  type MobileDetailTab,
  type VerdictFilter,
} from "./helpers";

export interface VerdictDraftState {
  verdict: "holding" | "confirmed" | "sunk";
  creatorReply: string;
}

export interface TheoryFormState {
  title: string;
  body: string;
  spoilerThroughEpisode: string;
  evidenceEpisodes: number[];
}

export interface EpisodeFormState {
  seasonNumber: string;
  episodeNumber: string;
  title: string;
  synopsis: string;
  durationMinutes: string;
  airsAt: string;
  status: "aired" | "scheduled";
  cliffhangerTeaser: string;
  recapSummary: string;
  videoId: string;
  withholdTitleUntilPreviousAirs: boolean;
}

export interface PollFormState {
  episodeNumber: string;
  prompt: string;
  question: string;
  options: string;
}

export function useSeriesDetail(slug: string) {
  const [detail, setDetail] = useState<EpisodicSeriesDetail | null>(null);
  const [revealSpoilers, setRevealSpoilers] = useState(false);
  const [verdictFilter, setVerdictFilter] = useState<VerdictFilter>("all");
  const [selectedSeason, setSelectedSeason] = useState(1);
  const [mobileTab, setMobileTab] = useState<MobileDetailTab>("episodes");
  const [showCreatorDrawer, setShowCreatorDrawer] = useState(false);
  const [showTheoryComposer, setShowTheoryComposer] = useState(false);
  const [studioVideos, setStudioVideos] = useState<CreatorVideoItem[]>([]);
  const [openVideoEpId, setOpenVideoEpId] = useState<string | null>(null);
  const [editingVerdictId, setEditingVerdictId] = useState<string | null>(null);
  const [verdictDraft, setVerdictDraft] = useState<VerdictDraftState>({
    verdict: "confirmed",
    creatorReply: "",
  });
  const [theoryForm, setTheoryForm] = useState<TheoryFormState>({
    title: "",
    body: "",
    spoilerThroughEpisode: "1",
    evidenceEpisodes: [1],
  });
  const [epForm, setEpForm] = useState<EpisodeFormState>({
    seasonNumber: "1",
    episodeNumber: "1",
    title: "",
    synopsis: "",
    durationMinutes: "30",
    airsAt: new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 16),
    status: "aired",
    cliffhangerTeaser: "",
    recapSummary: "",
    videoId: "",
    withholdTitleUntilPreviousAirs: false,
  });
  const [pollForm, setPollForm] = useState<PollFormState>({
    episodeNumber: "1",
    prompt: "",
    question: "",
    options: "",
  });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!slug) return;
    getEpisodicSeries(slug, { revealSpoilers, verdict: verdictFilter })
      .then((res) => {
        setDetail(res);
        const defaultEp = Math.max(1, res.viewerProgress.highestCompletedEpisodeNumber || 1);
        setTheoryForm((prev) => ({
          ...prev,
          spoilerThroughEpisode: String(defaultEp),
          evidenceEpisodes: prev.evidenceEpisodes.length > 0 ? prev.evidenceEpisodes : [defaultEp],
        }));
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load series."));
  }, [slug, revealSpoilers, verdictFilter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!detail?.isCreator || !showCreatorDrawer || typeof getVideoStudioState !== "function") return;
    getVideoStudioState()
      .then((res) =>
        setStudioVideos(
          (res.videos || []).filter((v) => v.status !== "removed" && v.visibility !== "private"),
        ),
      )
      .catch(() => undefined);
  }, [detail?.isCreator, showCreatorDrawer]);

  const shouldTickClock = useMemo(() => {
    const nextAirs = detail?.nextEpisode?.airsAt ? Date.parse(detail.nextEpisode.airsAt) : 0;
    const pollCloses = detail?.activePoll?.closesAt ? Date.parse(detail.activePoll.closesAt) : 0;
    const now = Date.now();
    return nextAirs > now || pollCloses > now;
  }, [detail?.nextEpisode?.airsAt, detail?.activePoll?.closesAt]);

  const nowMs = useConditionalClockTick(shouldTickClock, 1000);

  async function handleFollow() {
    setError(null);
    try {
      await toggleSeriesFollow(slug);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update follow.");
    }
  }

  async function handleToggleEpisodePlayed(episodeId: string, currentlyCompleted: boolean) {
    setError(null);
    try {
      await setEpisodeProgress(slug, episodeId, !currentlyCompleted);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save episode progress.");
    }
  }

  async function handleAirEpisode(episodeId: string) {
    setError(null);
    try {
      await updateSeriesEpisode(slug, episodeId, { status: "aired" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not publish episode.");
    }
  }

  async function handleAddEpisode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await addSeriesEpisode(slug, {
        seasonNumber: Number(epForm.seasonNumber) || 1,
        episodeNumber: Number(epForm.episodeNumber) || 1,
        title: epForm.title,
        synopsis: epForm.synopsis,
        durationMinutes: Number(epForm.durationMinutes) || 30,
        airsAt: new Date(epForm.airsAt).toISOString(),
        status: epForm.status,
        cliffhangerTeaser: epForm.cliffhangerTeaser,
        recapSummary: epForm.recapSummary,
        videoId: epForm.videoId || null,
        withholdTitleUntilPreviousAirs: epForm.withholdTitleUntilPreviousAirs,
      });
      setEpForm((prev) => ({
        ...prev,
        episodeNumber: String((Number(prev.episodeNumber) || 1) + 1),
        title: "",
        synopsis: "",
        cliffhangerTeaser: "",
        recapSummary: "",
        videoId: "",
      }));
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not add episode.");
    }
  }

  async function handleCreatePoll(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const options = pollForm.options
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await createSeriesPoll(slug, {
        episodeNumber: Number(pollForm.episodeNumber) || 1,
        prompt: pollForm.prompt,
        question: pollForm.question,
        options,
      });
      setPollForm({ episodeNumber: "1", prompt: "", question: "", options: "" });
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not create cliffhanger poll.");
    }
  }

  async function handlePostTheory(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const spoilerEp = Math.max(1, Number(theoryForm.spoilerThroughEpisode) || 1);
    const evidence =
      theoryForm.evidenceEpisodes.length > 0 ? theoryForm.evidenceEpisodes : [spoilerEp];
    try {
      await postSeriesTheory(slug, {
        title: theoryForm.title,
        body: theoryForm.body,
        spoilerThroughEpisode: spoilerEp,
        evidenceEpisodes: evidence,
      });
      setTheoryForm((prev) => ({ ...prev, title: "", body: "" }));
      setShowTheoryComposer(false);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not post theory.");
    }
  }

  async function handleTheoryVote(theoryId: string) {
    setError(null);
    try {
      await toggleTheoryVote(slug, theoryId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not upvote theory.");
    }
  }

  function openVerdictEditor(t: EpisodicTheory) {
    if (editingVerdictId === t.id) {
      setEditingVerdictId(null);
      return;
    }
    setEditingVerdictId(t.id);
    setVerdictDraft({
      verdict: t.verdict,
      creatorReply: t.creatorReply ?? "",
    });
  }

  async function handleSaveVerdict(e: React.FormEvent, theoryId: string) {
    e.preventDefault();
    setError(null);
    try {
      const airedCountNow = detail?.episodes.filter((ep) => ep.status === "aired").length || 1;
      await setTheoryVerdict(slug, theoryId, {
        verdict: verdictDraft.verdict,
        verdictEpisode: airedCountNow,
        creatorReply: verdictDraft.creatorReply.trim() || null,
      });
      setEditingVerdictId(null);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update verdict.");
    }
  }

  async function handlePollVote(pollId: string, optionId: string) {
    setError(null);
    try {
      await voteSeriesPoll(slug, pollId, optionId);
      load();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not cast poll vote.");
    }
  }

  function jumpToRecap() {
    setMobileTab("poll");
    window.requestAnimationFrame(() => {
      document.getElementById("recap")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  function toggleEvidenceEp(epNum: number) {
    setTheoryForm((prev) => {
      const has = prev.evidenceEpisodes.includes(epNum);
      const next = has
        ? prev.evidenceEpisodes.filter((n) => n !== epNum)
        : [...prev.evidenceEpisodes, epNum].sort((a, b) => a - b);
      const maxEp = next.length > 0 ? Math.max(...next) : Number(prev.spoilerThroughEpisode) || 1;
      return {
        ...prev,
        evidenceEpisodes: next,
        spoilerThroughEpisode: String(Math.max(Number(prev.spoilerThroughEpisode) || 1, maxEp)),
      };
    });
  }

  const series = detail?.series;
  const allEpisodes = detail?.episodes ?? [];
  const seasonEpisodes = allEpisodes.filter((e) => e.seasonNumber === selectedSeason);
  const airedSeasonEpisodes = seasonEpisodes.filter((e) => e.status === "aired");
  const upcomingSeasonEpisodes = seasonEpisodes.filter((e) => e.status === "scheduled");
  const airedEpisodesAll = allEpisodes.filter((e) => e.status === "aired");
  const airedCount = airedEpisodesAll.length;
  const completedCount = detail?.viewerProgress.completedEpisodeIds.length ?? 0;
  const highestCompletedEp = detail?.viewerProgress.highestCompletedEpisodeNumber ?? 0;
  const nextCountdown = formatCountdownParts(detail?.nextEpisode?.airsAt ?? null, nowMs);
  const shieldEnabled = Boolean(detail?.spoilerShield.active);
  const detailStatus = detail ? deriveDetailStatus(detail) : "airing";
  const latestAiredEpisode = airedEpisodesAll.length > 0 ? airedEpisodesAll[airedEpisodesAll.length - 1]! : null;
  const firstUnplayedAiredId = airedSeasonEpisodes.find((e) => !e.completed)?.id ?? null;
  const maxSeasonEpNumber = seasonEpisodes.reduce((max, e) => Math.max(max, e.episodeNumber), 0);

  const seasonTrackItems: EpisodicSeriesTrackItem[] = seasonEpisodes.map((ep) => ({
    id: ep.id,
    seasonNumber: ep.seasonNumber,
    episodeNumber: ep.episodeNumber,
    status: ep.status,
    airsAt: ep.airsAt,
    completed: Boolean(ep.completed),
  }));

  const theoryCounts = detail?.theoryCounts ?? {
    all: detail?.theories.length ?? 0,
    holding: (detail?.theories ?? []).filter((t) => t.verdict === "holding").length,
    confirmed: (detail?.theories ?? []).filter((t) => t.verdict === "confirmed").length,
    sunk: (detail?.theories ?? []).filter((t) => t.verdict === "sunk").length,
  };

  const heroThumbUrl = latestAiredEpisode?.attachedVideo?.thumbnailUrl ?? null;
  const currentSeasonMeta = series?.seasons.find((s) => s.number === selectedSeason) ?? series?.seasons[0];

  return {
    detail,
    series,
    error,
    nowMs,
    revealSpoilers,
    setRevealSpoilers,
    verdictFilter,
    setVerdictFilter,
    selectedSeason,
    setSelectedSeason,
    mobileTab,
    setMobileTab,
    showCreatorDrawer,
    setShowCreatorDrawer,
    showTheoryComposer,
    setShowTheoryComposer,
    studioVideos,
    openVideoEpId,
    setOpenVideoEpId,
    editingVerdictId,
    setEditingVerdictId,
    verdictDraft,
    setVerdictDraft,
    theoryForm,
    setTheoryForm,
    epForm,
    setEpForm,
    pollForm,
    setPollForm,
    allEpisodes,
    seasonEpisodes,
    airedSeasonEpisodes,
    upcomingSeasonEpisodes,
    airedEpisodesAll,
    airedCount,
    completedCount,
    highestCompletedEp,
    nextCountdown,
    shieldEnabled,
    detailStatus,
    latestAiredEpisode,
    firstUnplayedAiredId,
    maxSeasonEpNumber,
    seasonTrackItems,
    theoryCounts,
    heroThumbUrl,
    currentSeasonMeta,
    handleFollow,
    handleToggleEpisodePlayed,
    handleAirEpisode,
    handleAddEpisode,
    handleCreatePoll,
    handlePostTheory,
    handleTheoryVote,
    openVerdictEditor,
    handleSaveVerdict,
    handlePollVote,
    jumpToRecap,
    toggleEvidenceEp,
  };
}
