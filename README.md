# Overhead
Personal projector experiment with a browser editor, looping background media, and free live flight-triggered shadows.

## Open and control
- `/` and `/control` are the editor. Change settings in the local preview, then click **Publish Changes**. The last explicit publication wins; no takeover or version controls are needed. **Last edited** shows the saved publication time in Sydney time.
- Publishing stores the full display setup and automatically refreshes connected projectors. If a projector misses an update, refresh its browser manually; there is no Force refresh button.
- Settings are collapsible. Clock, Metro and live flight checkboxes remain available when collapsed. Copy/open projector links sit above the preview. Settings may be imported into a draft.
- `/sample`, `/projector` and `/projector.html` are passive displays of the same saved setup, including source, Metro and font. They have no app controls. Use browser fullscreen/kiosk on the display device.
- Editors with an unsaved draft retain it when another device publishes; editors without a draft follow saved settings. Projectors catch up after reconnecting. Settings and refresh requests are stored centrally; URL snapshots and browser caches do not override them.
- `/test`, `/test/display`, legacy `/dev/metro` routes and Preview deployments stay isolated from the live backend. Test mode retains local browser settings behavior.
- Existing pages need one ordinary refresh to install this version. There are no timed release checks: new code is detected on the next settings read, push reconnect or manual browser refresh. When detected, reload waits until there is no draft or animation in progress. Test flight buttons affect the editor preview only.

The shared backend and its activation steps are described in [Shared control setup](docs/shared-control.md). The owner explicitly chose public access for both editor and projector; deployment protection is disabled. The database and storage remain private behind the server relay.

## Backgrounds
Solid colour, looping muted YouTube embed, or upload a video/image. YouTube must permit embedding; playback/ads/availability are controlled by YouTube and browser autoplay policy. No video download/proxy.

In live mode, uploads are stored in a private Supabase bucket and shared across devices through signed upload/download URLs (250 MB maximum). Uploads go directly to storage rather than through the Vercel request-body limit. Media IDs are included in shared settings; the private database credentials never enter the browser. Uploaded files in isolated test mode remain in that browser's IndexedDB and are not sent to the live system. Old local live backgrounds are uploaded on first publication if the controller device still has the file; otherwise choose the correct file or another background before publishing. MP4/H.264 is a practical broadly supported video format. Background media loops, stays muted and crops to cover its original canvas.

## Shadow and flights
Transparent flight layer: the background/document remain visible. Straight oversized generic silhouette at 80% opacity by default, with Gaussian blur (adjustable). Company/callsign eyebrow, origin–destination headline, model and altitude travel as one unit with the plane. The text is crisp; only the silhouette blurs. Reduced-motion mode holds a static shadow.

Sample Coffee at 37 Sydenham Road uses the location pin from the Google Maps directions linked on https://samplecoffee.com.au/pages/locations-marrickville (-33.912661,151.166547). East-facing display: inbound left to right, outbound right to left. A plausible SYD/YSSY route match determines direction; otherwise heading toward/away from Sydney Airport is used, not climb/descent alone. Exact sound timing needs on-site adjustment.

Live data is free adsb.lol (ODbL 1.0), with visible attribution. No paid API or subscriptions. Aircraft are checked every 10 seconds while the page is visible and tracking enabled. Requests back off on failure. Only fresh, low aircraft within the predicted pass distance trigger. Live animations start within the smaller of the configured lead and half the animation duration; the animation playhead catches up so the shadow crosses centre at the predicted trigger-zone pass. A shorter lead starts the animation partway through. Existing zone offsets still apply. No global cooldown. A following live plane may replace the preceding shadow after it crosses centre; its exit is shortened when needed. Manual/frozen previews finish or are cleared before live flights resume. Aircraft cooldown remains 30 minutes. Live master editors do not independently poll/trigger aircraft; tracking runs on projector screens. Each projector predicts its own live flight timing; settings and explicit demo commands are shared, not frame-locked animation/video playback. Nothing polls with the page closed.

Routes use adsb.lol's inferred route endpoint, based on VRS standing data. Only a plausible two-airport match is shown, explicitly labelled Estimated route. It is not a confirmed live itinerary. Unknown, failed or ambiguous matches display Route unavailable. The route service was returning errors during development; no paid fallback is used. Route requests are limited to up to three approaching aircraft, cached per browser for 10 minutes and at CDN where possible. Server requests have timeouts; route failure does not stop the plane. Live routes are prefetched as aircraft approach. Demo routes are clearly labelled Simulated flight.

