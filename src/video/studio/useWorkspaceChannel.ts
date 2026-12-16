import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useApp } from "../../app/state";
import { pinStickyTabBar } from "../../app/stickyMeasure";
import { useConfirmSupportCheckout } from "../CreatorSupportControls";
import {
  getVideoStudioState,
  subscribeStudioEvents,
  updateStudioChannel,
  type PinnedItemKind,
  type StudioStateResponse,
} from "../api";
import {
  createSpotlightBoostCheckout,
  getMySpotlightBoosts,
  getStudioMonetization,
  startCreatorPayoutOnboarding,
  updateStudioMembershipPlan,
  type MySpotlightsResponse,
  type SpotlightBoostTierId,
  type SpotlightPlacement,
  type StudioMonetizationResponse,
} from "../monetizationApi";
import { useStudioLive } from "./useStudioLive";
import { useStudioVideos } from "./useStudioVideos";

export type StudioTab = "videos" | "live" | "monetization" | "settings";

export interface SpotlightFormState {
  selectedKey: string;
  placement: SpotlightPlacement;
  tierId: SpotlightBoostTierId;
  summary: string;
}

export interface MembershipPlanFormState {
  enabled: boolean;
  title: string;
  description: string;
  priceDollars: string;
  perksText: string;
}

export interface ChannelFormState {
  title: string;
  description: string;
  pinnedKind: PinnedItemKind | "";
  pinnedId: string;
}

