import { Link, useNavigate, useParams } from "react-router-dom";
import { usePerson, useTask, useApp } from "../app/state";
import { useExpansion, expansionServices } from "../app/expansion";
import { authClient, isDemoSite } from "../services/api";
import {
  PageHead,
  Pending,
  ErrorBox,
  DateLabel,
  Unavailable,
} from "../components/ui";
import { DataState } from "../components/ExpansionUI";
export function DemoIdentity({ inbox = false }: { inbox?: boolean }) {
  const { provider } = useParams(),
    person = usePerson(),
    task = useTask(),
    navigate = useNavigate(),
    { services, refresh } = useApp();
  const mail = useExpansion("demo-inbox", async () =>
    inbox && person ? expansionServices.demo.inbox() : [],
  );
  if (!isDemoSite) return <Unavailable />;
  const name = provider === "github" ? "GitHub" : "Google";
  return (
    <div className="container narrow section">
      <PageHead
        eyebrow="Demo Account"
        title={inbox ? "Demo Inbox" : `${name} Sign-In Simulation`}
      />
      <p className="demo-note">
        Sample Identity · No Provider Credentials or Real Email
      </p>
      {inbox ? (
        <DataState
          loading={mail.loading} hasData={mail.data !== undefined}
          error={mail.error}
          retry={() => void mail.refresh()}
        >
          {mail.data?.length ? (
            mail.data.map((m) => (
              <article className="record-row" key={m.id}>
                <div>
                  <strong>{m.title}</strong>
                  <p>
                    <DateLabel value={m.createdAt} />
                  </p>
                </div>
                <a className="button subtle" href={m.url}>
                  Open Demo Link
                </a>
              </article>
            ))
          ) : (
            <p>
              No sample emails. Verification and reset links appear here when
              requested.
            </p>
          )}
        </DataState>
      ) : (
        <section className="panel">
          <h2>{person?.name || "Avery Chen"}</h2>
          <p>Use the sample {name} identity for this demo account.</p>
          <button
            className="button"
            disabled={task.pending}
            onClick={() =>
              void task.run(async () => {
                if (!person) await services.session.enter("avery");
                await expansionServices.demo.link(
                  provider === "github" ? "github" : "google",
                );
                await authClient.session();
                await refresh();
                navigate("/workspace/account");
              })
            }
          >
            {task.pending ? <Pending /> : `Continue With Demo ${name}`}
          </button>
        </section>
      )}
      <ErrorBox error={task.error} />
      <p>
        <Link className="text-link" to="/preview">
          Preview Controls
        </Link>
      </p>
    </div>
  );
}
