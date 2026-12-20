## Version 1.11.0: per-match status and paused broadcasts

The app now distinguishes broadcast intent from an acknowledged public score. Per-publication state holds the last sent fingerprint, successful upload/check times and errors. A lightweight public timestamp read checks unchanged published matches while the app is open. Scoring remains authoritative on-device and only the latest snapshot is retried.

Pause republishes the last acknowledged projection with `broadcastPaused: true`, not any later local events. Resume republishes the latest score and keeps the same match ID/alias. The catalog includes the same optional flag. The website separates paused broadcasts and labels the last shared score. This does not change the catalog's existing live/completed status values, database validation, owner rules, sign-in, approvals or billing. Parent links still work without an account. Logging out is not removal, and offline removal stays pending until acknowledged.

Only the backward-compatible hosting assets need deploying for this release. Do not run a broad deployment that rewrites approval flags or database rules. The 1.10.1 spectator assets are preserved in `.local-build-tools/backups/v1.10.1/firebase-public/`.

## Version 1.10.1: automatic login on this device

After one login in 1.10.1, the app securely remembers the Firebase refresh token in Expo SecureStore (Android Keystore encryption), scoped to the configured project, API key and database. Passwords and access tokens stay in memory. Credentials are outside the cricket SQLite database and exports, and Android backups remain disabled. Logout deletes the saved login; changing Firebase configuration also clears it. If launch is offline, the home notice offers automatic-login retry. Revoked/expired saved credentials are removed and the user logs in again. No database rule changes are required for this update. The prior account/trial approval process remains active.

Home shows a logged-out notice just above Saved matches, with one entry into the account panel. It disappears while logged in. Account & Premium remains available through the hamburger menu.

## Version 1.10.0: accounts and complimentary Premium trial

The app includes Sign up, Log in, verification email, resend, verification/status refresh, password reset and logout. Signup creates a Firebase Authentication email/password user in the bundled Iowa project. Verification email is sent before account-access lookup. No real passwords, tokens or refresh credentials are persisted or exported; users log in after fully closing the app. Local scoring and existing styles/accents remain available without accounts during this trial.

Publishing eligibility is enforced by database rules, not an on-device upgrade switch. Existing `approvedScorers/<uid>: true` remains supported. New verified accounts are eligible while `/accessPolicy/trialEnabled` is the boolean true. A membership with `status: suspended` blocks publishing even if approved or the trial is enabled. `/memberships/<uid>` is readable only by that UID and writable only administratively. Future annual access uses `{plan:"annual",status:"active",expiresAt:<UTC milliseconds>}` and requires a verified email and a future expiry, evaluated against server time. No lifetime product, payment collection, purchase verification or automatic renewal is active. A trusted billing service must issue/maintain annual memberships before charging is introduced.

Own-score deletion remains possible after ordinary access expiry; users cannot claim, edit or delete another owner's match. Public catalog/match reads and immutable short links are unchanged. Root reads, client approval writes, membership writes and trial-policy writes remain denied.

Production activation completed on 25 October 2026 following explicit owner approval. The tested rules are deployed and `/accessPolicy/trialEnabled` is the boolean true. New verified accounts therefore receive complimentary live-publishing permission automatically; no manual UID approval is required during this trial. The existing scorer allowlist is retained. No matches, owners, links or existing approvals were changed. The former rules backup is `.local-build-tools/backups/v1.9.0/database-rules-before-account-upgrade.json`. To end general trial access later, set the policy boolean false; existing explicitly approved scorers and valid server-issued annual memberships remain eligible. Email verification grants access only while the trial policy is enabled; it is not evidence of a paid subscription.

Local emulator tests cover verified/unverified trial access, self-upgrade denial, private memberships, annual expiry, suspension, owner-only changes and cleanup after expiry. No production test users or test matches were created. Email delivery and verification on a real phone still need user acceptance.

---

# Current release: 1.6.0

