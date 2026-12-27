# RouterOS configuration backups + Google Drive

This Firebase update contains:

- `public/index.html`
- `functions/service.mjs`
- **new** `functions/backups.mjs`

Back up the two existing files outside `public/`, then replace/copy only these three files into your existing RouterDesk project. Keep functions/index.mjs, firebase.json, .env files, owner email, database rules, and ROUTERDESK_CREDENTIAL_KEY unchanged. No new npm dependencies or secrets are required.

Deploy the function first, then Hosting:

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh and open `/backups`.

## Enable Google Drive for the app

1. Enable the Google Drive API in the same Cloud project:
   https://console.cloud.google.com/apis/library/drive.googleapis.com?project=swiftstream-portal
2. In Google Auth Platform / OAuth consent settings, ensure the app permits the `https://www.googleapis.com/auth/drive.file` scope. If the OAuth app is in Testing mode, include your authorized owner account as a test user. Existing Firebase Google sign-in and authorized Hosting domains must remain enabled.
3. In RouterDesk Backups click **Connect Google Drive**. Complete the Google consent popup using the same authorized Firebase account. Allow popups for the site if blocked.

This connection is made by your Firebase app. Connecting Drive to ChatGPT does not grant your hosted app access. No service-account key, OAuth client secret, or Drive refresh token is requested from you or stored in browser local storage/Firestore. The temporary access token stays in page memory for this session; reconnect after expiry/reload. Scope `drive.file` restricts access to app-created/opened files rather than your entire Drive.

## Workflow

1. Select the router (name + hostname:remote-port).
2. Click **Create configuration export**. The backend requests RouterOS `/export` without sensitive-output options. It stores an encrypted `.rsc` configuration export in the owner-scoped Firestore database. Maximum export size: 500 KB.
3. Click **Download** for a readable local `.rsc` file, or **Save to Drive** to upload a readable copy into the app-created private **RouterDesk Backups** folder. The app reads back uploaded metadata and checks name/size before recording the file ID.
4. **Open in Drive** opens the uploaded file. No public sharing or permissions changes are made. Existing Drive files are not replaced or deleted.

The table lists the latest 100 exports, device endpoint, creation time, size and checksum. Download verifies integrity. If Drive upload fails, the encrypted Firestore backup remains available. If upload succeeds but recording its link fails, check Drive before uploading another copy.

## Important limits

These are text configuration exports, not full binary RouterOS `.backup` images. Sensitive values are omitted by RouterOS defaults. Missing passwords/keys will need separate secure handling for a complete disaster-recovery process. The app does not restore configuration automatically, perform scheduled backups, or modify RouterOS logging/network settings. Backups run only when you click Create; the backup list is refreshed manually or after an action.

Firestore copies are encrypted at the application layer with the existing runtime key, bound to the signed-in owner UID and backup ID. Metadata contains no router credentials or backup contents. Local and Drive `.rsc` copies are plaintext configuration files (network names/IPs and non-sensitive configuration may still be present). Google Drive retains its standard storage encryption.

The Drive copy works only after the API is enabled and you grant OAuth consent. RouterOS must allow export/read operations. The Google owner restriction on RouterDesk's backend remains enforced.

## Verification

After deployment, create one export on a router you manage, download it, inspect that it contains the expected configuration, and save it to Drive. Confirm its file name/size and that another browser shows the saved backup metadata. No live RouterOS export or Google consent was performed from the authoring environment; source/API/storage/upload-flow tests passed locally.
