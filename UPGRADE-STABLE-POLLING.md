# Stable traffic polling and sample preservation

This release fixes polling/data collection defects rather than drawing fake values through gaps.

## Deploy

Copy public/index.html and ALL source/package files in functions/ over your existing Firebase project. Keep .env, Firebase config/target, owner allowlist, Work public key and the ORIGINAL ROUTERDESK_CREDENTIAL_KEY. No new package dependency or database index is needed for the current Automation installation.

From your existing project root deploy both backend and Hosting:

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Wait for successful completion, then Ctrl+Shift+R. Both are required: the backend reduces interface response payloads, and the frontend contains the scheduler/sample fixes. Your Hosting rewrite uses pinTag:true, so a functions-only deploy may leave the website pointing at an older revision. Do not change the credential key or delete devices.

## Changes

- Each device/channel now schedules its next request after the previous request completes. Fast traffic checks aim for start-to-start five seconds; an eight-second request restarts after a short 250ms minimum delay instead of waiting for a missed global tick. Requests do not overlap within a channel.
- Failed requests retry with increasing bounded delays; a disconnected router does not receive every kind of request every five seconds indefinitely. Traffic retries back off to 30 seconds, session retries to 40 seconds and resource retries to 60 seconds. Success restores the normal cadence.
- Normal intervals: traffic 5 seconds, PPPoE sessions 10 seconds and resources 15 seconds. Ping remains its separate loop. Resource freshness uses 30 seconds to accommodate this interval.
- Traffic requests ask RouterOS only for name/type/running/disabled/rx-byte/tx-byte, rather than every interface property. The compatibility/background interface read uses the same reduced property list.
- A failed traffic read clears its current rate but RETAINS last successful byte counters. Recovery within 30 seconds calculates a real elapsed-time average immediately, instead of discarding that sample and waiting for another successful read. Longer gaps/counter resets still establish a new baseline.
- Duplicate/out-of-order traffic timestamps do not replace newer samples. Freshness uses the browser receipt timestamp, separately from server sample time used for rate calculation.
- An unavailable update cannot erase a valid rate already recorded in the same five-second chart bucket. Errors do not write fabricated zero-rate history points.
- The traffic card shows requests in flight, age of the latest success, longest recent response and retry/backoff counts. Hover/status text shows the measured counter interval. The overview summary clearly labels partial totals.
- Polling timers stop for removed devices, edited connection objects and sign-out. Hidden tabs pause new requests; returning to the tab triggers eligible checks immediately without overlapping pending requests. Background monitoring remains the source of unattended database history.

All prior backup, navigation, Gbps formatting, PPPoE diagnostics, Work integration and automation features are included in the complete package. Five-second values remain browser live history, not Firestore writes; background minute/hourly collection is unchanged.

## Verification

96 automated tests pass. New deterministic tests cover eight-second request timing/non-overlap, failed-read backoff/recovery, hidden/inactive loop behavior, counter-baseline preservation, out-of-order rejection and prevention of valid-sample overwrite. Existing isolation/backup/Work/monitoring tests and simulated UI checks pass. These are simulated checks: real RouterOS/VPN latency still needs verifying after deployment. Missing readings from genuine outages are intentionally left as gaps.

After deployment watch the new traffic polling status for two minutes. A rising Last success age with increasing retries points to failed or slow requests; a steady recent success with no line points to rendering/history handling. This status avoids guessing from the graph alone. Do not post credentials or bearer tokens when sharing the status text.
