// Local browser QA of the actual Expo web export; Firebase reads are intercepted.
const path = require("node:path"), fs = require("node:fs"), http = require("node:http");
const assert = require("node:assert/strict");
const root = path.resolve(__dirname, "..");
const esbuild = require(require.resolve("esbuild", { paths: [path.dirname(require.resolve("tsx"))] }));
const { chromium } = require("/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const fixturePath = path.join(root, ".local-build-tools/native-live-fixture.cjs");
esbuild.buildSync({ stdin: { contents: `
const {publicScore} = require('./src/liveScore');
const {styleMatch,styleOpening} = require('./tests/support/scoringStyleFixture');
const events = [styleOpening, ...[4,1,0,2,6,0].map((runs,n)=>({type:'ball',kind:'run',runs,boundary:runs===4||runs===6,...(runs?{shot:{x:(n-2)/5,y:0.6}}:{})})),{type:'end'},{type:'innings'},{type:'open',striker:'b1',nonStriker:'b2',bowler:'a1'},... [0,1,4].map(runs=>({type:'ball',kind:'run',runs,boundary:runs===4,...(runs?{shot:{x:-0.7,y:0.4}}:{})}))];
const six=[...events,{type:'ball',kind:'run',runs:6,boundary:true,shot:{x:0.2,y:-0.9}}];
const wicket=[...six,{type:'ball',kind:'run',runs:0,wicket:{kind:'Bowled',player:'b2',nextStriker:'b3',nextNonStriker:'b1'}}];
module.exports={match:styleMatch,fixture:{...publicScore(styleMatch,events),updatedAt:Date.now()},six:{...publicScore(styleMatch,six),updatedAt:Date.now()+1000},wicket:{...publicScore(styleMatch,wicket),updatedAt:Date.now()+2000}};`, resolveDir: root }, outfile: fixturePath, platform: "node", bundle: true });
const variants = require(fixturePath);
let fixture = variants.fixture;
const server = http.createServer((req, res) => {
  const file = path.resolve(root, "dist", `.${new URL(req.url, "http://localhost").pathname === "/" ? "/index.html" : new URL(req.url, "http://localhost").pathname}`);
  if (!file.startsWith(path.join(root, "dist") + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : file.endsWith(".html") ? "text/html" : file.endsWith(".png") ? "image/png" : "application/octet-stream");
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await page.addInitScript(match => localStorage.setItem("boundary-web-db:boundary.db", JSON.stringify({ matches: [match, { ...match, id: "second-local-match", home: { ...match.home, name: "Other school" } }].map(m => ({ id: m.id, data: JSON.stringify(m) })) })), variants.match);
    const errors = []; page.on("pageerror", (e) => errors.push(e.message));
    await page.route(/https:\/\/.*(?:firebaseio\.com|firebasedatabase\.app)\//, async (route) => {
      assert.equal(route.request().method(), "GET");
      const url = route.request().url();
      const body = url.includes("updatedAt") ? fixture.updatedAt : url.includes("/matches/") ? fixture : { "native-demo-match": { ...fixture, runs: 5, wickets: 0, overs: "0.3", batting: fixture.away } };
      await route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
    });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole("button", { name: "Live score", exact: true }).click();
    await page.screenshot({ path: path.join(root, "artifacts/Native-Live-Browse.png") });
    await page.getByRole("button", { name: `Watch ${fixture.home} vs ${fixture.away}` }).click();
    await page.getByText("Latest action", { exact: true }).waitFor();
    await page.getByRole("tab", { name: "Balls", exact: true }).click();
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await page.getByRole("button", { name: "Appearance & Display settings", exact: true }).last().click();
    await page.getByRole("button", { name: "Back", exact: true }).last().click();
    await page.getByRole("button", { name: "Back", exact: true }).last().click();
    await page.getByText("Ball-by-ball · newest first", { exact: true }).waitFor();
    await page.getByRole("tab", { name: "Live", exact: true }).click();
    await page.screenshot({ path: path.join(root, "artifacts/Native-Live-Main.png") });
    await page.getByLabel("Latest delivery: FOUR!", { exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(root, "artifacts/Native-Live-FOUR.png") });
    for (const tab of ["Scorecard", "Overs", "Comparison", "Balls", "Wagon wheel", "Match stars"]) {
      await page.getByRole("tab", { name: tab, exact: true }).click();
      await page.screenshot({ path: path.join(root, `artifacts/Native-Live-${tab.replaceAll(" ", "-")}.png`) });
    }
    await page.getByRole("tab", { name: "Live", exact: true }).click();
    for (const [key, moment] of [["six", "SIX!"], ["wicket", "WICKET!"]]) {
      fixture = variants[key];
      await page.getByRole("button", { name: "Refresh", exact: true }).click();
      await page.getByLabel(`Latest delivery: ${moment}`, { exact: true }).last().scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(root, `artifacts/Native-Live-${key.toUpperCase()}.png`) });
    }
    assert.deepEqual(errors, []);
    await page.getByRole("tab", { name: "‹ Games", exact: true }).click();
    await page.getByRole("tab", { name: "My broadcasts", exact: true }).click();
    await page.waitForTimeout(350);
    const options = await page.getByText("Who can follow this game?", { exact: true }).boundingBox();
    const matches = await page.getByText("Matches on this device", { exact: true }).boundingBox();
    assert.ok(options.y < matches.y, "Broadcast controls must precede the match list");
    await page.screenshot({ path: path.join(root, "artifacts/Broadcast-Options-First.png") });
    await page.getByText("Matches on this device", { exact: true }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(root, "artifacts/Broadcast-Match-Modes.png") });
    console.log("Actual app at 390×844: native browsing, all seven pages and event artwork rendered without browser errors. Screenshots saved under artifacts/Native-Live-*.png.");
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); server.close(); process.exitCode = 1; });
