// Run only against the local demo emulators, never production.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = "http://127.0.0.1:9000",
  ns = "demo-boundary-default-rtdb";
const admin = {
  Authorization: "Bearer owner",
  "Content-Type": "application/json",
};
async function req(
  path,
  { token, method = "GET", body, privileged = false } = {},
) {
  return fetch(
    `${base}${path}.json?ns=${ns}${token ? "&auth=" + encodeURIComponent(token) : ""}`,
    {
      method,
      headers: privileged ? admin : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
}
const rules = JSON.parse(
  await readFile(
    new URL("../firebase/database.rules.json", import.meta.url),
    "utf8",
  ),
);
let r = await req("/.settings/rules", {
  method: "PUT",
  body: rules,
  privileged: true,
});
assert.ok(r.ok, await r.text());
await req("/", { method: "PUT", body: null, privileged: true });
async function user(email, verified = false) {
  if (process.env.RULES_LOCAL_TOKENS === "1") {
    // The emulator alone accepts unsigned test tokens; never production credentials.
    const uid = email.split("@")[0],
      now = Math.floor(Date.now() / 1000);
    const encode = (v) => Buffer.from(JSON.stringify(v)).toString("base64url");
    return {
      localId: uid,
      idToken:
        encode({ alg: "none", typ: "JWT" }) +
        "." +
        encode({
          email,
          email_verified: verified,
          sub: uid,
          user_id: uid,
          aud: "demo-boundary",
          iss: "https://securetoken.google.com/demo-boundary",
          iat: now,
          exp: now + 3600,
          auth_time: now,
          firebase: {
            sign_in_provider: "password",
            identities: { email: [email] },
          },
        }) +
        ".",
    };
  }
  const r = await fetch(
    "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password: "demo-password-only",
        returnSecureToken: true,
      }),
    },
  );
  assert.ok(r.ok);
  return r.json();
}
const a = await user(`scorer-${Date.now()}@example.test`),
  b = await user(`other-${Date.now()}@example.test`),
  stranger = await user(`stranger-${Date.now()}@example.test`);
for (const u of [a, b]) {
  r = await req("/approvedScorers/" + u.localId, {
    method: "PUT",
    body: true,
    privileged: true,
  });
  assert.ok(r.ok);
}
async function denied(path, opts = {}) {
  const r = await req(path, opts);
  assert.ok(!r.ok, `Expected denied ${opts.method ?? "GET"} ${path}`);
}
await denied("/");
await denied("/owners");
await denied("/approvedScorers");
await denied("/owners/match-123", { method: "PUT", body: a.localId });
await denied("/owners/match-123", {
  token: stranger.idToken,
  method: "PUT",
  body: stranger.localId,
});
r = await req("/owners/match-123", {
  token: a.idToken,
  method: "PUT",
  body: a.localId,
});
assert.ok(r.ok, await r.text());
await denied("/owners/match-123", {
  token: b.idToken,
  method: "PUT",
  body: b.localId,
});
await denied("/approvedScorers/" + stranger.localId, {
  token: a.idToken,
  method: "PUT",
  body: true,
});
const payload = {
  version: 1,
  home: "School A",
  away: "School B",
  status: "live",
  updatedAt: { ".sv": "timestamp" },
};
const update = {
  "matches/match-123": payload,
  "catalog/match-123": { ...payload, date: "2026-10-24" },
};
await denied("/", { token: stranger.idToken, method: "PATCH", body: update });
await denied("/", { token: b.idToken, method: "PATCH", body: update });
r = await req("/", { token: a.idToken, method: "PATCH", body: update });
assert.ok(r.ok, await r.text());
r = await req("/catalog");
assert.ok(r.ok);
assert.equal((await r.json())["match-123"].home, "School A");
r = await req("/matches/match-123");
assert.ok(r.ok);
assert.equal((await r.json()).home, "School A");
// Aliases can only be reserved for one's own match and cannot be redirected.
await denied("/links");
await denied("/links/abcdefgh12", { method: "PUT", body: "match-123" });
await denied("/links/abcdefgh12", {
  token: b.idToken,
  method: "PUT",
  body: "match-123",
});
r = await req("/links/abcdefgh12", {
  token: a.idToken,
  method: "PUT",
  body: "match-123",
});
assert.ok(r.ok, await r.text());
assert.equal(await (await req("/links/abcdefgh12")).json(), "match-123");
await denied("/links/abcdefgh12", {
  token: a.idToken,
  method: "PUT",
  body: "match-456",
});
await denied("/links/abcdefgh12", { token: a.idToken, method: "DELETE" });
await denied("/links/bad", {
  token: a.idToken,
  method: "PUT",
  body: "match-123",
});
await denied("/matches");
await denied("/matches/match-123", {
  token: a.idToken,
  method: "PUT",
  body: { home: "invalid" },
});
await denied("/matches/match-123", { method: "DELETE" });
await denied("/matches/match-123", { token: b.idToken, method: "DELETE" });
r = await req("/", {
  token: a.idToken,
  method: "PATCH",
  body: { "matches/match-123": null, "catalog/match-123": null },
});
assert.ok(r.ok, await r.text());
assert.equal(await (await req("/matches/match-123")).json(), null);
await req("/approvedScorers/" + a.localId, {
  method: "DELETE",
  privileged: true,
});
await denied("/matches/match-123", {
  token: a.idToken,
  method: "PUT",
  body: payload,
});
console.log(
  "Firebase emulator access checks passed: public reads, denied anonymous/unapproved/other-owner writes, immutable ownership, atomic publication/removal, validation and revocation.",
);

