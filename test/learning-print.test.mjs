import {test} from 'node:test';import assert from 'node:assert/strict';
import {selectLearningExamples,paperPrompt} from '../js/learning-print.js';import {EXAMPLES} from '../js/practice.js';
test('lesson print selection requires one or four distinct available audited examples',()=>{const ids=EXAMPLES.slice(0,4).map(e=>e.id);assert.equal(selectLearningExamples(EXAMPLES,ids,'booklet').length,4);assert.equal(selectLearningExamples(EXAMPLES,[ids[0]],'single')[0],EXAMPLES[0]);assert.throws(()=>selectLearningExamples(EXAMPLES,[ids[0],ids[0],ids[1],ids[2]],'booklet'),/distinct/);assert.throws(()=>selectLearningExamples(EXAMPLES,['missing'],'single'),/unavailable/);assert.throws(()=>selectLearningExamples(EXAMPLES,ids,'single'));});

test('paper tasks use writing and crossing-out instructions, not screen selection',()=>{for(const e of EXAMPLES){assert.doesNotMatch(paperPrompt(e),/Select /);assert.match(paperPrompt(e),/Write|write|Cross out/);}});
