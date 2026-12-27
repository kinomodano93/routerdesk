# Alert policies workspace page — 2026.11.21-r2

Use the complete routerdesk-firebase.zip if earlier patches may be missing. Merge project contents into the existing Firebase folder; preserve environment files and ROUTERDESK_CREDENTIAL_KEY. This patch requires existing temperature/disk/session-drop/critical-interface modules from prior updates.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Workspace tools → Alert policies (/alert-policies). The existing device-group filter scopes the inventory; a device selector and enabled/disabled filter narrow policy rows. Pagination shows 20 policies per page. Up to 500 owned devices are read. Inventory uses saved settings only; no router requests are made by opening this page. A background-monitoring notice explains whether unattended collection is enabled.

Temperature, disk, PPPoE session drop and critical-interface policies show their saved thresholds/interface selections and enabled state. Owners can Edit; operators/viewers can View read-only. Saves go through the same validated per-device endpoints as device details, and update one policy on one device. No bulk updates or router configuration changes occur. Device detail editors reload saved settings after a workspace-page save. Existing monitoring delays, recovery rules, maintenance suppression and notification channels are unchanged.

The critical-interface picker hides PPPoE server session interfaces but preserves saved selections. Unknown/missing interface choices can be explicitly removed. Policy editor data loads with device/page checks so late responses cannot replace a different view. Changing device/group/status or reloading discards an open unsaved editor. Live polling renders do not replace an open policy draft.

Invalid saved policies are reported individually without hiding other policies or returning credentials. If an invalid setting cannot be loaded by its existing endpoint, it is shown as unavailable rather than silently replaced.

Validation: 256 backend tests passed. Focused DOM tests cover list, 20-row pagination, status filters, safe labels, shared save endpoints, session-interface exclusion, read-only access and late-response rejection. No live policies were changed during development. Verify the deployed page with your own account after deployment.
