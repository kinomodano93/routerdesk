# Automatic configuration checks — release 2026.11.21-r11

Open Configuration changes, select a router, then use Automatic configuration checks.

- Owner: enable automatic checks and choose an interval of 6–168 hours. Disabled by default.
- Owner or operator: Check now captures a current encrypted .rsc export, compares it with the previous saved export, and opens the comparison when both exports remain available.
- Refresh status shows the last successful check, result, next eligible check and failures. A check is limited to one attempt per device per minute; concurrent checks are prevented by a transactional lease.

The existing background worker runs these checks even when the dashboard is closed. They do not require live traffic monitoring, scheduled backups or Google Drive. The first 50 configured devices are eligible. Each minute processes up to four due devices, two at a time; remaining devices follow in later cycles. Automatic checks pause during maintenance. Explicit Check now still exports during maintenance.

The first export establishes a baseline. Later exports detect visible differences between capture times, not the exact time or person that edited the router. Export comments are ignored. Ordered comparisons preserve rule-order changes. Sensitive lines are redacted, so secret-only changes may not appear. Binary .backup files cannot be compared.

Enable Notify enabled Telegram/email channels when configuration changes to use the existing saved Automation channels. Notifications contain added/removed counts, never configuration text. Saving settings does not create an export or send a message. Maintenance suppresses configuration-change notifications. Delivery requires the background worker and configured provider credentials.

Exports remain encrypted with the original credential key. Automatic and manual Check now snapshots keep the latest ten check-only copies per device. Pruning preserves manual backup exports, scheduled-backup exports, and every Drive-linked copy; it never deletes these copies from Drive. Existing manual/scheduled exports continue to participate in comparison history. A fresh successful export can be reused by an automatic check to avoid a duplicate export in the same cycle. Older history comparisons may become unavailable after their underlying snapshot is pruned.

Failure status is shown on the selected device. Automatic failures retry after one hour; manual retries are available after one minute. This update does not create a new outage alert when an export fails.

## Install

Extract the update over the existing routerdesk-firebase folder, preserving environment files and ROUTERDESK_CREDENTIAL_KEY. Deploy Functions and Hosting together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No dependency changes or new Firestore indexes are required. Existing backup indexes must already be deployed. The scheduled routerdeskMonitor function must be deployed for unattended checks.

Validated with backend tests covering real mocked export capture, encrypted baselines, comparisons, notification outbox, retention, scheduling, concurrency and access control; DOM checks cover controls, error feedback, safe text, operator restrictions and late responses. Physical-device and mobile-browser verification require your deployed environment.
