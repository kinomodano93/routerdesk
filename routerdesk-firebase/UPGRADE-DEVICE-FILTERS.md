# Refresh interface choices when switching devices

Replace only `public/index.html` in your existing RouterDesk Firebase folder, then run:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Reload the site.

Network traffic: choosing a router immediately refreshes both the graph and Interfaces picker. Only that router’s interfaces and selected-interface count are displayed. Ticking/unticking interfaces on this router preserves other routers’ saved choices. All devices shows grouped interfaces from every router, identified by name and hostname:remote-port. Missing selected interfaces appear as unavailable only within their own device scope.

PPPoE sessions: use the labeled Device dropdown beside Search to choose All devices or one router. Device names include hostname:remote-port. Filtering resets pagination to page 1 and retains 20 rows per page.

Includes prior route, port display, duplicate-hostname, and multi-device fixes. No backend, database, owner setting, or encryption secret changes are required.
