// Node 24 can run the pure Deno tests without installing dependencies.
import test from "node:test";
globalThis.Deno={test};
await import("../supabase/tests/five_advice_elements_test.ts");
await import("../supabase/tests/openrouter_test.ts");
