// Bump this version when deduction order changes: saved replay counters use it.
export const HINT_VERSION=1;
export const valuesOf=state=>state.cells.map(c=>c.value||'.').join('');
export function hintRevision(state){
 return JSON.stringify([state.sessionId??null,Boolean(state.paused),state.puzzle.id,state.puzzle.shape,state.puzzle.givens,state.puzzle.solution,state.startedAt,state.cells.map(c=>[c.value,c.notes,c.given]),state.hintProgress??null,state.annotations??null]);
}
export function makeHintRequest(state,mode='hint'){
 return {version:HINT_VERSION,revision:hintRevision(state),mode,shape:state.puzzle.shape,givens:state.puzzle.givens,solution:state.puzzle.solution,values:valuesOf(state),progress:state.hintProgress??null};
}
export function currentHint(state,result){return result?.version===HINT_VERSION&&result.revision===hintRevision(state);}
export function validHintReply(request,result){
 if(result?.version!==HINT_VERSION||result.revision!==request.revision)return false;
 const cell=i=>Number.isInteger(i)&&i>=0&&i<81,digit=d=>Number.isInteger(d)&&d>=1&&d<=9;
 if(result.status==='checked')return Array.isArray(result.wrong)&&result.wrong.every(cell);
 if(['unavailable','incorrect','solved','stuck'].includes(result.status))return typeof result.message==='string';
 if(result.status!=='hint'||!['fullHouse','nakedSingle','hiddenSingleBox','hiddenSingleLine','pointing','claiming'].includes(result.technique))return false;
 if(!['name','area','explanation'].every(k=>typeof result[k]==='string'))return false;
 if(!['placements','eliminations'].every(k=>Array.isArray(result[k])&&result[k].every(e=>cell(e.cell)&&digit(e.digit))))return false;
 if(result.placements.length>1||!result.placements.length&&!result.eliminations.length)return false;
 if(!Number.isInteger(result.progressUsed)||result.progressUsed<0||result.progressUsed>729)return false;
 if(!Array.isArray(result.areaCells)||!result.areaCells.every(cell)||!Array.isArray(result.pattern?.cells)||!result.pattern.cells.every(cell)||!Array.isArray(result.pattern.units)||!result.pattern.units.every(i=>Number.isInteger(i)&&i>=0&&i<27)||!Array.isArray(result.pattern.digits)||!result.pattern.digits.every(digit))return false;
 return result.eliminations.every(e=>Number.isInteger(result.notesAfter?.[e.cell])&&result.notesAfter[e.cell]>=0&&result.notesAfter[e.cell]<=511);
}
