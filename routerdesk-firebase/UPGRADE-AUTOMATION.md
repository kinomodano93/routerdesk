# RouterDesk unattended monitoring upgrade

All six requested features are implemented. Both Telegram and email are supported. New unattended features default OFF until configured. Your Firebase deployment is not changed by downloading this archive.

## Deploy to your existing project

Back up your local project folder. Copy `public/index.html`, all source/package files from `functions/`, and `firestore.indexes.json` over the corresponding files in your existing project. Keep your existing `.env` files, Firebase target/config, owner allowlist, and the SAME ROUTERDESK_CREDENTIAL_KEY. Do not regenerate that key: it must decrypt existing device records.

From your existing Firebase project root, using Node 22:

```bash
npm ci --prefix functions
firebase deploy --only firestore --project swiftstream-portal
```

Wait for the supplied indexes to finish building in the named Firestore database `routerdesk`. Then:

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Deploy the entire functions codebase. This includes routerdeskApi, routerdeskMonitor (every minute), and routerdeskRetention (daily), all in asia-southeast1. Keep the existing /api/** Hosting rewrite and the named database `routerdesk`, not the default database. The backend requires the Blaze billing plan and Cloud Scheduler/Functions APIs. Check CLI output for BOTH scheduled functions.

Open https://swiftstream-portal-routerdesk.web.app and visit Automation. Configure credentials privately in the app, never in chat or source. Blank credential fields keep existing values.

## Telegram AND email

Telegram: create a bot with @BotFather, start a chat with it, and obtain your numeric chat ID (or authorized group chat ID). Enter the token/chat ID and enable Telegram. Email: create a Resend API key, verify your sending domain, and enter the key and verified sender email address. Enable email. Email recipients are restricted to your authorized owner account.

Save, then click Send test notifications. This explicitly tests BOTH enabled channels. Inspect each result and recent delivery errors. Critical alerts send by default; enable warning notifications for warning-level conditions. Automatic outage, packet-loss/latency and recovery alerts require background monitoring. Retries skip a channel that already succeeded, with five attempts and a 24-hour pending deadline. Delivery is best effort; a crash after provider acceptance can duplicate a message.

## Unattended Google Drive — Authorize button

No client ID or secret needs to be typed into RouterDesk. Click **Authorize Google Drive**, choose the same owner account, and consent. The backend reads the existing Firebase Google sign-in Web OAuth client configuration with its own service identity, encrypts it at rest, and exchanges the authorization code privately. Existing saved OAuth clients/connections remain supported and are reused. Tokens and client secrets never reach the browser.

One-time Google Cloud administrator setup is still required:

1. Enable Google Drive API for swiftstream-portal and keep Google sign-in enabled in Firebase Authentication.
2. In Google Cloud Console → APIs & Services → Credentials, open the Web OAuth client used by Firebase Google sign-in (or the previously saved client if you already authorized it). Add this authorized redirect URI without deleting existing Firebase sign-in redirect URIs:

   https://swiftstream-portal-routerdesk.web.app/api/automation/drive/callback

3. Ensure the function runtime service account can read Firebase Authentication provider configuration, permission `firebaseauth.configs.get`. Firebase Authentication Viewer (`roles/firebaseauth.viewer`) provides that read permission; assign only if missing. Use the actual routerdeskApi runtime service account shown in Google Cloud Functions/Cloud Run, not an assumed account. A missing permission produces administrator setup guidance in the app.
4. If OAuth consent is in Testing, add your owner account as a test user. External Testing refresh tokens commonly expire after seven days; configure appropriate production consent for continued use. OAuth approval cannot be bypassed by the app.
5. Deploy the updated backend and frontend, click Authorize Google Drive, then enable scheduled Drive backups and Save. You do not need to save OAuth client settings first. Authorization is possible even before saving Automation settings.

The callback is fixed in functions/drive-offline.mjs to the domain above. For another hosting domain, update that constant and the authorized redirect together. The flow uses one-use short-lived state, PKCE and same-owner validation, requesting drive.file. The existing credential key encrypts offline refresh tokens and the client secret; no new Secret Manager variable is required. Disconnect deletes the stored refresh token and disables schedules; revoke Google consent separately if desired. Manual browser-session Drive access remains separate. If you see redirect_uri_mismatch, check the redirect on the client actually used for authorization.

## Background monitoring and persistent history

Enable monitoring in Automation, choose ping target and PPPoE collection, and Save. Verify the heartbeat changes within a few minutes. If stale, inspect Cloud Scheduler and Functions logs.

The visible dashboard still polls every five seconds. Background monitoring runs approximately once per minute with four concurrent device checks, up to 50 devices per enabled workspace. Scheduler delays/slow requests can cause gaps. Server alerts use background samples and a three-minute stale threshold. Missing samples and counter resets are gaps, not zero traffic. A gap over three minutes resets traffic and PPP session baselines.

History starts collecting after activation; there is no retroactive backfill. Traffic needs two successful counter observations. History selects a device/interface and daily/weekly range with optional previous-period comparison. Charts show hourly averages from minute samples, including router-to-target latency and packet loss. Raw samples default to seven days (2–30 configurable); hourly aggregates last 90 days; PPP changes/delivery records last 30 days. Daily cleanup deletes expired records in bounded batches. Data remains owner/device scoped in the named database, with client Firestore access denied.

Monitoring uses paid Firebase writes and router requests. Each device produces minute history, state and hourly writes plus optional events/alerts. At 50 devices this can exceed 200,000 base writes/day. Scheduled jobs are invoked even with options off, but do not poll devices until enabled. Review billing and retention settings.

## Scheduled backups and retention

Intervals: 6–168 hours (default 24). Keep 1–30 backups per device (default 7), with an age limit of 1–90 days (default 30). Exports are .rsc configuration text with sensitive options omitted, AES-encrypted in Firestore, capped at 500 KB; they are not RouterOS binary backups or automated restores.

Scheduled Drive copies use the private RouterDesk Scheduled Backups folder. Retention applies only to scheduled backups and verified app-marked scheduled Drive files, moving those files to Trash before removing matching Firestore records. Manual backups are untouched. Count AND age limits apply. Failed upload/retention retains unremoved data and creates an incident, with notifications when configured; retries occur no sooner than one hour. Counts can temporarily exceed retention after a failure. Success resolves the incident.

## Mobile and PPPoE diagnostics

Mobile has collapsible navigation, overlay/Escape close, larger controls, responsive forms and device cards. Desktop keeps the table.

PPPoE diagnostics selects a device, username and optional caller ID. Per-user graphs show download (router TX) and upload (RX), and a table of observed disconnects. Collection captures at most 1,000 active sessions per device, reporting traffic only when a session can be mapped to an actual interface. Initial baselines and failed-read gaps do not create false disconnects. Times are observations between successful samples, not exact disconnect times or router reasons. The view returns up to 100 matching changes from the latest 200 change batches in the selected day/week.

## Verification

66 automated tests pass, covering previous features, collection idempotence, owner/device isolation, encryption, OAuth, retries and scheduled-only retention. A simulated signed-in DOM check passes mobile navigation, four routes, and history/PPPoE empty states. These are mocked checks, not live Firebase, provider-delivery or real-phone visual tests.

After deployment test both channels, authorize Drive, verify heartbeat/history accumulate and confirm a scheduled export reaches Drive. Live deployment and private provider setup must be completed in your Firebase account. HTTP router connections remain supported as requested.
