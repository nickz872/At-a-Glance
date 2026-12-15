# At-a-Glance
Web application to establish priorities for people with lots of problems to solve.

## Connected pilot

Mobile-first HTML/CSS/JavaScript interface with Supabase magic-link sign-in, five priorities, conversation context and account status.

- `index.html` and `app.js`: frontend reconstructed from the original prototype and pilot implementation.
- `supabase/functions/`: candidate source for `glance-context` and `glance-chat`. Supabase deployment is separate.
- `supabase/migrations/`: database schema, RLS and AI request limits. The four baseline migrations are live. The two RC2 migrations are for isolated testing only.
- `vercel.json`: static hosting response headers.

## Deployment checklist

1. Use https://at-a-glance-gamma.vercel.app/ for the pilot. Confirm the Supabase Site URL and allowlist include the correct callback. Use an explicitly allowed preview URL for QA.
2. Request and open a magic link in the same browser profile (PKCE). Check reload, sign-out, sign-in and dashboard persistence with synthetic data. Verify a second account cannot see the first account’s data.
3. Run the offline checks below and verify both functions separately against an isolated backend. Merging the frontend does not deploy Supabase functions.
4. Verify quota, duplicate requests, privacy settings and cross-account isolation before inviting testers. Keep billing disabled.

## Free-only pilot

This version has no Gateway route. Keep GLANCE_AI_ENABLED=false, GLANCE_OPENROUTER_ENABLED=false and GLANCE_GATEWAY_ENABLED=false during setup. Set GLANCE_AI_PROVIDER=openrouter and configure OPENROUTER_API_KEY privately in Supabase Edge Function secrets. Set OPENROUTER_MODEL to `openai/gpt-oss-20b:free` only. Its public endpoint list was empty during RC2 verification. Do not enable inference without a verified compatible free endpoint. Automatic routing is disabled in the pilot.

See [RC3 release gates](docs/RC3.md) and [RC2 verification](docs/RC2.md) for results and limits. The historical [RC1 checks](docs/RC1.md) apply only to RC1. Run with Deno 2.9.9 from the repository root:

```sh
deno cache --frozen --lock=deno.lock supabase/tests/*.ts supabase/functions/*/index.ts scripts/openrouter-smoke.ts
node --check app.js
node scripts/check-release.mjs
deno check --cached-only --frozen --lock=deno.lock supabase/functions/*/index.ts scripts/openrouter-smoke.ts
deno test --cached-only --frozen --lock=deno.lock supabase/tests
```

Only after authorization, with the key and model supplied securely, test synthetic data:

```sh
deno run --allow-env=OPENROUTER_API_KEY,OPENROUTER_MODEL --allow-net=openrouter.ai scripts/openrouter-smoke.ts
```

Enable both AI and OpenRouter flags only after approval and successful testing. Limits are 10 calls per user and 30 overall per UTC day. Disable GLANCE_AI_ENABLED to pause requests. Never put credentials or personal conversations in Git or browser files.
