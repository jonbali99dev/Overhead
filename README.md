# Overhead
Personal projector experiment with a browser editor, looping background media, and free live flight-triggered shadows.

## Open
- `/` is the editor. Click the document preview to type. One to three independent columns, size, line spacing, margins, gap, alignment and colours.
- `/projector.html` is the display only. Open projector carries the full text and configuration in its URL fragment. 3:4 portrait is the default; 4:3, 16:9 and Fill are selectable. Fixed ratios are letterboxed, never stretched.
- Same-origin tabs in the same browser sync live through BroadcastChannel and localStorage. A copied link or exported JSON carries a snapshot to another device. There is no cloud settings database or cross-device live sync.
- Projector: F toggles fullscreen, Space tests an inbound plane, Escape clears a plane. Fullscreen button appears on hover/focus. Test inbound/outbound from the editor also reaches open projector tabs. Freeze at centre holds a test shadow for inspection.

## Backgrounds
Solid colour, looping muted YouTube embed, or upload a video/image. YouTube must permit embedding; playback/ads/availability are controlled by YouTube and browser autoplay policy. No video download/proxy. Uploaded media stays in IndexedDB on this browser and origin (250 MB maximum, subject to available browser storage); it is not sent to Vercel, included in exports, or transferred by a link. Re-upload on another device. New uploads replace the previous locally stored file. Clear browser site data removes uploaded media and settings. MP4/H.264 is a practical broadly supported video format. Uploads loop and stay muted; videos and images crop to cover the canvas.

## Shadow and flights
Transparent flight layer: the background/document remain visible. Straight oversized generic silhouette at 80% opacity by default, with Gaussian blur (adjustable). Company/callsign eyebrow, origin–destination headline, model and altitude travel as one unit with the plane. The text is crisp; only the silhouette blurs. Reduced-motion mode holds a static shadow.

Sample Coffee at 37 Sydenham Road uses the location pin from the Google Maps directions linked on https://samplecoffee.com.au/pages/locations-marrickville (-33.912661,151.166547). East-facing display: inbound left to right, outbound right to left. A plausible SYD/YSSY route match determines direction; otherwise heading toward/away from Sydney Airport is used, not climb/descent alone. Exact sound timing needs on-site adjustment.

Live data is free adsb.lol (ODbL 1.0), with visible attribution. No paid API or subscriptions. Aircraft are checked every 10 seconds while the page is visible and tracking enabled. Requests back off on failure. Only fresh, low aircraft within the predicted pass distance trigger. Live animations start within the smaller of the configured lead and half the animation duration; the animation playhead catches up so the shadow crosses centre at the predicted trigger-zone pass. A shorter lead starts the animation partway through. Existing zone offsets still apply. No global cooldown. A following live plane may replace the preceding shadow after it crosses centre; its exit is shortened when needed. Manual/frozen previews finish or are cleared before live flights resume. Aircraft cooldown remains 30 minutes. Leave one projector tracking for routine use, and turn editor tracking off/close the editor when not needed to avoid duplicate polling. Nothing polls with the page closed.

Routes use adsb.lol's inferred route endpoint, based on VRS standing data. Only a plausible two-airport match is shown, explicitly labelled Estimated route. It is not a confirmed live itinerary. Unknown, failed or ambiguous matches display Route unavailable. The route service was returning errors during development; no paid fallback is used. Route requests are limited to up to three approaching aircraft, cached per browser for 10 minutes and at CDN where possible. Server requests have timeouts; route failure does not stop the plane. Live routes are prefetched as aircraft approach. Demo routes are clearly labelled Simulated flight.

## Development and deployment
Node 22+: `npm run dev`, http://localhost:3000. No dependencies. `npm test` and `npm run build`.
GitHub jonbali99dev/Overhead, main deploys to Vercel overhead-flight. Framework Other; output public; Node API functions in api/. No environment variables. Hobby is for personal noncommercial use; review hosting/data terms before a permanent commercial deployment. Project protection is managed by Vercel.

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

