// Only used under an explicit proof of uniqueness, never on arbitrary candidate grids.
// UR1: three {a,b} corners and a roof {a,b,...} in a two-box rectangle cannot
// all use {a,b}, since swapping a/b would give another solution.
import { bit, digitsOf, popcount } from '../engine/grid.js';
import { makeStep, commonUnits, forEachCombination } from '../engine/techniques/common.js';
export function findUniqueRectangle(state) {
  let subsetHint=null;
  const {geo,values,cands}=state,n=geo.size;
  if(geo.shape.regions!=null)return null;
  for(let r1=0;r1<n;r1++)for(let r2=r1+1;r2<n;r2++)for(let c1=0;c1<n;c1++)for(let c2=c1+1;c2<n;c2++){
    const cells=[r1*n+c1,r1*n+c2,r2*n+c1,r2*n+c2];
    if(cells.some(c=>values[c])||new Set(cells.map(c=>geo.CELL_UNITS[c][2])).size!==2)continue;
    for(const roof of cells){const floor=cells.filter(c=>c!==roof),pair=cands[floor[0]];
      if(popcount(pair)!==2||!floor.every(c=>cands[c]===pair)||(cands[roof]&pair)!==pair||cands[roof]===pair)continue;
      return makeStep('uniqueRectangle1',45,{eliminations:[...digitsOf(pair)].map(digit=>({cell:roof,digit})),pattern:{cells,digits:[...digitsOf(pair)],units:[]}});
    }
    // Types 2/3/4: two pure floors, two roofs, at least one roof uses an extra.
    for(let i=0;i<cells.length;i++)for(let j=i+1;j<cells.length;j++){
      const floor=[cells[i],cells[j]],roof=cells.filter(c=>!floor.includes(c)),pair=cands[floor[0]];
      if(popcount(pair)!==2||cands[floor[1]]!==pair||!roof.every(c=>(cands[c]&pair)===pair&&cands[c]!==pair))continue;
      const extras=(cands[roof[0]]|cands[roof[1]])&~pair;
      if(popcount(extras)===1){const digit=[...digitsOf(extras)][0],eliminations=[];
        for(let c=0;c<geo.cellCount;c++)if(!values[c]&&!cells.includes(c)&&(cands[c]&extras)&&roof.every(r=>geo.PEERS[c].includes(r)))eliminations.push({cell:c,digit});
        if(eliminations.length)return makeStep('uniqueRectangle2',45,{eliminations,pattern:{cells,digits:[...digitsOf(pair|extras)],units:[]}});
      }
      for(const u of commonUnits(geo,roof)){
        for(const d of digitsOf(pair)){
          if(Array.from(geo.UNITS[u]).filter(c=>!values[c]&&(cands[c]&bit(d))).every(c=>roof.includes(c))){
            const eliminate=pair&~bit(d);return makeStep('uniqueRectangle4',45,{eliminations:roof.map(cell=>({cell,digit:[...digitsOf(eliminate)][0]})),pattern:{cells,digits:[...digitsOf(pair)],units:[u]}});
          }
        }
        if(popcount(extras)>4)continue;
        const others=Array.from(geo.UNITS[u]).filter(c=>!values[c]&&!cells.includes(c));
        for(let n=Math.max(2,popcount(extras));n<=4;n++)forEachCombination(others,n-1,set=>{
          let union=extras;for(const c of set)union|=cands[c];if(popcount(union)!==n)return false;
          const eliminations=[];for(const c of geo.UNITS[u])if(!values[c]&&!cells.includes(c)&&!set.includes(c))for(const digit of digitsOf(cands[c]&union))eliminations.push({cell:c,digit});
          if(eliminations.length&&(!subsetHint||45+n-1<subsetHint.score))subsetHint=makeStep('uniqueRectangle3',45+n-1,{eliminations,pattern:{cells:[...cells,...set],digits:[...digitsOf(pair|union)],units:[u]}});
          return false;
        });
      }
    }
  }
  return subsetHint;
}

// Removing the extra candidate leaves every unsolved cell bivalue and every
// missing unit digit in exactly two cells. Complementing any solution then
// yields a second solution. A proven unique puzzle must use the extra digit.
export function findBUG1(state){
 const {geo,values,cands}=state;let extraCell=-1;
 for(let c=0;c<geo.cellCount;c++)if(!values[c]){const n=popcount(cands[c]);if(n===2)continue;if(n!==3||extraCell!==-1)return null;extraCell=c;}
 if(extraCell===-1)return null;
 for(const digit of digitsOf(cands[extraCell])){
  let valid=true;for(const unit of geo.UNITS){let placed=0;for(const c of unit)if(values[c])placed|=bit(values[c]);
   for(let d=1;d<=geo.size;d++)if(!(placed&bit(d))){let count=0;for(const c of unit)if(!values[c]&&(cands[c]&bit(d))&&!(c===extraCell&&d===digit))count++;if(count!==2){valid=false;break;}}
   if(!valid)break;
  }
  if(valid)return makeStep('bug1',56,{placements:[{cell:extraCell,digit}],pattern:{cells:[extraCell],digits:[digit],units:[]}});
 }
 return null;
}

