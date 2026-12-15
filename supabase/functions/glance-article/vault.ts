import postgres from "npm:postgres@3.4.7";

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

