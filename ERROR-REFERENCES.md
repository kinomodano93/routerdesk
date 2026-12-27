# Error reference IDs — release 2026.11.22-r5

Failed dashboard HTTP API requests now return a server-generated RD- reference in the JSON referenceId field and X-RouterDesk-Error-Id response header. The dashboard includes the ID in its visible error text. Returned error responses are covered as well as caught exceptions. Successful JSON responses are unchanged and produce no diagnostic entry.

The new structured log contains only a fixed message, reference ID, server timestamp, release, allowlisted operation/action, HTTP status, status-based failure category, and an owned device ID when safely available. Raw errors, stack traces, headers, request bodies, query strings, email addresses, passwords, tokens, hostnames and configuration text are not passed to this diagnostic logger. Unknown route/action values are replaced with generic labels. An owned device is resolved only for selected conflict/backend failures, with a 1.5-second lookup bound; rejected authentication, validation, throttling and protection failures do not add diagnostic device reads. Device identity can therefore legitimately be absent.

Google Drive OAuth callback failures include a reference in the safe callback result message. No OAuth code, state, callback URL/query or provider response body is logged by the new handler.

## Find a reported error

1. Copy the RD- reference shown in the dashboard error.
2. Open Google Cloud Logs Explorer for project swiftstream-portal: https://console.cloud.google.com/logs/query?project=swiftstream-portal
3. Search with:

```text
jsonPayload.referenceId="RD-REPLACE_WITH_THE_REPORTED_ID"
```

If the environment wraps console output differently, use a quoted full-text search for the exact reference. Gen-2 Function logs typically use resource type cloud_run_revision and service routerdeskapi. Expand the matching record to see operation, action, device ID, timestamp, status and category. The original user-visible error can provide additional context; the new log intentionally excludes its raw message.

Viewing these records requires Google Cloud logging permissions. RouterDesk Viewer/Operator roles do not grant Cloud IAM or log access. Cloud Logging's own retention/IAM settings apply; no new Firestore error archive or retention policy is created.

## Scope and limitations

- References start after deployment; older errors cannot be reconstructed.
- Network failures before the function is reached, local idle-lock errors and client-side Google SDK errors do not receive fabricated server references.
- A client-side rate-limit cooldown reuses the ID of the original server rejection. It does not create a new request or log for every timer tick.
- HTTP 200 partial-health warnings and saved background-job failures are outside this HTTP diagnostic layer; existing background activity/status logs remain available.
- Existing platform access logs are separate. This change does not rewrite older logs or configure Google Cloud request-log redaction. Logging delivery remains dependent on the platform.
- A reference is a correlation key, not proof of root cause or an authorization credential. Logging failures never intentionally replace the original API error.

## Install

Extract the update over the existing routerdesk-firebase folder. Keep environment files and the original credential key. Use the existing Node.js 22 deployment workflow:

```sh
node scripts/deploy.mjs
```

No dependency or index changes are required. Validation: 333 backend tests, static preflight checks, and DOM checks for reference display, safe header fallback, cooldown reuse and no invented offline references. Cloud Logging delivery must be verified after your Firebase deployment.
