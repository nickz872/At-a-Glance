// OpenRouter's OpenAI-compatible API, server-side only.

export function pilotConfig(read: (name: string) => string | undefined) {
  if (read("GLANCE_AI_PROVIDER") !== "openrouter" ||
      read("GLANCE_AI_ENABLED") !== "true" ||
      read("GLANCE_OPENROUTER_ENABLED") !== "true") return null;
  const model = read("OPENROUTER_MODEL");
  const key = read("OPENROUTER_API_KEY")?.trim();
  if (!key || !model || !isFreeModel(model)) return null;
  return {key, model};
}
export function isFreeModel(model:string) {
  return /^[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*:free$/i.test(model);
}
export class RouterError extends Error {
  readonly status:number;
  constructor(status:number, message:string) { super(message); this.name="RouterError"; this.status=status; }
}
export async function openRouterChat(key:string|undefined,model:string,system:string,prompt:string,fetcher?:typeof fetch):Promise<string> {
  if(!key?.trim())throw new RouterError(503,"OpenRouter API key is not configured.");
  if(!isFreeModel(model))throw new RouterError(503,"OpenRouter requires an approved free model slug.");
  const params={
    model, messages:[{role:"system" as const,content:system},{role:"user" as const,content:prompt}],
    stream:false as const,response_format:{type:"json_object" as const},max_tokens:1800,
    provider:{require_parameters:true,data_collection:"deny" as const,zdr:true,max_price:{prompt:0,completion:0,request:0}}
  };
  try {
    const response=await (fetcher ?? fetch)("https://openrouter.ai/api/v1/chat/completions", {
      method:"POST", redirect:"error", signal:AbortSignal.timeout(30000),
      headers:{"Content-Type":"application/json",Authorization:"Bearer "+key.trim()},
      body:JSON.stringify({...params,store:false})
    });
    if(!response.ok)throw {status:response.status};
    const result=await response.json();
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
