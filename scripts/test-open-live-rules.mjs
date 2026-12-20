// Local emulator only. Exercises the actual Firebase rules with device identities.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const origin = "http://127.0.0.1:9000", ns = "demo-boundary-default-rtdb";
function token(uid) {
  const enc = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  return enc({ alg: "none", typ: "JWT" }) + "." + enc({ sub: uid, user_id: uid, aud: "demo-boundary", iss: "https://securetoken.google.com/demo-boundary", iat: now, exp: now + 3600, auth_time: now, firebase: { sign_in_provider: "anonymous", identities: {} } }) + ".";
}
async function req(path, uid, method = "GET", body) {
  return fetch(`${origin}/${path}.json?ns=${ns}${uid ? `&auth=${encodeURIComponent(token(uid))}` : ""}`, { method, headers: { "Content-Type": "application/json" }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}
async function ok(path, uid, method = "GET", body) { const r = await req(path, uid, method, body); assert.ok(r.ok, `${path}: ${await r.text()}`); }
async function denied(path, uid, method = "GET", body) { const r = await req(path, uid, method, body); assert.ok([401, 403].includes(r.status), `${path}: expected denied, got ${r.status}`); }
const rules = JSON.parse(await readFile(new URL("../firebase/database.rules.json", import.meta.url), "utf8"));
let r = await fetch(`${origin}/.settings/rules.json?ns=${ns}`, { method: "PUT", headers: { Authorization: "Bearer owner", "Content-Type": "application/json" }, body: JSON.stringify(rules) });
assert.ok(r.ok, await r.text());
const id = "live-security-test-12345", team = "team-home-test", away = "team-away-test", code = "abcdef0123456789abcd";
await ok(`openLive/owners/${id}`, "scorer", "PUT", "scorer");
await denied(`openLive/owners/${id}`, "stranger", "PUT", "stranger");
for (const id of [team, away]) {
  await ok(`openLive/teamOwners/${id}`, "scorer", "PUT", "scorer");
  await ok(`openLive/teams/${id}`, "scorer", "PUT", { name: "School U11" });
}
const score = { version: 1, home: "School U11", away: "Opposition U11", innings: [{ runs: 4, wickets: 0, batters: [{ name: "Private Player" }] }], updatedAt: 123 };
const summary = { home: score.home, away: score.away, date: "2026-10-29", status: "live", runs: 4, wickets: 0, overs: "0.1", visibility: "private", homeTeam: team, awayTeam: away, updatedAt: 123 };
function payload(visibility) { return { [`matches/${id}`]: { visibility, homeTeam: team, awayTeam: away, score }, [`catalog/${id}`]: { ...summary, visibility } }; }
await ok("openLive", "scorer", "PATCH", payload("private"));
await ok("openLive/catalog");
assert.ok(!(await (await req("openLive/catalog")).text()).includes("Private Player"));
await denied(`openLive/matches/${id}`);
await denied(`openLive/matches/${id}/score/innings/0/batters`, "stranger");
await ok(`openLive/matches/${id}`, "scorer");
await denied("openLive", "stranger", "PATCH", payload("public"));
await denied(`openLive/catalog/${id}/players`, "scorer", "PUT", ["Should never leak"]);
await ok("openLive", "scorer", "PATCH", { [`teamInvites/${team}`]: { code }, [`invites/${code}`]: { team } });
await denied("openLive/invites", "stranger");
await denied(`openLive/teamInvites/${team}`, "stranger");
await denied(`openLive/teamLinks/${team}/viewer`, "viewer", "PUT", { code: "00000000000000000000" });
await ok(`openLive/teamLinks/${team}/viewer`, "viewer", "PUT", { code });
await ok(`openLive/deviceTeams/viewer/${team}`, "viewer", "PUT", { name: "School U11", owner: false });
await ok(`openLive/matches/${id}`, "viewer");
await denied(`openLive/deviceTeams/viewer`, "stranger");
await denied(`openLive/deviceTeams/viewer/${team}/owner`, "viewer", "PUT", true);
await ok(`openLive/teamLinks/${team}/viewer`, "viewer", "DELETE");
await denied(`openLive/matches/${id}`, "viewer");
await ok("openLive", "scorer", "PATCH", payload("public"));
await ok(`openLive/matches/${id}`);
await ok("openLive", "scorer", "PATCH", payload("private"));
await denied(`openLive/matches/${id}`);
await ok("openLive", "scorer", "PATCH", { [`matches/${id}`]: null, [`catalog/${id}`]: null });
assert.equal(await (await req(`openLive/catalog/${id}`)).json(), null);
console.log("Open Live rules passed: anonymous public viewing; owner-only writes; summary-only private listing; invitation linking; forbidden enumeration/forged membership; access revocation; public/private/off transitions.");
