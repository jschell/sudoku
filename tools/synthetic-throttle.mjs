// CDP CPU throttling is thread-scoped. A page override alone does not slow workers.
// Attach before worker execution, set its own override, then resume startup.
export async function attachThrottle(cdp, evidence) {
  let rate=1,n=0;
  const sessions=new Set(),pending=new Map();
  evidence.workerThrottle={method:'CDP auto-attach before worker startup',attachments:[],errors:[]};
  function send(sessionId,method,params={}) {
    const id=++n;
    return new Promise((resolve,reject)=>{
      const finish=(error,result)=>{const p=pending.get(id);if(!p)return;clearTimeout(p.timer);pending.delete(id);error?reject(error):resolve(result);};
      const timer=setTimeout(()=>finish(Error(`worker CDP timeout: ${method}`)),5000);
      pending.set(id,{sessionId,timer,finish});
      cdp.send('Target.sendMessageToTarget',{sessionId,message:JSON.stringify({id,method,params})}).catch(error=>finish(error));
    });
  }
  cdp.on('Target.receivedMessageFromTarget',({sessionId,message})=>{
    const data=JSON.parse(message),p=pending.get(data.id);
    if(p?.sessionId===sessionId)p.finish(data.error?Error(data.error.message):null,data.result);
  });
  cdp.on('Target.detachedFromTarget',({sessionId})=>{
    sessions.delete(sessionId);
    for(const p of pending.values())if(p.sessionId===sessionId)p.finish(Error('worker detached during throttle setup'));
  });
  cdp.on('Target.attachedToTarget',async({sessionId,targetInfo})=>{
    try {
      if(targetInfo.type==='worker'){
        sessions.add(sessionId);
        await send(sessionId,'Emulation.setCPUThrottlingRate',{rate});
        evidence.workerThrottle.attachments.push({targetId:targetInfo.targetId,rate});
      }
    }catch(error){evidence.workerThrottle.errors.push(String(error?.message??error));}
    finally{try{await send(sessionId,'Runtime.runIfWaitingForDebugger');}catch(error){evidence.workerThrottle.errors.push(String(error?.message??error));}}
  });
  await cdp.send('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:true,flatten:false});
  return async next=>{
    rate=next;
    await cdp.send('Emulation.setCPUThrottlingRate',{rate});
    await Promise.all([...sessions].map(sessionId=>send(sessionId,'Emulation.setCPUThrottlingRate',{rate})));
    if(evidence.workerThrottle.errors.length)throw Error('worker throttle setup failed; see report');
  };
}
