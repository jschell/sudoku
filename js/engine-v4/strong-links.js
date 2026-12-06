// Longer S-W-S-...-S chains. Every strong edge guarantees one endpoint true;
// weak edges exclude simultaneous truths. Thus one outer endpoint is true.
import { groupedLinks } from '../engine/techniques/grouped.js';
import { bit } from '../engine/grid.js';
import { makeStep,peerMatrix } from '../engine/techniques/common.js';
export function findStrongLinks(state,count,check=()=>{}){
  const {geo}=state,N=geo.cellCount,peers=peerMatrix(geo);let best=null;
  const sees=(a,b)=>a.every(x=>b.every(y=>peers[x*N+y]));
  for(let digit=1;digit<=geo.size;digit++){
    check();const links=groupedLinks(state,digit).flatMap(l=>[{...l,start:l.a,end:l.b},{...l,start:l.b,end:l.a}]);
    const adjacency=links.map(a=>links.flatMap((b,j)=>a.unit!==b.unit&&sees(a.end,b.start)?[j]:[]));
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
