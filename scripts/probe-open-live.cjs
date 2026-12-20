// Checks the deployed connection without publishing a match or retaining an identity.
const fs = require("node:fs");
(async () => {
  const source = fs.readFileSync("src/firebaseProject.ts", "utf8");
  const key = source.match(/apiKey:\s*"([^"]+)"/)[1];
  const database = source.match(/databaseURL:\s*"([^"]+)"/)[1];
  let identity;
  try {
    const signup = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ returnSecureToken: true }) });
    const body = await signup.json();
    if (!signup.ok) throw Error(`Device connection failed: ${body.error?.message ?? signup.status}`);
    identity = body.idToken;
    for (const path of ["catalog", "openLive/catalog"]) {
      const response = await fetch(`${database}/${path}.json`);
      if (!response.ok) throw Error(`Public game list failed (${response.status}).`);
    }
    const response = await fetch(`${database}/openLive/deviceTeams/${body.localId}.json?auth=${encodeURIComponent(identity)}`);
    if (!response.ok) throw Error(`Authenticated device read failed (${response.status}).`);
    console.log("Deployed service passed: automatic device connection, legacy and new public lists, authenticated team access. No match published.");
  } finally {
    if (identity) {
      const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: identity }) });
      if (!response.ok) throw Error("Temporary probe device could not be removed.");
      console.log("Temporary probe device removed.");
    }
  }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
