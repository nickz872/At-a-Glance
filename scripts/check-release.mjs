// Run from the repository root. No credentials, network or deployment needed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const html = readFileSync("index.html", "utf8");
const js = readFileSync("app.js", "utf8");
const config = JSON.parse(readFileSync("vercel.json"));
const headers = Object.fromEntries(config.headers.find(r => r.source === "/(.*)").headers.map(h => [h.key,h.value]));
const csp = headers["Content-Security-Policy"];
const style = html.match(/<style>([\s\S]*?)<\/style>/)[1];
const digest = createHash("sha256").update(style).digest("base64");
assert.ok(csp.includes("style-src 'sha256-" + digest + "'"), "Refresh the stylesheet digest in vercel.json");
assert.ok(csp.includes("frame-ancestors 'none'") && !csp.includes("'unsafe-"));
assert.ok(csp.includes(js.match(/const URL_BASE="([^"]+)"/)[1]));
assert.equal(headers["Referrer-Policy"],"no-referrer");
assert.equal(headers["X-Content-Type-Options"],"nosniff");
assert.match(html, /supabase\.js" integrity="sha256-[^"]+" crossorigin="anonymous"/);
assert.doesNotMatch(html, /\sstyle="/);
assert.doesNotMatch(html + js, /sb_secret_|sk-or-v1-|SUPABASE_SERVICE_ROLE_KEY|OPENROUTER_API_KEY|(?:buy|billing|js)\.stripe\.com/);
for (const id of ["subscribe","billing","prompt"]) {
  assert.ok(html.includes('id="'+id+'" disabled'), id+" must start disabled");
}
assert.equal((js.match(/\binnerHTML\s*=/g)||[]).length, 1);
assert.ok(js.includes("x.innerHTML=logo"));
assert.ok(js.includes("state.ai_configured !== true"));
console.log("PASS release guardrails: stylesheet digest, SDK integrity attribute, security headers, public bundle and disabled controls");
