# PPPoE Accounts — release 2026.11.21-r13

Open PPPoE Accounts in Workspace tools and select a router. The page reads local PPP secrets whose service is exactly pppoe and loads that router's PPP profiles. Accounts configured for other services, including any, are not changed by this page.

Owners can create accounts, edit username/profile/optional IPv4 addresses/comment, change passwords, and enable or disable accounts. Operators and viewers have read-only access to account metadata and profiles. The table supports search and 20 accounts per page.

New accounts are created with service=pppoe. Username duplicates are checked against every local PPP service on the selected router. Selected profiles are checked again before writing. Blank addresses inherit the profile defaults; clearing an existing override resets it to 0.0.0.0 (profile default). Use the profile to assign pools and bandwidth limits.

Existing passwords are never requested from RouterOS. Account and profile lists use explicit property lists and safe response fields. A blank new-password field during editing preserves the existing password. Submitted passwords are sent only to the backend and selected router; they are not stored in Firestore, browser storage, account state or activity records. Draft passwords clear after success, failed submissions, page navigation and authentication changes. HTTP router transport retains its existing encryption limitations.

Owner mutations are recorded in Activity log with the device and actor. Per-router transaction locks prevent overlapping RouterDesk account writes. If a request fails or its outcome cannot be confirmed, refresh accounts before retrying. A completed change may continue even if the page is closed while its request is running.

Disabling an account prevents new authentication. It does not disconnect an already active PPPoE session. This update does not delete accounts or disconnect sessions. Your existing PPPoE server, profile and subscriber device still determine connectivity.

## Router permissions

The saved RouterOS management user must be allowed to read PPP profiles/secrets and write PPP secrets/passwords. Review its read, write, sensitive and REST access policies. RouterDesk's workspace owner role does not grant permissions on the MikroTik itself.

## Install

Extract this update into the existing routerdesk-firebase folder. Keep environment files and the original ROUTERDESK_CREDENTIAL_KEY. Deploy Functions and Hosting together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No dependencies or Firestore indexes are added.

Validation uses mocked RouterOS requests: account creation, password-preserving edits, status changes, duplicate/profile checks, forwarded-port routing, permissions, safe activity logs, uncertain failures, locking, pagination and stale-response guards. Live account creation on a physical router requires your deployed environment.
