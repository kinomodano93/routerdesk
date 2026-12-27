# Notification delivery review — 2026.11.19-r3

Replace the supplied files in the current RouterDesk project, preserving .firebaserc, environment files and ROUTERDESK_CREDENTIAL_KEY.

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No dependencies or indexes changed. Deploy both Functions and Hosting because Hosting pins the API revision.

## Live findings

- RouterDesk's configured email provider accepted a live email. A matching real notification to the owner Gmail account was found at 10:15 AM Philippine time on November 19, 2026, in Spam. Earlier backup-recovery notifications were also present in the mailbox's Trash.
- Gmail's Authentication-Results for the recent notification showed SPF, aligned DKIM and DMARC passing. This check does not identify why Gmail classified it as Spam. Mark legitimate RouterDesk messages Not spam to train filtering; this review did not alter mailbox labels or domain DNS.
- Telegram health showed a failed latest attempt and 40 failed delivery records. The prior generic error did not retain Telegram's exact rejection reason, so token/chat/permission failures cannot be distinguished from that stored message alone.

## Update

Telegram errors now distinguish rejected tokens, chat not found, blocked bots, group removal, migrated groups, missing permissions, rate limits, provider outages and transport failures. Email errors distinguish rejected keys, sender verification, permissions, quota/rate limits and provider outages.

Only predefined diagnostic messages and bounded numeric retry delays are stored. Raw provider responses, bot tokens, request URLs containing credentials and API keys are not returned. Notification health and ChatGPT's read-only status tool include the safe failure code after the next attempt.

Explicit notification-test failures now return an actionable HTTP 502 response instead of falling through to a generic server error. The existing independent-channel behavior, Resend idempotency and delivered-channel retry skipping are preserved. Failed notification batches are not automatically resent by this update.

## Live checks still needed

After deployment, open Automation → Notification health and click Send Telegram test. Correct the cause shown by the new message, then confirm receipt in Telegram. The currently connected ChatGPT tools expose notification health but no send-test operation, so no fresh test notification was sent during this review.

Read-only role enforcement and simulated mobile interactions have passed automated checks. Physical phone testing and signing in with a separate verified viewer account still require those devices/accounts and a browser session. This session did not expose a browser-control tool.

Validation: all 208 automated tests passed, plus dashboard interaction checks including source selectors, mobile drawer behavior, permissions, backup controls, schedules and the Philippine header clock.
