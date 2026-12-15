// Run with Deno from repository root. Uses synthetic data only.
import { isFreeModel, openRouterChat, RouterError } from "../supabase/functions/glance-chat/openrouter.ts";
const key=Deno.env.get("OPENROUTER_API_KEY");
if(!key){console.error("Missing OPENROUTER_API_KEY. Create one at https://openrouter.ai/keys and set it securely.");Deno.exit(1);}
const model=Deno.env.get("OPENROUTER_MODEL");
if(!model || !isFreeModel(model) || model==="openrouter/free"){console.error("Set OPENROUTER_MODEL to a specific free model.");Deno.exit(1);}
try{
 const text=await openRouterChat(key,model,"Return JSON only, with keys reply, changes and slots.","Synthetic test: I need to buy groceries tomorrow. Suggest a practical next step. Use empty arrays for changes and slots.");
 const value=JSON.parse(text);
 if(typeof value.reply!=="string"||!value.reply.trim()||!Array.isArray(value.changes)||!Array.isArray(value.slots))throw new RouterError(502,"Unexpected response schema.");
 console.log(JSON.stringify(value,null,2));
}catch(e){console.error(e instanceof RouterError?e.message:"OpenRouter test failed or response was invalid.");Deno.exit(1);}
