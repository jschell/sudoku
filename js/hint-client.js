import {validHintReply} from './hint-state.js';
// Dedicated, disposable worker: hint/check CPU never queues behind generation.
export class HintClient{
 constructor({workerFactory=()=>new Worker(new URL('./hint-worker.js',import.meta.url),{type:'module'}),timeoutMs=2000}={}){this.factory=workerFactory;this.timeoutMs=timeoutMs;this.serial=0;this.pending=null;}
 cancel(){this.pending?.finish({status:'cancelled'});}
 request(request){
  this.cancel();const requestId=++this.serial;
  return new Promise(resolve=>{
   const entry={worker:null,timer:null,finish:result=>{
    if(this.pending!==entry)return;
    clearTimeout(entry.timer);entry.worker?.terminate?.();this.pending=null;resolve(result);
   }};this.pending=entry;
   const failure=message=>entry.finish({status:'unavailable',message});
   try{
    const worker=this.factory();entry.worker=worker;
    worker.onmessage=e=>{
     if(this.pending!==entry||e.data?.requestId!==requestId)return;
     if(!validHintReply(request,e.data))return failure('The hint reply could not be verified.');
     entry.finish(e.data);
    };
    worker.addEventListener('error',()=>failure('Hints are unavailable because the puzzle checker failed.'));
    worker.addEventListener('messageerror',()=>failure('The hint reply could not be read.'));
    entry.timer=setTimeout(()=>failure('This check took too long. Try again or continue playing.'),this.timeoutMs);
    worker.postMessage({...request,requestId});
   }catch{failure('Hints and correctness checks are unavailable in this browser.');}
  });
 }
}
