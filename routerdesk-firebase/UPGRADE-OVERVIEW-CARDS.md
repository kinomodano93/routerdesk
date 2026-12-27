# Live traffic card and total active PPPoE card

For an installation already using the latest navigation/backups update, replace public/index.html and deploy Hosting only:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. This patch needs no backend change. If upgrading from before the navigation/backups update, use the complete routerdesk-navigation-backups-update.zip package first, since the current HTML includes those backend-dependent features too.

The Network Traffic card uses two-thirds of the wide-screen overview row, with a 220px plot and a compact four-column RX/TX summary. The right column now contains Total active PPPoE connections above Recent alerts. Cards adapt to medium screens and stack on mobile, where the plot is 190px and its summary uses two columns. SVG plotting and device/interface filters are preserved.

The PPPoE card totals actual sessions from all configured devices, independent of the traffic device filter. Device polling remains every five seconds while the page is visible. Counts use successful session snapshots up to 30 seconds old; failures/missing/stale reads are excluded, with partial reporting clearly labeled. If no device reports, the value is unavailable (—), not a fabricated zero. A successful empty session list is a real zero. Usernames on separate devices are counted as separate sessions. The card shows how many routers are reporting, the oldest included sample time and a View PPPoE sessions button that opens all devices.

86 automated tests pass, including full/zero/partial/unavailable totals. Simulated DOM checks verify the rendered total, partial warning and session-page link, as well as prior navigation/diagnostic/backup flows. Real visual rendering and live router totals need checking after deployment.
