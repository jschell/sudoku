#!/usr/bin/env node
// Developer-only grading study. Output parity is checked outside timed sections.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {cpus} from 'node:os';
import {isDeepStrictEqual} from 'node:util';
import {grade} from '../js/engine-v4/grader.js';
import {gradeWithSharedGraphs,gradeWithScratchTraversal} from '../js/experimental/shared-graph-grader.js';
import {createGradingProfile} from '../js/experimental/profile.js';
import {timings} from '../js/synthetic-bench/core.js';
const args=process.argv.slice(2),option=(name,fallback)=>args.find(x=>x.startsWith(`--${name}=`))?.slice(name.length+3)??fallback;
for(const arg of args)if(!/^--(?:repeats|sample|candidate|out)=/.test(arg))throw Error(`Unknown option: ${arg}`);
const repeats=Number(option('repeats',3)),sample=option('sample','development'),candidate=option('candidate','sets');
if(!Number.isInteger(repeats)||repeats<1||repeats>30||!['corpus','development'].includes(sample)||!['sets','scratch','all'].includes(candidate))throw Error('Use --repeats=1..30 --sample=corpus|development --candidate=sets|scratch|all [--out=new-file.json]');
const root=new URL('../',import.meta.url),corpus=JSON.parse(await readFile(new URL('js/synthetic-bench/corpus.json',root)));
const fixtures=corpus.cases.map(f=>({id:f.id,givens:f.givens}));
if(sample==='development'){
 const seen=new Set();for(const line of (await readFile(new URL('calibration/development-v4.txt',root),'utf8')).split('\n')){
  if(!line||line.startsWith('#'))continue;const [givens,score]=line.trim().split(/\s+/);if(seen.has(score))continue;seen.add(score);fixtures.push({id:`development:${score}`,givens});
 }
}
const hash=bytes=>createHash('sha256').update(bytes).digest('hex'),files={},seen=new Set();
async function visit(url){
 if(seen.has(url.href))return;seen.add(url.href);const bytes=await readFile(url);files[url.href.slice(root.href.length)]={sha256:hash(bytes),bytes:bytes.length};
 if(url.pathname.endsWith('.js')||url.pathname.endsWith('.mjs'))for(const m of bytes.toString().matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]+)['"]/g))await visit(new URL(m[1],url));
}
await visit(new URL(import.meta.url));await visit(new URL('js/synthetic-bench/corpus.json',root));if(sample==='development')await visit(new URL('calibration/development-v4.txt',root));
const report={format:1,kind:'node-grading-graph-study',date:new Date().toISOString(),sample,repeats,candidate,
 host:{node:process.version,platform:process.platform,arch:process.arch,cpu:cpus()[0]?.model??null},
 policy:{verifyUnique:true,order:candidate==='all'?'six-permutation cycle over fixture/repeat positions':'alternates by fixture and repeat',warmup:'both implementations on each fixture before measured repeats',timing:'uninstrumented grading only; parity and hashing outside timing',profile:'separate post-timing diagnostic; graph construction is nested inside strong-link search'},
 files,fixtureSha256:hash(JSON.stringify(fixtures)),fixtures:fixtures.map(f=>({id:f.id,givensSha256:hash(f.givens)})),rows:[],attribution:[],complete:false,
 limitations:'Developer wall-time sample, not phone generation/adoption evidence. Development score-band representatives are not an untouched holdout. Production grader and generated codes unchanged.'};
