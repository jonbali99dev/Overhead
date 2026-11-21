# Push Settings Implementation Plan
> Execute inline using superpowers:executing-plans and an independent final review.
**Spec:** docs/superpowers/specs/2026-11-21-push-settings-design.md
**Goal:** Remove continuous settings reads while retaining reliable publish/force refresh.
**Architecture:** Private DB trigger → public metadata-only Broadcast → fresh API read. Pinned Realtime client bundled with esbuild. Local SSE adapter for isolated development only.
## Constraints
No private row grants, server-key exposure, aircraft/Metro cadence changes, timed settings fallback or modified venue settings during testing.
## Tasks
1. Client tests RED→GREEN: idle zero reads, ready/change authoritative fetch, reconnect/visibility/BFCache, notification/read race, dirty drafts, local delayed code reload. Add transport, dependency lock and build.
2. Add least-privilege trigger migration; verify real isolated-topic broadcast and unchanged private table permissions/advisors. Verify local browser multi-editor publication, force refresh, offline reconnect and idle read count.
3. Independent review; fix important findings, full test/build pass, enhancement PR and merge main (authorized), verify production push connection and no idle settings reads without changing saved settings.
## Review focus
Missed notification during subscription/read; old connection callbacks after hide/stop; disconnected publisher durability; push outage with manual fallback; preview/local isolation; credential leakage; no background read loop.
