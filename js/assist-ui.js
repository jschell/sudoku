import {HintClient} from './hint-client.js';
import {makeHintRequest,hintRevision,currentHint} from './hint-state.js';
const $=id=>document.getElementById(id);
export class AssistUI{
 constructor({getGame,getSettings,canEdit,save,render,openSettings,openLesson,client=new HintClient()}){
  Object.assign(this,{getGame,getSettings,canEdit,save,render,client});
  this.epoch=0;this.timer=null;this.busy=false;this.wrong=new Set();this.result=null;this.stage=0;
  $('hint').addEventListener('click',()=>this.request('hint',true));
  $('check-entries').addEventListener('click',()=>{if(this.getSettings().checking==='conflicts'){if(!this.canEdit())return;$('game-menu').close();$('checking-policy').showModal();}else{$('game-menu').close();this.request('check',true);}});
  $('hint-next').addEventListener('click',()=>{this.stage=Math.min(2,this.stage+1);this.paintHint();this.render();});
  $('hint-apply').addEventListener('click',()=>this.apply());
  $('hint-lesson').addEventListener('click',()=>{const technique=this.result?.technique;if(!technique||!this.canEdit())return;this.cancel();openLesson?.(technique);});
  $('hint-settings').addEventListener('click',()=>{this.cancel();openSettings();});
  for(const id of ['hint-dialog','check-dialog'])$(id).addEventListener('close',()=>{if(this.modalId===id&&!$(id).open)this.cancel({clear:this.busy});});
 }
 cancel({close=true,clear=true,refresh=true}={}){
  this.epoch++;clearTimeout(this.timer);this.timer=null;this.client.cancel();this.busy=false;this.pendingKind=null;this.modalId=null;this.result=null;this.stage=0;
  if(clear){this.wrong.clear();$('check-status').textContent='';}
  if(close)for(const id of ['hint-dialog','check-dialog'])if($(id).open)$(id).close('cancelled');
  if(refresh)this.render();
 }
 sync(){
  const disabled=!this.canEdit()||!this.getGame()?.playing||this.busy;
  $('hint').disabled=disabled;$('check-entries').disabled=disabled;
  $('check-entries').title=this.getSettings().checking==='conflicts'?'Enable Check on request or Immediate checking in Settings':'';
 }
 region(){return this.result&&this.stage>=1?new Set(this.result.areaCells):new Set();}
 targets(){return this.result&&this.stage>=2?new Set([...this.result.placements,...this.result.eliminations].map(e=>e.cell)):new Set();}
 changed(move){
  const valuesChanged=move.changes.some(ch=>ch.before.value!==ch.after.value),pending=this.pendingKind==='immediate';
  this.cancel({clear:valuesChanged,refresh:false});
  if(valuesChanged||pending)this.scheduleImmediate();
 }
 opened(){this.cancel({refresh:false});this.scheduleImmediate();}
 scheduleImmediate(){
  clearTimeout(this.timer);
  if($('play').hidden||this.getSettings().checking!=='immediate'||!this.getGame()?.playing||!this.canEdit()||!this.getGame().state.cells.some(c=>!c.given&&c.value))return;
  this.timer=setTimeout(()=>this.request('immediate',false),250);
 }
 paintHint(){
  const r=this.result;if(!r)return;
  $('hint-lesson').hidden=false;$('hint-technique').textContent=r.name;$('hint-area').textContent=`Look at ${r.area}.`;
  $('hint-area').hidden=this.stage<1;$('hint-explanation').hidden=this.stage<2;
  $('hint-explanation').textContent=(r.progressUsed?`This builds on ${r.progressUsed} earlier applied locked-candidate step(s). `:'')+r.explanation+(r.eliminations.length?' Apply updates the affected pencil marks.':'');
  $('hint-next').hidden=this.stage>=2;$('hint-next').textContent=this.stage===0?'Show area':'Explain';
  $('hint-apply').hidden=this.stage<2;
 }
 async request(kind,modal){
  const game=this.getGame();
  if($('play').hidden||!this.canEdit()||!game?.playing||document.visibilityState==='hidden'||(kind!=='hint'&&this.getSettings().checking==='conflicts'))return;
  this.cancel({refresh:false});const epoch=this.epoch;
  this.busy=true;this.pendingKind=kind;
  game.recordAssistance(kind==='hint'?'hintRequests':kind==='immediate'?'immediateChecks':'checks');this.save(game.state);
  const request=makeHintRequest(game.state,kind==='hint'?'hint':'check');
  if(kind==='hint'){
   $('hint-status').textContent='Finding a logical step…';
   for(const id of ['hint-area','hint-explanation','hint-next','hint-apply','hint-settings','hint-lesson'])$(id).hidden=true;
   $('hint-technique').textContent='';if(modal){this.modalId='hint-dialog';$('hint-dialog').showModal();}
  }else{
   $('check-status').textContent='Checking placed entries…';$('check-text').textContent='Checking placed entries…';if(modal){this.modalId='check-dialog';$('check-dialog').showModal();}
  }
  this.render();const result=await this.client.request(request);
  if(epoch!==this.epoch||!this.canEdit()||this.getGame()!==game||document.visibilityState==='hidden'||hintRevision(game.state)!==request.revision)return;
  this.busy=false;this.pendingKind=null;
  if(result.status==='cancelled'){this.render();return;}
  if(result.version!=null&&!currentHint(game.state,result)){this.cancel();return;}
  if(result.status==='checked'){
   this.wrong=new Set(result.wrong);
   const text=this.wrong.size?`${this.wrong.size} placed ${this.wrong.size===1?'entry disagrees':'entries disagree'} with the verified solution. Marked with ×.`:'All placed entries agree with the verified solution.';
   $('check-status').textContent=text;$('check-text').textContent=text;
  }else if(result.status==='hint'){
   this.result=result;this.stage=0;$('hint-status').textContent='Reveal as much help as you need.';this.paintHint();
  }else{
   const text=result.message||'This position could not be checked.';
   if(kind==='hint'){$('hint-status').textContent=text;$('hint-settings').hidden=result.status!=='incorrect';}
   else{$('check-status').textContent=text;$('check-text').textContent=text;}
  }
  this.render();
 }
 apply(){
  const result=this.result,game=this.getGame();
  if(this.stage<2||!this.canEdit()||!game||!currentHint(game.state,result))return;
  this.cancel({refresh:false});game.applyHint(result);this.render();
 }
}
