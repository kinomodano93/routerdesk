# Backup reliability and mobile review — 2026.11.19-r1

Replace the supplied files in your current RouterDesk project, preserving .firebaserc, environment files and ROUTERDESK_CREDENTIAL_KEY. No dependencies or indexes changed.

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Deploy both because Hosting pins the API revision. The private Site's ChatGPT bridge fix is published separately and does not require this Firebase command.

## Fixes

- The ChatGPT Work bridge now uses the edge runtime's supported manual-redirect mode. Redirects are rejected explicitly; signed requests are never followed to another host.
- Router export cleanup now removes only the uniquely named generated temporary export even when RouterOS omitted its native file ID and a size/read error occurred. Unrelated files remain untouched. File-ready diagnostics distinguish an existing but unfinished export from a missing file.
- Server-side manual and scheduled Drive uploads compare the actual Drive MD5 content checksum, filename and byte size. Retry searches reuse matching copies, including uploads whose link could not previously be recorded. Stored SHA-256 verification remains available through Verify.
- Scheduled Drive/retention retries reuse their saved encrypted export during the current interval. Already recorded Drive copies are reused. The normal interval and one-hour failure backoff remain unchanged; unrelated/manual backups are not included in scheduled retention.
- Mobile backup controls wrap into a compact grid, with full-width device selection and export action. Content controls, source selectors, usage selectors and expandable summaries have 44px minimum touch targets. Tables retain horizontal scrolling. The pinned header and Philippine clock are preserved.

## Verification

Automated checks include the complete manual export, local integrity, Drive copy and remote SHA-256 verification sequence; same-size corrupt uploads; retry deduplication; native-ID-free cleanup failures; scheduled recovery with no browser; and Work redirect rejection. Router/Google responses in those tests are simulated.

Dashboard interaction checks cover navigation, backup actions, sidebar/mobile drawer controls, permissions, merged cards and the Philippine clock. Physical phone layout and scrolling were not visually tested because this session did not expose a browser-control tool.

After deploying, use Backups to create one export, choose Verify, save it to Drive, and Verify again. Confirm local and Drive statuses both say verified. Enable scheduled backups in Automation, close the dashboard, and inspect the last scheduled success at the next due time. This review does not change schedules or send test notifications automatically.

## Live review findings — November 19, 2026 (Philippine time)

After publishing the Work bridge fix, live read access succeeded. Both configured routers had recent background samples and scheduled encrypted exports. Recent scheduled Drive copies for both routers failed with HTTP 403. One earlier export already had a successful local integrity check.

A new RB5009 export was created successfully at 8:21 AM PHT (17,523 bytes), with no temporary-file cleanup warning. This confirms live export creation; it does not establish a successful Drive transfer or a complete scheduled backup cycle. Those remain blocked by the deployed Drive 403 and the absence of Drive-save/verify operations in the currently connected Work tools.

The update distinguishes disabled Google Drive API, missing authorization scope, storage quota and rate-limit errors when Google supplies a recognized reason. The generic 403 previously stored in your records does not identify which cause applies. Check https://console.cloud.google.com/apis/library/drive.googleapis.com?project=swiftstream-portal and reconnect Drive in Automation if needed. Cloud project API enablement and account consent require your project access. No notifications or schedule settings were changed during this review.
