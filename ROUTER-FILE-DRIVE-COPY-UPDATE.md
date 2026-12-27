# Copy existing router disk backups to Google Drive

Replace public/index.html and the functions folder in the existing Firebase project. Preserve .env, the original credential key, owner allowlist and Hosting target mapping. Deploy both:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

Open Backups > choose router > Backup files on the router, or Devices > router name > Backups. Click Copy to Google Drive beside an existing .backup or .rsc file. Unattended Drive must be connected in Automation. Files are saved in the RouterDesk Router Files folder with their original basename. The original file is not removed or modified. Existing files are copied as-is, including any sensitive data they contain. Maximum size is 500,000 bytes. No router configuration imports or restores are executed.

Binary-safe reads run a bounded read-only script through RouterOS REST execute with as-string, file/read and convert from=raw to=base64. This avoids converting arbitrary binary bytes through UTF-8. RouterOS must support these operations and the account must have permission to use them. No persistent scripts or temporary router files are created. The source file ID, name, size and modification marker are checked before/after reading. Copying fails closed when data is invalid or incomplete.

Drive uploads use the original byte buffer. Returned size and Drive MD5 checksum must match before a transfer is recorded as copied. Local SHA-256 is stored in transfer metadata. Repeating an unchanged copy looks up a matching Drive file and reuses it when the checksum matches. Concurrent transfers of the same source path are locked. Older Drive copies are not deleted. A Last Drive copy link is a record of a past successful transfer; it does not assert the source or remote file has remained unchanged since then.

Only transfer metadata is stored in Firestore, not another encrypted copy of the router file. No new indexes are needed. Automated tests cover all byte values, malformed transfer data, changed sources, scoped requests, upload content, checksums and deduplication. Live RouterOS execution and Drive upload must be checked after deployment; development tests did not upload real device data.

Protocol references:
https://manual.mikrotik.com/docs/developer-guides/rest-api/
https://manual.mikrotik.com/docs/developer-guides/scripting/
https://manual.mikrotik.com/docs/system-information-and-utilities/files/
