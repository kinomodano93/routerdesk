# RouterDesk deployment checks — 2026.11.22-r4

Run commands from the routerdesk-firebase folder, where firebase.json is located.

## One-time prerequisites

Use Node.js 22 and an up-to-date Firebase CLI (the wrapper requires at least firebase-tools 14). Keep your existing Firebase login, project configuration, environment files and ROUTERDESK_CREDENTIAL_KEY. Never generate a replacement encryption key for an existing installation.

```sh
nvm use 22
npm --prefix functions ci
firebase login
```

If Node 22 is not installed, use `nvm install 22` first. The checker does not install or update dependencies automatically. `npm ci` uses the supplied lockfile.

## Standard deployment command

```sh
node scripts/deploy.mjs
```

The wrapper:

1. Validates local project structure, scripts, release compatibility and installed SDK versions under Node 22.
2. Checks that the Firebase CLI is available.
3. Runs every test/*.test.mjs regression test. A failure stops deployment.
4. Runs the fixed deployment command targeting only functions:routerdesk, hosting:routerdesk and firestore:routerdesk in swiftstream-portal.

This includes the named routerdesk Firestore database rather than the default database. Functions and Hosting deploy together because Hosting pins the API revision. Firebase CLI output remains visible. Any CLI/deployment failure results in a failing exit code. The wrapper does not retry deployment automatically and does not claim cross-service atomic rollback; a Firebase failure may require correcting the issue and deploying again.

Firebase predeploy hooks also run the checker before Functions and Hosting deployment, including when those targets are invoked directly through Firebase CLI. The wrapper adds the full test run; the direct hooks do not run the entire suite again. A firestore-only CLI deployment does not run these Functions/Hosting hooks.

## Check without deployment

```sh
node scripts/preflight.mjs
```

For static review on another machine without the deployment runtime/dependencies:

```sh
node scripts/preflight.mjs --static
```

Static mode checks structure and syntax but skips Node-version and installed-package/SDK checks. It is explicitly not deployment readiness and is not accepted as a bypass flag by the deploy wrapper.

## What gets checked

- Missing local imports, export-from targets and literal dynamic imports, including modules such as reboots.mjs.
- Functions entry point, declared packages and JavaScript syntax in backend files, browser scripts and inline HTML scripts. App modules are not executed to check syntax.
- Missing local browser script assets.
- Matching UI/backend release IDs, API levels and required capabilities.
- Firebase project, Hosting target, source folders, Node 22 runtime, pinned API rewrite, rewrite order and SPA fallback.
- Named Firestore configuration, Admin-only rules check, index arrays and basic entry structure (including fieldOverrides).
- Exact top-level lockfile/installed SDK version consistency and Firebase SDK library import smoke checks.

## Limits and verification

These local checks cannot prove remote IAM, billing/API enablement, Firebase login authorization, OAuth redirect configuration, live secret values, router connectivity or all possible module/import syntax patterns. Firebase's own discovery/deployment checks remain authoritative. Non-literal computed dynamic imports are outside the static import scan. The checker never prints or rewrites secret values.

Validation includes missing-module, missing-asset, syntax-error, invalid-index, runtime and release/dependency mismatch fixtures, plus the existing full regression suite. Static validation passed in the build environment; strict readiness intentionally failed there on Node 24 and SDK version drift, demonstrating the blockers. Actual Firebase deployment is performed only when you run the deployment command using your authorized environment.
