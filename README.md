# At-a-Glance
Web application to establish priorities for people with lots of problems to solve.

## Connected pilot

Mobile-first HTML/CSS/JavaScript interface with Supabase magic-link sign-in, five priorities, conversation context and account status.

- `index.html` and `app.js`: frontend reconstructed from the original prototype and pilot implementation.
- `supabase/functions/`: context, legacy chat, five-part advice and personalized guide handlers. This source is a development preview.
- `supabase/migrations/`: database schema, RLS and AI request limits. Check remote migration history before rollout. The new pilot reservation migration must follow the existing schema and budget migrations. Do not rerun prior migrations.
- `vercel.json`: static hosting response headers.

## Deployment checklist

1. Use https://at-a-glance-gamma.vercel.app/ for the pilot. Confirm the Supabase Site URL and allowlist include the correct callback. Use an explicitly allowed preview URL for QA.
2. Request and open a magic link in the same browser profile (PKCE). Check reload, sign-out, sign-in and dashboard persistence with synthetic data. Verify a second account cannot see the first account’s data.
3. Run the offline checks below. Test the new SQL in a disposable project, then deploy all four functions together to that test environment. Merging the frontend does not deploy Supabase functions.
4. Verify quota, duplicate requests, privacy settings and cross-account isolation before inviting testers. Keep billing disabled.

## Free-only pilot

This version has no Gateway route. Keep GLANCE_AI_ENABLED=false, GLANCE_OPENROUTER_ENABLED=false and GLANCE_GATEWAY_ENABLED=false during setup. Set GLANCE_AI_PROVIDER=openrouter and configure OPENROUTER_API_KEY privately in Supabase Edge Function secrets. Set OPENROUTER_MODEL to a specific approved :free model supporting JSON, zero pricing, no collection and zero retention. Verify availability before use. The previous free model may no longer be listed. Automatic routing is disabled in the pilot.

All three endpoints that generate content use the same OpenRouter transport and gates. The shared fetch transport sends a fixed URL, explicit credentials, a zero price cap, JSON output and privacy restrictions. It rejects redirects, incomplete responses and unqualified model slugs. No provider requests are made by the offline tests. The preview does not read a Vercel Gateway Vault credential. Only set `GLANCE_ARTICLES_ENABLED=true` in addition to the chat flags after approving guide generation.

The migration `20261225214500_glance_reserve_pilot_request.sql` adds a server-only wrapper for both existing quota routines’ data. A duplicate request ID uses no extra quota. A new reservation counts even when the provider fails. A successful chat retry replays its saved response. A conflict refreshes the board before the user can submit a new request. Keep AI disabled throughout a staged deployment, and start the new shared accounting on a fresh UTC day so legacy reservations do not overlap it.

## Offline checks

Run the handler, mock interface, five-role and transport tests using Node 24 without installing packages. The mock interface tests use a minimal DOM. For browser layout, use Python with Playwright and Chromium installed. Set `CHROMIUM_EXECUTABLE` only for a non-default browser binary.

```sh
node --test scripts/*.test.mjs
python scripts/browser_offline.py
```

Run `supabase/tests/pilot_quota.sql` only on a freshly migrated disposable local Supabase database. The test checks permissions, replay and the shared daily limits in a rollback transaction. Also verify concurrent reservations and cross-account read isolation before release.

Check the native Edge Function types and pure tests with Deno 2.9.9:

```sh
deno test --cached-only supabase/tests
deno check --cached-only supabase/functions/*/index.ts scripts/openrouter-smoke.ts
```

Only after authorization, with the key and model supplied securely, test synthetic data:

```sh
deno run --allow-env=OPENROUTER_API_KEY,OPENROUTER_MODEL --allow-net=openrouter.ai scripts/openrouter-smoke.ts
```

Enable both AI and OpenRouter flags only after approval and successful testing. Limits are 10 calls per user and 30 overall per UTC day. Disable GLANCE_AI_ENABLED to pause requests. Never put credentials or personal conversations in Git or browser files.


## Five-part advice and guides

The signed-in interface calls `glance-context` and `glance-chat-actions`. Five buttons preserve the order Understand, Prioritize, Explore, Act and Anticipate. Genuine urgency is shown in red without reordering the roles. An advice-only reply preserves the current board. A substantive change requires five distinct, active matters with labels of at most 25 characters. The older `glance-chat` endpoint remains available for existing clients.

Each populated button opens the first-party article reader. The server checks the signed-in owner, current dashboard position and active matter before generating an article. If generation is unavailable the reader shows the saved next action. Generated guides are cached in memory within the signed-in session. An empty role explains its purpose. The login page offers five sample guides without authentication or AI calls. To dismiss a guide use Escape, the close button or an upward swipe on either grip.

### Unified access page

Email uses one passwordless signup/login flow (`signInWithOtp`, `shouldCreateUser:true`, exact current-origin redirect, existing PKCE session handling). Google and GitHub buttons call Supabase `signInWithOAuth` and require their providers to be enabled with real client credentials in Auth settings. Set both providers' OAuth callback URL to https://xqjahsrynpcibncedsfw.supabase.co/auth/v1/callback and authorize the exact frontend URL in Supabase Auth URL Configuration. ChatGPT is a clearly labeled coming-soon control: OpenAI website sign-in requires approved partner access and a separate OIDC integration. Magical Code is UI-only. No credentials or provider settings were changed. All five access controls use the existing glossy tile style; sample guides remain available in a collapsible section. Live auth testing required before production promotion.
