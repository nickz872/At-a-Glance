#!/bin/sh
# Reproduce RC1 from a full Git checkout with a pre-populated Deno cache.
set -eu
cd "$(dirname "$0")/.."

base=4994ecae9b2841d2a70fc18d35eb8c47e13fa14e
pilot=d4d41cee428a5b9332451660fabb80e293f6ab9d
if [ -n "$(git status --porcelain)" ]; then
  echo "Run in a clean checkout so results refer to the recorded commit." >&2
  exit 1
fi
git merge-base --is-ancestor "$base" "$pilot"
git merge-base --is-ancestor "$pilot" HEAD
git diff --exit-code "$base" HEAD -- index.html app.js vercel.json supabase/config.toml \
  supabase/functions/glance-context supabase/migrations
git diff --exit-code "$pilot" HEAD -- supabase/functions/glance-chat
if ! deno --version | grep -q '^deno 2\.9\.9 '; then
  echo "RC1 uses Deno 2.9.9" >&2
  exit 1
fi

node --check app.js
deno check --cached-only --frozen --lock=deno.lock \
  supabase/functions/*/index.ts scripts/openrouter-smoke.ts
deno test --cached-only --frozen --lock=deno.lock supabase/tests
printf 'RC1 offline checks passed for %s\n' "$(git rev-parse HEAD)"
