# Fetch device model, board and hardware information

Copy these files from the update into your existing RouterDesk Firebase project:

- `public/index.html`
- `functions/routeros.mjs`
- `functions/service.mjs`
- `functions/backups.mjs` (included to satisfy the existing backup-module dependency)

Keep functions/index.mjs, .env files, owner email, database rules, and ROUTERDESK_CREDENTIAL_KEY unchanged. No new npm dependency, secret, or Firestore migration is needed.

Deploy backend first, then frontend:

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Reload the app. Existing devices refresh automatically; do not re-add them. The actual reported model appears beneath each device name. Open a device using the row's three-dot button for expanded details.

## Retrieved information

- Actual RouterBOARD model (preferred) and resource board name separately.
- Platform and architecture (architecture is no longer used as a guessed model).
- Serial number and whether the platform reports RouterBOARD support.
- CPU type, core count and frequency.
- Total RAM, total/free storage.
- Firmware type, factory/current firmware, and the upgrade firmware bundled with the running RouterOS version. Bundled firmware is not a claim about the latest internet release.
- Existing RouterOS version, CPU/memory load and uptime remain available.

Data comes from RouterOS system/resource and the optional system/routerboard read. Unsupported or permission-denied RouterBOARD reads do not break resource/interface/PPPoE monitoring. Virtual RouterOS/CHR systems may not have physical board, serial, or firmware values; missing fields show Not reported.

Static hardware fields are saved in the device's existing Firestore document when they change. Free RAM/storage and live frequency values are not written every five seconds. If saving hardware metadata fails, monitoring still returns the live result with a note. Saved router credentials are not replaced by metadata updates.

This update reads hardware information only. It does not upgrade firmware, reboot devices, or change configuration.
