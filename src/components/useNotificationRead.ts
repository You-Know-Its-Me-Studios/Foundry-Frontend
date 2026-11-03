import { useEffect, useRef, useState } from "react";
import { useApp } from "../app/state";
import { notificationServices } from "../services/data";
import { isRequestCancelled } from "../services/connection";

/** Navigation and popover lifetime never own these independent read updates. */
export function useNotificationRead() {
  const { services, refreshNotifications, data, application, toast } = useApp();
  const pending = useRef(new Set<string>());
  const all = useRef<string | undefined>(undefined);
  const allLock = useRef(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<Error>();
  const failed = useRef<{ id?: string } | undefined>(undefined);
  const account = `${application}:${data?.session?.profileId || ""}`;
  const identity = useRef(account);
  identity.current = account;
  useEffect(() => {
    pending.current = new Set();
    all.current = undefined;
    allLock.current = false;
    failed.current = undefined;
    setError(undefined);
    setMarkingAll(false);
  }, [account]);
  async function markRead(id: string) {
    if (pending.current.has(id)) return;
    const owner = identity.current,
      requests = pending.current;
    requests.add(id);
    setError(undefined);
    try {
      await services.notifications.read(id);
      if (identity.current !== owner) return;
      await refreshNotifications();
      if (identity.current === owner) failed.current = undefined;
    } catch (error) {
      if (identity.current === owner && !isRequestCancelled(error)) {
        failed.current = { id };
        toast?.("Could not update notification read status. You can retry from Notifications.");
        setError(
          error instanceof Error
            ? error
            : new Error("Could not mark this notification as read. Try again."),
        );
      }
    } finally {
      requests.delete(id);
    }
  }
  async function markAllRead() {
    if (allLock.current) return;
    const owner = identity.current;
    allLock.current = true;
    setMarkingAll(true);
    setError(undefined);
    // Retain the same boundary after uncertain failures; retry never absorbs
    // notifications that arrived after the original click.
    try {
      if (!all.current) {
        const summary = await notificationServices.summary();
        if (identity.current !== owner) return;
        if (!summary.unread) {
          await refreshNotifications();
          return;
        }
        all.current = summary.cutoff;
      }
      await notificationServices.readAll(all.current);
      if (identity.current !== owner) return;
      await refreshNotifications();
      if (identity.current !== owner) return;
      all.current = undefined;
      failed.current = undefined;
    } catch (error) {
      if (identity.current === owner && !isRequestCancelled(error)) {
        failed.current = {};
        setError(
          error instanceof Error
            ? error
            : new Error("Could not mark notifications as read. Try again."),
        );
      }
    } finally {
      if (identity.current === owner) {
        allLock.current = false;
        setMarkingAll(false);
      }
    }
  }
  const retry = () =>
    failed.current?.id
      ? markRead(failed.current.id)
      : failed.current
        ? markAllRead()
        : Promise.resolve();
  return { markRead, markAllRead, markingAll, error, retry };
}
