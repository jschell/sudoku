import {EXAMPLES,GLOSSARY,PracticeSession,exampleById,practicePrompt,topicForTechnique,learningSequence,learningStage,exerciseLabel,nextPracticeId} from './practice.js';
import {makeGeometry,SHAPE_9x9} from './engine/shapes.js';
import {digitsOf} from './engine/grid.js';
import {cellName} from './hints.js';
const geo=makeGeometry(SHAPE_9x9);
const $=id=>document.getElementById(id);
export class PracticeUI{
 constructor({canUse=()=>true,onChange=()=>{},onPrint=()=>{}}={}){
  this.onChange=onChange;this.onPrint=onPrint;this.topicButtons=[];
  this.canUse=()=>canUse()&&!$('learn').hidden;this.session=null;this.cursor=0;this.seen=new Set();
  const list=$('technique-list');
  for(const topic of GLOSSARY){
   const card=document.createElement('article');card.className='technique-card';
   const h=document.createElement('h2');h.textContent=topic.name;
   const p=document.createElement('p');p.textContent=topic.rule;
   const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Before you try';
   const help=document.createElement('p');help.textContent=`${topic.before} Watch out: ${topic.pitfall}`;details.append(summary,help);
   const actions=document.createElement('div');actions.className='practice-actions';
   const start=document.createElement('button');start.type='button';start.className='tool primary';start.dataset.startTopic=topic.id;start.textContent='Start practice';start.setAttribute('aria-label',`Start ${topic.name} practice`);start.addEventListener('click',()=>{if(!this.canUse())return;const id=nextPracticeId(topic,this.seen,this.session);if(this.session?.example.id===id&&!this.session.done)this.resume();else this.openLesson(id);});actions.append(start);this.topicButtons.push({button:start,topic});
   const examples=document.createElement('ol');examples.className='exercise-list';examples.setAttribute('role','list');examples.setAttribute('aria-label',`${topic.name} examples`);
   for(const id of learningSequence(topic)){
    const example=exampleById(id),row=document.createElement('li'),b=document.createElement('button'),print=document.createElement('button');
    b.type='button';b.className='tool exercise-open';b.dataset.example=id;b.dataset.stage=example.stage;b.textContent=exerciseLabel(example);b.addEventListener('click',()=>{if(this.canUse())this.openLesson(id);});
    print.type='button';print.className='tool';print.dataset.printExample=id;print.textContent='Print';print.setAttribute('aria-label',`Print ${topic.name}, ${exerciseLabel(example)}`);print.addEventListener('click',()=>{if(this.canUse())this.onPrint(example);});row.append(b,print);examples.append(row);
   }
   card.append(h,p,details,actions,examples);list.append(card);
  }
  $('practice-candidates').addEventListener('change',()=>{if(this.canUse())this.render();});
  $('practice-check').addEventListener('click',()=>{if(this.canUse()&&this.session){this.session.check();this.render();}});
  $('practice-help').addEventListener('click',()=>{if(this.canUse()&&this.session){this.session.reveal();this.render();}});
  $('practice-restart').addEventListener('click',()=>{if(this.canUse()&&this.session){this.session.restart();this.cursor=this.firstEmpty();this.render();}});
  $('practice-topics').addEventListener('click',()=>{if(this.canUse())this.topics();});
  $('practice-next').addEventListener('click',()=>{if(this.canUse()&&this.session){const sequence=learningSequence(this.session.example.step.technique),i=sequence.indexOf(this.session.example.id);if(i+1<sequence.length)this.openLesson(sequence[i+1]);else this.topics();}});
  $('practice-show-board').addEventListener('click',()=>{if(this.canUse()){this.cells[this.cursor].b.focus();$('practice-board').scrollIntoView({block:'start'});}});
  $('learn').addEventListener('keydown',e=>this.key(e));
 }
 resume(){
  if(!this.session||!this.canUse())return false;
  $('learn-topics').hidden=true;$('practice-workspace').hidden=false;this.render();this.cells[this.cursor].b.focus();return true;
 }
 syncEntries(){
  for(const {button,topic} of this.topicButtons){const resume=this.session&&!this.session.done&&topic.examples.includes(this.session.example.step.technique);button.textContent=resume?'Continue practice':'Start practice';button.setAttribute('aria-label',`${resume?'Continue':'Start'} ${topic.name} practice`);}
  this.onChange(this.session);
 }
 markReviewed(ids){for(const id of ids)this.seen.add(id);if(this.session&&ids.includes(this.session.example.id)){this.session.reviewed=true;this.render();}}
 open(technique){const topic=topicForTechnique(technique);if(topic)this.openLesson(topic.examples[0]);else this.topics(false);}
 topics(focus=true){$('practice-workspace').hidden=true;$('learn-topics').hidden=false;if(focus)$('learn-title').focus();}
 firstEmpty(){return this.session.example.values.search(/[.0]/);}
 openLesson(id){
  // Check before changing the visible lesson, so an unknown id leaves the current view intact.
  exampleById(id);this.session=new PracticeSession(id,{reviewed:this.seen.has(id)});this.seen.add(id);this.cursor=this.firstEmpty();
  $('learn-topics').hidden=true;$('practice-workspace').hidden=false;
  const e=this.session.example;$('practice-title').textContent=e.step.name;$('practice-prompt').textContent=practicePrompt(e);$('practice-task').textContent=practicePrompt(e);
  const board=$('practice-board');board.style.setProperty('--n',geo.size);board.style.setProperty('--box-w',geo.shape.boxCols);board.style.setProperty('--box-h',geo.shape.boxRows);board.replaceChildren();this.cells=[];board.setAttribute('aria-rowcount',geo.size);board.setAttribute('aria-colcount',geo.size);const rows=Array.from({length:geo.size},(_,r)=>{const row=document.createElement('div');row.className='board-row';row.setAttribute('role','row');row.setAttribute('aria-rowindex',r+1);board.append(row);return row;});
  for(let i=0;i<geo.cellCount;i++){
   const b=document.createElement('button');b.type='button';b.className='cell';b.setAttribute('role','gridcell');
   const r=Math.floor(i/geo.size),c=i%geo.size;b.setAttribute('aria-colindex',c+1);
   if((c+1)%geo.shape.boxCols===0)b.classList.add(c===geo.size-1?'last-c':'box-r');
   if((r+1)%geo.shape.boxRows===0)b.classList.add(r===geo.size-1?'last-r':'box-b');
   const v=document.createElement('span');v.className='v';v.textContent=/[1-9]/.test(e.values[i])?e.values[i]:'';
   const notes=document.createElement('span');notes.className='notes';for(let d=1;d<=geo.size;d++){const s=document.createElement('span');s.textContent=e.candidates[i]&(1<<(d-1))?String(d):'';notes.append(s);}
   b.classList.toggle('given',/[1-9]/.test(e.givens[i]));b.append(v,notes);
   b.addEventListener('click',()=>{if(this.canUse()){this.cursor=i;this.session.select(i);this.render();}});rows[r].append(b);this.cells.push({b,notes});
  }
  const pad=$('practice-pad');pad.replaceChildren();this.digits=[];
  for(let d=1;d<=geo.size;d++){const b=document.createElement('button');b.type='button';b.textContent=String(d);b.setAttribute('aria-label',`Choose digit ${d}`);b.addEventListener('click',()=>{if(this.canUse()){this.session.choose(d);this.render();}});pad.append(b);this.digits.push(b);}
  this.render();$('practice-title').focus();
 }
 render(){
  const s=this.session;if(!s)return;this.syncEntries();const e=s.example,can=this.canUse();
  this.cells.forEach(({b,notes},i)=>{
   const empty=!/[1-9]/.test(e.values[i]);notes.hidden=!$('practice-candidates').checked||!empty;
   b.classList.toggle('sel',i===s.selected);b.classList.toggle('hint-area',s.stage>=1&&e.step.areaCells.includes(i));
   b.classList.toggle('hint-target',(s.stage===2||s.done)&&s.effects.some(x=>x.cell===i));
   b.tabIndex=i===this.cursor?0:-1;b.setAttribute('aria-selected',String(i===s.selected));
   b.setAttribute('aria-label',`${cellName(i)}, ${empty?'empty'+(!notes.hidden?', candidates '+digitsOf(e.candidates[i]).join(', '):''):(/[1-9]/.test(e.givens[i])?'given ':'worked entry ')+e.values[i]}${s.stage>=1&&e.step.areaCells.includes(i)?', focus area':''}`);
   b.disabled=!can;
  });
  this.digits.forEach((b,i)=>{b.setAttribute('aria-pressed',String(s.digit===i+1));b.disabled=!can||s.done;});
  $('practice-selection').textContent=`${s.selected>=0?cellName(s.selected):'Choose a cell'} · ${s.digit?'digit '+s.digit:'choose a digit'} · ${s.action}`;
  $('practice-check').textContent=`Check ${s.action}`;$('practice-check').disabled=!can||s.done;
  $('practice-help').textContent=s.stage===0?'Show area':'Show explanation';$('practice-help').hidden=s.stage===2;$('practice-help').disabled=!can;
  $('practice-stage').textContent=learningStage(s);const sequence=learningSequence(e.step.technique);$('practice-next').textContent=sequence.indexOf(e.id)===sequence.length-1?'Choose another technique':'Next example';
  $('practice-next').hidden=!(s.done||s.stage===2);
  $('practice-feedback').textContent=s.feedback;
  $('practice-explanation').hidden=!(s.stage===2||s.done);$('practice-explanation').textContent=e.step.explanation;
  $('practice-area').hidden=s.stage===0;$('practice-area').textContent=`Focus: ${e.step.area}. Outlines mark the area; solid outlines show targets after explanation or success.`;
 }
 key(e){
  if(!this.canUse()||document.querySelector('dialog[open]')||$('practice-workspace').hidden||!this.session||e.ctrlKey||e.metaKey||e.altKey||e.target.closest?.('input,select,textarea,summary'))return;
  if(/^[1-9]$/.test(e.key)){this.session.choose(Number(e.key));this.render();e.preventDefault();return;}
  if(e.key==='Escape'&&!this.session.done){this.session.selected=-1;this.session.digit=0;this.session.feedback='';this.render();e.preventDefault();return;}
  if(!e.target.closest?.('#practice-board'))return;
  const moves={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]},move=moves[e.key];
  if(move){const [dr,dc]=move;this.cursor=((Math.floor(this.cursor/geo.size)+dr+geo.size)%geo.size)*geo.size+(this.cursor%geo.size+dc+geo.size)%geo.size;this.session.select(this.cursor);this.render();this.cells[this.cursor].b.focus();e.preventDefault();}
 }
}
