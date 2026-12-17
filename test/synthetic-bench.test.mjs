import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assessIdentity,parseCrashArtifact,detectDevice} from '../js/synthetic-bench/device.js';
import {MODES,buildTasks,suiteSize,makeProfiles,referenceFactors,deviceFactors,verifySlowdown,summarize} from '../js/synthetic-bench/core.js';
import {PROBE_WASM,mixJS,probe} from '../js/synthetic-bench/probe.js';
import {gradeImport} from '../js/gen-protocol.js';
import {countSolutions} from '../js/engine/uniqueness.js';
const corpus=JSON.parse(readFileSync(new URL('../js/synthetic-bench/corpus.json',import.meta.url)));
const corpusHash=createHash('sha256').update(readFileSync(new URL('../js/synthetic-bench/corpus.json',import.meta.url))).digest('hex');
const fakeProbe={version:'mix32-v1',iterations:8000000,js:{medianMs:10,checksum:7},wasm:{medianMs:5,checksum:7}};
const syntheticCalibration=scale=>({page:{js:{medianMs:10*scale},wasm:{medianMs:5*scale}},worker:{js:{medianMs:10*scale},wasm:{medianMs:5*scale}}});
test('Wasm probe executes the same defined integer work, including signed overflow',async()=>{
  const {instance}=await WebAssembly.instantiate(PROBE_WASM);
  for(const n of [0,1,17,10000])for(const seed of [0,1,-1,123456789])assert.equal(instance.exports.mix(n,seed),mixJS(n,seed));
  const result=await probe({repeats:3,iterations:1000});assert.equal(result.js.checksum,result.wasm.checksum);assert.equal(result.js.samplesMs.length,3);
});
test('corpus remains exact against engine 4 and includes invalid/multiple/stuck cases',()=>{
  const statuses=new Set();
  for(const f of corpus.cases){
    const n=countSolutions(Uint8Array.from(f.givens,c=>c==='.'?0:Number(c)),2);assert.equal(n,f.expectedCount,f.id);assert.equal(countSolutions(Uint8Array.from(f.givens,c=>c==='.'?0:Number(c)),1),Math.min(1,f.expectedCount));
    const g=gradeImport(f.givens);statuses.add(g.status);
    assert.deepEqual({status:g.status,reason:g.reason??null,maxScore:g.maxScore??null,stars:g.stars??null,effort:g.effort??null},f.expectedGrade,f.id);
  }
  assert.ok(statuses.has('invalid'));assert.ok(statuses.has('stuck'));assert.ok(corpus.cases.some(f=>f.expectedCount===2));
});
test('full workload freezes 50 distinct seeds for each level and symmetry',()=>{
  const tasks=buildTasks(corpus,'full'),generated=tasks.filter(t=>t.kind==='generate');
  assert.equal(generated.length,200);assert.equal(new Set(generated.map(t=>t.seed)).size,200);
  for(const level of [4,5])for(const symmetry of ['rot180','none'])assert.equal(generated.filter(t=>t.level===level&&t.symmetry===symmetry).length,50);
  assert.equal(tasks.filter(t=>t.kind==='grade').length,corpus.cases.length*30);assert.deepEqual(buildTasks(corpus,'full'),tasks);
  assert.equal(tasks.filter(t=>t.kind==='count').length,corpus.cases.length*30*2);assert.equal(MODES.full.coldStarts,10);assert.throws(()=>buildTasks(corpus,'bad'));
});
test('stress labels do not imply an SE calibration; below-host estimates are clamped explicitly',()=>{
  assert.ok(makeProfiles().every(p=>p.kind==='uncalibrated-stress'));
  const p=makeProfiles({js:.5,wasm:3})[0];assert.equal(p.rate,1);assert.equal(p.clamped,true);assert.equal(p.factors.wasm,3);
  assert.throws(()=>makeProfiles({js:Infinity,wasm:1}));
});
test('worker-only failure invalidates slowdown even when page throttling works',()=>{
  const a=syntheticCalibration(1),b=syntheticCalibration(4);assert.ok(verifySlowdown(a,b,4).pass);
  b.worker.js.medianMs=10;assert.equal(verifySlowdown(a,b,4).pass,false);
  b.worker.js.medianMs=NaN;assert.equal(verifySlowdown(a,b,4).pass,false);
});
test('compatible published reference pairs require provenance and retain separate backend factors',()=>{
  const evidence={format:1,hostBinding:{cpu:'test-cpu',chromium:'test-version',platform:'test-platform'},target:{id:'iphone-se-2022',os:'iOS test',browser:'Safari test'}};
  for(const backend of ['js','wasm'])evidence[backend]={benchmark:'test-only',version:'1',subtest:backend,better:'higher',host:{score:100,source:'https://example.org/host',measuredAt:'2026-12-16',device:'test-host',os:'test',browser:'test'},target:{score:backend==='js'?50:25,source:'https://example.org/target',measuredAt:'2026-12-16',device:'iphone-se-2022',os:'iOS test',browser:'Safari test'}};
  assert.deepEqual(referenceFactors(evidence),{js:2,wasm:4});assert.throws(()=>referenceFactors(evidence,{cpu:'other'}));
  evidence.js.target.score=0;assert.throws(()=>referenceFactors(evidence));evidence.js.target.score=50;
  evidence.wasm.version='';assert.throws(()=>referenceFactors(evidence));
});
test('device calibration refuses mismatched corpus/probe and absent target metadata',()=>{
  const d={format:1,kind:'physical-device',deviceIdentity:{status:'declared'},target:{id:'iphone-se-2022',os:'iOS test',browser:'Safari test'},corpusSha256:corpusHash,calibration:{worker:structuredClone(fakeProbe)}};
  d.calibration.worker.js.medianMs=20;assert.deepEqual(deviceFactors(d,fakeProbe,corpusHash),{js:2,wasm:1});
  assert.throws(()=>deviceFactors(d,fakeProbe,'different'));
  d.calibration.worker.wasm.checksum=0;assert.throws(()=>deviceFactors(d,fakeProbe,corpusHash));
});
test('summaries preserve failures and distinguish successful-only timings',()=>{
  const [s]=summarize([{group:'g',status:'ok',elapsedMs:10},{group:'g',status:'watchdog',elapsedMs:8250},{group:'g',status:'mismatch',elapsedMs:20}]);
  assert.equal(s.trials,3);assert.equal(s.succeeded,1);assert.equal(s.timeouts,1);assert.equal(s.allAttempts.p95Ms,8250);assert.equal(s.successfulOnly.p95Ms,10);
  assert.deepEqual(summarize([]),[]);
});

