# Selected PPPoE session disconnect — 2026.11.22-r2

In PPPoE Accounts select the router and use Disconnect session beside an account. RouterDesk fetches a fresh list of that username's active PPPoE sessions. Choose the session by assigned IP, uptime, caller ID and session ID, then Confirm disconnect. Cancel or Escape makes no change.

Only the owner can request session confirmation tickets or disconnect sessions. Operators and viewers remain read-only for these actions. Requests count against the account-change budget. The activity log records successful and failed disconnect attempts with the actor and router.

The backend signs a two-minute selection ticket bound to the workspace, router and exact active-session fingerprint. Before removing the active session it checks the signature, expiry and current RouterOS session ID/name/caller/address. Changed or ended sessions are rejected. Each confirmation ticket can be attempted only once. Failed or uncertain outcomes require refreshing sessions and a new deliberate confirmation; no automatic retry is performed.

Only the selected active PPPoE session is removed. The PPP secret, password, profile and enabled status are unchanged. An enabled subscriber may reconnect immediately. Connection status refreshes through the existing session polling after success. No physical session is disconnected by deployment or testing. The saved router management user requires suitable REST read/write permissions.

Confirmation dialogs are dismissed on navigation, authentication cleanup and idle locking. No additional MFA requirement is added. Expired ticket-use markers are cleaned by the existing retention job, without new indexes.

Extract this update over the existing routerdesk-firebase folder and preserve environment files and the original credential key. Deploy together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Validation: 318 backend tests, focused confirmation UI tests and existing Accounts controls. Actual RouterOS session removal was mocked; physical-device verification requires the deployed environment.