The existing Firebase projects and account stay in use. In the app, open a match → **☰ → Live score for parents**. Sign in to resume publishing. Short match links and QR codes appear here after a successful connection; already-published matches receive their short links automatically. The website QR code opens the permanent match list. Parents need no account.

Short links use `https://boundary-cricket-scorer.web.app/m/<code>`. They are stored as immutable, owner-authorized pointers in `/links/<code>`; existing `?match=` links continue to work. Unpublishing removes the score and catalog entry while preserving its reserved pointer. No URL-shortener subscription is used. Hosting now names the original site explicitly so the separate Iowa default project does not affect deployment routing.

The branded printable login guide is in `output/pdf/Boundary-Cricket-Login-Guide.pdf`. Fill its email/password spaces by hand and keep the filled sheet private.

---

# Current live-score connection: Iowa (24 October 2026)

The active database project is **boundary-cricket-live-us**, region **us-central1**, URL https://boundary-cricket-live-us-default-rtdb.firebaseio.com. It was created as a separate free project; no billing account was enabled. The original Belgium project is preserved.

The parent website remains **https://boundary-cricket-scorer.web.app/**, hosted in the original project, and its configuration points to Iowa. Database rules are deployed and the supplied new scorer UID `w3dtmNrveISvArI9C6wyQzA7Sl63` is approved. The user created this scorer in the new project; existing password-derived data was not copied.

Install 1.5.2 over the old app. In More → Live score for parents, tap **Use updated live-score connection** if shown, sign in with the new project's scorer account, then publish the match. Previous sharing settings are archived locally without changing cricket data or deleting old online copies. Keep the scoring app open and signed in.

Use `bash scripts/deploy-live.sh` to redeploy rules to Iowa and the site to its existing Hosting project. The script sets only the current scorer's approval flag. Use `bash scripts/firebase-login.sh` to sign the CLI in locally if needed.

---

The original setup guide below records the initial project setup and the Belgium connection diagnosis. Where it refers to the old database project, use the Iowa project for current database/authentication setup. Hosting intentionally remains in the original project.

# Set up live scores on Firebase Spark

The Android integration and read-only spectator website are prepared locally. They do not connect to a real project until you supply its public configuration and deploy it. No existing matches are automatically published. No service account or private key belongs in the app or website.

## 1. Create the free project

At https://console.firebase.google.com create **Boundary Cricket Scorer**. Keep the **Spark** plan, do not link a billing account, and leave Google Analytics disabled for this first version.

Create **Build → Realtime Database** in locked mode. Choose the location deliberately; the database URL and location are set at creation. Use Realtime Database, not Firestore. Do not enable Cloud Storage, Functions, App Hosting or a paid plan.

Enable **Build → Authentication → Sign-in method → Email/Password**. Under **Users**, add the scorer account yourself and keep the password private. Copy its **User UID**. Parents do not need accounts. Only scorer UIDs explicitly approved below may write scores, even if another person creates a Firebase Authentication account.

In **Project settings → General**, register a **Web app** (`</>`) called Boundary Live. Copy its configuration, including the databaseURL from Realtime Database if the generated block omits it.

## 2. Connect this project

Save the public values as JSON, for example `firebase-web-config.json`:

```json
{
  "apiKey": "YOUR_WEB_APP_API_KEY",
  "authDomain": "YOUR_PROJECT_ID.firebaseapp.com",
  "databaseURL": "https://YOUR_DATABASE_HOST.firebasedatabase.app",
  "projectId": "YOUR_PROJECT_ID",
  "appId": "YOUR_WEB_APP_APP_ID"
}
```

Use the exact database URL shown in the console; some regions use `firebaseio.com`. These are public identifiers, not administrative credentials. Never include your password, service-account JSON or a database secret.

From the project folder:

```bash
node scripts/configure-firebase.mjs firebase-web-config.json
```

This configures the Android default project, the website and `.firebaserc`; it uploads nothing. Configuration can also be entered on the phone under Settings → Live score for parents. Changing only the phone configuration does not deploy/configure the website.

