# Saved network traffic history

Copy public/index.html and the functions folder into your existing Firebase project, preserving .env files, credential key and hosting targets. Deploy Functions and Hosting together:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

The history ranges now request minute samples from the owner device rdHistory collections in the named routerdesk Firestore database. No new indexes are needed. Enable Background monitoring in Automation and save settings to collect history even when the browser is closed. Allow two successful collector cycles to calculate the first traffic rate. Minute history uses the configured retention (default seven days). Previously unrecorded traffic cannot be backfilled. The hourly History page remains unchanged.

Last hour, six hours and 24 hours show saved minute samples, filtered by selected devices/interfaces, refreshed once per minute. Live still uses the existing browser polling. Missing samples remain gaps and unavailable devices are excluded from partial totals. Errors and disabled collection are explained in the card. Reads and filtering were tested with fake Firestore and simulated dashboard interactions; production history must be verified after deployment.

If Hosting has no routerdesk target and only one configuration, deploy --only functions:routerdesk,hosting instead, or configure your routerdesk target first.
