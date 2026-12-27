# Monitoring status

Copy public/index.html and the complete functions folder into your existing Firebase project. Preserve your .env files, original credential key, owner allowlist, and Hosting targets. Deploy backend and Hosting together:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

For a single Hosting configuration without a target use --only functions:routerdesk,hosting instead. No new Firestore indexes or credentials are needed.

The Overview now includes Monitoring status: collector heartbeat, scheduled start/completion times, per-device last success and consecutive failed polls, and successful saved samples out of 60 completed minutes per device. Missing and failed samples reduce coverage, including periods before monitoring was enabled. This is collection coverage, not a five-second traffic history guarantee or an uptime percentage. Minute samples are collected by the existing scheduled collector. Enable Background monitoring in Automation to build that history; the status feature does not automatically enable jobs.

Collector states distinguish disabled, waiting, running, healthy, stale (heartbeat older than three minutes), and error. Individual devices can fail even while the collector heartbeat is healthy. The details include the oldest retained sample within configured history retention. At most 50 devices are checked, matching the collector limit, and truncated inventories are labeled. A failed history read is shown as unavailable. Coverage is based on online minute samples, not per-interface rate validity.

Status refreshes every five minutes while Overview is visible, with a manual refresh button. It reads only owner-scoped status and projected history fields; it does not contact routers or change polling intervals. Existing live traffic collection continues across RouterDesk pages and hidden tabs, subject to browser suspension. Automated tests cover status classifications, coverage, owner scoping, omitted secrets and dashboard rendering. Production collector behavior must be verified after deploying.
