# Backup verification and recovery actions

Copy public/index.html and the complete functions folder into your existing Firebase project. Preserve existing .env files, credential key, owner allowlist, and Hosting targets. Deploy both backend and Hosting:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

For a single Hosting configuration without a target use --only functions:routerdesk,hosting instead. No new indexes are required beyond the existing deviceId/createdAt backups index.

Open Backups, or Devices > router name > Backups. Backup health shows each router's latest export, whether it is missing or older than the target interval, latest Drive upload among its newest 100 export records, schedule state and next eligible run, errors, and the latest explicit verification result. Old means older than the configured backup interval (default 24 hours), including when the schedule is disabled; this does not enable the schedule.

Verify latest / Verify integrity decrypts the saved encrypted export and compares its length and SHA-256 with the stored metadata. If a Drive copy exists and unattended Drive is connected in Automation, verification checks its filename, size and Trash state, downloads at most the export size limit, and compares the actual content SHA-256. Results persist with a check time. A recorded file link or past upload success does not mean a fresh integrity check passed. Browser-only Drive copies may not be accessible to the unattended connection; missing can mean deleted or access removed. Connect unattended Drive to perform server verification.

Create new export performs a manual export for that router, including after an export failure. It does not clear or reset scheduled-job state or change the next scheduled run. Retry / save to Drive reuses an encrypted export when upload failed. Recreate missing Drive copy is available only after verification reports the current recorded copy as missing or in Trash; it creates a copy and does not delete or overwrite remote files. Changed/mismatched files require review; the feature will not overwrite them automatically. New uploads must be explicitly verified again. Existing encryption, upload locks and owner scoping remain enforced.

Verification does not perform a router restore, and remote files can change after a check. Automated tests and simulated dashboard checks passed; no live router actions, uploads or production Drive verification were performed during development.
