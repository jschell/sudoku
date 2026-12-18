// Experimental worker scheduling. A chunk interval is a soft observed-work
// target, not a hard bound on an individual grading search.
export function normalizeScheduler(value='timer-checkpoints'){
 const policy=typeof value==='string'?value:value?.policy;
 if(!['timer-checkpoints','message-chunks','sync'].includes(policy))throw RangeError('Unknown scheduler');
 const chunkMs=policy==='message-chunks'?(typeof value==='object'?value.chunkMs??8:8):null;
 if(chunkMs!==null&&(!Number.isFinite(chunkMs)||chunkMs<1||chunkMs>100))throw RangeError('chunkMs must be 1..100');
 return Object.freeze({policy,chunkMs});
}
export function createTaskScheduler(value,{yieldFn,now=()=>performance.now(),channelFactory}={}){
 const config=normalizeScheduler(value);let channel=null,pending=null,closed=false,started=now();
 if(config.policy==='message-chunks'){
  if(!channelFactory&&typeof globalThis.MessageChannel!=='function'){
   const error=Error('MessageChannel is unavailable in this worker');error.code='SCHEDULER_UNAVAILABLE';throw error;
  }
  try{
   channel=channelFactory?channelFactory():new globalThis.MessageChannel();
   channel.port1.onmessage=()=>{const resolve=pending;pending=null;resolve?.();};
  }catch(cause){channel?.port1?.close();channel?.port2?.close();const error=Error(`MessageChannel initialization failed: ${cause?.message??cause}`);error.code='SCHEDULER_UNAVAILABLE';throw error;}
 }
 return {
  descriptor:{requested:config.policy,actual:yieldFn&&config.policy==='timer-checkpoints'?'custom-yield':config.policy,chunkMs:config.chunkMs},
  shouldYield(steps){return config.policy==='timer-checkpoints'?steps%4===0:config.policy==='message-chunks'&&now()-started>=config.chunkMs;},
  async yield(){
   if(closed)throw Error('Scheduler closed');
   if(channel)await new Promise(resolve=>{pending=resolve;channel.port2.postMessage(0);});
   else await (yieldFn??(()=>new Promise(resolve=>setTimeout(resolve,0))))();
   started=now();
  },
  close(){closed=true;channel?.port1.close();channel?.port2.close();const resolve=pending;pending=null;resolve?.();},
 };
}
