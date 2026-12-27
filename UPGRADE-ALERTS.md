# Functional device alerts

This update includes `public/index.html` and `functions/service.mjs`. Back up both existing files outside `public/`, then replace only these two files in your existing RouterDesk Firebase folder. Keep firebase.json, functions/index.mjs, .env files, owner email, and encryption key unchanged.

Deploy the backend first, then Hosting:

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

The new frontend loads alert history from the new API, so deploy the function before the website. No Firestore rule deployment or new secret is required. Refresh the site afterward and open `/alerts`.

## Behavior

- CPU warning >=80%, critical >=95%.
- Memory warning >=85%, critical >=95%.
- API failures warn on the first failed poll and become critical after three consecutive failures.
- Stale data warns after 15 seconds without a successful device update.
- Interface, PPPoE session, and PPPoE traffic-read failures warn independently.
- Ping warnings use the currently selected ping router/target while ping checks run: average RTT >=100 ms (critical >=250 ms), or any packet loss (critical >=50%). Failed ping checks are separate from actual packet loss.
- A new incident is created only when a condition first appears. It is updated rather than duplicated on subsequent observations.
- Recovery requires a fresh successful observation. Unknown/stale CPU readings do not falsely resolve an incident. Removed-device incidents resolve once the device is absent from the loaded workspace.
- First-seen, last-observed, severity and resolution timestamps are shown. Acknowledge marks an incident reviewed; it does not resolve an ongoing condition. A recurrence after recovery is a new unacknowledged incident.
- Filter by device, active/resolved/unacknowledged status, severity, or search text. Device identity includes hostname and remote port.
- Overview counts and recent alerts derive from the same incident records.

Firebase stores the most recent 200 displayed incident records under the signed-in account's `routerdeskUsers/{uid}/alerts`. Monitoring writes new incidents or state/severity transitions; it does not write every telemetry sample. Acknowledgement is a dedicated owner-scoped operation and is preserved by monitoring sync. Storage failures are visible and retried.

Alerts are evaluated from browser polling while the tab is visible. This is not an always-on background service and does not send email, SMS, Telegram, or other external notifications. Ping monitoring currently runs on Overview and Ping / latency, not on every device simultaneously. Historical alerts reflect the last known observation when a metric is not currently monitored.

## Verify

Open `/alerts`, check filtering, and acknowledge an existing active incident if one exists. Refresh to verify acknowledgement persists. A known issue should resolve only after a fresh healthy reading. Do not intentionally interrupt production networking just to create an alert.
