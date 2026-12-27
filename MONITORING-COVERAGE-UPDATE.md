# Monitoring coverage — 2026.11.22-r6

Traffic charts now show complete, partial, retained and missing sample buckets for the selected period. Zero counts as measured. Retained values do not establish fresh coverage. Shading marks gaps; live paths are clipped across missing buckets.

History shows coverage of hourly traffic and latency buckets. An hourly average does not imply continuous collection, and absent round-trip readings do not establish a reason for the gap. Historical gap causes are not recorded.

Polling, stored history and traffic calculations are unchanged. No new API calls or credentials are required.

Extract the full source or overlay this patch in your existing routerdesk-firebase folder, then run `node scripts/deploy.mjs` using Node.js 22. Keep ROUTERDESK_CREDENTIAL_KEY unchanged.

Validation: 337 tests passed, static preflight passed, and DOM checks passed for live traffic, archived traffic and latency history. Real browser and physical-phone visual checks remain pending.
