# Overhead — cloud handoff

Verified: 16 November 2026. Repository jonbali99dev/Overhead, main. App URL: https://overhead-flight.vercel.app. PR #13 is merged and its Publish Changes workflow is present in main. Live authentication was not exercised in this audit.

## Architecture

public/ holds editor/projector UI and client tracking; api/ holds Vercel Node endpoints; lib/ holds backend logic. Aircraft come from adsb.lol, Metro departures from TfNSW. Supabase Overhead project qglniorbhdacbgjusqoa stores shared control state/private media through an authenticated server relay. It is independent of Studio's database. Read README.md and docs/shared-control.md before changes.

Editor drafts remain local until explicit publication. Publishing updates saved settings and refreshes passive projectors. /sample is a projector route; /test and Preview deployments are isolated. Multiple projectors independently predict aircraft timing; video/animation frames are not synchronized. Physical venue timing remains an on-site check.

## Access and setup

Use Vercel Authentication for All Deployments, including production. Authorized owner login is needed on controller/projector devices. Keep OVERHEAD_SYNC_URL, OVERHEAD_SYNC_SECRET and TFNSW_API_KEY in server/service settings; no privileged key belongs in browser code. Preserve the relay's authentication and private storage controls. Optional station override: TFNSW_SYDENHAM_STOP_ID.

No dedicated saved Overhead cloud environment was exposed. A fresh cloud task can clone this repository through the connected GitHub service; Node >=22 is required. No npm dependencies are needed. For isolated development: OVERHEAD_LOCAL_SYNC=1 npm run dev. Never point an experiment at the live settings record by convenience.

Checks: npm test and npm run build; relevant independent browser sessions for sync/control work. This documentation update used path review and git diff --check; no app tests were rerun because app code did not change.

## Features and historical research

Aircraft SVG source, modifications and license are preserved in public/aircraft/NOTICE.md and LICENSE; no need to keep an old research chat active solely for attribution. Metro and media/control setup are covered by the canonical README and shared-control guide.

Handbook feature map: https://github.com/jonbali99dev/cloud-handbook/tree/main/projects/overhead/features.


## Shared skill setup

Repository-scoped skills and a documentation-impact PR template are installed under .agents/skills and .github/PULL_REQUEST_TEMPLATE.md. Read AGENTS.md for task routing; UI projects also record DESIGN.md. Reviewed source/version/file hashes are in .agents/skills-lock.json; the canonical pack and safe installer live in jonbali99dev/cloud-handbook. These are task instructions, not a new runtime dependency or automatic handbook synchronization service.
