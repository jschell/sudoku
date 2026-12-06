// Freeze new SE-stratified development and holdout samples before evaluating engine 4.
import {readFileSync,writeFileSync} from 'node:fs';import {createHash} from 'node:crypto';
import {parsePack} from '../js/engine/packfile.js';import {parseReference} from './calibrate-lib.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');const bank=process.argv[2];
const excluded=new Set(['reference-se-v1','stratified-v2','holdout-v2','stratified-v3','holdout-v3'].flatMap(n=>parseReference(read(`calibration/${n}.txt`)).map(p=>p.givens)));
for(const v of [1,2,3])for(const p of parsePack(read(`puzzles/pack-v${v}.txt`)).puzzles)excluded.add(p.givens);
for(const row of JSON.parse(read('calibration/generation-study-node.json')).rows)if(row.puzzle)excluded.add(row.puzzle.givens);
const groups=new Map();for(const file of ['easy.txt','medium.txt','hard.txt','diabolical.txt'])for(const line of readFileSync(`${bank}/${file}`,'utf8').trim().split('\n')){
const [,raw,rating]=line.trim().split(/\s+/),givens=raw.replace(/0/g,'.'),score=Math.round(Number(rating)*10);if(score>74||excluded.has(givens))continue;
if(!groups.has(score))groups.set(score,[]);groups.get(score).push({givens,score,key:createHash('sha256').update(`se-v4-fresh:${givens}`).digest('hex')});}
const sets=[[],[]];for(const [score,items] of [...groups].sort((a,b)=>a[0]-b[0]))items.sort((a,b)=>a.key.localeCompare(b.key)).slice(0,12).forEach((p,i)=>sets[i%2].push(p));
const hashes={};for(const [i,name] of ['development-v4','holdout-v4'].entries()){
const text='# Fresh disjoint SE bank sample; SHA256(se-v4-fresh:<givens>), alternating per score\n'+sets[i].map(p=>`${p.givens} ${(p.score/10).toFixed(1)}`).join('\n')+'\n';
writeFileSync(`calibration/${name}.txt`,text);hashes[name]=createHash('sha256').update(text).digest('hex');}
writeFileSync('calibration/frozen-v4-samples.json',JSON.stringify({bankCommit:'d8c8ebaee0c08c412cfba96af1923dfa61c83317',hashes,criteria:{noDeductionErrors:true,noAlignedCategoryRegressionAgainstV3:true,generatedTargetAgreement:0.99,physicalIPhonePending:true},sampleSizes:sets.map(s=>s.length)},null,2)+'\n');
console.log(sets.map(s=>s.length));
