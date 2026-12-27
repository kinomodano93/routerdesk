Latest deployment workflow: see [DEPLOYMENT-CHECKS.md](DEPLOYMENT-CHECKS.md). Use Node.js 22, install locked dependencies with `npm --prefix functions ci`, then deploy with `node scripts/deploy.mjs`. This runs local checks and regression tests before deploying the named RouterDesk resources.

Existing installations: skip new-installation setup and secret-generation steps below. Keep the original credential key and use DEPLOYMENT-CHECKS.md.

# RouterDesk on Firebase: swiftstream-portal

RouterDesk source and deployment tooling. Downloading this package does not deploy changes to Firebase.

## Isolated resources

- Firebase project: `swiftstream-portal` (never `swiftstreamapp`).
- Hosting site: `swiftstream-portal-routerdesk`, target `routerdesk`.
- Function codebase: `routerdesk`; exported function: `routerdeskApi`.
- Function region: `asia-southeast1`.
- Named Firestore database: `routerdesk`, separate from `(default)`.
- Default authorized owner: `youlo1709@gmail.com`, verified Google sign-in required.

No default Hosting site or default Firestore rules are targeted. If the proposed Hosting site name already belongs to another app, stop and choose an unused site ID; update `.firebaserc` and the allowed origins in `functions/index.mjs` consistently before deployment.

## 1. Unpack into the folder you created

Place the archive's contents directly in your RouterDesk folder so that `firebase.json`, `functions/`, and `public/` are inside it. Do not run `firebase init` over these files.

Use Node.js 22. Check `node --version`, then:

```bash
npm install -g firebase-tools
firebase projects:list
```

Your account must have permission to deploy to `swiftstream-portal`.

## 2. Console setup

Open https://console.firebase.google.com/project/swiftstream-portal/overview

1. Enable the Blaze billing plan if it is not enabled. Functions deployment/runtime and Firestore operations may incur charges. Set billing alerts.
2. In Project settings, register a Web app if the project has none. Hosting supplies its public SDK config at `/__/firebase/init.json`; no service-account key is placed in the website.
3. In Authentication, enable Google sign-in. Add `swiftstream-portal-routerdesk.web.app` and `swiftstream-portal-routerdesk.firebaseapp.com` to authorized domains if needed. Only the verified email configured in the backend is allowed to use its API.
4. In Firestore, create a **new named database with database ID `routerdesk`**, Native mode, preferably `asia-southeast1`. Do not replace or recreate an existing database. Location cannot be changed after creation. If `routerdesk` already exists and contains unrelated data, stop and choose a different new database ID, updating `firebase.json` and `functions/index.mjs` consistently.

The included rules deny all direct client access to this named database. The authenticated backend uses Admin SDK access and scopes documents by verified Firebase UID. No rule changes are made to `(default)`.

## 3. Create the separate Hosting site

Run from this folder:

```bash
firebase hosting:sites:create swiftstream-portal-routerdesk --project swiftstream-portal
firebase target:apply hosting routerdesk swiftstream-portal-routerdesk --project swiftstream-portal
```

If the site already exists, inspect it in the Console before applying the target. Do not overwrite an unrelated site.

## 4. Create the encryption secret

Generate a new stable encryption key directly into Secret Manager (the key is never printed):

```bash
openssl rand -base64 32 | firebase functions:secrets:set ROUTERDESK_CREDENTIAL_KEY --data-file /dev/stdin --project swiftstream-portal
```

Do this once for this new installation. Do not rotate the key on every deployment: changing it requires re-entering saved device passwords. Do not upload service-account files or put secrets in source files.

## 5. Install, check and deploy

```bash
npm ci --prefix functions
node scripts/deploy.mjs
```

The `firestore` configuration in this folder lists only the named `routerdesk` database. Review the deployment summary and confirm that the Hosting target is `routerdesk`, function codebase is `routerdesk`, and Firestore database is `routerdesk`. The function parameter `ROUTERDESK_OWNER_EMAIL` defaults to `youlo1709@gmail.com`; keep that value unless changing the owner intentionally. Firebase may prompt to enable required APIs or configure artifact cleanup.

Expected URL after successful deployment: https://swiftstream-portal-routerdesk.web.app
This URL is not proof of deployment. Use the URL returned by the CLI and verify sign-in and a device connection.

## 6. Migrate existing device inventory

1. Open the existing RouterDesk site in the browser that has your devices. Use **Devices → Export** to download its inventory CSV.
2. Sign into the Firebase RouterDesk site as the authorized owner.
3. Click **Import inventory** and choose that CSV.
4. Open each imported device, enter its remote port and protocol, then re-enter its router password and click **Test & save connection**. Successful connections save encrypted credentials and metadata to Firestore.
5. Refresh and verify that the saved devices load again. Then sign into a second browser to verify shared storage. Do not erase your old browser data before this succeeds.

Imported CSV entries are a temporary staging list until you connect/save them. Passwords are not included in CSV files. Old encrypted tokens are tied to the Sites identity and key and cannot be transferred. Interface checkboxes are saved to Firestore as you change them; select the interfaces again in this installation.

## What is stored

Device configuration and encrypted credentials are stored under `routerdeskUsers/{uid}/devices/{id}`. Interface settings are stored in the same user's settings collection. Browser responses contain opaque device IDs and safe metadata, never credential ciphertext or passwords. The server resolves each device ID within the signed-in UID's collection.

Theme preference stays in local browser storage. Live telemetry, activity, device logs and traffic graph history remain in tab memory; this package does not yet archive historical metrics or monitor while the tab is closed. Polling continues every five seconds while visible. It does not write telemetry to Firestore on every poll.

HTTP RouterOS connections are retained, as requested; that hop sends router credentials without encryption. Browser-to-Firebase uses HTTPS. REST, PPPoE sessions/traffic, device logs, ping, interface checkboxes, pagination, health indicators, chart tooltips and dark mode are retained.

## Verification limits

Source/API tests were run locally. Actual Firebase Authentication, named-database security rules, deployment permissions, billing state, Hosting reserved config, and live router connectivity must be verified in your Firebase project after deployment. No Firebase resources were created from the authoring environment.

Section URLs are supported: `/devices`, `/pppoe`, `/alerts`, `/latency`, `/logs`, `/activity`, `/backups`, and `/settings`. Overview uses `/`. The existing Hosting fallback rewrite serves the dashboard on direct links and refreshes. Browser Back/Forward restores sections.

Alerts now include a lifecycle (active, acknowledged, resolved, recurrence), per-device/severity/status filters, CPU/memory/connection/stale-data/partial-read conditions, and selected-router ping conditions. Firebase persists alert records and acknowledgements in the owner's scoped alerts collection. See UPGRADE-ALERTS.md for thresholds and monitoring limits.

Backups supports manual RouterOS `.rsc` configuration exports (sensitive values omitted), encrypted owner-scoped Firestore copies, integrity-checked downloads and optional Google Drive copies using an in-memory `drive.file` OAuth access token. It does not create binary `.backup` images or scheduled jobs. See UPGRADE-BACKUPS-DRIVE.md for deployment and Google Drive API/OAuth setup.

Device hardware identification now uses resource and optional RouterBOARD reads for actual model, board name, serial, architecture/platform, CPU, RAM/storage and firmware fields. Missing fields remain explicit, and virtual platforms do not require RouterBOARD support. Static hardware metadata is refreshed in Firestore only when changed; no credentials are changed by those updates.
