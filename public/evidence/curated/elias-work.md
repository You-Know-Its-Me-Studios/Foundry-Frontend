# Waymark: an inspectable graph and export

Curated starter material for Elias Rowan, a fictional sample contributor with an illustrative portrait. This explains the supplied source; it is not evidence of a deployed service, completed contract or verified professional history. Prepared with an AI coding assistant and awaiting human review.

## Small enough to explain

Waymark is one HTML file with inline styles and JavaScript. Its places and path links are explicit arrays. A place has an ID, display name and SVG coordinates. A link joins two IDs and records an invented gradient, paved state and optional steps.

The page has no fetch call, geolocation request, account or automatic storage. Its Content Security Policy disables network connections and external resources. The only generated file is the JSON export requested by the person using the page.

## Route calculation

For each consecutive pair in start → waypoints → destination, the prototype runs a shortest-path search over the same graph. It first excludes links that violate the selected step, surface or gradient constraints. Distance is the Euclidean length of each link multiplied by an invented map scale of three meters per SVG unit.

The cheapest remaining path is reconstructed from predecessor IDs. Multiple legs are joined without duplicating their shared endpoint. This simple method may revisit a place when a waypoint requires a detour; it does not solve an optimal traveling-salesperson problem or infer a person’s mobility needs.

If a leg cannot be connected, the route disappears, Save JSON is disabled and the interface names that leg. No old route should remain visible as though it satisfied the new constraints.

## Export contract

The export contains:

- Prototype name and schema version.
- An explicit `fictionalMap: true` marker.
- Start, destination and ordered waypoint IDs.
- The chosen constraints.
- The resulting place-ID path and rounded modeled length.

The browser creates a Blob URL for the current plan, requests a download and revokes that URL afterward. No server confirms a save, and the page does not claim that one occurred.

## Useful checks for a later implementation pass

Check the disconnected 5% river crossing, duplicate waypoint handling, identical start/destination, route changes after removing a waypoint, and exported data after changing a constraint. Confirm that keyboard controls and status text describe the current state. These are proposed checks, not claims that an automated suite or accessibility evaluation has already passed.

## Deliberate limitations

Real route geometry, live closures, slope measurement, surface quality, lighting and crossing access are absent. A real navigation service would need a substantially different data-validation and research contract. This prototype is a place to inspect the interface and routing logic before making those decisions.
