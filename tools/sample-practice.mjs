// Deterministic selection of different base positions, not transformations of a lesson.
import {readFileSync,writeFileSync} from 'node:fs';
import {parsePack} from '../js/engine/packfile.js';
import {fromString,valuesToString} from '../js/engine/grid.js';
import {searchSolutions} from '../js/engine/uniqueness.js';
import {findFullHouse,findNakedSingle,findHiddenSingleBox,findHiddenSingleLine} from '../js/engine/techniques/singles.js';
import {findPointing,findClaiming} from '../js/engine/techniques/intersections.js';
const finders=[findFullHouse,findNakedSingle,findHiddenSingleBox,findHiddenSingleLine,findPointing,findClaiming],types=['fullHouse','nakedSingle','hiddenSingleBox','hiddenSingleLine','pointing','claiming'];
export function positionKey(givens){
 const keys=[];
 for(let swap=0;swap<2;swap++)for(let flipR=0;flipR<2;flipR++)for(let flipC=0;flipC<2;flipC++){
  const map=new Map();let next=1,out='';
  for(let r=0;r<9;r++)for(let c=0;c<9;c++){let a=flipR?8-r:r,b=flipC?8-c:c;if(swap)[a,b]=[b,a];const v=givens[a*9+b];if(!/[1-9]/.test(v)){out+='.';continue;}if(!map.has(v))map.set(v,next++);out+=map.get(v);}keys.push(out);
 }return keys.sort()[0];
}
export function samplePractice(pack,demonstrations){
 const orientations={};const examples=[],counts=Object.fromEntries(types.map(t=>[t,0])),used=new Set(Object.values(demonstrations).filter(f=>f.givens).map(f=>positionKey(f.givens)));
 for(const puzzle of pack.puzzles){
  const key=positionKey(puzzle.givens);if(used.has(key))continue;
  const proof=searchSolutions(fromString(puzzle.givens).values,2);if(proof.count!==1)continue;
  const solution=Array.from(proof.first).join('');let values=puzzle.givens;
  for(let turn=0;turn<81;turn++){
   const grid=fromString(values),step=finders.map(f=>f(grid)).find(Boolean);if(!grid.values.includes(0))break;
   const orientation=step?.technique==='fullHouse'?Math.floor(step.pattern.units[0]/9):step?.technique==='hiddenSingleLine'||step?.technique==='claiming'?Math.floor(step.pattern.units[0]/9):step?.technique==='pointing'?Math.floor(step.pattern.units[1]/9):null;
   const seen=orientations[step?.technique]??new Set(),needsDifferent=step?.technique==='fullHouse'?seen.size<3:seen.size<2;
   if(step&&counts[step.technique]<3&&(orientation===null||!needsDifferent||!seen.has(orientation))){if(orientation!==null){seen.add(orientation);orientations[step.technique]=seen;}const n=++counts[step.technique];examples.push({id:`${step.technique}-${n}`,technique:step.technique,stage:n===1?'guided':'unseen',source:puzzle.id,givens:puzzle.givens,values,solution,progress:null});used.add(key);break;}
   const next=grid.values.slice();if(step?.placements.length)for(const e of step.placements)next[e.cell]=e.digit;
   else {const cell=next.findIndex(v=>!v);next[cell]=Number(solution[cell]);}
   values=valuesToString(next);
  }
  if(types.every(t=>counts[t]===3))break;
 }
 if(!types.every(t=>counts[t]===3))throw Error('Insufficient independent positions: '+JSON.stringify(counts));return examples;
}
if(process.argv[1]?.endsWith('/sample-practice.mjs')){
 const pack=parsePack(readFileSync(new URL('../puzzles/pack-v3.txt',import.meta.url),'utf8')),fixtures=JSON.parse(readFileSync(new URL('../test/hint-fixtures/positions.json',import.meta.url)));
 const examples=samplePractice(pack,fixtures);writeFileSync(new URL('../test/practice-fixtures/additional.json',import.meta.url),JSON.stringify(examples,null,2)+'\n');console.log('Selected '+examples.length+' independent additional positions.');
}
