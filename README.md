# At-a-Glance
Web application to establish priorities for people with lots of problems to solve.

## Connected pilot

Mobile-first HTML/CSS/JavaScript interface with Supabase magic-link sign-in, five priorities, conversation context and account status.

- `index.html` and `app.js`: frontend reconstructed from the original prototype and pilot implementation.
- `supabase/functions/`: candidate source for `glance-context` and `glance-chat`. Supabase deployment is separate.
- `supabase/migrations/`: database schema, RLS and AI request limits. Existing remote migrations have already been applied; do not run them again manually.
- `vercel.json`: static hosting response headers.

## Deployment checklist

1. Use https://at-a-glance-gamma.vercel.app/ for the pilot. Confirm the Supabase Site URL and allowlist include the correct callback. Use an explicitly allowed preview URL for QA.
2. Request and open a magic link in the same browser profile (PKCE). Check reload, sign-out, sign-in and dashboard persistence with synthetic data. Verify a second account cannot see the first account’s data.
3. Run the offline checks below and deploy glance-chat separately to a test environment. Merging the frontend does not deploy Supabase functions.
4. Verify quota, duplicate requests, privacy settings and cross-account isolation before inviting testers. Keep billing disabled.

## Free-only pilot

This version has no Gateway route. Keep GLANCE_AI_ENABLED=false, GLANCE_OPENROUTER_ENABLED=false and GLANCE_GATEWAY_ENABLED=false during setup. Set GLANCE_AI_PROVIDER=openrouter and configure OPENROUTER_API_KEY privately in Supabase Edge Function secrets. Set OPENROUTER_MODEL to a specific approved :free model supporting JSON, zero pricing, no collection and zero retention. Verify availability before use. The previous free model may no longer be listed. Automatic routing is disabled in the pilot.

See [RC1 verification](docs/RC1.md) for pinned source checks and deployment boundaries. Run with Deno 2.9.9 from the repository root:

```sh
deno cache --frozen --lock=deno.lock supabase/tests/*.ts supabase/functions/*/index.ts scripts/openrouter-smoke.ts
sh scripts/check-rc1.sh
```

Only after authorization, with the key and model supplied securely, test synthetic data:

```sh
deno run --allow-env=OPENROUTER_API_KEY,OPENROUTER_MODEL --allow-net=openrouter.ai scripts/openrouter-smoke.ts
```

Enable both AI and OpenRouter flags only after approval and successful testing. Limits are 10 calls per user and 30 overall per UTC day. Disable GLANCE_AI_ENABLED to pause requests. Never put credentials or personal conversations in Git or browser files.
