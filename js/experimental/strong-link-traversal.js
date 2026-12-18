// Ordered DFS candidate: scratch is local to one digit search, never global.
import {bit} from '../engine/grid.js';
import {makeStep} from '../engine/techniques/common.js';
export function searchScratch(state,{links,adjacency},{digit,count,best=null,check,peers}){
 const {geo}=state,N=geo.cellCount,path=new Int32Array(count),used=new Uint8Array(N),units=new Uint8Array(geo.unitCount),cells=new Array(N),unitOrder=new Array(count);
 const digitBit=bit(digit),baseScore=({3:54,4:58,5:62})[count];
 const seesCell=(cell,group)=>{for(const other of group)if(!peers[cell*N+other])return false;return true;};
 const append=(group,length)=>{for(const cell of group)if(!used[cell]){used[cell]=1;cells[length++]=cell;}return length;};
 const clear=(from,to)=>{for(let i=from;i<to;i++)used[cells[i]]=0;};
 function visit(depth,length){
  check();const left=links[path[0]],right=links[path[depth-1]];
  if(depth===count){
   let types=0,grouped=false;
   for(let i=0;i<depth;i++){const link=links[path[i]];types|=1<<Math.floor(link.unit/geo.size);grouped||=link.grouped;}
   const typeCount=Number(Boolean(types&1))+Number(Boolean(types&2))+Number(Boolean(types&4));
   const offset=grouped?3:types&4?(typeCount===3?2:1):typeCount>1?1:0,score=baseScore+offset;
   if(best&&score>best.score)return;
   let eliminations=null;
   for(let cell=0;cell<N;cell++)if(!used[cell]&&!state.values[cell]&&(state.cands[cell]&digitBit)&&seesCell(cell,left.start)&&seesCell(cell,right.end))(eliminations??=[]).push({cell,digit});
   if(eliminations&&(!best||score<best.score||eliminations.length>best.eliminations.length)){
    const groups=[];for(let i=0;i<depth;i++)groups.push(links[path[i]].start,links[path[i]].end);
    best=makeStep(`strongLinks${count}`,score,{eliminations,pattern:{cells:cells.slice(0,length),digits:[digit],units:unitOrder.slice(0,depth),groups}});
   }
   return;
  }
  for(const j of adjacency[path[depth-1]]){
   const link=links[j];if(units[link.unit])continue;
   let overlaps=false;for(const c of link.start)if(used[c]){overlaps=true;break;}if(!overlaps)for(const c of link.end)if(used[c]){overlaps=true;break;}if(overlaps)continue;
   path[depth]=j;unitOrder[depth]=link.unit;units[link.unit]=1;
   let end=append(link.start,length);end=append(link.end,end);
   try{visit(depth+1,end);}finally{clear(length,end);units[link.unit]=0;}
  }
 }
 for(let i=0;i<links.length;i++){
  const link=links[i];path[0]=i;unitOrder[0]=link.unit;units[link.unit]=1;
  let end=append(link.start,0);end=append(link.end,end);
  try{visit(1,end);}finally{clear(0,end);units[link.unit]=0;}
 }
 return best;
}
