# Backup visibility, API usage and mobile checks — 2026.11.22-r3

## Backup visibility

Devices → select router → Health now includes the latest backup's recorded local integrity result and verification time, recorded Drive verification result, latest export copy state, and last successful Drive upload recorded among that device's latest 100 snapshots. Older exports are labeled outdated relative to the backup interval. Missing and failed states stay explicit. The existing View backups link selects the device for investigation.

These are saved results, not a new verification run. A previously verified Drive file may have changed since the recorded check. Provider messages, file contents and credentials are excluded from the health endpoint. Bounded searches are labeled; no timestamp is invented for legacy uploads without a saved upload time.

## API usage visibility

Owner only: Team access → API usage → Refresh usage. Shows each observed account's current reserved allowance, reported admitted requests, category limits, recent reported request totals and observed throttle events.

Reported admitted requests count requests that passed the limiter, regardless of the action's eventual success or authorization outcome. They are a LOWER BOUND, not an exact total: telemetry/read checkpoints are persisted every ten admitted requests and when a lease is exhausted. Unfinished leases or reporting failures can leave requests unreported. Reserved allowance includes unused leases; it is not actual request usage. Strict one-request leases for writes/account/export actions are checkpointed individually.

Usage checkpoints are monotonic, transactional and sharded per reservation to prevent concurrent checkpoints moving backwards. They add bounded database writes; reporting failures do not weaken quota enforcement or fail an otherwise admitted request. Throttle observations are saved at most once per server instance/category/minute, not once per rejection; None observed is not proof that no rejection happened.

The report covers the current and previous 14 minute windows. Source caps are labeled partial. Metadata is private to the workspace owner, and operator/viewer API requests are denied. Counters/checkpoints are marked for expiry after two hours and removed by the daily retention job; history older than 15 windows is excluded from this report. Scheduled monitoring and signed Work tools are outside dashboard usage.

## Mobile verification

Completed: simulated mobile interaction checks for navigation open/close, Google popup fallback and redirect result handling, viewer authorization, idle lock, account forms and disconnect confirmation. Touch-control sizing and confirmation width have been improved. No real phone or real Google login was controlled by these tests. Actual iPhone/Android browser and visual layout testing remain PENDING.

After deployment, on a phone:

1. Open https://swiftstream-portal-routerdesk.web.app/ directly in Safari or Chrome. Sign in with your own invited account. If the popup is blank, try full-page sign-in. Confirm the displayed role.
2. Open and close the navigation; check the pinned header and horizontally scrollable tables. Open account forms and Cancel without saving. Open a disconnect selection, inspect the confirmation and Cancel without disconnecting a real subscriber.
3. Use header Lock, then Unlock with Google. Verify the same-account flow. Confirm a cancelled Google verification leaves the dashboard locked.
4. As owner, review API usage and backup status. As viewer, confirm Team access is unavailable and account mutation controls are hidden.

Report any phone/browser-specific error; do not share passwords or tokens.

## Deploy

Extract over the existing routerdesk-firebase folder. Preserve environment files and the original credential key. Deploy together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No new dependencies or indexes are required. Validation: 321 backend tests and focused DOM interaction checks. This update does not add MFA, alter account expiry, change rate-limit values, or perform live backup verification/disconnections on deployment.
