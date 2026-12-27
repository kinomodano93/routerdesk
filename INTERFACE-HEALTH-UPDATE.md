# Ethernet interface health

Replace public/index.html and the complete functions folder in your existing Firebase project, preserving .env files, original credential key, owner allowlist and Hosting targets. Deploy both backend and Hosting:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

Open Devices > click a router name > Interfaces. The new Ethernet interface health card appears above the existing interface traffic table. Choose a physical Ethernet/SFP interface to view RouterOS-reported link state, negotiated speed, duplex, cumulative link-down count, RX/TX errors and drops, queue drops, FCS errors and RX overflows when supported. Last native link-up/down timestamps are displayed as reported by the router. Logical-interface traffic remains in the existing table.

Choose Expected link speed, such as 10 Gbps, and save to flag a negotiated speed below that expectation. The default is no expectation, so intentionally slower ports are not flagged automatically. Expectations are saved server-side per physical default-name when available, otherwise by interface name. Saving changes no RouterOS link configuration. Expectation saves appear in the activity log, and failed activity writes return a warning. These health warnings do not introduce new email/Telegram alert rules.

The health card refreshes approximately once a minute while Interfaces is visible, and has a manual refresh button. It reads the Ethernet inventory, interface counters, a one-shot Ethernet monitor and Ethernet hardware counters. Existing five-second traffic polling is unchanged. Unsupported fields stay Not reported; zero is used only when RouterOS actually reports zero. Fresh counter comparisons use the previous health baseline within three minutes. Counter decreases/resets invalidate the comparison and establish a new baseline. Historical cumulative errors alone are not presented as fresh increments.

Background monitoring records physical link-state changes using its existing successful minute samples, without extra link-health router polls. Changes across gaps longer than three minutes or new/renamed-interface baselines are not invented. Enable Background monitoring in Automation to build history while the browser is closed. The card queries the last seven days from the newest 200 change batches and shows up to 100 matching observations with a partial-history notice when bounded. Existing rdEvents retention/cleanup is reused, so no new indexes are required. Short flaps between checks can be missed; native link-down counters/timestamps provide separate evidence. Link-speed changes without a state change are not reconstructed as outages.

Owner scoping and credential encryption are unchanged. No credentials or configuration contents are returned by the health endpoint. Tests use fake routers and in-memory Firestore; no live RouterOS settings were changed. Verify supported fields and account permissions on your routers after deployment.

RouterOS references:
https://manual.mikrotik.com/docs/cli-reference/interface/
https://help.mikrotik.com/docs/spaces/ROS/pages/8323191/Ethernet
