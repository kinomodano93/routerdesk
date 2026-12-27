# Per-device maintenance mode

Copy public/index.html and the complete functions folder into your existing Firebase project. Keep existing .env files, original credential key, owner allowlist and Firebase targets. Deploy backend and Hosting together:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

For one Hosting configuration without a target, use --only functions:routerdesk,hosting instead. No new indexes or credentials are required.

Open Devices, click a router name, and expand Maintenance mode. Choose 30 minutes, 1 hour, 2 hours, 4 hours or 24 hours, optionally add a note, and start. Extend resets the end time from now using the selected duration. End maintenance now restores eligibility on the next collector cycle. Device list and detail badges show the end time; other open dashboards refresh maintenance metadata approximately once a minute while visible.

Traffic, ping, device polling, history, scheduled backups and alert records continue. For that device, server Telegram/email notifications for connection failure, stale data, interface/session availability, ping failure, packet loss and high latency are suppressed during the window, including recovery notices. CPU, memory and backup notifications remain enabled. Existing pending outage notifications are checked at delivery and marked suppressed. An active outage persisting after the end time is eligible for one notification on the next collector check, subject to configured warning/channel settings. Recovery notices for incidents created and resolved entirely in maintenance are not replayed.

Expiration is based on server time and does not depend on a browser or cleanup job. Background monitoring and notification channels must already be configured and enabled in Automation for server alerts. If a notification is already being sent when maintenance begins, it cannot be recalled. User IDs and device scopes are enforced by the existing authenticated API. Tests use simulated providers; no actual Telegram/email messages were sent during verification.
