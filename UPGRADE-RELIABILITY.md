# Backup health, usage quality and deployment compatibility

Release: 2026.11.17-r1, API level 3. This complete update preserves current stable polling intervals: traffic 5s, PPPoE 10s, resources 15s and the existing ping loop. It adds observability and compatibility safeguards, not new device-management permissions.

## Deploy

Back up your project. Copy public/index.html, all functions/ source/package files and firestore.indexes.json over the corresponding files. Include the new release.mjs and backup-status.mjs. Preserve .env, the ORIGINAL ROUTERDESK_CREDENTIAL_KEY, Firebase config/target, owner allowlist and any deliberately customized Work verification key. No dependency or Secret Manager change is needed.

```bash
firebase deploy --only firestore --project swiftstream-portal
```

Wait for indexes to finish building in the named routerdesk database. The new backups(deviceId ASC, createdAt DESC) index supports each device's latest-export lookup, including devices not present in the newest 100 global backup records. Then:

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Wait for successful completion and refresh with Ctrl+Shift+R. Both frontend and backend are required. Hosting's pinTag rewrite can keep an older function revision until Hosting is deployed. The assistant publishes this download, not your Firebase deployment.

## Backup health

Backups now has an owner-scoped per-device table above the export history, filtered by the existing device selector:

- Last successful stored configuration export, manual or scheduled.
- Disabled/scheduled/due/overdue/running/unfinished/failed schedule state.
- Next earliest eligible run or retry; this is not a guaranteed exact execution time.
- Latest export's recorded Drive upload state and upload time.
- Failure stage (export, Drive or retention) and last issue.

The status is based on saved records, not a new remote Drive file verification. Copy recorded means a verified upload/link was recorded; a file deleted outside RouterDesk can still have an old saved link. No restore validation or new backup deletion action is introduced.

A failed Drive step keeps the encrypted export and marks its Drive stage failed. A retention failure does not relabel an uploaded copy as a failed upload. Scheduled attempts record their phase/start/finish state; attempts still marked running after ten minutes show unfinished. Schedules use the existing interval and one-hour retry cooldown. First-run overdue status is based on the saved enable time; legacy settings use their saved updated time. The table refreshes when backups load and approximately every minute while Backups is visible. Results are limited to 50 configured devices, matching collector scope.

## Usage quality

Open Data quality within the Total data usage card. It now shows per-interface coverage, first observed and last valid times, and reset/gap counts. Exact duplicate selections are ignored and reported. Multiple selected interfaces on one device produce a review note; a bridge plus other interfaces gets a stronger layer-overlap risk note. These are HEURISTICS, not a claim that topology or double-counting has been proven. Separate genuine WANs can be valid selections. Cascaded routers remain a manual topology consideration.

The collector records reset, rejected long/out-of-order interval, invalid counter and baseline events without inventing bytes. An interval with no measurable delta remains unavailable, not a real zero. Existing recorded usage is retained, but quality event counters begin with this update. Older history cannot prove there were zero resets or gaps. Daily 90-day retention and current usage periods are unchanged.

## Version checking

The header/Settings display frontend/backend release information. Settings includes a version recheck. The owner-authenticated /api/system endpoint reports API level and capabilities, and responses include release/API headers.

On startup and periodic checks, missing/incompatible backend metadata produces an explicit deployment warning. New live endpoints returning Not found are classified as deployment mismatch and pause polling rather than turning all routers into false connection failures. Inventory and setup remain viewable. Recheck deployment resumes eligible checks once compatibility is verified. Different releases with compatible required API features remain allowed. A transient version-check network failure does not revoke a previously verified compatible connection. Normal device request intervals/backoff are preserved.

A new frontend deployed before its matching backend will intentionally show this warning. Deploy the full matching backend and Hosting; do not delete devices, regenerate encryption keys or alter router firewalls for this mismatch.

## Checks

108 automated tests pass cumulatively, including new schedule-state timing, owner-scoped latest-backup results, separate export/Drive/retention outcomes, usage-quality events and overlap heuristics, compatible/missing/transient version responses, and a scheduled Drive failure that preserves its encrypted export. Simulated signed-in DOM checks pass the new backup table/filter, usage warning/details, Settings versions and mismatch banner, plus prior overview/navigation/polling-related flows. Live scheduler, Drive delivery, Firebase index build and actual browser rendering still require checking after deployment. No live provider credentials or device changes were used during development.
