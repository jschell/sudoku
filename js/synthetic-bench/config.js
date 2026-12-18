import {normalizeScheduler} from '../experimental/scheduler.js';
// Canonical immutable benchmark choices; legacy option names remain adapters.
export function normalizeConfiguration(options={}) {
 const own=key=>Object.hasOwn(options,key);
 const backend=options.backend??(options.pairedGeneration?'paired':'js');
 const scope=options.scope??'suite',mode=options.mode??'quick';
 const diagnosticProfile=options.diagnosticProfile??false;
 const workerPolicy=options.workerPolicy??(options.reuseWorkers?'reuse-per-backend':'fresh');
 if(!['js','wasm-uniqueness','paired'].includes(backend))throw RangeError('Unknown backend');
 if(!['suite','generation'].includes(scope))throw RangeError('Unknown test scope');
 if(!['quick','full'].includes(mode))throw RangeError('Unknown workload');
 if(typeof diagnosticProfile!=='boolean')throw TypeError('diagnosticProfile must be boolean');
 if(!['fresh','reuse-per-backend'].includes(workerPolicy))throw RangeError('Unknown worker policy');
 if(own('pairedGeneration')&&(typeof options.pairedGeneration!=='boolean'||options.pairedGeneration!==(backend==='paired')))throw RangeError('Conflicting backend and pairedGeneration');
 if(own('reuseWorkers')&&(typeof options.reuseWorkers!=='boolean'||options.reuseWorkers!==(workerPolicy==='reuse-per-backend')))throw RangeError('Conflicting worker policy and reuseWorkers');
 const scheduler=normalizeScheduler(options.scheduler??'timer-checkpoints');
 return Object.freeze({backend,scope,mode,diagnosticProfile,workerPolicy,scheduler});
}
