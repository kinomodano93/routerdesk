# Google Drive authorization button update

Replace public/index.html and all source/package files in functions/ with this archive's versions. Preserve your .env files, Firebase config, owner allowlist and existing ROUTERDESK_CREDENTIAL_KEY.

From your existing project root:

```bash
npm ci --prefix functions
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

No new Firestore indexes are needed if the prior Automation update is already deployed. If upgrading from before Automation, use UPGRADE-AUTOMATION.md for the initial Firestore index deployment too.

Open Automation → Authorize Google Drive. There are no client ID or client secret fields. Choose your owner account and consent, then enable scheduled backups and Save.

Before the first connection, enable Drive API and add https://swiftstream-portal-routerdesk.web.app/api/automation/drive/callback to the existing Firebase Google sign-in Web OAuth client in Google Cloud Console → APIs & Services → Credentials. Keep all existing sign-in redirects. The backend reads that client's configuration with its runtime service account; it needs firebaseauth.configs.get (for example the Firebase Authentication Viewer role). Existing saved clients and connected accounts are reused, so their callback configuration still applies. Read the Unattended Google Drive section in UPGRADE-AUTOMATION.md for consent and token expiry details.

66 automated tests and a simulated signed-in DOM check pass. Real Google consent, runtime IAM and scheduled Drive uploads need testing after deployment. This archive does not deploy Firebase automatically.
