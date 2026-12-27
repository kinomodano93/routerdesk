# Traffic continuity and history isolation

Copy public/index.html and the functions folder into your existing Firebase project, preserving .env files, the original credential key and Hosting target mapping. Deploy backend and Hosting together:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

For a single Hosting configuration without a target use functions:routerdesk,hosting instead.

History reads now project only time and interface fields, excluding unrelated PPPoE and monitoring payloads. The dashboard loads history for one device at a time, cancels obsolete range requests, and stops archive loading when returning to Live. Live polling retains its existing intervals and no-overlap behavior.

A transient failed traffic poll keeps the last measured rate visible for up to 30 seconds from the last successful response, marked as a retained reading during retries. It does not update the last-success timestamp. Data then becomes unavailable until the next valid measurement. The original byte-counter baseline is preserved for recovery, and true missing periods remain unavailable.

Automated tests cover expired retained readings, baseline recovery, polling cadence/no overlap, saved history and dashboard interactions. Router/VPN latency and live production behavior must be verified after deployment. No new Firestore indexes are required.
