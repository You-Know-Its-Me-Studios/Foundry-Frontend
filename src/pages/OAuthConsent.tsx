import { useState } from "react";
import { useLocation, useParams } from "react-router-dom";
import { Warning } from "@/components/icons";
import { usePerson, useTask } from "../app/state";
import { useResource } from "../app/useResource";
import { Link } from "../components/ApplicationNavigation";
import { SectionLoader } from "../components/loading/Loaders";
import { PageFrame } from "../components/PageFrame";
import { ErrorBox } from "../components/ui/errors";
import { authenticationPath } from "../domain/application";
import { request } from "../services/api";
import styles from "./OAuthConsent.module.css";

type Area = { id: string; label: string; read: string; write: string };
type Details = {
  app: { name: string; site: string | null; redirectHost: string; loopback: boolean };
  areas: Area[];
  requested: string[];
  signedIn: boolean;
};

/** Connecting an AI app: the member chooses, area by area, what it may read and change. */
export function OAuthConsent() {
  const { uid = "" } = useParams(),
    person = usePerson(),
    location = useLocation(),
    task = useTask();
  const path = `/oauth/interaction/${encodeURIComponent(uid)}`;
  const details = useResource(signal => request<Details>(`${path}/details`, "GET", undefined, { signal }), `oauth-consent:${uid}:${person?.id ?? ""}`);
  const [chosen, setChosen] = useState<Set<string>>();
  const requested = new Set(details.data?.requested ?? []);
  const scopes = chosen ?? requested;
  const toggle = (scope: string) =>
    setChosen(() => {
      const next = new Set(scopes);
      if (next.has(scope)) next.delete(scope);
      else next.add(scope);
      return next;
    });
  const decide = (approve: boolean) =>
    void task.run(async () => {
      const { redirectTo } = await request<{ redirectTo: string }>(`${path}/decision`, "POST", { approve, scopes: [...scopes] });
      window.location.assign(redirectTo);
    });

  const app = details.data?.app;
  return (
    <PageFrame className={styles.page}>
      <section className={styles.card} aria-labelledby="oauth-consent-title">
        {details.loading && !details.data ? (
          <SectionLoader label="Loading the connection request…" />
        ) : details.error || !app ? (
          <>
            <h1 id="oauth-consent-title">Connect an AI App</h1>
            <ErrorBox error={details.error || "This connection request is unavailable. Start it again from the app."} />
          </>
        ) : !person ? (
          <>
            <h1 id="oauth-consent-title">Connect {app.name} to Foundry</h1>
            <p>Sign in to choose what {app.name} may do with your Foundry account.</p>
            <Link className="button" to={authenticationPath("/sign-in", "foundry", location.pathname)}>
              Sign In to Continue
            </Link>
          </>
        ) : (
          <>
            <h1 id="oauth-consent-title">Connect {app.name} to Foundry</h1>
            <dl className={styles.facts}>
              {app.site && (
                <div>
                  <dt>Published by</dt>
                  <dd>{app.site}</dd>
                </div>
              )}
              <div>
                <dt>Returns to</dt>
                <dd>{app.redirectHost}</dd>
              </div>
            </dl>
            {app.loopback && (
              <p className={styles.warning} role="note">
                <Warning size={18} aria-hidden="true" />
                <span>
                  This app runs on your computer. Only connect it if you started this request from an app you trust.
                </span>
              </p>
            )}
            <p>
              Choose what {app.name} can access below. It uses your permissions and can never make
              purchases, issue refunds, change your sign-in or security settings, or delete your
              account.
            </p>
            <fieldset className={styles.areas}>
              <legend>Areas</legend>
              {/* Only what the app asked for can be granted, so only that is offered. */}
              {details.data!.areas
                .filter(area => requested.has(`${area.id}:read`) || requested.has(`${area.id}:write`))
                .map(area => (
                  <div key={area.id} className={styles.area}>
                    <strong>{area.label}</strong>
                    {(["read", "write"] as const)
                      .filter(access => requested.has(`${area.id}:${access}`))
                      .map(access => (
                        <label key={access}>
                          <input
                            type="checkbox"
                            checked={scopes.has(`${area.id}:${access}`)}
                            onChange={() => toggle(`${area.id}:${access}`)}
                          />
                          <span>
                            {access === "read" ? "Read" : "Write"} <small>{area[access]}</small>
                          </span>
                        </label>
                      ))}
                  </div>
                ))}
            </fieldset>
            {!scopes.size && <p className="small muted">Choose at least one area, or decline.</p>}
            <ErrorBox error={task.error} />
            <div className={styles.actions}>
              <button type="button" className="button" disabled={task.pending || !scopes.size} onClick={() => decide(true)}>
                {task.pending ? "Connecting…" : "Allow"}
              </button>
              <button type="button" className="button subtle" disabled={task.pending} onClick={() => decide(false)}>
                Decline
              </button>
            </div>
            <p className="small muted">
              You can disconnect this app anytime in <Link to="/workspace/agents">AI Agents</Link>. To change what it can do, disconnect it and connect it again.
            </p>
          </>
        )}
      </section>
    </PageFrame>
  );
}
