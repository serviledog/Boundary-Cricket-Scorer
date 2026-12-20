const fs = require("node:fs"), path = require("node:path"), http = require("node:http"), assert = require("node:assert/strict");
const { chromium } = require("/home/james/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright");
const root = path.resolve(__dirname, "..");
const { fixture } = require(path.join(root, ".local-build-tools/native-live-fixture.cjs"));
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, "http://localhost").pathname;
  const file = path.resolve(root, "dist", `.${pathname === "/" ? "/index.html" : pathname}`);
  if (!file.startsWith(path.join(root, "dist") + path.sep) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : file.endsWith(".html") ? "text/html" : "application/octet-stream");
  fs.createReadStream(file).pipe(res);
});
(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome-stable", headless: true, args: ["--no-sandbox"] });
  try {
    for (const style of process.argv.includes("--settings") ? [] : ["fieldside", "scorebook", "nightfall", "linework", "scoreboard", "fieldpad"]) {
      for (const scale of [0.75, 1.25]) {
        const page = await browser.newPage({ viewport: { width: 360, height: 720 } });
        const errors = []; page.on("pageerror", e => errors.push(e.message));
        await page.addInitScript(({ style, scale }) => {
          localStorage.setItem("boundary-web-db:boundary.db", JSON.stringify({ preferences: [{ key: "display", data: JSON.stringify({ style, theme: "black", accent: "teal", zero: true, scoreScale: scale }) }] }));
        }, { style, scale });
        await page.route(/https:\/\/.*firebaseio\.com\//, route => {
          const url = route.request().url();
          return route.fulfill({ contentType: "application/json", body: JSON.stringify(url.includes("updatedAt") ? fixture.updatedAt : url.includes("/matches/") ? fixture : { "native-demo-match": { ...fixture, runs: 5, wickets: 0, overs: "0.3" } }) });
        });
        await page.goto(`http://127.0.0.1:${server.address().port}`);
        await page.getByRole("button", { name: "Live score", exact: true }).click();
        await page.getByRole("button", { name: `Watch ${fixture.home} vs ${fixture.away}` }).click();
        const pinned = page.getByLabel("Pinned live match information", { exact: true });
        await pinned.waitFor();
        await page.waitForTimeout(150);
        const box = await pinned.boundingBox();
        const over = await page.getByText("This over · 1", { exact: true }).boundingBox();
        const comments = await page.getByLabel("Live commentary history", { exact: true }).boundingBox();
        assert.ok(over.y + over.height <= box.y + box.height + 2, `${style} ${scale}: over clipped`);
        assert.ok(comments.height >= 70, `${style} ${scale}: no commentary space`);
        assert.ok(comments.y + comments.height < 720, `${style} ${scale}: commentary outside screen`);
        assert.deepEqual(errors, []);
        if (scale === 1.25) await page.screenshot({ path: path.join(root, `artifacts/Live-Fixed-${style}.png`) });
        await page.close();
      }
    }
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.getByRole("button", { name: "Match settings", exact: true }).click();
    await page.waitForTimeout(700);
    const save = await page.getByRole("button", { name: "Save default match settings", exact: true }).boundingBox();
    await page.screenshot({ path: path.join(root, "artifacts/Compact-Match-Settings.png") });
    const bottom = await page.getByRole("button", { name: "Back", exact: true }).boundingBox();
    assert.ok(save.y + save.height <= bottom.y, `Default match settings save button overlaps navigation: ${JSON.stringify(save)}`);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await page.getByRole("button", { name: "Appearance & Display settings", exact: true }).click();
    await page.getByRole("button", { name: /Deep cricket. Long press to edit custom theme 3/ }).click({ delay: 700 });
    await page.getByRole("button", { name: "Edit Wickets", exact: true }).click();
    const name = await page.getByLabel("Selected theme colour", { exact: true }).boundingBox();
    const swatch = await page.getByLabel("Current theme colour swatch", { exact: true }).boundingBox();
    const panel = await page.getByLabel("Theme colour list", { exact: true }).boundingBox();
    assert.ok(panel.y >= name.y + name.height && panel.y >= swatch.y + swatch.height, "Picker covers the selected name or swatch");
    await page.getByRole("button", { name: "Switch colour target to Main background", exact: true }).click();
    await page.getByRole("button", { name: "Choose #FFFFFF", exact: true }).click();
    await page.screenshot({ path: path.join(root, "artifacts/Anchored-Theme-Picker.png") });
    console.log("Layout checks passed: all six live styles at 75%/125%, pinned score and current over, independent commentary, compact match settings, picker below visible name/swatch.");
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });
