const { spawn } = require("node:child_process");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const emulator = spawn(path.join(root, ".local-build-tools/jdk/bin/java"), ["-jar", path.join(root, ".local-build-tools/firebase-emulators/firebase-database-emulator-v4.11.2.jar"), "--host", "127.0.0.1", "--port", "9000"], { cwd: root, stdio: ["ignore", "pipe", "pipe"] });
let log = "";
emulator.stdout.on("data", (d) => { log += d; }); emulator.stderr.on("data", (d) => { log += d; });
(async () => {
  try {
    let ready = false;
    for (let attempt = 0; attempt < 80; attempt++) {
      if (emulator.exitCode !== null) throw Error(log.slice(-3000));
      try { const r = await fetch("http://127.0.0.1:9000/.json?ns=demo-boundary-default-rtdb"); if (r.status) { ready = true; break; } } catch {}
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    if (!ready) throw Error("Local database emulator did not start. " + log.slice(-2000));
    const code = await new Promise((resolve) => spawn(process.execPath, ["scripts/test-open-live-rules.mjs"], { cwd: root, stdio: "inherit" }).on("exit", resolve));
    if (code) throw Error("Private/public access rule checks failed.");
  } finally { emulator.kill("SIGTERM"); }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
