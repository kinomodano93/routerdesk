# Compact ping card and recorded total data usage

## Deploy

Back up your existing project folder. Copy public/index.html, ALL source/package files inside functions/ and firestore.indexes.json from this archive over the matching files. Keep your .env, Firebase configuration/target, owner allowlist, original ROUTERDESK_CREDENTIAL_KEY and Work public key. No new package is required.

From the existing project root:

```bash
firebase deploy --only firestore --project swiftstream-portal
```

Wait for indexes to finish building in the NAMED Firestore database routerdesk. The new rdUsageDays expiresAt collection-group index is used by retention cleanup. Then deploy the updated collector, API, retention job and website together:

```bash
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Wait for success, then refresh with Ctrl+Shift+R. Hosting uses a pinned function revision, so deploying functions alone can leave Hosting using old code. The assistant publishes this archive, not your Firebase deployment.

## Cards

Live ping is now a compact card on the left, beside Total data usage on the right. They stack on smaller screens and refresh independently. Usage shows received (RX), sent (TX) and combined data with decimal KB/MB/GB/TB units, not Mbps/Gbps. Periods are Today, Last 7 calendar days including today, and This month, all using Asia/Manila boundaries. It covers checked interfaces across ALL configured devices, independent of the traffic device dropdown.

Use Choose interfaces to open the existing Network Traffic selector for all devices. Select WAN interfaces once. Duplicate identical selections are deduplicated; selecting WAN and LAN, multiple layers of the same route, or cascaded routers can count the same bytes twice. This measures observed interface traffic, not an ISP billing meter or end-user-only consumption.

## Recording

Enable background monitoring in Automation and Save. Daily byte collection STARTS AFTER this backend deployment. Allow two successful background samples, approximately a minute apart. The app cannot reconstruct exact historical consumption from old hourly Mbps averages or invent data for periods before collection. With no valid observed deltas it shows unavailable, not zero. A valid observed zero remains zero.

The server calculates actual counter changes, validates monotonic non-negative safe byte counters, and adds them to per-device rdUsageDays documents in the same transaction/cycle guard as monitoring history. Duplicate schedule events cannot add the same usage twice. Counter resets, missing counters and intervals longer than three minutes are not counted; totals show known recorded usage and coverage. At midnight, a crossing interval's bytes are apportioned by elapsed time because individual packet times are unavailable; its two parts sum to the exact observed delta.

Daily aggregates are retained for 90 days and removed by the existing daily cleanup job. They add one aggregate read/write per observed device/cycle, or two when a sample crosses midnight. Current usage display reads at most 32 daily records per selected device, up to 50 devices; source selection is limited by existing workspace settings. Today refreshes each minute while Overview is visible, week/month each five minutes, with manual refresh available. The browser's five-second live traffic points are not saved by this card.

The card reports selected/recorded interface counts, recorded time coverage and last sample time. Missing devices, late activation, collection gaps or disabled monitoring result in a partial recorded total rather than a claimed complete daily total. Enabling now cannot fill earlier parts of today. Newly enabled sources can have little or no historical coverage. Changing interface selections recomputes the total from records collected for those names.

## Verification

101 automated tests pass, including byte deltas, reset/gap rejection, Manila midnight/month boundaries, transaction-cycle idempotence, exact-selection deduplication, device/owner isolation and unavailable versus observed zero. Simulated signed-in UI checks pass the two-card layout, period switching, GB/TB formatting and prior flows. Live collection and visual appearance still need checking after deployment. Previous stable polling, Gbps formatting, navigation/backups, PPPoE diagnostics, automation and ChatGPT Work are included in this complete archive.
