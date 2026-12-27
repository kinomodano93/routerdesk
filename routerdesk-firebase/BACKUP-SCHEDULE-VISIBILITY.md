# Scheduled backup visibility — 2026.11.19-r2

Replace the supplied files in your current RouterDesk project. Preserve .firebaserc, environment files and ROUTERDESK_CREDENTIAL_KEY. No new dependencies or Firestore indexes are required.

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Deploy Functions and Hosting together because Hosting pins the API revision.

## Backups → Scheduled backups

A responsive per-device status panel shows:

- Next eligible run in Philippine time (Asia/Manila), with a live countdown.
- Last successful scheduled run, kept separate from manual exports and manual Drive saves.
- Last attempt and last completion timestamp.
- Current stage while running, or last recorded stage after completion/failure.
- Waiting reason: disabled, configured interval, one-hour retry backoff, already running, unfinished prior attempt, or eligible and awaiting the scheduled worker.
- Last recorded issue, without hiding a previous successful snapshot if refresh fails.

The device selector also filters this panel; device details show only the selected router. Status refreshes once per minute while the Backups page is visible, without overlapping requests. Countdown updates do not fetch the router. Background timing, retry policy, retention, notifications and live monitoring are unchanged. The next time is the earliest eligibility time, not a guaranteed start: Cloud Scheduler runs approximately every minute.

ChatGPT's existing read-only RouterDesk status tool also exposes backup schedules, collector heartbeat and notification-channel acceptance metadata after this backend update is deployed. It does not return credentials or send notifications. Provider acceptance does not prove a message reached an inbox or was read.

## Live findings

On November 19, 2026, both CCR2116 and RB5009 had successful scheduled Drive uploads at about 9:05 AM Philippine time, with no recorded upload error. These are scheduled records, separate from the earlier manual Drive copy. No backup or notification was triggered during this check.

## Verification limits

Automated coverage includes waiting/eligibility states, retry windows, countdown expiry, Philippine midnight date conversion, workspace isolation, safe Work metadata, device filtering, refresh exclusion and retained error snapshots. Existing dashboard interaction checks also pass. Real-phone visual testing, a live login using a separate viewer account, and actual Telegram/email receipt still require those devices/accounts; no browser-control tool was available in this session.
