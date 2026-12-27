# Automatic interface traffic units

Replace public/index.html in an installation already using the independent-live update, then deploy Hosting only:

```bash
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Refresh with Ctrl+Shift+R. No backend change is needed for formatting. If you have not deployed the independent-live backend yet, use the complete routerdesk-independent-live-update.zip package and its backend-first deployment guide; the current HTML calls its separate live endpoints.

Interface traffic values below 1,000 Mbps stay in Mbps; values at/above 1,000 Mbps use Gbps with one decimal (1,200 Mbps becomes 1.2 Gbps). RX and TX are formatted independently. This applies to the overview Interface traffic value, Network Traffic averages/peaks, chart hover text, chart/status labels and Devices traffic column. Chart axes already supported Gbps and now use the shared formatter. PPPoE and historical plots retain their explicitly labeled units.

Raw rates, chart calculations, stored database values and CSV exports remain in Mbps. This is display formatting only. Existing 91 automated tests and simulated UI checks pass, including 999/1000/1200 Mbps, mixed RX/TX units and unchanged underlying values.
