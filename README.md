# Overhead
A personal flight-triggered projector experiment. An oversized generic jet crosses the screen immediately, without dimming the background first. Flight details remain legible above it. No microphone, account, database or paid API.

## Run
Node 22+: `npm run dev`, open http://localhost:3000. No dependencies to install. `npm test` checks the closest-approach trigger; `npm run build` checks syntax.

## Deploy
Push the contents of this folder to GitHub. Import repository into Vercel, framework Other, build `npm run build`, output `public`. Vercel automatically deploys `api/aircraft.js` as a Node function. No environment variables needed. The supplied vercel.json configures these settings.

## Use
Start with Send a plane (clearly simulated data). Start live tracking opts into free adsb.lol requests every 10 seconds while the page is visible. Press P for projector mode, F for fullscreen, Space to simulate a pass; Escape restores controls. `/?projector` opens directly in display mode. Fullscreen still needs a gesture. Keep screen/browser awake through OS settings.

Tune the trigger: set exact site coordinates (the default -33.91,151.16 is approximate Marrickville, NOT a verified Sample pin), closest horizontal pass distance, maximum altitude, lead time, animation duration. Preferences are stored in this browser. No menu integration yet. The illustration is a generic twin-engine jet, not type-specific. Live route/destination is not available from this basic feed and is never guessed.

## Data and limits
Live data © adsb.lol contributors, ODbL 1.0: https://www.adsb.lol/ and https://opendatacommons.org/licenses/odbl/1-0/. Attribution is visible in controls and on live flyovers. Free service is best effort with dynamic rate limits; contact the operator before production use as requested by its API docs. No paid fallback or subscriptions. Feed errors back off to 120 seconds; unknown and stale positions never trigger. The client estimates straight-line closest approach from fresh positions, not noise arrival or guaranteed overflight. Adjust on site.

One visible screen polls at most 360 times/hour, before errors/backoff; close or pause when unused. Vercel quotas still apply. This prototype is for personal noncommercial use on Hobby; a future café installation needs a hosting/usage review.

Per-aircraft cooldown: 30 minutes. Global gap between flyover starts: 45 seconds. No server polling while the screen is closed. Positions are queried within 12 nautical miles; no route database is kept. Timing depends on feed latency, coverage, turns and browser throttling. Animation uses left/right direction from aircraft heading; it is not a compass alignment of the wall. Reduced-motion users see a static silhouette during the flyover.
