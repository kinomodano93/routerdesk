# Idle lock — release 2026.11.21-r14

The dashboard locks after 15 minutes without trusted pointer, keyboard, touch or scroll interaction. Automatic polling does not extend the timer. Use Lock in the header or Settings → Idle lock → Lock now to lock immediately. The policy applies to all workspace roles and adds no MFA requirement.

While locked, an opaque modal covers the workspace, underlying controls are inert, password drafts are cleared, alert toasts are suppressed and dashboard API calls/polling pause. Scheduled background monitoring, alerts and enabled jobs continue on Firebase. Already submitted operations may still complete.

Unlock with Google uses Firebase reauthentication for the same account, refreshes the token, checks current workspace access, then reloads the current URL. Cancelled verification, a different account or revoked membership keeps the workspace locked. Full sign-out remains available. Google applies its own account security policies and may reuse an existing browser sign-in; this is not a guarantee that Google will ask for a password or second factor.

A per-account activity timestamp and lock flag persist locally in this browser so reloads preserve expired/locked sessions. Tabs share activity and lock state; an already locked tab still requires its own verification. Browser storage contains no new credentials. Storage restrictions may limit persistence across reloads or tabs; a memory/session fallback is used when possible.

This is an unattended-screen privacy control, not token revocation or an OS-level screen lock. Someone controlling developer tools or browser storage can bypass a client-side overlay. Server-side role checks, membership checks and token validation remain the authorization boundary. Firebase ID tokens are not revoked merely because the screen locks.

The authentication loading gate waits for the idle-lock script before showing the workspace, preventing an expired dashboard from flashing during a reload.

## Install

Extract over the existing routerdesk-firebase folder. Preserve environment files and the original credential key.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No new dependencies, Firestore indexes or MFA configuration are required. Deploy both parts to keep release metadata aligned.

Validation: 299 backend tests; DOM checks for inactivity, manual locking, password clearing, inert controls, API blocking, Google reauthentication, cancelled/mismatched/denied unlocks, successful verification before reload, persisted locks, tab synchronization, sign-out cleanup, toast suppression, Settings controls and authentication refresh across 23 routes. Real Google popup behavior and physical mobile/browser testing require the deployed environment; DOM testing does not execute a real browser navigation.
