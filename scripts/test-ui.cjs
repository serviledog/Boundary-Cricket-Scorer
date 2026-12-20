const path = require("node:path");
const fs = require("node:fs");
const esbuild = require(
  require.resolve("esbuild", { paths: [path.dirname(require.resolve("tsx"))] }),
);
const root = path.resolve(__dirname, "..");
const entry = process.argv[2] || "flows.tsx";
const out = path.join(root, ".local-build-tools", process.argv[2]
  ? `${path.basename(entry, ".tsx")}-ui-tests.cjs`
  : "ui-tests.cjs");
fs.mkdirSync(path.dirname(out), { recursive: true });
esbuild
  .build({
    entryPoints: [path.join(root, "tests", entry)],
    outfile: out,
    bundle: true,
    platform: "node",
    format: "cjs",
    jsx: "automatic",
    loader: { ".png": "dataurl", ".jpg": "dataurl" },
    external: ["react", "react/jsx-runtime", "react-test-renderer"],
    alias: {
      "expo-secure-store": path.join(root, "tests/support/secureStore.ts"),
      "expo-crypto": path.join(root, "tests/support/crypto.ts"),
      "react-native-svg": path.join(root, "tests/support/svg.tsx"),
      "react-native": path.join(root, "tests/support/native.tsx"),
      "react-native-safe-area-context": path.join(
        root,
        "tests/support/native.tsx",
      ),
    },
    plugins: [
      {
        name: "test-storage",
        setup(build) {
          build.onResolve({ filter: /^\.\/src\/StartupGate$/ }, () => ({
            path: path.join(root, "tests/support/StartupGate.tsx"),
          }));
          build.onResolve({ filter: /^\.\/firebaseProject$/ }, () => ({
            path: path.join(root, "tests/support/firebaseProject.ts"),
          }));
          build.onResolve({ filter: /^\.\/matchFiles$/ }, () => ({
            path: path.join(root, "tests/support/matchFiles.ts"),
          }));
          build.onResolve({ filter: /^\.\/(?:src\/)?storage$/ }, () => ({
            path: path.join(root, "tests/support/storage.ts"),
          }));
          build.onResolve({ filter: /^\.\/rosterFiles$/ }, () => ({
            path: path.join(root, "tests/support/rosterFiles.ts"),
          }));
        },
      },
    ],
  })
  .then(() => require(out))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
