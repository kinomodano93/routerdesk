# Overview card order

Replace public/index.html on an installation already using the reliability backend, then deploy Hosting only:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. No backend, index, credential or polling interval changes are required. If you have not installed the reliability backend, use the complete reliability update and UPGRADE-RELIABILITY.md first, since this HTML includes those existing API-dependent features.

Desktop Overview rows are now:
1. Summary stat cards.
2. Full-width Network Traffic.
3. Live ping / latency alongside Total active PPPoE connections.
4. Total data usage alongside Recent alerts.

Paired cards stack on smaller screens. Existing card IDs/data controls are retained; Recent alerts now has its own stable ID instead of relying on its former position beside the traffic chart. Quiet latency refresh and all previous data behavior remain.

111 automated tests pass. A simulated signed-in DOM check verifies direct card order, unique IDs, ping/PPPoE pairing and existing navigation, filtering, backup, diagnostics, usage and compatibility interactions. Actual visual rendering still needs checking after deployment.
