import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DirectoryClient,
  directoryLink,
  schoolRegistration,
  indexCodes,
  ageGroups,
} from "../src/directories";
import { directoryPosterHTML } from "../src/directoryPoster";
function service() {
  const data: Record<string, any> = {};
  let writes = 0;
  const request = async (path: string, method = "GET", body?: any) => {
    if (method === "GET") return data[path] ?? null;
    writes++;
    if (!path)
      for (const [key, value] of Object.entries(body)) data[key] = value;
    else data[path] = { ...data[path], ...body };
    return null;
  };
  return {
    data,
    request,
    get writes() {
      return writes;
    },
  };
}
test("permanent human codes have distinct validated routes", () => {
  assert.equal(
    directoryLink("https://example.org/", " SCH-ABCDEFGH "),
    "https://example.org/school/sch-abcdefgh",
  );
  assert.equal(
    directoryLink("https://example.org", "scr-bcdefghj"),
    "https://example.org/scorer/scr-bcdefghj",
  );
  assert.equal(
    directoryLink("https://example.org", "BC-LIVE"),
    "https://example.org/code/bc-live",
  );
  assert.throws(() => directoryLink("https://example.org", "../private"));
});
test("scorer code persists across logins and concurrent requests share allocation", async () => {
  const s = service(),
    a = new DirectoryClient(
      () => "private-uid",
      s.request,
      () => 0.3,
    );
  const [x, y] = await Promise.all([a.ensureScorer(), a.ensureScorer()]);
  assert.equal(x.code, y.code);
  assert.equal(s.writes, 1);
  assert.equal(
    (await new DirectoryClient(() => "private-uid", s.request).ensureScorer())
      .code,
    x.code,
  );
  assert.equal(
    JSON.stringify(s.data[`directory/${x.code}`]).includes("private-uid"),
    false,
  );
});
test("registration reuses normalized school identity and distinguishes towns", async () => {
  const s = service();
  let n = 0;
  const a = new DirectoryClient(
    () => "uid",
    s.request,
    () => ((n++ % 28) + 0.1) / 30,
  );
  const x = await a.registerSchool("  Example   School ", "North"),
    y = await a.registerSchool("example school", " north ");
  assert.equal(x.code, y.code);
  assert.equal(s.writes, 1);
  assert.notEqual(
    schoolRegistration("Example School", "South").registrationKey,
    schoolRegistration("Example School", "North").registrationKey,
  );
  assert.throws(() => schoolRegistration("x", ""));
});
test("affiliation requires a registered school and keeps immutable scorer code", async () => {
  const s = service(),
    a = new DirectoryClient(
      () => "uid",
      s.request,
      () => 0.2,
    );
  const scorer = await a.ensureScorer();
  s.data["directory/sch-abcdefgh"] = { kind: "school", name: "A school" };
  const updated = await a.updateScorer("Scorer A", "sch-abcdefgh");
  assert.equal(updated.code, scorer.code);
  assert.equal(updated.schoolCode, "sch-abcdefgh");
  await assert.rejects(a.updateScorer(undefined, "scr-abcdefgh"));
});
test("school indexes deduplicate and age filters reject invalid ages", () => {
  const d = {
    scorerCode: "scr-abcdefgh",
    homeSchoolCode: "sch-abcdefgh",
    awaySchoolCode: "sch-abcdefgh",
    homeAgeGroup: 11,
    awayAgeGroup: 12,
  };
  assert.deepEqual(indexCodes(d), ["sch-abcdefgh"]);
  assert.deepEqual(ageGroups(d), { u11: true, u12: true });
  assert.deepEqual(ageGroups({ ...d, homeAgeGroup: 3, awayAgeGroup: NaN }), {});
});
test("poster print wrapper embeds image only and rejects markup injection", () => {
  assert.match(
    directoryPosterHTML("aGVsbG8="),
    /data:image\/png;base64,aGVsbG8=/,
  );
  assert.throws(() => directoryPosterHTML('\"><script>'));
});