test('device consistency cannot confuse an emulated iPhone with a verified physical model',()=>{
  const o={userAgent:'iPhone; CPU iPhone OS 18_6 like Mac OS X',webdriver:false,maxTouchPoints:5,screen:{width:375,height:667,pixelRatio:2}};
  const d={id:'iphone-se-2022',os:'iOS 27.2',modelNumber:'A2595'};
  assert.equal(assessIdentity(o,d).status,'declared');assert.equal(assessIdentity(o,d).exactModelVerified,false);
  assert.equal(assessIdentity({...o,webdriver:true},d).status,'inconsistent');
  assert.equal(assessIdentity(o,{...d,modelNumber:'A0000'}).status,'inconsistent');
  assert.equal(assessIdentity(o,d,null,{synthetic:true}).status,'synthetic');
});
test('crash parser excludes private fields and never treats isSimulated as device emulation',()=>{
  const text=JSON.stringify({bug_type:'309',incident_id:'secret'})+'\n'+JSON.stringify({modelCode:'iPhone14,6',osVersion:{train:'iPhone OS 27.2',build:'test'},captureTime:'2026-12-16',isSimulated:true,crashReporterKey:'secret',threads:[{private:'secret'}]});
  const parsed=parseCrashArtifact(text);assert.equal(parsed.deviceModelCode,'iPhone14,6');assert.ok(!JSON.stringify(parsed).includes('secret'));assert.ok(!('isSimulated' in parsed));
  assert.throws(()=>parseCrashArtifact('{}'));assert.throws(()=>parseCrashArtifact('{"bug_type":"999"}\n{}'));
});

test('device detection labels the reported Safari version without inventing a model or frozen iOS version',()=>{
  const d=detectDevice({userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1',screen:{width:375,height:667,pixelRatio:2},maxTouchPoints:5});
  assert.equal(d.family,'iPhone');assert.equal(d.browser.label,'Safari 27.2');assert.equal(d.os.version,null);
  assert.equal(d.os.reportedVersion,'18.7');assert.equal(d.seDisplayCompatible,true);assert.equal(d.exactModelVerified,false);
  assert.equal(assessIdentity({userAgent:'iPhone Version/27.2 Safari/604.1'}).status,'observed');
});
test('browser-specific iOS tokens, desktop-mode iPads, Edge and unknown browsers remain distinct',()=>{
  assert.equal(detectDevice({userAgent:'iPhone OS 18_7 CriOS/143.0.0.0 Mobile Safari/604.1'}).browser.name,'Chrome');
  const ipad=detectDevice({userAgent:'Macintosh Version/27.2 Safari/605.1',platform:'MacIntel',maxTouchPoints:5});
  assert.equal(ipad.family,'iPad');assert.equal(ipad.os.family,'iPadOS');assert.equal(ipad.os.version,null);
  assert.equal(detectDevice({userAgent:'Windows Chrome/143.0 Safari/537.36 Edg/143.0'}).browser.name,'Edge');
  assert.equal(detectDevice({userAgent:'Linux Android 16 Chrome/143.0 Safari/537.36'}).os.version,'16');
  assert.equal(detectDevice({userAgent:''}).browser.version,null);
});
test('progress totals include warmups and retain the frozen measured task counts',()=>{
  assert.deepEqual(suiteSize(corpus,'quick'),{measured:114,warmups:36,total:150});
  assert.deepEqual(suiteSize(corpus,'full'),{measured:1290,warmups:36,total:1326});
});
