# Multiple devices on the same VPN hostname

Fix: duplicate checking now uses normalized hostname AND remote port. The same hostname with different forwarded ports is allowed; the identical endpoint remains protected against duplicates. Existing routes and Firebase integration are retained.

1. Back up your current `public/index.html` outside `public/`.
2. Replace only `public/index.html` in your existing RouterDesk Firebase folder with this file.
3. Run:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

4. Reload the website and add the next router with its different remote port.

No function, database, owner setting, encryption secret, or saved credential changes are required. Imported CSV entries may share a hostname when their names differ; enter each device's correct remote port before Test & save connection.
