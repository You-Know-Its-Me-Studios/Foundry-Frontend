import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { DiscordAccountStatus } from "../domain/discord";
import { discordClient } from "../services/discord";
import { Badge, DateLabel } from "./ui";
import { COMMERCIAL_ACCESS_TITLE, policyDate } from "../domain/policies";

export function DiscordEntry({
  value,
  pending,
  onAction,
  onDisconnect,
  onReport,
}: {
  value: DiscordAccountStatus;
  pending: boolean;
  onAction: (action: () => Promise<unknown>) => void;
  onDisconnect: () => void;
  onReport: () => void;
}) {
  const [review, setReview] = useState(!value.agreementSkipped);
  const [checked, setChecked] = useState(false);
  const policy =
    value.policy?.kind === "commercial-access" &&
    value.policy.title === COMMERCIAL_ACCESS_TITLE &&
    value.policy.publicVersion
      ? value.policy
      : undefined;
  const accepted = !!policy && value.accepted;
  useEffect(() => setChecked(false), [policy?.digest, value.discordUserId]);
  const roleState = (actual: boolean | null, desired: boolean) => {
    if (actual === true)
      return desired
        ? "Assigned"
        : value.sync === "failed"
          ? "Removal Failed"
          : "Removal Pending";
    if (value.sync === "failed") return "Sync Failed";
    if (desired || value.sync === "pending") return "Pending";
    return "Not Assigned";
  };
  const join = async () => {
    const result = await discordClient.join();
    if (result.url) window.location.assign(result.url);
  };
  return (
    <>
      <div className="setting-row">
        <strong>{value.connected ? value.username : "Not Connected"}</strong>
        <Badge>{value.connected ? "Connected" : "Disconnected"}</Badge>
      </div>
      {!value.connected ? (
        <>
          <p>Connect your Discord account to join the Foundry server.</p>
          <button
            className="button subtle"
            disabled={pending || value.mode === "disabled"}
            onClick={() =>
              onAction(async () =>
                window.location.assign((await discordClient.connect()).url),
              )
            }
          >
            Connect Discord
          </button>
          {(value.actualLinkedAccess ||
            value.actualAccess ||
            value.sync === "failed") && (
            <>
              <p
                role={value.sync === "failed" ? "alert" : "status"}
                className={value.sync === "failed" ? "error-box" : "info-box"}
              >
                {value.sync === "failed"
                  ? value.error ||
                    "Discord role removal failed. Check access to retry."
                  : "Discord role removal is pending."}
              </p>
              <button
                className="button subtle"
                disabled={pending}
                onClick={() => onAction(() => discordClient.sync())}
              >
                Retry Role Removal
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <div className="discord-role-grid">
            <div>
              <h3>Foundry Linked</h3>
              <Badge>
                {roleState(value.actualLinkedAccess, value.desiredLinkedAccess)}
              </Badge>
              <p>Public Channels</p>
            </div>
            <div>
              <h3>Agreement Signed</h3>
              <Badge>
                {accepted
                  ? roleState(value.actualAccess, value.desiredAccess)
                  : value.actualAccess
                    ? roleState(true, false)
                    : "Not Signed"}
              </Badge>
              <p>Paid Opportunities & Find Collaborators</p>
            </div>
          </div>
          <dl className="compact-definition">
            <div>
              <dt>Server Membership</dt>
              <dd>
                {value.inServer
                  ? "Joined"
                  : value.join.state === "pending"
                    ? "Joining"
                    : value.join.state === "failed"
                      ? "Join Failed"
                      : value.inServer === false
                        ? "Not Joined"
                        : "Checking"}
              </dd>
            </div>
            {value.inServer && (
              <div>
                <dt>Membership Screening</dt>
                <dd>{value.screeningComplete ? "Complete" : "Incomplete"}</dd>
              </div>
            )}
            <div>
              <dt>Role Sync</dt>
              <dd>
                {value.sync === "complete"
                  ? "Complete"
                  : value.sync === "failed"
                    ? "Failed"
                    : "Pending"}
              </dd>
            </div>
          </dl>
          {value.reason === "screening-pending" && (
            <p className="info-box">
              Complete Discord’s rules screening before either role can be
              assigned.
            </p>
          )}
          {value.reason === "account-ineligible" && (
            <p className="info-box">
              Verify your email and keep your Foundry account eligible to
              receive server roles.
            </p>
          )}
          {value.reason === "suspended" && (
            <p className="info-box">
              Agreement-channel access is suspended. Reconnecting or signing
              does not remove the suspension.
            </p>
          )}
          {!accepted ? (
            <section className="discord-agreement">
              <h3>{COMMERCIAL_ACCESS_TITLE}</h3>
              {!policy ? (
                <>
                  <p className="info-box">
                    The commercial agreement is not available to sign yet.
                    Public-channel access remains available.
                  </p>
                  <button
                    className="button subtle"
                    disabled={pending}
                    onClick={() =>
                      onAction(async () => {
                        await discordClient.skip();
                        setReview(false);
                      })
                    }
                  >
                    Continue Without Signing
                  </button>
                </>
              ) : review ? (
                <>
                  <p>
                    Effective {policyDate(policy.effectiveAt)} · Version{" "}
                    {policy.publicVersion}
                  </p>
                  <div
                    className="discord-agreement-text"
                    tabIndex={0}
                    role="region"
                    aria-label="Agreement Text"
                  >
                    {policy.sections?.map((section) => (
                      <section key={section.id}>
                        <h4>{section.title}</h4>
                        {section.paragraphs.map((paragraph, index) => (
                          <p key={index}>{paragraph}</p>
                        ))}
                      </section>
                    ))}
                  </div>
                  <p className="small">
                    <a className="text-link" href={policy.url}>
                      {COMMERCIAL_ACCESS_TITLE}
                    </a>
                  </p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (
                        checked &&
                        value.discordUserId &&
                        policy.sections?.length
                      )
                        onAction(async () => {
                          await discordClient.consent(
                            policy,
                            value.discordUserId,
                          );
                          setChecked(false);
                        });
                    }}
                  >
                    <label className="check-label">
                      <input
                        type="checkbox"
                        required
                        checked={checked}
                        onChange={(e) => setChecked(e.target.checked)}
                      />
                      I Have Read and Accept the {COMMERCIAL_ACCESS_TITLE}
                    </label>
                    <div className="actions">
                      <button
                        className="button"
                        disabled={
                          pending ||
                          !checked ||
                          !policy.sections?.length ||
                          value.reason === "account-ineligible"
                        }
                      >
                        Sign Agreement
                      </button>
                      <button
                        className="button subtle"
                        type="button"
                        disabled={pending}
                        onClick={() =>
                          onAction(async () => {
                            await discordClient.skip();
                            setReview(false);
                          })
                        }
                      >
                        Continue Without Signing
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <>
                  <p>Not Signed · Public Channels Only</p>
                  <button
                    className="button subtle"
                    disabled={pending}
                    onClick={() => setReview(true)}
                  >
                    Review {COMMERCIAL_ACCESS_TITLE}
                  </button>
                </>
              )}
              <p className="small muted">
                Genuine unpaid collaboration remains free.
              </p>
            </section>
          ) : (
            <p role="status" className="info-box">
              {COMMERCIAL_ACCESS_TITLE} Signed · Version {policy?.publicVersion}
              {policy && <> · Effective {policyDate(policy.effectiveAt)}</>}
              {value.acceptedAt && (
                <>
                  {" "}
                  · Accepted <DateLabel value={value.acceptedAt} />
                </>
              )}
            </p>
          )}
          {(value.error || value.join.error) && (
            <p role="alert" className="error-box">
              {value.join.error || value.error}
            </p>
          )}
          {!value.available && (
            <p className="small muted">
              Discord is temporarily unavailable. Your connection and acceptance
              are saved.
            </p>
          )}
          <div className="actions">
            {value.serverUrl && (
              <a className="button subtle" href={value.serverUrl}>
                Open Discord
              </a>
            )}
            {!value.inServer && (
              <button
                className="button subtle"
                disabled={pending || value.join.state === "pending"}
                onClick={() => onAction(join)}
              >
                {value.join.state === "pending"
                  ? "Joining Server…"
                  : value.join.state === "failed"
                    ? "Retry Joining"
                    : "Join Server"}
              </button>
            )}
            <button
              className="button subtle"
              disabled={pending}
              onClick={() => onAction(() => discordClient.sync())}
            >
              Check Access
            </button>
            <button
              className="button subtle"
              disabled={pending}
              onClick={onDisconnect}
            >
              Disconnect Discord
            </button>
            <button className="text-link" onClick={onReport}>
              Report a Discord Issue
            </button>
            {value.staff && (
              <Link className="text-link" to="/moderation/discord">
                Discord Reports & Operations
              </Link>
            )}
          </div>
        </>
      )}
      {value.mode === "disabled" && (
        <p className="small muted">
          Discord connection is temporarily unavailable.
        </p>
      )}
    </>
  );
}
