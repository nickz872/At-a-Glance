import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
const source=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
class Element {
  constructor(){this.children=[];this.style={};this.dataset={};this.value="";this.open=false;this.isConnected=true}
  setAttribute(k,v){this[k]=v}
  removeAttribute(k){delete this[k]}
  addEventListener(k,f){this["on"+k]=f}
  append(...els){this.children.push(...els)}
  replaceChildren(...els){this.children=els}
  showModal(){this.open=true}
  close(){this.open=false}
  focus(){}
}
const submit = {preventDefault(){}};
async function page() {
  const els=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>["#"+m[1],new Element()]));
  const providers=[...html.matchAll(/id="(\w+Access)"[^>]*data-provider="([^"]+)"/g)].map(([,id,provider])=>{
    const el=els["#"+id];el.dataset.provider=provider;return el;
  });
  const calls=[], sent=[];
  let session;
  const auth={
    async signInWithOAuth(params){calls.push(params);return {data:{url:"https://provider.test"}}},
    async signInWithOtp(params){calls.push(params);return {}},
    async getSession(){return {data:{session}}},
    async signOut(){session=null;return {}},
    onAuthStateChange(listener){this.listener=listener}
  };
  const document={
    body:new Element(),createElement:()=>new Element(),
    querySelectorAll:s=>s==="[data-provider]"?providers:[],
    querySelector:s=>s==="[data-provider]"?providers[0]:els[s]??=new Element(),
  };
  const window={supabase:{createClient(_url,_key,opts){
    assert.equal(opts.auth.flowType,"pkce");return {auth}
  }}};
  async function fetch(url,{headers,body}){
    assert.equal(headers.Authorization,"Bearer "+session.access_token);
    const id=session.user.id;
    const name=url.split("/").pop();
    sent.push([name,id,JSON.parse(body)]);
    if(name==="glance-context")return Response.json({displays:[{position:1,text:"Check",matter_id:"item"}],matters:[{id:"item",title:"Private "+id,status:"active",next_action:"Continue"}],interactions:[],subscription:{status:"none"},revision:1});
    if(name==="glance-article")return Response.json({title:"Guide "+id,steps:["Action"],sections:[],introduction:"Intro"});
    if(name==="glance-chat-actions")return Response.json({revision:1});
    throw Error("Unexpected request");
  }
  const context=vm.createContext({document,window,fetch,location:{origin:"https://glance.test"},crypto,setTimeout:f=>f()});
  vm.runInContext(source,context);
  await setImmediate();
  assert.equal(typeof auth.listener,"function");
  return {els,context,sent,calls,async signIn(id){
    session={user:{id,email:id+"@test.invalid"},access_token:id};
    auth.listener("SIGNED_IN",session);
    await setImmediate();
  }};
}
test("PKCE client starts, email signup and both OAuth buttons share the correct callback", async()=>{
  const {els,calls}=await page();
  els["#email"].value=" test@example.test ";
  await els["#loginForm"].onsubmit(submit);
  await els["#googleAccess"].onclick();
  await els["#githubAccess"].onclick();
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[
    {email:"test@example.test",options:{shouldCreateUser:true,emailRedirectTo:"https://glance.test/"}},
    {provider:"google",options:{redirectTo:"https://glance.test/"}},
    {provider:"github",options:{redirectTo:"https://glance.test/"}}
  ]);
});
test("five interactive sample guides make zero requests and support dismissal",async()=>{
  const {els,context,sent}=await page();
  const buttons=els["#preview"].children;
  assert.equal(buttons.length,5);
  for(const b of buttons){
    b.onclick();
    assert.equal(els["#articleSheet"].open,true);
    assert.match(els["#readerContent"].children[0].textContent,/Sample/);
    els["#readerClose"].onclick();
    assert.equal(els["#articleSheet"].open,false);
  }
  assert.ok(context.dismissGesture(-80,1,1000));
  assert.ok(!context.dismissGesture(-20,90,20));
  assert.equal(sent.length,0);
});
test("private modals and article cache reset on account change, chat and guides have distinct endpoints",async()=>{
  const {els,signIn,sent}=await page();
  for(const id of ["first","second"]){
    await signIn(id);
    assert.equal(els["#app"].hidden,false);
    await els["#board"].children[1].onclick();
    assert.match(els["#readerContent"].children[0].textContent,/How this/);
    els["#readerClose"].onclick();
    for(let i=0;i<2;i++){
      await els["#board"].children[0].onclick();
      assert.equal(els["#readerContent"].children[1].textContent,"Guide "+id);
      els["#readerClose"].onclick();
    }
    assert.equal(sent.filter(([name,user])=>name==="glance-article"&&user===id).length,1);
    els["#prompt"].value="Test";
    await els["#compose"].onsubmit(submit);
    assert.ok(sent.some(([name,user])=>name==="glance-chat-actions"&&user===id));
    els["#matterList"].children[0].onclick();
    assert.equal(els["#modalContent"].children[0].textContent,"Private "+id);
    await els["#signout"].onclick();
    assert.equal(els["#login"].hidden,false);
    assert.equal(els["#modal"].open,false);
    assert.equal(els["#modalContent"].children.length,0);
  }
});
