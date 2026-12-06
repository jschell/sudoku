// Partition audited immutable banks into optional downloads; leave old code identities intact.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';import {createHash} from 'node:crypto';
import {validateProfiles} from '../js/challenge.js';
import {parsePack} from '../js/engine/packfile.js';import {difficultyOf} from '../js/difficulty.js';import {selectable,clueCount,validateCatalog} from '../js/library-format.js';
const hash=text=>createHash('sha256').update(text).digest('hex'),read=p=>readFileSync(p,'utf8');mkdirSync('packs',{recursive:true});
const all=[],banks={};for(const version of [1,2,3,4]){
 const url=`puzzles/pack-v${version}.txt`,text=read(url),pack=parsePack(text),ratingsURL=version>=2?`puzzles/se-ratings-v${version}.json`:null,ratingsText=ratingsURL?read(ratingsURL):null,ratings=ratingsText?JSON.parse(ratingsText):null;
 if(ratings&&ratings.packSha256!==hash(text))throw Error('Wrong SE evidence digest');
 banks[version]={version,url,sha256:hash(text),bytes:Buffer.byteLength(text),count:pack.puzzles.length,counts:pack.header.counts,engine:pack.header.engine,...(ratings?{ratingsURL,ratingsSha256:hash(ratingsText),ratingsBytes:Buffer.byteLength(ratingsText)}:{})};
 if(version>=3)for(const p of pack.puzzles){p.seScore=ratings.ratings[p.id];if(selectable(p))all.push(p);}
}
const seen=new Set();for(const p of all){if(seen.has(p.givens))throw Error('Duplicate base puzzle');seen.add(p.givens);}
const starter=[],remaining=[],counts={};
for(let level=1;level<=5;level++){
 const pool=all.filter(p=>difficultyOf(p)===level),picked=[];counts[level]=pool.length;if(pool.length<750)throw Error(`Insufficient level ${level}`);
 if(level===1)pool.sort((a,b)=>clueCount(b)-clueCount(a)||a.effort-b.effort||a.id.localeCompare(b.id));
 else pool.sort((a,b)=>a.seScore-b.seScore||a.effort-b.effort||a.id.localeCompare(b.id));
 if(level===1)picked.push(...pool.slice(0,50));
 else {const scores=[...new Set(pool.map(p=>p.seScore))];for(let n=0;picked.length<50;n++){const candidates=pool.filter(p=>p.seScore===scores[n%scores.length]&&!picked.includes(p));if(candidates.length)picked.push(candidates[0]);}}
 starter.push(...picked);remaining.push(...pool.filter(p=>!picked.includes(p)));
}
const serialize=puzzles=>JSON.stringify({format:1,puzzles:puzzles.map(p=>{const [,v,i]=/^p(\d+)-(\d+)$/.exec(p.id);return[Number(v),Number(i)-1,p.givens,p.stars,p.maxScore,p.effort,p.seScore];})})+'\n';
const starterText=serialize(starter),starterURL='puzzles/starter-v1.json';if(existsSync(starterURL)&&read(starterURL)!==starterText)throw Error('Published starter identity cannot change');writeFileSync(starterURL,starterText);
const descriptor={url:starterURL,sha256:hash(starterText),bytes:Buffer.byteLength(starterText),count:starter.length,ids:starter.map(p=>p.id)},entries=[];
for(let level=1;level<=5;level++)for(const bankVersion of [3,4]){
 const pool=remaining.filter(p=>difficultyOf(p)===level&&p.id.startsWith(`p${bankVersion}-`));
 for(let offset=0;offset<pool.length;offset+=250){const rows=pool.slice(offset,offset+250),text=serialize(rows),sha256=hash(text),id=`b${bankVersion}-l${level}-${String(offset/250+1).padStart(3,'0')}`,url=`packs/${id}-${sha256.slice(0,12)}.json`;
  writeFileSync(url,text);entries.push({id,bankVersion,level,url,sha256,bytes:Buffer.byteLength(text),count:rows.length,indices:rows.map(p=>Number(p.id.split('-')[1])-1)});
 }
}
// Keep appended challenge-only chunks separate from the immutable general pool.
if(existsSync('packs/catalog.json'))for(const e of JSON.parse(read('packs/catalog.json')).entries.filter(e=>e.challengeOnly)){entries.push(e);counts[e.level]+=e.count;}
const profileText=read('puzzles/challenge-v1.json'),profiles=validateProfiles(JSON.parse(profileText));
for(const p of all)if(!profiles.profiles[p.id])throw Error('Missing challenge profile '+p.id);
const profileHash=hash(profileText),profileURL=`packs/challenge-${profileHash.slice(0,12)}.json`;writeFileSync(profileURL,profileText);
const challenge={url:profileURL,sha256:profileHash,bytes:Buffer.byteLength(profileText)};
const catalog={challenge,format:1,revision:'2026-12-06',bankVersion:4,policy:{easyMinGivens:36,challengingEasyMinGivens:32},starter:descriptor,banks,counts,entries};
if(existsSync('packs/catalog.json'))validateCatalog(catalog,JSON.parse(read('packs/catalog.json')));
writeFileSync('packs/catalog.json',JSON.stringify(catalog)+'\n');if(!existsSync('puzzles/library-bootstrap-v1.json'))writeFileSync('puzzles/library-bootstrap-v1.json',JSON.stringify(catalog)+'\n');else validateCatalog(catalog,JSON.parse(read('puzzles/library-bootstrap-v1.json')));
console.log({starter:starter.length,optionalPuzzles:remaining.length,chunks:entries.length,counts,starterBytes:descriptor.bytes});
