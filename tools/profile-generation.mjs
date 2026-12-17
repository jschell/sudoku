// Diagnostic phase attribution, separate from the uninstrumented paired benchmark.
// Fixed attempts preserve work accounting; measured phase times include observer overhead.
import {createGenerationBackend} from '../js/experimental/generator.js';
const rows=[];
for(const backend of ['js','wasm-uniqueness']){
 const engine=await createGenerationBackend({backend});
 for(const level of [4,5])for(const symmetry of ['rot180','none']){
  const seed=`synthetic-se-v1:${symmetry}:${level}:0`;
  const result=engine.generateWithStats(level,seed,{symmetry,maxAttempts:3,mutations:3,profile:true});
  const {puzzle,...stats}=result;
  rows.push({backend,metadata:engine.metadata,level,symmetry,seed,...stats,puzzle:puzzle?{id:puzzle.id,stars:puzzle.stars}:null});
 }
}
console.log(JSON.stringify({format:1,scope:'Instrumented fixed-work phase attribution; no device/adoption claim',rows},null,2));
