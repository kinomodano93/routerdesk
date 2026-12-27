# Navigation cleanup and real RouterOS backups

Copy public/index.html and ALL source/package files in functions/ over your existing project. Include the new router-export.mjs. Keep .env, Firebase config/target, owner allowlist, Work connection/public key and the ORIGINAL ROUTERDESK_CREDENTIAL_KEY. No dependency or index change is needed for the current Automation installation.

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. Downloading this archive does not deploy Firebase.

## Layout

The Refresh/Import inventory/Add device toolbar appears only on Devices. Individual pages keep their relevant refresh controls. Sign out moves to the sidebar bottom, including an accessible collapsed-rail icon. The Overview Connection health card is removed; actual device status and alerts continue working. Fluid layout, collapsible sidebar, PPPoE diagnostics and ChatGPT Work are included.

## Create export

Open Backups and choose a router. A single configured device is selected automatically; clicking Create without selecting among multiple devices now explains what to do. Progress/errors are visible. The table filters to the chosen device, identifies manual/scheduled backups and reports list errors instead of indefinite Loading. A saved backup stays available even if a later list refresh fails.

The old implementation incorrectly assumed POST /rest/export would return configuration text. The corrected flow exports a uniquely named routerdesk-export-<random>.rsc file, finds its exact name/ID/size, reads it in 32-KB chunks, verifies completeness/500-KB maximum, and removes only that generated file. The resulting .rsc text is AES-encrypted in Firestore and protected by SHA-256 for download. Sensitive options are never enabled; this is not a binary .backup/restore image.

The router account MUST have read, write, ftp, test, api and rest-api permissions for this flow. A read-only monitoring account can show traffic while being unable to create backups. Assign an appropriate dedicated group in RouterOS Users/Groups; the app does not change policies. Sensitive/reboot permissions are not needed. Preserve existing policies needed for other uses of that account.

The export command has a 30-second timeout; the API function now allows 180 seconds for chunked retrieval over slow VPNs. Browser/ChatGPT requests can time out earlier; check Backups before retrying. Failure to remove a matched temporary file preserves the completed backup and shows a cleanup warning. If the file cannot be found/read after creation, a temporary routerdesk-export file can remain in RouterOS Files after failure; remove only the generated files you identify.

Official workflow/permission reference: https://manual.mikrotik.com/docs/developer-guides/rest-api/#save-the-configuration-to-a-server
Older REST export example: https://help.mikrotik.com/docs/spaces/ROS/pages/47579162/REST+API

## Drive

Save to Drive reuses the unattended connection from Automation when connected, verifies file name/size, and records the verified file ID. Concurrent saves are blocked. Existing saved links are reused; manual-copy retries look for a verified matching app-created file. Manual copies stay separate from scheduled retention. Failed upload leaves the encrypted backup intact; failed link persistence after upload tells you to inspect Drive before retrying.

Without an unattended connection, browser Google Drive authorization remains available. Existing Google consent/client-configuration problems still need resolving; this update does not bypass them. Create/download do not require Drive.

## Checks

84 automated tests pass, including file export/chunks/size limits, matching-file-only cleanup, cleanup warnings, Drive verification/retry/failure and owner isolation. Simulated UI checks pass the Devices-only toolbar, sidebar sign out, removed health card, backup create/filter/Drive/download, sidebar and PPPoE behavior. Live RouterOS export permissions and Google delivery still need testing after deployment.
