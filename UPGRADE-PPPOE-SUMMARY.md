# PPPoE total in the summary row

Replace public/index.html on an installation already using the reliability backend, then deploy Hosting only:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. No backend, credentials, index or polling changes are required. If API unknown/missing-backend warnings are already present, those still require the complete matching reliability backend and Hosting deployment from UPGRADE-RELIABILITY.md; a layout patch cannot resolve that deployment mismatch.

The fourth overview summary card now shows Total active PPPoE connections instead of Active alerts. Its heading, number, reporting coverage and sample time use compact responsive sizing to fit the existing four-card row. The heading opens the all-device PPPoE sessions page. Partial/unavailable totals remain clearly labeled; real empty session results still show zero.

The duplicate large PPPoE card below the chart is removed. The remaining latency row fills its available width. Network Traffic remains on the second row; Data Usage and Recent Alerts remain below. Alert navigation, badges, Recent Alerts and the Alerts page stay functional. Alert rendering no longer writes to the fourth summary card, preventing alert counts from overwriting the PPPoE total.

111 automated tests pass. A simulated signed-in DOM check verifies one PPPoE card in the summary row, no Active alerts summary, correct totals despite changing alert counts, partial warnings and session navigation, plus prior flows. Actual browser visual sizing still needs verification after deployment.
