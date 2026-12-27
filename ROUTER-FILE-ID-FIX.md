# RouterOS file identifier compatibility fix

Replace the functions folder in your existing Firebase project. Preserve .env files, the original credential key, owner allowlist and Hosting targets. Deploy backend and Hosting together so the pinned Hosting revision updates:

firebase deploy --only functions:routerdesk,hosting:routerdesk --project swiftstream-portal

This corrects two app validation errors: exports rejected because the listed file ID was not a short hexadecimal ID, and existing router files rejected before a Drive copy began. File IDs are now opaque bounded strings rather than assumed hexadecimal values. If a router listing has no ID, the generated export and copy operation use the exact file path from a fresh owner-scoped listing. Supplied non-empty stale IDs still fail. Source name, size and modification metadata are rechecked around the byte read.

Export cleanup uses the actual ID when available, otherwise only the unique generated temporary path. A cleanup failure preserves a successful backup and returns a warning naming the temporary file; remove only that named temporary export manually if RouterOS refuses path-based cleanup. Existing user backup files are never removed or modified by Drive copy.

No frontend, new permissions, new indexes, or new credentials are required for this ID correction. Existing binary-safe transfers, file limits and Drive checksum verification remain in place. Tests cover opaque IDs and name-only listings, owner isolation, stale source detection, exact binary bytes and safe cleanup. Live router execution still needs verification after deployment; this fixes the two reported validation errors without claiming all later router or Drive stages must succeed.
