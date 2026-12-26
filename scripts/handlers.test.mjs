import test from "node:test";
import assert from "node:assert/strict";
const id="aaaaaaaa-aaaa-4000-9000-000000000000";
const matter="bbbbbbbb-bbbb-4000-9000-000000000000";
const prompt="Follow up";
const data={prompt,client_request_id:"cccccccc-cccc-4000-9000-000000000000",matter_id:matter,position:1};
const board=[{position:1,matter_id:matter,display_text:"Call"}];
const enabled={
  SUPABASE_URL:"https://db.test",SUPABASE_SERVICE_ROLE_KEY:"mock-service",SUPABASE_ANON_KEY:"mock-public",
  GLANCE_AI_PROVIDER:"openrouter",GLANCE_AI_ENABLED:"true",GLANCE_OPENROUTER_ENABLED:"true",
  OPENROUTER_API_KEY:"mock-free",OPENROUTER_MODEL:"example/test:free",GLANCE_ARTICLES_ENABLED:"true"
};
const handlers={};
let settings;
for (const name of ["glance-chat","glance-chat-actions","glance-article"]) {
  globalThis.Deno={env:{get:key=>settings[key]},serve:fn=>{handlers[name]=fn}};
  await import("../supabase/functions/"+name+"/index.ts");
}
async function run(name,options={}){
  settings={...enabled,...options.env};
  const providers=[],commits=[],reservations=[],problems=[];
  let reads=0;
  const mock=(url,init)=>{
    const target=new URL(url), path=target.pathname, params=target.searchParams;
    const headers=new Headers(init.headers);
    if (target.host==="openrouter.ai") {
      providers.push(JSON.parse(init.body));
      assert.equal(headers.get("authorization"),"Bearer mock-free");
      assert.equal(init.redirect,"error");
      const output=options.output??{reply:"Test",changes:[],slots:null};
      return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify(output)}}]});
    }
    assert.equal(target.origin,"https://db.test");
    if(path==="/auth/v1/user"){
      assert.equal(headers.get("authorization"),"Bearer mock-user");
      return Response.json({id,email_confirmed_at:options.unconfirmed?null:"test"});
    }
    if(path.startsWith("/rest/v1/rpc/")){
      assert.equal(headers.get("authorization"),"Bearer mock-service");
      const body=JSON.parse(init.body);
      assert.equal(body.p_user_id,id);
      if(path.endsWith("glance_reserve_pilot_request")){
        reservations.push(body);
        return Response.json(options.reservation??"reserved");
      }
      assert.equal(path,"/rest/v1/rpc/glance_commit_turn");
      commits.push(body);
      return Response.json({revision:4});
    }
    assert.equal(params.get("user_id"),"eq."+id);
    if (name==="glance-article")assert.equal(headers.get("authorization"),"Bearer mock-user");
    if(path.endsWith("glance_profiles"))return Response.json([{dashboard_revision:options.conflict&&reads++?4:3}]);
    if(path.endsWith("glance_dashboard"))return Response.json(options.hidden?[]:board);
    if(path.endsWith("glance_matters"))return Response.json([{id:matter,status:"active",title:"Work"}]);
    assert.equal(path,"/rest/v1/glance_interactions");
    return Response.json(options.replayed?[{prompt,reply:"Stored",dashboard_snapshot:[],dashboard_revision:3}]:[]);
  };
  globalThis.fetch=async(url,init)=>{
    try{return mock(url,init)}catch(e){problems.push(e.message);throw e}
  };
  const request=new Request("https://local.test",{method:"POST",headers:{authorization:"Bearer mock-user"},body:JSON.stringify({...data,...options.input})});
  const response=await handlers[name](request);
  assert.deepEqual(problems,[]);
  return {status:response.status,result:await response.json(),providers,commits,reservations};
}
for(const name of Object.keys(handlers)){
  test(name+" rejects unconfirmed users and disabled or paid configurations before reserving quota",async()=>{
    for(const [options,expected] of [
      [{unconfirmed:true},401],
      [{env:{GLANCE_AI_ENABLED:"false"}},503],
      [{env:{GLANCE_AI_PROVIDER:"vercel",GLANCE_GATEWAY_ENABLED:"true"}},503],
      [{env:{OPENROUTER_MODEL:"test/paid"}},503]
    ]){
      const r=await run(name,options);
      assert.equal(r.status,expected);assert.equal(r.reservations.length+r.providers.length+r.commits.length,0);
    }
  });
  test(name+" rejects exhausted shared quota without calling provider",async()=>{
    const r=await run(name,{reservation:"limit"});
    assert.equal(r.status,429);assert.equal(r.reservations.length,1);assert.equal(r.providers.length+r.commits.length,0);
  });
  if(name==="glance-article")continue;
  test(name+" preserves saved priorities for advice and rejects a mid-read revision change",async()=>{
    const ok=await run(name);
    assert.equal(ok.status,200);assert.equal(ok.providers.length,1);assert.equal(ok.reservations[0].p_request_id,data.client_request_id);
    assert.deepEqual(ok.commits[0].p_slots,[{matter_id:matter,text:"Call"}]);
    assert.equal(ok.commits[0].p_expected_revision,3);
    const conflict=await run(name,{conflict:true});
    assert.equal(conflict.status,409);assert.equal(conflict.providers.length+conflict.commits.length+conflict.reservations.length,0);
  });
  test(name+" replays saved requests and rejects duplicate reservations",async()=>{
    const replay=await run(name,{replayed:true});
    assert.equal(replay.result.reply,"Stored");
    assert.equal(replay.reservations.length+replay.providers.length,0);
    const duplicate=await run(name,{reservation:"duplicate"});
    assert.equal(duplicate.status,409);assert.equal(duplicate.providers.length+duplicate.commits.length,0);
  });
}
test("guides require a visible matching role and an enabled article flag",async()=>{
  for(const [options,expected] of [[{hidden:true},404],[{input:{position:4}},409],[{env:{GLANCE_ARTICLES_ENABLED:"false"}},503]]){
    const r=await run("glance-article",options);
    assert.equal(r.status,expected);assert.equal(r.providers.length+r.reservations.length,0);
  }
});
test("guide output uses the server role and never writes to the dashboard",async()=>{
  const r=await run("glance-article",{output:{title:"Next",introduction:"Intro",sections:[{heading:"Read",body:"Body"}],steps:["One"],role:"Act"}});
  assert.equal(r.status,200);assert.equal(r.providers.length,1);assert.equal(r.result.role,"Understand");assert.equal(r.commits.length,0);
});
test("new five-element advice maps each temporary ID exactly once",async()=>{
  const changes=Array.from({length:5},(_,i)=>({id:"new-"+(i+1),title:"Test "+i,status:"active",context:"",next_action:"",is_urgent:false,urgency_reason:null}));
  const output={reply:"Here",changes,slots:changes.map(c=>({id:c.id,text:c.title}))};
  const r=await run("glance-chat-actions",{output});
  assert.equal(r.status,200);assert.equal(r.commits.length,1);
  const {p_changes,p_slots}=r.commits[0];
  assert.deepEqual(p_slots.map(s=>s.matter_id),p_changes.map(m=>m.id));
  assert.equal(new Set(p_slots.map(s=>s.matter_id)).size,5);
});
