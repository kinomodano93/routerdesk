# Fluid dashboard layout fix

The content wrapper previously stopped growing at 1,600 pixels. On wide screens, collapsing the sidebar therefore left extra space outside the cards. The wrapper now fills the available main area, and card grids can shrink/grow with it across Overview, Devices, PPPoE, diagnostics, History and Automation. Existing sidebar transitions and mobile breakpoints are preserved.

For an installation already using the latest sidebar/PPPoE update, replace public/index.html with this file and deploy Hosting only:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. No backend deployment, credential changes or new dependencies are needed. If upgrading from before the latest sidebar/PPPoE backend update, use the full routerdesk-sidebar-pppoe-update.zip first.

The simulated sidebar/diagnostics interaction checks pass. The CSS width constraint is removed in source; real browser visual resizing still needs verification after deployment.
