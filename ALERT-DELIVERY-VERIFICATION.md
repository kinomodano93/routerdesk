# Alert delivery verification — 2026.11.21-r3

Merge the complete routerdesk-firebase.zip into the existing project. Keep environment files and ROUTERDESK_CREDENTIAL_KEY unchanged. The package now retains the verified Node22 SDK pins: firebase-admin 14.5.1, firebase-functions 7.4.0, database-compat override 2.1.7.

```sh
nvm use 22
npm --prefix functions install
firebase deploy --only firestore:routerdesk --project swiftstream-portal
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

The named-database target avoids the firestore:indexes CLI issue previously encountered. A notificationTests expiry index supports 30-day cleanup; wait for the new index to build. Rules/indexes are deployed for the routerdesk database.

Open Workspace tools → Alert policies → Alert delivery verification. Owner-only Send Telegram test and Send Email test use saved Automation channel settings and the existing channel-specific endpoint. Disabled or incompletely configured channels cannot be tested from the page. Page loads and refreshes never send messages. Manual tests do not require background monitoring or the warning-incident preference, and are not suppressed by maintenance because each send is explicitly requested.

Test messages clearly say TEST and that they are not real incidents. Results distinguish provider acceptance from failures. Acceptance is not proof of inbox delivery or that a message was read; check the destination chat/inbox. Provider errors are classified into safe actionable diagnostics, without raw provider bodies, credentials or request URLs.

Manual test history shows the latest 20 attempts for 30 days, including channel, request time in Philippine time, accepted/failed/unconfirmed result and safe failure details. Attempts are recorded before sending. A sending/unconfirmed record may reflect a request interruption; refresh health before retrying because the provider may have accepted it. Tests are not queued for automatic retry. The Automation test buttons also write to the same history. Existing automatic outbox records remain separate.

The existing 256-test backend suite passed, plus a focused manual-history test and UI checks for no automatic sends, channel separation, duplicate-click prevention, safe diagnostics/history and owner-only controls. Dependency audit found zero vulnerabilities and locked dependency engines are compatible with Node22.23.5. No real provider messages were sent during development. Verify a Telegram/email test yourself after deployment.
