export function planBoard(output,current){
 if(output?.slots===null&&Array.isArray(output.changes)&&output.changes.length===0)return {preserve:true,slots:current.map(s=>({matter_id:s.matter_id,text:s.display_text}))};
 if(Array.isArray(output?.slots)&&output.slots.length===5&&Array.isArray(output.changes)&&output.changes.length<=12)return {preserve:false,slots:output.slots};
 return null;
}
export function rankActions(slots,matters){
 const map=new Map(matters.map(m=>[m.id,m])),seen=new Set(slots.map(s=>s.matter_id));
 if(slots.length!==5||seen.size!==5||slots.some(s=>map.get(s.matter_id)?.status!=="active"||typeof s.text!=="string"||!s.text.trim()||Array.from(s.text).length>25))throw Error("Invalid five-part advice");
 // Position is a semantic role, not an urgency ranking. Pinned matters remain in memory.
 return slots.map(s=>({...s}));
}
