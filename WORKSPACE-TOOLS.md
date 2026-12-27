# RouterDesk workspace tools — 2026.11.18-r3

Deploy from the existing Firebase project directory:

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Keep the existing .firebaserc, functions/.env files and ROUTERDESK_CREDENTIAL_KEY. Do not rotate the encryption key. No dependencies or new composite indexes are required. Deploy both Functions and Hosting because Hosting pins the API revision. Refresh the dashboard after deployment.

## Where to find the features

The sidebar has a Workspace tools section, compatible with collapsed navigation and mobile views:

- **Health reports** (/reports): select a Manila calendar day within the last 90 days, generate a report and export CSV. Reports include availability, coverage, observed outages, latency, loss, traffic peak upper bounds and selected-interface usage. Uses saved background measurements only. Missing observations stay unknown. Multiple-interface peaks sum individual interface peaks and are labelled upper bounds. Overlapping selected interfaces can double-count usage. Enable background monitoring in Automation to build history.
- **Configuration changes** (/configuration-changes): choose a router and two of its latest ten saved RouterDesk .rsc exports. The comparison decrypts and checks hashes server-side, ignores generated comments and detects ordered line changes. Common sensitive password, key, token and script-source lines are redacted, so their value changes may not appear. Binary .backup files cannot be compared. Large changed regions use bounded replacement output. No router configuration is modified.
- **Subscriber search** (/subscribers): search a username across up to 50 routers. Results have 20 rows per page, session information, latest measured traffic and per-user diagnostics with saved hourly traffic and disconnect history. Search covers latest collected sessions, 24 hourly records and up to 100 event batches per router. Stale sessions show unknown status; history may be partial. Enable background PPPoE collection to build records.
- **Storage & costs** (/storage): owner controls minute, hourly, event and usage retention. New records receive the selected expiry; daily cleanup also applies it to existing history. Cleanup is bounded and large backlogs may need multiple runs. Backups remain governed by separate backup retention. Estimates model background collection operations and sample storage, not actual Firebase billing. Regional read/write prices are editable; estimates exclude dashboard reads, event/alert activity, retries, indexes, backups, storage fees, network and Functions charges.
- **Team access** (/team): the owner grants a verified Google account operator or viewer access. Members sign in on the Firebase website using their own accounts and share the owner's inventory and history. No email invitation is sent. Revocation applies to subsequent authenticated API requests; already-running requests may finish. The private ChatGPT Site and Work bridge remain owner-only.

## Permissions

| Capability | Owner | Operator | Viewer |
| --- | --- | --- | --- |
| Monitor devices, reports, subscriber diagnostics, existing backup metadata | Yes | Yes | Yes |
| Acknowledge/sync alerts, maintenance windows | Yes | Yes | No |
| Create exports, verify backups, copy files to configured unattended Drive | Yes | Yes | No |
| Compare redacted saved exports | Yes | Yes | No |
| Raw configuration downloads, credentials, device changes | Yes | No | No |
| Automation, Drive authorization, retention and team management | Yes | No | No |

Roles are looked up on every authenticated request and enforced before service execution. Workspace IDs in a browser request do not select another workspace. Firestore client access remains denied. Google Drive authorization and scheduled monitoring continue to use the owner account. Mutating activity records include the actor where supplied by the authenticated API; scheduled jobs remain labelled separately.

Validation: 181 automated backend/frontend unit tests passed, plus simulated dashboard interaction checks covering the new tools and existing live monitoring, backups, notifications, routing and device details. Live Firebase, router and provider verification requires your deployment.
