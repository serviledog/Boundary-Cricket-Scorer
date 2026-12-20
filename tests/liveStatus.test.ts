import { test } from "node:test";
import assert from "node:assert/strict";
import { publicScore, PublicScore } from "../src/liveScore";
import { Publications, syncPublications } from "../src/liveSync";
import { liveStatus } from "../src/liveStatus";
import { accountAccess } from "../src/subscription";
import { defaultRules, Match } from "../src/cricket";
const match: Match = {
  id: "m",
  home: { id: "a", name: "A", players: [] },
  away: { id: "b", name: "B", players: [] },
  venue: "",
  date: "2026-10-26",
  ballType: "Leather",
  toss: "a",
  decision: "bat",
  rules: { ...defaultRules },
};
const score = publicScore(match, []),
  config = {
    projectId: "test",
    apiKey: "public-key",
    databaseURL: "https://test.firebaseio.com",
    siteURL: "https://test.web.app",
  };
const account = accountAccess("u", "e", true, false, true, null);
const record = () => ({
  id: "public-match-123",
  project: "test",
  enabled: true,
  initials: true,
});
test("live status requires this match's acknowledgement, current score and recent connection check", () => {
  const r = {
    ...record(),
    fingerprint: JSON.stringify(score),
    lastSent: 1000,
    checkedAt: 2000,
  };
  assert.equal(
    liveStatus(undefined, true, account, score, 2100).label,
    "Live off",
  );
  assert.equal(
    liveStatus(r, false, account, score, 2100).label,
    "Log in to go live",
  );
  assert.equal(
    liveStatus(r, true, account, score, 2100).label,
    "Live · up to date",
  );
  assert.equal(
    liveStatus(r, true, account, { ...score, venue: "Changed" }, 2100).label,
    "Updating…",
  );
  assert.equal(
    liveStatus(r, true, account, score, 60000).label,
    "Check connection",
  );
  assert.equal(
    liveStatus({ ...r, lastError: "offline" }, true, account, score, 2100)
      .label,
    "Update waiting",
  );
});
test("pausing freezes the acknowledged score, never transmits later local balls and resume preserves link", async () => {
  const records: Publications = { m: record() },
    sent: (PublicScore | null)[] = [];
  let local = score;
  const client = {
    config,
    publish: async (_id: string, data: PublicScore | null) => {
      sent.push(data);
    },
    createShortLink: async () => "abcdefgh12",
  };
  await syncPublications(
    client,
    records,
    () => local,
    () => {},
  );
  const code = records.m.shortCode;
  records.m.paused = true;
  local = { ...score, venue: "Later local change" };
  await syncPublications(
    client,
    records,
    () => local,
    () => {},
  );
  assert.equal(sent.at(-1)?.venue, "");
  assert.equal(sent.at(-1)?.broadcastPaused, true);
  assert.equal(records.m.pauseAcknowledged, true);
  await syncPublications(
    client,
    records,
    () => local,
    () => {},
  );
  assert.equal(sent.length, 2);
  records.m.paused = false;
  await syncPublications(
    client,
    records,
    () => local,
    () => {},
  );
  assert.equal(sent.at(-1)?.venue, "Later local change");
  assert.equal(sent.at(-1)?.broadcastPaused, undefined);
  assert.equal(records.m.shortCode, code);
});
test("one match's network failure does not stop other matches or falsely acknowledge the failed match", async () => {
  const records: Publications = {
    bad: record(),
    good: { ...record(), id: "good-public-123" },
  };
  const client = {
    config,
    publish: async (id: string) => {
      if (id === records.bad.id) throw Error("offline");
    },
  };
  await assert.rejects(
    syncPublications(
      client,
      records,
      () => score,
      () => {},
    ),
  );
  assert.equal(records.bad.lastSent, undefined);
  assert.equal(records.bad.lastError, "offline");
  assert.ok(records.good.lastSent);
  assert.equal(records.good.lastError, undefined);
  assert.equal(records.bad.syncing, false);
});
test("heartbeat checks unchanged scores and retry restores a removed public copy without changing its identifier", async () => {
  const records: Publications = {
    m: {
      ...record(),
      fingerprint: JSON.stringify(score),
      lastSent: 1,
      checkedAt: 1,
      shortCode: "abcdefgh12",
    },
  };
  let writes = 0;
  await syncPublications(
    {
      config,
      publish: async () => {
        writes++;
      },
      checkPublished: async () => false,
    },
    records,
    () => score,
    () => {},
  );
  assert.equal(writes, 1);
  assert.equal(records.m.shortCode, "abcdefgh12");
  assert.ok(records.m.checkedAt! > 1);
});
test("pausing before first acknowledgement does not unexpectedly publish a match", async () => {
  const records: Publications = { m: { ...record(), paused: true } };
  let writes = 0;
  await syncPublications(
    {
      config,
      publish: async () => {
        writes++;
      },
    },
    records,
    () => score,
    () => {},
  );
  assert.equal(writes, 0);
  assert.equal(liveStatus(records.m, true, account, score).label, "Paused");
});
