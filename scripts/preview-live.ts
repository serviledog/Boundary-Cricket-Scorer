import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { defaultRules, Event, Match } from "../src/cricket";
import { publicScore } from "../src/liveScore";
const fixture: Match = {
  id: "demo",
  home: {
    id: "a",
    name: "Willow School U11",
    players: [
      { id: "a1", name: "Alex Reed" },
      { id: "a2", name: "Sam Taylor" },
      { id: "a3", name: "Casey Smith" },
    ],
  },
  away: {
    id: "b",
    name: "Riverside U11",
    players: [
      { id: "b1", name: "Jamie Lee" },
      { id: "b2", name: "Robin Morgan" },
    ],
  },
  venue: "Main field · DEMONSTRATION",
  date: "2026-10-24",
  ballType: "Leather",
  toss: "a",
  decision: "bat",
  rules: defaultRules,
};
const events: Event[] = [
  { type: "open", striker: "a1", nonStriker: "a2", bowler: "b1" },
  ...[4, 0, 2, 1, 0, 6].map(
    (runs, i) =>
      ({
        type: "ball",
        kind: "run",
        runs,
        boundary: runs === 4 || runs === 6,
        ...(runs ? { shot: { x: (i - 2) / 5, y: 0.5 } } : {}),
      }) as Event,
  ),
  { type: "bowler", player: "b2" },
  { type: "ball", kind: "wide", runs: 2 },
  {
    type: "ball",
    kind: "run",
    runs: 0,
    wicket: {
      player: "a2",
      kind: "Bowled",
      nextStriker: "a3",
      nextNonStriker: "a1",
    },
  },
  {
    type: "ball",
    kind: "run",
    runs: 4,
    boundary: true,
    shot: { x: 0.7, y: -0.4 },
  },
];
const data = { ...publicScore(fixture, events), updatedAt: Date.now() };
const root = resolve("firebase/public");
createServer(async (req, res) => {
  try {
    const path = new URL(req.url ?? "/", "http://localhost").pathname;
    if (path === "/catalog.json" || path === "/matches/demo-match-123.json") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
      });
      const score = data.innings[data.index];
      const payload =
        path === "/catalog.json"
          ? {
              "demo-match-123": {
                ...data,
                runs: score.runs,
                wickets: score.wickets,
                overs: score.overs,
                batting: score.team,
                innings: undefined,
              },
            }
          : data;
      res.write(
        "event: put\ndata: " +
          JSON.stringify({ path: "/", data: payload }) +
          "\n\n",
      );
      const timer = setInterval(
        () => res.write("event: keep-alive\ndata: null\n\n"),
        15000,
      );
      req.on("close", () => clearInterval(timer));
      return;
    }
    if (path.startsWith("/links/")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(path === "/links/demolink12.json" ? "demo-match-123" : null));
      return;
    }
    if (path === "/config.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ databaseURL: "https://demo.firebaseio.com" }));
      return;
    }
    if(path === '/logo.png') {
      res.writeHead(200, {'Content-Type':'image/png'});
      res.end(await readFile(resolve(root,'logo.png')));
      return;
    }
    const names: Record<string, string> = {
      "/": "index.html",
      "/index.html": "index.html",
      "/app.js": "app.js",
      "/view.mjs": "view.mjs",
      "/style.css": "style.css",
    };
    const file = /^\/m\/[a-z0-9]+$/.test(path) ? "index.html" : names[path];
    if (!file) {
      res.writeHead(404);
      res.end();
      return;
    }
    let body = await readFile(resolve(root, file), "utf8");
    if (file === "app.js") {
      body = body.replace(
        /const base\s*=\s*config\.databaseURL\.replace\([^;]+;/,
        "const base=location.origin;",
      ).replace('config.databaseURL.replace(/\\/$/, "")', 'location.origin');
    }
    if (file === "index.html")
      body = body.replace(
        "School cricket · Live scores",
        "LOCAL DEMO · sample match",
      );
    res.writeHead(200, {
      "Content-Type": file.endsWith(".html")
        ? "text/html"
        : file.endsWith(".css")
          ? "text/css"
          : "text/javascript",
    });
    res.end(body);
  } catch {
    res.writeHead(500);
    res.end("Preview failed");
  }
}).listen(Number(process.env.PORT ?? 4173), "127.0.0.1", () =>
  console.log(
    "Local sample-data spectator preview: http://127.0.0.1:4173/?match=demo-match-123",
  ),
);
