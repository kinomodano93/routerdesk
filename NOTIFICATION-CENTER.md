# Notification center — release 2026.11.21-r9

The header bell opens recent recorded alert starts and recoveries. Live escalations observed in the current tab also appear until reload. The latest 50 updates are shown; this is not a complete audit archive.

Mark all as read saves a personal server-side read marker. It does not acknowledge or resolve incidents. Newer updates remain unread. Each authenticated workspace member has a separate marker.

Settings → Appearance → Preview test toast displays a labeled UI preview. It creates no incident and sends no Telegram or email message. Normal alert toasts can remain disabled while using the preview or notification center.

## Install

Extract the update into the existing routerdesk-firebase folder, preserving your environment and secrets. Then deploy Functions and Hosting together:

```sh
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

No new dependencies or Firestore indexes are required. Keep the existing credential encryption key unchanged.

Validated with 270 backend tests and DOM interaction checks. Live Firebase deployment and physical mobile browser testing must be performed in your environment.
