# In-app alert notification toasts — 2026.11.21-r8

Merge the complete updated project into the existing Firebase folder. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Deploy both parts because Settings now saves the new alertToasts personal preference. There are no new dependencies or indexes.

New active alerts, warning-to-critical escalations and observed recoveries appear as in-app notification cards across RouterDesk pages. Cards include severity/recovery text, device/endpoint, title, View alerts and Dismiss. View alerts opens the relevant device/status and resets the group view to All so the alert is visible. Notifications cover currently owned devices across the workspace, independently of the current view filter. No privileged acknowledgement action is exposed in the toast.

The first saved-alert snapshot after login/reload is a silent baseline. Repeated polling, lastSeen updates and acknowledgements do not re-notify. Resolved records without a previously observed active state do not produce historical recovery messages. Removed devices do not cause misleading recovery toasts. State is scoped to the authenticated account/workspace, kept in memory (bounded to 1,000 alert IDs), and cleared on sign-out. It is not an offline/browser-push delivery guarantee.

Affected outage/session/interface/temperature/fan/disk alerts respect recorded/current maintenance suppression. CPU/memory alerts retain their existing non-suppressed behavior. A still-active affected alert can appear when maintenance ends; an incident suppressed through recovery does not produce an orphan recovery toast. Large batches are summarized. At most three cards are shown on desktop and two on mobile. Cards dismiss after 12 seconds, pause while hovered/focused, and can be dismissed manually. Live announcements use a polite log region; text is rendered safely.

Settings → Appearance → Show in-app alert toasts controls the feature per account and is enabled by default. Turning it off clears visible cards; re-enabling establishes a silent baseline without replaying a backlog. This preference is stored in Firestore through the existing personal-preferences API. Telegram/email settings, device monitoring, polling intervals, alert records and router settings are unchanged. No browser notification permission is requested.

Validation: 267 backend tests passed, with additional focused preference validation checks. DOM checks cover silent baseline, deduplication, escalation/recovery, safe text, maintenance/resumption, personal opt-out, hover pause, links, burst limits and sign-out clearing. Existing preference, inventory and 22-route auth-refresh checks passed. No real outage or provider test message was triggered; live visual verification remains after deployment.