Metro controls are available near the bottom of the main `/` editor, immediately before Settings. They control the regular projector and `/sample` in the same browser. The bar is off by default on regular routes. The older `/dev/metro` editor and `/dev/metro/display` projector remain available for isolated development testing. Development settings, display broadcasts, refresh requests and flight diagnostics use separate browser storage keys so testing cannot change the venue display. The existing menu and aircraft layer continue to run. The bar is a single compact text row. **Resize main screen above bar** is on by default: the complete original canvas is scaled proportionally into the space above the bar, preserving its aspect ratio and all four edges. Disable that option to overlay the bar; bottom clocks and flight attribution move above it in overlay mode. Turning the bar off restores the full canvas.

The single-line Metro-style bar shows Sydenham departures in two blocks: Tallawong and Bankstown. It includes a locally drawn Metro mode roundel, next departure and up to two following services. Toggle it in the editor or press M on a projector. Metro settings sync between tabs in the same browser, with regular and development routes stored separately; they are independent of exported flight configuration and are not transferred between devices.

Live mode uses the official TfNSW Trip Planner Departure API through `/api/metro`. Add the private `TFNSW_API_KEY` in Vercel's **Production** environment for the main site or **Preview** for branch testing (then redeploy). Create the key in your own verified TfNSW account; never put it in a URL, browser settings or Git. Optional `TFNSW_SYDENHAM_STOP_ID` sets a validated numeric departure-monitor station ID; otherwise the server resolves Sydenham with Stop Finder and caches that ID for a day. Requests use Sydney local date/time, M1 destination filtering, estimated times when available and explicitly labelled scheduled times otherwise. Only those two termini are displayed; short workings and replacement buses are not relabelled as through services.

The browser polls every 30 seconds while enabled and visible, backs off on failure, removes departed services between polls, and stops displaying cached times after 90 seconds. Missing credentials/errors display a clear unavailable state; they never silently switch to demo. Explicit Demo mode (or `?metro=demo`) shows clearly marked simulated times for visual review. API keys stay server-side. Data attribution: Transport for NSW. This personal development display is not an official TfNSW departure board.

Setup reference: https://opendata.transport.nsw.gov.au/developers/userguide
Departure API documentation: https://opendata.transport.nsw.gov.au/blog/buildboard

Validation: `npm test`, `npm run build`, and local headless Chromium checks of regular-route isolation, development desktop/mobile layouts, toggle and cross-tab sync, demo/live/unconfigured states. Browser departure responses were simulated; live upstream verification requires the TfNSW key.

Compact-bar verification includes main-editor control placement, inline layout, preserved full-canvas aspect ratio and bottom edge in resize mode, overlay/full-size restoration, cross-tab projector sync, viewport resizing and unchanged flight previews.

Metro background opacity is adjustable from 0–100% in the main Metro controls (default 85%). Only the bar background fades; destination text, departure times and the logo retain their opacity. Opacity changes save and sync between same-browser tabs without restarting the departure feed. Direction arrows have been removed.

## Display fonts and stretch mode

The final editor section selects the document/overlay font and saves it with the existing display configuration, links and JSON exports. Automatic defaults to **Diatype Variable** for Sample and **Nunito Sans** for documents. Sample's public Cargo page was inspected in Chromium: its headings use `Diatype Variable`, loaded from Cargo's `Cargo-DiatypePlusVariable.woff2` (plus the italic file). The display references those same hosted resources with Arial fallback if unavailable; font binaries are not copied into the repository. The embedded menu retains its Cargo typography, independent of the selector. Font selection also applies to flight labels, clock and the Metro bar; the editor UI is unchanged.

**Stretch resized screen to fill width** is an optional Metro control, off by default. With resizing and the bar enabled, it fills the complete width and remaining height above the bar, which changes the original aspect ratio. Disable stretch to preserve the canvas proportions. The option saves/syncs with the Metro settings and has no effect in overlay mode or when the bar is off.