## Development and deployment
Node 22+: `npm ci`, then `npm run build`. Use `OVERHEAD_LOCAL_SYNC=1 npm run dev` at http://localhost:3000 for isolated local settings/push. `npm test` and `npm run build` verify source. The pinned official Realtime client is bundled locally; the build needs its pinned esbuild dependency.
GitHub jonbali99dev/Overhead, main deploys to Vercel overhead-flight. Framework Other; output public; Node API functions in api/. Live control additionally requires OVERHEAD_SYNC_URL and OVERHEAD_SYNC_SECRET; Metro requires TFNSW_API_KEY. See setup documentation. Hobby is for personal noncommercial use; review hosting/data terms before a permanent commercial deployment. Project protection is managed by Vercel.

## Aircraft silhouettes

The shadow uses solid, model-specific contours adapted from
[RexKramer1/AircraftShapesSVG](https://github.com/RexKramer1/AircraftShapesSVG).
81 SVGs live in `public/aircraft/`; `public/aircraft-shapes.js` contains the
same contours for synchronous rendering. Popular missing variants resolve
to documented approximations in `aircraftShapeAliases` in `public/flight.js`.
The SVGs preserve proportions, omit internal accents, and remove narrow rear
fin projections. Thickness now adds a small contour expansion.

See [asset attribution and modifications](public/aircraft/NOTICE.md) and
[GPL-3.0 license](public/aircraft/LICENSE). To regenerate, install Python
`svgpathtools` and run `python scripts/generate-aircraft.py /path/to/AircraftShapesSVG`.


## Flight diagnostics

Each browser keeps the latest 2,000 tracking decision changes in localStorage, saved every 10 seconds and when leaving the page. Use **Export flight diagnostics** in the editor on the same device/browser. Alternatively, in the display's browser console, run `overheadDiagnostics.entries()` to inspect or `overheadDiagnostics.export()` to obtain JSON. Records include UTC time, aircraft/callsign, exclusion or waiting reason, and predicted pass/time within the animation when displayed. Sydney local time is UTC+11 in November. Diagnostics are local to that browser/device, not uploaded or synced. Hidden pages do not process flight decisions. The nearby count describes feed aircraft, not eligible triggers.

The strict position-age and feed freshness limits remain unchanged; missing upstream coverage cannot be recovered. Closely spaced aircraft can shorten an exit animation; a flight that expires while a manual preview or earlier plane is still before centre may still be missed and is logged. Calibrate lead/zone offsets against several real passes before changing coverage or freshness limits.

## Metro departure bar

Metro controls are available near the bottom of the main `/` editor, immediately before Settings. They control all live projectors through the shared settings record. The bar is off by default on regular routes. The older `/dev/metro` editor and `/dev/metro/display` projector remain available for isolated development testing. Development settings, display broadcasts, refresh requests and flight diagnostics use separate browser storage keys so testing cannot change the venue display. The existing menu and aircraft layer continue to run. The bar is a single compact text row. **Resize main screen above bar** is on by default: the complete original canvas is scaled proportionally into the space above the bar, preserving its aspect ratio and all four edges. Disable that option to overlay the bar; bottom clocks and flight attribution move above it in overlay mode. Turning the bar off restores the full canvas.

The single-line Metro-style bar shows Sydenham departures in two blocks: Tallawong and Bankstown. It includes a locally drawn Metro mode roundel, next departure and up to two following services. Toggle it in the editor or press M on a projector. Metro settings sync across devices as part of the live record and are included in new JSON exports. Older JSON imports without Metro options retain the current Metro setup. Test/development settings remain browser-local.

Live mode uses the official TfNSW Trip Planner Departure API through `/api/metro`. Add the private `TFNSW_API_KEY` in Vercel's **Production** environment for the main site or **Preview** for branch testing (then redeploy). Create the key in your own verified TfNSW account; never put it in a URL, browser settings or Git. Optional `TFNSW_SYDENHAM_STOP_ID` sets a validated numeric departure-monitor station ID; otherwise the server resolves Sydenham with Stop Finder and caches that ID for a day. Requests use Sydney local date/time, M1 destination filtering, estimated times when available and explicitly labelled scheduled times otherwise. Only those two termini are displayed; short workings and replacement buses are not relabelled as through services.

The browser polls every 30 seconds while enabled and visible, backs off on failure, removes departed services between polls, and stops displaying cached times after 90 seconds. Missing credentials/errors display a clear unavailable state; they never silently switch to demo. Explicit Demo mode (or `?metro=demo`) shows clearly marked simulated times for visual review. API keys stay server-side. Data attribution: Transport for NSW. This display is not an official TfNSW departure board.

Setup reference: https://opendata.transport.nsw.gov.au/developers/userguide
Departure API documentation: https://opendata.transport.nsw.gov.au/blog/buildboard

Validation: `npm test`, `npm run build`, and local headless Chromium checks of regular-route isolation, development desktop/mobile layouts, toggle and cross-tab sync, demo/live/unconfigured states. Browser departure responses were simulated; live upstream verification requires the TfNSW key.

Compact-bar verification includes main-editor control placement, inline layout, preserved full-canvas aspect ratio and bottom edge in resize mode, overlay/full-size restoration, cross-tab projector sync, viewport resizing and unchanged flight previews.

Metro background opacity is adjustable from 0–100% in the main Metro controls (default 85%). Only the bar background fades; destination text, departure times and the logo retain their opacity. Opacity changes save and sync through shared control in live mode (or same-browser tabs in test mode) without restarting the departure feed. Direction arrows have been removed.

## Display fonts and stretch mode

The final editor section selects the document/overlay font and saves it with the existing display configuration, links and JSON exports. Automatic defaults to **Diatype Variable** for Sample and **Nunito Sans** for documents. Sample's public Cargo page was inspected in Chromium: its headings use `Diatype Variable`, loaded from Cargo's `Cargo-DiatypePlusVariable.woff2` (plus the italic file). The display references those same hosted resources with Arial fallback if unavailable; font binaries are not copied into the repository. The embedded menu retains its Cargo typography, independent of the selector. Font selection also applies to flight labels, clock and the Metro bar; the editor UI is unchanged.

**Stretch resized screen to fill width** is an optional Metro control, off by default. With resizing and the bar enabled, it fills the complete width and remaining height above the bar, which changes the original aspect ratio. Disable stretch to preserve the canvas proportions. The option saves/syncs with the Metro settings and has no effect in overlay mode or when the bar is off.

## Cloud handoff

Start with [the cloud overview](docs/handoffs/overhead-overview.md) for architecture, access requirements and current continuity notes.

## Metro wall layout
Open **Metro departures** in the editor. Enable **Keep destination and times together** to move Tallawong and Bankstown independently with their position sliders. Positions travel across the available bar; they stop before groups collide. The spacing slider adjusts the destination-to-time gap. **Lock Metro logo on the left** keeps it at the left wall cushion; unlocked, it travels with Tallawong.

Text size (75–200%) changes the bar height. Left/right wall cushions (0–25%) and bottom cushion (0–10%) are measured against the projected screen width, so preview and projector agree. Each direction can show 1–5 departures, subject to the feed and available room. Later times are hidden first when space is tight; directions stack if their soonest departures cannot fit together. On extreme wide/short canvases, optional times are removed and, if needed, text and bottom padding are fitted so the bar leaves at least 20% of the canvas for the main display. The editor explains when a fallback is active. The screen resize option reserves the full bar height, including bottom cushion; overlay mode raises bottom clock/attribution above the bar. Existing saved settings keep the original layout until these controls are changed and **Publish Changes** is clicked.

Browser check: install Playwright and Chromium, then run `node scripts/check-metro-layout.cjs`. Set `PLAYWRIGHT_MODULE_PATH` and `CHROMIUM_PATH` when installed outside the project. It uses an isolated local store and mocked external feeds, and never changes the production display.

## Push settings updates
Settings are read on load, push subscription/reconnection, meaningful notifications, visible-tab return, online recovery or manual browser refresh. There is no periodic settings polling or presence heartbeat. Supabase Realtime keeps a WebSocket connection open while visible; its small keepalives do not read the settings database. Hidden pages disconnect. If live updates are unavailable, refresh the projector browser manually. Metro/aircraft polling stays independent.

The database trigger broadcasts only revision counters after publication/refresh changes, never settings, server credentials or private media URLs. All events are hints; browsers fetch the authoritative API record before acting. The public publishable key grants no direct access to the private singleton. Preview deployments never subscribe to the live channel. Explicit local testing uses a local-only SSE adapter.

The polling backend introduced on 16 November caused automatic Edge Function/RPC logs. See [the investigation](docs/2026-11-21-sync-log-usage.md). Push removes the remaining idle settings reads; connection, publication and error logs still exist. Actual ingestion savings require a comparable post-deployment usage window.
