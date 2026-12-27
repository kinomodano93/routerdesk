# Temperature alerts — 2026.11.19-r9

Extract into your existing Firebase project, preserving environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Devices → select a device → Temperature alerts. Owner-only controls enable alerts, set warning/critical temperatures and a sustained delay. Suggested form values are 70/85 °C and 120 seconds; these are not model safety ratings. Alerts are disabled until you choose appropriate values and enable them. All reported temperature sensors use the device thresholds. Warning must be lower than critical; range 0–150 °C, delay 30–900 seconds.

Pending alerts require consecutive observations no more than three minutes apart. Brief spikes and missing readings do not accumulate evidence across long gaps. Warning and critical have separate sustained timers; an existing warning remains active while critical is pending. Recovery requires a 3 °C drop below warning; critical drops to warning after a 3 °C drop below critical. Missing/stale sensor data never indicates recovery. Disabling the policy clears its conditions on the next collector or resource observation.

The browser resource loop and existing background monitoring collector share saved temperature evaluation state. Background monitoring in Automation must be enabled for unattended alert processing. Collector checks occur approximately once per minute; actual notification time includes sampling and delivery delay. Existing Telegram/email settings, warning preferences, maintenance suppression and recovery notifications apply. No test messages are sent by saving thresholds. No RouterOS settings are changed.

Validation: 237 backend tests passed, covering sustained warning/critical, spike rejection, gaps, missing readings, hysteresis, settings validation and role restrictions. Focused DOM checks passed for loading/saving, unsaved draft preservation and viewer restrictions. Live device alert and provider delivery checks remain after deployment.
