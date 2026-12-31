import postgres from "npm:postgres@3.4.7";
import {generate, PilotError} from "./gateway.ts";

const name="glance_gateway_pilot_7d";
const url=Deno.env.get("SUPABASE_DB_URL");
const db=url ? postgres(url,{prepare:false, max:1, connect_timeout:5, idle_timeout:5, onnotice:()=>{}}) : null;

export async function pilotKey(): Promise<string|null> {
  if(!db)return null;
  try {
    const [r]=await db`select decrypted_secret::jsonb->>'key' as token
      from vault.decrypted_secrets where name=${name}
      and decrypted_secret::jsonb->>'mode'='active'
      and (decrypted_secret::jsonb->>'expires')::bigint > extract(epoch from now())+35`;
    return r?.token || null;
  } catch {
    console.error("glance_vault_unavailable");
    return null;
  }
}

// An operator may arm one fixed, synthetic verification via Vault. No caller
// input is used. Claim before sending to prevent concurrent or repeated probes.
export async function verifyIfArmed() {
  if (!db) return;
  const key = await db.begin(async tx=>{
    await tx`select pg_advisory_xact_lock(79260617)`;
    const [row] = await tx`select id, decrypted_secret::jsonb->>'key' as token from vault.decrypted_secrets
      where name=${name} and decrypted_secret::jsonb->>'mode'='verify'
      and (decrypted_secret::jsonb->>'expires')::bigint>extract(epoch from now())+35`;
    if(!row) return null;
    await tx`select vault.update_secret(id,(decrypted_secret::jsonb || '{"mode":"checking"}'::jsonb)::text)
      from vault.decrypted_secrets where id=${row.id}`;
    return row.token as string;
  });
  if (!key) return;
  let mode="failed";
  try {
    const content=await generate(key,"Produce JSON only with a short reply and one slot in slots, an array of objects with a text string of up to 25 characters. This is a synthetic dashboard test.","My library book is due today.");
    const data=JSON.parse(content);
    if(typeof data.reply==="string" && data.reply.trim() && data.slots?.length===1 &&
       typeof data.slots[0].text==="string" && data.slots[0].text.trim() &&
       Array.from(data.slots[0].text).length<=25) mode="passed";
  } catch(e) {
    mode=e instanceof PilotError ? e.code : "probe_error";
  }
  await db`select vault.update_secret(id,(decrypted_secret::jsonb || jsonb_build_object('mode',${mode}::text))::text)
    from vault.decrypted_secrets where name=${name} and decrypted_secret::jsonb->>'mode'='checking'`;
}
