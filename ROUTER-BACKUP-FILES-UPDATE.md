# Existing backup files on the router

Replace public/index.html and the functions folder, preserving .env, the original credential key and Hosting target mappings. Deploy Functions and Hosting together:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

In Backups choose a router, or open Devices > router name > Backups. Backup files on the router lists existing .backup and .rsc files (including flash/ paths), their sizes, formats and RouterOS creation/modification timestamps when reported. Refresh router files fetches a current list; the visible backup page also refreshes once per minute. File lists are scoped to the selected device and owner. Up to 500 matching files are shown with a limit notice.

This is a read-only list of device-resident files. It does not import, delete, restore or upload them. Existing binary backups are different from RouterDesk-created text exports; download device-resident files with RouterOS Files / Winbox. The existing encrypted Firestore export list and Google Drive copies remain separate. Timestamps are displayed as reported by RouterOS. No new indexes are required. Automated and simulated UI tests passed; verify live RouterOS read permissions after deployment.
