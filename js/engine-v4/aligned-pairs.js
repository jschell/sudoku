// Exhaust all candidate assignments to a pair. Reject equal assignments to peers
// and assignments exhausting a common peer. A digit unsupported by any remaining
// pair assignment is impossible. This is a bounded local proof, not solution search.
import {digitsOf,bit} from '../engine/grid.js';
import {makeStep,peerMatrix} from '../engine/techniques/common.js';
export function findAlignedPairs(state,check=()=>{}){
 const {geo,values,cands}=state,N=geo.cellCount,peers=peerMatrix(geo);
 for(let a=0;a<N;a++){
  check();if(values[a])continue;
  for(let b=a+1;b<N;b++){
   if(values[b])continue;
   const common=Array.from(geo.PEERS[a]).filter(c=>!values[c]&&peers[b*N+c]&&c!==b);
   if(!common.length)continue;
   let supportA=0,supportB=0;
   for(const x of digitsOf(cands[a]))for(const y of digitsOf(cands[b])){
    if(x===y&&peers[a*N+b])continue;
    const removed=bit(x)|bit(y);if(common.some(c=>(cands[c]&~removed)===0))continue;
    supportA|=bit(x);supportB|=bit(y);
   }
   // No pair assignment means the state is inconsistent; don't turn it into a hint.
   if(!supportA||!supportB)continue;
   const eliminations=[...digitsOf(cands[a]&~supportA)].map(digit=>({cell:a,digit})).concat([...digitsOf(cands[b]&~supportB)].map(digit=>({cell:b,digit})));
   if(eliminations.length)return makeStep('alignedPairExclusion',62,{eliminations,pattern:{cells:[a,b,...common],digits:[...digitsOf(cands[a]|cands[b])],units:[]}});
  }
 }
 return null;
}
