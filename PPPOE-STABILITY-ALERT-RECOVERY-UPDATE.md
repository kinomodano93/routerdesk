# PPPoE stability diagnostics and automatic alert recovery

Replace public/index.html and the complete functions folder in the existing Firebase project. Preserve .env, original credential key, owner allowlist and Hosting targets. Deploy both:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

PPPoE diagnostics: choose a device, subscriber, caller ID if needed, and range. The stability section shows observed disconnects, paired reconnects, reconnects within ten minutes, last disconnect time, observed rate per hour over the selected range, and mean last-known session uptime where available. Three or more disconnects in the selected range are labeled repeated observations. The event table includes both connections and disconnections. New background disconnect observations retain the prior session uptime; old records without it show Not recorded.

Enable Background monitoring and PPPoE collection in Automation to collect observations while the browser is closed. Polling observes changes between successful minute checks; short outages between checks can be missed. Counts are bounded by the latest 200 event batches, and the table shows up to 100 matching events. Partial results are marked. Duplicate events are ignored in summaries. Last-known uptime is not a precise disconnect duration, and no reason is inferred from missing sessions.

Expand Recent router log evidence to fetch recent PPP/RADIUS log messages mentioning the exact selected subscriber. Logs are read on demand from the selected device and remain separate from recorded transitions. Their timestamps are displayed as reported by RouterOS. No generic reason is invented or automatically attached to a historical disconnect. Missing logs or permission failures are shown explicitly. Logs are not collected in a new background job.

Alerts: conditions clear automatically on a fresh successful observation and appear as Auto-resolved with the existing resolution timestamp. Stale or failed observations do not prove recovery. Alert history and acknowledgement remain intact. Recovery notifications use the existing channel settings, outbox and maintenance suppression. Successful scheduled backup recovery is also marked automatic. No timer closes an alert merely because it is old, and no new PPPoE notification thresholds are enabled by this update.

No new indexes, secrets or credentials are required. Automated and simulated UI checks cover parsing, reconnect counting, exact log matching, owner-scoped existing APIs, stale-reading guards, selection resets and recovery display. Verify production collection and notifications after deployment; no real messages were sent during development.
