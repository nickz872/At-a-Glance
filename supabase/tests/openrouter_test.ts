import { pilotConfig, PILOT_MODEL, openRouterChat, RouterError } from "../functions/glance-chat/openrouter.ts";
const mockModel="openai/gpt-oss-20b:free";
function assert(condition:unknown,message="Assertion failed"){if(!condition)throw Error(message)}
const ok={id:"mock",object:"chat.completion",created:1,model:mockModel,choices:[{index:0,finish_reason:"stop",message:{role:"assistant",content:'{"reply":"Buy groceries","changes":[],"slots":[]}'}}]};
Deno.test("exact model only",async()=>{
  assert(PILOT_MODEL===mockModel);
  for(const model of ["openrouter/free","openrouter/auto","example/test:free","openai/gpt-oss-20b"]){
    let sent=false;
    try { await openRouterChat("test",model,"JSON","test",()=>{sent=true;throw Error()});throw Error("unexpected model"); }
    catch(e){ assert(!sent && e instanceof RouterError && e.status===503); }
  }
});
Deno.test("missing key fails before network",async()=>{try{await openRouterChat(undefined,mockModel,"JSON","test",()=>{throw Error("unexpected network")});throw Error("accepted missing key")}catch(e){assert(e instanceof RouterError&&e.status===503)}});
Deno.test("SDK sends exact endpoint, bearer token and privacy/price restrictions",async()=>{let calls=0;const fetcher:typeof fetch=async(input,init)=>{calls++;const r=new Request(input,init);assert(r.url==="https://openrouter.ai/api/v1/chat/completions");assert(r.headers.get("authorization")==="Bearer mock-key");const b=await r.json();assert(b.model===mockModel && !b.models && b.provider.allow_fallbacks===false && b.provider.require_parameters===true);assert(r.redirect==="error");assert(b.provider.zdr===true&&b.provider.data_collection==="deny"&&b.provider.max_price.prompt===0&&b.provider.max_price.completion===0&&b.provider.max_price.request===0);assert(b.response_format.type==="json_object");return Response.json(ok)};const out=await openRouterChat("mock-key",mockModel,"JSON only","test",fetcher);assert(JSON.parse(out).reply==="Buy groceries");assert(calls===1)});
Deno.test("rate limit fails once without retry",async()=>{let calls=0;try{await openRouterChat("mock-key",mockModel,"JSON","test",async()=>{calls++;return Response.json({error:{message:"rate limited"}},{status:429})});throw Error("unexpected success")}catch(e){assert(e instanceof RouterError&&e.status===429);assert(calls===1)}});
Deno.test("paid model fails before network",async()=>{try{await openRouterChat("mock-key","openai/gpt-4.1-mini","JSON","test",()=>{throw Error("unexpected network")});throw Error("accepted paid model")}catch(e){assert(e instanceof RouterError&&e.status===503)}});
Deno.test("truncated reply rejected",async()=>{try{await openRouterChat("mock-key",mockModel,"JSON","test",async()=>Response.json({...ok,choices:[{...ok.choices[0],finish_reason:"length"}]}));throw Error("unexpected success")}catch(e){assert(e instanceof RouterError&&e.status===502)}});

const enabled: Record<string,string> = {
  GLANCE_AI_ENABLED:"true", GLANCE_AI_PROVIDER:"openrouter",
  GLANCE_OPENROUTER_ENABLED:"true", OPENROUTER_API_KEY:"mock-key",
  OPENROUTER_MODEL:mockModel, GLANCE_GATEWAY_ENABLED:"true", AI_GATEWAY_API_KEY:"mock"
};
Deno.test("pilot requires every OpenRouter setting even with Gateway enabled",()=>{
  for(const name of Object.keys(enabled).slice(0,5)){
    assert(!pilotConfig(k=>k===name?undefined:enabled[k]),name);
  }
  assert(pilotConfig(k=>enabled[k])?.model===mockModel);
});
Deno.test("pilot rejects paid providers, automatic routing and disabled flags",()=>{
  for(const override of [{GLANCE_AI_PROVIDER:"vercel"},{OPENROUTER_MODEL:"openrouter/free"},
    {OPENROUTER_MODEL:"example/test:free"},{OPENROUTER_MODEL:"example/paid"},{GLANCE_AI_ENABLED:"false"},
    {GLANCE_OPENROUTER_ENABLED:"false"},{OPENROUTER_API_KEY:" "}]){
    const settings:Record<string,string|undefined>={...enabled,...override};
    assert(!pilotConfig(k=>settings[k]));
  }
});
