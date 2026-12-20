import { test } from "node:test";
import assert from "node:assert/strict";
import { accountAccess } from "../src/subscription";
import { FirebasePublisher } from "../src/liveScore";
const config = {
  apiKey: "public-test-api-key-123456789",
  projectId: "demo-project",
  databaseURL: "https://demo-project-default-rtdb.firebaseio.com",
  siteURL: "https://demo-project.web.app",
};
test("Premium is complimentary only for verified trial accounts or approved users, with server-issued annual expiry and suspension", () => {
  const access = (
    verified: boolean,
    approved: unknown,
    trial: unknown,
    membership: any,
  ) =>
    accountAccess(
      "uid",
      "a@example.test",
      verified,
      approved,
      trial,
      membership,
      1000,
    );
  assert.equal(access(false, false, true, null).premium, false);
  assert.equal(access(true, false, true, null).source, "trial");
  assert.equal(access(false, true, false, null).source, "approved");
  assert.equal(
    access(true, false, false, {
      plan: "annual",
      status: "active",
      expiresAt: 1001,
    }).source,
    "annual",
  );
  assert.equal(
    access(true, false, false, {
      plan: "annual",
      status: "active",
      expiresAt: 1000,
    }).premium,
    false,
  );
  assert.equal(
    access(true, false, false, {
      plan: "lifetime",
      status: "active",
      expiresAt: 2000,
    }).premium,
    false,
  );
  assert.equal(
    access(true, false, false, {
      plan: "annual",
      status: "active",
      expiresAt: "2000",
    }).premium,
    false,
  );
  assert.equal(
    access(true, true, true, { status: "suspended" }).premium,
    false,
  );
});
test("signup, verification, reset and access lookup never write client-controlled approval or membership records", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: any, init: any) => {
    const u = String(url);
    calls.push({ url: u, init });
    if (u.includes(":signUp"))
      return Response.json({
        localId: "uid",
        idToken: "fake-token",
        refreshToken: "fake-refresh",
        expiresIn: "3600",
      });
    if (u.includes(":lookup"))
      return Response.json({
        users: [
          { localId: "uid", email: "a@example.test", emailVerified: true },
        ],
      });
    if (u.includes("securetoken"))
      return Response.json({
        user_id: "uid",
        id_token: "renewed",
        refresh_token: "refresh2",
        expires_in: "3600",
      });
    if (u.includes("/approvedScorers/")) return Response.json(false);
    if (u.includes("/accessPolicy/")) return Response.json(true);
    if (u.includes("/memberships/")) return Response.json(null);
    return Response.json({ email: "a@example.test" });
  }) as typeof fetch;
  const client = new FirebasePublisher(config, fetcher);
  await assert.rejects(() => client.signUp("a@example.test", "short"), /six/);
  assert.equal(calls.length, 0);
  await client.signUp("a@example.test", "fake-password");
  await client.sendVerification();
  await client.resetPassword("a@example.test");
  const access = await client.access(true);
  assert.equal(access.source, "trial");
  assert.equal(access.email, "a@example.test");
  const verify = calls.find(
    (c) =>
      c.url.includes(":sendOobCode") &&
      JSON.parse(String(c.init.body)).requestType === "VERIFY_EMAIL",
  )!;
  assert.equal(JSON.parse(String(verify.init.body)).idToken, "fake-token");
  const look = calls.find((c) => c.url.includes(":lookup"))!;
  assert.equal(JSON.parse(String(look.init.body)).idToken, "renewed");
  for (const call of calls.filter((c) => !c.url.includes(":signUp")))
    assert.ok(!String(call.init.body).includes("fake-password"));
  assert.ok(
    calls
      .filter((c) => /approvedScorers|memberships|accessPolicy/.test(c.url))
      .every((c) => c.init.method === "GET"),
  );
});
test("authentication errors are actionable and failed signup cannot create a session", async () => {
  for (const [code, message] of [
    ["EMAIL_EXISTS", /already exists/],
    ["INVALID_EMAIL", /valid email/],
    ["WEAK_PASSWORD", /six/],
    ["TOO_MANY_ATTEMPTS_TRY_LATER", /Too many/],
  ]) {
    const client = new FirebasePublisher(config, (async () =>
      Response.json(
        { error: { message: code } },
        { status: 400 },
      )) as typeof fetch);
    await assert.rejects(
      () => client.signUp("a@example.test", "fake-password"),
      message as RegExp,
    );
    assert.equal(client.session, null);
  }
});
