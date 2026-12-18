import {createTaskScheduler} from './task-scheduler.js';
import {ENGINE_VERSION} from './engine-v4/version.js';
import { difficultyForScore } from './difficulty.js';
// Worker protocol (engine spec §7.6), kept free of worker globals so Node tests can drive it.
import { generateVersionAsync } from './generate-version.js';
import { grade } from './engine-v4/grader.js';
import { countSolutions, solve } from './engine/uniqueness.js';
import { fromString, valuesToString, InvalidPuzzleError } from './engine/grid.js';
import { SHAPE_9x9 } from './engine/shapes.js';

/**
 * Validate and grade an imported puzzle string (9×9).
 * Returns a GradeResult with `solution` as a string, or {status: 'invalid', reason}
 * where reason is 'malformed' | 'no-solution' | 'multiple-solutions'.
 */
export function gradeImport(givens) {
  let state;
  try {
    state = fromString(givens, SHAPE_9x9);
  } catch (err) {
    if (err instanceof InvalidPuzzleError) return { status: 'invalid', reason: 'malformed', message: err.message };
    throw err;
  }
  const n = countSolutions(state.values, 2, state.geo);
  if (n === 0) return { status: 'invalid', reason: 'no-solution' };
  if (n > 1) return { status: 'invalid', reason: 'multiple-solutions' };
  const g = grade(state.values, SHAPE_9x9, undefined, { verifyUnique: true });
  const { steps, solution, ...rest } = g; // steps hold engine objects; not sent across
  // A 'stuck' puzzle is still playable (unrated), so the solution always comes back.
  return { ...rest, difficulty: rest.status === 'solved' && rest.stars ? difficultyForScore(rest.maxScore) : null, solution: valuesToString(solution ?? solve(state.values, state.geo)) };
}

/**
 * Create the message handler. `post(message)` sends to the main thread.
 * Requests run one at a time in arrival order. `stop` ends the running generate
 * and every generate queued before it with generateFailed {reason: 'stopped'}.
 */
export function createGenWorkerHandler(post, { yieldFn, now, channelFactory } = {}) {
  let epoch = 0;
  let queue = Promise.resolve();

  async function run(msg, myEpoch) {
    const { requestId } = msg;
    let scheduler=null,scheduling;
    try {
      if (msg.type === 'generate') {
        if (myEpoch !== epoch) {
          post({ type: 'generateFailed', requestId, reason: 'stopped' });
          return;
        }
        if(!yieldFn&&(msg.engineVersion??ENGINE_VERSION)===ENGINE_VERSION){
          try{scheduler=createTaskScheduler('message-chunks',{now,channelFactory});scheduling={...scheduler.descriptor};}
          catch(error){
            if(error?.code!=='SCHEDULER_UNAVAILABLE')throw error;
            scheduler=createTaskScheduler('timer-checkpoints',{now});
            scheduling={...scheduler.descriptor,requested:'message-chunks',requestedChunkMs:8,fallbackReason:error.message};
          }
        }
        const r = await generateVersionAsync(msg.stars, msg.seed, {
          engineVersion: msg.engineVersion,
          budgetMs: msg.budgetMs, symmetry: msg.symmetry ?? 'rot180',
          isStopped: () => myEpoch !== epoch, yieldFn:scheduler?async()=>{
            // Frozen engine calls this hook every four traversal checkpoints.
            if(scheduling.actual==='timer-checkpoints'||scheduler.shouldYield(0))await scheduler.yield();
          }:yieldFn, now,
        });
        if (r.puzzle) post({ type: 'generated', requestId, puzzle: r.puzzle,...(scheduling?{scheduling}:{}) });
        else post({ type: 'generateFailed', requestId, reason: r.reason === 'stopped' ? 'stopped' : 'timeout',...(scheduling?{scheduling}:{}) });
      } else if (msg.type === 'grade') {
        post({ type: 'graded', requestId, result: gradeImport(msg.givens) });
      }
    } catch (err) {
      post({ type: 'error', requestId, message: String(err?.message ?? err),...(scheduling?{scheduling}:{}) });
    } finally {scheduler?.close();}
  }

  return function handle(msg) {
    if (msg == null || typeof msg !== 'object') {
      post({ type: 'error', message: 'message must be an object' });
      return queue;
    }
    if (msg.type === 'stop') {
      epoch++;
      return queue;
    }
    if (msg.type !== 'generate' && msg.type !== 'grade') {
      post({ type: 'error', requestId: msg.requestId, message: `unknown message type '${msg.type}'` });
      return queue;
    }
    const myEpoch = epoch;
    queue = queue.then(() => run(msg, myEpoch));
    return queue;
  };
}
