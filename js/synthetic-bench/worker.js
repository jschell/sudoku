import { probe } from './probe.js';
import { countSolutions } from '../engine/uniqueness.js';
import { gradeImport } from '../gen-protocol.js';
import { generateAsync } from '../engine-v4/generator.js';
import { selectable } from '../library-format.js';
let generationBackend=null,backendProfile=false;
self.onmessage=async({data:{id,task}})=>{
  const start=performance.now();
  try {
    let result,status='ok';
    if(task.kind==='probe') result=await probe(task.options);
    else if(task.kind==='initialize-generation') {
      if(task.reuse&&generationBackend?.metadata.backend===task.backend&&backendProfile===(task.profile===true)){
        result={metadata:generationBackend.metadata,initMs:performance.now()-start,reused:true,initializationPhases:{moduleImportMs:0,backendFactoryMs:0}};
      }else{
        const importStart=task.profile?performance.now():0;
        const {createGenerationBackend}=await import('../experimental/generator.js');
        const moduleImportMs=task.profile?performance.now()-importStart:null,factoryStart=task.profile?performance.now():0;
        generationBackend=await createGenerationBackend({backend:task.backend,profile:task.profile===true});
        backendProfile=task.profile===true;
        result={metadata:generationBackend.metadata,initMs:performance.now()-start,reused:false,...(task.profile?{initializationPhases:{moduleImportMs,backendFactoryMs:performance.now()-factoryStart}}:{})};
      }
    }
    else if(task.kind==='count') {
      const count=countSolutions(Uint8Array.from(task.fixture.givens,c=>c==='.'?0:Number(c)),task.limit??2);
      result={count};if(count!==Math.min(task.fixture.expectedCount,task.limit??2))status='mismatch';
    } else if(task.kind==='grade') {
      const g=gradeImport(task.fixture.givens);
      result={status:g.status,reason:g.reason??null,maxScore:g.maxScore??null,stars:g.stars??null,effort:g.effort??null};
      if(JSON.stringify(result)!==JSON.stringify(task.fixture.expectedGrade))status='mismatch';
    } else if(task.kind==='generate') {
      if(task.backend&&task.initializeBackend!==false&&generationBackend?.metadata.backend!==task.backend)throw Error('requested generation backend is not initialized');
      const generate=task.backend&&task.initializeBackend!==false?generationBackend.generateAsync:generateAsync;
      const r=await generate(task.level,task.seed,{symmetry:task.symmetry,budgetMs:task.budgetMs,maxAttempts:task.maxAttempts??Infinity,scheduler:task.scheduler,expertHardSteps:1,mutations:3,...(task.profile?{profile:true}:{})});
      result={...r,scheduler:r.scheduler??{requested:'timer-checkpoints',actual:'timer-checkpoints',chunkMs:null}};
      status=r.puzzle?(selectable(r.puzzle,task.level)?'ok':'off-target'):(r.reason==='timeout'?'timeout':'failed');
    } else throw Error('unknown task');
    self.postMessage({id,status,computeMs:performance.now()-start,result});
  }catch(error){self.postMessage({id,status:error?.code==='SCHEDULER_UNAVAILABLE'?'unavailable':'error',computeMs:performance.now()-start,error:String(error?.message??error)});}
};
self.postMessage({ready:true});
