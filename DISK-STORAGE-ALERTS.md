# Disk storage alerts — 2026.11.21-r1

Extract into your existing Firebase project. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open Devices → select router → Disk storage. Live total, free, used bytes and percent used are taken from RouterOS system/resource total-hdd-space and free-hdd-space. Resource refresh remains 15 seconds, paced by request completion. No extra router request is added. These values describe the RouterOS system disk, not every external USB/disk volume. Missing, invalid and zero-total values are unavailable; free=0 on a valid disk correctly means 100% used. Old values are labeled stale.

Owner-only settings enable alerts and configure warning/critical disk-used percentages and sustained delay. Defaults are disabled, warning 85%, critical 95%, delay 120 seconds. Allowed thresholds are 5–100%, critical above warning; delay 30–900 seconds. Limits should suit the device and your backup/update needs. No cleanup, deletion or file modification is performed.

The browser resource loop and background collector share server-side evaluation state. Enable background monitoring in Automation for unattended checks. Missing/stale readings do not indicate recovery. Gaps over three minutes restart pending evidence. Warning/critical each require the sustained delay; recovery uses a three-percentage-point margin. Critical drops to warning below critical minus three; full recovery occurs below warning minus three. Changing thresholds restarts evaluation. Disabling resolves the condition on the next resource/collector check.

Telegram/email channels, warning preferences, maintenance suppression and automatic recovery delivery use existing settings. Saving thresholds sends no test message. Actual notification timing includes sampling and delivery delay.

Validation: 254 backend tests and focused UI checks passed, covering real full/empty disks, malformed readings, sustained severity, spike filtering, recovery, gaps, owned settings, role permissions, live/stale display and unsaved draft preservation. Live device readings and notification delivery still require verification after deployment.
