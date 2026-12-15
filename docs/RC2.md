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
