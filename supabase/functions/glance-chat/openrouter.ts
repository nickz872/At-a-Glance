// OpenRouter's OpenAI-compatible API, server-side only.
import OpenAI from "npm:openai@6.16.0";
import { PILOT_MODEL } from "../_shared/pilot.ts";
export { PILOT_MODEL, pilotConfig } from "../_shared/pilot.ts";
export class RouterError extends Error {
  constructor(public status:number, message:string) { super(message); this.name="RouterError"; }
}
export async function openRouterChat(key:string|undefined,model:string,system:string,prompt:string,fetcher?:typeof fetch):Promise<string> {
  if(!key?.trim())throw new RouterError(503,"OpenRouter API key is not configured.");
  if(model !== PILOT_MODEL)throw new RouterError(503,"OpenRouter requires an approved free model slug.");
  const client=new OpenAI({apiKey:key,organization:null,project:null,webhookSecret:null,logLevel:"off",baseURL:"https://openrouter.ai/api/v1",timeout:30000,maxRetries:0,fetchOptions:{redirect:"error"},...(fetcher?{fetch:fetcher}:{})});
  const params={
    model, messages:[{role:"system" as const,content:system},{role:"user" as const,content:prompt}],
    stream:false as const,response_format:{type:"json_object" as const},max_tokens:1800,
    provider:{allow_fallbacks:false,require_parameters:true,data_collection:"deny" as const,zdr:true,max_price:{prompt:0,completion:0,request:0}}
  };
  try {
    const result=await client.chat.completions.create(params);
    const choice=result.choices?.[0];
    if(choice?.finish_reason!=="stop"||typeof choice.message?.content!=="string"||!choice.message.content.trim())throw new RouterError(502,"OpenRouter returned an incomplete or empty reply.");
    return choice.message.content;
  } catch (err) {
    if(err instanceof RouterError)throw err;
    const status=(err as {status?:number})?.status;
    if(status===429)throw new RouterError(429,"OpenRouter free-model rate limit reached. Try again later.");
    if(status===401||status===403)throw new RouterError(503,"OpenRouter credentials or privacy settings need attention.");
    if(status===402)throw new RouterError(503,"OpenRouter credits are unavailable. No paid fallback was attempted.");
    if(status===400||status===404)throw new RouterError(503,"No compatible free OpenRouter endpoint is available with the required privacy settings.");
    throw new RouterError(503,"OpenRouter is temporarily unavailable. Your priorities have not changed.");
  }
}
