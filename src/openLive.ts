import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { getRandomBytesAsync } from "expo-crypto";
import { FirebaseConfig, LiveSession, publicScore, scorePatch } from "./liveScore";
import type { Event, Match, Team } from "./cricket";

export type BroadcastMode = "off" | "private" | "public";
export type NameFormat = "full" | "surname";
export type LinkedTeam = { id: string; name: string; owner: boolean };
const safeId = (s: string) => /^[a-z0-9-]{4,120}$/.test(s);
const secretKey = (c: FirebaseConfig) => `boundary.live-device.${c.projectId}`;
async function readSecret(key: string) { return Platform.OS === "web" ? localStorage.getItem(key) : SecureStore.getItemAsync(key); }
async function writeSecret(key: string, value: string) { if (Platform.OS === "web") localStorage.setItem(key, value); else await SecureStore.setItemAsync(key, value); }

/** Automatic device identity: no email, password, verification or membership plan. */
export class OpenLive {
  private session: LiveSession | null = null;
  private pending: Promise<string> | null = null;
  private knownTeams = new Map<string, LinkedTeam>();
  private claimed = new Set<string>();
  /** Last score payload this device wrote and the service accepted, per broadcast. */
  private published = new Map<string, unknown>();
  constructor(readonly config: FirebaseConfig, private fetcher: typeof fetch = (input, init) => fetch(input, init)) {}
  private async request(url: string, init: RequestInit = {}) {
    const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const r = await this.fetcher(url, { ...init, signal: controller.signal });
      const body = await r.json().catch(() => null);
      if (!r.ok) {
        const code = String(body?.error?.message ?? body?.error ?? "");
        if (/ADMIN_ONLY_OPERATION|OPERATION_NOT_ALLOWED/.test(code)) throw Error("Automatic live connection is not enabled on the score service yet.");
        if (r.status === 401 || r.status === 403) throw Error("This device does not have access. Link to one of the teams to view a private game.");
        throw Error(`Could not connect to live scores (${r.status}). Please retry.`);
      }
      return body;
    } finally { clearTimeout(timer); }
  }
  async token(): Promise<string> {
    if (this.session && this.session.expiresAt > Date.now() + 60000) return this.session.idToken;
    if (this.pending) return this.pending;
    const pending = this.connect(); this.pending = pending;
    try { return await pending; } finally { if (this.pending === pending) this.pending = null; }
  }
  private async connect() {
    if (!this.session) {
      const raw = await readSecret(secretKey(this.config));
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.scope === this.config.databaseURL && saved.uid && saved.refreshToken) this.session = { ...saved, idToken: "", expiresAt: 0 };
      }
    }
    const refreshed = this.session
      ? await this.request(`https://securetoken.googleapis.com/v1/token?key=${this.config.apiKey}`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(this.session.refreshToken)}` })
      : await this.request(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${this.config.apiKey}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }) });
    const uid = refreshed.user_id ?? refreshed.localId;
    if (this.session && uid !== this.session.uid) throw Error("The device connection changed. Please retry.");
    this.session = { uid, idToken: refreshed.id_token ?? refreshed.idToken, refreshToken: refreshed.refresh_token ?? refreshed.refreshToken, expiresAt: Date.now() + Number(refreshed.expires_in ?? refreshed.expiresIn) * 1000 };
    await writeSecret(secretKey(this.config), JSON.stringify({ scope: this.config.databaseURL, uid: this.session.uid, refreshToken: this.session.refreshToken }));
    return this.session.idToken;
  }
  async uid() { await this.token(); return this.session!.uid; }
  async db(path: string, method = "GET", body?: unknown) {
    const token = await this.token();
    return this.request(`${this.config.databaseURL.replace(/\/$/, "")}/openLive/${path}.json?auth=${encodeURIComponent(token)}`, { method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
  }
  async team(team: Team) {
    const id = `team-${team.id.toLowerCase().replace(/[^a-z0-9-]/g, "-")}`.slice(0, 120);
    if (!safeId(id)) throw Error("This team needs a valid saved team identifier.");
    const cached = this.knownTeams.get(id);
    if (cached) return cached;
    const uid = await this.uid();
    const existing = await this.db(`teams/${id}`);
    if (!existing) {
      await this.db(`teamOwners/${id}`, "PUT", uid);
      await this.db(`teams/${id}`, "PUT", { name: team.name });
    }
    const owner = await this.db(`teamOwners/${id}`).catch(() => null) === uid;
    await this.db(`deviceTeams/${uid}/${id}`, "PUT", { name: existing?.name ?? team.name, owner });
    const result = { id, name: existing?.name ?? team.name, owner } as LinkedTeam;
    this.knownTeams.set(id, result); return result;
  }
  async teams(): Promise<LinkedTeam[]> {
    const data = await this.db(`deviceTeams/${await this.uid()}`);
    return Object.entries(data ?? {}).map(([id, t]: [string, any]) => ({ id, name: String(t.name), owner: !!t.owner }));
  }
  async invite(team: LinkedTeam) {
    if (!team.owner || !safeId(team.id)) throw Error("Only the team’s original scorer can share its invitation.");
    const existing = await this.db(`teamInvites/${team.id}`);
    if (existing?.code) return String(existing.code);
    const code = Array.from(await getRandomBytesAsync(10), (b) => b.toString(16).padStart(2, "0")).join("");
    await this.db("", "PATCH", { [`teamInvites/${team.id}`]: { code }, [`invites/${code}`]: { team: team.id } });
    return code;
  }
  async join(value: string) {
    const code = value.toLowerCase().replace(/[\s-]/g, "");
    if (!/^[a-f0-9]{20}$/.test(code)) throw Error("Enter or paste the team invitation code shared by the scorer.");
    const invite = await this.db(`invites/${code}`);
    const id = invite?.team;
    if (typeof id !== "string" || !safeId(id)) throw Error("This team invitation was not found.");
    const team = await this.db(`teams/${id}`);
    if (!team?.name) throw Error("This team invitation was not found.");
    const uid = await this.uid();
    await this.db(`teamLinks/${id}/${uid}`, "PUT", { code });
    const owner = await this.db(`teamOwners/${id}`).catch(() => null) === uid;
    await this.db(`deviceTeams/${uid}/${id}`, "PUT", { name: team.name, owner });
    return team.name as string;
  }
  async unlink(id: string) {
    if (!safeId(id)) throw Error("Invalid team.");
    const uid = await this.uid();
    await this.db(`teamLinks/${id}/${uid}`, "DELETE");
    await this.db(`deviceTeams/${uid}/${id}`, "DELETE");
  }
  async publish(id: string, match: Match, events: Event[], mode: BroadcastMode, names: NameFormat) {
    if (!/^live-[a-z0-9-]{12,100}$/.test(id)) throw Error("Invalid broadcast identifier.");
    const uid = await this.uid();
    if (!this.claimed.has(id)) { await this.db(`owners/${id}`, "PUT", uid); this.claimed.add(id); }
    if (mode === "off") { this.published.delete(id); await this.db("", "PATCH", { [`matches/${id}`]: null, [`catalog/${id}`]: null }); return; }
    const home = await this.team(match.home), away = await this.team(match.away);
    const score = publicScore(match, events, names === "surname" ? "surname" : false);
    const current = score.innings[score.index];
    // Summary is deliberately assembled separately: no player labels, shots or IDs.
    const summary = { home: score.home, away: score.away, date: score.date, status: score.status, result: score.result, runs: current.runs, wickets: current.wickets, overs: current.overs, batting: current.team, visibility: mode, homeTeam: home.id, awayTeam: away.id, updatedAt: { ".sv": "timestamp" } };
    const stamp = { ".sv": "timestamp" };
    const payload = JSON.parse(JSON.stringify({ visibility: mode, homeTeam: home.id, awayTeam: away.id, score }));
    // After a confirmed write only the changed paths are sent (a new ball is one row, not the whole match).
    const previous = this.published.get(id);
    const patch = previous ? scorePatch(previous, payload, `matches/${id}`) : null;
    this.published.delete(id); // until this write is confirmed
    await this.db("", "PATCH", {
      ...(patch
        ? { ...patch, [`matches/${id}/score/updatedAt`]: stamp }
        : { [`matches/${id}`]: { ...payload, score: { ...payload.score, updatedAt: stamp } } }),
      [`catalog/${id}`]: summary,
    });
    this.published.set(id, payload);
  }
}
