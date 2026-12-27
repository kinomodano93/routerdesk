# Latest 10 backups

Replace public/index.html and the functions folder, preserving .env, credential key and Hosting target settings. Deploy Functions and Hosting together:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

The encrypted backup list now queries the newest 10 records, sorted by creation time descending. Selecting a router runs a fresh per-device query, so its latest backups remain visible even when another router has many newer backups. The existing deviceId/createdAt index is reused.

Existing backup files on the router also return only the newest 10 matching .backup/.rsc entries. RouterOS compact file metadata is read and sorted on the backend by modification/creation timestamp before selecting ten. Files without usable timestamps sort after dated files and then by name; true age cannot be inferred when RouterOS reports no timestamp. Existing files and older cloud records are not deleted. Backup health retains its separate recent-100 metadata lookback for locating a past Drive upload; the displayed backup lists are limited to ten.

Automated tests cover global and per-device limits, sort order, and RouterOS date formats. No new indexes or credentials are needed beyond the existing backup-status index.
