import { useRef, useState } from "react";
import { useApp } from "../app/state";
import { isRequestCancelled } from "../services/connection";

/** Navigation and popover lifetime never own these independent read updates. */
export function useNotificationRead() {
  const { data, services, refreshNotifications } = useApp();
  const pending = useRef(new Set<string>());
  const all = useRef<string[] | undefined>(undefined);
  const allLock = useRef(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [error, setError] = useState<Error>();
  async function markRead(id: string) {
    if (pending.current.has(id)) return;
    pending.current.add(id);
    setError(undefined);
    try {
      await services.notifications.read(id);
      await refreshNotifications();
    } catch (error) {
      if (!isRequestCancelled(error))
        setError(error instanceof Error ? error : new Error("Could not mark this notification as read. Try again."));
    } finally {
      pending.current.delete(id);
    }
  }
  async function markAllRead() {
    if (allLock.current) return;
    allLock.current = true;
    setMarkingAll(true);
    setError(undefined);
    // Retain the same boundary after uncertain failures; retry never absorbs
    // notifications that arrived after the original click.
    all.current ??= data.notifications.filter(n => !n.read).map(n => n.id);
    try {
      for (let offset = 0; offset < all.current.length; offset += 500)
        await services.notifications.readAll(all.current.slice(offset, offset + 500));
      await refreshNotifications();
      all.current = undefined;
    } catch (error) {
      if (!isRequestCancelled(error))
        setError(error instanceof Error ? error : new Error("Could not mark notifications as read. Try again."));
    } finally {
      allLock.current = false;
      setMarkingAll(false);
    }
  }
  return { markRead, markAllRead, markingAll, error };
}
