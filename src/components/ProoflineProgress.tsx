import type { ReactNode } from "react";
import { CheckCircle, Circle } from "@/components/icons";
import { useExpansion } from "../app/expansion";
import { trustApi, type ProoflineStatus } from "../services/trust";
import { Link } from "./ApplicationNavigation";
import { PROOFLINE_APPROVED_LABEL, ProoflineBadge } from "./BrandMarks";
import { ErrorBox } from "./ui";
import { HintTip } from "./ui/hint-tip";
import styles from "./ProoflineProgress.module.css";

function Milestone({ met, title, children, action }: { met: boolean; title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <li className={styles.milestone} data-met={met ? "true" : "false"}>
      {met ? (
        <CheckCircle size={20} weight="fill" className={styles.done} aria-label="Complete" />
      ) : (
        <Circle size={20} className={styles.open} aria-label="Not yet complete" />
      )}
      <div className={styles.copy}>
        <strong>{title}</strong>
        <span className="small muted">{children}</span>
        {!met && action}
      </div>
    </li>
  );
}

function Checklist({ status }: { status: ProoflineStatus }) {
  const { identityVerified, shippedWork, communityTraction, standingAndPresence } = status.milestones;
  const missing = [
    !standingAndPresence.hasAvatar && "a profile photo",
    !standingAndPresence.hasBio && "a bio"
  ].filter(Boolean);
  return (
    <ul className={styles.list}>
      <Milestone
        met={identityVerified.met}
        title="Identity verified"
        action={
          <Link className="text-link" to="/workspace/security#identity">
            Verify Identity
          </Link>
        }
      >
        {identityVerified.met ? "Your identity is verified." : "Verify your identity in Security."}
      </Milestone>
      <Milestone
        met={shippedWork.met}
        title="Shipped & Package X-Ray cleared"
        action={
          <Link className="text-link" to="/workspace/store">
            Publish Work
          </Link>
        }
      >
        {Math.min(shippedWork.count, shippedWork.target)} / {shippedWork.target} published product or course
      </Milestone>
      <Milestone met={communityTraction.met} title="Community traction">
        {communityTraction.teamRoles >= 1
          ? "You have an accepted role on a public project team."
          : `${Math.min(communityTraction.uniqueUsers, communityTraction.target)} / ${communityTraction.target} unique members across your products and courses, or 1 accepted public team role`}
      </Milestone>
      <Milestone
        met={standingAndPresence.met}
        title="Complete profile & good standing"
        action={
          (!standingAndPresence.hasAvatar || !standingAndPresence.hasBio) && (
            <Link className="text-link" to="/workspace/settings?tab=profile">
              Edit Profile
            </Link>
          )
        }
      >
        {standingAndPresence.met
          ? "Your profile is complete and your account is in good standing."
          : [
              missing.length ? `Add ${missing.join(" and ")}.` : "",
              standingAndPresence.cleanStanding ? "" : "Your account has an active restriction."
            ]
              .filter(Boolean)
              .join(" ")}
      </Milestone>
    </ul>
  );
}

/** Workspace: the member's own Proofline progress, read fresh from their records. `version`
 * changes when the saved profile does, so a new photo or bio shows here at once. */
export function ProoflineProgress({ profileId, version }: { profileId: string; version: string }) {
  const state = useExpansion(`own-proofline:${profileId}:${version}`, () => trustApi.ownProofline());
  if (state.error) return <ErrorBox error={state.error} retry={() => void state.refresh()} />;
  const status = state.data;
  if (!status) return null;
  return (
    <section
      className={styles.card}
      data-earned={status.earned ? "true" : "false"}
      aria-labelledby="proofline-progress-heading"
    >
      <header className={styles.header}>
        <ProoflineBadge
          size="icon"
          earned={status.earned}
          iconSize={32}
          label=""
          title={status.earned ? PROOFLINE_APPROVED_LABEL : undefined}
        />
        <div>
          <h2 id="proofline-progress-heading">
            {status.earned ? "Proofline Approved" : "Proofline Progress"}
            <HintTip term="proofline" align="start" />
          </h2>
          <p className="small muted">
            {status.earned
              ? "Your Proofline badge is live on your Profile, Storefront and Package X-Ray cards."
              : `${status.completedCount} of ${status.totalCount} milestones complete`}{" "}
            <Link className="text-link" to="/help/foundry/security-and-trust#proofline">
              About Proofline
            </Link>
          </p>
        </div>
      </header>
      {!status.earned && <Checklist status={status} />}
    </section>
  );
}
