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
function modal(title,description){const c=$("#modalContent");c.replaceChildren();const h=document.createElement("h2"),p=document.createElement("p");h.id="modalTitle";h.textContent=title;p.textContent=description;c.append(h,p);if(!$("#modal").open)$("#modal").showModal()}
function tile(d,i,preview=false){const el=document.createElement(preview?"div":"button");el.className="tile"+(d?.priority?" urgent":"")+(!d?.matter_id&&!preview?" empty":"");if(!preview){el.type="button";el.disabled=!d?.matter_id;el.onclick=()=>{const m=state.matters.find(x=>x.id===d.matter_id);if(m)modal(m.title,[m.next_action,m.is_urgent?m.urgency_reason:"","To update this matter, tell the assistant what changed."].filter(Boolean).join("\n\n"))}}const n=document.createElement("span"),l=document.createElement("span"),dot=document.createElement("span");n.className="num";n.textContent=String(i+1).padStart(2,"0");l.className="label";l.textContent=d?.text||"—";dot.className="dot";dot.setAttribute("aria-hidden","true");if(d?.priority){dot.textContent="!";el.setAttribute("aria-label",n.textContent+" "+l.textContent+", urgent")}el.append(n,l,dot);return el}
function msg(role,text){const p=document.createElement("p");p.className="msg "+role;p.textContent=text;$("#chatLog").append(p);$("#chatLog").scrollTop=$("#chatLog").scrollHeight}
function updateComposer() {
  // Older backend versions omit this flag. Keep those sessions read-only.
  const enabled = state.ai_configured === true;
  $("#prompt").disabled = !enabled;
  $("#prompt").placeholder = enabled ? "Tell me what's happening…" : "AI paused";
  $("#send").disabled = !enabled || busy || !$("#prompt").value.trim();
}
function render(){updateComposer(); $("#board").replaceChildren(...Array.from({length:5},(_,i)=>tile(state.displays[i],i)));$("#chatLog").replaceChildren();if(!state.interactions.length)msg("assistant",state.ai_configured===true?welcome:"AI is paused. You can still review your saved priorities.");for(const x of state.interactions){msg("user",x.prompt);msg("assistant",x.reply)}$("#accountEmail").textContent=session?.user?.email||"Your account";$("#matterCount").textContent=state.matters.length;$("#boardState").textContent="01–05 · In order";const ml=$("#matterList");ml.replaceChildren();for(const m of state.matters){const b=document.createElement("button"),a=document.createElement("span"),s=document.createElement("small");b.className="matter-link";a.textContent=m.title;s.textContent=m.status;b.append(a,s);b.onclick=()=>modal(m.title,m.next_action||"No next action recorded.");ml.append(b)}if(!state.matters.length)ml.textContent="No matters yet.";$("#account .panel .tag").textContent=state.subscription.status==="none"?"Pilot access":state.subscription.status;}
let pending = new AbortController();

async function invoke(name, body = {}) {
  const owner = session?.user.id, signal = pending.signal;
  const {data} = await client.auth.getSession();
  if (signal.aborted || !owner || data.session?.user.id !== owner) {
    throw Error("Sign in again to continue.");
  }
  const res = await fetch(URL_BASE + "/functions/v1/" + name, {
    method: "POST", signal,
    headers: {Authorization: "Bearer " + data.session.access_token, apikey: PUBLIC_KEY, "Content-Type": "application/json"},
    body: JSON.stringify(body)
  });
  const result = await res.json().catch(() => ({}));
  if (res.status === 401 && !signal.aborted) {
    await client.auth.signOut({scope: "local"});
    if (!signal.aborted) signed(null);
    modal("Session expired", "Please request a new sign-in link.");
  }
  if (!res.ok) {
    // A transport failure is ambiguous. Keep its ID for safe replay.
    // A definitive rejection lets the user explicitly start another attempt.
    if (!signal.aborted && name === "glance-chat" && typeof result.error === "string") retry = null;
    throw Error(result.error || "Service unavailable. Please retry.");
  }
  return result;
}

async function load() {
  const current = epoch;
  try {
    const data = await invoke("glance-context");
    if (current !== epoch) return;
    state = data;
    render();
    $("#chatState").textContent = data.ai_configured === true ? "Priorities up to date" : "View only";
  } catch (err) {
    if (current !== epoch) return;
    $("#chatState").textContent = "Unable to sync";
    modal("Unable to load your dashboard", err.message);
  }
}

