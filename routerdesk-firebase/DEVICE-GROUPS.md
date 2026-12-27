# Device groups — 2026.11.19-r5

Copy the supplied files into your current RouterDesk project. Preserve .firebaserc, environment files and ROUTERDESK_CREDENTIAL_KEY.

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Deploy Functions and Hosting together because Hosting pins the API revision. No dependencies, indexes or background collection changes are required.

## Use groups

The Site / group selector appears on Overview, Devices, PPPoE sessions, Alerts, Health reports and PPPoE trends.

- Existing devices use their saved location as the default group, without a database migration.
- Open Devices → Manage device groups as the owner. Select up to 50 routers, enter a site/area name, then Assign selected.
- Ungroup selected sets an explicit empty group, even if the device has a location. Use location defaults restores automatic grouping from its location.
- Each router belongs to one group. Group names are matched without case differences. A group exists while devices belong to it; empty group definitions are not stored separately.
- Membership is stored in Firestore and shared across workspace accounts. Refresh other already-open workspace sessions to reload membership changes.
- Viewers and operators can filter; only the owner can assign or reset membership. Changes are logged as a settings activity.

## Scope and behavior

Group filters narrow the device inventory, live/historical interface traffic, interface picker, active PPPoE counts/session lists, saved usage totals, alert list, daily health reports and PPPoE disconnect trends. The separate device selector further narrows the selected group. Reports/usage/trends validate group scope on the server within the authenticated workspace.

All routers continue polling in the background; filtering never changes the collector, polling cadence or traffic counter baselines. Traffic samples already recorded remain available when switching groups. Editing interface checkboxes in one group preserves selections in other groups. Owners still manage the full inventory in the group membership checklist.

The sidebar alert badge remains fleet-wide so alerts in other groups are not hidden. Alert list totals follow the selected group. Background Monitoring status also remains explicitly fleet-wide. Individual device detail URLs remain device scoped regardless of the previously selected group. Backups, Automation and other pages retain their existing selectors; the group bar is hidden there.

Groups use current membership for historical views, not membership at the time measurements were recorded. Alerts for removed/old endpoints remain available under All groups. Assignment does not modify locations, endpoints, credentials, history or existing interface settings. The new client rejects group-scoped usage/report/trend results from an older backend that ignores group filters instead of displaying all-device data under a group label.

Validation: all 219 automated tests passed, plus simulated dashboard interaction checks covering location defaults, filtering, same-host/different-port isolation, hidden interface selections, history/polling preservation, group form draft preservation, owner assignment and viewer restrictions. Real-device visual verification was unavailable.
