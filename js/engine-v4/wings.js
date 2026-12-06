// Independently implemented ALS/bivalue wings, using the pigeonhole proof below.
// A: k pairwise-seeing cells with k+1 candidates. B: a bivalue cell in that union.
// If all A occurrences of x see B, A and B cannot both contain x. If z is absent
// from both, B must be x and A has only k-1 digits for k cells: contradiction.
// With two restricted links A+B uses every union digit, each exactly once.
import { popcount, digitsOf, bit } from '../engine/grid.js';
import { makeStep, peerMatrix, forEachCombination } from '../engine/techniques/common.js';
export function findALSBySize(state, size, check = () => {}) {
  const {geo,values,cands}=state, N=geo.cellCount, peers=peerMatrix(geo), seen=new Set();
  const bivalue=[];for(let c=0;c<N;c++)if(!values[c]&&popcount(cands[c])===2)bivalue.push(c);
  let best=null, bestSuffix='', bestCells=null;
  for(let u=0;u<geo.unitCount;u++){
    check();const eligible=Array.from(geo.UNITS[u]).filter(c=>!values[c]&&popcount(cands[c])>=2&&popcount(cands[c])<=size);
    forEachCombination(eligible,size-1,cells=>{
      const signature=cells.join(',');if(seen.has(signature))return false;seen.add(signature);
      let union=0,maxCard=0;for(const c of cells){union|=cands[c];maxCard=Math.max(maxCard,popcount(cands[c]));}
      if(popcount(union)!==size)return false;
      const score=size===4 ? (maxCard===3?56:55) : (maxCard===3?64:maxCard===5?62:63);
      if(best&&score>best.score)return false;
      for(const b of bivalue){
        if(cells.includes(b)||(cands[b]&~union))continue;
        const pair=[...digitsOf(cands[b])];
        const restricted=pair.filter(d=>cells.every(c=>!(cands[c]&bit(d))||peers[c*N+b]));
        if(!restricted.length)continue;
        const pattern=[...cells,b], eliminateDigits=restricted.length===2?[...digitsOf(union)]:pair.filter(d=>!restricted.includes(d));
        const eliminations=[];
        for(const d of eliminateDigits){
          const occurrences=pattern.filter(c=>cands[c]&bit(d));
          for(let c=0;c<N;c++)if(!values[c]&&!pattern.includes(c)&&(cands[c]&bit(d))&&occurrences.every(a=>peers[c*N+a]))eliminations.push({cell:c,digit:d});
        }
        const suffix=`${restricted.length===2?2:1}${maxCard}${cells.reduce((n,c)=>n+popcount(cands[c]),0)}`;
        const earlier=!bestCells||pattern.some((c,i)=>c!==bestCells[i]&&pattern.slice(0,i).every((v,j)=>v===bestCells[j])&&c<bestCells[i]);
        if(eliminations.length&&(!best||score<best.score||(score===best.score&&(eliminations.length>best.eliminations.length||(eliminations.length===best.eliminations.length&&(suffix>bestSuffix||(suffix===bestSuffix&&earlier))))))) {
          best=makeStep(size===4?'wxyzWing':'vwxyzWing',score,{eliminations,pattern:{cells:pattern,digits:[...digitsOf(union)],units:[u]}});bestSuffix=suffix;bestCells=pattern;
        }
      }
      return false;
    });
  }
  return best;
}
export const findWXYZWing=(s,check)=>findALSBySize(s,4,check);
export const findVWXYZWing=(s,check)=>findALSBySize(s,5,check);
