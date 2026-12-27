# Background collector watchdog — 2026.11.21-r4

Merge the complete project into the existing Firebase folder, preserving environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
nvm use 22
npm --prefix functions install
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

This adds routerdeskWatchdog, a separate scheduled function running every two minutes in asia-southeast1. Deploy the entire routerdesk codebase so the new scheduler job is created. No new Firestore indexes are required for this update. Keep background monitoring enabled in Automation. Existing owner authorization checks apply to both collector and watchdog.

Monitoring status on Overview now shows collector state, last successful cycle, nominal next check, watchdog last check and last notification status. Times are Philippine time. Status refreshes every minute while Overview is visible. Missing/stale watchdog status is called out. The next-check timestamp is nominal, not a scheduling guarantee. The existing per-device status/history remains separate.

The collector records a distinct success heartbeat after monitoring samples and background alert reconciliation, before backups and automatic message delivery. Router failures can be successfully collected as offline readings; those do not mean the collector failed. The watchdog allows a five-minute startup grace and warns when there has been no successful monitoring cycle for more than five minutes. A recent success plus a failed latest run is degraded, not immediately an outage. Missing or late collector data is not evidence that routers are offline.

The watchdog sends critical outage and recovery messages directly through enabled Telegram/email channels, independently of the collector outbox and the warning preference. No notification channel is enabled by this update. Accepted channels are tracked so ordinary retry attempts target only failed channels. Failed attempts use bounded backoff, up to five attempts. Recovery messages go only to channels that accepted the outage. Disabling monitoring pauses watchdog notifications without sending a recovery message. No real messages are sent during development.

This is independent of the collector function, not independent of Firebase. It shares Firestore, Cloud Scheduler, project billing/runtime and provider connectivity. A project-wide outage or disabled Scheduler/Firestore can prevent both checks and notifications. External uptime monitoring is needed to cover that failure domain. The dashboard can still flag an old watchdog check when you open it. Exactly-once delivery is not guaranteed if a function stops after provider acceptance but before saving its result.

Validation: 261 backend tests passed. Focused tests cover startup/degraded/late states, independent outage/recovery delivery, deduplication across ordinary cycles, partial-channel retry, pause, leases and owner checks. UI checks cover PHT heartbeat metrics, next-check display, stale watchdog, disabled/older backend states and safe text. Provider calls were mocked; no real outage was induced. Verify routerdeskWatchdog and its scheduler job after deployment.
