# Boundary Cricket — offline web app

The build is prepared locally. The URL below will become available after approval to publish to the existing hosting site.

## Use on iPhone / iPad

1. Open **https://boundary-cricket-scorer.web.app/app/** in Safari while connected.
2. Wait for **Offline ready** in the top strip. The first visit downloads approximately 9 MB.
3. Use Safari’s Share menu → **Add to Home Screen** (enable Open as Web App if shown).
4. Open Boundary using that icon, while still connected, and check **Offline ready** again.
5. Set up teams and a practice match. Turn on Airplane Mode and try scoring, closing the app and reopening it before using it in a match.

Create real matches from the Home Screen app. If another browser/window has different records, export/import a backup to transfer them. Existing Android records can also be imported using a Boundary JSON backup; they do not synchronise automatically.

Scoring, undo, editing, teams, local match statistics and display settings run offline once the initial download completes. Live broadcasting, searching and following need internet. Broadcasts retry while the app is open after reconnecting. A closed or suspended web app does not broadcast in the background. A follower’s last displayed score must not be treated as a fresh live update while disconnected.

## Records and backups

Records are saved synchronously to the browser’s local storage, with transactions committed as one write. A failed save restores the last committed in-memory state and reports an error. Invalid saved data is not silently reset. Concurrent writes from stale windows are rejected; use one scoring window per browser.

Browser storage is finite and can be removed by clearing website data, private browsing or the browser’s own storage management. Boundary requests persistent storage where supported; the browser decides whether to grant it. Use normal browsing, retain free space and export regular backups to Files. Do not clear Safari website data to troubleshoot before exporting records. App updates preserve match storage.

In Backup & restore, **Export full backup** downloads JSON; **Choose backup file** imports from Files with a preview before restoration. Share uses the device share sheet when available, otherwise downloads a file. Browser PDF reports open a printable page: use Print/Share and save as PDF where offered. Allow report pop-up windows.

## Updates

App files are precached atomically. A new version waits, displays an **Update** control and only activates when explicitly confirmed. Finish entering a delivery before confirming. The app then reopens; committed records are preserved. Previous shell caches are retained so another open window is not broken. No Firebase response or live identity is cached by the service worker.

## Build and deploy

- `node scripts/build-web.mjs` exports the shared app into `firebase/public/app` and generates its install manifest, icons and versioned service worker.
- `bash scripts/deploy-web.sh` deploys hosting only, using the existing authenticated Firebase CLI. It does not deploy database rules, alter scorer permissions or publish any match.
- The existing spectator website stays at `/`; the full scoring app has its own `/app/` scope.
- `npm run build:web` is an equivalent convenience command when npm is configured locally.

The build script uses the bundled Python/Pillow runtime for install icons (override with `PYTHON` if needed). HTTPS is required for installation/offline caching; localhost is supported for testing.

## Verification (30 October 2026)

- TypeScript check passed.
- Browser repository tests: persistence, undo, correction history, rollback, quota failure, stale-window protection and corrupt-data retention passed.
- Native SQLite repository regression tests passed (8 tests).
- Mobile Chromium test at 390 × 844: offline shell installation under hosting CSP, confirmation dialog, delivery entry, reload, undo, offline new-window reopen, portable backup export/import preview, reconnection status and manual app updates.
- Screenshots: `artifacts/Web-iPhone-offline.png`.
- The older general UI suite still refers to removed controls such as “Open match menu” and fails those assertions. It is not a passing validation of this version; the new browser flow exercises the current UI directly.
- Real iPhone/Safari/Home Screen installation and match-day trials remain necessary. Browser automation on Linux is not an actual iPhone test.

No Android APK is rebuilt for this web release.
