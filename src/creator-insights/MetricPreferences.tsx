import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode
} from "react";
import { usePerson } from "../app/state";
import { tool } from "../components/MembershipTools";
import { ServiceError } from "../domain/models";

export type MetricCardStyle = "number" | "donut" | "line" | "bar";
type Choice = MetricCardStyle | "default";
type Snapshot = { styles: Record<string, MetricCardStyle> };
type PreferenceResponse = Snapshot;
type Pending = {
  choice: Choice;
  revision: number;
  attempts: number;
  sending: boolean;
  timer?: ReturnType<typeof setTimeout>;
};
type PreferenceStore = {
  snapshot: Snapshot;
  listeners: Set<() => void>;
  touched: Set<string>;
  pending: Map<string, Pending>;
  loading: boolean;
  loaded: boolean;
  loadAttempts: number;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => Snapshot;
};
type PreferenceContext = {
  styles: Record<string, MetricCardStyle>;
  setStyle: (id: string, style: Choice) => void;
};

const Preferences = createContext<PreferenceContext | null>(null);
const stores = new Map<string, PreferenceStore>();

function makeStore(): PreferenceStore {
  const store: PreferenceStore = {
    snapshot: { styles: {} },
    listeners: new Set(),
    touched: new Set(),
    pending: new Map(),
    loading: false,
    loaded: false,
    loadAttempts: 0,
    subscribe: listener => {
      store.listeners.add(listener);
      return () => {
        store.listeners.delete(listener);
      };
    },
    getSnapshot: () => store.snapshot
  };
  return store;
}
const empty = makeStore();
function accountStore(id: string | undefined): PreferenceStore {
  if (!id) return empty;
  let store = stores.get(id);
  if (!store) {
    store = makeStore();
    stores.set(id, store);
  }
  return store;
}
function publish(store: PreferenceStore, styles: Record<string, MetricCardStyle>) {
  store.snapshot = { styles };
  for (const listener of store.listeners) listener();
}
function isStyle(value: unknown): value is MetricCardStyle {
  return value === "number" || value === "donut" || value === "line" || value === "bar";
}

function loadPreferences(id: string, store: PreferenceStore) {
  if (store.loaded || store.loading || store.loadAttempts >= 3) return;
  store.loading = true;
  store.loadAttempts++;
  void tool<PreferenceResponse>("/custom-reports/card-preferences")
    .then(response => {
      const next: Record<string, MetricCardStyle> = {};
      for (const [cardId, style] of Object.entries(response.styles || {}))
        if (isStyle(style)) next[cardId] = style;
      for (const cardId of store.touched) {
        if (store.snapshot.styles[cardId]) next[cardId] = store.snapshot.styles[cardId];
        else delete next[cardId];
      }
      store.loaded = true;
      publish(store, next);
    })
    .catch(error => {
      if (error instanceof ServiceError && error.code === "PERMISSION") {
        store.loaded = true;
        return;
      }
      if (store.loadAttempts < 3)
        setTimeout(() => loadPreferences(id, store), store.loadAttempts * 1000);
    })
    .finally(() => {
      store.loading = false;
    });
}

function schedule(id: string, store: PreferenceStore, cardId: string, delay: number) {
  const pending = store.pending.get(cardId);
  if (!pending) return;
  if (pending.timer) clearTimeout(pending.timer);
  if (pending.sending) return;
  pending.timer = setTimeout(() => {
    pending.timer = undefined;
    void savePreference(id, store, cardId);
  }, delay);
}

async function savePreference(id: string, store: PreferenceStore, cardId: string) {
  const pending = store.pending.get(cardId);
  if (!pending || pending.sending) return;
  const sentRevision = pending.revision;
  const sentChoice = pending.choice;
  pending.sending = true;
  let saved = false;
  try {
    await tool<PreferenceResponse>("/custom-reports/card-preferences", "PATCH", {
      cardId,
      style: sentChoice,
      accountId: id
    });
    saved = true;
  } catch {
    // Keep the local selection. A later retry or selection can still save it.
  } finally {
    pending.sending = false;
    if (pending.revision !== sentRevision) {
      schedule(id, store, cardId, 150);
    } else if (saved) {
      store.pending.delete(cardId);
    } else if (pending.attempts < 3) {
      pending.attempts++;
      schedule(id, store, cardId, 500 * 2 ** (pending.attempts - 1));
    }
  }
}

function choose(id: string, store: PreferenceStore, cardId: string, choice: Choice) {
  const styles = { ...store.snapshot.styles };
  if (choice === "default") delete styles[cardId];
  else styles[cardId] = choice;
  store.touched.add(cardId);
  publish(store, styles);
  const pending = store.pending.get(cardId) || { choice, revision: 0, attempts: 0, sending: false };
  pending.choice = choice;
  pending.revision++;
  pending.attempts = 0;
  store.pending.set(cardId, pending);
  schedule(id, store, cardId, 180);
}

export function MetricCardProvider({
  children,
  enabled = true
}: {
  children: ReactNode;
  enabled?: boolean;
}) {
  const person = usePerson();
  const accountId = person?.id;
  const store = useMemo(() => accountStore(accountId), [accountId]);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  useEffect(() => {
    if (enabled && accountId) loadPreferences(accountId, store);
  }, [enabled, accountId, store]);
  const setStyle = useCallback(
    (cardId: string, style: Choice) => {
      if (enabled && accountId) choose(accountId, store, cardId, style);
    },
    [enabled, accountId, store]
  );
  const context = useMemo(
    () => ({ styles: snapshot.styles, setStyle }),
    [snapshot.styles, setStyle]
  );
  return <Preferences.Provider value={context}>{children}</Preferences.Provider>;
}

export function useMetricCardPreferences(): PreferenceContext {
  return useContext(Preferences) || { styles: empty.snapshot.styles, setStyle: () => undefined };
}
