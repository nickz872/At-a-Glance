"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const logo='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 6h14M5 12h10M5 18h6"/><circle cx="19" cy="18" r="1.2" fill="currentColor" stroke="none"/></svg>';
$$('[data-logo]').forEach(x=>x.innerHTML=logo);
const URL_BASE="https://xqjahsrynpcibncedsfw.supabase.co", PUBLIC_KEY="sb_publishable_blqa42Q9smtZhOC-rlpU6Q_gusiFNjF";
let client,session=null,busy=false,epoch=0,retry=null;
const adviceRoles=[{"name":"Understand","purpose":"Clarify the situation, confirmed facts, assumptions, constraints and missing information."},{"name":"Prioritize","purpose":"Identify the most important need, real deadlines, urgency and what can wait."},{"name":"Explore","purpose":"Compare realistic options, their benefits, costs, tradeoffs and uncertainties."},{"name":"Act","purpose":"Explain a concrete, achievable next step and how to carry it out."},{"name":"Anticipate","purpose":"Prepare for likely obstacles, backup options and when to reassess."}];
const welcome="Tell me what's on your mind, even if it's only a few words. I'll help you find a practical next step.";
const empty=()=>({displays:Array.from({length:5},(_,i)=>({position:i+1,text:"—",priority:false,matter_id:null})),matters:[],interactions:[],subscription:{status:"none"},revision:0});
let state=empty();
function screen(s){for(const k of ["login","sent","app"])$("#"+k).hidden=k!==s;if(s==="app")tab("home")}
function tab(t){for(const k of ["home","account"])$("#"+k).hidden=k!==t;$$("[data-tab]").forEach(b=>b.dataset.tab===t?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"))}
function modal(title,description){const c=$("#modalContent");c.replaceChildren();const h=document.createElement("h2"),p=document.createElement("p");h.textContent=title;p.textContent=description;c.append(h,p);if(!$("#modal").open)$("#modal").showModal()}
// Personalized guides stay in memory for this signed-in session and matter revision.
const articleSheet=$("#articleSheet"),articleCache=new Map(),articlePending=new Map();
let articleTrigger=null,articleSerial=0,oldOverflow="";
function addReader(tag,value,cls){const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;$("#readerContent").append(el);return el}
function readerHeader(title,kicker){$("#readerContent").replaceChildren();addReader("p",kicker,"reader-kicker");addReader("h2",title).id="readerTitle"}
function renderArticle(data,sample=false){
 readerHeader(data.title,sample?"Sample · "+(data.role||"Advice guide"):(data.role||"Advice")+" · AI-written guide");
 const actionFirst=data.role==="Act"||data.role==="Prioritize"||data.urgent===true;
 function addSteps(){
  addReader("h3",actionFirst?"Start here":"Your next steps");
  const list=document.createElement("ol");
  for(const step of data.steps){const li=document.createElement("li");li.textContent=step;list.append(li)}
  $("#readerContent").append(list);
 }
 if(actionFirst)addSteps();
 addReader("p",data.introduction);
 for(const section of data.sections){addReader("h3",section.heading);addReader("p",section.body)}
 if(!actionFirst)addSteps();
 addReader("p",sample?"Illustrative sample. No account data or AI request was used.":"Personalized AI guidance, not a researched web article. Verify important details with appropriate sources.","reader-note");$("#readerContent").scrollTop=0
}
async function openArticle(d,trigger){
 if(!session||articleSheet.open)return;
 const role=adviceRoles[Number(d.position)-1];if(!role)return;
 if(!hasAction(d)){openRoleIntro(d,trigger);return;}
 const m=state.matters.find(x=>x.id===d.matter_id)||{id:d.matter_id,title:d.text,next_action:"",context:""};
 const ticket=++articleSerial,accountEpoch=epoch,cacheKey=JSON.stringify([session.user.id,d.position,d.text,m.id,m.updated_at??state.revision,m.title,m.context,m.next_action,m.is_urgent,m.urgency_reason,m.due_at]);
 articleTrigger=trigger;oldOverflow=document.body.style.overflow;$("#readerAddress").textContent="at glance / "+role.name.toLowerCase();
 readerHeader(d.text||m.title,role.name+" · personalized guide");addReader("p","Preparing your expanded explanation…");
 articleSheet.showModal();document.body.style.overflow="hidden";$("#readerClose").focus();
 const active=()=>articleSheet.open&&ticket===articleSerial&&accountEpoch===epoch;
 if(!m.id){readerHeader(m.title,"Saved priority");addReader("p","This action is waiting for its saved details. Close the guide and refresh your dashboard to sync it.","reader-note");return}
 try{
  let data=articleCache.get(cacheKey);
  if(!data){
    let pending=articlePending.get(cacheKey);
    if(!pending){pending=invoke("glance-article",{matter_id:m.id,position:d.position}).then(value=>{if(accountEpoch===epoch){articleCache.set(cacheKey,value);if(articleCache.size>20)articleCache.delete(articleCache.keys().next().value)}return value}).finally(()=>{if(accountEpoch===epoch)articlePending.delete(cacheKey)});articlePending.set(cacheKey,pending)}
    data=await pending;
  }
  if(active())renderArticle({...data,role:role.name,urgent:d.priority===true});
 }catch(err){if(active()){readerHeader(d.text||m.title,role.name+" · saved next action");addReader("p",m.next_action||"Ask the assistant for your next step.");addReader("p",err.message,"reader-note");const b=addReader("button","Try again","secondary");b.onclick=()=>{closeArticle();setTimeout(()=>{if(accountEpoch===epoch&&trigger.isConnected)openArticle(d,trigger)},0)}}}
}
function cleanupArticle(){articleSerial++;articleSheet.style.transform="";$("#readerContent").replaceChildren();document.body.style.overflow=oldOverflow;if(articleTrigger?.isConnected)articleTrigger.focus({preventScroll:true});articleTrigger=null}
function closeArticle(){if(articleSheet.open){articleSheet.close();cleanupArticle()}}
articleSheet.addEventListener("cancel",e=>{e.preventDefault();closeArticle()});
$("#readerClose").onclick=closeArticle;
articleSheet.addEventListener("click",e=>{if(e.target!==articleSheet)return;const r=articleSheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeArticle()});
function dismissGesture(dy,dx,ms){return dy<0&&Math.abs(dy)>Math.abs(dx)*1.15&&(dy<=-72||(dy<=-28&&-dy/Math.max(1,ms)>=.5))}
for(const grip of [$("#readerTopGrip"),$("#readerBottomGrip")]){
 let drag=null,suppressClick=false;
 grip.addEventListener("pointerdown",e=>{if(!e.isPrimary||e.button!==0)return;suppressClick=false;drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};grip.setPointerCapture(e.pointerId)});
 grip.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;const dy=e.clientY-drag.y;if(Math.abs(dy)>8||Math.abs(e.clientX-drag.x)>8)suppressClick=true;articleSheet.style.transform="translateY("+Math.max(-100,Math.min(0,dy*.6))+"px)"});
 grip.addEventListener("pointerup",e=>{if(!drag||drag.id!==e.pointerId)return;const dy=e.clientY-drag.y,dx=e.clientX-drag.x,ms=performance.now()-drag.t;drag=null;articleSheet.style.transform="";if(dismissGesture(dy,dx,ms)){suppressClick=true;closeArticle()}});
 grip.addEventListener("pointercancel",()=>{drag=null;suppressClick=true;articleSheet.style.transform=""});grip.addEventListener("click",e=>{if(!suppressClick||e.detail===0)closeArticle();suppressClick=false});
}
const sampleGuides=[{"label":"Assess your finances","priority":false,"article":{"title":"Understand your financial situation","introduction":"Start with a clear picture of what is happening before deciding how to respond. Losing income can make several problems feel urgent at once, even when their deadlines differ.","sections":[{"heading":"Separate facts from assumptions","body":"List the money available today, the income you expect, and the dates of essential bills. Mark anything you still need to confirm rather than treating estimates as facts."},{"heading":"Identify what is missing","body":"Find your current rent balance, transportation needs and benefit or employment options. A small list of unknowns is easier to investigate than one overwhelming problem."}],"steps":["Write down your available funds.","List the confirmed bills and due dates.","Mark uncertain information to verify."]}},{"label":"Cover essential needs","priority":true,"article":{"title":"Decide what needs attention first","introduction":"When money is limited, protecting essential needs and honoring real deadlines comes before optional expenses.","sections":[{"heading":"Distinguish urgency from importance","body":"Food, a safe place to stay and necessary medical care may require immediate attention. Confirm your actual rent deadline and available resources before making commitments."},{"heading":"Make a short priority list","body":"Identify one action that reduces the biggest near-term risk. Other matters can remain visible without needing to be solved today."}],"steps":["Check food and housing needs.","Confirm upcoming deadlines.","Choose today's most important action."]}},{"label":"Explore opportunities","priority":false,"article":{"title":"Compare ways to improve your circumstances","introduction":"There may be several routes to income or assistance. Compare them according to timing, reliability, cost and your own preferences.","sections":[{"heading":"Look at realistic alternatives","body":"Consider suitable jobs, temporary work, training or available public assistance. Verify eligibility and avoid offers that demand upfront payments or sensitive credentials."},{"heading":"Choose a manageable combination","body":"One near-term option may address immediate expenses while a longer-term plan supports stable work."}],"steps":["List two or three realistic options.","Compare time, cost and requirements.","Choose an option to investigate first."]}},{"label":"Apply for employment","priority":false,"article":{"title":"Take a concrete step toward employment","introduction":"A focused job-search session can make more progress than trying to solve every part of your financial situation at once.","sections":[{"heading":"Prepare an application","body":"Update your résumé with relevant skills and examples. Choose a suitable role and tailor your application to its requirements."},{"heading":"Make progress measurable","body":"Set an achievable target, record where you apply, and plan a follow-up. Keep enough time for essential needs and rest."}],"steps":["Choose one relevant vacancy.","Tailor and send an application.","Record the next follow-up."]}},{"label":"Build a backup plan","priority":false,"article":{"title":"Prepare for setbacks without assuming the worst","introduction":"A backup plan gives you flexibility if income or assistance takes longer than expected.","sections":[{"heading":"Identify likely obstacles","body":"Think about delayed replies, transportation problems and bills that come due before income arrives. Focus on practical possibilities rather than treating every possible setback as certain."},{"heading":"Prepare alternatives","body":"Identify trusted contacts, verified assistance resources and an alternative transportation or payment plan. Review the plan when circumstances change."}],"steps":["Choose one likely obstacle.","Identify a backup option.","Decide when to review the plan."]}}];
function openSample(index,trigger){if(articleSheet.open)return;articleTrigger=trigger;oldOverflow=document.body.style.overflow;articleSerial++;$("#readerAddress").textContent="at glance / "+adviceRoles[index].name.toLowerCase();renderArticle({...sampleGuides[index].article,role:adviceRoles[index].name},true);articleSheet.showModal();document.body.style.overflow="hidden";$("#readerClose").focus()}
function openRoleIntro(d,trigger){if(articleSheet.open)return;const role=adviceRoles[d.position-1];if(!role)return;articleTrigger=trigger;oldOverflow=document.body.style.overflow;articleSerial++;$("#readerAddress").textContent="at glance / "+role.name.toLowerCase();readerHeader(role.name,"How this advice element works");addReader("p",role.purpose);addReader("p","Tell the assistant what is on your mind. This button will adapt to your situation and open a personalized expanded guide.");articleSheet.showModal();document.body.style.overflow="hidden";$("#readerClose").focus()}

