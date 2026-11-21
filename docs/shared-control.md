# Shared control

## User workflow

1. Open `/control`, adjust the preview and click **Publish Changes**. The last accepted publication becomes the saved setup. **Last edited** displays its Sydney timestamp. Background uploads migrate to shared media before publishing.
2. Publishing automatically reloads projectors. If a screen misses the notification, refresh its browser manually; there is no Force refresh button. A durable refresh counter handles reconnects even after transient commands expire.
3. Use the permanent `/sample` projector link. Live hash snapshots are ignored and projectors have no controls. Editors keep unsaved drafts when another editor publishes; clean editors follow the latest saved settings.
4. Every settings section collapses; Clock, Metro and live flight checkboxes remain accessible when closed. Import prepares a draft. Aircraft tests remain in the preview.
5. `/test` and Preview deployments are isolated and cannot use live control/media APIs.

No lease or version operation is exposed in the editor. Legacy lease-gated endpoints remain for old clients during rollout; an explicit publish revokes their lease to fence stale autosaves. The owner explicitly chose public editor/projector access. Publishing still passes the server’s same-origin JSON and input validation checks.

## Storage and authentication

- Supabase holds one private JSON record and a monotonically increasing storage generation. `overhead_compare_swap` updates only the expected generation. The server retries concurrent controller operations, and explicit publications serialize in acceptance order.
- The database table is in `overhead_private`, has RLS enabled, and grants no access to public/anon/authenticated roles. Public-schema read/CAS functions use `SECURITY INVOKER` and may only be executed by `service_role`.
- A Supabase Edge Function is the server-only relay. It authenticates a high-entropy Vercel-held secret by SHA-256 digest before using Supabase's runtime-injected server credential. The digest is non-secret. No privileged Supabase credential is retrieved, committed or passed to the browser.
- `verify_jwt` is false specifically because the function implements its own server-key authentication. Missing or wrong credentials are rejected. Do not remove that check.
- Vercel deployment protection is disabled at the owner's explicit request. Editor and projector routes are public. Supabase state/media remain private: only Vercel's server relay credential can use the private read/CAS functions; browser writes require same-origin JSON and a valid per-page identity.
- Private `overhead-media` storage signs direct uploads (up to 250 MB) for unique UUID paths. Projectors receive one-hour read URLs, renewed while playing; media IDs rather than signed URLs are saved in configuration.

## Provisioning

Provisioned: **Overhead**, project `qglniorbhdacbgjusqoa`, in **SlurpsUp**, Sydney (`ap-southeast-2`), with a quoted project cost of **$0/month**. Quiznight is unchanged. The two sync environment variables are scoped to Vercel Production only.

1. Apply `supabase/control-schema.sql` to the new project's database and run security advisors. Verify anon cannot read tables or invoke read/CAS functions.
2. Generate a fresh random 256-bit server secret. Set the `allowedHash` value in `supabase/relay.ts` to its SHA-256 hex digest, and deploy it as `overhead-control` with `verify_jwt: false`. Never replace the digest with the secret itself.
3. Store `OVERHEAD_SYNC_SECRET` as a private Vercel Production environment variable and `OVERHEAD_SYNC_URL` as the function's HTTPS URL. Do not add these to Preview; preview writes are blocked in code regardless.
4. Apply `supabase/migrations/20261121231729_overhead_control_push.sql`. Configure `public/push-config.js` with the project URL, an active **publishable** key and the matching topic; never use a server/service-role key. Run security advisors.
5. Redeploy production, then verify `/api/control` returns an uninitialized record with the correct deployment release. Publish the real venue setup from the correct device. Verify a second browser reads it, publishing refreshes the projector and a reconnect catches up.

No migration silently imports an arbitrary browser's setup. If storage is unavailable, live editors remain read-only and projectors retain their last known state.

## Local development and checks

`OVERHEAD_LOCAL_SYNC=1 npm run dev` uses a process-local test store only outside deployed environments. It is deliberately disabled for deployed builds and is not a production fallback. Use the explicit local store for development; it also enables `/api/control-events`, a local SSE adapter. Preview and non-local builds cannot use this adapter. Keep secrets out of tracked files.

`npm test` covers state seeding, takeover, lease expiry, stale settings, compare-and-swap races, response redaction, same-origin validation, media publication and preview write isolation. `npm run build` emits public deployment metadata and runs syntax checks. Browser QA uses independent contexts for controller A, controller B, projector and sandbox, and verifies source/Metro/font sync, stale reply fencing, offline recovery, remote commands, passive projector controls and release-triggered reload.

## Caching and releases

Pages and APIs are served without browser caching. Unchanged-state reads omit the configuration payload. Settings reads include a release marker; there is no periodic release check. On a push/reconnect or manual refresh, a new release can be detected and reload waits until there is no dirty draft or active animation. A local wait timer never reads the database. Last-known local state is only an offline rendering fallback, never an automatic cloud write. The source build emits public deployment metadata with no secrets.

## Push delivery and log volume
The private singleton has a SECURITY INVOKER trigger that sends `changed` to the public Broadcast topic only when revision, refreshVersion or commandSeq changes. The payload contains counters only. No additional private-table/function grants are given to browser roles. Trigger execution stays within the existing server role. Realtime’s `send` helper captures delivery errors so durable publication can still succeed; manual browser refresh is the fallback if push is unavailable.

The pinned official Realtime client reconnects channel errors automatically. Unexpected terminal CLOSED events recreate the channel with bounded exponential backoff. Successful joins trigger a fresh read, closing missed-event gaps. On hide or page exit, the connection and old reads are cancelled; return/online/BFCache reconnect and fetch. Notifications during a pending read coalesce into a fresh follow-up read. Events never supply authoritative state or directly reload screens.

There are no periodic settings reads, read-cache TTLs or periodic presence writes. WebSocket keepalives keep the transport alive without reading the singleton. Legacy heartbeat requests remain read-only unless renewing a valid legacy lease. Genuine error and connection logs remain, and actual ingestion savings depend on traffic. Metro/aircraft fetching is unchanged.
