import type { FirebaseConfig } from "../../src/liveScore";
// UI tests configure their own projects, never the user's production config.
export let firebaseProject: FirebaseConfig | null = null;
export function setBundledProject(value: FirebaseConfig | null) {
  firebaseProject = value;
}
