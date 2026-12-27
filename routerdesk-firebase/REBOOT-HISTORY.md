# Router reboot history — 2026.11.19-r13

Extract into the existing Firebase project. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY.

Deploy the new cleanup index, Functions and Hosting:

```sh
firebase deploy --only firestore:indexes,functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Devices → select router → Router reboot history. Enable background monitoring in Automation for uptime collection. The first successful reading establishes a baseline. History shows up to 20 latest detected events, observed time and estimated boot time in Philippine time, post-restart uptime, and maintenance suppression. History follows event retention in Storage & costs. Wait for the new collection-group index to build before cleanup can query it.

Notifications are disabled by default per router. The owner can enable them on the history card; existing Telegram/email channels must already be configured. This specific reboot toggle controls reboot messages independently of the general warning toggle. No test message is sent on save. Turning it off cancels pending reboot notifications when delivery next runs. No reboot commands are exposed.

Detection uses changes between successful RouterOS uptime observations in the minute background collector. Failed/malformed readings preserve the baseline; duplicate or older collector cycles do not duplicate events. Changing saved connection credentials establishes a new baseline. A clear uptime decrease or a shift in estimated boot time beyond a one-minute tolerance indicates a restart. Small timing differences are ignored. It is possible to miss restarts between observations, especially with very short uptime; this is an observed history, not a complete hardware audit. The cause remains unknown.

Maintenance events remain recorded, but are not queued for notification if the estimated boot or observation falls inside the currently retained maintenance window. Pending reboot messages also respect current maintenance. Ended/removed maintenance windows cannot be reconstructed after the fact. Current maintenance suppression also covers critical-interface, temperature, fan and session-drop alert types.

Validation: full backend suite plus focused collector tests cover baseline, normal uptime, gaps, malformed samples, duplicate-cycle prevention, offline recovery, atomic history/outbox writes, maintenance suppression, device isolation and permissions. UI checks cover history display, maintenance label, saving notifications, draft preservation and read-only access. No real router reboot or test notification was triggered. Live verification remains after deployment.
