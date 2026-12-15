# At-a-Glance
Web application to stablish priorities for people with lots of problems to solve. 

## Connected pilot

Mobile-first HTML/CSS/JavaScript interface with Supabase magic-link sign-in, five priorities, conversation context and account status.

- `index.html` and `app.js`: frontend reconstructed from the original prototype and pilot implementation.
- `supabase/functions/`: deployed `glance-context` and `glance-chat` source.
- `supabase/migrations/`: database schema, RLS and AI request limits. Existing remote migrations have already been applied; do not run them again manually.
- `vercel.json`: static hosting response headers.

## Deployment checklist

1. Serve the frontend over HTTPS and authorize its exact redirect URL in Supabase Auth.
2. Test magic-link sign-in and signed-in dashboard retrieval.
3. In Supabase Edge Function secrets, configure `AI_GATEWAY_API_KEY` and `AI_GATEWAY_MODEL=openai/gpt-4.1-mini`. Keep `GLANCE_AI_ENABLED=false` and `GLANCE_GATEWAY_ENABLED=false` until free-credit eligibility, billing controls, and live synthetic-data tests are approved. The Gateway request uses OpenAI-only routing and requests zero data retention; verify these controls in a live test before submitting personal data. Never put privileged keys in browser files or Git. The frontend uses a Supabase publishable key only.
4. Test AI replies, priority persistence, retries, quota and user isolation. Pilot limits: 10 calls per user per UTC day, 30 across the app.
5. Complete Stripe sandbox catalog, checkout, portal and verified subscription reconciliation before enabling payments. Stripe runtime integration is not part of this pilot commit.
6. Connect this repository to Vercel and verify the Git-based preview before promotion.

Status: development pilot, not production-ready. No live billing. AI remains gated by server-side configuration. No personal conversation records or secret credentials belong in this repository.

## Optional OpenRouter provider (free pilot)

The default remains Vercel AI Gateway. To select OpenRouter, create a key at https://openrouter.ai/keys and add these names in Supabase Edge Function secrets: `OPENROUTER_API_KEY` (private value), `OPENROUTER_MODEL=openai/gpt-oss-20b:free`, `GLANCE_AI_PROVIDER=openrouter`, `GLANCE_OPENROUTER_ENABLED=false`, `GLANCE_AI_ENABLED=false`. Enable both gates only after testing with synthetic information and approving privacy settings. The function uses OpenAI SDK pointed at OpenRouter and requires free-only model slugs, zero maximum provider prices, JSON support, no provider data collection and ZDR; lack of an eligible endpoint returns an error, never falls back to a paid model. Existing quota and atomic commit remain unchanged. To restore Gateway set `GLANCE_AI_PROVIDER=vercel` and use its own activation gate.

Local smoke test (requires Deno and a securely populated OPENROUTER_API_KEY environment variable):

```sh
deno run --allow-env=OPENROUTER_API_KEY,OPENROUTER_MODEL --allow-net=openrouter.ai scripts/openrouter-smoke.ts
```

Mocked SDK tests: `deno test --allow-env supabase/tests/openrouter_test.ts`. No real key or network requests are needed for mocked tests. Free inference is rate limited; strict privacy routing may eliminate all free endpoints. Keep keys out of source and logs.

## Action guide preview

Five priorities are now glossy action buttons opening a first-party, browser-like reading overlay. Articles are generated on demand for an owned, active dashboard matter by `glance-article`, with the same provider/quotas as chat. The guide is separate from conversational advice, cannot change priorities, contains no external HTML or fabricated citations, and is cached only in the signed-in browser session. Reopening the same matter/revision reuses the guide. Swipe up on either grip or tap X to dismiss. No external iframe. If unavailable, the overlay displays the existing saved next action. Set `GLANCE_ARTICLES_ENABLED=true` only after provider and privacy approval; default is disabled. Each new generation counts toward the existing 10/user/day and 30/global/day limits. This branch is a preview; live AI and browser-device testing remain pending.

### Display:browser interaction and advice-only turns

The internal reader is a first-party dialog, not a real browser or iframe. It occupies 96% of the viewport width (up to 760px) and 92% of its height (up to 940px). Tap a priority, swipe upward on either grip, or close with X/Escape. A clearly labeled sample guide on the login screen exercises the same reader without sign-in, private data or AI usage. A cached personalized guide is reused while its matter details remain unchanged. Chat can answer independently using `changes: []` and `slots: null`, which the server converts to the currently saved ordered slots, so advice does not clear or reorder the board. The existing atomic revision check remains in effect. Manual mobile/device and authenticated provider verification are still required.

### Five-button preview and isolated chat pilot

The login screen now contains five interactive synthetic sample guides using the exact same Display: Browser reader. No AI request or sign-in is required for samples. The preview calls `glance-chat-actions`, based on the current deployed seven-day Vault pilot, retaining its key expiry, route checks and idempotent quota. Advice-only turns preserve the board, actual updates rank urgent items first and retain pins where possible. The existing production chat is not replaced. The article endpoint still requires its separate approved provider configuration and `GLANCE_ARTICLES_ENABLED=true`; live generation and device testing remain pending.

The latest article implementation uses the same expiring Vault pilot credential, fixed Gateway route checks and `glance_reserve_ai_request` quota as `glance-chat-actions`. It requires a separate explicit `GLANCE_ARTICLES_ENABLED=true` gate. It does not automatically switch to another provider or credential. The earlier OpenRouter adapter is retained for future approved configuration, not used by this preview. No secrets were read or changed and no model request was made during deployment.
