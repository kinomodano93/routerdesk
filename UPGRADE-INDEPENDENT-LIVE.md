# Independent live Network Overview

The browser previously waited for all routers before recording traffic, and each router poll bundled interfaces with CPU, PPPoE and hardware. The new foreground endpoints separate traffic, sessions and resources, with one in-flight guard per device/channel. Ping remains independent. A slow device or resource/session request no longer stops the next eligible traffic request on healthy routers. Resource failure no longer clears successful traffic readings; PPPoE uses its own session timestamp.

Copy ALL functions/ source/package files and public/index.html over your existing project. Keep .env, Firebase target/config, owner allowlist, Work public key and original ROUTERDESK_CREDENTIAL_KEY. No dependency or Firestore index change is needed for an existing Automation installation.

Deploy the backend FIRST:

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. Backend deployment is REQUIRED: the frontend now calls /api/traffic, /api/sessions and /api/resources. Deploying HTML alone against the old backend results in Not found errors. /api/poll remains supported for background monitoring and compatibility.

While visible, each device/channel is offered a check every five seconds, without overlapping requests in the same channel. A slow request reduces that channel's actual sample frequency, not all channels. The SVG time axis advances every second on Overview even while requests are pending. Byte-counter deltas use actual elapsed time, never fabricated values to fill outages. Resets/gaps over 30 seconds require a new baseline.

Only traffic responses record chart history, coalesced into at most one point per five-second bucket so routers completing near each other do not inflate the sample count. Missing selected interfaces produce a clearly labeled partial sum of reporting interfaces, including coverage in hover text; no reporting interfaces means unavailable, not zero. Statistics use reported data and can include partial totals, so check coverage before comparing complete network totals.

Foreground requests can create more credential-document reads than one bundled poll. They do not persist five-second measurements. Persistent minute/hourly history still requires background monitoring. The visible dashboard still pauses new requests when hidden; unattended collection continues only when background monitoring is enabled. Backup, sidebar, diagnostics, overview PPPoE card and ChatGPT Work features remain included in this complete update.

91 automated tests pass. New tests verify endpoint isolation, owner scoping, slow-router independence, preservation of traffic after resource failure and honest partial/unavailable totals. Simulated UI checks for existing overview/navigation/sidebar/diagnostics/backups pass. Actual router latency and visual continuity still need verification after deployment.
