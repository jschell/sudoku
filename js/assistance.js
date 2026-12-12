// Additive metadata: missing fields in old games never imply an unassisted solve.
const counters=['hintRequests','hintsApplied','checks','immediateChecks','solutionReveals'];
export function normaliseAssistance(raw, fresh=false){
 const out={version:1,prior:fresh||(raw?.version===1&&raw.prior==='known')?'known':'unknown'};
 for(const key of counters)out[key]=Number.isSafeInteger(raw?.[key])&&raw[key]>=0?raw[key]:0;
 return out;
}
export function completionKind(state){
 const a=normaliseAssistance(state.assistance);
 if(state.solutionSeen||a.solutionReveals)return 'solution';
 if(a.hintRequests||a.hintsApplied||a.checks||a.immediateChecks)return 'guided';
 return a.prior==='known'?'unassisted':'unknown';
}
export function assistanceLabel(state){
 return {solution:'Solution seen',guided:'Guided',unassisted:'Unassisted',unknown:'Earlier assistance unknown'}[completionKind(state)];
}
