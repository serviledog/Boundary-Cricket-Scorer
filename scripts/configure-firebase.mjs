import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
const file = process.argv[2];
if (!file)
  throw Error(
    "Usage: node scripts/configure-firebase.mjs path/to/firebase-web-config.json",
  );
const c = JSON.parse(await readFile(resolve(file), "utf8"));
if (!/^[a-z][a-z0-9-]{4,62}$/.test(c.projectId ?? ""))
  throw Error("Invalid projectId");
if (!/^[A-Za-z0-9_-]{20,100}$/.test(c.apiKey ?? ""))
  throw Error("Invalid apiKey");
if (
  !/^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/.test(
    c.databaseURL ?? "",
  )
)
  throw Error("Invalid databaseURL");
const siteURL = c.siteURL ?? `https://${c.projectId}.web.app`;
if (!/^https:\/\/[a-z0-9-]+\.(web\.app|firebaseapp\.com)\/?$/.test(siteURL))
  throw Error("Invalid siteURL");
const config = {
  apiKey: c.apiKey,
  projectId: c.projectId,
  databaseURL: c.databaseURL.replace(/\/$/, ""),
  siteURL: siteURL.replace(/\/$/, ""),
};
await writeFile(
  "src/firebaseProject.ts",
  `import { FirebaseConfig } from './liveScore';\n// Public Firebase configuration. No passwords or private keys.\nexport const firebaseProject: FirebaseConfig | null = ${JSON.stringify(config, null, 2)};\n`,
);
await writeFile(
  "firebase/public/config.json",
  JSON.stringify(
    { databaseURL: config.databaseURL, projectId: config.projectId },
    null,
    2,
  ) + "\n",
);
await writeFile(
  ".firebaserc",
  JSON.stringify({ projects: { default: config.projectId } }, null, 2) + "\n",
);
console.log(
  "Configured Android and parent website for " +
    config.projectId +
    ". No deployment performed.",
);
