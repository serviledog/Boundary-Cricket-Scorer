import { useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import * as store from "./storage";
import type { FirebaseConfig } from "./liveScore";
import { OpenLive, BroadcastMode, NameFormat } from "./openLive";
import type { Publications } from "./liveSync";
export type Broadcast = { id: string; requested: BroadcastMode; actual?: BroadcastMode; names: NameFormat; sent?: number; fingerprint?: string; error?: string };
export function useOpenLive(ready: boolean, config: FirebaseConfig | null, revision: unknown, retireLegacy: (id: string) => Promise<void>, legacyRecords: Publications = {}) {
  const client = useMemo(() => config ? new OpenLive(config) : null, [config?.databaseURL, config?.apiKey, config?.projectId]);
  const [records, setRecords] = useState<Record<string, Broadcast>>({});
  const saved = useRef<Record<string, Broadcast>>({});
  const busy = useRef(false), mounted = useRef(true), migration = useRef(retireLegacy);
  migration.current = retireLegacy;
  const [syncing, setSyncing] = useState(false);
  const key = `liveOpenBroadcasts:${config?.databaseURL}`;
  const persist = () => { store.setPreference(key, saved.current); if (mounted.current) setRecords({ ...saved.current }); };
  const sync = async () => {
    if (!ready || !client || busy.current || AppState.currentState === "background" || AppState.currentState === "inactive") return;
    busy.current = true;
    try {
      for (const [localId, record] of Object.entries(saved.current)) {
        const match = store.listMatches().find((m) => m.id === localId);
        if (!match) continue;
        const events = store.loadEvents(localId).map((e) => e.event);
        const fingerprint = record.requested === "off" ? '["off"]' : JSON.stringify([record.requested, record.names, match, events]);
        if (record.fingerprint === fingerprint && !record.error) continue;
        if (mounted.current) setSyncing(true);
        try {
          // An older public copy must be removed before claiming a private/off state.
          await migration.current(localId);
          await client.publish(record.id, match, events, record.requested, record.names);
          record.actual = record.requested; record.sent = Date.now(); record.fingerprint = fingerprint; delete record.error;
        } catch (e) { record.error = e instanceof Error ? e.message : "Could not broadcast. Retry when connected."; }
        persist();
      }
    } finally { busy.current = false; if (mounted.current) setSyncing(false); }
  };
  const runner = useRef(sync); runner.current = sync;
  useEffect(() => {
    mounted.current = true;
    if (ready && config) {
      saved.current = store.getPreference(key, {});
      // Reconcile Off with the service on startup, including old versions that
      // incorrectly treated a local selection as an acknowledged removal.
      for (const record of Object.values(saved.current)) if (record.requested === "off") { delete record.fingerprint; record.actual = undefined; }
      setRecords({ ...saved.current });
    }
    return () => { mounted.current = false; };
  }, [ready, key]);
  const legacyKey = JSON.stringify(Object.entries(legacyRecords).filter(([, r]) => r.project === config?.projectId && (r.enabled || r.removePending)).map(([id, r]) => [id, r.lastSent, r.removePending]));
  useEffect(() => {
    if (!ready || !config) return;
    let changed = false;
    for (const [id, legacy] of Object.entries(legacyRecords)) {
      if (legacy.project !== config.projectId || !legacy.enabled && !legacy.removePending) continue;
      const existing = saved.current[id];
      if (!existing) saved.current[id] = { id: `live-${store.id()}-${store.id()}`, requested: "off", actual: legacy.lastSent || legacy.removePending ? "public" : undefined, names: "surname" };
      else { delete existing.fingerprint; if (existing.actual === "off") existing.actual = undefined; }
      changed = true;
    }
    if (changed) { persist(); void runner.current(); }
  }, [ready, key, legacyKey]);
  useEffect(() => {
    if (!ready || !client) return;
    void runner.current();
    const timer = setInterval(() => void runner.current(), 10000);
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") void runner.current(); });
    return () => { clearInterval(timer); sub.remove(); };
  }, [ready, client, revision]);
  return {
    client, records, syncing,
    async change(localId: string, mode: BroadcastMode, names: NameFormat) {
      if (busy.current) throw Error("Wait for the current update to finish, then choose again.");
      const prior = saved.current[localId];
      saved.current[localId] = { ...prior, id: prior?.id ?? `live-${store.id()}-${store.id()}`, actual: prior?.actual, requested: mode, names, fingerprint: undefined };
      persist(); await sync();
    },
    retry: () => runner.current(),
  };
}
