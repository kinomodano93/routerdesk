# Quiet background latency refresh

For a workspace already using the reliability update (API level 3), replace public/index.html and deploy Hosting only:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. No backend, index, credentials or interval change is needed. If the compatibility banner says the backend is missing/incompatible, first deploy the complete reliability package using UPGRADE-RELIABILITY.md; the current HTML includes those backend-dependent features too.

Latency now checks quietly across dashboard pages while the tab is visible, instead of only on Overview/Latency. The last successful numbers and last-checked timestamp remain displayed during a refresh. The status no longer alternates between Last checked and Checking/Pinging on every automatic request. An initial check shows Waiting for the first ping result until real data arrives.

Failed refreshes preserve the last recorded values while explicitly showing the error; readings older than 30 seconds are labeled stale with age, rather than disappearing. This does not pretend stale data is a fresh measurement. Changing router/target clears the prior selection's result, and request epoch checks prevent old responses from replacing a new selection's data. Re-running the same target manually preserves the old reading while refreshing.

The five-second loop and no-overlap guard remain. New requests pause when the browser tab is hidden, and no browser code runs after it is closed. For unattended monitoring, enable background monitoring with ping in Automation; its separate scheduled server collector remains approximately once per minute.

111 automated tests pass, including quiet pending refresh, last-result preservation on failure/staleness and rejection of earlier-selection responses. Existing simulated signed-in UI checks pass. Actual router latency still needs verification after deployment.
