# PPPoE account connection details — release 2026.11.22-r1

PPPoE Accounts now brings the existing live session data beside each saved account:

- Account status remains Enabled/Disabled.
- Connection status shows Connected, Disconnected, or Unknown when readings are missing, failed or stale.
- Assigned session IPs and uptime appear separately from configured address overrides.
- Download/upload rates use the existing per-session measurements and bandwidth units.

Matching uses the selected router's device ID and the exact PPP username. Accounts on another forwarded port cannot supply connection data. Multiple active sessions show their individual IPs and uptimes; rates are aggregated only when every session has a fresh, independent measured interface. Missing, stale, ambiguous or failed traffic readings show an em dash rather than a fabricated zero. A disabled account can still show Connected until its existing session ends.

This reuses the existing resource/session/interface polling; no second polling stream, new router commands or API endpoints are added. Table updates preserve the account editor and its drafts. Account actions, viewer restrictions, pagination, rate limits and idle lock remain in force. No disconnect control is added by this update.

Extract the update over the existing routerdesk-firebase folder, preserving environment files and the original credential key, then deploy:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No new dependencies or indexes. Validation: 315 backend tests and Accounts DOM checks covering safe connection columns, existing forms/actions, pagination, permissions and router switching. Live physical-device verification requires the deployed environment.