// Complimentary access is granted by an admin-controlled policy, not a client flag.
const verified = await user(`verified-${Date.now()}@example.test`, true),
  unverified = await user(`unverified-${Date.now()}@example.test`, false);
await req("/accessPolicy/trialEnabled", {
  method: "PUT",
  body: true,
  privileged: true,
});
assert.equal(
  await (
    await req("/accessPolicy/trialEnabled", { token: verified.idToken })
  ).json(),
  true,
);
await denied("/accessPolicy/trialEnabled");
await denied("/accessPolicy/trialEnabled", {
  token: verified.idToken,
  method: "PUT",
  body: true,
});
await denied(`/memberships/${verified.localId}`, {
  token: verified.idToken,
  method: "PUT",
  body: { plan: "annual", status: "active", expiresAt: Date.now() + 100000 },
});
await denied(`/memberships/${verified.localId}`, { token: unverified.idToken });
await denied(`/approvedScorers/${verified.localId}`, {
  token: verified.idToken,
  method: "PUT",
  body: true,
});
await denied("/owners/unverified-match", {
  token: unverified.idToken,
  method: "PUT",
  body: unverified.localId,
});
r = await req("/owners/verified-match", {
  token: verified.idToken,
  method: "PUT",
  body: verified.localId,
});
assert.ok(r.ok, await r.text());
r = await req("/matches/verified-match", {
  token: verified.idToken,
  method: "PUT",
  body: payload,
});
assert.ok(r.ok, await r.text());
await denied("/matches/verified-match", {
  token: unverified.idToken,
  method: "PUT",
  body: payload,
});
await req("/accessPolicy/trialEnabled", {
  method: "PUT",
  body: false,
  privileged: true,
});
await denied("/matches/verified-match", {
  token: verified.idToken,
  method: "PUT",
  body: payload,
});
await req(`/memberships/${verified.localId}`, {
  method: "PUT",
  body: { plan: "annual", status: "active", expiresAt: Date.now() + 3600000 },
  privileged: true,
});
r = await req("/matches/verified-match", {
  token: verified.idToken,
  method: "PUT",
  body: payload,
});
assert.ok(r.ok, await r.text());
await denied("/owners/other-owner-match", {
  token: unverified.idToken,
  method: "PUT",
  body: verified.localId,
});
await req(`/memberships/${verified.localId}/expiresAt`, {
  method: "PUT",
  body: Date.now() - 1000,
  privileged: true,
});
await denied("/matches/verified-match", {
  token: verified.idToken,
  method: "PUT",
  body: payload,
});
r = await req("/matches/verified-match", {
  token: verified.idToken,
  method: "DELETE",
});
assert.ok(r.ok, await r.text());
await req("/accessPolicy/trialEnabled", {
  method: "PUT",
  body: true,
  privileged: true,
});
await req(`/memberships/${verified.localId}/status`, {
  method: "PUT",
  body: "suspended",
  privileged: true,
});
await denied("/owners/suspended-match", {
  token: verified.idToken,
  method: "PUT",
  body: verified.localId,
});
console.log(
  "Subscription rules passed: verified complimentary access, no client self-upgrades, private memberships, annual expiry, suspension and owner cleanup.",
);

