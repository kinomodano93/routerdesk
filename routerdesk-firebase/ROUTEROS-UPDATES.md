# RouterOS update visibility — 2026.11.19-r6

Apply the patch files at the root of your existing RouterDesk Firebase folder. Keep your existing environment files and ROUTERDESK_CREDENTIAL_KEY unchanged.

Deploy Functions and Hosting together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Workspace tools → RouterOS updates. Refresh saved results reads stored snapshots only. Select a router and click Check selected, or Check group / fleet. The current group filter applies. Checks run two at a time, reuse results for one minute, and do not join the live monitoring loop. Up to 50 devices are listed; narrow the group for larger inventories.

The page shows installed/latest RouterOS versions in each router’s configured channel, plus current and bundled RouterBOARD firmware. Bundled firmware belongs to the currently installed RouterOS. Unsupported platforms and permission/connectivity failures are reported separately. If RouterOS is still checking, wait a minute and check again; pending results are reread without restarting the command for up to ten minutes.

Owners, operators and viewers can run these informational checks. No package download, installation, firmware upgrade, reboot or channel-change actions are exposed. Upgrade manually after reviewing compatibility, release notes and backups.

Stop checks cancels client requests and prevents starting more checks. A check already reaching the router may finish server-side; refresh saved results shortly. Leaving the page or switching groups prevents late responses from replacing the new view.

Validation: 227 backend tests passed; DOM interaction checks passed for saved-only loading, version/firmware display, fleet checks, escaped names, cached results and navigation cancellation. No live upgrade checks were performed against your routers before deployment.
