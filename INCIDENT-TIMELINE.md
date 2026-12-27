# Incident timeline — 2026.11.21-r5

Merge the complete updated project into your existing Firebase folder. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
nvm use 22
npm --prefix functions install
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Workspace tools → Incident timeline (/incident-timeline). It reads saved Firestore records only and adds no router polling. Owners, operators and viewers can view and export. There are no mutation controls.

The device-group filter scopes the page. Choose a device, inclusive Philippine date range (up to 31 days), event type and incident status, then Load / refresh timeline. The default is the last seven Philippine calendar days. Active/resolved filters apply to incidents and therefore exclude reboot/maintenance observations. Pagination shows 20 loaded events per page. Expand an event for details and exact linked delivery records. CSV exports all loaded filtered results, not only the visible page, using existing formula-safe CSV escaping.

Sources include saved alerts (incident and recovery observations), per-device reboot history and maintenance activities/saved windows. Planned maintenance windows overlapping the range may begin before the selected start date. Planned ends and estimated boot times are labeled; maintenance activities are not inferred to cause nearby incidents. Resolved duration is the difference between saved first-observed and recovery timestamps, not an exact physical outage duration. Open incidents have unknown continuous duration. Severity reflects the latest saved alert value; it is not a full severity-change audit.

Delivery records are linked only by stored alert IDs or the deterministic reboot delivery reference. Manual test history and unreferenced nearby messages are not attached. Records show the latest outbox status and recorded retry/failure count, not a complete per-attempt transcript. Provider acceptance does not prove inbox delivery. Missing records, old/expired data, and periods without measurements remain unknown. No mock events are added.

This first version is bounded: up to 500 inventory devices are inspected for group selection, the timeline reads at most 50 selected devices, 500 recent alert records, 500 recent delivery records, 500 recent activity records and 50 reboot records per selected device. Display/export is capped at 1,000 matching events, with up to 20 linked delivery records per incident. Limits are called out as partial history. Old alerts or delivery records beyond source bounds may be absent even in a narrow date range. Deleted-device histories that cannot be matched to current owned inventory are excluded. No new indexes are required beyond the existing project indexes.

Validation: 264 backend tests passed. Focused checks cover Philippine range validation, group/device/port scoping, secret-free output, exact-reference delivery linkage, observed duration, reboot estimates, maintenance overlap and read-only permissions. DOM checks cover 20-row pagination, safe labels/details, partial-history notice, filtered CSV and ignoring late responses after navigation. Live verification remains after deployment.
