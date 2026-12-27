# Overview card consistency and data freshness

Merge the complete project into your existing folder, preserving environment files and ROUTERDESK_CREDENTIAL_KEY. This update changes frontend presentation only; no dependency or backend update is needed.

```sh
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

Overview retains its existing cards and layout hierarchy. Card padding, headings, number sizes, metadata spacing, borders and focus indicators are now consistent. Secondary data remains in existing expandable details. Desktop cards align, medium-width screens use a wider monitoring summary, and mobile cards stack. Filters and buttons have larger touch targets; alternating mobile chart time labels are hidden to reduce crowding while retaining start/end labels. Physical-phone visual verification remains after deployment.

New text freshness indicators distinguish live, partial, stale, unavailable, waiting and saved-history states. Sample timestamps are used, with relative age and Philippine-time tooltips. Aggregated labels use the oldest included sample. Genuine zero traffic and zero sessions remain valid readings. Failed sources are not labeled live; partial totals identify incomplete coverage. Saved usage/history is distinguished from live traffic. Missing values never become fabricated zeroes.

Relative age text updates once per second while Overview is visible. This display timer makes no API calls, does not redraw the traffic chart and does not change existing traffic/session/resource/latency polling. Background ping refreshes keep a valid previous result visible. Existing exact times/details remain available; duplicate top-level session timestamp text is hidden in favor of the new relative freshness label.

The workspace-features asset URL is versioned to refresh browser caches. Authentication behavior, monitoring logic, alert policies, permissions, sampling and history calculations are unchanged.

Validation: focused DOM checks passed for valid zero readings, stale/unavailable/partial/empty states, retained ping data during refresh and no metadata API calls. Existing grouped-device UI smoke checks and all six independent-live backend tests passed. Full browser/physical-phone layout verification remains after deployment.
