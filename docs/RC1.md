# At Glance · RC1 verification

RC1 is a review branch for the free pilot. A Vercel preview still points to the existing Supabase project. Use synthetic fixtures locally. Do not enter personal data or treat the preview as an isolated backend.

## Reproduce

Use a full Git clone, Node 24 and Deno 2.9.9. Substitute the full SHA from the Vercel Git deployment for RC_SHA. The Git branch may advance, so retain that SHA with the results.

```sh
git clone https://github.com/nickz872/At-a-Glance.git
cd At-a-Glance
git switch --detach "${RC_SHA:?Set RC_SHA to the full candidate SHA}"
deno cache --frozen --lock=deno.lock supabase/tests/*.ts supabase/functions/*/index.ts scripts/openrouter-smoke.ts
sh scripts/check-rc1.sh
```

The cache step downloads the locked SDK on a cold machine. The check uses only cached dependencies and grants no network or environment permissions to the tests. It checks ancestry, unchanged files, JavaScript syntax, TypeScript and mocked requests. It does not send email, call a model or modify a database. The frontend is static HTML and JavaScript, with no app build step.

## Branch and service baseline

- GitHub main at `4994ecae9b2841d2a70fc18d35eb8c47e13fa14e` is the parent of PR #1, `fix/free-pilot` at `d4d41cee428a5b9332451660fabb80e293f6ab9d`. RC1 includes the latter by fast-forward. No production merge is needed to review it.
- Vercel project `at-a-glance` serves main at `at-a-glance-gamma.vercel.app`. The separate `glance-app` project serves the original prototype at `glance-app-eight.vercel.app`. Leave both aliases in place.
- Compare the RC deployment to its Git commit in Vercel. Require source Git, the RC branch and SHA, a non-production target, and state READY. A ready preview proves frontend deployment only.
- At inspection, deployed Supabase `glance-context` v2 and `glance-chat` v4 source matched main. Both require JWT verification. RC1 preserves context and changes only chat's two source files. The candidate requires explicit OpenRouter flags and a named free model. The deployed v4 source still supports Gateway. Runtime secret values and enablement were not tested.
- All four migration versions match. The first two repository files wrap the recorded statements with comments, transaction boundaries or a conditional function-existence check. The two quota migrations match after trimming. All seven tables have RLS. The three application RPC bodies match the migrations. This metadata check does not replace cross-account testing.

## Separate backend verification and rollback

1. Check the project reference before any future backend deployment. No separate Supabase test branch was available at inspection. Use local Supabase or a separately approved isolated project with synthetic accounts. Do not replay migrations on the existing project.
2. In isolation, deploy the complete `glance-chat` directory from the candidate SHA with JWT verification enabled. Compare both downloaded sources to the checkout. Keep AI flags off. Test sign-in, context, disabled chat and isolation before any approved synthetic inference. A Git push to Vercel does not perform this step.
3. Keep promotion separate. Record the last approved Vercel deployment and Supabase function sources immediately before release. If the preview fails, discard it. For an approved production rollback, restore the prior frontend deployment, disable AI and restore the prior chat source from its recorded commit with JWT verification. Recheck context and login. No schema rollback is needed for RC1.
