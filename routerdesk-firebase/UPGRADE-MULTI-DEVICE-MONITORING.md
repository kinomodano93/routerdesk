# Multi-device traffic and PPPoE monitoring

Replace only `public/index.html` in your existing RouterDesk Firebase folder, then run:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh the website after deployment.

## Network traffic

- Use the device selector for All devices or one specific router, identified by name and hostname:remote-port.
- Open Interfaces and check the interfaces you want included for each router. Selections are retained across device-filter changes and saved by the existing settings backend.
- All devices combines checked interfaces across routers. A selected-device view uses only that router’s checked interfaces; another router’s failure does not hide this view’s traffic.
- The graph stores per-interface observations in tab memory, so changing the device filter reuses collected history instead of relabeling old combined totals.
- Changing interface selections restarts chart history to avoid mixing different measurement scopes. Missing selected interface data produces a gap rather than an understated total.

## PPPoE sessions

- Filter All devices or one router, retaining 20-row pagination and search.
- Each session shows router name and hostname:remote-port.
- Search includes the router endpoint/port.
- Identical usernames on different routers remain separate. Traffic stays associated with the interface on its own router.

Both views refresh with the existing five-second polls. Backend functions, credentials, database documents, and owner settings do not need to change.