const implementations={reference:grade,...(candidate!=='scratch'?{'shared-graphs':gradeWithSharedGraphs}:{}),...(candidate!=='sets'?{scratch:gradeWithScratchTraversal}:{})},expected=new Map();
const names=Object.keys(implementations),permutations=names.length===3?[
 ['reference','shared-graphs','scratch'],['shared-graphs','scratch','reference'],['scratch','reference','shared-graphs'],
 ['reference','scratch','shared-graphs'],['scratch','shared-graphs','reference'],['shared-graphs','reference','scratch'],
]:[names,[...names].reverse()];
const orderAt=index=>permutations[index%permutations.length];
const cohort=result=>result.status==='solved'?(result.stars>=4?'hard-solved':'lower-solved'):result.status;
for(const [i,f] of fixtures.entries()){
 const results={};for(const name of orderAt(i))results[name]=implementations[name](f.givens,undefined,undefined,{verifyUnique:true});
 for(const name of names)if(!isDeepStrictEqual(results.reference,results[name]))throw Error(`Warmup trace mismatch: ${f.id}/${name}`);expected.set(f.id,results.reference);
}
for(let repeat=0;repeat<repeats;repeat++)for(const [i,f] of fixtures.entries()){
 const order=orderAt(names.length===3?repeat*fixtures.length+i:repeat+i);
 for(const [position,implementation] of order.entries()){
  const start=performance.now(),result=implementations[implementation](f.givens,undefined,undefined,{verifyUnique:true}),elapsedMs=performance.now()-start;
  if(!isDeepStrictEqual(result,expected.get(f.id)))throw Error(`Measured trace mismatch: ${f.id}/${repeat}/${implementation}`);
  report.rows.push({fixture:f.id,repeat,implementation,position,elapsedMs,status:result.status,cohort:cohort(expected.get(f.id)),traceSha256:hash(JSON.stringify(result))});
 }
}
for(const f of fixtures){
 const profiles={};for(const mode of ['rebuilt','shared',...(candidate!=='sets'?['scratch']:[])]){
  const profile=createGradingProfile(),result=gradeWithSharedGraphs(f.givens,undefined,undefined,{verifyUnique:true,reuseGraphs:mode!=='rebuilt',traversal:mode==='scratch'?'scratch':'sets',profile});
  if(!isDeepStrictEqual(result,expected.get(f.id)))throw Error(`Profile trace mismatch: ${f.id}`);
  profiles[mode]=profile;
 }
 report.attribution.push({fixture:f.id,...profiles});
}
const stats=rows=>({...timings(rows.map(r=>r.elapsedMs)),totalMs:rows.reduce((n,r)=>n+r.elapsedMs,0)});
report.summary=names.map(implementation=>({implementation,...stats(report.rows.filter(r=>r.implementation===implementation))}));
report.fixtureSummary=fixtures.flatMap(f=>names.map(implementation=>({fixture:f.id,implementation,cohort:cohort(expected.get(f.id)),...stats(report.rows.filter(r=>r.fixture===f.id&&r.implementation===implementation))})));
report.cohortSummary=[...new Set(report.rows.map(r=>r.cohort))].flatMap(cohort=>names.map(implementation=>({cohort,implementation,...stats(report.rows.filter(r=>r.cohort===cohort&&r.implementation===implementation))})));
report.pairs=[];report.traversalPairs=[];
const pair=(rows,baseline,candidate)=>{const a=rows.find(r=>r.implementation===baseline),b=rows.find(r=>r.implementation===candidate);return {fixture:a.fixture,repeat:a.repeat,cohort:a.cohort,baseline,candidate,savedMs:a.elapsedMs-b.elapsedMs,improvementPercent:a.elapsedMs>0?100*(a.elapsedMs-b.elapsedMs)/a.elapsedMs:null};};
for(let repeat=0;repeat<repeats;repeat++)for(const f of fixtures){
 const rows=report.rows.filter(r=>r.repeat===repeat&&r.fixture===f.id);
 for(const name of names.filter(n=>n!=='reference'))report.pairs.push(pair(rows,'reference',name));
 if(candidate==='all')report.traversalPairs.push(pair(rows,'shared-graphs','scratch'));
}
report.complete=true;const json=JSON.stringify(report,null,2)+'\n',out=option('out',null);if(out)await writeFile(out,json,{flag:'wx'});else process.stdout.write(json);
