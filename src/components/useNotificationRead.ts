import { useRef, useState } from "react";
import { useApp } from "../app/state";
import { isRequestCancelled } from "../services/connection";

/** Navigation and popover lifetime never own these independent read updates. */
export function useNotificationRead() {
  const { services, refreshNotifications } = useApp();
  const pending = useRef(new Set<string>());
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
  return { markRead, error };
}
