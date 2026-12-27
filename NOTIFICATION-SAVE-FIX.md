# Notification save feedback and independent channel saves

Replace public/index.html and the complete functions folder in the existing Firebase project, preserving .env, original credential key, owner allowlist and Hosting targets. Deploy both:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

Go to Automation > Notifications. Save Telegram settings and Save email settings now save those channel fields independently, using the common warning-notification checkbox. Other unsaved form fields remain in the browser form. A successful save clears only the saved channel's credential input. Blank credentials preserve previously saved encrypted values. Drive credentials, monitoring options and scheduled-backup options are preserved by channel saves. Save automation settings still validates and saves the whole form.

Telegram requires a numeric recipient chat ID, such as 123456789 or -1001234567890. The bot username swiftstreambill_bot is not a private recipient chat ID. The app uses numeric IDs for recipients; this change does not infer a chat ID from a bot username or contact Telegram while saving. Enter your actual recipient chat ID. Token and Resend key should be entered privately in the app.

Previously an invalid Telegram chat ID rejected the entire form, with the error at the bottom. Inline validation now highlights and focuses the affected field and shows the message beside notification controls. Backend errors and native browser validation failures are also shown there. Failed saves keep entered credentials available for correction. After a successful save, notification health refreshes immediately; an older in-flight status request queues a fresh check so its cached Disabled state does not linger.

Health describes saved settings, while checkboxes and typed credentials can be unsaved edits. Notification tests remain separate explicit buttons. No provider messages are sent during save, and no new credentials or indexes are required. Automated tests and simulated dashboard checks cover isolated saves, unchanged secrets, invalid chat handling, preserved drafts and immediate health refresh. Verify persisted settings in Firebase after deployment.
