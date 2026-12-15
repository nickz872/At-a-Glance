// Seven-day pilot. No automatic routing, web tools, alternate keys or retries.
export const MODEL = "openai/gpt-4.1-mini";
const BASE = "https://ai-gateway.vercel.sh/v1";
export const INPUT_BYTES = 4600;
export const byteLength = (s: string) => new TextEncoder().encode(s).length;

export class PilotError extends Error {
  constructor(public code: string, public status = 503) {
    super(code);
  }
}

export async function checkRoute(send = fetch) {
  // Never include a user prompt, bearer token or account ID in this request.
  const r = await send(BASE + "/models/" + MODEL + "/endpoints", {
    redirect: "error", signal: AbortSignal.timeout(12000),
    headers: {"Cache-Control":"no-cache"},
  });
  if (!r.ok) throw new PilotError("catalog_unavailable");
  const listing = (await r.json()).data;
  const route = listing?.endpoints?.find((e: {provider_name: string}) => e.provider_name === "openai");
  if (listing?.id !== MODEL || route?.status !== 0 || route.has_zdr !== true ||
      route.has_no_training !== true || !route.supported_parameters?.includes("response_format")) {
    throw new PilotError("route_blocked");
  }
  const price = route.pricing;
  if (!price || price.prompt !== "0.0000004" || price.completion !== "0.0000016" ||
      !["0","0.0000001"].includes(price.input_cache_read) ||
      (price.internal_reasoning ?? "0") !== "0" || (price.request ?? "0") !== "0") {
    throw new PilotError("price_changed");
  }
}

export async function generate(key: string, system: string, message: string, send = fetch) {
  if (!key || byteLength(system) + byteLength(message) > INPUT_BYTES) throw new PilotError("input_limit");
  await checkRoute(send);
  const r = await send(BASE + "/chat/completions", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: {Authorization:"Bearer "+key, "Content-Type":"application/json"},
    body: JSON.stringify({
      model: MODEL, providerOptions:{gateway:{only:["openai"]}},
      messages:[{role:"system", content:system},{role:"user",content:message}],
      response_format:{type:"json_object"}, max_tokens:1100, store:false, stream:false,
    }),
  });
  if (!r.ok) throw new PilotError("provider_"+r.status, r.status===429 ? 429 : 503);
  const data = await r.json();
  const choice = data?.choices?.[0];
  if (!choice || choice.finish_reason !== "stop" || typeof choice.message?.content !== "string" ||
      !choice.message.content.trim()) throw new PilotError("incomplete",502);
  return choice.message.content as string;
}

// Keep current priorities and recent updates ahead of older context. Never send
// account IDs, email fields, subscription records or full interaction snapshots.
export function boundedContext(system:string, input: {prompt:string; timezone:string; now:string; matters:unknown[]; history:unknown[]}) {
  const {prompt,timezone,now,matters,history}=input;
  const payload = {prompt,timezone,now,matters:[] as unknown[], history:[] as unknown[]};
  const fits = () => byteLength(JSON.stringify(payload))+byteLength(system)<=INPUT_BYTES;
  for (const matter of matters) {
    payload.matters.push(matter);
    if(!fits())payload.matters.pop();
  }
  for(const item of history.slice().reverse()) {
    payload.history.unshift(item);
    if(!fits())payload.history.shift();
  }
  return payload;
}
