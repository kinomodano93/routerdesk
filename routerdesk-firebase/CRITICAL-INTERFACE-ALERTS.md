# Critical interface alerts — 2026.11.19-r11

Extract into the existing Firebase project. Keep environment files and ROUTERDESK_CREDENTIAL_KEY unchanged.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Devices → select router → Critical interface alerts. Select up to 32 WAN/uplink interface names, choose the sustained delay (30–900 seconds, default 120), enable and save. Only the owner can change policies. These are monitoring settings; no RouterOS settings are modified. Alerts are disabled by default.

Enable background monitoring in Automation. Evaluation uses the existing minute collector and interface inventory. No extra router requests or Firestore transactions are added to the five-second traffic loop. Actual alert timing includes sampling and notification delivery delay. A 30-second configured delay still needs a later collector observation and therefore does not guarantee a 30-second notification.

A selected interface that is not running or is administratively disabled generates a critical alert after a sustained delay. Brief drops are ignored; gaps longer than three minutes restart pending evidence. A valid running/enabled reading automatically resolves an active alert. Missing ports, missing status fields, failed reads and unavailable routers do not fabricate outages or recoveries. Rename a port by explicitly updating saved selections. Deselection or disabling the policy clears its conditions during the next collector cycle.

Telegram/email critical notifications, maintenance suppression and recovery delivery use existing settings. No test messages are sent by saving. Saved interface names remain visible even when missing from current inventory. Reload saved settings and interface list refreshes choices and discards unsaved edits. If inventory is empty, wait for a successful collector/live interface reading then reload.

Validation: 245 backend tests passed, including sustained outages, brief drops, unknown readings, gap handling, disabled ports, recovery, deselection, owned-device validation and role permissions. Focused UI checks passed for safe interface labels, missing selections, saving, draft preservation and viewer restrictions. Live device and delivery verification remains after deployment.
