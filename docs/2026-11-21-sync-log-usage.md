# Shared-settings log ingestion investigation — 21 November 2026

The Overhead shared-control backend was introduced on 16 November 2026. Before that, browser-local settings did not make these Supabase requests. Flight/Metro feeds do not use this database.

For 20 November 22:34 UTC through 21 November 22:34 UTC, read-only Supabase log aggregates showed:

| Source / path | Events |
| --- | ---: |
| Edge Function `/functions/v1/overhead-control` | 84,311 |
| RPC `/rest/v1/rpc/overhead_read` | 64,524 |
| RPC `/rest/v1/rpc/overhead_compare_swap` | 19,782 |

All listed HTTP results were 200. Edge Function and API gateway attributes accounted for approximately 297 MB of the roughly 301 MB of structured log attributes observed across services in that window. Attribute bytes are diagnostic estimates, not a measurement of invoiced log ingest. Runtime function events sampled separately were automatic Boot/Shutdown events, not application console logging. Security, performance and health advisors reported no findings.

A visible tab read settings every three seconds and also sent a presence heartbeat approximately every 10–12 seconds. Each heartbeat made another read and a compare-and-swap write. Presence was no longer displayed after removing the takeover panel. Up to twice the 19,782 writes, or about 47% of observed relay operations, were therefore avoidable. Old background/test tabs continued polling as well.

## Fix

- Keep fresh, uncached settings reads every three seconds on visible tabs.
- Remove periodic client presence heartbeats.
- Pause hidden tab reads; read immediately when visible or restored from the browser back-forward cache. Durable revision and refresh counters allow catchup.
- Treat old heartbeat requests as read-only unless they renew an active legacy owner's lease.
- Leave publication atomicity, public access, Metro/flight polling, media, and logging of genuine failures intact.

This reduces future request-generated logs. It does not undo ingestion already metered this cycle. Actual savings depend on open/visible tabs and must be assessed over a subsequent comparable usage window; the estimated 47% is based on request counts, not a guaranteed billing reduction.

Verification: client fake-clock tests exercise polling cadence, absence of routine writes, hidden/visible/online/BFCache lifecycle and publication/refresh catchup. Store tests retain legacy lease renewal and remove obsolete writes. Chromium verifies real publishing, independent projectors and Metro behavior.

Reference: [Supabase Logs Ingest](https://supabase.com/docs/guides/platform/manage-your-usage/logs-ingest). Log drains/filtering log-query views do not remove the request workload that creates these ingestion events.
