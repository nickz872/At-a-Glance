# At Glance · RC2 candidate

All authentication tests used a disposable local stack and two synthetic accounts. Neither hosted users nor hosted email settings were changed. Do not point integration tests at a live project.

## Email and access

Local stack: GoTrue v2.199.0, PostgreSQL 17, PostgREST v14.18, Mailpit v1.27.8, Supabase JS 2.49.4 and the candidate Deno functions. Site URL and email redirect were both the exact local app origin with a trailing slash. Mailpit accepted real SMTP messages without external delivery. The test proxy substitutes local public client settings only. Local functions check the bearer with GoTrue. Hosted JWT gateway verification was not exercised.

| Check | Local result |
| --- | --- |
| SMTP, requested address, exact callback, PKCE and reload | Passed for both accounts |
| Same-browser account change, reused and expired links | Passed. Invalid links display recovery text and callback parameters are cleared. |
| Sign-out and refresh | Passed. Reload stayed signed out, refresh was denied and both functions returned 401. |
| Signed-out JWT against PostgREST | Reproduced one readable profile before the session migration. Zero readable rows after it. |
| Profiles, matters, dashboard, interactions, subscriptions | Both users saw only their own seeded records. Direct writes denied. |
| AI requests and daily limits | Neither user had direct access. Anonymous access denied across all seven tables. |
| Context and chat | Context ignored a supplied foreign user ID. Chat replay returned only the authenticated user's snapshot. |

The restrictive policies require a current session. Apply the session migration only in a test environment first. Verify that the private schema stays outside the exposed schemas. Enable JWT verification for both functions. Before any hosted release, separately validate the approved HTTPS Site URL, exact redirect allowlist, outbound mail, session revocation and account isolation. Never use a wildcard for untrusted preview domains. The static app requests the root of its own origin. Keep the prototype separate.

## OpenRouter and quota controls

Only `openai/gpt-oss-20b:free` is accepted. The provider's public [endpoint list](https://openrouter.ai/api/v1/models/openai/gpt-oss-20b:free/endpoints) was empty at inspection. No live completion was sent. The test environment supplied only a mock credential and intercepted provider traffic. Availability, actual retention behavior and live model quality remain unverified.

Keep these values in server-side function settings only. No credential belongs in the Git repository, browser, Vercel preview or a chat message.

| Setting | Candidate setup |
| --- | --- |
| GLANCE_AI_PROVIDER | openrouter |
| OPENROUTER_MODEL | openai/gpt-oss-20b:free |
| GLANCE_GATEWAY_ENABLED | false |
| GLANCE_AI_ENABLED | false |
| GLANCE_OPENROUTER_ENABLED | false |
| OPENROUTER_API_KEY | Supply a dedicated key through the Supabase Edge Function secrets manager only when an eligible endpoint is available. |

The two enable flags must both be true to send a request. Keep them false until the exact free endpoint supports JSON, zero pricing and the required privacy parameters. A separate authorized synthetic smoke test with server secrets must succeed before enabling the pilot. Do not substitute the paid slug. The candidate contains no Gateway call or automatic model selection.

**Deployment order for an isolated environment.** Compare migration history, apply pending migrations once, then deploy both Edge Functions with JWT verification. The new reservation function must precede the chat change, since the old RPC uses different limits. Verify configuration and exercise the frontend against that same environment. A Vercel preview alone does not run the candidate backend. Disable AI before reverting a function. Do not remove post-logout protections during a frontend rollback.

### Local integration results

| Scenario | Result |
| --- | --- |
| Four concurrent submissions of one ID | One outbound attempt, one quota debit per scope and one saved revision. Successful replay returned the same snapshot. Reuse with a different prompt returned 409. |
| Near each UTC cap | With counters at 9 per user or 29 globally, four simultaneous distinct IDs produced one success and three HTTP 429 responses. Rejected requests left no extra usage or reservation. Yesterday's full counters did not block today. |
| Provider failure | Simulated 400, 401, 402, 403, 404, 429, 500, 503 and a 30-second timeout. No automatic retry or fallback. No dashboard mutation. |
| Invalid output | Malformed JSON, oversized label, duplicate or unknown slot, invalid urgency type and empty reply all failed validation. |
| Provider request | Exact model, JSON format, no provider fallback, zero price ceiling, no collection and zero retention requested. The fixture checked for unrelated account and credential data. |
| Dashboard | Stored revision, reply and five ordered positions matched the context response. The browser showed the urgent priority after reload. |

A failed outbound attempt counts toward the budget. Reusing its request ID does not cause another outbound call. The next deliberate submission after an explicit failure can use a new ID. If the transport fails without a response, the browser retains the ID to allow replay.
