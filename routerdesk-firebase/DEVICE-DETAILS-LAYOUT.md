# Device details navigation — 2026.11.21-r6

Merge the complete updated project into the existing Firebase folder, preserving environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Devices now open on Health. New tabs organize existing content:

- Health: resource summary, live storage summary, hardware/RouterOS information, fan/temperature/voltage sensors. Hardware details start expanded and keep their open/closed state when switching tabs.
- Alert settings: maintenance controls plus temperature, disk, PPPoE-drop and critical-interface settings.
- History: recent saved incident observations and existing reboot history. Reboot history retains its existing notification toggle.

Traffic & latency, Interfaces, PPPoE sessions, Device logs, Backups and Availability remain available in their existing tabs. The compact device identity/status header remains visible across views.

Existing cards and form DOM nodes are moved into the tab panels, rather than duplicated or rebuilt by tab changes. Unsaved drafts and handlers survive switching tabs and live rendering. Existing owner/operator/viewer permissions remain enforced by the same settings endpoints. Keyboard arrow/Home/End navigation and selected tab semantics are retained. Mobile tabs scroll horizontally, with larger touch targets and single-column settings controls.

History reads saved incident-timeline records for the selected device on first opening, or explicit refresh. It shows up to 20 recent observations from the last seven Philippine calendar days; no router request is added. Loaded history is reused during ordinary live renders. Failed reads wait for manual refresh. Full timeline opens with the device filter set and the group view reset to All so the selected device remains visible. Source limits, unknown history and estimated boot times remain labeled.

No monitoring intervals, alert policies or router settings are changed. Validation: 264 backend tests passed; focused DOM checks cover Health default, panel grouping, preserving form nodes/drafts, lazy saved-history reads, existing traffic-card restoration, keyboard tabs and viewer controls. Responsive CSS was added; physical-phone visual testing has not been performed. Verify the deployed layout on your phone and desktop.
