# Shared control

## User workflow

1. Open `/control`, adjust the preview and click **Publish Changes**. The last accepted publication becomes the saved setup. **Last edited** displays its Sydney timestamp. Background uploads migrate to shared media before publishing.
2. Publishing automatically reloads projectors. **Force refresh** also reloads them, without saving a draft. A durable refresh counter handles reconnects even after transient commands expire.
3. Use the permanent `/sample` projector link. Live hash snapshots are ignored and projectors have no controls. Editors keep unsaved drafts when another editor publishes; clean editors follow the latest saved settings.
4. Every settings section collapses; Clock, Metro and live flight checkboxes remain accessible when closed. Import prepares a draft. Aircraft tests remain in the preview.
5. `/test` and Preview deployments are isolated and cannot use live control/media APIs.

No lease or version operation is exposed in the editor. Legacy lease-gated endpoints remain for old clients during rollout; an explicit publish revokes their lease to fence stale autosaves. Publication and refresh use the existing authenticated owner boundary.

## Storage and authentication

- Supabase holds one private JSON record and a monotonically increasing storage generation. `overhead_compare_swap` updates only the expected generation. The server retries concurrent controller operations, and explicit publications serialize in acceptance order.
- The database table is in `overhead_private`, has RLS enabled, and grants no access to public/anon/authenticated roles. Public-schema read/CAS functions use `SECURITY INVOKER` and may only be executed by `service_role`.
- A Supabase Edge Function is the server-only relay. It authenticates a high-entropy Vercel-held secret by SHA-256 digest before using Supabase's runtime-injected server credential. The digest is non-secret. No privileged Supabase credential is retrieved, committed or passed to the browser.
- `verify_jwt` is false specifically because the function implements its own server-key authentication. Missing or wrong credentials are rejected. Do not remove that check.
- Vercel Authentication is explicitly set to **All Deployments**, covering production aliases as well as deployment URLs; Standard Protection alone leaves the production alias public. Sign in with the owner's Vercel account on controller and projector devices. The control APIs rely on this verified owner access boundary. Writes additionally require same-origin JSON requests, a valid per-page editor identity. Do not expose these APIs by disabling protection or adding an unprotected custom domain without implementing application-level sign-in first.
- Private `overhead-media` storage signs direct uploads (up to 250 MB) for unique UUID paths. Projectors receive one-hour read URLs, renewed while playing; media IDs rather than signed URLs are saved in configuration.

## Provisioning

Provisioned: **Overhead**, project `qglniorbhdacbgjusqoa`, in **SlurpsUp**, Sydney (`ap-southeast-2`), with a quoted project cost of **$0/month**. Quiznight is unchanged. The two sync environment variables are scoped to Vercel Production only.

1. Apply `supabase/control-schema.sql` to the new project's database and run security advisors. Verify anon cannot read tables or invoke read/CAS functions.
2. Generate a fresh random 256-bit server secret. Set the `allowedHash` value in `supabase/relay.ts` to its SHA-256 hex digest, and deploy it as `overhead-control` with `verify_jwt: false`. Never replace the digest with the secret itself.
3. Store `OVERHEAD_SYNC_SECRET` as a private Vercel Production environment variable and `OVERHEAD_SYNC_URL` as the function's HTTPS URL. Do not add these to Preview; preview writes are blocked in code regardless.
4. Redeploy production, then verify `/api/control` returns an uninitialized record with the correct deployment release. Publish the real venue setup from the correct device. Verify a second browser reads it, publishing refreshes the projector and a reconnect catches up.

No migration silently imports an arbitrary browser's setup. If storage is unavailable, live editors remain read-only and projectors retain their last known state.

## Local development and checks

`OVERHEAD_LOCAL_SYNC=1 npm run dev` uses a process-local test store only outside deployed environments. It is deliberately disabled for deployed builds and is not a production fallback. Normal `npm run dev` can use configured relay environment variables; keep secrets out of tracked files.

`npm test` covers state seeding, takeover, lease expiry, stale settings, compare-and-swap races, response redaction, same-origin validation, media publication and preview write isolation. `npm run build` emits public deployment metadata and runs syntax checks. Browser QA uses independent contexts for controller A, controller B, projector and sandbox, and verifies source/Metro/font sync, stale reply fencing, offline recovery, remote commands, passive projector controls and release-triggered reload.

## Caching and releases

Pages and APIs are served without browser caching. Unchanged-state reads omit the configuration payload. Live clients check a deployment release marker, pause edits when an update is detected, and reload once the current animation is no longer busy. Last-known local state is only an offline rendering fallback, never an automatic cloud write. The source build emits public deployment metadata with no secrets.

## Log volume and idle tabs
Live clients read every three seconds while visible and do not send periodic presence writes. Hidden tabs pause polling; visibility, online and back-forward-cache restoration trigger a fresh read as soon as the tab is visible. Settings and refresh versions persist, so paused tabs catch up without needing retained transient commands. Legacy heartbeat API requests are read-only unless the caller owns an unexpired legacy controller lease. This preserves the visible sync cadence and atomic publish behavior while removing redundant Supabase Edge Function/RPC invocations and their automatic request logs. Metro and aircraft polling remain separate.
