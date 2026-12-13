import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {positionKey,samplePractice} from '../tools/sample-practice.mjs';import {parsePack} from '../js/engine/packfile.js';import {EXAMPLES} from '../js/practice.js';
const extra=JSON.parse(readFileSync(new URL('./practice-fixtures/additional.json',import.meta.url))),fixtures=JSON.parse(readFileSync(new URL('./hint-fixtures/positions.json',import.meta.url)));
test('additional content is reproducible from independent bases, with varied unit orientations',()=>{
 const pack=parsePack(readFileSync(new URL('../puzzles/pack-v3.txt',import.meta.url),'utf8'));assert.deepEqual(samplePractice(pack,fixtures),extra);assert.equal(extra.length,18);assert.equal(new Set(extra.map(e=>positionKey(e.givens))).size,18);
 const original=new Set(Object.values(fixtures).filter(f=>f.givens).map(f=>positionKey(f.givens)));for(const e of extra)assert.ok(!original.has(positionKey(e.givens)));
 for(const technique of ['fullHouse','hiddenSingleLine','pointing','claiming']){const examples=EXAMPLES.filter(e=>e.stage!=='demonstration'&&e.step.technique===technique),orientations=examples.map(e=>Math.floor(e.step.pattern.units[technique==='pointing'?1:0]/9));assert.ok(new Set(orientations).size>=(technique==='fullHouse'?3:2));}
});
