# Collapsible sidebar and working PPPoE diagnostics

## Install

Copy public/index.html and all source/package files inside functions/ into your existing Firebase project. Keep .env, Firebase target/config, owner allowlist, the original ROUTERDESK_CREDENTIAL_KEY and existing Work connection settings. No additional dependencies or Firestore indexes are required for this update if Automation is already deployed.

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R after deployment. Your live Firebase site is not changed by downloading this archive.

## Sidebar

Use the menu button in the header to collapse/expand the desktop sidebar. It collapses to an icon rail with accessible labels and hover titles, and remembers your display preference in this browser. Navigation between pages preserves that preference. On mobile the same button opens the drawer, with overlay, Escape and focus handling. Resizing between desktop and mobile does not leave navigation inaccessible.

## PPPoE diagnostics

Open /pppoe-diagnostics. Select a router, then choose a subscriber from the dropdown or type a username. Optional caller ID separates subscribers with the same username. A single configured router is selected automatically.

The dropdown combines live active sessions with server-collected subscribers: the last 24 hourly records and up to 100 change batches from the last seven days. It includes previously observed/disconnected subscribers, is capped at 1,000 entries, and refreshes every minute while the page is visible. Refresh subscribers reloads it immediately. You can still type an older subscriber's username manually. Observed active status describes a sample, not a guarantee of current connectivity.

The current download/upload cards and five-minute live chart use foreground polling, so they work while the dashboard is open without requiring background history. Traffic needs two successful counter samples and a unique session-to-interface mapping. Download is router TX; upload is router RX. Stale checks, failures and missing mappings remain unavailable rather than fabricated zero traffic. Live charts start collecting for the selected subscriber while you view the page; they do not invent previous samples.

The separate stored traffic graph and disconnect table use background monitoring. Enable BOTH background monitoring and PPPoE collection in Automation, Save, and wait for at least two successful minute samples. Historical charts are hourly averages; no old traffic is backfilled. No disconnect records can be shown for times before collection started. Disconnect times are observations between successful checks, not exact router reasons.

Device changes reset the selected subscriber, caller, charts and disconnect table. Late responses from a previous device/subscriber are ignored. Server query failures clear old charts and show the error instead of leaving old results under a new selection. Signing out clears subscriber caches. If the subscriber dropdown is empty, verify the router reports active PPPoE sessions or that background collection has observed the user; data is never mocked.

## Verification

77 automated tests pass, including current/disconnected subscriber discovery, owner/device isolation, mapped rates and stale/missing data. Simulated signed-in DOM checks pass desktop collapse/persistence, mobile drawer/Escape, live and server subscriber lists, per-device traffic/history, device resets and stale-response rejection. Real visual rendering and live RouterOS/Firebase data need checking after deployment.
