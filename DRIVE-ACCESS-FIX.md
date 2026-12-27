# Google Drive authorization update

Copy public/index.html and the functions folder into your existing Firebase project. Keep your existing .env, credential key, owner settings, and firebase target mappings.

Deploy both backend and Hosting together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Open https://swiftstream-portal-routerdesk.web.app/automation directly, then click Authorize Google Drive. Allow the popup. A blocked popup has a new-tab fallback link; after using that fallback click Refresh status when finished.

If Google still says Access blocked, expand Administrator setup. Check OAuth setup shows the saved Web OAuth client ID. Authorization also shows the actual client ID in use. In Google Cloud Console > APIs & Services > Credentials, open that exact Web OAuth client and add this under Authorized redirect URIs:

https://swiftstream-portal-routerdesk.web.app/api/automation/drive/callback

The value must match exactly, including https and path, with no trailing slash. The callback belongs under redirect URIs, not JavaScript origins. Enable Google Drive API in swiftstream-portal. If Google Auth Platform > Audience is External and Testing, add youlo1709@gmail.com as a test user. Testing-mode offline refresh tokens can expire after seven days; use the appropriate production consent configuration for unattended operation.

For redirect_uri_mismatch, correct the registered URI. For access_denied, check test users and organization policy. For invalid_client, verify the saved client against the Firebase Google provider configuration. RouterDesk cannot change Google Cloud OAuth registrations or bypass Google's authorization restrictions.

The update opens Google outside the embedded preview, returns safe connection status to RouterDesk, and shows public setup identifiers. Client secrets and refresh tokens remain encrypted on the server. No new Firestore indexes are required for this update. Automated tests cover callback messaging, setup secret exclusion, and the existing monitoring and backup behavior; live Google consent must be checked after deployment.
