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

Live data is free adsb.lol (ODbL 1.0), with visible attribution. No paid API or subscriptions. Aircraft are checked every 10 seconds while the page is visible and tracking enabled. Requests back off on failure. Only fresh, low aircraft within the predicted pass distance trigger. Global cooldown 45s; aircraft cooldown 30 minutes. Leave one projector tracking for routine use, and turn editor tracking off/close the editor when not needed to avoid duplicate polling. Nothing polls with the page closed.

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