## 3. Deploy the rules and website

The free Firebase CLI is installed locally under `.local-build-tools/firebase/`. Its installed version is pinned in that folder's package.json. On another computer install the official Firebase CLI using the instructions at https://firebase.google.com/docs/cli.

```bash
bash scripts/firebase-login.sh
XDG_CONFIG_HOME="$PWD/.local-build-tools/firebase-user" .local-build-tools/firebase/node_modules/.bin/firebase deploy --only database,hosting --project YOUR_PROJECT_ID
```

Complete Google's sign-in in your own browser. Never paste login tokens into chat. This deploys **classic Firebase Hosting**, not App Hosting. Parents will use `https://YOUR_PROJECT_ID.web.app/`.

Rules in `firebase/database.rules.json` allow public reads only of published summaries and individual match documents. Root reads, private ownership data, public writes, unapproved writes and another scorer's edits are denied. The app claims each public match ID for the first approved scorer; the owner cannot be replaced by a second scorer.

## 4. Approve the scorer

In **Realtime Database → Data**, add a child named `approvedScorers`. Under it add your scorer's exact Authentication User UID with the **boolean** value `true`, not the string `"true"`.

Example structure:

```json
{"approvedScorers":{"YOUR_SCORER_USER_UID":true}}
```

Add this child without replacing existing database data. Do not put the password here. The console's administrative access can edit this allowlist, but ordinary app users cannot. Delete that UID from the allowlist to revoke publishing permission.

## 5. Publish a test match

Install the updated APK over the existing app. Open **More → Live score for parents** in a sample match, sign in using the scorer account, choose initials or names, and explicitly publish the match. Publishing lists the match publicly on the site's home page. Initials are the default; venue and team names are still public. No DOB, player profile IDs, player library or event archive is uploaded.

Open the permanent website in a separate phone/browser. Tap the match to view scorecards, detailed figures, overs, fall of wickets and statistics. Send the main website link to parents, or share the individual match link from the app.

Every confirmed score is saved to SQLite before publishing. Publishing uses the current replayed score, so Undo, renamed players, early overs, wickets and corrections replace the previous public snapshot. Failed uploads retry while the app is running and signed in. An acknowledged fingerprint is saved locally; after a restart/sign-in it compares against the latest saved match. It sends no stale queued intermediate scores.

In 1.10.0 sign-in was memory-only. From 1.10.1, an encrypted refresh token restores login on this device; passwords and access tokens remain memory-only. Log out to remove the saved login. Keep the scoring app open; this release does not run an Android background publishing service. Scoring still works when signed out/offline. A public page can remain unchanged when no balls are bowled or when the scorer loses internet; its last-update timestamp is visible and the website does not claim it can distinguish those cases.

**Remove this match from website** queues removal of both the listing and detailed score. Do not assume a match is removed until the server acknowledges it. Signing out alone does not hide a published match. A full/match backup does not transfer publishing opt-ins, ownership or credentials to another phone; it is a cricket-data backup only. A new scorer UID cannot take over an old UID's public match. Keep access to the scorer account to update/remove previously published matches.

## Free-plan limits and scope

Firebase Spark currently permits 100 concurrent Realtime Database connections across the project, plus storage/transfer and Hosting quotas. A spectator tab normally uses one live stream. Limits are shared between matches and browsing parents, not allocated per team. Monitor Usage in the console. With no billing account attached, this design cannot silently upgrade itself to paid usage; limits may interrupt service.

This slice includes a public dashboard of the latest 100 published matches, team-name filtering, read-only match pages, batting/bowling scorecards, junior credits, extras, fall of wickets, ball-by-ball overs, fixed-slot Manhattan, completed-over run comparison and saved-shot wagon wheel. It does not add PDF hosting, a match-end publishing popup, school directory registration, private/unlisted match access, QR codes or player career data online.

## Local verification and preview

```bash
node --import tsx scripts/preview-live.ts
```

