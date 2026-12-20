import { test } from "node:test";
import assert from "node:assert/strict";
const view = () =>
  import("../firebase/public/view.mjs" as string) as Promise<any>;
test("spectator stream applies initial data, nested updates, removals and Undo replacements", async () => {
  const { applyUpdate } = await view();
  let data = applyUpdate(null, "/", { innings: [{ runs: 6 }], home: "School" });
  data = applyUpdate(data, "/innings/0/runs", 4);
  assert.equal(data.innings[0].runs, 4);
  data = applyUpdate(data, "/home", null);
  assert.equal(data.home, undefined);
  assert.equal(applyUpdate(data, "/", null), null);
});
test("spectator scorecard escapes names and shows extras, credits, bowling and dismissal details", async () => {
  const { scorecard, manhattan, comparison, wagon } = await view();
  const s = {
    team: "<script>alert(1)</script>",
    runs: 5,
    wickets: 0,
    overs: "0.1",
    runRate: 30,
    extras: { wide: 1 },
    batters: [
      {
        name: "<img src=x>",
        runs: 5,
        balls: 1,
        fours: 1,
        sixes: 0,
        strikeRate: 500,
        credit: 1,
        dismissal: "Not out",
      },
    ],
    bowlers: [
      {
        name: "Bowler",
        overs: "0.1",
        maidens: 0,
        runs: 5,
        wickets: 0,
        wides: 1,
        noBalls: 0,
        economy: 30,
      },
    ],
    falls: [],
    oversDetail: [
      {
        number: 1,
        runs: 5,
        wickets: 1,
        complete: false,
        balls: ["4", "Wd"],
        cumulative: 5,
      },
    ],
  };
  const html = scorecard(s);
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;img"));
  assert.ok(html.includes("Junior credit"));
  assert.ok(html.includes("Bowler"));
  assert.ok(manhattan(s, 20).includes("Over 1: 5 runs, 1 wickets"));
  assert.ok(comparison([s], 20).includes("44,240"));
  assert.ok(wagon([]).includes("Only saved directions"));
});

test("parent website separates paused broadcasts and labels the frozen match score", async () => {
  const { readFileSync } = await import("node:fs"),
    { runInNewContext } = await import("node:vm");
  const views = await view(),
    source = readFileSync("firebase/public/app.js", "utf8").replace(
      'await import("/view.mjs")',
      "views",
    );
  for (const detail of [false, true]) {
    const content = {
        innerHTML: "",
        querySelector: () => ({ value: "", onclick: null }),
        querySelectorAll: () => [],
      },
      connection = { textContent: "" };
    let stream: any;
    class FakeStream {
      handlers: Record<string, Function> = {};
      constructor(_url: string) {
        stream = this;
      }
      addEventListener(name: string, fn: Function) {
        this.handlers[name] = fn;
      }
      close() {}
    }
    await runInNewContext(source, {
      views,
      document: {
        querySelector: (s: string) => (s === "#content" ? content : connection),
      },
      location: { pathname: "/", search: detail ? "?match=public-123" : "" },
      navigator: { onLine: true },
      EventSource: FakeStream,
      URLSearchParams,
      window: { addEventListener() {} },
      fetch: async () =>
        Response.json({ databaseURL: "https://test.firebaseio.com" }),
    });
    const paused = {
      home: "Paused School",
      away: "Other",
      date: "2026-10-26",
      batting: "Paused School",
      status: "live",
      broadcastPaused: true,
      runs: 4,
      wickets: 0,
      overs: "0.1",
      updatedAt: 1,
      oversLimit: 20,
      index: 0,
      innings: [
        {
          team: "Paused School",
          runs: 4,
          wickets: 0,
          overs: "0.1",
          extras: {},
          batters: [],
          bowlers: [],
          falls: [],
        },
      ],
    };
    stream.handlers.put({
      data: JSON.stringify({
        path: "/",
        data: detail ? paused : { "public-123": paused },
      }),
    });
    assert.ok(content.innerHTML.includes("Broadcast paused"));
    assert.ok(!content.innerHTML.includes('class="status live"'));
    if (detail)
      assert.ok(content.innerHTML.includes("This is the last shared score"));
    else {
      assert.ok(content.innerHTML.includes("Newest match date first"));
      assert.ok(content.innerHTML.includes("Last shared score"));
      assert.ok(content.innerHTML.includes('id="age"'));
    }
  }
});
