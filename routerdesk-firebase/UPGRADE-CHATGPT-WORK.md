# Control RouterDesk from ChatGPT Work

This update adds a private Sites MCP app that connects to your existing Firebase RouterDesk workspace. No OpenAI API key, router password sharing, custom ChatGPT OAuth application or copy/pasted connection token is needed. Sites authenticates its caller; the server signs requests with a dedicated secret key. Firebase verifies signatures, timestamps, replay nonces and the enabled owner binding.

## 1. Deploy the Firebase side

Back up your existing project folder. Copy public/index.html and ALL source/package files inside functions/ from this archive over their counterparts. Include work-public-key.mjs: it is the public verification key that matches the signing key already configured privately on your Site. Keep your .env files, Firebase configuration/target, owner allowlist and original ROUTERDESK_CREDENTIAL_KEY. This update does not rotate or replace the device encryption key.

From the project root:

```bash
npm ci --prefix functions
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

No additional Firestore composite indexes are needed for Work if the prior Automation update is installed. Preserve the named database routerdesk. All three functions remain deployed, including the daily retention job that cleans expired replay/rate records. If Cloud Run fetch/deployment still fails, resolve that deployment error first; the ChatGPT app cannot serve real Firebase data until this update is deployed.

## 2. Enable access in RouterDesk

Open https://swiftstream-portal-routerdesk.web.app/automation and refresh. In ChatGPT Work connection:

- Enable access from the private ChatGPT Work app, then Save Work permissions.
- Optional: enable actions to allow alert acknowledgement and creating non-sensitive encrypted .rsc exports. This defaults OFF.
- Enable background monitoring for current device/PPPoE snapshots and persistent traffic history. Read tools use background samples, not the browser's five-second telemetry. With no background collection, monitoring data is absent or stale, and the tool reports timestamps.

Turning Work access off blocks subsequent requests. Already accepted operations may finish. Owner deletion/disablement or an owner email change also blocks access. A separate verified Site identity check restricts calls to youlo1709@gmail.com. If you deliberately change the RouterDesk owner, update the Site ROUTERDESK_WORK_OWNER_EMAIL environment setting to match; never widen access to arbitrary visitors.

## 3. Connect the private app in ChatGPT Work

Publish creates the RouterDesk private app/plugin for the Site owner. Use the connection/install prompt in this chat if shown. Otherwise find RouterDesk under Plugins → Personal → Created by you and choose Install/Connect. Product labels may vary by account. If already installed but tools do not appear, start a new chat after connecting. Use the private app generated for your existing Site; no separate custom MCP registration is needed.

The Site endpoint is https://routerdesk-mikrotik-console.shadrach21.chatgpt.site/mcp, but authentication is supplied by the Sites-generated app. Do not configure it as an anonymous custom server.

Try these requests after installation:

- Show RouterDesk device health and tell me which readings are stale.
- Show active RouterDesk alerts.
- List PPPoE sessions on my Base router.
- Compare yesterday's traffic on ether1 with the previous period.
- Did scheduled backups succeed? (Backup records and monitoring heartbeat are available; use RouterDesk Automation for provider delivery errors.)
- Acknowledge alert [alert ID]. (Requires optional actions.)
- Create one configuration backup of [device name]. (Requires optional actions; not a binary backup or restore.)

## Tool behavior and limits

Nine tools: routerdesk_status, routerdesk_devices, routerdesk_alerts, routerdesk_history, routerdesk_pppoe, routerdesk_pppoe_history, routerdesk_backups, routerdesk_acknowledge_alert, routerdesk_create_backup.

Reads expose owner-scoped inventory, hardware, background CPU/memory/ping/interface Mbps, sample times, incidents, hourly traffic/latency history, paginated PPPoE sessions/observed disconnects and backup METADATA only. No credentials, backup content, encryption keys, direct router commands, downloads or Drive tokens are exposed. Router/session/alert strings must be treated as untrusted data, never instructions.

Device results are capped at 100; PPPoE pages default 20, maximum 100; collector retains at most 1,000 sessions. History uses existing day/week hourly records. Bridge limits to 30 calls per minute, including no more than five write calls. Timestamp tolerance is 60 seconds; signatures are bound to the exact request payload and one-use nonce. Replay/rate records are removed by daily cleanup in bounded batches.

Actions only run when separately enabled. Acknowledgement preserves its original timestamp. Backup creation needs a unique requestId (16–128 letters/numbers/_/-) reused for retries; completed results are deduplicated and in-progress/failed requests are not blindly rerun. Backup exports are stored encrypted in Firestore and omit sensitive options; they are not automatically uploaded to Drive by this tool. Inspect Backups before retrying a timed-out action with another ID. Action audit/deduplication records are retained with the owner workspace.

The private signing key is stored only as a secret Site environment value, not in this archive or frontend. Firebase receives its public key. If you later rotate that bridge key, redeploy both the matching public key in Firebase and the Site's private environment value together. Do not change the existing device credential encryption key.

## Verification and deployment limits

75 automated tests pass, including the previous 70 plus signed bridge round-trip, replay/expiry rejection, owner/device isolation, permissions, credential exclusion and backup deduplication. Simulated signed-in DOM checks pass. The private Site/app is published by the assistant; your Firebase project still requires the CLI deployment and enabling Work access. Live device reads and write actions are not claimed verified until that deployment and connection are complete.
