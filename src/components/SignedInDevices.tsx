import { useState } from "react";
import { useApp, useTask } from "../app/state";
import { useExpansion } from "../app/expansion";
import { authClient } from "../services/api";
import { useNavigate } from "./ApplicationNavigation";
import { authenticationPath } from "../domain/application";
import { ErrorBox, Modal } from "./ui";
import { InlineLoader, SectionLoader } from "./loading/Loaders";
import "./signed-in-devices.css";

export function SignedInDevices() {
  const { account, application, data, refresh } = useApp(),
    navigate = useNavigate(),
    task = useTask();
  const [page, setPage] = useState(1),
    [confirm, setConfirm] = useState(false);
  const state = useExpansion(
    `signed-in-devices:${data.session.profileId}:${page}`,
    () => authClient.devices(page),
    { enabled: !!account }
  );
  const date = (value?: string) => (value ? new Date(value).toLocaleString() : "Not recorded");
  const leave = async () => {
    await refresh();
    navigate(authenticationPath("/sign-in", application), { replace: true });
  };
  return (
    <section
      className="account-form-section signed-in-devices"
      aria-labelledby="signed-in-devices-heading"
    >
      <div className="section-heading">
        <h2 id="signed-in-devices-heading">Signed-In Devices</h2>
        <button
          type="button"
          className="text-link"
          disabled={state.loading || task.pending}
          onClick={() => void state.refresh()}
        >
          Refresh
        </button>
      </div>
      <p>
        Your active browser sessions. Linked Foundry, Alloy, and Admin sessions appear together.
        Activity updates about every five minutes.
      </p>
      <ErrorBox error={state.error || task.error} retry={() => void state.refresh()} />
      {state.loading && !state.data && <SectionLoader label="Loading signed-in devices…" />}
      {state.data && (
        <>
          {state.data.items.length ? (
            <ul className="device-list">
              {state.data.items.map(device => (
                <li className="device-row" key={device.id}>
                  <div>
                    <h3>
                      {device.browser && device.os
                        ? `${device.browser} on ${device.os}`
                        : device.browser || device.os || "Unrecognized Session"}
                    </h3>
                    {device.current && <strong className="device-current">This Device</strong>}
                    <p>
                      {device.savedSignIn
                        ? "Saved Sign-In"
                        : device.applications
                            .map(app =>
                              app === "foundry"
                                ? "Foundry"
                                : app === "alloy"
                                  ? "Alloy"
                                  : app === "admin"
                                    ? "Admin"
                                    : ""
                            )
                            .join(" · ")}
                    </p>
                    <dl>
                      {device.ip && (
                        <div>
                          <dt>Connection IP</dt>
                          <dd>{device.ip}</dd>
                        </div>
                      )}
                      {device.signedInAt && (
                        <div>
                          <dt>Signed In</dt>
                          <dd>{date(device.signedInAt)}</dd>
                        </div>
                      )}
                      {device.lastActivityAt && (
                        <div>
                          <dt>Last Activity</dt>
                          <dd>{date(device.lastActivityAt)}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                  <button
                    type="button"
                    className="button subtle"
                    disabled={task.pending}
                    onClick={() =>
                      void task.run(
                        async () => {
                          const result = await authClient.signOutDevice(device.id);
                          if (result.current) await leave();
                          else await state.refresh();
                        },
                        device.current ? undefined : "Device signed out."
                      )
                    }
                  >
                    Sign Out{device.current && <span className="sr-only"> of this device</span>}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p>No active browser sessions are available on this page.</p>
          )}
          <div className="actions">
            {page > 1 && (
              <button
                type="button"
                className="button subtle"
                disabled={task.pending}
                onClick={() => setPage(value => value - 1)}
              >
                Previous Devices
              </button>
            )}
            {state.data.nextPage && (
              <button
                type="button"
                className="button subtle"
                disabled={task.pending}
                onClick={() => setPage(state.data!.nextPage!)}
              >
                More Devices
              </button>
            )}
          </div>
        </>
      )}
      <button
        type="button"
        className="button subtle"
        disabled={task.pending}
        onClick={() => setConfirm(true)}
      >
        Sign Out of All Devices
      </button>
      <p className="small muted">
        Sign Out of Both Apps affects this browser only. Sign Out of All Devices affects this
        account everywhere.
      </p>
      {confirm && (
        <Modal
          title="Sign Out of All Devices?"
          onClose={() => {
            if (!task.pending) setConfirm(false);
          }}
        >
          <p>
            This signs this account out of Foundry, Alloy, administration, and shared sign-in on
            every device, including this one. Your content and purchases remain available after
            signing in again.
          </p>
          <ErrorBox error={task.error} />
          <div className="actions">
            <button
              type="button"
              className="button"
              disabled={task.pending}
              onClick={() =>
                void task.run(async () => {
                  await authClient.signOutAllDevices();
                  await leave();
                })
              }
            >
              {task.pending ? <InlineLoader label="Signing Out…" /> : "Sign Out of All Devices"}
            </button>
            <button
              type="button"
              className="button subtle"
              disabled={task.pending}
              onClick={() => setConfirm(false)}
            >
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
