# Per-device alert rules — release 2026.11.21-r10

Open Alert policies, filter to a device, and edit CPU utilization, memory utilization, ping latency, packet loss or temperature.

Each rule has a warning trigger, critical trigger, sustained delay (30–900 seconds), warning recovery threshold and critical downgrade threshold. Each recovery threshold must be below its trigger. A critical incident downgrades to warning at its critical recovery value, then resolves at its warning recovery value.

Use Preview rule with an example reading and duration. This server-validated simulation assumes continuous readings from a normal state. It does not save a rule, create an incident or send Telegram/email. Editing the rule invalidates the preview. Only the owner can save; viewers and operators may inspect and preview rules.

Existing fixed CPU, memory, latency and packet-loss alert behavior remains until a custom rule is saved for that metric and device. Temperature alerts keep their existing configuration; older temperature policies retain their default 3 °C recovery margin. Changing temperature triggers in the older device-details editor restores that default margin; use Alert policies to edit separate recovery values.

Saved rules are evaluated on successful resource or ping readings. Foreground polling and the background collector share transactional state in Firestore. Missing, stale, out-of-order or invalid samples do not signal recovery. Gaps over three minutes reset a pending trigger duration. Changing a policy resets its pending trigger state. An explicitly disabled rule clears on the next relevant successful check.

Background monitoring must be enabled in Automation for unattended checks. Latency and packet-loss rules additionally require ping checks to be enabled there. Foreground ping checks evaluate the selected device. The collector cadence determines detection precision: a 30-second rule cannot trigger before the collector obtains a subsequent qualifying reading. Maintenance suppression and existing notification channel settings continue to apply.

## Install

Extract this update over the existing routerdesk-firebase folder. Keep your current environment files, credentials and ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No dependency changes or new Firestore indexes are required. Functions and Hosting must be deployed together because Hosting pins the backend revision.

Validation: 279 backend tests, including foreground route and background collector integration, plus DOM checks for the rule editor, toasts, notification center and personal settings. Live-device behavior and physical mobile browser testing require your deployed environment.
