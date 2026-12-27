# Team sign-in history — release 2026.11.21-r15

Open Team access → Sign-in history using the owner account. It includes owner, operator and viewer sessions and displays:

- First observed time, formatted with the workspace timezone (Philippines by default).
- Verified account email and role at observation time.
- Google/Firebase authentication time from the verified token.
- Reported public IP when available and its source/confidence label.

This is an authorized-session observation log. The backend records the first authorized request for each account, authentication time, role and reported IP. Polling, page refreshes and token refreshes with the same values do not add rows. New authentication, a changed role or a changed IP can add another row. Browser-provided timestamps, roles, email or IP fields in the request body are not used to create events.

It cannot reconstruct sessions from before deployment, failed Google password attempts, unauthenticated requests, exact browser close/logout times or actual physical location. Background scheduled jobs and the signed Work bridge are not human sign-ins and do not create these records.

## IP interpretation

The backend first validates the request framework's IP. When that is not a usable public address, it can retain the first forwarded public address with an explicit unverified label. Private/local/malformed addresses display Unavailable. A VPN, shared NAT or hosting proxy may report a gateway. Forwarded headers may be spoofed, and even the framework IP depends on proxy configuration. All addresses are advisory; none is used for authorization or treated as proof of a person or location. A guaranteed client egress IP would require a separately verified trusted-proxy deployment configuration.

## Access and retention

Only the owner can list this history. Operators and viewers are blocked by the backend, including direct API requests. No tokens, passwords, provider keys or raw request bodies are saved. Records are retained for 90 days, excluded from history after that time and removed by the existing daily retention job. The table shows 20 records per page with older/newer navigation.

Observations are atomically deduplicated in Firestore, with a short per-instance cache to limit repeated audit work. Audit-write failures produce a safe warning and do not intentionally deny otherwise authorized actions. This is not a tamper-proof external audit archive: a Google Cloud project administrator can modify database records.

## Install

Extract over the existing routerdesk-firebase folder. Preserve environment files and ROUTERDESK_CREDENTIAL_KEY. Deploy Functions and Hosting together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No new dependencies or indexes are required. Deploy the existing routerdeskRetention scheduled function with this update for automatic removal of expired rows.

Validation covers verified-session deduplication, new authentication/IP/role observations, IP normalization and advisory labels, owner-only access, workspace isolation, pagination, retention, safe audit failures and UI escaping/stale responses. Actual proxy-reported IP values must be verified in your Firebase deployment.
