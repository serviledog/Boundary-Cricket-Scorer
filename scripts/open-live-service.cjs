// Uses the existing Firebase CLI login; never prints account credentials.
const path = require("node:path");
const root = path.resolve(__dirname, "..");
process.env.XDG_CONFIG_HOME = path.join(root, ".local-build-tools/firebase-user");
const lib = path.join(root, ".local-build-tools/firebase/node_modules/firebase-tools/lib");
(async () => {
  const auth = require(path.join(lib, "auth"));
  const saved = auth.getGlobalDefaultAccount();
  if (!saved) throw Error("Firebase administrator login is unavailable.");
  await require(path.join(lib, "requireAuth")).requireAuth({ project: "boundary-cricket-live-us", ...saved, nonInteractive: true });
  const service = require(path.join(lib, "gcp/identityPlatform"));
  const config = await service.getConfig("boundary-cricket-live-us");
  console.log(JSON.stringify({ anonymousDeviceConnectionEnabled: !!config.signIn?.anonymous?.enabled }));
  if (process.argv.includes("--enable") && !config.signIn?.anonymous?.enabled) {
    const updated = await service.updateConfig("boundary-cricket-live-us", { signIn: { anonymous: { enabled: true } } }, "signIn.anonymous.enabled");
    console.log(JSON.stringify({ anonymousDeviceConnectionEnabled: !!updated.signIn?.anonymous?.enabled }));
  }
})().catch((e) => { console.error(e.message); process.exitCode = 1; });
