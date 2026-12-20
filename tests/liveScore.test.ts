import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { repository } from "../src/repository";
import { parseBackup } from "../src/backups";
import { defaultRules, Event, Match } from "../src/cricket";
import {
  FirebasePublisher,
  publicScore,
  scorePatch,
  validateFirebaseConfig,
} from "../src/liveScore";
import { Publications, syncPublications } from "../src/liveSync";
const match: Match = {
  id: "local-private",
  home: {
    id: "home",
    name: "Willow U11",
    players: [
      { id: "a", name: "Alex Reed", profileId: "private-profile-id" },
      { id: "b", name: "Sam Taylor" },
    ],
  },
  away: {
    id: "away",
    name: "Riverside U11",
    players: [
      { id: "c", name: "Jamie Lee" },
      { id: "d", name: "Robin Ray" },
    ],
  },
  venue: "Oval",
  date: "2026-10-24",
  ballType: "Leather",
  toss: "home",
  decision: "bat",
  rules: { ...defaultRules, overs: 2, creditWides: true },
};
const events: Event[] = [
  { type: "open", striker: "a", nonStriker: "b", bowler: "c" },
  {
    type: "ball",
    kind: "run",
    runs: 4,
    boundary: true,
    shot: { x: 0.5, y: 0.2 },
  },
  { type: "ball", kind: "wide", runs: 2 },
];
const config = {
  apiKey: "public-api-key-test-123456789",
  projectId: "boundary-test",
  databaseURL: "https://boundary-test-default-rtdb.firebaseio.com",
  siteURL: "https://boundary-test.web.app",
};
test("public score reconciles extras, junior credit and Undo without exposing profile/internal IDs", () => {
  const s = publicScore(match, events, true),
    i = s.innings[0];
  assert.equal(i.runs, 7);
  assert.equal(i.overs, "0.1");
  assert.equal(i.batters[0].name, "A. R.");
  assert.equal(i.batters[0].runs, 7);
  assert.equal(i.batters[0].credit, 3);
  assert.equal(i.extras.wide, 3);
  assert.equal(i.shots.length, 1);
  assert.equal(i.oversDetail[0].runs, 7);
  const json = JSON.stringify(s);
  for (const privateText of [
    "private-profile-id",
    "local-private",
    "Alex Reed",
    "profileId",
  ])
    assert.ok(!json.includes(privateText));
  assert.equal(publicScore(match, events.slice(0, -1)).innings[0].runs, 4);
  assert.equal(
    publicScore(match, events.slice(0, 1)).innings[0].shots.length,
    0,
  );
});
test("public score preserves actual early-over boundaries and final result", () => {
  const s = publicScore(match, [
    ...events,
    { type: "endOver" },
    { type: "end" },
    { type: "innings" },
    { type: "open", striker: "c", nonStriker: "d", bowler: "a" },
    { type: "ball", kind: "run", runs: 6 },
    { type: "ball", kind: "run", runs: 2 },
  ]);
  assert.equal(s.status, "completed");
  assert.equal(s.innings[0].oversDetail[0].endedEarly, true);
  assert.equal(s.innings[0].oversDetail.length, 1);
  assert.ok(s.result.includes("won"));
});
test("Firebase config accepts only explicit Firebase HTTPS hosts", () => {
  assert.equal(
    validateFirebaseConfig({ ...config, databaseURL: config.databaseURL + "/" })
      .databaseURL,
    config.databaseURL,
  );
  for (const databaseURL of [
    "http://localhost",
    "https://evil.example",
    "https://foo.firebaseio.com.evil.example",
    "https://foo.firebaseio.com/path",
  ])
    assert.throws(() => validateFirebaseConfig({ ...config, databaseURL }));
});
test("publisher authenticates, refreshes tokens, claims ownership and atomically publishes/removes without sending password to database", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: any, init: any) => {
    calls.push({ url: String(url), init });
    if (String(url).includes("signInWithPassword"))
      return new Response(
        JSON.stringify({
          localId: "uid1",
          idToken: "id1",
          refreshToken: "refresh1",
          expiresIn: "3600",
        }),
      );
    if (String(url).includes("securetoken"))
      return new Response(
        JSON.stringify({
          user_id: "uid1",
          id_token: "id2",
          refresh_token: "refresh2",
          expires_in: "3600",
        }),
      );
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  const p = new FirebasePublisher(config, fetcher);
  await assert.rejects(
    () => p.publish("public-match-1", publicScore(match, events)),
    /Sign in/,
  );
  await p.signIn("scorer@example.test", "private-password");
  p.session!.expiresAt = 0;
  await p.publish("public-match-1", publicScore(match, events));
  assert.equal(calls.length, 5);
  assert.ok(calls[1].url.includes("securetoken"));
  assert.ok(calls[2].url.includes("/owners/public-match-1"));
  assert.ok(calls[3].url.includes("/catalog/public-match-1.json"));
  assert.ok(calls[4].url.includes("auth=id2"));
  const payload = JSON.parse(String(calls[4].init.body));
  assert.equal(payload["matches/public-match-1"].innings[0].runs, 7);
  assert.equal(payload["catalog/public-match-1"].runs, 7);
  assert.deepEqual(payload["matches/public-match-1"].updatedAt, {
    ".sv": "timestamp",
  });
  assert.ok(!JSON.stringify(calls.slice(1)).includes("private-password"));
  await p.publish("public-match-1", null);
  const removed = JSON.parse(String(calls.at(-1)!.init.body));
  assert.equal(removed["matches/public-match-1"], null);
  assert.equal(removed["catalog/public-match-1"], null);
});
test("permission failure cannot claim success or proceed to public writes", async () => {
  const p = new FirebasePublisher(
    config,
    (async () => new Response("{}", { status: 403 })) as typeof fetch,
  );
  p.session = {
    uid: "x",
    idToken: "x",
    refreshToken: "x",
    expiresAt: Date.now() + 1e6,
  };
  await assert.rejects(
    () => p.publish("public-match-1", publicScore(match, events)),
    /permission denied/,
  );
});
test("retry sends latest local score, persists only acknowledged state, skips unchanged and retries removal", async () => {
  const records: Publications = {
    local: {
      id: "public-match-1",
      project: config.projectId,
      enabled: true,
      initials: true,
    },
  };
  let fail = true,
    saves = 0,
    current = publicScore(match, events),
    sent: any[] = [];
  const client = {
    config,
    publish: async (id: string, data: any) => {
      if (fail) throw Error("offline");
      sent.push(data);
    },
  };
  await assert.rejects(() =>
    syncPublications(
      client,
      records,
      () => current,
      () => saves++,
    ),
  );
  assert.equal(records.local.fingerprint, undefined);
  current = publicScore(match, events.slice(0, -1));
  fail = false;
  await syncPublications(
    client,
    records,
    () => current,
    () => saves++,
  );
  assert.equal(sent[0].innings[0].runs, 4);
  assert.ok(saves > 0);
  await syncPublications(
    client,
    records,
    () => current,
    () => saves++,
  );
  assert.equal(sent.length, 1);
  records.local.enabled = false;
  records.local.removePending = true;
  fail = true;
  await assert.rejects(() =>
    syncPublications(
      client,
      records,
      () => current,
      () => saves++,
    ),
  );
  assert.equal(records.local.removePending, true);
  fail = false;
  await syncPublications(
    client,
    records,
    () => {
      throw Error("Deleted local match must not be loaded for remote removal.");
    },
    () => saves++,
  );
  assert.equal(sent.at(-1), null);
  assert.equal(records.local.removePending, false);
});
test("full backup excludes publishing config and opt-ins; crafted restores cannot publish", () => {
  const db = new DatabaseSync(":memory:");
  const repo = repository({
    execSync: (q) => db.exec(q),
    runSync: (q, ...p) => db.prepare(q).run(...p),
    getAllSync: <T>(q: string, ...p: (string | number)[]) =>
      db.prepare(q).all(...p) as T[],
  });
  repo.setPreference("liveConfig", config);
  repo.setPreference("livePublications", { private: "state" });
  repo.setPreference("display", { theme: "light", zero: true });
  const b = repo.snapshot();
  assert.deepEqual(
    b.preferences.map((p) => p.key),
    ["display"],
  );
  assert.throws(
    () =>
      parseBackup(
        JSON.stringify({
          ...b,
          preferences: [{ key: "livePublications", value: {} }],
        }),
      ),
    /cannot be restored/,
  );
  db.close();
});

