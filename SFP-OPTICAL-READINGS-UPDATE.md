# SFP / SFP+ optical readings — 2026.11.22-r7

Open Devices, choose a router, then Health. The SFP / SFP+ optical readings section lists Ethernet ports, preferring an SFP port by its original default-name even when renamed (for example WAN3). Select a port to read TX/RX power in dBm, module temperature, supply voltage and TX bias current, plus reported vendor, part number, serial and module/link flags. Unsupported diagnostics display Unavailable. Zero and negative values are preserved. No optical thresholds are assumed.

The selected port is read every 30 seconds while its device Health tab is visible, with manual refresh. RouterOS REST Ethernet monitor runs once per request; no router configuration is changed. Viewer, operator and owner roles can read. Requests use the signed-in workspace’s saved device credentials and existing telemetry rate limits. No new secrets or dependencies are needed. Readings are live only and are not stored as optical history or used to generate alerts.

Extract the full source, or overlay this patch onto the existing routerdesk-firebase source folder. Use Node.js 22 and run:

    node scripts/deploy.mjs

Deploy Functions and Hosting together. Keep ROUTERDESK_CREDENTIAL_KEY unchanged.

Validation: all 343 tests passed; static preflight passed; DOM checks passed for signed readings, viewer reads, port switching, unsupported diagnostics, refresh cadence, escaping and refresh failure. Live-router and physical-phone validation remain pending.
