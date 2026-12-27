# Sign-in page design update

Merge the updated project into your existing Firebase folder, keeping environment files and ROUTERDESK_CREDENTIAL_KEY unchanged. This change is presentation-only; no dependency or Functions update is required.

```sh
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

The sign-in page now uses a responsive split layout on desktop and a stacked card on mobile, with RouterDesk branding, concise monitoring/incident/backup descriptions and a white Sign in with Google button containing the four-color Google G. The logo is embedded SVG and does not require a remote image request. Keyboard focus and live status/error text remain accessible. The layout follows existing light/dark theme variables.

Existing Firebase element IDs and authentication JavaScript are unchanged, including authorized account handling, popup behavior and session persistence. No new signup, password or credential fields are added. No mock device metrics appear on the page.

Validation: HTML/script parsing, unique auth IDs, button label, logo paths, live status, responsive style rules and escaped error text checks passed. The existing grouped-device UI smoke check also passed. Actual Google popup sign-in and physical-phone visual verification remain after deployment.
