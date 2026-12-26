export const INPUT_BYTES = 4600;
export const byteLength = (s: string) => new TextEncoder().encode(s).length;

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
