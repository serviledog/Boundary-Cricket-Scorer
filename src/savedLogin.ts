import * as SecureStore from "./secureStorage";
import type { FirebaseConfig, LiveSession } from "./liveScore";

const key = "boundary.account.login.v1";
type SavedLogin = { scope: string; uid: string; refreshToken: string };
const scope = (c: FirebaseConfig) =>
  JSON.stringify([c.projectId, c.apiKey, c.databaseURL]);
// Serialize writes so a pending refresh cannot recreate a login after logout.
let queue: Promise<unknown> = Promise.resolve();
function ordered<T>(action: () => Promise<T>): Promise<T> {
  const next = queue.then(action, action);
  queue = next.catch(() => {});
  return next;
}
export function readSavedLogin(c: FirebaseConfig): Promise<SavedLogin | null> {
  return ordered(async () => {
    const raw = await SecureStore.getItemAsync(key);
    if (!raw) return null;
    try {
      const value = JSON.parse(raw);
      return value.scope === scope(c) &&
        typeof value.uid === "string" &&
        value.uid &&
        typeof value.refreshToken === "string" &&
        value.refreshToken
        ? value
        : null;
    } catch {
      return null;
    }
  });
}
export function saveLogin(
  c: FirebaseConfig,
  session: LiveSession,
  valid: () => boolean,
) {
  const value: SavedLogin = {
    scope: scope(c),
    uid: session.uid,
    refreshToken: session.refreshToken,
  };
  return ordered(async () => {
    if (!valid()) return false;
    const encoded = JSON.stringify(value);
    const previous = await SecureStore.getItemAsync(key);
    if (!valid()) return false;
    if (previous !== encoded) await SecureStore.setItemAsync(key, encoded);
    return true;
  });
}
export function clearSavedLogin() {
  return ordered(() => SecureStore.deleteItemAsync(key));
}
