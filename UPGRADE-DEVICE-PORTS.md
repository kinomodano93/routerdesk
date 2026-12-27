# Display remote ports for multiple VPN devices

Replace only `public/index.html` in your existing RouterDesk Firebase folder, then run:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Reload the site afterward. The Devices table shows hostname:remote-port, for example vpn.centralverze.com:60458 and vpn.centralverze.com:51484. Search includes the port. Details show the complete endpoint as well as the separate hostname and port. Duplicate checks use hostname plus remote port. CSV exports include Remote port and Protocol without credentials; importing these columns pre-fills the connection form.

Firestore already stores host and port separately in uniquely identified device documents. This is a frontend-only update: keep your backend, owner account, encryption secret, and database unchanged. Existing devices do not need to be re-added. Keep entering a hostname without :port in the host input and enter the remote port in its own field.