// Clear the previous account synchronously before any network request.
function signed(next) {
  if (session && next && session.user.id === next.user.id) {
    session = next;
    return;
  }
  epoch++;
  pending.abort();
  pending = new AbortController();
  session = next;
  state = empty();
  retry = null;
  busy = false;
  $("#modal").close();
  $("#modalContent").replaceChildren();
  $("#email").value = $("#sentEmail").textContent = $("#prompt").value = "";
  $("#send").disabled = true;
  $("#chatState").textContent = "Here to help";
  render();
  screen(next ? "app" : "login");
  // Supabase auth events hold the client lock. Defer all SDK calls.
  const current = epoch;
  if (next) setTimeout(() => { if (epoch === current) load(); }, 0);
}
$("#preview").replaceChildren(...["One practical next step","What needs attention","Room to think"].map((text,i)=>tile({text,priority:i===0},i,true)));
$("#closeModal").onclick=()=>$("#modal").close();$$("[data-tab]").forEach(b=>b.onclick=()=>tab(b.dataset.tab));$("#backLogin").onclick=()=>screen("login");
$("#loginForm").onsubmit=async e=>{e.preventDefault();if(!client)return modal("Connection unavailable","Reload and try again.");const button=e.target.querySelector("button");button.disabled=true;const initial=epoch;try{const email=$("#email").value.trim();const {error}=await client.auth.signInWithOtp({email,options:{emailRedirectTo:location.origin+"/"}});if(initial!==epoch)return;if(error)throw error;$("#sentEmail").textContent=email;screen("sent")}catch(err){modal("Could not request sign-in link",err.message)}finally{button.disabled=false}};
$("#prompt").oninput = updateComposer;
$("#compose").onsubmit = async event => {
  event.preventDefault();
  const prompt = $("#prompt").value.trim();
  if (!prompt || busy || !session || state.ai_configured !== true) return;
  const current = epoch;
  busy = true;
  $("#send").disabled = true;
  $("#chatState").textContent = "Thinking…";
  if (!retry || retry.prompt !== prompt) retry = {prompt, client_request_id: crypto.randomUUID()};
  try {
    const result = await invoke("glance-chat", retry);
    if (current !== epoch) return;
    retry = null;
    if ($("#prompt").value.trim() === prompt) $("#prompt").value = "";
    await load();
    if (current !== epoch) return;
    if (state.revision < result.revision) {
      state.displays = result.displays;
      state.revision = result.revision;
      state.interactions.push({prompt, reply:result.reply});
      render();
    }
  } catch (err) {
    if (current !== epoch) return;
    $("#chatState").textContent = "Not saved";
    modal("Unable to send", err.message);
  } finally {
    if (current === epoch) {
      busy = false;
      updateComposer();
    }
  }
};
$("#signout").onclick = async () => {
  const button = $("#signout");
  button.disabled = true;
  try {
    const {error} = await client.auth.signOut({scope:"local"});
    if (error) throw error;
  } catch {
    modal("Unable to sign out", "Check your connection and try again.");
  } finally {
    button.disabled = false;
  }
};

async function start() {
  const url = new URL(location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const code = url.searchParams.get("code");
  let rejected = [url.searchParams, fragment].some(params =>
    ["error", "error_code", "error_description", "access_token", "refresh_token"].some(key => params.has(key))
  );
  // Remove callback data before any further requests, including on failure.
  if (code || rejected) history.replaceState(null, "", location.pathname);
  client = window.supabase.createClient(URL_BASE, PUBLIC_KEY, {
    auth: {flowType:"pkce", persistSession:true, autoRefreshToken:true, detectSessionInUrl:false}
  });
  if (code && !rejected) {
    const {error} = await client.auth.exchangeCodeForSession(code);
    rejected = !!error;
  }
  client.auth.onAuthStateChange((event, next) => {
    if (event === "INITIAL_SESSION" || event === "SIGNED_OUT" || next) signed(next);
    if (event === "INITIAL_SESSION" && rejected) {
      modal("Sign-in link unavailable", "Use the newest link in the same browser where you requested it. If it expired or was already used, request another.");
    }
  });
}
start().catch(() => modal("Connection unavailable", "Reload and try again."));