Open `http://127.0.0.1:4173/?match=demo-match-123` for a sample-data preview. This local preview never contacts Firebase and is not a parent-accessible public address.

Security rules can be tested with the local Auth and Database emulators (Java 21 required for current CLI):

```bash
firebase emulators:start --only auth,database --project demo-boundary --config firebase/emulator.json
node scripts/test-firebase-rules.mjs
```

The rule test only accesses localhost and the demo namespace. It verifies reads, owner claims, approved/unapproved scorer writes, atomic publish/remove, validation and revocation. Stop emulators after testing.

Official references:
- https://firebase.google.com/docs/hosting/quickstart
- https://firebase.google.com/docs/reference/rest/auth
- https://firebase.google.com/docs/database/rest/save-data
- https://firebase.google.com/docs/database/rest/retrieve-data
- https://firebase.google.com/pricing

## Current project connection check (24 October 2026)

Public configuration is populated for `boundary-cricket-scorer` and Firebase CLI sign-in has succeeded. Classic Hosting is deployed. The regional database metadata reports ACTIVE, but direct HTTPS requests from this computer to its Europe-west1 endpoint time out. The database rules and scorer approval have **not** been applied. This is separate from the earlier Google sign-in issue. Do not switch the database to test mode to work around connectivity.

Once the database endpoint is reachable, finish with `bash scripts/deploy-live.sh`. It deploys the tested rules/site and changes only the provided scorer UID's approval flag. No real match has been uploaded.

The user also confirmed the database URL times out on a phone using mobile data with Wi-Fi off. Firebase's instance listing independently confirms the URL and ACTIVE state. No active Realtime Database incident was listed on the status dashboard when checked. Detailed evidence is in `artifacts/Firebase-connection-report.txt`; it contains no passwords or tokens.

### Iowa acceptance checks completed

The production parent page received a fictional score change from 10/0 to 11/0 without reload, and its recorded-shot count changed from two to three. Scorecard and statistics views were inspected. The fictional match was removed afterwards. Anonymous reads of private roots and anonymous writes were denied; the public catalog was readable. The remaining acceptance step is scoring and publishing from the user's installed phone.

### Match deletion

Hold a match on the home screen → Delete match → confirm. It deletes the local match and ball history while preserving teams/players and queues removal of a currently published online copy. Keep the app signed in and connected to the corresponding project until removal completes. The queue is retained even after the local match is gone; signing out alone does not remove scores from the website.

### Permanent parent codes and posters (1.12.0)

Account → School & scorer links reserves the account's permanent scorer code. In Schools, find an existing registration before registering a new school; include town/area to distinguish names. Link each saved school's/team's identity to the registry. Before a new publication, choose Home school and Away school in the Live status sheet. A match can then appear under either school, its scorer and the main BC-LIVE directory. Newest match date appears first; parents can filter by age group. Previously published games need a sync from the new app after linking schools to enter school feeds.

Permanent pages: `/school/sch-xxxxxxxx`, `/scorer/scr-xxxxxxxx` and `/code/bc-live` on the existing spectator website. Match-specific short links still work. Codes survive sign-outs and new matches. Registry names/locations and scorer display names are public; account UIDs, owner pointers, emails, memberships and private player data are not public. Linking a scorer to a school grants affiliation only. Schools currently cannot be renamed by a client; administrator-managed correction/merging is needed for accidental duplicates.

Select Create QR poster on a directory card to preview and share PDF or PNG. The poster has a blank school badge area; artwork can be added externally before printing. Phone camera scan → open page → choose match; parent login is not required for public scores. No guardian profile access is granted by these codes.

Rules and hosting were deployed on 26 October 2026 after explicit owner approval. The pre-change rules are backed up in `.local-build-tools/backups/v1.11.0/database-rules-before-directories.json`; deployed rules were read back and matched the tested source. The account approval/trial policy was not modified. Deploy hosting and rules separately when maintaining this release; the older deploy-live script also changes a scorer approval flag and should not be used for a routine hosting/rules update.