// Permanent directories: public identifiers, private ownership and one immutable scorer code.
await req(`/approvedScorers/${a.localId}`,{method:"PUT",body:true,privileged:true});
async function patchDirectory(u,code,record,extra={}) {
  return req("/",{token:u.idToken,method:"PATCH",body:{[`directory/${code}`]:record,[`directoryOwners/${code}`]:u.localId,...extra}});
}
const codeA="scr-abcdefgh",codeB="scr-bcdefghj",codeStranger="scr-cdefghjk";
for(const [u,code] of [[a,codeA],[b,codeB],[stranger,codeStranger]]) {
 const result=await patchDirectory(u,code,{kind:"scorer",name:"Scorer"},{[`accountCodes/${u.localId}`]:code});
 assert.ok(result.ok,`scorer provision ${result.status}: ${await result.text()}`);
}
await denied(`/accountCodes/${a.localId}`,{token:b.idToken});
await denied(`/directoryOwners/${codeA}`);
await denied(`/accountCodes/${a.localId}`,{token:a.idToken,method:"PUT",body:codeB});
await denied(`/directory/${codeA}/name`,{token:b.idToken,method:"PUT",body:"Hijacked"});
await denied(`/directory/${codeA}/email`,{token:a.idToken,method:"PUT",body:"private@example.test"});
const schoolA="sch-abcdefgh",schoolB="sch-bcdefghj";
for(const [code,key,name] of [[schoolA,"0001","School One"],[schoolB,"0002","School Two"]]) {
 const result=await patchDirectory(a,code,{kind:"school",name,location:"Town",registrationKey:key},{[`schoolKeys/${key}`]:code});
 assert.ok(result.ok,`school provision ${result.status}: ${await result.text()}`);
}
const duplicate=await patchDirectory(b,"sch-cdefghjk",{kind:"school",name:"School One",location:"Town",registrationKey:"0001"},{"schoolKeys/0001":"sch-cdefghjk"});assert.ok(!duplicate.ok);
const unverifiedSchool=await patchDirectory(stranger,"sch-defghjkm",{kind:"school",name:"Not approved",registrationKey:"0003"},{"schoolKeys/0003":"sch-defghjkm"});assert.ok(!unverifiedSchool.ok);
await denied(`/directory/${schoolA}/name`,{token:a.idToken,method:"PUT",body:"Renamed school"});
r=await req(`/directory/${codeA}/schoolCode`,{token:a.idToken,method:"PUT",body:schoolA});assert.ok(r.ok,await r.text());
await denied(`/directory/${codeA}/schoolCode`,{token:a.idToken,method:"PUT",body:"sch-zzzzzzzz"});
r=await req(`/directory/${schoolA}`);assert.ok(r.ok);const schoolPublic=await r.json();assert.equal(schoolPublic.kind,"school");assert.ok(!JSON.stringify(schoolPublic).includes(a.localId));
const matchId="match-directory-123";
r=await req(`/owners/${matchId}`,{token:a.idToken,method:"PUT",body:a.localId});assert.ok(r.ok);
const directory={scorerCode:codeA,homeSchoolCode:schoolA,awaySchoolCode:schoolB,homeAgeGroup:11,awayAgeGroup:11};
const summary={home:"School One",away:"School Two",date:"2026-10-26",status:"live",updatedAt:Date.now(),scorerCode:codeA,schoolCodes:{[schoolA]:true,[schoolB]:true},ageGroups:{u11:true},directory};
r=await req("/",{token:a.idToken,method:"PATCH",body:{[`catalog/${matchId}`]:summary,[`matches/${matchId}`]:{...summary,version:1},[`schoolMatches/${schoolA}/${matchId}`]:summary,[`schoolMatches/${schoolB}/${matchId}`]:summary,[`scorerMatches/${codeA}/${matchId}`]:summary}});assert.ok(r.ok,await r.text());
for(const path of [`/schoolMatches/${schoolA}`,`/schoolMatches/${schoolB}`,`/scorerMatches/${codeA}`]){r=await req(path);assert.ok(r.ok);assert.ok((await r.json())[matchId]);}
await denied(`/schoolMatches/${schoolA}/${matchId}`,{token:b.idToken,method:"PUT",body:summary});
await denied(`/scorerMatches/${codeB}/${matchId}`,{token:a.idToken,method:"PUT",body:{...summary,scorerCode:codeB}});
await denied(`/schoolMatches/sch-cdefghjk/${matchId}`,{token:a.idToken,method:"PUT",body:{...summary,schoolCodes:{"sch-cdefghjk":true}}});
await denied(`/catalog/${matchId}/scorerCode`,{token:a.idToken,method:"PUT",body:codeB});
r=await req("/",{token:a.idToken,method:"PATCH",body:{[`catalog/${matchId}`]:null,[`matches/${matchId}`]:null,[`schoolMatches/${schoolA}/${matchId}`]:null,[`schoolMatches/${schoolB}/${matchId}`]:null,[`scorerMatches/${codeA}/${matchId}`]:null}});assert.ok(r.ok,await r.text());
console.log("Permanent directory emulator checks passed: unique immutable codes, private owners/UID mappings, no public email fields, existing school reuse, guarded affiliation, match owner-only feeds, no forged indexes, atomic fan-out/removal.");
