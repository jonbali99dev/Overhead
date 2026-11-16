# Shared control

## User workflow

1. Open `/control` on the device with the correct existing settings. Before initialization, local changes only prepare the setup. Click **Publish this device’s settings** once; this claims the controller lease and deliberately seeds the shared record. Local upload backgrounds must be available on this device so they can be migrated first.
2. Refresh existing projector tabs once to install the new reader. Afterwards use the permanent `/sample` link; URL hash snapshots are ignored in live mode. No projector buttons, Metro hotkey or demo/fullscreen shortcuts remain. Use the browser's own fullscreen/kiosk mode.
3. Use **Take control** on an editor to make live changes. **Take over control** immediately revokes the previous controller's write access. Disconnected/suspended controllers lose their lease after 45 seconds. Other editors show the current live settings read-only and a list of recently connected sessions.
4. Use `/test` for experiments. Preview deployments also automatically isolate settings and cannot call live control APIs. `/test/display` reads only its sandbox and has no app controls.

All live display options (including source, font and Metro) share one authoritative version. A read-only projector never seeds or writes configuration; presence heartbeats are the only routine viewer writes. Media uploads are explicitly authorized by the active controller before storage signs a unique upload path.

## Storage and authentication

- Supabase holds one private JSON record and a monotonically increasing storage generation. `overhead_compare_swap` updates only the expected generation. The server retries concurrent presence/controller operations, while settings saves separately require the exact current settings revision.
- The database table is in `overhead_private`, has RLS enabled, and grants no access to public/anon/authenticated roles. Public-schema read/CAS functions use `SECURITY INVOKER` and may only be executed by `service_role`.
- A Supabase Edge Function is the server-only relay. It authenticates a high-entropy Vercel-held secret by SHA-256 digest before using Supabase's runtime-injected server credential. The digest is non-secret. No privileged Supabase credential is retrieved, committed or passed to the browser.
- `verify_jwt` is false specifically because the function implements its own server-key authentication. Missing or wrong credentials are rejected. Do not remove that check.
- Vercel Authentication is explicitly set to **All Deployments**, covering production aliases as well as deployment URLs; Standard Protection alone leaves the production alias public. Sign in with the owner's Vercel account on controller and projector devices. The control APIs rely on this verified owner access boundary. Writes additionally require same-origin JSON requests, a valid per-page controller identity and active lease. Do not expose these APIs by disabling protection or adding an unprotected custom domain without implementing application-level sign-in first.
- Private `overhead-media` storage signs direct uploads (up to 250 MB) for unique UUID paths. Projectors receive one-hour read URLs, renewed while playing; media IDs rather than signed URLs are saved in configuration.

## Provisioning

Provisioned: **Overhead**, project `qglniorbhdacbgjusqoa`, in **SlurpsUp**, Sydney (`ap-southeast-2`), with a quoted project cost of **$0/month**. Quiznight is unchanged. The two sync environment variables are scoped to Vercel Production only.

1. Apply `supabase/control-schema.sql` to the new project's database and run security advisors. Verify anon cannot read tables or invoke read/CAS functions.
2. Generate a fresh random 256-bit server secret. Set the `allowedHash` value in `supabase/relay.ts` to its SHA-256 hex digest, and deploy it as `overhead-control` with `verify_jwt: false`. Never replace the digest with the secret itself.
3. Store `OVERHEAD_SYNC_SECRET` as a private Vercel Production environment variable and `OVERHEAD_SYNC_URL` as the function's HTTPS URL. Do not add these to Preview; preview writes are blocked in code regardless.
4. Redeploy production, then verify `/api/control` returns an uninitialized record with the correct deployment release. Publish the real venue setup from the correct device. Verify a second browser reads it, takeover fences the previous editor and a reconnect catches up.

No migration silently imports an arbitrary browser's setup. If storage is unavailable, live editors remain read-only and projectors retain their last known state.

## Local development and checks

`OVERHEAD_LOCAL_SYNC=1 npm run dev` uses a process-local test store only outside deployed environments. It is deliberately disabled for deployed builds and is not a production fallback. Normal `npm run dev` can use configured relay environment variables; keep secrets out of tracked files.

`npm test` covers state seeding, takeover, lease expiry, stale settings, compare-and-swap races, response redaction, same-origin validation, media publication and preview write isolation. `npm run build` emits public deployment metadata and runs syntax checks. Browser QA uses independent contexts for controller A, controller B, projector and sandbox, and verifies source/Metro/font sync, stale reply fencing, offline recovery, remote commands, passive projector controls and release-triggered reload.

## Caching and releases

Pages and APIs are served without browser caching. Unchanged-state reads omit the configuration payload. Live clients check a deployment release marker, pause edits when an update is detected, and reload once the current animation is no longer busy. Last-known local state is only an offline rendering fallback, never an automatic cloud write. The source build emits public deployment metadata with no secrets.
