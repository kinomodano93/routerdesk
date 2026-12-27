# RouterDesk Appearance

Open Settings → Appearance. Choose a preset or select Custom to pick a light or dark base and an accent color. The preview uses sample traffic and status. Save preferences to apply the theme and sync it to your signed-in account.

The patch targets the RouterDesk Firebase app at the 2026.11.22-r12 backup-freshness frontend revision. Apply from the existing `routerdesk-firebase` project directory containing `firebase.json`, `functions`, and `public`. Extract this ZIP there or replace the patch path below with its actual location.

```bash
git apply --check RouterDesk-Appearance.patch
git apply RouterDesk-Appearance.patch
node scripts/preflight.mjs --static
firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal
```

Stop if the patch check fails. A context mismatch means the local source differs from the tested revision. The patch check does not modify files. Deploy the backend and frontend together so the preferences API accepts the new values.

After deploying, select Custom, save a color, reload, and verify the selection. Inspect the Theme preview and verify that another operator's preference remains separate.
