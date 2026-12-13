// Fixed, proof-audited practice. No Game, store, clock, network or statistics dependency.
import {PRACTICE_DATA} from './practice-data.js';
import {cellName,unitName} from './hints.js';
export const GLOSSARY=Object.freeze([
 {id:'fullHouse',name:'Full house',rule:'A row, column or box has one empty cell. Fill it with the missing digit.',before:'Know that each row, column and box contains 1–9 exactly once.',pitfall:'Count the whole unit, not just the cells next to the gap.',examples:['fullHouse']},
 {id:'nakedSingle',name:'Naked single',rule:'Only one digit is legal in a cell after checking its row, column and box.',before:'Rule out digits already placed in all three units touching the cell.',pitfall:'A single pencil mark is not proof if your other notes are incomplete.',examples:['nakedSingle']},
 {id:'hiddenSingle',name:'Hidden single',rule:'A digit has only one possible position within a row, column or box, even if that cell has other candidates.',before:'Choose a digit and inspect every empty cell in one unit.',pitfall:'One possible place in part of a unit is not enough; inspect the entire unit.',examples:['hiddenSingleBox','hiddenSingleLine']},
 {id:'pointing',name:'Locked candidates · pointing',rule:'In a box, every possible place for a digit lies on one row or column. Remove that digit from the rest of that line outside the box.',before:'Understand legal candidates and the overlap between a box and a line.',pitfall:'The box must have no other possible place for that digit. Never remove it from the overlap.',examples:['pointing']},
 {id:'claiming',name:'Locked candidates · claiming',rule:'In a row or column, every possible place for a digit lies in one box. Remove that digit from the rest of that box outside the line.',before:'Understand legal candidates; compare this direction with pointing.',pitfall:'Start with the entire line. Other boxes on that line must have no possible place for the digit.',examples:['claiming']},
]);
export const topicForTechnique=technique=>GLOSSARY.find(t=>t.id===technique||t.examples.includes(technique));
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
freeze(PRACTICE_DATA);
export const EXAMPLES=PRACTICE_DATA.examples;
export function learningSequence(topic){
 const base=typeof topic==='string'?topicForTechnique(topic):topic;if(!base)return [];
 return [...base.examples,...EXAMPLES.filter(e=>e.stage!=='demonstration'&&base.examples.includes(e.step.technique)).sort((a,b)=>(a.stage==='guided'?0:1)-(b.stage==='guided'?0:1)||a.id.localeCompare(b.id)).map(e=>e.id)];
}
// Human labels remain separate from stable example ids used for replay/printing.
export function exerciseLabel(example){
 const variant=example.step.technique==='hiddenSingleBox'?'Box':example.step.technique==='hiddenSingleLine'?'Line':'';
 const peers=EXAMPLES.filter(e=>e.stage===example.stage&&e.step.technique===example.step.technique);
 const label=example.stage==='demonstration'?'Demonstration':example.stage==='guided'?'Guided example':`Practice ${peers.findIndex(e=>e.id===example.id)+1}`;
 return label+(variant?' · '+variant:'');
}
export function nextPracticeId(topic,seen,current){
 const base=typeof topic==='string'?topicForTechnique(topic):topic,sequence=learningSequence(base);
 if(current&&!current.done&&base?.examples.includes(current.example.step.technique))return current.example.id;
 return sequence.find(id=>!seen.has(id))??sequence[0];
}
export function learningStage(session){
 if(session.example.stage==='demonstration')return 'Demonstration · review material';
 if(session.reviewed)return 'Review · previously opened or explained this visit';
 if(session.example.stage==='guided')return 'Guided attempt · help is available';
 return 'Fresh attempt this visit · earlier exposure unknown';
}
export function exampleById(id){const e=EXAMPLES.find(e=>e.id===id);if(!e||PRACTICE_DATA.version!==1)throw new RangeError('Practice example unavailable.');return e;}
export function practicePrompt(example){
 const s=example.step,u=s.pattern.units;
 if(s.technique==='fullHouse')return `Find the missing digit in ${unitName(u[0])}. Select the empty cell, then its digit.`;
 if(s.technique==='nakedSingle')return `Find the only legal digit for ${cellName(s.placements[0].cell)}. Select that cell and its digit.`;
 if(s.technique.startsWith('hiddenSingle'))return `Find the only place for ${s.pattern.digits[0]} in ${unitName(u[0])}. Select its cell and digit.`;
 return `Use ${s.technique} from ${unitName(u[0])} to ${unitName(u[1])}. Select one cell outside the overlap and a candidate you can remove there.`;
}
export class PracticeSession{
 constructor(id,{reviewed=false}={}){this.example=exampleById(id);this.reviewed=reviewed;this.restart();}
 restart(){if(this.started)this.reviewed=true;this.started=true;this.selected=-1;this.digit=0;this.stage=0;this.done=false;this.feedback='';this.attempts=0;}
 select(cell){if(this.done)return;if(Number.isInteger(cell)&&cell>=0&&cell<this.example.values.length){this.selected=cell;if(!this.done)this.feedback='';}}
 choose(digit){if(this.done)return;if(Number.isInteger(digit)&&digit>=1&&digit<=9){this.digit=digit;if(!this.done)this.feedback='';}}
 reveal(){this.stage=Math.min(2,this.stage+1);}
 get resultKind(){return this.example.stage==='demonstration'||this.reviewed||this.stage===2?'reviewed':this.example.stage==='guided'||this.stage===1?'assisted':'without-help-this-visit';}
 get action(){return this.example.step.placements.length?'placement':'removal';}
 get effects(){return this.example.step.placements.length?this.example.step.placements:this.example.step.eliminations;}
 check(){
  if(this.done)return 'done';
  if(this.selected<0||/[1-9]/.test(this.example.values[this.selected])||!this.digit){this.feedback='Select an empty cell and a digit first.';return 'choose';}
  this.attempts++;
  if(!this.effects.some(e=>e.cell===this.selected&&e.digit===this.digit)){this.feedback='That is not the target step in this worked example. Other valid moves may exist. Recheck the named technique and area, or reveal the next help stage.';return 'focus';}
  this.done=true;this.feedback=this.stage===2?'Reviewed. That matches the explained step.':`Correct ${this.action}${this.stage?' with area help':''}. You found a target step.${this.resultKind==='reviewed'?' Demonstration/review; this is not an independent attempt.':this.resultKind==='assisted'?' Guided/assisted attempt.':' Answered without in-app help this visit; earlier exposure is unknown.'}`;return this.stage===2?'reviewed':'correct';
 }
}
