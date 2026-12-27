# Add section URLs to your existing Firebase deployment

Copy only `public/index.html` from this archive over the `public/index.html` in your existing RouterDesk project folder. Keep your current firebase.json, functions, .env files, owner setting, and secret unchanged.

From your existing RouterDesk folder run:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Routes: `/` (Overview), `/devices`, `/pppoe`, `/alerts`, `/latency`, `/logs`, `/activity`, `/backups`, `/settings`. `/device` redirects within the app to `/devices`. Navigation updates the address bar and browser Back/Forward restores sections. Opening a deep link or refreshing it retains that section through Firebase sign-in.

The existing firebase.json already has a final `**` rewrite to `/index.html`, after the `/api/**` rewrite. Keep that order. Do not run firebase init or replace unrelated hosting targets.

After deployment open https://swiftstream-portal-routerdesk.web.app/devices and verify that refresh and Back/Forward work. No backend or Firestore deployment is needed for this change.
