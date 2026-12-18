import {normalizeConfiguration} from './config.js';
// One sequential diagnostic worker. Parent deadlines include startup and replies.
export class BenchWorker {
  constructor({workerURL=new URL('./worker.js',import.meta.url)}={}) {
    this.worker=new Worker(workerURL,{type:'module'});
    this.n=0;this.closed=false;this.pending=null;
    const start=performance.now();
    this.ready=new Promise(resolve=>{this.readyResolve=resolve;});
    this.worker.onmessage=({data})=>{
      if(data.ready){this.startupMs=performance.now()-start;this.readyResolve(this.startupMs);return;}
      if(this.pending?.id===data.id)this.pending.finish(data);
    };
    this.worker.onerror=()=>{this.readyResolve(null);this.pending?.finish({status:'error',error:'worker failed'});this.close();};
  }
  async request(task,{signal,timeoutMs=(task.budgetMs??30000)+250}={}) {
    if(this.closed)return {status:'error',elapsedMs:0,error:'worker closed'};
    if(this.pending)throw Error('benchmark requests must be sequential');
    const id=++this.n,start=performance.now();
    return new Promise(resolve=>{
      let timer;
      const finish=data=>{
        if(this.pending?.id!==id)return;
        clearTimeout(timer);signal?.removeEventListener('abort',cancel);this.pending=null;
        resolve({...data,elapsedMs:performance.now()-start});
      };
      const cancel=()=>{finish({status:'cancelled'});this.close();};
      this.pending={id,finish};signal?.addEventListener('abort',cancel,{once:true});
      if(signal?.aborted){cancel();return;}
      timer=setTimeout(()=>{finish({status:'watchdog'});this.close();},timeoutMs);
      this.ready.then(startupMs=>{
        if(this.pending?.id!==id)return;
        if(startupMs===null){finish({status:'error',error:'worker startup failed'});this.close();return;}
        this.worker.postMessage({id,task});
      }).catch(error=>finish({status:'error',error:String(error)}));
    });
  }
  close(){this.closed=true;this.pending?.finish({status:'cancelled'});this.worker.terminate();this.readyResolve(null);}
}
export async function calibration({signal,onProgress=()=>{}}={}) {
  const {probe}=await import('./probe.js');
  await onProgress({stage:'calibration',scope:'page'});
  if(signal?.aborted)throw Error('Stopped');
  const page=await probe();
  await onProgress({stage:'calibration',scope:'worker'});
  if(signal?.aborted)throw Error('Stopped');
  const worker=new BenchWorker();
  try {
    const r=await worker.request({kind:'probe'},{signal,timeoutMs:60000});
    if(r.status!=='ok')throw Error(`worker calibration ${r.status}`);
    return {page,worker:r.result};
  }finally{worker.close();}
}
export async function runSuite(corpus,options={}) {
  const config=normalizeConfiguration(options),{mode,scope,diagnosticProfile,workerPolicy}=config;
  const {signal,onRow=()=>{},onProgress=()=>{}}=options;
  const reuseWorkers=workerPolicy==='reuse-per-backend';
  const {MODES,buildTasks,suiteSize}=await import('./core.js');
  if(!MODES[mode])throw Error('invalid mode');
  const rows=[],generationWorkers=new Map();let worker=null;
  const tasks=buildTasks(corpus,mode,config),size=suiteSize(corpus,mode,config),total=size.total;
  const categoryTotals={'cold-count':scope==='suite'?MODES[mode].coldStarts:0,warmup:size.warmups,'backend-init':size.initializations??0};
  for(const task of tasks)categoryTotals[task.kind]=(categoryTotals[task.kind]??0)+1;
  const categoryCounts={};
  const progress=(phase,task)=>onProgress({stage:'tests',phase,completed:rows.length,total,task,
    category:task.kind,categoryCompleted:categoryCounts[task.kind]??0,categoryTotal:categoryTotals[task.kind]});
  const begin=task=>progress('running',task);
  const record=async row=>{rows.push(row);categoryCounts[row.kind]=(categoryCounts[row.kind]??0)+1;await onRow(row,rows);progress('recorded',row);};
  try{
    for(let i=0;i<(scope==='suite'?MODES[mode].coldStarts:0);i++){
      if(signal?.aborted)break;
      begin({kind:'cold-count',group:'cold-worker-count',repeat:i,budgetMs:8000});
      worker=new BenchWorker();
      const r=await worker.request({kind:'count',fixture:corpus.cases[0],budgetMs:8000},{signal});
      await record({...r,kind:'cold-count',group:'cold-worker-count',repeat:i});worker.close();worker=null;
    }
    for(const task of tasks){
      if(signal?.aborted)break;
      // Generation includes fresh worker startup, like parent hard termination/recreation.
      if(reuseWorkers&&task.kind==='generate'){
        if(worker&&![...generationWorkers.values()].includes(worker))worker.close();
        worker=generationWorkers.get(task.backend);
        if(!worker||worker.closed){worker=new BenchWorker();generationWorkers.set(task.backend,worker);}
      }else if(!worker||worker.closed||task.kind==='generate'){worker?.close();worker=new BenchWorker();}
      if(task.repeat===0){
        begin({...task,kind:'warmup',group:`warmup:${task.group}`});
        const warmup=await worker.request(task,{signal});
        await record({...warmup,kind:'warmup',group:`warmup:${task.group}`});
        if(worker.closed&&!signal?.aborted)worker=new BenchWorker();
      }
      if(signal?.aborted)break;
      let initialization=null;
      const pairFields=task.backend?{backend:task.backend,...(task.pairId?{pairId:task.pairId,pairPosition:task.pairPosition,pairOrder:task.pairOrder}:{}),...(task.profile?{diagnosticInstrumentation:true}: {})}:{};
      if(task.initializeBackend){
        const initTask={kind:'backend-init',group:`backend-init:${task.backend}`,backend:task.backend,...pairFields};
        begin(initTask);
        initialization=await worker.request({kind:'initialize-generation',backend:task.backend,profile:task.profile===true,reuse:reuseWorkers},{signal,timeoutMs:15000});
        if(task.profile)initialization.initializationTiming={workerReadyMs:initialization.result?.reused?null:worker.startupMs??null,requestElapsedMs:initialization.elapsedMs,workerComputeMs:initialization.computeMs??null,...initialization.result?.initializationPhases,reused:initialization.result?.reused===true};
        await record({...initialization,...initTask});
        if(signal?.aborted)break;
      }
      begin(task);
      const r=initialization&&initialization.status!=='ok'?{status:'unavailable',elapsedMs:0,error:`${task.backend} initialization failed: ${initialization.error??initialization.status}`}:
        await worker.request(task,{signal});
      await record({...r,kind:task.kind,group:task.group,repeat:task.repeat,level:task.level,symmetry:task.symmetry,seed:task.seed,...(task.kind==='generate'?{requestedScheduler:task.scheduler,effectiveScheduler:r.result?.scheduler??null}:{}),...pairFields,
        ...(initialization?{initializationStatus:initialization.status,initializationMs:initialization.result?.initMs??null,
          initializationElapsedMs:initialization.elapsedMs,totalElapsedMs:initialization.elapsedMs+r.elapsedMs,
          backendMetadata:initialization.result?.metadata??null,
          initializationTiming:initialization.initializationTiming,workerLifecycle:initialization.result?.reused?'reused':'fresh'}:{} )});
    }
    return rows;
  }finally{worker?.close();for(const w of generationWorkers.values())w.close();}
}
