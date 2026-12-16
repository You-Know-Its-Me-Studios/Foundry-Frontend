import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useApp } from "../../app/state";
import { respondShowdownInvite } from "../../creator-platform/api";
import { resolveSelectWithOther } from "../../creator-platform/CreatorToolOptions";
import {
  provisionStudioLiveInput,
  revealStudioStreamKey,
  rotateStudioStreamKey,
  routeStudioLiveStream,
} from "../api";

export interface RouteStreamFormState {
  title: string;
  projectTitle: string;
  engine: string;
  engineOther: string;
}

export function useStudioLive(load: (opts?: { background?: boolean }) => Promise<void>) {
  const { toast } = useApp();
  const navigate = useNavigate();

  const [liveBusy, setLiveBusy] = useState(false);
  const [routeBusy, setRouteBusy] = useState(false);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [routeStreamForm, setRouteStreamForm] = useState<RouteStreamFormState>({
    title: "",
    projectTitle: "",
    engine: "",
    engineOther: "",
  });

  async function handleProvisionLive() {
    setLiveBusy(true);
    try {
      const res = await provisionStudioLiveInput();
      if (res.streamKey) setRevealedKey(res.streamKey);
      toast?.("Live stream channel is ready. Paste the server URL and stream key into OBS.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not set up live streaming.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRevealKey() {
    setLiveBusy(true);
    try {
      const res = await revealStudioStreamKey();
      setRevealedKey(res.streamKey);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not load stream key.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRotateKey() {
    setLiveBusy(true);
    try {
      const res = await rotateStudioStreamKey();
      setRevealedKey(res.streamKey);
      toast?.("Stream key rotated. Update OBS with the new key before your next broadcast.");
      await load();
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not rotate stream key.");
    } finally {
      setLiveBusy(false);
    }
  }

  async function handleRouteToExistingStream(streamSlug: string) {
    setRouteBusy(true);
    try {
      const res = await routeStudioLiveStream({ kind: "code_with_me", streamSlug });
      await load({ background: true });
      if (res.href) navigate(res.href);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not route stream to Code with Me.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleRouteToNewCodeWithMe(e: React.FormEvent) {
    e.preventDefault();
    const engine = resolveSelectWithOther(routeStreamForm.engine, routeStreamForm.engineOther);
    if (!routeStreamForm.title.trim() || !routeStreamForm.projectTitle.trim()) {
      toast?.("Enter both a stream title and project name.");
      return;
    }
    if (!engine) {
      toast?.("Select or enter an engine.");
      return;
    }
    setRouteBusy(true);
    try {
      const res = await routeStudioLiveStream({
        kind: "code_with_me",
        title: routeStreamForm.title.trim(),
        projectTitle: routeStreamForm.projectTitle.trim(),
        engine,
      });
      await load({ background: true });
      if (res.href) navigate(res.href);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not start Code with Me stream.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleRouteToShowdown(showdownSlug: string) {
    setRouteBusy(true);
    try {
      const res = await routeStudioLiveStream({ kind: "showdown", showdownSlug });
      await load({ background: true });
      if (res.href) navigate(res.href);
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not route stream into this Showdown.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleUnrouteLive() {
    setRouteBusy(true);
    try {
      await routeStudioLiveStream({ kind: "unroute" });
      toast?.("Broadcast returned to private preview. Your OBS signal is still connected.");
      await load({ background: true });
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not unroute broadcast.");
    } finally {
      setRouteBusy(false);
    }
  }

  async function handleRespondShowdownInvite(showdownSlug: string, decision: "accept" | "decline") {
    setRouteBusy(true);
    try {
      await respondShowdownInvite(showdownSlug, decision);
      toast?.(
        decision === "accept"
          ? "Showdown invite accepted. You can route your live broadcast to your station."
          : "Showdown invite declined.",
      );
      await load({ background: true });
    } catch (err: unknown) {
      toast?.(err instanceof Error ? err.message : "Could not respond to Showdown invite.");
    } finally {
      setRouteBusy(false);
    }
  }

  return {
    liveBusy,
    routeBusy,
    revealedKey,
    setRevealedKey,
    routeStreamForm,
    setRouteStreamForm,
    handleProvisionLive,
    handleRevealKey,
    handleRotateKey,
    handleRouteToExistingStream,
    handleRouteToNewCodeWithMe,
    handleRouteToShowdown,
    handleUnrouteLive,
    handleRespondShowdownInvite,
  };
}
