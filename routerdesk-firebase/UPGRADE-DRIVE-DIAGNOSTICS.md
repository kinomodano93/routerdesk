# Google Drive callback diagnostics fix

This update fixes the generic error page and missing saved error for failures that happened before token exchange. It does not claim that your Google connection is fixed: the next fresh attempt will identify the failing stage.

Copy functions/ source/package files and public/index.html over your existing project. Preserve .env files, the owner allowlist, firebase.json/target and the ORIGINAL ROUTERDESK_CREDENTIAL_KEY. No new dependency or index is required if the current Automation update is installed.

```bash
firebase deploy --only functions:routerdesk --project swiftstream-portal
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh RouterDesk, then start a NEW authorization through Automation → Authorize Google Drive. Do not reuse or refresh an old Google callback URL: codes/state are one-use and state expires after 10 minutes.

If it fails, the callback now shows a diagnostic code and a safe explanation. Report that code/text, not the callback URL, state, authorization code, token or client secret. Where the account can be identified, the error is also saved and shown under Automation, even for a previously connected account. Google callback logs include only the diagnostic code.

- invalid_state: callback did not contain a valid RouterDesk authorization state; start from the app.
- expired_state: attempt expired or was already used; start a fresh attempt.
- state_store: named Firestore state could not be read; inspect runtime database IAM.
- settings_missing: saved client configuration unavailable; authorize again from the app.
- credentials: saved credentials cannot be decrypted; verify original credential key and its function binding. Do NOT generate a new key.
- invalid_client: Google rejected client credentials; verify the client/secret used by the existing server connection.
- invalid_grant: Google rejected the code; start a fresh attempt with the configured callback.
- redirect_mismatch: fix the authorized redirect on the OAuth client actually in use.
- token_network/token_exchange: outbound connection or Google token response failure.
- identity/wrong_owner: Google account verification failed or the selected account differs from the owner.
- offline_missing: grant offline consent again; revoke previous app consent in Google if needed.
- save_failed: check Firestore runtime write permissions and retry authorization.

70 automated tests pass, including callback expiry, decryption failure, token rejection, wrong owner and missing offline token. Simulated DOM checks pass. Live OAuth/IAM behavior still needs testing in your Firebase deployment.