test("incoming wicket replacement figures remain in the online scorecard", () => {
  const m = {
    ...match,
    home: {
      ...match.home,
      players: [...match.home.players, { id: "new", name: "New Player" }],
    },
  };
  const s = publicScore(m, [
    events[0],
    {
      type: "ball",
      kind: "run",
      runs: 0,
      wicket: {
        kind: "Bowled",
        player: "a",
        nextStriker: "new",
        nextNonStriker: "b",
      },
    },
    { type: "ball", kind: "run", runs: 4 },
  ]);
  assert.equal(
    s.innings[0].batters.find((b) => b.name === "New Player")?.runs,
    4,
  );
  assert.equal(
    s.innings[0].batters.reduce((r, b) => r + b.runs, 0),
    4,
  );
});

test("short links retry occupied codes, require acknowledgement and never contain credentials", async () => {
  const calls: { url: string; body: string }[] = [];
  const p = new FirebasePublisher(config, (async (url, init) => {
    calls.push({ url: String(url), body: String(init?.body) });
    return new Response(calls.length === 1 ? "{}" : "null", {
      status: calls.length === 1 ? 403 : 200,
    });
  }) as typeof fetch);
  await assert.rejects(() => p.createShortLink("public-match-123"), /Sign in/);
  p.session = {
    uid: "owner",
    idToken: "private-token",
    refreshToken: "private-refresh",
    expiresAt: Date.now() + 100000,
  };
  const code = await p.createShortLink("public-match-123");
  assert.match(code, /^[a-z0-9]{10}$/);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].body, '"public-match-123"');
  assert.ok(!code.includes("private"));
});

