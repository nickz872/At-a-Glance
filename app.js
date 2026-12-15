"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const logo='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 6h14M5 12h10M5 18h6"/><circle cx="19" cy="18" r="1.2" fill="currentColor" stroke="none"/></svg>';
$$('[data-logo]').forEach(x=>x.innerHTML=logo);
const URL_BASE="https://xqjahsrynpcibncedsfw.supabase.co", PUBLIC_KEY="sb_publishable_blqa42Q9smtZhOC-rlpU6Q_gusiFNjF";
let client,session=null,busy=false,epoch=0,retry=null;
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
function renderArticle(data,sample=false){readerHeader(data.title,sample?"Sample action guide":"AI-written action guide");addReader("p",data.introduction);for(const section of data.sections){addReader("h3",section.heading);addReader("p",section.body)}addReader("h3","Your next steps");const list=document.createElement("ol");for(const step of data.steps){const li=document.createElement("li");li.textContent=step;list.append(li)}$("#readerContent").append(list);addReader("p",sample?"Illustrative sample. No account data or AI request was used.":"Personalized AI guidance, not a researched web article. Verify important details with appropriate sources.","reader-note");$("#readerContent").scrollTop=0}
async function openArticle(d,trigger){
 if(!session||!hasAction(d)||articleSheet.open)return;
 const m=state.matters.find(x=>x.id===d.matter_id)||{id:d.matter_id,title:d.text,next_action:"",context:""};
 const ticket=++articleSerial,accountEpoch=epoch,cacheKey=JSON.stringify([session.user.id,m.id,m.updated_at??state.revision,m.title,m.context,m.next_action,m.is_urgent,m.urgency_reason,m.due_at]);
 articleTrigger=trigger;oldOverflow=document.body.style.overflow;$("#readerAddress").textContent="at glance / action "+String(d.position??"");
 readerHeader(m.title,"Personalized guide");addReader("p","Preparing your guide…");
 articleSheet.showModal();document.body.style.overflow="hidden";$("#readerClose").focus();
 const active=()=>articleSheet.open&&ticket===articleSerial&&accountEpoch===epoch;
 if(!m.id){readerHeader(m.title,"Saved priority");addReader("p","This action is waiting for its saved details. Close the guide and refresh your dashboard to sync it.","reader-note");return}
 try{
  let data=articleCache.get(cacheKey);
  if(!data){
    let pending=articlePending.get(cacheKey);
    if(!pending){pending=invoke("glance-article",{matter_id:m.id}).then(value=>{if(accountEpoch===epoch){articleCache.set(cacheKey,value);if(articleCache.size>20)articleCache.delete(articleCache.keys().next().value)}return value}).finally(()=>articlePending.delete(cacheKey));articlePending.set(cacheKey,pending)}
    data=await pending;
  }
  if(active())renderArticle(data);
 }catch(err){if(active()){readerHeader(m.title,"Saved next action");addReader("p",m.next_action||"Ask the assistant for your next step.");addReader("p",err.message,"reader-note");const b=addReader("button","Try again","secondary");b.onclick=()=>{closeArticle();setTimeout(()=>{if(accountEpoch===epoch&&trigger.isConnected)openArticle(d,trigger)},0)}}}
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
const sampleGuides=[{"label":"Prepare for interview","priority":true,"article":{"title":"Make the most of your interview","introduction":"Prepare in a way that helps you feel confident without overloading yourself.","sections":[{"heading":"Prepare tonight","body":"Review the job description and practice three examples of problems you have solved."},{"heading":"Before the interview","body":"Confirm the time, route and documents."}],"steps":["Practice a short introduction.","Confirm transportation.","Prepare one question."]}},{"label":"Arrange transportation","priority":false,"article":{"title":"Make a reliable travel plan","introduction":"Choose an affordable route and a backup.","sections":[{"heading":"Compare options","body":"Check transit, walking or a ride from someone you trust."},{"heading":"Allow extra time","body":"Confirm the route before departure."}],"steps":["Check the route.","Estimate cost.","Choose a backup."]}},{"label":"Manage monthly budget","priority":false,"article":{"title":"Build a simple monthly budget","introduction":"Start with essentials and work with your actual resources.","sections":[{"heading":"List essentials","body":"Write down housing, food, utilities and transportation."},{"heading":"Prioritize","body":"Separate required expenses from flexible spending."}],"steps":["List income.","List essential expenses.","Set a buffer if possible."]}},{"label":"Pay rent","priority":false,"article":{"title":"Plan your next rent payment","introduction":"Confirm what is due and when before making a plan.","sections":[{"heading":"Review the agreement","body":"Check your lease and any written extension."},{"heading":"Communicate early","body":"Ask about arrangements if you may need more time."}],"steps":["Confirm the balance.","Review available funds.","Contact the landlord if needed."]}},{"label":"Find assistance","priority":false,"article":{"title":"Explore practical assistance","introduction":"Choose the kind of help that would make the biggest difference.","sections":[{"heading":"Start with one need","body":"Identify housing, food, transportation or another essential need."},{"heading":"Verify eligibility","body":"Contact an official or trusted organization to ask about requirements."}],"steps":["Choose one need.","Find an official contact.","Ask about eligibility."]}}];
function openSample(index,trigger){if(articleSheet.open)return;articleTrigger=trigger;oldOverflow=document.body.style.overflow;articleSerial++;$("#readerAddress").textContent="at glance / sample "+String(index+1).padStart(2,"0");renderArticle(sampleGuides[index].article,true);articleSheet.showModal();document.body.style.overflow="hidden";$("#readerClose").focus()}

function displayAt(displays,index){
 const list=Array.isArray(displays)?displays:[];
 const explicit=list.some(s=>Number.isInteger(Number(s?.position))&&Number(s.position)>=1&&Number(s.position)<=5);
 const d=explicit?list.find(s=>Number(s?.position)===index+1):list[index];
 return {...(d||{}),position:index+1,text:typeof d?.text==="string"?d.text:"—"};
}
function hasAction(d){return !!d?.matter_id||(typeof d?.text==="string"&&d.text.trim()!==""&&!["—","–","-"].includes(d.text.trim()))}
function tile(d,i,preview=false){
 const el=document.createElement(preview?"div":"button");el.className="tile"+(d?.priority?" urgent":"")+(!hasAction(d)&&!preview?" empty":"");
 if(!preview){el.type="button";el.disabled=!hasAction(d);el.dataset.position=String(i+1);if(hasAction(d)){el.classList.add("action-tile");el.setAttribute("aria-label",(d.text||"Action")+(d.priority?", urgent":"")+". Read action guide");el.onclick=()=>openArticle(d,el)}}
 const n=document.createElement("span"),l=document.createElement("span"),dot=document.createElement("span");n.className="num";n.textContent=String(i+1).padStart(2,"0");l.className="label";l.textContent=d?.text||"—";dot.className="dot";dot.setAttribute("aria-hidden","true");el.append(n,l,dot);
 if(!preview&&hasAction(d)){const arrow=document.createElement("span");arrow.className="action-arrow";arrow.textContent="↗";arrow.setAttribute("aria-hidden","true");el.append(arrow)}
 return el;
}
function msg(role,text){const p=document.createElement("p");p.className="msg "+role;p.textContent=text;$("#chatLog").append(p);$("#chatLog").scrollTop=$("#chatLog").scrollHeight}
function render(){ $("#board").replaceChildren(...Array.from({length:5},(_,i)=>tile(displayAt(state.displays,i),i)));$("#chatLog").replaceChildren();if(!state.interactions.length)msg("assistant",welcome);for(const x of state.interactions){msg("user",x.prompt);msg("assistant",x.reply)}$("#accountEmail").textContent=session?.user?.email||"Your account";$("#matterCount").textContent=state.matters.length;$("#boardState").textContent="01–05 · In order";const ml=$("#matterList");ml.replaceChildren();for(const m of state.matters){const b=document.createElement("button"),a=document.createElement("span"),s=document.createElement("small");b.className="matter-link";a.textContent=m.title;s.textContent=m.status;b.append(a,s);b.onclick=()=>modal(m.title,m.next_action||"No next action recorded.");ml.append(b)}if(!state.matters.length)ml.textContent="No matters yet.";$("#account .panel .tag").textContent=state.subscription.status==="none"?"Pilot access":state.subscription.status;}
async function invoke(name,body={}){const current=await client.auth.getSession();const token=current.data.session?.access_token;if(!token)throw Error("Sign in again to continue.");const res=await fetch(URL_BASE+"/functions/v1/"+name,{method:"POST",headers:{Authorization:"Bearer "+token,apikey:PUBLIC_KEY,"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await res.json().catch(()=>({}));if(!res.ok)throw Error(data.error||"Service unavailable. Please retry.");return data}
async function load(){const e=epoch;try{const data=await invoke("glance-context");if(e!==epoch)return;state=data;render();$("#chatState").textContent="Priorities up to date"}catch(err){if(e===epoch){$("#chatState").textContent="Unable to sync";modal("Unable to load your dashboard",err.message)}}}
async function signed(s){if(!s){closeArticle();articleCache.clear();articlePending.clear();epoch++;session=null;state=empty();retry=null;busy=false;$("#prompt").value="";render();screen("login");return}if(session?.user.id===s.user.id){session=s;return}closeArticle();articleCache.clear();articlePending.clear();epoch++;session=s;state=empty();retry=null;busy=false;$("#prompt").value="";$("#send").disabled=true;render();screen("app");await load()}
$("#preview").replaceChildren(...sampleGuides.map((sample,i)=>{const el=tile({text:sample.label,priority:sample.priority,matter_id:"sample-"+i},i);el.onclick=()=>openSample(i,el);el.setAttribute("aria-label",sample.label+". Read sample guide");return el}));
$("#closeModal").onclick=()=>$("#modal").close();$$("[data-tab]").forEach(b=>b.onclick=()=>tab(b.dataset.tab));$("#backLogin").onclick=()=>screen("login");
$("#loginForm").onsubmit=async e=>{e.preventDefault();if(!client)return modal("Connection unavailable","Reload and try again.");const button=e.target.querySelector("button");button.disabled=true;try{const email=$("#email").value.trim();const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+"/"}});if(error)throw error;$("#sentEmail").textContent=email;screen("sent")}catch(err){modal("Could not request sign-in link",err.message)}finally{button.disabled=false}};
$("#prompt").oninput=()=>$("#send").disabled=busy||!$("#prompt").value.trim();
$("#compose").onsubmit=async e=>{e.preventDefault();const prompt=$("#prompt").value.trim();if(!prompt||busy||!session)return;const currentEpoch=epoch;busy=true;$("#send").disabled=true;$("#chatState").textContent="Thinking…";if(!retry||retry.prompt!==prompt)retry={prompt,client_request_id:crypto.randomUUID()};try{const result=await invoke("glance-chat",retry);if(currentEpoch!==epoch)return;retry=null;$("#prompt").value="";await load();if(currentEpoch!==epoch)return;if(state.revision<result.revision){state.displays=result.displays;state.revision=result.revision;state.interactions.push({prompt,reply:result.reply});render()}}catch(err){if(currentEpoch===epoch){$("#chatState").textContent="Not saved";modal("Unable to send",err.message)}}finally{if(currentEpoch===epoch){busy=false;$("#send").disabled=!$("#prompt").value.trim()}}};
$("#signout").onclick=async()=>{if(busy)return;try{const {error}=await client.auth.signOut();if(error)throw error;await signed(null)}catch(err){modal("Unable to sign out",err.message)}};
(async()=>{try{if(!window.supabase)throw Error("Authentication library failed to load.");client=window.supabase.createClient(URL_BASE,PUBLIC_KEY,{auth:{flowType:"pkce",persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});const {data,error}=await client.auth.getSession();if(error)throw error;await signed(data.session);client.auth.onAuthStateChange((event,s)=>{setTimeout(()=>signed(s),0)})}catch(err){modal("Connection unavailable",err.message)}})();
