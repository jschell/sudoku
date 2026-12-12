// Teaching adapter around frozen deductions. Player notes are never solver premises.
import {fromString,bit,isContradiction,valuesToString} from './engine/grid.js';
import {searchSolutions} from './engine/uniqueness.js';
import {findFullHouse,findNakedSingle,findHiddenSingleBox,findHiddenSingleLine} from './engine/techniques/singles.js';
import {findPointing,findClaiming} from './engine/techniques/intersections.js';
import {HINT_VERSION} from './hint-state.js';
const finders=[findFullHouse,findNakedSingle,findHiddenSingleBox,findHiddenSingleLine,findPointing,findClaiming];
const names={fullHouse:'Full house',nakedSingle:'Naked single',hiddenSingleBox:'Hidden single',hiddenSingleLine:'Hidden single',pointing:'Locked candidates · pointing',claiming:'Locked candidates · claiming'};
export const cellName=i=>`row ${Math.floor(i/9)+1}, column ${i%9+1}`;
export const unitName=i=>i<9?`row ${i+1}`:i<18?`column ${i-8}`:`box ${i-17}`;
export function explainStep(step){
 const {technique,pattern,placements,eliminations}=step,d=pattern.digits[0],cell=placements[0]?.cell;
 const area=pattern.units.length?pattern.units.map(unitName).join(' and '):cellName(cell);
 let explanation;
 if(technique==='fullHouse')explanation=`${unitName(pattern.units[0])} has one empty cell. Its missing digit is ${d}, so place ${d} at ${cellName(cell)}.`;
 else if(technique==='nakedSingle')explanation=`The digits already placed in this cell's row, column and box rule out every candidate except ${d}. Place ${d} at ${cellName(cell)}.`;
 else if(technique.startsWith('hiddenSingle'))explanation=`In ${unitName(pattern.units[0])}, ${d} can go in only one empty cell: ${cellName(cell)}. Place ${d} there.`;
 else explanation=`In ${unitName(pattern.units[0])}, every remaining place for ${d} lies in ${unitName(pattern.units[1])}. Remove ${d} from ${eliminations.map(e=>cellName(e.cell)).join('; ')} outside the overlap.`;
 return {name:names[technique],area,explanation:explanation[0].toUpperCase()+explanation.slice(1)};
}
function findStep(grid){for(const find of finders){const step=find(grid);if(step)return step;}return null;}
function safeStep(grid,step,solution){
 const effects=[...step.placements,...step.eliminations];
 return effects.length>0&&effects.every(({cell,digit})=>Number.isInteger(cell)&&cell>=0&&cell<81&&Number.isInteger(digit)&&digit>=1&&digit<=9&&!grid.values[cell]&&(grid.cands[cell]&bit(digit)))&&step.placements.every(e=>Number(solution[e.cell])===e.digit)&&step.eliminations.every(e=>Number(solution[e.cell])!==e.digit);
}
function eliminate(grid,step){for(const e of step.eliminations)grid.cands[e.cell]&=~bit(e.digit);}
export function runHintRequest(request){
 const base={version:HINT_VERSION,revision:request?.revision};
 const unavailable=message=>({...base,status:'unavailable',message});
 if(request?.version!==HINT_VERSION||request.shape!=='9x9'||!['hint','check'].includes(request.mode)||typeof request.revision!=='string')return unavailable('This position cannot be checked.');
 let original,grid;
 try{original=fromString(request.givens);grid=fromString(request.values);}catch{return unavailable('This puzzle or its saved entries could not be verified.');}
 const proof=searchSolutions(original.values,2,original.geo);
 if(proof.count!==1)return unavailable(proof.count?'This puzzle has multiple solutions. Hints and correctness checks need a unique puzzle.':'This puzzle has no valid solution.');
 const solution=valuesToString(proof.first);
 if(request.solution!==solution)return unavailable('The saved solution could not be verified for this puzzle.');
 if(original.values.some((v,i)=>v&&grid.values[i]!==v))return unavailable('A given cell has changed. This saved position cannot be checked.');
 const wrong=[];grid.values.forEach((v,i)=>{if(v&&!original.values[i]&&v!==proof.first[i])wrong.push(i);});
 if(request.mode==='check')return {...base,status:'checked',wrong};
 if(wrong.length)return {...base,status:'incorrect',message:'Some entries need correction before a logical hint is available. Use Check entries to locate them.'};
 if(isContradiction(grid))return unavailable('This position has a contradiction. Review the placed entries first.');
 if(grid.values.every(Boolean))return {...base,status:'solved',message:'This puzzle is already complete.'};
 // Recompute each prior elimination from legal candidates. The saved counter never
 // supplies a candidate mask or a deduction, even if storage has been modified.
 const p=request.progress,requested=p?.version===HINT_VERSION&&p.values===request.values&&Number.isInteger(p.steps)&&p.steps>=0&&p.steps<=729?p.steps:0;
 let progressUsed=0;
 for(;progressUsed<requested;progressUsed++){
  const step=findStep(grid);if(!step||step.placements.length)break;
  if(!safeStep(grid,step,solution))return unavailable('A logical step could not be verified.');
  eliminate(grid,step);
 }
 const step=findStep(grid);
 if(!step)return {...base,status:'stuck',message:'No supported hint found. This version covers full houses, singles and locked candidates; a harder technique may be needed.'};
 if(!safeStep(grid,step,solution))return unavailable('A logical step could not be verified.');
 const masks={};for(const {cell}of step.eliminations)masks[cell]=grid.cands[cell];
 eliminate(grid,step);for(const cell of Object.keys(masks))masks[cell]=grid.cands[cell];
 const areaCells=step.pattern.units.length?[...new Set(step.pattern.units.flatMap(u=>Array.from(grid.geo.UNITS[u])))]:step.pattern.cells;
 return {...base,status:'hint',technique:step.technique,pattern:step.pattern,placements:step.placements,eliminations:step.eliminations,notesAfter:masks,progressUsed,areaCells,...explainStep(step)};
}
