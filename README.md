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
