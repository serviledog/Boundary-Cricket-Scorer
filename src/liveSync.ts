import { FirebasePublisher, PublicScore } from "./liveScore";
export type Publication = {
  id: string;
  shortCode?: string;
  project: string;
  enabled: boolean;
  initials: boolean;
  fingerprint?: string;
  lastSent?: number;
  removePending?: boolean;
  paused?: boolean;
  pauseAcknowledged?: boolean;
  checkedAt?: number;
  lastError?: string;
  lastErrorKind?: "score" | "link";
  syncing?: boolean;
};
export type Publications = Record<string, Publication>;
/** Latest snapshot per match. A failure for one match must not label other matches offline. */
export async function syncPublications(
  client: Pick<FirebasePublisher, "publish" | "config"> &
    Partial<Pick<FirebasePublisher, "createShortLink" | "checkPublished">>,
  records: Publications,
  load: (id: string, initials: boolean) => PublicScore | undefined,
  save: () => void,
) {
  let failure: unknown;
  for (const [local, r] of Object.entries(records)) {
    if (
      r.project !== client.config.projectId ||
      (!r.enabled && !r.removePending)
    )
      continue;
    r.syncing = true;
    save();
    let linking = false;
    try {
      if (r.removePending) {
        await client.publish(r.id, null);
        r.removePending = false;
        r.fingerprint = undefined;
        r.paused = false;
        r.pauseAcknowledged = false;
        r.checkedAt = Date.now();
        r.lastError = undefined;
        continue;
      }
      let score: PublicScore | undefined;
      const pausing = r.paused;
      if (pausing) {
        if (!r.lastSent || !r.fingerprint) {
          r.lastError = undefined;
          continue;
        }
        // Freeze the acknowledged public score; never send balls recorded after pausing.
        score = { ...JSON.parse(r.fingerprint), broadcastPaused: true, ...(load(local,r.initials)?.directory ? {directory:load(local,r.initials)!.directory} : {}) };
      } else score = load(local, r.initials);
      if (!score) continue;
      const fingerprint = JSON.stringify(score);
      if (
        fingerprint === r.fingerprint &&
        client.checkPublished &&
        Date.now() - (r.checkedAt ?? 0) > 30000
      ) {
        if (!(await client.checkPublished(r.id))) r.fingerprint = undefined;
        r.checkedAt = Date.now();
      }
      if (fingerprint !== r.fingerprint) {
        await client.publish(r.id, score);
        r.fingerprint = fingerprint;
        r.lastSent = Date.now();
        r.checkedAt = Date.now();
      }
      if (pausing && r.paused) r.pauseAcknowledged = true;
      if (!r.shortCode && client.createShortLink) {
        linking = true;
        r.shortCode = await client.createShortLink(r.id);
      }
      r.lastError = undefined;
      r.lastErrorKind = undefined;
    } catch (e) {
      r.lastError = e instanceof Error ? e.message : "Could not connect.";
      r.lastErrorKind = linking ? "link" : "score";
      failure ??= e;
    } finally {
      r.syncing = false;
      save();
    }
  }
  if (failure) throw failure;
}
