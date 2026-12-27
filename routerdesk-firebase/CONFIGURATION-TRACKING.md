# Automatic configuration change tracking — 2026.11.19-r7

Extract this patch into your existing RouterDesk Firebase project. Keep environment files and the original ROUTERDESK_CREDENTIAL_KEY unchanged.

Deploy both Functions and Hosting:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Workspace tools → Configuration changes and select a router. Each new manual or scheduled RouterDesk configuration export is compared to the previous retained export for that router. The first export establishes a baseline. Existing exports remain available for manual comparison; they are not retroactively tracked. Binary device backups cannot be compared.

Automatic history shows the latest ten retained exports, the detection time in Philippine time, and added/removed line counts. View comparison displays a redacted ordered line diff. A changed setting appears as removed and added lines. The detection time is an export time, not an audit of who changed the router or when. Comments are ignored; sensitive lines and values are redacted, so secret-only changes may not appear. No raw configuration lines are stored in tracking metadata or notifications.

Owners can enable change notifications on this page. Telegram/email channels and credentials must already be saved in Automation. The existing background worker delivers notifications containing only counts. This option does not enable warning notifications for unrelated incidents. Turning it off cancels queued configuration-change notifications when the worker next runs. No test messages are sent by saving settings.

A comparison failure preserves the successful encrypted backup and marks comparison unavailable. Retention removes history with its backup; a comparison link may become unavailable after the older export is deleted. Export creation and retention behavior are otherwise unchanged. No router settings are applied.

Validation includes automatic baseline/change/unchanged states, integrity failures, secret redaction, idempotent queue creation, settings preservation, role restrictions and DOM controls. Live device exports and notification delivery were not triggered during development.