test("existing published matches gain a short link without retransmitting unchanged scores", async () => {
  const score = publicScore(match, events);
  const records: Publications = {
    local: {
      id: "public-match-123",
      project: config.projectId,
      enabled: true,
      initials: true,
      fingerprint: JSON.stringify(score),
    },
  };
  let attempts = 0,
    sends = 0;
  const client = {
    config,
    publish: async () => {
      sends++;
    },
    createShortLink: async () => {
      if (++attempts === 1) throw Error("offline");
      return "abcdefgh12";
    },
  };
  await assert.rejects(() =>
    syncPublications(
      client,
      records,
      () => score,
      () => {},
    ),
  );
  assert.equal(records.local.shortCode, undefined);
  await syncPublications(
    client,
    records,
    () => score,
    () => {},
  );
  await syncPublications(
    client,
    records,
    () => score,
    () => {},
  );
  assert.equal(records.local.shortCode, "abcdefgh12");
  assert.equal(attempts, 2);
  assert.equal(sends, 0);
});

test("publishing atomically indexes both schools and scorer, clears former indexes and removes all feeds", async () => {
  const calls: any[] = [];
  const old = {
    scorerCode: "scr-abcdefgh",
    homeSchoolCode: "sch-abcdefgh",
    awaySchoolCode: "sch-bcdefghj",
  };
  const p = new FirebasePublisher(config, (async (url: any, init: any) => {
    calls.push({ url, init });
    return Response.json(
      String(url).includes("catalog/") ? { directory: old } : {},
    );
  }) as typeof fetch);
  p.session = {
    uid: "x",
    idToken: "x",
    refreshToken: "x",
    expiresAt: Date.now() + 1e6,
  };
  const score = {
    ...publicScore(match, events, true),
    directory: {
      ...old,
      awaySchoolCode: "sch-cdefghjk",
      homeAgeGroup: 11,
      awayAgeGroup: 12,
    },
  };
  await p.publish("public-match-1", score);
  let payload = JSON.parse(calls.at(-1).init.body);
  assert.equal(payload["schoolMatches/sch-bcdefghj/public-match-1"], null);
  for (const prefix of [
    "schoolMatches/sch-abcdefgh",
    "schoolMatches/sch-cdefghjk",
    "scorerMatches/scr-abcdefgh",
  ])
    assert.equal(payload[`${prefix}/public-match-1`].runs, 7);
  assert.deepEqual(payload["catalog/public-match-1"].ageGroups, {
    u11: true,
    u12: true,
  });
  assert.ok(!JSON.stringify(payload).includes("private-profile-id"));
  await p.publish("public-match-1", null);
  payload = JSON.parse(calls.at(-1).init.body);
  assert.equal(Object.keys(payload).length, 5);
  assert.ok(Object.values(payload).every((v) => v === null));
});

