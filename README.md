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

### Current five-button behavior

The frontend uses the existing `glance-chat` and `glance-context` endpoints, preserving the existing saved dashboard order and priority logic. All five positions, including position 01 and urgent/red actions, share one button handler. A populated slot can open Display: Browser even when its matter is not in the local cache; the authenticated `glance-article` endpoint resolves the matter by ID. A label without an ID opens a saved-priority explanation instead of doing nothing; genuinely empty slots remain inactive. The login preview has five interactive sample guides, with no live AI requests. The alternate chat experiment is not used by this preview. No production chat, database, or credential changes are needed. Eleven pure display-selection and activation checks passed; authenticated and device tests remain pending.

### Five elements of good advice — current preview

Fixed positions 01 Understand, 02 Prioritize, 03 Explore, 04 Act, 05 Anticipate. The dynamic label remains at most 25 characters. A substantive update is a complete ordered five-slot plan with distinct active facet matters. The existing database/RPC still stores them; unrelated matters and pinned matters remain in memory. Red means genuine urgency, never a change in role order. Advice-only replies use null slots and no changes. All five buttons, including 01 and empty roles, use the same accessible button and reader; empty roles show a static method explanation. The authenticated article endpoint derives the role from the saved dashboard position and generates a separate expanded role-specific article on demand. Cache includes role and label. The login-screen example is clearly marked illustrative and uses no AI calls. Preview uses the isolated glance-chat-actions endpoint, preserving the production chat, database schema and expiring Vault credential/checked route/quota. Article generation remains gated by GLANCE_ARTICLES_ENABLED and the existing pilot authorization. No external web research is claimed. Eight pure plan/order checks passed; no live provider or device test yet.

### Action before exhaustive understanding

When a safe, practical next step is already clear, the conversational reply leads with it. The five roles remain fixed and independent, not prerequisites. Prioritize/Act guides put their actionable steps at the top; any genuinely urgent guide does the same. The red indicator flags genuine urgency without changing the role order. No model requests were made during implementation.

### Unified access page

Email uses one passwordless signup/login flow (`signInWithOtp`, `shouldCreateUser:true`, exact current-origin redirect, existing PKCE session handling). Google and GitHub buttons call Supabase `signInWithOAuth` and require their providers to be enabled with real client credentials in Auth settings. Set both providers' OAuth callback URL to https://xqjahsrynpcibncedsfw.supabase.co/auth/v1/callback and authorize the exact frontend URL in Supabase Auth URL Configuration. ChatGPT is a clearly labeled coming-soon control: OpenAI website sign-in requires approved partner access and a separate OIDC integration. Magical Code is UI-only. No credentials or provider settings were changed. All five access controls use the existing glossy tile style; sample guides remain available in a collapsible section. Live auth testing required before production promotion.
