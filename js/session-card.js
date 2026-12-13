// Recognition metadata only; savedAt remains the persistence revision timestamp.
export function sessionIdentity(state){let hash=2166136261;for(const ch of String(state.sessionId??'legacy')){hash^=ch.charCodeAt(0);hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16).padStart(8,'0').toUpperCase();}
export function lastPlayedLabel(state){
 const at=state.lastPlayedAt;
 if(!Number.isFinite(at)||at<=0||!Number.isFinite(new Date(at).getTime()))return 'Last played unknown';
 return 'Last played '+new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(at));
}
export function sessionPreview(state){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 90 90');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.classList.add('session-preview');
 state.cells.forEach((cell,i)=>{if(!cell.value)return;const text=document.createElementNS(ns,'text');text.setAttribute('x',i%9*10+5);text.setAttribute('y',Math.floor(i/9)*10+8);text.setAttribute('text-anchor','middle');text.setAttribute('class',cell.given?'preview-given':'preview-entry');text.textContent=cell.value;svg.append(text);});
 for(let i=0;i<=9;i++)for(const vertical of [false,true]){const line=document.createElementNS(ns,'line');for(const [key,value] of Object.entries(vertical?{x1:i*10,y1:0,x2:i*10,y2:90}:{x1:0,y1:i*10,x2:90,y2:i*10}))line.setAttribute(key,value);line.setAttribute('stroke-width',i%3===0?1.2:0.3);svg.append(line);}return svg;
}
