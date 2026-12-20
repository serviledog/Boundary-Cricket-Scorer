import {
  DirectoryClient,
  MatchDirectory,
  ageGroups,
  indexCodes,
  validScorerCode,
} from "./directories";
import { accountAccess, AccountAccess, Membership } from "./subscription";
import { analyzeMatch } from "./matchAnalysis";
import { spectatorProjection, SpectatorDetails } from "./spectatorProjection";
import {
  Event,
  Match,
  bowlerOvers,
  formatDismissal,
  inningsOvers,
  replay,
  teamsFor,
} from "./cricket";
/** Explicit public projection: never upload event archives, profile IDs, DOB or library records. */
export function publicScore(match: Match, events: Event[], initials: boolean | "surname" = false) {
  const analysis = analyzeMatch(match, events);
  const state = analysis.state;
  const players = [...state.match.home.players, ...state.match.away.players];
  const name = (id: string | null | undefined) => {
    const full = players.find((p) => p.id === id)?.name ?? "Unknown player";
    if (initials === "surname") {
      const parts = full.trim().split(/\s+/);
      return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(" ")}` : full;
    }
    return initials
      ? full
          .split(/\s+/)
          .filter(Boolean)
          .map((p) => p[0] + ".")
          .join(" ")
      : full;
  };
  const innings = state.innings.map((s, index) => {
    const sides = teamsFor(state.match, index);
    const battingOrder = [
      ...new Set([
        ...s.battingOrder,
        ...Object.keys(s.batters),
        ...[s.striker, s.nonStriker].filter((id): id is string => !!id),
      ]),
    ];
    return {
      team: sides.batting.name,
      runs: s.runs,
      wickets: s.wickets,
      overs: inningsOvers(s),
      completedOvers: s.completedOvers,
      runRate: s.balls
        ? s.runs /
          (s.completedOvers +
            s.overBalls /
              (s.overs.at(-1)?.ballsPerOver ?? state.rules.ballsPerOver))
        : 0,
      ended: s.ended,
      extras: s.extras,
      striker: name(s.striker),
      nonStriker: name(s.nonStriker),
      bowler: name(s.bowler),
      yetToBat: sides.batting.players
        .filter((p) => !battingOrder.includes(p.id))
        .map((p) => name(p.id)),
      batters: battingOrder.map((id) => {
        const b = s.batters[id];
        const d = b?.dismissal;
        return {
          key: `p${players.findIndex((p) => p.id === id) + 1}`,
          name: name(id),
          runs: b?.runs ?? 0,
          balls: b?.balls ?? 0,
          fours: b?.fours ?? 0,
          sixes: b?.sixes ?? 0,
          credit: b?.creditedExtras ?? 0,
          strikeRate: b?.balls ? (100 * b.runs) / b.balls : 0,
          facing: s.striker === id,
          active: s.striker === id || s.nonStriker === id,
          dismissal: b?.retiredHurt
            ? (b.retirement ?? "Retired hurt")
            : !b?.out
              ? "Not out"
              : d
                ? formatDismissal(d, name)
                : "out",
        };
      }),
      bowlers: Object.entries(s.bowlers).map(([id, b]) => ({
        key: `p${players.findIndex((p) => p.id === id) + 1}`,
        current: s.bowler === id,
        name: name(id),
        overs: bowlerOvers(b),
        maidens: b.maidens,
        runs: b.runs,
        wickets: b.wickets,
        wides: b.wides,
        noBalls: b.noBalls,
        economy: b.overUnits ? b.runs / b.overUnits : 0,
      })),
      falls: s.falls.map((f) => ({
        number: f.number,
        runs: f.runs,
        over: f.over,
        batter: name(f.batter),
        kind: f.kind,
      })),
      oversDetail: s.overs.map((o) => ({
        number: o.number,
        runs: o.runs,
        wickets: o.wickets,
        complete: o.complete,
        endedEarly: !!o.endedEarly,
        cumulative: o.cumulativeRuns,
        progress: o.complete ? o.number : o.number - 1 + Math.min(0.99, o.deliveries.filter((d) => d.counted).length / o.ballsPerOver),
        balls: o.deliveries.map((d) => d.label),
      })),
      shots: s.shots.map((p) => ({
        batter: name(p.batter),
        batterKey: `p${players.findIndex((player) => player.id === p.batter) + 1}`,
        runs: p.runs,
        x: p.point.x,
        y: p.point.y,
      })),
    };
  });
  return {
    version: 1,
    home: state.match.home.name,
    away: state.match.away.name,
    venue: state.match.venue,
    date: state.match.date,
    oversLimit: state.rules.overs,
    ballsPerOver: state.rules.ballsPerOver,
    wagonWheelEnabled: !!state.rules.wagonWheel,
    index: state.index,
    status: state.result ? "completed" : "live",
    result: state.result ?? "",
    initials: !!initials,
    innings,
    ...({ viewer: spectatorProjection(analysis, name) } as { viewer?: SpectatorDetails }),
  };
}
export type PublicScore = ReturnType<typeof publicScore> & {
  broadcastPaused?: boolean;
  directory?: MatchDirectory;
};
export type FirebaseConfig = {
  apiKey: string;
  databaseURL: string;
  projectId: string;
  siteURL: string;
};
export function validateFirebaseConfig(c: FirebaseConfig) {
  if (!/^[a-z][a-z0-9-]{4,62}$/.test(c.projectId))
    throw Error("Enter the Firebase project ID.");
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(c.apiKey))
    throw Error("Enter the Web app API key.");
  if (
    !/^https:\/\/[a-z0-9.-]+\.(?:firebaseio\.com|firebasedatabase\.app)\/?$/.test(
      c.databaseURL,
    )
  )
    throw Error("Enter the HTTPS Realtime Database URL from Firebase.");
  if (
    !/^https:\/\/[a-z0-9-]+\.(?:web\.app|firebaseapp\.com)\/?$/.test(c.siteURL)
  )
    throw Error("Enter the Firebase Hosting web.app address.");
  return {
    ...c,
    databaseURL: c.databaseURL.replace(/\/$/, ""),
    siteURL: c.siteURL.replace(/\/$/, ""),
  };
}
export type LiveSession = {
  uid: string;
  idToken: string;
  refreshToken: string;
  expiresAt: number;
};
export class SessionExpiredError extends Error {}
/** Multi-path update that turns `previous` into `next` (both JSON-safe), or null when a full write is simpler.
 * Realtime Database stores arrays as index-keyed objects, so appending a ball writes one row, not the match. */
export function scorePatch(
  previous: unknown,
  next: unknown,
  base: string,
  limit = 400,
): Record<string, unknown> | null {
  const out: Record<string, unknown> = {};
  let count = 0;
  const object = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v);
  const walk = (a: unknown, b: unknown, path: string): boolean => {
    if (Array.isArray(a) && Array.isArray(b)) {
      for (let i = 0; i < Math.max(a.length, b.length); i++)
        if (!(i < b.length ? walk(a[i], b[i], `${path}/${i}`) : set(`${path}/${i}`, null)))
          return false;
      return true;
    }
    if (object(a) && object(b)) {
      for (const key of new Set([...Object.keys(a), ...Object.keys(b)]))
        if (!(key in b ? walk(a[key], b[key], `${path}/${key}`) : set(`${path}/${key}`, null)))
          return false;
      return true;
    }
    return JSON.stringify(a) === JSON.stringify(b) || set(path, b ?? null);
  };
  const set = (path: string, value: unknown) => {
    out[path] = value;
    return ++count <= limit;
  };
  return walk(previous, next, base) ? out : null;
}
type Request = typeof fetch;
async function request(url: string, init: RequestInit, fetcher: Request) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 15000);
  try {
    const r = await fetcher(url, { ...init, signal: abort.signal });
    if (!r.ok) {
      const detail = await r.json().catch(() => null);
      const code = String(detail?.error?.message ?? "");
      if (
        /INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND/.test(code)
      )
        throw Error("The scorer email or password is incorrect.");
      if (/EMAIL_EXISTS/.test(code))
        throw Error(
          "An account already exists for this email. Log in or reset your password.",
        );
      if (/INVALID_EMAIL/.test(code))
        throw Error("Enter a valid email address.");
      if (/WEAK_PASSWORD/.test(code))
        throw Error("Use a password with at least six characters.");
      if (/TOO_MANY_ATTEMPTS|TOO_MANY_REQUESTS/.test(code))
        throw Error("Too many requests. Please try again later.");
      if (/USER_DISABLED/.test(code))
        throw new SessionExpiredError(
          "This account has been disabled. Contact the app administrator.",
        );
      if (
        /INVALID_REFRESH_TOKEN|INVALID_GRANT|TOKEN_EXPIRED|USER_NOT_FOUND|PROJECT_NUMBER_MISMATCH/.test(
          code,
        )
      )
        throw new SessionExpiredError(
          "Your saved login has expired. Please log in again.",
        );
      if (/OPERATION_NOT_ALLOWED/.test(code))
        throw Error(
          "Enable Email/Password sign-in in Firebase Authentication.",
        );
      if (/API_KEY_INVALID|INVALID_API_KEY/.test(code))
        throw Error("Check the Firebase Web app API key.");
      throw Error(
        r.status === 401 || r.status === 403
          ? "Sign-in or publishing permission denied. Check the scorer UID and database rules."
          : `Firebase request failed (${r.status}). Retry when connected.`,
      );
    }
    return r.status === 204 ? null : await r.json();
  } finally {
    clearTimeout(timer);
  }
}
export class FirebasePublisher {
  session: LiveSession | null = null;
  private directoryService?: DirectoryClient;
  private previousDirectories = new Map<string, MatchDirectory | undefined>();
  get directories() {
    return (this.directoryService ??= new DirectoryClient(
      () => {
        if (!this.session) throw Error("Log in first.");
        return this.session.uid;
      },
      async (path, method = "GET", body, query = {}) => {
        const token = await this.token(),
          params = new URLSearchParams({ ...query, auth: token });
        return request(
          `${this.config.databaseURL.replace(/\/$/, "")}/${path}.json?${params}`,
          {
            method,
            headers: { "Content-Type": "application/json" },
            ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          },
          this.fetcher,
        );
      },
    ));
  }
  constructor(
    readonly config: FirebaseConfig,
    private fetcher: Request = fetch,
  ) {
    validateFirebaseConfig(config);
  }
  async signIn(email: string, password: string) {
    const d = await request(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${this.config.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      },
      this.fetcher,
    );
    this.session = {
      uid: d.localId,
      idToken: d.idToken,
      refreshToken: d.refreshToken,
      expiresAt: Date.now() + Number(d.expiresIn) * 1000,
    };
    return this.session.uid;
  }
  async restoreLogin(uid: string, refreshToken: string) {
    this.session = { uid, refreshToken, idToken: "", expiresAt: 0 };
    try {
      await this.token();
    } catch (e) {
      this.session = null;
      throw e;
    }
  }
  private async authAction(action: string, body: unknown) {
    return request(
      `https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${this.config.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      this.fetcher,
    );
  }
  async signUp(email: string, password: string) {
    if (!email.trim() || password.length < 6)
      throw Error(
        "Enter an email and a password with at least six characters.",
      );
    const d = await this.authAction("signUp", {
      email: email.trim(),
      password,
      returnSecureToken: true,
    });
    this.session = {
      uid: d.localId,
      idToken: d.idToken,
      refreshToken: d.refreshToken,
      expiresAt: Date.now() + Number(d.expiresIn) * 1000,
    };
    return this.session.uid;
  }
  async sendVerification() {
    await this.authAction("sendOobCode", {
      requestType: "VERIFY_EMAIL",
      idToken: await this.token(),
    });
  }
  async resetPassword(email: string) {
    if (!email.trim()) throw Error("Enter your account email first.");
    try {
      await this.authAction("sendOobCode", {
        requestType: "PASSWORD_RESET",
        email: email.trim(),
      });
    } catch (error) {
      if (
        !(error instanceof Error) ||
        !/email or password is incorrect/.test(error.message)
      )
        throw error;
    }
  }
  async access(refresh = false): Promise<AccountAccess> {
    if (refresh && this.session) this.session.expiresAt = 0;
    const token = await this.token();
    const d = await this.authAction("lookup", { idToken: token }),
      user = d.users?.[0];
    if (!user || user.localId !== this.session!.uid) {
      this.session = null;
      throw Error("Your session is no longer valid. Please log in again.");
    }
    const uid = this.session!.uid;
    const read = (path: string) =>
      request(
        `${this.config.databaseURL}/${path}.json?auth=${encodeURIComponent(token)}`,
        { method: "GET" },
        this.fetcher,
      );
    const [approved, trial, membership] = await Promise.all([
      read(`approvedScorers/${uid}`),
      read("accessPolicy/trialEnabled"),
      read(`memberships/${uid}`),
    ]);
    return accountAccess(
      uid,
      user.email ?? "",
      user.emailVerified === true,
      approved,
      trial,
      membership as Membership | null,
    );
  }
  private async token() {
    if (!this.session)
      throw Error("Sign in to publish. Scoring continues offline.");
    if (this.session.expiresAt < Date.now() + 60000) {
      const d = await request(
        `https://securetoken.googleapis.com/v1/token?key=${this.config.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(this.session.refreshToken)}`,
        },
        this.fetcher,
      );
      if (!this.session || d.user_id !== this.session.uid)
        throw new SessionExpiredError(
          "Please log in again to confirm your account.",
        );
      this.session = {
        uid: d.user_id,
        idToken: d.id_token,
        refreshToken: d.refresh_token,
        expiresAt: Date.now() + Number(d.expires_in) * 1000,
      };
    }
    return this.session.idToken;
  }
  /** A reserved alias is immutable, so printed codes never change destination. */
  async createShortLink(id: string) {
    if (!/^[a-z0-9-]{8,120}$/.test(id)) throw Error("Invalid public match ID.");
    const token = await this.token();
    for (let attempt = 0; attempt < 3; attempt++) {
      const code = Array.from(
        { length: 10 },
        () =>
          "abcdefghijklmnopqrstuvwxyz0123456789"[
            Math.floor(Math.random() * 36)
          ],
      ).join("");
      try {
        await request(
          `${this.config.databaseURL.replace(/\/$/, "")}/links/${code}.json?auth=${encodeURIComponent(token)}&print=silent`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(id),
          },
          this.fetcher,
        );
        return code;
      } catch (error) {
        // An occupied alias is rejected by the rules; retry with a new code.
        if (
          attempt === 2 ||
          !(error instanceof Error) ||
          !/permission denied/i.test(error.message)
        )
          throw error;
      }
    }
    throw Error("Could not reserve a short match link.");
  }
  async checkPublished(id: string) {
    const base = this.config.databaseURL.replace(/\/$/, "");
    return (
      typeof (await request(
        `${base}/matches/${encodeURIComponent(id)}/updatedAt.json`,
        {},
        this.fetcher,
      )) === "number"
    );
  }
  /** `previous` is the score this device last published successfully; when given, only changes are sent. */
  async publish(id: string, score: PublicScore | null, previous?: PublicScore) {
    if (!/^[a-z0-9-]{8,120}$/.test(id)) throw Error("Invalid public match ID.");
    const token = await this.token(),
      base = this.config.databaseURL.replace(/\/$/, "");
    // Claim once with an immutable owner; other approved scorers cannot overwrite it.
    if (score)
      await request(
        `${base}/owners/${id}.json?auth=${encodeURIComponent(token)}&print=silent`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(this.session!.uid),
        },
        this.fetcher,
      );
    if (!this.previousDirectories.has(id)) {
      const previous = await request(
        `${base}/catalog/${id}.json`,
        {},
        this.fetcher,
      );
      this.previousDirectories.set(id, previous?.directory);
    }
    const previousDirectory = this.previousDirectories.get(id);
    const current = score?.innings[score.index];
    const data = score ? { ...score, updatedAt: { ".sv": "timestamp" } } : null;
    const summary = score
      ? {
          home: score.home,
          away: score.away,
          date: score.date,
          status: score.status,
          broadcastPaused: !!score.broadcastPaused,
          ...(score.directory
            ? {
                directory: score.directory,
                scorerCode: score.directory.scorerCode,
                schoolCodes: Object.fromEntries(
                  indexCodes(score.directory).map((code) => [code, true]),
                ),
                ageGroups: ageGroups(score.directory),
              }
            : {}),
          result: score.result,
          runs: current?.runs ?? 0,
          wickets: current?.wickets ?? 0,
          overs: current?.overs ?? "0.0",
          batting: current?.team ?? "",
          updatedAt: { ".sv": "timestamp" },
        }
      : null;
    const patch =
      score && previous
        ? scorePatch(
            JSON.parse(JSON.stringify(previous)),
            JSON.parse(JSON.stringify(score)),
            "matches/" + id,
          )
        : null;
    const updates: Record<string, unknown> = {
      ...(patch
        ? { ...patch, [`matches/${id}/updatedAt`]: { ".sv": "timestamp" } }
        : { ["matches/" + id]: data }),
      ["catalog/" + id]: summary,
    };
    if (
      previousDirectory?.scorerCode &&
      validScorerCode(previousDirectory.scorerCode)
    )
      updates[`scorerMatches/${previousDirectory.scorerCode}/${id}`] = null;
    for (const code of indexCodes(previousDirectory))
      updates[`schoolMatches/${code}/${id}`] = null;
    if (score?.directory) {
      updates[`scorerMatches/${score.directory.scorerCode}/${id}`] = summary;
      for (const code of indexCodes(score.directory))
        updates[`schoolMatches/${code}/${id}`] = summary;
    }
    await request(
      `${base}/.json?auth=${encodeURIComponent(token)}&print=silent`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      },
      this.fetcher,
    );
    this.previousDirectories.set(id, score?.directory);
  }
}
