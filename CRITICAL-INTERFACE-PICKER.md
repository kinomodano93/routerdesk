# Critical interface picker cleanup — 2026.11.19-r12

Extract into your existing Firebase project, preserving environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

In Devices → router → Critical interface alerts, PPPoE server session interfaces (RouterOS pppoe-in and legacy <pppoe-...> names) are excluded from the available inventory. Physical interfaces, bridges, VLANs, bonding and persistent PPPoE client uplinks remain available. The filter applies to both the saved collector inventory and live fallback inventory.

Previously saved selections are preserved and remain visible, including session interfaces, so you can explicitly uncheck and save them. No policy selections or monitoring behavior are changed automatically. Use Reload saved settings and interface list to refresh the picker.

Validated existing critical-interface backend tests and focused backend/UI checks for session exclusion, saved selections, persistent uplinks and safe labels. No live router changes were performed.
