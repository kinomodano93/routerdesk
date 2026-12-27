# Notification health panel

Replace public/index.html and the complete functions folder in the existing Firebase project. Preserve .env files, original credential key, owner allowlist and Hosting targets. Deploy both backend and Hosting:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

Open Automation > Notifications > Notification health. Each channel shows its saved enabled/configured state, last provider acceptance, last attempt and source (automatic or test), latest error, pending/failed counts and next eligible retry. The queue displays the newest 20 records; counts use the newest 200 with a limit notice when reached. Older records may exist. Health refreshes approximately once a minute while Automation is visible, and has a manual refresh button.

Use Send Telegram test or Send email test to contact only that saved, enabled channel. Test buttons use saved credentials and sender settings; save changes first. Email tests go only to the configured owner. Tests are direct explicit actions, not automatic test retries. Provider acceptance is not an inbox delivery or read receipt. Successful Telegram responses and Resend message IDs are the acceptance evidence. No real messages were sent during development; tests used fake providers.

Automatic outbox attempts now record channel results separately. If Telegram succeeds and email fails, Telegram stays accepted while only email remains pending; existing delivered-channel deduplication, exponential backoff, expiry, maximum attempts and maintenance suppression remain unchanged. Next retry is the earliest eligible time and depends on scheduled jobs; it is not a guaranteed send time. The panel warns when monitoring and scheduled backups are both disabled, since the background collector will not process queued alerts for that workspace.

Historical successes can be inferred from retained completed outbox records, but per-channel attempt details become available as new attempts occur after deployment. The panel does not reveal service credentials, alter notification preferences or contact providers on refresh. Read failures retain the last successful health snapshot with an unavailable warning. No new Firestore indexes, secrets or credentials are required.
