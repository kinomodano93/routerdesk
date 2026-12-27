# Functional personal Settings — 2026.11.21-r7

Merge the complete project into the existing Firebase folder, keeping environment files and ROUTERDESK_CREDENTIAL_KEY unchanged. Existing Node22 SDK pins are retained; no new dependency or Firestore index is required.

```sh
nvm use 22
npm --prefix functions install
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Deploy Functions and Hosting together: the API now carries the verified actor UID to the preference service. Do not deploy only Hosting for this update.

Settings now offers:

- Appearance: light, dark or system theme, and comfortable/compact spacing. Touch targets remain accessible. The header theme toggle also saves to the account.
- Startup: a common landing page and default device-group view. The landing preference applies only to the site root. Direct URLs and subpage refreshes are preserved. Group changes apply on the next workspace load; a deleted/unavailable group falls back to All groups.
- Display: timezone, 12/24-hour clock and automatic/forced Mbps/Gbps for interface/live rate displays. Philippines/12-hour/automatic units are the defaults. Header/general timestamps follow the chosen timezone. Report/day boundaries and explicitly labeled PHT history tables keep Philippine time; explicitly labeled Mbps chart scales retain that scale.
- Account: verified signed-in email, workspace role and sign out.
- Save, Reload saved preferences and Restore my defaults controls.

Diagnostics and Connection help are collapsed sections. Existing version checks remain available. Automation still manages background monitoring, notification credentials and scheduled jobs. Live polling intervals and all alert/device settings are unchanged.

Preferences are stored by workspace and verified signed-in actor at routerdeskUsers/<workspaceUid>/userPreferences/<actorUid>, through the authenticated Admin SDK API. Every role can edit its own preferences. Actor identity is taken from the verified token, never the request body. Unsupported fields/routes/invalid timezones are rejected. Reset affects only the actor's preference document. Theme-only header updates merge with other saved values. Local theme storage is retained solely as a fast-paint cache; Firestore is authoritative after workspace load.

Saved preferences are loaded on sign-in/workspace restoration and via Reload in Settings. They are not a realtime cross-browser subscription. Preference API failures fall back to defaults so monitoring can still open, and Settings reports the failure rather than silently overwriting an unread record. A deliberate Restore my defaults can recover personal settings. No device credentials or provider secrets are included in preference records.

Validation: 267 backend tests passed, including account isolation, owner/viewer permissions, partial merge/reset, invalid fields/timezones and spoofed actor rejection. UI checks cover saved appearance/display, UTC/24-hour header, rate units, drafts, theme-only saves, defaults, load errors, root startup routing, group application and deep-link preservation. Existing inventory, Overview and 22-route auth refresh checks passed. Physical-device visual verification and live cross-browser persistence should be checked after deployment.
