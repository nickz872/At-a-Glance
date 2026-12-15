export function rankActions(slots,matters){
 const map=new Map(matters.map(m=>[m.id,m])),out=slots.map(s=>({...s})),seen=new Set(out.map(s=>s.matter_id));
 if(seen.size!==out.length||out.length>5||out.some(s=>map.get(s.matter_id)?.status!=="active"))throw Error("Invalid slots");
 for(const m of matters.filter(m=>m.status==="active"&&m.user_pinned&&!seen.has(m.id))){
  const next={matter_id:m.id,text:Array.from(m.title.trim()).slice(0,25).join("")};
  if(out.length<5){out.push(next);seen.add(m.id);continue}
  let i=out.length-1;while(i>=0&&(map.get(out[i].matter_id)?.is_urgent||map.get(out[i].matter_id)?.user_pinned))i--;
  if(i>=0){seen.delete(out[i].matter_id);out[i]=next;seen.add(m.id)}
 }
 return out.sort((a,b)=>Number(map.get(b.matter_id)?.is_urgent===true)-Number(map.get(a.matter_id)?.is_urgent===true));
}
export function planBoard(output,current){
 if(output?.slots===null&&Array.isArray(output.changes)&&output.changes.length===0)return {preserve:true,slots:current.map(s=>({matter_id:s.matter_id,text:s.display_text}))};
 if(Array.isArray(output?.slots)&&output.slots.length<=5&&Array.isArray(output.changes)&&output.changes.length<=12)return {preserve:false,slots:output.slots};
 return null;
}
