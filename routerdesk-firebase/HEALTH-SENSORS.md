# Device health sensors — 2026.11.19-r8

Extract into your existing RouterDesk Firebase folder. Keep environment files and the original ROUTERDESK_CREDENTIAL_KEY unchanged.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Devices, then a device. Hardware details now include named fan speeds in RPM, temperatures in °C and voltage in V where exposed by RouterOS /system/health. Refresh uses the existing resource loop (15 seconds, paced by request completion). Sensor calls have a five-second timeout; traffic and PPPoE polling remain independent. Devices with no supported sensors show Not supported; denied/failed health requests show Unavailable. Invalid values never become fabricated zero readings. Old readings are marked stale. The sensor timestamp uses Philippine time.

Fresh fan sensors reporting exactly 0 RPM generate warning-level alerts. This is a reading warning, not a diagnosis: temperature-controlled or standby fans can intentionally stop. A fresh positive reading automatically resolves that fan’s warning. Missing, failed and stale readings do not falsely resolve it. No fan settings are changed.

With background monitoring enabled in Automation, the existing minute collector also reads sensors and detects fan warnings while the dashboard is closed. Existing maintenance suppression and warning-notification preferences apply. Enable warning notifications and the desired Telegram/email channels if you want fan warning messages. No test notifications were sent during development.

Sensors are live readings, not historical temperature/fan charts. Availability depends on the model and RouterOS account access. Validation: 233 full-suite tests passed, an additional focused health-failure isolation test passed, and DOM sensor-display checks passed. Actual device readings still require deployment.
