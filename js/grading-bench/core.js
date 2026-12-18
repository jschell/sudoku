import {timings} from '../synthetic-bench/core.js';
export const IMPLEMENTATIONS=Object.freeze(['reference','shared-graphs','scratch']);
const ORDERS=[['reference','shared-graphs','scratch'],['shared-graphs','scratch','reference'],['scratch','reference','shared-graphs'],['reference','scratch','shared-graphs'],['scratch','shared-graphs','reference'],['shared-graphs','reference','scratch']];
export function gradingPlan(corpus,mode='quick'){
 if(!['quick','full'].includes(mode))throw RangeError('Unknown grading workload');
 const fixtures=corpus.fixtures.filter(f=>mode==='full'||f.origin==='diagnostic'),repeats=mode==='full'?6:1,tasks=[];
 for(const [i,f]of fixtures.entries())for(const implementation of ORDERS[i%6])tasks.push({phase:'warmup',fixture:f,implementation,repeat:null});
 for(let repeat=0;repeat<repeats;repeat++)for(const [i,f]of fixtures.entries())for(const [position,implementation]of ORDERS[(repeat*fixtures.length+i)%6].entries())tasks.push({phase:'measured',fixture:f,implementation,repeat,position});
 return {fixtures,repeats,tasks,total:tasks.length};
}
const stats=rows=>({...timings(rows.map(r=>r.computeMs).filter(Number.isFinite)),totalMs:rows.reduce((n,r)=>n+(Number.isFinite(r.computeMs)?r.computeMs:0),0)});
export function gradingSummary(rows){
 const measured=rows.filter(r=>r.phase==='measured');
 return IMPLEMENTATIONS.map(implementation=>{const all=measured.filter(r=>r.implementation===implementation),ok=all.filter(r=>r.status==='ok');return {implementation,trials:all.length,succeeded:ok.length,failures:all.filter(r=>r.status!=='ok').map(r=>({fixture:r.fixture,status:r.status,error:r.error??null})),allObserved:stats(all),successfulOnly:stats(ok)};});
}
