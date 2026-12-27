# Devices inventory UI update

Merge the complete updated project into your existing Firebase folder, preserving environment files and ROUTERDESK_CREDENTIAL_KEY. This is a frontend-only change.

```sh
firebase deploy --only hosting:routerdesk --project swiftstream-portal
```

The Devices inventory now has a clearer name/status hierarchy, secondary model/location metadata, and consistently spaced mobile cards. Hostname plus forwarded remote port remains visible. Unknown resource values show a dash instead of an invented zero. Stale resource values remain last-known data; tooltips clarify their status.

The Sort devices selector offers natural name A–Z/Z–A, connection status needing attention first, and ascending/descending CPU or memory. Resource sorting uses fresh measurements and places unknown/stale measurements last. Sorting operates on a filtered copy and never reorders the underlying device array, preserving existing action indices and polling/device identity. Desktop and mobile share the same group/status/search/sort pipeline. Search includes name, model, endpoint, location, group and connection status text. Counts distinguish group matches from total inventory.

Search, status and sorting stay visible under the pinned header while scrolling. Desktop table scrolling is confined to its horizontal wrapper. Mobile controls use a single-column search field and consistent touch targets. Actual phone/desktop visual verification remains after deployment.

Both views use a native expandable Actions control. Open details is a real device link; management remains owner-only and uses existing handlers. The old mobile View device details control that opened the management modal is replaced with an actual details link. Menus remain open through live renders, preserve keyboard focus, and close on Escape or selecting an action. Opening a menu does not trigger router requests. Export keeps its existing complete-inventory behavior and is labeled by tooltip.

No monitoring intervals, credentials, device records, backend permissions or authentication persistence are changed. The frontend asset URL is versioned for cache refresh. Validation: 264 backend tests passed; DOM checks cover natural/resource/status sorting, unchanged device-array order, shared desktop/mobile filters, safe metadata, correct sorted action targets, mobile menu preservation, Escape, read-only permissions and real device links. Existing grouped-device and 22-route auth-refresh checks passed.
