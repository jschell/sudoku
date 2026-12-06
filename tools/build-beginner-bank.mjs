// Add distinct, denser Easy bases without rewriting published packs or evaluation sets.
// node tools/build-beginner-bank.mjs BANK candidates.json [SE-OUTPUT]
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
import {parsePack,serializePack} from '../js/engine/packfile.js';import {grade} from '../js/engine/grader.js';import {parseSETraces,SE_RELEASE,SE_JAR_SHA256} from './se-audit-lib.mjs';
const [bank,file,auditFile]=process.argv.slice(2),commit='d8c8ebaee0c08c412cfba96af1923dfa61c83317';
if(execFileSync('git',['-C',bank,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!==commit)throw Error('Use pinned bank');
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),prior=parsePack(read('puzzles/pack-v3.txt')),priorSE=JSON.parse(read('calibration/pack-se-v3.json'));
const eligible=prior.puzzles.filter(p=>priorSE.ratings[p.givens]<15&&p.givens.replace(/\./g,'').length>=36).length,target=Math.max(0,750-eligible);
const excluded=new Set();for(const n of [1,2,3])for(const p of parsePack(read(`puzzles/pack-v${n}.txt`)).puzzles)excluded.add(p.givens);
for(const name of readdirSync('calibration').filter(n=>!n.startsWith('pack-se-v4')&&!n.startsWith('library-'))){const text=read('calibration/'+name);for(const m of text.matchAll(/[.0-9]{81}/g))excluded.add(m[0].replace(/0/g,'.'));}
if(!auditFile){
 const candidates=readFileSync(bank+'/easy.txt','utf8').trim().split('\n').map(line=>{const [,raw,s]=line.trim().split(/\s+/);return{givens:raw.replace(/0/g,'.'),publishedSE:Math.round(Number(s)*10)};}).filter(p=>p.publishedSE<15&&p.givens.replace(/\./g,'').length>=36&&p.givens.replace(/\./g,'').length<=45&&!excluded.has(p.givens));
 candidates.sort((a,b)=>b.givens.replace(/\./g,'').length-a.givens.replace(/\./g,'').length||a.givens.localeCompare(b.givens));
 const selected=[];for(const p of candidates){const g=grade(p.givens);if(g.status!=='solved'||g.maxScore>=15)continue;selected.push({...p,stars:g.stars,maxScore:g.maxScore,effort:g.effort});if(selected.length>=target+30)break;}
 if(selected.length<target)throw Error('Not enough qualifying candidates');writeFileSync(file,JSON.stringify(selected,null,2)+'\n');writeFileSync(file+'.txt',selected.map(p=>p.givens).join('\n')+'\n');console.log({existingEligible:eligible,target,candidates:selected.length});
}else{
 const candidates=JSON.parse(readFileSync(file)),records=parseSETraces(readFileSync(auditFile,'utf8'));if(Object.keys(records).length!==candidates.length)throw Error('Incomplete independent audit');
 const selected=candidates.filter(p=>records[p.givens]?.se<15).slice(0,target);if(selected.length!==target)throw Error('Insufficient independently rated Easy puzzles');
 const text=serializePack({engine:3,packVersion:4,created:'2026-12-06',puzzles:selected}),pack=parsePack(text),packSha256=createHash('sha256').update(text).digest('hex');
 const ratings=Object.fromEntries(pack.puzzles.map(p=>[p.givens,records[p.givens].se]));
 if(existsSync('puzzles/pack-v4.txt')&&read('puzzles/pack-v4.txt')!==text)throw Error('Published bank 4 cannot change identity');writeFileSync('puzzles/pack-v4.txt',text);writeFileSync('calibration/pack-se-v4.json',JSON.stringify({release:SE_RELEASE,jarSha256:SE_JAR_SHA256,options:priorSE.options,packSha256,bankCommit:commit,selection:{minimumGivens:36,existingEligible:eligible,added:target,referenceOverlap:0},ratings},null,2)+'\n');
 writeFileSync('puzzles/se-ratings-v4.json',JSON.stringify({packSha256,release:SE_RELEASE,ratings:Object.fromEntries(pack.puzzles.map(p=>[p.id,ratings[p.givens]]))})+'\n');console.log({added:target,eligibleTotal:eligible+target});
}
