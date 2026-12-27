# Device availability history

Replace public/index.html and the complete functions folder in the existing Firebase project. Preserve .env, original credential key, owner allowlist and Hosting target mappings. Deploy both:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

Open Devices > click a router name > Availability. Choose Last 24 hours or Last 7 days. The tab shows observed uptime, data coverage, offline minutes, maintenance minutes, unknown minutes, a colored timeline, daily totals by Asia/Manila date, and observed outage periods. Ranges are rolling windows aligned to completed minutes, so first/last dates in the daily table can be partial.

Observed uptime is online minutes divided by online plus offline minutes. Maintenance and unknown periods are excluded; no eligible samples gives N/A rather than 0% or 100%. Coverage includes successfully recorded online, failed-check and maintenance observations as a proportion of the selected window. A missing collector sample remains unknown. Offline means a recorded RouterOS REST reachability failure; it can include account, firewall or transport failures and does not prove the device lost power.

Outages are runs of consecutive failed-check minute slots. Durations are estimates at minute resolution. Missing samples and maintenance split runs, and recovery is confirmed only by an adjacent online observation. Range/gap boundary starts are labeled uncertain. The newest 100 outage periods are shown when the result is large.

Enable Background monitoring in Automation to build history. The collector now stores compact minute-state maps in the existing rdHourly records, retained by their existing 90-day lifecycle. Reads use those compact maps instead of repeatedly fetching full minute histories. Available legacy minute samples are read once and cached into hourly maps on the first applicable request; traffic/counter/PPPoE aggregates are preserved. Samples already expired or never recorded remain unknown. Older records lacking maintenance flags cannot be retroactively labeled reliably; the report warns about missing historical maintenance labels. New collected checks record the maintenance state known to the collector.

The first historical conversion can take longer than later reads. Availability refresh is cached for five minutes with a manual refresh button. This adds no router polls and uses existing hour/minute time indexes, scheduled collector and cleanup jobs; no new indexes or credentials are required. Cache write failures are reported without discarding readable historical data. Existing activity-retention indexes from earlier updates remain unchanged.

Automated tests cover gaps, maintenance-only/observed intervals, recovery boundaries, Manila dates, compact storage, legacy conversion, owner scoping and retention of history after raw minute data expires. Simulated UI checks cover timeline/metrics, ranges, cached reads and stale-device response rejection. Production collection must be verified after deployment.
