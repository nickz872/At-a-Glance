import { pilotConfig } from "../_shared/pilot.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Cache-Control":"no-store"};
function json(data:unknown,status=200){return new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}})}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(!["GET","POST"].includes(req.method))return json({error:"Method not allowed"},405);
 const auth=req.headers.get("Authorization");
 if(!auth||!/^Bearer [^ ]+$/.test(auth))return json({error:"Sign in required"},401);
 try{
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");
 if(!url||!key)return json({error:"Backend configuration unavailable"},503);
 const headers={Authorization:auth,apikey:key};
 const userRes=await fetch(url+"/auth/v1/user",{headers});
 if(!userRes.ok)return json({error:"Sign in required"},401);
 const user=await userRes.json();
 if(typeof user.id!=="string"||user.is_anonymous||!user.email_confirmed_at)return json({error:"Sign in required"},401);
 async function select(table:string,query:string){
  const r=await fetch(url+"/rest/v1/"+table+"?"+query+"&user_id=eq."+encodeURIComponent(user.id),{headers});
  if(!r.ok)throw Error("Context unavailable");
  return await r.json();
 }
 // Retry once if a concurrent commit changes the dashboard revision.
 for(let attempt=0;attempt<2;attempt++){
 const profiles=await select("glance_profiles","select=dashboard_revision,timezone");
 const revision=profiles[0]?.dashboard_revision??0;
 const [slots,matters,interactions,billing]=await Promise.all([
 select("glance_dashboard","select=position,matter_id,display_text,glance_matters(is_urgent)&order=position.asc"),
 select("glance_matters","select=id,title,context,next_action,status,due_at,resume_at,is_urgent,urgency_reason,user_pinned,updated_at&order=updated_at.desc&limit=100"),
 select("glance_interactions","select=client_request_id,prompt,reply,dashboard_revision,created_at&order=dashboard_revision.desc&limit=20"),
 select("glance_subscriptions","select=status,current_period_end,cancel_at_period_end")
 ]);
 const after=await select("glance_profiles","select=dashboard_revision");
 if((after[0]?.dashboard_revision??0)!==revision)continue;
 const displays=Array.from({length:5},(_,i)=>{const d=slots.find((s:any)=>s.position===i+1);return {position:i+1,matter_id:d?.matter_id??null,text:d?.display_text??"—",priority:d?.glance_matters?.is_urgent===true}});
 return json({revision,ai_configured:!!pilotConfig(k=>Deno.env.get(k)),timezone:profiles[0]?.timezone??"UTC",displays,matters,interactions:interactions.reverse(),subscription:billing[0]??{status:"none",current_period_end:null,cancel_at_period_end:false}});
 }
 return json({error:"Dashboard changed; refresh and retry"},409);
 }catch{return json({error:"Unable to load your dashboard"},503)}
});