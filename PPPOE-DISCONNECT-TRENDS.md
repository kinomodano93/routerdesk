# PPPoE disconnect trends — 2026.11.19-r4

Copy the supplied files into the current RouterDesk Firebase project. Preserve .firebaserc, environment files and ROUTERDESK_CREDENTIAL_KEY.

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Deploy Functions and Hosting together because Hosting pins the API revision. No new dependencies, Firestore indexes, schedules or collection jobs are required.

## Where to find it

Open **Workspace tools → PPPoE trends** (/pppoe-trends).

- Choose all routers or one router, and the last 24 hours or 7 days.
- View observed disconnect count, affected subscriber/device/caller pairs, rapid reconnects and a disconnect timeline.
- The timeline uses one-hour buckets for 24 hours, or six-hour buckets for 7 days. Hover a bar for Philippine timestamps and counts. Edge buckets may cover partial intervals.
- Filter the ranked list by username. The filter applies to the ranking, not the device-wide timeline or cluster totals.
- Rankings sort by disconnect count, then rapid reconnect count. Up to 500 matching rows are returned, paginated locally with 20 rows per page. CSV exports the returned ranking and protects spreadsheet formula prefixes.
- Open **7-day diagnostics** on a subscriber row for existing per-user traffic graphs and disconnect history.
- Five-minute clusters highlight at least five distinct router/username/caller pairs with observed disconnects in the same bucket. At most the 20 strongest clusters are shown. Correlation does not establish a shared failure cause.
- Times are displayed in Asia/Manila (PHT).

## Interpretation and limits

This is read-only analysis of existing rdEvents records; it does not contact routers or change five-second live polling. Background PPPoE collection must be enabled to build history. Collection samples are approximately one minute apart, so brief transitions, gaps and initial baselines can be missed. Planned/manual disconnects are included; counts do not prove faults or identify their cause. Rapid reconnect means an observed connected event within ten minutes following an observed disconnect for that subscriber/device/caller pair.

Each request reads up to 50 routers, 600 event batches per router, 3,000 total batches and 25,000 events. Aggregation is bounded to 5,000 subscriber pairs. Scan/aggregation limits and unavailable history mark the report partial. Source details identify stale collection snapshots and read limits. Absence of a read-limit warning does not prove complete historical coverage. Empty results mean no disconnects were observed in the scanned records, not guaranteed fault-free service.

Report refreshes occur on entering the page, filter changes or explicit refresh. A matching report is reused for up to one minute. Pagination and CSV export do not requery Firestore. Obsolete requests cannot overwrite a different filter or page. Failed refreshes retain and label the previous successful snapshot for the same filters.

Viewer and operator roles may read trends; authorization and workspace scoping are enforced by the backend. No device credentials or raw configurations are returned.

Validation: 214 automated tests passed, plus simulated dashboard checks for the route, 20-row pagination, safe subscriber rendering, Philippine timestamps, partial reports, subscriber drilldown, caching and stale-response rejection. Real-device visual verification was unavailable.
