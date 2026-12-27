# Session restoration on every route

Merge the complete project into your existing Firebase folder. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY. This is a frontend-only change.

```sh
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

The Google sign-in card is hidden in initial HTML on all routes, including /devices, /devices/:id, alerts and workspace tools. A neutral Loading your workspace screen appears while Firebase initializes, restores the current tab session and loads the authorized workspace. The requested route is preserved.

Only a confirmed signed-out auth state shows Google sign-in. Workspace/API failures show a retryable error screen, with Sign out available when authenticated, instead of presenting the sign-in page. Initial configuration failures offer a same-URL reload. Delayed workspace responses are ignored after sign-out so they cannot reopen the dashboard. Existing SESSION persistence, Google popup flow, owner/role checks and backend authorization are unchanged.

A genuinely signed-out or expired session still requires Google sign-in. This change does not bypass authentication or extend session lifetime. Refreshing an authenticated tab should restore its session; closing the tab/browser can end SESSION persistence as before.

Validation: mocked Firebase/UI checks passed across 22 routes for neutral startup, restored sessions, URL preservation, signed-out sign-in, workspace retry and late-response rejection after sign-out. Overview freshness and grouped-device UI checks also passed. Actual Firebase session restoration should be verified by refreshing your deployed site after deployment.
