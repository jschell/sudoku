// Longer S-W-S-...-S chains. Every strong edge guarantees one endpoint true;
// weak edges exclude simultaneous truths. Thus one outer endpoint is true.
import {searchScratch} from './strong-link-traversal.js';
import { groupedLinks } from '../engine/techniques/grouped.js';
import { bit } from '../engine/grid.js';
import { makeStep,peerMatrix } from '../engine/techniques/common.js';
// One context per unchanged easiest-step search. Ordered graph data can be
// shared by counts 3/4/5, but never across a placement or elimination.
export function createStrongLinkSearch(state,{check=()=>{},profile=null,reuseGraphs=true,traversal='sets'}={}){
 if(!['sets','scratch'].includes(traversal))throw RangeError('Unknown strong-link traversal');
 const {geo}=state,N=geo.cellCount,peers=peerMatrix(geo),values=state.values.slice(),cands=state.cands.slice(),graphs=new Map();
 const sees=(a,b)=>a.every(x=>b.every(y=>peers[x*N+y]));
 const measure=(metric,fn)=>{if(!profile)return fn();const start=performance.now();metric.calls++;try{return fn();}finally{metric.elapsedMs+=performance.now()-start;}};
 if(profile){profile.graph??={calls:0,elapsedMs:0};profile.search??={};}
 function graph(digit){
  if(!graphs.has(digit))graphs.set(digit,measure(profile?.graph,()=>{
   const links=groupedLinks(state,digit).flatMap(l=>[{...l,start:l.a,end:l.b},{...l,start:l.b,end:l.a}]);
   const adjacency=links.map(a=>links.flatMap((b,j)=>a.unit!==b.unit&&sees(a.end,b.start)?[j]:[]));
   return {links,adjacency};
  }));
  return graphs.get(digit);
 }
 function search(count){
  if(![3,4,5].includes(count))throw RangeError('strong-link count must be 3, 4 or 5');
  if(state.geo!==geo||values.some((v,i)=>state.values[i]!==v)||cands.some((v,i)=>state.cands[i]!==v))throw Error('Strong-link search state changed; create a new context');
  if(!reuseGraphs)graphs.clear();
  let best=null;
  for(let digit=1;digit<=geo.size;digit++){
   check();const current=graph(digit),{links,adjacency}=current;
   if(traversal==='scratch'){best=searchScratch(state,current,{digit,count,best,check,peers});continue;}
    function visit(path,used,units){
      check();const left=links[path[0]],right=links[path.at(-1)];
      if(path.length===count){
        const types=new Set(path.map(i=>Math.floor(links[i].unit/geo.size))),grouped=path.some(i=>links[i].grouped);
        const offset=grouped?3:types.has(2)?(types.size===3?2:1):types.size>1?1:0;
        const score=({3:54,4:58,5:62})[count]+offset;
        if(best&&score>best.score)return;
        const eliminations=[];for(let cell=0;cell<N;cell++)if(!used.has(cell)&&!state.values[cell]&&(state.cands[cell]&bit(digit))&&sees([cell],left.start)&&sees([cell],right.end))eliminations.push({cell,digit});
        if(eliminations.length&&(!best||score<best.score||eliminations.length>best.eliminations.length))best=makeStep(`strongLinks${count}`,score,{eliminations,pattern:{cells:[...used],digits:[digit],units:[...units],groups:path.flatMap(i=>[links[i].start,links[i].end])}});
        return;
      }
      for(const j of adjacency[path.at(-1)]){
        const link=links[j],cells=[...link.start,...link.end];if(units.has(link.unit)||cells.some(c=>used.has(c)))continue;
        visit([...path,j],new Set([...used,...cells]),new Set([...units,link.unit]));
      }
    }
    for(let i=0;i<links.length;i++)visit([i],new Set([...links[i].start,...links[i].end]),new Set([links[i].unit]));
  }
  return best;
 }
 return {find(count){const metric=profile?(profile.search[count]??={calls:0,elapsedMs:0}):null;return measure(metric,()=>search(count));}};
}