/** Minimal Realtime Database model: arrays are index-keyed objects, null deletes, read-back restores arrays. */
function applyRTDB(root: any, updates: Record<string, unknown>) {
  const tree = JSON.parse(JSON.stringify(root ?? {}), (_k, v) =>
    Array.isArray(v) ? Object.fromEntries(v.map((x, i) => [i, x])) : v);
  for (const [path, value] of Object.entries(updates)) {
    const keys = path.split("/");
    let node = tree;
    for (const k of keys.slice(0, -1)) node = node[k] ??= {};
    if (value === null) delete node[keys.at(-1)!];
    else node[keys.at(-1)!] = JSON.parse(JSON.stringify(value));
  }
  const read = (v: any): any => {
    if (!v || typeof v !== "object") return v;
    const entries = Object.entries(v).filter(([, x]) => x !== undefined && !(x && typeof x === "object" && !Object.keys(x).length));
    if (!entries.length) return undefined;
    const out = Object.fromEntries(entries.map(([k, x]) => [k, read(x)]).filter(([, x]) => x !== undefined));
    const keys = Object.keys(out);
    return keys.length && keys.every((k, i) => k === String(i)) ? keys.map((k) => out[k]) : out;
  };
  return read(tree);
}

test("live updates send only the changed paths, and applying them reproduces the full score", async () => {
  const bodies: any[] = [];
  const fetcher = (async (url: any, init: any) => {
    if (String(url).includes("signInWithPassword"))
      return new Response(JSON.stringify({ localId: "uid1", idToken: "id1", refreshToken: "r1", expiresIn: "3600" }));
    if (init?.method === "PATCH") bodies.push(JSON.parse(String(init.body)));
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  const p = new FirebasePublisher(config, fetcher);
  await p.signIn("scorer@example.test", "pw");
  const before = publicScore(match, events.slice(0, -1));
  const after = publicScore(match, events);
  await p.publish("public-match-1", after, before);
  const patch = bodies.at(-1);
  assert.equal(patch["matches/public-match-1"], undefined, "no full-document write");
  assert.deepEqual(patch["matches/public-match-1/updatedAt"], { ".sv": "timestamp" });
  assert.ok(JSON.stringify(patch).length < JSON.stringify(after).length, "patch is smaller than the document");
  const strip = (v: any) => JSON.parse(JSON.stringify(v));
  const remote = applyRTDB({ matches: { "public-match-1": strip(before) } }, Object.fromEntries(Object.entries(patch).filter(([k]) => k.startsWith("matches/") && !k.endsWith("updatedAt"))));
  assert.deepEqual(applyRTDB(remote.matches["public-match-1"], {}), applyRTDB(strip(after), {}));
  // Undo shrinks arrays: trailing rows are deleted, not left behind.
  const undone = scorePatch(strip(after), strip(before), "m")!;
  assert.deepEqual(applyRTDB({ m: strip(after) }, undone).m, applyRTDB(strip(before), {}));
  assert.equal(scorePatch(strip(before), strip(after), "m", 1), null, "large changes fall back to a full write");
});

test("sync only sends a patch when the previous publish was confirmed", async () => {
  const sent: { score: any; previous: any }[] = [];
  let fail = false;
  const client = { config, publish: async (_id: string, score: any, previous?: any) => { if (fail) throw Error("offline"); sent.push({ score, previous }); } };
  const records: Publications = { local: { id: "public-match-1", project: config.projectId, enabled: true, initials: true } };
  let current = publicScore(match, events.slice(0, -1));
  await syncPublications(client, records, () => current, () => {});
  assert.equal(sent[0].previous, undefined);
  current = publicScore(match, events);
  await syncPublications(client, records, () => current, () => {});
  assert.ok(sent[1].previous, "second publish is a patch from the confirmed copy");
  fail = true;
  current = publicScore(match, events.slice(0, -1));
  await assert.rejects(() => syncPublications(client, records, () => current, () => {}));
  fail = false;
  await syncPublications(client, records, () => current, () => {});
  assert.equal(sent.at(-1)!.previous, undefined, "after a failed write the next publish is a full write");
});