function displayAt(displays,index){
 const list=Array.isArray(displays)?displays:[];
 const explicit=list.some(s=>Number.isInteger(Number(s?.position))&&Number(s.position)>=1&&Number(s.position)<=5);
 const d=explicit?list.find(s=>Number(s?.position)===index+1):list[index];
 return {...(d||{}),position:index+1,text:typeof d?.text==="string"?d.text:"—"};
}
function hasAction(d){return !!d?.matter_id||(typeof d?.text==="string"&&d.text.trim()!==""&&!["—","–","-"].includes(d.text.trim()))}
function tile(d,i,preview=false){
 const role=adviceRoles[i];const populated=hasAction(d);const el=document.createElement("button");
 el.type="button";el.className="tile advice-tile action-tile"+(d?.priority?" urgent":"")+(!populated?" advice-empty":"");el.dataset.position=String(i+1);
 el.setAttribute("aria-label",role.name+". "+(populated?d.text:role.purpose)+(d?.priority?", urgent":"")+". Open guide");
 el.onclick=()=>openArticle({...d,position:i+1},el);
 const n=document.createElement("span"),copy=document.createElement("span"),tag=document.createElement("span"),l=document.createElement("span"),dot=document.createElement("span"),arrow=document.createElement("span");
 n.className="num";n.textContent=String(i+1).padStart(2,"0");copy.className="advice-copy";tag.className="advice-role";tag.textContent=role.name;l.className="label";l.textContent=populated?d.text:["Clarify the situation","Identify what matters","Consider your options","Plan your next step","Prepare for obstacles"][i];copy.append(tag,l);dot.className="dot";dot.setAttribute("aria-hidden","true");arrow.className="action-arrow";arrow.textContent="↗";arrow.setAttribute("aria-hidden","true");el.append(n,copy,dot,arrow);return el;
}
function msg(role,text){const p=document.createElement("p");p.className="msg "+role;p.textContent=text;$("#chatLog").append(p);$("#chatLog").scrollTop=$("#chatLog").scrollHeight}
function render(){ $("#board").replaceChildren(...Array.from({length:5},(_,i)=>tile(displayAt(state.displays,i),i)));$("#chatLog").replaceChildren();if(!state.interactions.length)msg("assistant",welcome);for(const x of state.interactions){msg("user",x.prompt);msg("assistant",x.reply)}$("#accountEmail").textContent=session?.user?.email||"Your account";$("#matterCount").textContent=state.matters.length;$("#boardState").textContent="01–05 · Advice method";const ml=$("#matterList");ml.replaceChildren();for(const m of state.matters){const b=document.createElement("button"),a=document.createElement("span"),s=document.createElement("small");b.className="matter-link";a.textContent=m.title;s.textContent=m.status;b.append(a,s);b.onclick=()=>modal(m.title,m.next_action||"No next action recorded.");ml.append(b)}if(!state.matters.length)ml.textContent="No matters yet.";$("#account .panel .tag").textContent=state.subscription.status==="none"?"Pilot access":state.subscription.status;}
async function invoke(name,body={}){const owner=session?.user?.id,version=epoch;const current=await client.auth.getSession();if(!owner||epoch!==version||owner!==current.data.session?.user?.id)throw Error("Your session changed. Try again.");const token=current.data.session?.access_token;if(!token)throw Error("Sign in again to continue.");const res=await fetch(URL_BASE+"/functions/v1/"+name,{method:"POST",headers:{Authorization:"Bearer "+token,apikey:PUBLIC_KEY,"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await res.json().catch(()=>({}));if(!res.ok)throw Object.assign(Error(data.error||"Service unavailable. Please retry."),{status:res.status});return data}
async function load(){const e=epoch;try{const data=await invoke("glance-context");if(e!==epoch)return;state=data;render();$("#chatState").textContent="Priorities up to date"}catch(err){if(e===epoch){$("#chatState").textContent="Unable to sync";modal("Unable to load your dashboard",err.message)}}}
async function signed(s){
 if(s&&session?.user.id===s.user.id){session=s;return}
 closeArticle();
 if($("#modal").open)$("#modal").close();
 $("#modalContent").replaceChildren();
 articleCache.clear();articlePending.clear();epoch++;session=s||null;state=empty();retry=null;busy=false;
 $("#prompt").value="";$("#send").disabled=true;$("#chatState").textContent="";
 if(!s){$("#sentEmail").textContent="";$("#email").value=""}
 render();screen(s?"app":"login");
 if(s)await load();
}
$("#preview").replaceChildren(...sampleGuides.map((sample,i)=>{const el=tile({text:sample.label,priority:sample.priority,matter_id:"sample-"+i},i);el.onclick=()=>openSample(i,el);el.setAttribute("aria-label",adviceRoles[i].name+". "+sample.label+". Read sample guide");return el}));
$("#closeModal").onclick=()=>$("#modal").close();$$("[data-tab]").forEach(b=>b.onclick=()=>tab(b.dataset.tab));$("#backLogin").onclick=()=>screen("login");
const providerButtons=$$("[data-provider]");
$("#loginForm").onsubmit=async e=>{e.preventDefault();if(!client)return modal("Connection unavailable","Reload and try again.");if(accessBusy)return;accessBusy=true;const controls=[...providerButtons,$("#emailAccess")];controls.forEach(b=>b.disabled=true);try{const email=$("#email").value.trim();const {error}=await client.auth.signInWithOtp({email,options:{shouldCreateUser:true,emailRedirectTo:location.origin+"/"}});if(error)throw error;$("#sentEmail").textContent=email;screen("sent")}catch(err){modal("Could not send magical link","Check your email address and try again. If the problem continues, email access may need configuration.")}finally{accessBusy=false;controls.forEach(b=>b.disabled=false)}};
// OAuth is initiated only for supported providers; Supabase handles PKCE and callback validation.
let accessBusy=false;
for(const button of providerButtons){
 button.onclick=async()=>{
  const provider=button.dataset.provider;
  if(!["google","github"].includes(provider)||accessBusy)return;
  if(!client)return modal("Connection unavailable","Reload and try again.");
  accessBusy=true;const controls=[...providerButtons,$("#emailAccess")];controls.forEach(b=>b.disabled=true);
  try{
   const {data,error}=await client.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+"/"}});
   if(error||!data?.url)throw Error("OAuth unavailable");
  }catch{
   modal("Sign-in unavailable",(provider==="google"?"Google":"GitHub")+" access may need to be enabled in Supabase. You can still use a magical email link.");
  }finally{accessBusy=false;controls.forEach(b=>b.disabled=false)}
 };
}
$("#chatgptAccess").onclick=()=>modal("ChatGPT access","Coming soon. This requires an approved OpenAI sign-in integration; no credentials are collected here.");
// Magical Code deliberately has no authentication handler yet.
$("#prompt").oninput=()=>$("#send").disabled=busy||!$("#prompt").value.trim();
$("#compose").onsubmit=async e=>{e.preventDefault();const prompt=$("#prompt").value.trim();if(!prompt||busy||!session)return;const currentEpoch=epoch;busy=true;$("#send").disabled=true;$("#chatState").textContent="Thinking…";if(!retry||retry.prompt!==prompt)retry={prompt,client_request_id:crypto.randomUUID()};try{const result=await invoke("glance-chat-actions",retry);if(currentEpoch!==epoch)return;retry=null;$("#prompt").value="";await load();if(currentEpoch!==epoch)return;if(state.revision<result.revision){state.displays=result.displays;state.revision=result.revision;state.interactions.push({prompt,reply:result.reply});render()}}catch(err){if(currentEpoch===epoch){if(err.status===409){retry=null;await load();if(currentEpoch!==epoch)return}$("#chatState").textContent="Not saved";modal("Unable to send",err.message)}}finally{if(currentEpoch===epoch){busy=false;$("#send").disabled=!$("#prompt").value.trim()}}};
$("#signout").onclick=async()=>{if(busy)return;try{const {error}=await client.auth.signOut();if(error)throw error;await signed(null)}catch(err){modal("Unable to sign out",err.message)}};
(async()=>{try{if(!window.supabase)throw Error("Authentication library failed to load.");client=window.supabase.createClient(URL_BASE,PUBLIC_KEY,{auth:{flowType:"pkce",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});const {data,error}=await client.auth.getSession();if(error)throw error;await signed(data.session);client.auth.onAuthStateChange((event,s)=>{setTimeout(()=>signed(s),0)})}catch(err){modal("Connection unavailable",err.message)}})();
