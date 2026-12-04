import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, LockSimple, Warning } from "@/components/icons";
import { useApp } from "../../app/state";
import { ServiceError } from "../../domain/models";
import { FOUNDRY_ORIGIN, playPath } from "../../domain/origins";
import { authClient } from "../../services/api";
import { PlayEmpty } from "../brand";
import { PlayError } from "../PlayPages";
import { usePlayMe, useSignIn } from "../PlayApp";
import type { PlayGame, StudioUpload } from "../api";

export const CONTROLS = [
  ["keyboard", "Keyboard"],
  ["gamepad", "Controller"],
  ["touch", "Touch"],
] as const;

export const ORIENTATIONS = [
  ["landscape", "Landscape"],
  ["portrait", "Portrait"],
  ["any", "Any orientation"],
] as const;

/** Where a game plays. Desktop Only is hidden and blocked on mobile/app; Mobile Only is hidden and blocked on desktop. */
export const SCREENS = [
  ["desktop", "Desktop Only", "Built for desktop computers. Hidden on mobile and the app."],
  ["both", "Desktop and Mobile", "Works on desktop and touch devices. Adds the Optimized for Mobile tag."],
  ["mobile", "Mobile Only", "Phones and tablets only. Hidden on desktop."],
] as const;

export const STATE_LABELS: Record<PlayGame["state"], string> = {
  draft: "Private draft",
  published: "Public",
  delisted: "Private draft",
  hidden: "Removed by Foundry",
};

/** Uploads still moving through storage, inspection and Package X-Ray. */
export const working = (upload?: StudioUpload) =>
  !!upload && ["uploading", "quarantined", "scanning", "inspecting", "inspection_passed"].includes(upload.state);

/** A status stamp: a square dot, an icon and the word (Public, Private draft, Removed by Foundry). */
export function VisibilityPill({ state }: { state: PlayGame["state"] }) {
  const isPublic = state === "published";
  const isHidden = state === "hidden";
  const tone = isPublic ? "is-ready" : isHidden ? "is-blocked" : "is-draft";
  return (
    <span className={`play-neutral-pill studio-status-badge ${tone}`}>
      <span className="studio-status-square" aria-hidden="true" />
      {isPublic ? (
        <Check size={13} aria-hidden="true" />
      ) : isHidden ? (
        <Warning size={13} aria-hidden="true" />
      ) : (
        <LockSimple size={13} aria-hidden="true" />
      )}
      {STATE_LABELS[state]}
    </span>
  );
}

export function StudioError({ error, retry }: { error: string; retry?: () => void }) {
  return <PlayError message={error} retry={retry} />;
}

export function useStudioAccess(error?: unknown) {
  return error instanceof ServiceError && error.code === "ONBOARDING_REQUIRED";
}

/** A Studio request refused because the account has not finished Foundry setup. */
export const needsSetup = (resource: { code?: string; error?: string }) =>
  resource.code === "ONBOARDING_REQUIRED" || /setup/i.test(resource.error || "");

/** `embedded` is for a page that already has its own heading above this notice. */
export function SetupRequired({ embedded = false }: { embedded?: boolean }) {
  const notice = (
    <PlayEmpty
      heading={embedded ? "h2" : "h1"}
      title="Finish your Foundry setup to publish games"
      action={
        <a className="play-button play-button-accent" href={`${FOUNDRY_ORIGIN}/onboarding`}>
          Finish setup
        </a>
      }
    >
      <p>Publishing games uses your Foundry creator profile. Finish Foundry setup first.</p>
    </PlayEmpty>
  );
  return embedded ? notice : <div className="play-page">{notice}</div>;
}

/** Unauthorized Studio deep-link screen: leaks zero private game titles or metadata. */
export function StudioUnauthorized() {
  const { account, toast } = useApp(),
    { reload } = usePlayMe(),
    signIn = useSignIn();
  const [busy, setBusy] = useState(false);

  const switchAccount = async () => {
    if (!account) {
      signIn();
      return;
    }
    setBusy(true);
    try {
      await authClient.logout();
      reload();
      signIn();
    } catch {
      toast("Could not switch accounts. Try again.");
      setBusy(false);
    }
  };

  return (
    <div className="play-page play-narrow">
      <PlayEmpty
        heading="h1"
        title="You don't have access to this Studio page"
        action={
          <div className="play-actions">
            <button type="button" className="play-button" disabled={busy} onClick={() => void switchAccount()}>
              Switch account
            </button>
            <Link className="play-button" to={playPath("/")}>
              Back to Glint
            </Link>
          </div>
        }
      >
        <p>Sign in with the creator account that owns this game, or return to Glint.</p>
      </PlayEmpty>
    </div>
  );
}

/** One entry on a Studio sheet: its name in the margin column, its fields and facts beside it. */
export function Section({ title, children, id }: { title: string; children: ReactNode; id?: string }) {
  return (
    <section className="studio-entry" id={id} aria-label={title}>
      <h2>{title}</h2>
      <div className="studio-entry-body">{children}</div>
    </section>
  );
}

/** A Studio page outside the release log: its heading, one line about it, then its content. */
export function StudioSheet({ title, lede, children }: { title: string; lede: string; children: ReactNode }) {
  return (
    <div className="play-page studio-sheet">
      <header className="studio-head">
        <div className="studio-head-copy">
          <h1>{title}</h1>
          <p className="play-muted">{lede}</p>
        </div>
      </header>
      {children}
    </div>
  );
}

export function StudioSignedOut() {
  const signIn = useSignIn();
  return (
    <div className="play-page">
      <PlayEmpty
        heading="h1"
        title="Glint Studio"
        action={
          <button type="button" className="play-button play-button-accent" onClick={signIn}>
            Sign In
          </button>
        }
      >
        <p>Upload builds and manage your games on Glint.</p>
      </PlayEmpty>
    </div>
  );
}
