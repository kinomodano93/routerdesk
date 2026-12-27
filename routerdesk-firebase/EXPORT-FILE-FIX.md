# Export file discovery fix

Replace the functions folder in your existing Firebase project, preserving .env files and the original credential key. Deploy Functions and Hosting together because Hosting pins the function revision:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

The exporter now waits a bounded number of retries for its unique .rsc file to appear and reach a stable non-zero size, accepts the exact generated filename in the root or flash/ directory, reads the actual file path, and removes only the generated file by its ID. It retains file-size limits and bounded chunk reads. Errors no longer imply every failure is a permissions problem. No new credentials, indexes or RouterOS configuration changes are applied.

If the file still does not appear, sign in to the router terminal using the same account configured in RouterDesk and run:

/export file=routerdesk-test
/file print where name~"routerdesk-test"

Check whether RouterOS reports permission denied, whether the export appears under flash/, or whether export creation itself fails. Do not post the exported configuration or passwords. The app fix cannot grant account permissions or fix router storage errors. Keep show-sensitive disabled. Remove only the test file after inspection.

Tests cover delayed/empty-then-ready exports, flash paths, bounds, cleanup, unrelated-file protection and encrypted backups. Live router behavior must be verified after deployment.
