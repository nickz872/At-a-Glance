# At Glance · RC3 release gates

**Decision — hold production.** This candidate is for controlled testing. Preserve the prototype, keep billing disabled, and do not promote or buy resources without separate owner approval.

## Differences from RC2

- The context response includes only a Boolean for AI configuration, derived from the same server-side check that gates chat. A missing flag or disabled configuration gives a read-only dashboard. This checks configuration, not provider availability.
- The existing Supabase SDK is integrity-pinned. The Vercel content security policy restricts script paths, frames, styles, forms and outbound connections. Recompute the inline stylesheet digest if styles change. Check the deployed response header as well as the source.
- The urgency cue includes a visible symbol and accessible label. Long text wraps, and the application explains storage, provider use and professional assistance limits.
- The database and budget rules are unchanged from RC2. Both Edge Functions now require the shared module in `supabase/functions/_shared`. A frontend deployment alone is insufficient.

## Repeatable preflight

Use a clean checkout of the exact SHA, Deno 2.9.9 and Node 24. The static frontend has no app build step.

```sh
node --check app.js
node scripts/check-release.mjs
deno cache --frozen --lock=deno.lock supabase/tests/*.ts supabase/functions/*/index.ts scripts/openrouter-smoke.ts
deno check --frozen --cached-only --lock=deno.lock supabase/functions/*/index.ts scripts/openrouter-smoke.ts
deno test --frozen --cached-only --lock=deno.lock supabase/tests
```

Use the separate local verification kit for the end-to-end tests. The test harness supplies local public client settings, the Vercel headers, an isolated mail sink and intercepted provider responses. Never point it at a persistent database.

## Before requesting approval

1. **Release owner** — record the commit, last known-good frontend deployment, function source and secret version references, exact target domain, outstanding migrations and backup identifiers. No secret values in logs or evidence. Confirm a compatible, restorable backup. Never use the prototype as a rollback target.
2. **Database owner** — on an approved isolated environment verify all six migrations, the private session helper, both function directories including shared imports, authentication settings and a two-account test. On a four-migration baseline, the only new files are the session and atomic reservation migrations. Do not replay the other four. Block the release on any cross-account read or stale-session access.
3. **Product and privacy owners** — set retention and deletion rules, verify an account deletion and backup expiry path, and approve the actual provider data flow. Verify the exact free endpoint with synthetic data, model quality, privacy terms, zero effective cost and the safety cases. Where no eligible endpoint exists keep both AI switches off. Do not substitute any paid route.
4. **Operations** — prove the alert path and recovery procedure below. Repeat real-device accessibility, keyboard and hosted sign-in checks in the intended environment. Review the Vercel preview and production auto-deployment policy. A merge to main can deploy immediately.
5. **Owner decision** — require explicit approval of the exact SHA, database and function changes, target URL and release window. Obtain separate approval for any expense. A successful preview is not approval.

## Monitoring and response

Suggested starting thresholds for a small pilot, to be approved and tested. Use aggregated counters, status codes, duration buckets, environment and revision only. Never log email, user text, priority labels, tokens, magic URLs, request bodies or keys. Review provider and platform defaults as well as application logs.

- Page immediately for one confirmed account leak, unexpected charge, non-approved provider request, quota overrun or data corruption. Stop new access or AI as appropriate and preserve redacted evidence.
- Investigate two consecutive failed synthetic sign-ins or context checks, three provider failures in five minutes, or any duplicate debit. Distinguish the expected daily cap from provider throttling. Warn at 24 of 30 daily attempts. A successful static page load says nothing about database or AI health.
- Assign a responder, inject a synthetic failure in isolation, verify alert delivery and acknowledgement, and record recovery time. Use no paid monitors or outbound notifications without approval.

## Recovery and rollback

1. Pause AI with both enable flags false, keep Gateway disabled and verify the server rejects new provider requests. If isolation fails, close app access and affected backend reads. Reverting HTML alone cannot contain a database issue.
2. For a frontend regression restore the previously approved Vercel deployment on the same project. For a backend regression restore the recorded compatible function pair with JWT checks, all imported files and disabled provider settings. Keep session protections and idempotency enforcement. Reverting to legacy chat could reintroduce Gateway routing.
3. For data damage freeze writes, preserve current state, restore into a separate authorized target and validate totals, checksums, identities, grants, RLS, RPC access and session invalidation. Reapply deletions made since the backup. Reconcile changes before an approved cutover. Never overwrite the source database to run a drill.
4. Confirm two-account login, isolation, sign-out, five slots, latest revision and budget counters. Check monitoring and preserve incident evidence. Reopen only after the release owner signs off. Record actual data loss and elapsed recovery time.
