// Paper lessons use the audited teaching positions, never the active Game state.
import {makeGeometry,SHAPE_9x9} from './engine/shapes.js';
import {grid} from './print.js';
import {foldedOrder} from './print-batch.js';
import {practicePrompt} from './practice.js';
const geo=makeGeometry(SHAPE_9x9);
export function selectLearningExamples(examples,ids,layout){
 const count=layout==='single'?1:layout==='booklet'?4:0;
 if(!count||ids.length!==count||new Set(ids).size!==count)throw Error(`Choose exactly ${count||'one or four'} distinct examples.`);
 return ids.map(id=>{const e=examples.find(e=>e.id===id);if(!e)throw Error('Example unavailable.');return e;});
}
export function paperPrompt(example){return practicePrompt(example)
 .replace('Select the empty cell, then its digit.','Write the missing digit in that cell.')
 .replace('Select that cell and its digit.','Write the digit in that cell.')
 .replace('Select its cell and digit.','Mark the cell and write the digit.')
 .replace('Select one cell outside the overlap and a candidate you can remove there.','Cross out one removable candidate outside the overlap.');}
function paperGrid(example){
 const table=grid(geo,[...example.values].map((value,i)=>/[1-9]/.test(value)?{text:value,cls:/[1-9]/.test(example.givens[i])?'g':'e'}:null),'main learning-grid');
 [...table.rows].forEach((row,r)=>[...row.cells].forEach((cell,c)=>{const i=r*geo.size+c;if(/[1-9]/.test(example.values[i]))return;const notes=document.createElement('span');notes.className='paper-candidates';for(let d=1;d<=geo.size;d++){const digit=document.createElement('span');digit.textContent=example.candidates[i]&(1<<(d-1))?d:'';notes.append(digit);}cell.append(notes);}));return table;
}
function panel(example,index,booklet){
 const el=document.createElement(booklet?'article':'section');el.className=booklet?'fold-panel learning-panel':'print-page learning-panel';el.dataset.exampleId=example.id;
 const title=document.createElement('h1');title.textContent=`${index+1}. ${example.step.name}`;
 const prompt=document.createElement('p');prompt.className='paper-task';prompt.textContent=paperPrompt(example);
 const context=document.createElement('p');context.className='paper-context';context.textContent='Bold digits are givens; lighter digits are worked entries. Small marks list all legal candidates. Use the named step; other valid moves may exist.';
 const identity=document.createElement('p');identity.className='fold-note';identity.textContent=`Example ${example.id} · source ${example.source} · Candidate marks are provided for reasoning, not player notes.`;
 el.append(title,prompt,paperGrid(example),context,identity);return el;
}
export function buildLearningPrint(el,{examples,layout='booklet',includeAnswers=false}){
 if(examples.length!==(layout==='single'?1:4))throw Error('Invalid lesson print collection.');
 el.classList.toggle('folded-print',layout==='booklet');el.classList.add('learning-print');el.replaceChildren();
 if(layout==='single')el.append(panel(examples[0],0,false));
 else for(const [face,indices] of foldedOrder(4).entries()){
  const sheet=document.createElement('section');sheet.className='fold-sheet';sheet.setAttribute('aria-label',`Learning booklet face ${face+1}`);
  const fold=document.createElement('span');fold.className='fold-guide';fold.textContent='Fold';sheet.append(fold);
  indices.forEach(i=>sheet.append(panel(examples[i],i,true)));el.append(sheet);
 }
 if(includeAnswers){
  const answers=document.createElement('section');answers.className='print-page learning-answers';const h=document.createElement('h1');h.textContent='Learning examples · explanations';answers.append(h);
  examples.forEach((e,i)=>{const block=document.createElement('article'),title=document.createElement('h2'),text=document.createElement('p');title.textContent=`${i+1}. ${e.step.name} · ${e.id}`;text.textContent=e.step.explanation;block.append(title,text);answers.append(block);});el.append(answers);
 }
}
