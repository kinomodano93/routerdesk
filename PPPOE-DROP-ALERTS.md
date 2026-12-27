# PPPoE session-drop alerts — 2026.11.19-r10

Extract into the existing Firebase project. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Devices → select a router → PPPoE session-drop alerts. Owners can configure; other roles can view. Alerts are disabled by default.

Percentage mode compares against the expected count you set, not an automatically changing baseline. Example: expected 100, drop 30% triggers at 70 sessions or fewer. Minimum mode triggers strictly below your minimum; minimum 50 triggers at 49 or fewer. Only the selected mode determines the trigger. Set values appropriate to normal daily demand on each router.

The default delay is 120 seconds (configurable 30–900). Valid observations must remain below the trigger, with no gap over three minutes. A genuine successful empty session list is zero; failed/unknown session reads do not become zero or resolve an alert. Recovery needs a count margin: percentage mode adds 5% of expected count (at least one), capped at expected count; minimum mode recovers at minimum plus 5% of minimum (at least one). Thus 100/30% recovers at 75, minimum 50 recovers at 53. Policy changes restart evaluation; disabling resolves the condition on the next successful session observation.

The browser session loop and minute background collector share server-side evaluation state. Enable background monitoring in Automation for unattended processing. Existing Telegram/email channels, warning-notification preference, maintenance suppression and recovery handling apply. Actual timing includes polling and notification delivery delay. No router settings are changed and saving does not send a test message.

Validation: 241 full-suite tests passed, plus an additional focused alert/recovery test. UI checks passed for settings load/save, mode selection, preserving unsaved drafts and viewer restrictions. Live device and provider delivery checks remain after deployment.