export function useWorkspaceChannel() {
  const { toast } = useApp();
  const [searchParams] = useSearchParams();
  const initialTab: StudioTab = (() => {
    const raw = searchParams.get("tab");
    if (raw === "live" || raw === "monetization" || raw === "settings") return raw;
    return "videos";
  })();

  const [state, setState] = useState<StudioStateResponse | null>(null);
  const [monetization, setMonetization] = useState<StudioMonetizationResponse | null>(null);
  const [spotlights, setSpotlights] = useState<MySpotlightsResponse | null>(null);
  const [spotlightForm, setSpotlightForm] = useState<SpotlightFormState>({
    selectedKey: "",
    placement: "project-discovery",
    tierId: "7d",
    summary: "",
  });
  const [spotlightBusy, setSpotlightBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<StudioTab>(initialTab);
  const selectTab = (next: StudioTab) => {
    pinStickyTabBar(tabsRef.current);
    setTab(next);
  };
  const [error, setError] = useState<string | null>(null);
  const [payoutBusy, setPayoutBusy] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState<MembershipPlanFormState>({
    enabled: false,
    title: "Channel Member",
    description: "",
    priceDollars: "5",
    perksText:
      "Member badge in channel comments and live chat\nDirect recurring support for upcoming games and devlogs",
  });

  const [channelForm, setChannelForm] = useState<ChannelFormState>({
    title: "",
    description: "",
    pinnedKind: "",
    pinnedId: "",
  });
  const [savingChannel, setSavingChannel] = useState(false);
  const hydratedFormsRef = useRef(false);

  const load = useCallback(async (opts?: { background?: boolean }) => {
    try {
      const [res, mon, spot] = await Promise.all([
        getVideoStudioState(),
        opts?.background ? Promise.resolve(null) : getStudioMonetization().catch(() => null),
        opts?.background ? Promise.resolve(null) : getMySpotlightBoosts().catch(() => null),
      ]);
      setState(res);
      if (!opts?.background || !hydratedFormsRef.current) {
        hydratedFormsRef.current = true;
        setChannelForm({
          title: res.channel.title,
          description: res.channel.description,
          pinnedKind: res.channel.pinnedItem?.kind ?? "",
          pinnedId: res.channel.pinnedItem?.id ?? "",
        });
      }
      if (mon) {
        setMonetization(mon);
        setPlanForm({
          enabled: mon.membershipPlan.enabled,
          title: mon.membershipPlan.title,
          description: mon.membershipPlan.description,
          priceDollars: String(Math.round(mon.membershipPlan.priceCents / 100)),
          perksText: mon.membershipPlan.perks.join("\n"),
        });
      }
      if (spot) {
        setSpotlights(spot);
        setSpotlightForm((prev) => {
          if (prev.selectedKey || spot.boostable.length === 0) return prev;
          const first = spot.boostable[0];
          return {
            ...prev,
            selectedKey: `${first.targetKind}:${first.targetId}`,
            placement: first.defaultPlacement,
          };
        });
      }
      if (!opts?.background) setError(null);
    } catch (err: unknown) {
      if (!opts?.background) {
        setError(err instanceof Error ? err.message : "Could not load channel studio.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCheckoutConfirmed = useCallback(
    (msg: string) => {
      toast?.(msg);
      void load();
    },
    [load, toast],
  );
  const handleCheckoutError = useCallback(
    (msg: string) => {
      toast?.(msg);
    },
    [toast],
  );
  useConfirmSupportCheckout(handleCheckoutConfirmed, handleCheckoutError);

  // Real-time SSE updates: auto-refreshes immediately when OBS connects/disconnects,
  // a VOD replay finishes processing, or a Showdown invite arrives.
  // Also refreshes on window focus/visibility and periodically while Go Live is open
  // so multi-instance deployments stay in sync without manual page refreshes.
  useEffect(() => {
    const refresh = () => {
      void load({ background: true });
    };
    const unsub = subscribeStudioEvents(refresh);
    const onFocus = () => refresh();
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      unsub();
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  const hasLiveInput = Boolean(state?.channel.hasLiveInput);
  useEffect(() => {
    if (!hasLiveInput) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void load({ background: true });
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [hasLiveInput, load]);

  const videos = useStudioVideos(load);
  const live = useStudioLive(load);

  async function handleSaveChannel(e: React.FormEvent) {
    e.preventDefault();
    setSavingChannel(true);
    try {
      const updated = await updateStudioChannel({
        title: channelForm.title.trim(),
        description: channelForm.description.trim(),
        pinnedItemKind: channelForm.pinnedKind || null,
        pinnedItemId: channelForm.pinnedKind ? channelForm.pinnedId || null : null,
      });
      setState(updated);
      toast?.("Channel settings saved.");
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not save channel settings.");
    } finally {
      setSavingChannel(false);
    }
  }

  async function handleConnectPayouts() {
    setPayoutBusy(true);
    try {
      const res = await startCreatorPayoutOnboarding("/workspace/channel?tab=monetization&payout=return");
      window.location.assign(res.url);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not start Stripe payout setup.");
      setPayoutBusy(false);
    }
  }

  async function handleSaveMembershipPlan(e: React.FormEvent) {
    e.preventDefault();
    setSavingPlan(true);
    const priceCents = Math.round((Number(planForm.priceDollars) || 0) * 100);
    if (priceCents < 300 || priceCents > 10_000) {
      toast?.("Monthly membership price must be between $3 and $100.");
      setSavingPlan(false);
      return;
    }
    const perks = planForm.perksText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 6);
    try {
      await updateStudioMembershipPlan({
        enabled: planForm.enabled,
        title: planForm.title.trim(),
        description: planForm.description.trim(),
        priceCents,
        perks,
      });
      toast?.(
        planForm.enabled
          ? "Channel Membership is live on your channel."
          : "Channel Membership settings saved.",
      );
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not save Channel Membership settings.");
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleLaunchSpotlight(e: React.FormEvent) {
    e.preventDefault();
    const item = spotlights?.boostable.find(
      (entry) => `${entry.targetKind}:${entry.targetId}` === spotlightForm.selectedKey,
    );
    if (!item) {
      toast?.("Choose a published item to boost.");
      return;
    }
    setSpotlightBusy(true);
    try {
      const res = await createSpotlightBoostCheckout({
        targetKind: item.targetKind,
        targetId: item.targetId,
        placement: spotlightForm.placement,
        tierId: spotlightForm.tierId,
        ...(spotlightForm.summary.trim() ? { summary: spotlightForm.summary.trim() } : {}),
      });
      window.location.assign(res.checkoutUrl);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not start Launch Boost checkout.");
      setSpotlightBusy(false);
    }
  }

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast?.(`${label} copied.`);
    } catch {
      toast?.(`Could not copy ${label.toLowerCase()}.`);
    }
  }

  const ch = state?.channel;
  const quota = state?.quota;
  const routingStreams = state?.routingOptions?.streams ?? [];
  const routingShowdowns = state?.routingOptions?.showdowns ?? [];
  const activeRouteKind =
    ch?.liveRouteKind ??
    (ch?.activeShowdownSlug ? "showdown" : ch?.activeStreamSlug ? "code_with_me" : null);
  const isRoutedLive = ch?.liveStatus === "live" && Boolean(activeRouteKind);
  const activeDestinationHref =
    isRoutedLive && activeRouteKind === "showdown" && ch?.activeShowdownSlug
      ? `/showdowns/${encodeURIComponent(ch.activeShowdownSlug)}`
      : isRoutedLive && ch?.activeStreamSlug
        ? `/live/${encodeURIComponent(ch.activeStreamSlug)}`
        : null;
  const activeDestinationLabel =
    isRoutedLive && activeRouteKind === "showdown"
      ? "Open Showdown Arena"
      : isRoutedLive && activeRouteKind === "code_with_me"
        ? "Open Live Room"
        : null;

  return {
    state,
    ch,
    quota,
    monetization,
    spotlights,
    spotlightForm,
    setSpotlightForm,
    spotlightBusy,
    loading,
    tabsRef,
    tab,
    selectTab,
    error,
    payoutBusy,
    savingPlan,
    planForm,
    setPlanForm,
    channelForm,
    setChannelForm,
    savingChannel,
    routingStreams,
    routingShowdowns,
    activeRouteKind,
    isRoutedLive,
    activeDestinationHref,
    activeDestinationLabel,
    handleSaveChannel,
    handleConnectPayouts,
    handleSaveMembershipPlan,
    handleLaunchSpotlight,
    copyText,
    ...videos,
    ...live,
  };
}
