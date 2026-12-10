import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, LockSimple, Warning } from "@/components/icons";
import { useApp } from "../../app/state";
import { glintPath } from "../../domain/origins";
import { authClient } from "../../services/api";
import { GlintEmpty, GlintLoader } from "../brand";
import { GlintError } from "../GlintPages";
import { useGlintMe } from "../GlintApp";
import { useSignIn } from "../sign-in";
import type { GlintGame, StudioUpload } from "../api";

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

export const STATE_LABELS: Record<GlintGame["state"], string> = {
  draft: "Private draft",
  published: "Public",
  delisted: "Private draft",
  hidden: "Removed by Foundry",
};

/** Uploads still moving through server-side inspection and Package X-Ray. */
export const working = (upload?: StudioUpload) =>
  !!upload && ["quarantined", "scanning", "inspecting", "inspection_passed"].includes(upload.state);

/** A status stamp: a square dot, an icon and the word (Public, Private draft, Removed by Foundry). */
export function VisibilityPill({ state }: { state: GlintGame["state"] }) {
  const isPublic = state === "published";
  const isHidden = state === "hidden";
  const tone = isPublic ? "is-ready" : isHidden ? "is-blocked" : "is-draft";
  return (
    <span className={`glint-neutral-pill studio-status-badge ${tone}`}>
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
  return <GlintError message={error} retry={retry} />;
}

/** Unauthorized Studio deep-link screen: leaks zero private game titles or metadata. */
export function StudioUnauthorized() {
  const { account, toast } = useApp(),
    { reload } = useGlintMe(),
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
    <div className="glint-page glint-narrow">
      <GlintEmpty
        heading="h1"
        title="You don't have access to this Studio page"
        action={
          <div className="glint-actions">
            <button type="button" className="glint-button" disabled={busy} onClick={() => void switchAccount()}>
              Switch account
            </button>
            <Link className="glint-button" to={glintPath("/")}>
              Back to Glint
            </Link>
          </div>
        }
      >
        <p>Sign in with the creator account that owns this game, or return to Glint.</p>
      </GlintEmpty>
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
    <div className="glint-page studio-sheet">
      <header className="studio-head">
        <div className="studio-head-copy">
          <h1>{title}</h1>
          <p className="glint-muted">{lede}</p>
        </div>
      </header>
      {children}
    </div>
  );
}

export function StudioSignedOut() {
  const { appLoading } = useApp();
  const signIn = useSignIn();
  if (appLoading) return <GlintLoader label="Loading Glint Studio…" />;
  return (
    <div className="glint-page">
      <GlintEmpty
        heading="h1"
        title="Glint Studio"
        action={
          <button type="button" className="glint-button glint-button-accent" onClick={signIn}>
            Sign In
          </button>
        }
      >
        <p>Upload builds and manage your games on Glint.</p>
      </GlintEmpty>
    </div>
  );
}