// A valid BUG base has two candidates per open cell and exactly two occurrences
// of each missing digit per unit. The complement of any base solution is another
// solution, so a unique puzzle must use at least one candidate outside this base.
export function findBUG(state,check=()=>{}){
 const {geo,values,cands}=state,counts=geo.UNITS.map(unit=>Array.from({length:geo.size+1},(_,d)=>d?Array.from(unit).filter(c=>!values[c]&&(cands[c]&bit(d))).length:0));
 const cells=[];for(let c=0;c<geo.cellCount;c++)if(!values[c]&&popcount(cands[c])!==2){if(popcount(cands[c])<2)return null;cells.push(c);}
 if(!cells.length||cells.length>8)return null;
 const base=new Uint16Array(cands),options=[];
 for(const c of cells){let required=0;for(const d of digitsOf(cands[c]))if(geo.CELL_UNITS[c].some(u=>counts[u][d]<=2))required|=bit(d);
  if(popcount(required)>2)return null;const choices=[];forEachCombination([...digitsOf(cands[c])],2,pair=>{const mask=bit(pair[0])|bit(pair[1]);if((mask&required)===required)choices.push(mask);return false;});options.push(choices);
 }
 let best=null,nodes=0;
 function evaluate(){
  for(const unit of geo.UNITS){let placed=0;for(const c of unit)if(values[c])placed|=bit(values[c]);for(let d=1;d<=geo.size;d++)if(!(placed&bit(d))&&Array.from(unit).filter(c=>!values[c]&&(base[c]&bit(d))).length!==2)return;}
  const extraCells=cells.filter(c=>cands[c]!==base[c]);let extras=0;for(const c of extraCells)extras|=cands[c]&~base[c];
  const make=(id,score,placements,eliminations,other=[])=>makeStep(id,score,{placements,eliminations,pattern:{cells:[...extraCells,...other],digits:[...digitsOf(extras)],units:[]}});
  const keep=s=>{if(!best||s.score<best.score)best=s;};
  if(popcount(extras)===1){const digit=[...digitsOf(extras)][0];if(extraCells.length===1){keep(make('bug1',56,[{cell:extraCells[0],digit}],[]));return;}
   const eliminations=[];for(let c=0;c<geo.cellCount;c++)if(!values[c]&&!extraCells.includes(c)&&(cands[c]&extras)&&extraCells.every(a=>geo.PEERS[c].includes(a)))eliminations.push({cell:c,digit});
   if(eliminations.length)keep(make('bug2',57,[],eliminations));
  }
  for(const u of commonUnits(geo,extraCells)){
   if(extraCells.length===2){const [a,b]=extraCells;for(const d of digitsOf(base[a]&base[b]))if(Array.from(geo.UNITS[u]).filter(c=>!values[c]&&(cands[c]&bit(d))).every(c=>extraCells.includes(c))){const eliminations=[];for(const cell of extraCells)for(const digit of digitsOf(base[cell]&~bit(d)))eliminations.push({cell,digit});if(eliminations.length)keep(make('bug4',57,[],eliminations));}}
   if(popcount(extras)>4)continue;
   const others=Array.from(geo.UNITS[u]).filter(c=>!values[c]&&!extraCells.includes(c));
   for(let n=Math.max(2,popcount(extras));n<=4;n++)forEachCombination(others,n-1,set=>{
    let union=extras;for(const c of set)union|=cands[c];if(popcount(union)!==n)return false;
    const eliminations=[];for(const c of others)if(!set.includes(c))for(const digit of digitsOf(cands[c]&union))eliminations.push({cell:c,digit});
    if(eliminations.length)keep(make('bug3',57+n-1,[],eliminations,[...set]));return false;
   });
  }
 }
 function visit(i){if(++nodes>2000)return;check();if(i===cells.length){evaluate();return;}for(const mask of options[i]){base[cells[i]]=mask;visit(i+1);}}
 visit(0);return best;
}

// Unique loop type 1. All units touching the loop must contain exactly two loop
// cells with opposite parity. If the single roof used the pair, flipping the
// entire loop preserves every row, column and box, contradicting uniqueness.
export function findUniqueLoop1(state,check=()=>{}){
 const {geo,values,cands}=state;let best=null;
 for(let roof=0;roof<geo.cellCount;roof++){
  if(values[roof]||popcount(cands[roof])<3)continue;
  forEachCombination([...digitsOf(cands[roof])],2,digits=>{
   check();const pair=bit(digits[0])|bit(digits[1]),pure=[];
   for(let c=0;c<geo.cellCount;c++)if(!values[c]&&cands[c]===pair)pure.push(c);
   if(pure.length<5)return false;
   let nodes=0;const units=new Map(Array.from(geo.CELL_UNITS[roof],u=>[u,{count:1,color:0}]));
   function visit(path,used,unitState){
    if(++nodes>5000)return;check();const length=path.length,last=path.at(-1);
    if(length>=6&&length%2===0&&geo.PEERS[last].includes(roof)&&[...unitState.values()].every(v=>v.count===2)){
     const score=length>=10?50:length===8?47:46;
     if(!best||score<best.score)best=makeStep('uniqueLoop1',score,{eliminations:digits.map(digit=>({cell:roof,digit})),pattern:{cells:path,digits:[...digits],units:[...unitState.keys()]}});
     return;
    }
    if(length>=14||(best&&length>=best.pattern.cells.length))return;
    const color=length%2;
    for(const c of pure){if(used.has(c)||!geo.PEERS[last].includes(c))continue;
     if(Array.from(geo.CELL_UNITS[c]).some(u=>unitState.has(u)&&(unitState.get(u).count===2||unitState.get(u).color===color)))continue;
     const next=new Map(unitState);for(const u of geo.CELL_UNITS[c])next.set(u,next.has(u)?{count:2,color:next.get(u).color}:{count:1,color});
     visit([...path,c],new Set([...used,c]),next);
    }
   }
   visit([roof],new Set([roof]),units);return false;
  });
 }
 return best;
}
