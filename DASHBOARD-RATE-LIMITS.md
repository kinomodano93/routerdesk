# Viewer verification and dashboard rate limits — release 2026.11.21-r17

## Viewer sign-in verification

The deployed Firebase website was checked on r16 with the account picker, full-page Google sign-in fallback, idle-lock script and /devices deep link available. Both invited users confirmed successful sign-in and a Viewer role. Their private Google sessions were not operated by the agent.

Automated checks use the actual backend role checks to reject viewer attempts to create/edit/enable PPPoE accounts, change team access or devices, alter automation, create/download/copy exports, configure Work actions, or read owner-only sign-in history. Body fields claiming an owner role do not change the verified role. Personal preferences and notification read markers remain permitted. The existing read-only system status/version-check alias is now explicitly allowed for viewers.

## Per-account limits

Limits apply to authenticated dashboard API request attempts, in fixed one-minute windows:

| Budget | Requests per minute |
| --- | ---: |
| All dashboard requests combined | 2,400 |
| Live traffic, sessions, resources, logs, ping and full polls | 1,800 |
| Dashboard reads | 600 |
| Ordinary writes, personal settings and incident acknowledgement | 60 |
| PPPoE/team account changes, saved connection changes, device deletion and automation credential/connection changes | 10 |
| Backup creation, download, verification, Drive copies and Check configuration now | 6 |

These are shared across a person's tabs and backend instances, but separate for each verified Firebase actor UID in the workspace. Viewers do not consume the owner's budget. Changing IP, device selection, tokens, role claims in a body, or signing out/in as the same UID does not reset counters. Attempts count even if the eventual action fails or is denied. Limits never grant authorization.

Firestore transactions enforce category and combined budgets. Short server-side reservations of up to 30 telemetry requests or 20 reads reduce database contention and per-poll overhead. Unused reservations count conservatively against that minute's allowance; account changes, exports and ordinary writes reserve one request at a time. Counters are internal metadata, contain hashed actor IDs, and expire logically after their window; old records are removed by the daily retention job without a new index.

When a request is rejected, the API returns HTTP 429, Retry-After and structured retry metadata. The dashboard waits before sending the same request again. Telemetry and overall limits pause related polling; last successful samples stay intact, and the network card shows the wait. Old data can still become stale naturally. API throttling does not increment device failure counts or fabricate a failed ping. User-triggered mutations are not automatically retried by the generic API client.

If the rate counter cannot be reserved, protected actions fail closed with a safe HTTP 503 response. Existing reserved capacity remains valid. Background monitoring and scheduled backups use their existing scheduler controls and are outside these human-dashboard budgets. ChatGPT Work retains its separate signed-request limits. This is not an edge DDoS defense or a replacement for Firebase authentication, membership checks and backend role authorization.

## Install

Extract over the existing routerdesk-firebase folder. Preserve environment files and the original ROUTERDESK_CREDENTIAL_KEY.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Deploy Functions and Hosting together. No dependencies or Firestore indexes are added. The updated routerdeskRetention function cleans old rate-counter records.

Validation: 312 backend tests, including cross-instance concurrency, exact strict quotas, identity isolation, shared overall limits, minute reset, conservative capacity reservations, safe storage failures, viewer mutation denial and retention. DOM checks cover polling cooldown, retained measurements, resume, no repeated mutations, owner/viewer authentication across 23 routes, Google fallback and idle lock. Rate limits become active only after your Firebase deployment.
