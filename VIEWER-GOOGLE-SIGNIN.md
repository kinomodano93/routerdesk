# Google sign-in fallback for invited users — release 2026.11.21-r16

A viewer grant authorizes that verified email in RouterDesk. Google authentication occurs before the backend checks team membership. A Google popup staying blank is therefore a browser/provider sign-in problem, not evidence that the viewer role needs more permissions.

The sign-in page now:

- Opens a Google account picker without suggesting the owner's email. Invited users choose their own exact authorized Google account.
- Offers Use full-page Google sign-in as an alternative to a blank or blocked popup.
- Offers Open RouterDesk directly, linking to https://swiftstream-portal-routerdesk.web.app/ in a new tab.
- Explains popup/network/domain errors. After 45 seconds waiting, it enables controls and suggests the full-page alternative. It does not claim that an unresolved Google request succeeded.
- Completes Firebase redirect handling without granting permissions based on client-side results. Backend membership and role checks still determine workspace access.

Inside an embedded preview, use the direct website link; full-page Google navigation inside an iframe is blocked deliberately. Existing viewer permissions remain unchanged. No MFA requirement, OAuth client secret change or public access setting is added.

## After deployment

Ask each viewer to open the Firebase website directly, close any old blank Google popup, and choose Use full-page Google sign-in. They must choose the same Google email granted in Team access. If their Google authentication succeeds but membership does not match, RouterDesk shows an access error rather than allowing access.

Google OAuth audience restrictions are separate from RouterDesk's team allowlist. If Google explicitly displays Access blocked or a testing/internal-audience restriction, inspect the project's Google Auth Platform → Audience configuration; an app in Testing may require test-user entries. A blank popup alone does not identify that configuration as the cause. Browser privacy restrictions, blocked Google/Firebase domains and network filtering may still require browser or provider configuration changes. This update does not modify private Google Cloud OAuth settings.

## Install

Extract over the existing routerdesk-firebase folder and preserve environment files and ROUTERDESK_CREDENTIAL_KEY. This package includes the preceding sign-in-history files so the frontend and backend remain aligned.

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No new dependencies or indexes are required. The live website was observed on r14 during diagnosis; r16 becomes active only after your Firebase deployment.

Validation: 304 backend tests; simulated Google popup failures/timeouts, account picker parameters, redirect completion, viewer bootstrap with real role enforcement, denied-member error display, owner and viewer refresh across 23 routes, idle lock and sign-in history. Live Google OAuth interaction could not be exercised as the invited users; verify using their browsers after deployment.
