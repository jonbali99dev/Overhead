# Overhead — cloud handoff

Source handoff updated 21 November 2026 for [PR #16](https://github.com/jonbali99dev/Overhead/pull/16). Repository `jonbali99dev/Overhead`, main; app https://overhead-flight.vercel.app. At this handoff's preparation, the application PR is pending merge/production verification; the Supabase push migration is applied. The [handbook overview](https://github.com/jonbali99dev/cloud-handbook/blob/main/projects/overhead/overhead-overview.md) records the verified release revision after rollout.

## Architecture and workflow

`public/` holds editor/projector UI; `api/` Vercel Node endpoints; `lib/` backend logic. Aircraft use adsb.lol, Metro uses TfNSW. Supabase Overhead `qglniorbhdacbgjusqoa` stores the private shared singleton/media behind the authenticated server relay; it is independent of Studio's database.

Drafts remain local until **Publish Changes**. Publishing saves atomically, then a SECURITY INVOKER database trigger broadcasts only counters on the public Realtime topic. Screens fetch the authoritative saved API state before applying changes or refreshing. No periodic settings polling or presence writes remain. Successful joins/reconnects and visible-tab/BFCache return check saved settings. Hidden tabs disconnect; stale reads are fenced and pending notifications coalesce. Dirty drafts and concurrent publication ordering are preserved. Aircraft/Metro polling and browser-local flight diagnostics are separate and unchanged.

The user requested removal of Force refresh. The preview now says to refresh the projector browser manually if an update is missed. Normal browser refresh uses existing no-store headers; no history/cache purge is needed. Realtime reconnects automatically, including terminal channel closure; manual refresh is the outage fallback. Code releases are detected during settings reads, not a timed release check.

`/sample` is passive; `/test` and Preview are isolated. Metro has independent combined-group positions, wall cushions, logo lock, text/height and per-direction departure counts (PR #14). Projectors independently predict aircraft timing; video/animation frames are not synchronized. Physical venue timing remains an on-site check.

## Access and setup

The owner explicitly chose public editor/projector access on 16 November; Vercel deployment protection is disabled. Do not restore login requirements without a new user request. Supabase singleton/read/CAS/trigger functions and media remain private. Keep `OVERHEAD_SYNC_URL`, `OVERHEAD_SYNC_SECRET` and `TFNSW_API_KEY` server-side, Production-scoped; optional `TFNSW_SYDENHAM_STOP_ID`. The browser gets only a publishable Realtime key, URL and topic, never server credentials or private state in broadcast events.

Node >=22: `npm ci`, `npm run build`; official `@supabase/realtime-js` and esbuild versions are pinned with a lockfile, and the client bundle is built locally. Isolated development: `OVERHEAD_LOCAL_SYNC=1 npm run dev`, with a local-only guarded SSE transport. Do not use the live singleton for experiments. Migration `supabase/migrations/20261121231729_overhead_control_push.sql` is applied and recorded in Supabase history; old clients remain compatible. Rollback: remove the trigger and restore the previous polling client release; manual browser refresh remains available while investigating.

## Verification and next actions

60 Node tests and the build pass. Independent review findings for delayed publish responses and terminal channel closure have regression coverage. Browser checks cover separate editors/projectors, manual refresh, draft retention, passive controls, Metro, mobile bounds and zero idle settings requests. The installed trigger delivered exact metadata through a real anonymous Realtime subscription using an isolated temporary table/topic under service_role; venue settings were untouched. Private table/trigger execution remain denied to anon; security/performance advisors report no findings. Production browser/source identity verification occurs after merge and is recorded in the handbook/release report.

Compare a later full usage day with the 84,000/day relay-request baseline before claiming a specific ingestion reduction. Realtime connections/publications still generate some logs. Flight diagnostics are local and do not drive Supabase ingestion.

## Shared skills and references

Read `AGENTS.md`, `README.md`, `docs/shared-control.md` and `DESIGN.md`. Repository skills/source hashes are under `.agents/skills` and `.agents/skills-lock.json`; these are instructions, not runtime synchronization. Aircraft research/source/license remain in `public/aircraft/NOTICE.md` and `LICENSE`. No old research chat is required for attribution.
