# Device health summary — release 2026.11.21-r12

Open Devices, select a router, then choose Health. The existing health card now includes:

- Active saved/local incidents for that exact hostname and remote port, ordered with critical issues first. Investigate opens Alerts filtered to that device.
- The latest known successful browser or background check, a stale label after three minutes, and background-monitoring state. Check history opens this device's history tab.
- The latest backup export and scheduled-backup state. View backups selects the device in Backups.
- Configuration-check state, last successful check and latest visible result. Owners/operators can open the selected device's Configuration changes page.

The summary refreshes saved status once per minute while the Health tab is open, with an explicit Refresh summary control. It makes no router request, creates no export, changes no settings and sends no notifications. Existing live resource polling continues independently.

All roles can read this summary. Configuration content, device credentials, provider secrets and backup ciphertext are never returned by the new endpoint. Viewers receive only configuration-check status metadata and no shortcut to restricted comparisons. Existing API role checks continue to apply.

Missing readings remain unknown; a lack of saved incidents does not certify the router as healthy. Old cached summaries remain labeled if refreshing fails. Incident-source limits are reported. Backup lookup searches the latest 100 snapshots and reports if the source is limited. Check-only configuration snapshots do not count as backup exports unless they are scheduled or linked to a Drive copy.

## Install

Extract the update over the existing routerdesk-firebase folder. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY. Deploy Functions and Hosting together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No dependency changes or new Firestore indexes are required; existing backup query indexes must be available.

Validation: 291 backend tests plus focused DOM checks for summary rendering, safe text, unknown data, refresh throttling, port-scoped navigation, viewer restrictions and stale-response rejection. Physical-device and mobile-browser checks require the deployed environment.
