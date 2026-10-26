import { useState } from "react";
import { ElectronicSigning } from "./ElectronicSigning";
import { Link, useSearchParams } from "react-router-dom";
import type { DiscordAccountStatus } from "../domain/discord";
import { discordClient } from "../services/discord";
import { Badge, DateLabel } from "./ui";
import { COMMERCIAL_ACCESS_TITLE, policyDate } from "../domain/policies";

export function DiscordEntry({
  value,
  pending,
  onAction,
  onRetry,
  onRefresh,
  onDisconnect,
  onReport,
}: {
  value: DiscordAccountStatus;
  pending: boolean;
  onAction: (action: () => Promise<unknown>) => void;
  onRetry: () => void;
  onRefresh: () => void;
  onDisconnect: () => void;
  onReport: () => void;
}) {
  const [params] = useSearchParams();
  const [review, setReview] = useState(
    !value.agreementSkipped || params.get("identity") === "return",
  );
  const policy =
    value.policy?.kind === "commercial-access" &&
    value.policy.title === COMMERCIAL_ACCESS_TITLE &&
    value.policy.publicVersion
      ? value.policy
      : undefined;
  const agreement = value.signing?.agreement || {
      state: "unavailable" as const,
    },
    signedCurrent = agreement.state === "signed-current",
    receipt = agreement.signed,
    unavailable = agreement.state === "unavailable" || !policy,
    canReview = !unavailable && !signedCurrent,
    otherHistory =
      value.signing?.history.filter(
        (r) => !value.connected || r.id !== receipt?.id,
      ) || [];
  const roleState = (actual: boolean | null, desired: boolean) => {
    if (actual === true)
      return desired
        ? "Assigned"
        : value.sync === "failed"
          ? "Removal Failed"
          : "Removal Pending";
    if (desired) return value.sync === "failed" ? "Sync Failed" : "Pending";
    if (actual === null)
      return value.sync === "failed" ? "Status Unavailable" : "Checking";
    return "Not Assigned";
  };
  const join = async () => {
    const result = await discordClient.join();
    if (result.url) window.location.assign(result.url);
  };
  const skip = () =>
    onAction(async () => {
      const result = await discordClient.skip();
      setReview(false);
      return result;
    });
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
                  ? "Discord roles could not be removed. Retry role removal."
                  : "Discord role removal is pending."}
              </p>
              {value.sync === "failed" && (
                <button
                  className="button subtle"
                  disabled={pending}
                  onClick={onRetry}
                >
                  Retry Role Removal
                </button>
              )}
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
                {roleState(value.actualAccess, value.desiredAccess)}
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
          <section
            className="discord-agreement"
            aria-label="Commercial Agreement Status"
          >
            <h3>{COMMERCIAL_ACCESS_TITLE}</h3>
            {receipt && (
              <div role="status" className="info-box">
                <strong>
                  {signedCurrent ? "Signed" : "Previously Signed"}
                  {receipt.publicVersion &&
                    ` · Version ${receipt.publicVersion}`}
                </strong>
                <p>
                  Signed <DateLabel value={receipt.signedAt} />
                </p>
                <a
                  className="text-link"
                  href={discordClient.signedDownloadUrl(receipt.id)}
                >
                  Download Signed Agreement
                </a>
              </div>
            )}
            {unavailable ? (
              <div role="status" className="info-box">
                {agreement.unavailableReason === "receipt" ? (
                  <>
                    <p>
                      Your signing record could not be confirmed. Contact
                      support before signing again.
                    </p>
                    <a
                      className="text-link"
                      href="mailto:youknowitsmestudios@gmail.com?subject=Foundry%20Signed%20Agreement"
                    >
                      Contact Support
                    </a>
                  </>
                ) : (
                  <>
                    <p>
                      {receipt
                        ? "Your signed copy is retained. The current agreement could not be loaded."
                        : "The current agreement could not be loaded. Your signing status cannot be confirmed until it loads."}
                    </p>
                    <button
                      className="text-link"
                      disabled={pending}
                      onClick={onRefresh}
                    >
                      Retry Loading Agreement
                    </button>
                  </>
                )}
              </div>
            ) : (
              canReview && (
                <>
                  {agreement.state === "signed-older" && (
                    <p className="info-box">
                      Version {policy.publicVersion} requires a new signature.
                      Your previous signed copy is retained.
                    </p>
                  )}
                  {review ? (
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
                        {" · "}
                        <a
                          className="text-link"
                          href={discordClient.agreementDownloadUrl(
                            policy.digest,
                          )}
                        >
                          Download Agreement
                        </a>
                      </p>
                      <ElectronicSigning
                        value={value}
                        policy={policy}
                        pending={pending}
                        onAction={onAction}
                      />
                      <div className="actions">
                        <button
                          className="button subtle"
                          type="button"
                          disabled={pending}
                          onClick={skip}
                        >
                          Continue Without Signing
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      {agreement.state === "unsigned" && (
                        <p>Not Signed · Public Channels Only</p>
                      )}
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
                </>
              )
            )}
          </section>
          {signedCurrent &&
            value.reason === "verification-required" &&
            policy && (
              <>
                <p className="info-box">
                  Your signed agreement is retained. Identity verification must
                  be current before agreement-channel access is restored.
                </p>
                <ElectronicSigning
                  value={value}
                  policy={policy}
                  pending={pending}
                  onAction={onAction}
                />
              </>
            )}
          {(value.sync === "pending" || value.join.state === "pending") && (
            <p className="small muted" role="status">
              Discord access is updating automatically.
            </p>
          )}
          {value.sync === "failed" && value.join.state !== "failed" && (
            <p role="alert" className="error-box">
              Discord access could not be updated. Your saved agreement is
              unchanged.{" "}
              <button
                className="text-link"
                disabled={pending}
                onClick={onRetry}
              >
                Retry Access Update
              </button>
            </p>
          )}
          {value.join.state === "failed" && (
            <p role="alert" className="error-box">
              Foundry could not add you to the Discord server. Retry joining
              below.
            </p>
          )}
          {!value.available && (
            <p className="small muted">
              Discord is temporarily unavailable. Your saved connection and
              signing records are unchanged.
            </p>
          )}
          <div className="actions">
            {value.serverUrl && (
              <a
                className="button subtle"
                href={value.serverUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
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
      {!!otherHistory.length && (
        <details className="signed-agreement-history">
          <summary>Signed Agreement History</summary>
          <ul>
            {otherHistory.map((record) => (
              <li key={record.id}>
                <a
                  className="text-link"
                  href={discordClient.signedDownloadUrl(record.id)}
                >
                  {record.publicVersion
                    ? `Version ${record.publicVersion}`
                    : "Signed Agreement"}{" "}
                  · <DateLabel value={record.signedAt} />
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {value.mode === "disabled" && (
        <p className="small muted">
          Discord connection is temporarily unavailable.
        </p>
      )}
    </>
  );
}
