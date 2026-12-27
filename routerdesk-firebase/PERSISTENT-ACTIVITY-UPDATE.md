# Persistent activity log

Copy public/index.html, the complete functions folder, and firestore.indexes.json into the existing Firebase project. Preserve .env, the original credential key, owner allowlist, Hosting target mappings and named database configuration. The index file includes existing indexes plus an rdActivity expiration collection-group index. Deploy Firestore first and wait for any index build, then deploy Functions and Hosting:

firebase deploy --only firestore --project swiftstream-portal
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

Use the project's existing named routerdesk database configuration. No new credentials or secrets are required.

Open Activity log in the sidebar. Entries are stored server-side under the authenticated owner's rdActivity collection and retained for 90 days. New actions after deployment are recorded; previous browser-session history cannot be backfilled. Refresh loads the newest 50 entries, Load older activity fetches the next page, and category/outcome/search filters apply to loaded pages. Routine polls and read-only lists are not recorded.

Recorded actions include device add/update/delete, maintenance start/early end, monitoring-interface changes, automation and individual notification-channel saves, Drive disconnects, export creation, integrity checks, Drive copies (including existing router files), and scheduled-backup outcomes. Scheduled export stages and final job results are separate entries. Maintenance start entries include the end time. Successful and failed actions are distinguished, using safe fixed outcome details and status codes. Failed backup verification can be recorded as failure even when the verification HTTP request succeeds.

Entries use an explicit metadata allowlist: action, fixed label/category, server time, outcome, source, owned device ID/name, safe status/phase details and maintenance end time. Request bodies, account passwords, service tokens, private keys, router config contents, maintenance notes and raw provider errors are excluded. Deleted-device names remain in their past records. Source labels distinguish owner actions from scheduled jobs. Access is owner-scoped through the existing authenticated API and client Firestore rules stay unchanged.

Activity writes are best effort. A failed log write does not repeat or roll back an already-completed action; the interactive API returns a warning that the dashboard displays. This is operational history, not a tamper-proof compliance audit. The expiry index supports the existing daily cleanup job; records older than retention are excluded from reads even before cleanup runs.

Automated tests and simulated dashboard checks cover owner scoping, pagination, retention, secret-field exclusion, failed actions, deleted-device names, filters, safe display and read failures. Production writes and the new index must be checked after deployment. No actual router or notification actions were performed during development.
