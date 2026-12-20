import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { LiveReader, LiveAccessError, WatchedScore, LiveListing, readLiveScore } from "./liveReader";
import * as store from "./storage";

type Cache = Record<string, { score: WatchedScore; receivedAt: number }>;
export function readViewerPreference<T>(key: string, fallback: T): T {
  try { return store.getPreference(key, fallback); } catch { return fallback; }
}
export function saveViewerPreference(key: string, value: unknown) {
  try { store.setPreference(key, value); } catch { /* Network viewing still works when cache is full. */ }
}
export function cachedScore(reader: LiveReader, id: string) {
  try {
    const entry = readViewerPreference<Cache>(`liveViewerCache:${reader.databaseURL}`, {})[id];
    return entry ? { score: readLiveScore(entry.score), receivedAt: entry.receivedAt } : null;
  } catch { return null; }
}

/** One request at a time; timers/listeners are removed whenever this view leaves. */
export function useLiveReader(reader: LiveReader, id: string | null, code: string) {
  const [score, setScore] = useState<WatchedScore | null>(null);
  const [catalog, setCatalog] = useState<LiveListing[]>([]);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [locked, setLocked] = useState(false);
  const [checkedAt, setCheckedAt] = useState(0);
  const [receivedAt, setReceivedAt] = useState(0);
  const resource = `${reader.databaseURL}|${id ?? "catalog"}|${code}`;
  const [loadedResource, setLoadedResource] = useState("");
  const refresh = useRef<() => void>(() => {});
  useEffect(() => {
    let disposed = false, active = AppState.currentState !== "background" && AppState.currentState !== "inactive";
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false, failures = 0;
    let request: AbortController | undefined;
    const cached = id ? cachedScore(reader, id) : null;
    let latest = cached?.score ?? null;
    setLoadedResource(resource);
    setScore(latest); setReceivedAt(cached?.receivedAt ?? 0);
    setCatalog([]); setError(""); setConnected(false); setUnavailable(false); setLocked(false); setLoading(true); setCheckedAt(0);
    const run = async () => {
      if (disposed || !active || running) return;
      clearTimeout(timer); running = true; request = new AbortController();
      const signal = request.signal;
      try {
        if (id) {
          const timestamp = latest ? await reader.timestamp(id, signal) : undefined;
          const next = timestamp === null ? null : !latest || latest.visibility === "private" || timestamp !== latest.updatedAt ? await reader.match(id, signal) : latest;
          if (disposed || signal.aborted) return;
          setUnavailable(next === null);
          if (next !== latest && next) {
            const now = Date.now();
            setReceivedAt(now);
            const key = `liveViewerCache:${reader.databaseURL}`;
            const old = readViewerPreference<Cache>(key, {});
            if (next.visibility === "private") delete old[id];
            const cache = Object.fromEntries(Object.entries(next.visibility === "private" ? old : { ...old, [id]: { score: next, receivedAt: now } }).sort((a, b) => b[1].receivedAt - a[1].receivedAt).slice(0, 6));
            saveViewerPreference(key, cache);
          }
          latest = next; setScore(next);
          if (!next) {
            const key = `liveViewerCache:${reader.databaseURL}`;
            const old = readViewerPreference<Cache>(key, {}); delete old[id]; saveViewerPreference(key, old);
          }
        } else {
          const next = await reader.catalog(code, signal);
          if (disposed || signal.aborted) return;
          setCatalog(next);
        }
        setConnected(true); setLocked(false); setError(""); setCheckedAt(Date.now()); failures = 0;
      } catch (e) {
        if (!disposed && e instanceof LiveAccessError) {
          latest = null; setScore(null); setLocked(true);
          if (id) { const key = `liveViewerCache:${reader.databaseURL}`; const old = readViewerPreference<Cache>(key, {}); delete old[id]; saveViewerPreference(key, old); }
        }
        if (!disposed && !signal.aborted) { setConnected(false); setError(e instanceof Error ? e.message : "Connection lost. Retrying…"); failures++; }
        else if (!disposed && active) { setConnected(false); setError("Connection timed out. Retrying…"); failures++; }
      } finally {
        running = false;
        if (!disposed) {
          setLoading(false);
          if (active) timer = setTimeout(run, failures ? Math.min(30000, 5000 * 2 ** failures) : !id || latest?.status === "completed" ? 30000 : latest?.broadcastPaused ? 15000 : 5000);
        }
      }
    };
    refresh.current = () => { if (!running) { setLoading(true); void run(); } };
    const sub = AppState.addEventListener("change", (state) => {
      active = state === "active";
      clearTimeout(timer);
      if (active) void run();
      else { request?.abort(); setConnected(false); }
    });
    void run();
    return () => { disposed = true; clearTimeout(timer); request?.abort(); sub.remove(); };
  }, [reader, id, code]);
  return { score: loadedResource === resource ? score : null, catalog: loadedResource === resource ? catalog : [], loading: loadedResource !== resource || loading, locked: loadedResource === resource && locked, unavailable: loadedResource === resource && unavailable, error: loadedResource === resource ? error : "", connected: loadedResource === resource && connected, checkedAt, receivedAt, refresh: () => refresh.current() };
}
