import {fromString,place,popcount,lowestDigit} from '../js/engine/grid.js';
export function easyTrace(givens){
 const s=fromString(givens),rounds=[];
 while(s.values.includes(0)){
  const moves=new Map();
  // SE 1.2: full houses and box hidden singles only. Count distinct placements.
  for(const unit of s.geo.UNITS){const empty=unit.filter(c=>!s.values[c]);if(empty.length===1&&popcount(s.cands[empty[0]])===1)moves.set(empty[0],lowestDigit(s.cands[empty[0]]));}
  for(const unit of s.geo.UNITS.slice(18))for(let d=1;d<=9;d++){const cells=unit.filter(c=>!s.values[c]&&(s.cands[c]&(1<<(d-1))));if(cells.length===1)moves.set(cells[0],d);}
  const empty=[...s.values].filter(v=>!v).length;
  if(!moves.size)throw Error('Easy trace stuck');
  rounds.push({empty,choices:moves.size});for(const [cell,digit]of moves)place(s,cell,digit);
 }
 return {rounds:rounds.length,scarcity:rounds.reduce((n,r)=>n+r.empty/r.choices,0)/rounds.length,bottlenecks:rounds.filter(r=>r.choices<=2&&r.empty>2).length,steps:rounds[0].empty};
}
