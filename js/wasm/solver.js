import {GEO_9x9} from '../engine/shapes.js';
const read=async url=>{
 if(url.protocol==='file:')return new Uint8Array(await(await import('node:fs/promises')).readFile(url));
 const r=await fetch(url);if(!r.ok)throw Error(`Wasm asset unavailable: ${r.status}`);return new Uint8Array(await r.arrayBuffer());
};
const digest=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
function geometry(geo){
 if(geo===GEO_9x9)return;
 if(!geo||geo.size!==9||geo.cellCount!==81||geo.all!==511||geo.unitCount!==27||geo.shape?.regions!=null||geo.shape?.boxRows!==3||geo.shape?.boxCols!==3)throw RangeError('Experimental Wasm supports standard 9x9 geometry only');
 for(const key of ['UNITS','PEERS','CELL_UNITS'])if(!Array.isArray(geo[key])||geo[key].length!==GEO_9x9[key].length||geo[key].some((row,i)=>!row||row.length!==GEO_9x9[key][i].length||Array.from(row).some((v,j)=>v!==GEO_9x9[key][i][j])))throw RangeError('Invalid standard 9x9 geometry');
}
export async function createWasmSolver({bytes,profile=false}={}){
 const started=profile?performance.now():0,initializationProfile=profile?{}:null;
 const timed=async(name,operation)=>{
  if(!profile)return operation();
  const start=performance.now();
  try{return await operation();}finally{initializationProfile[name]=performance.now()-start;}
 };
 const manifest=await timed('manifestLoadMs',async()=>JSON.parse(new TextDecoder().decode(await read(new URL('./sudoku-core-v1.json',import.meta.url)))));
 bytes=await timed('binaryLoadMs',()=>bytes??read(new URL('./sudoku-core-v1.wasm',import.meta.url)));
 if(!(bytes instanceof Uint8Array))throw TypeError('Wasm bytes must be Uint8Array');
 const binarySha256=await timed('hashMs',()=>digest(bytes));
 if(binarySha256!==manifest.binarySha256||bytes.length!==manifest.bytes)throw Error('Wasm binary identity mismatch');
 const module=await timed('compileMs',()=>WebAssembly.compile(bytes));
 if(WebAssembly.Module.imports(module).length)throw Error('Unexpected Wasm host imports');
 const instance=await timed('instantiateMs',()=>WebAssembly.instantiate(module)),e=instance.exports;
 if(e.abi_version?.()!==1||!(e.memory instanceof WebAssembly.Memory)||e.memory.buffer.byteLength!==manifest.memoryBytes)throw Error('Unsupported Wasm ABI or memory');
 const input=new Uint8Array(e.memory.buffer,e.input_ptr(),81),output=new Uint8Array(e.memory.buffer,e.solution_ptr(),81);
 function countSolutions(values,limit=2,geo=GEO_9x9){
  geometry(geo);
  if(!(values instanceof Uint8Array)||values.length!==81)throw TypeError('givens must be Uint8Array(81)');
  if(!Number.isInteger(limit)||limit<1||limit>100)throw RangeError('Experimental solution limit must be integer 1..100');
  for(let i=0;i<81;i++)if(values[i]>9)throw RangeError(`givens[${i}] outside 0..9`);
  input.set(values);const n=e.count_solutions(limit);if(n<0||n>limit)throw Error('Invalid Wasm solution count');return n;
 }
 if(profile){
  const measured=Object.values(initializationProfile).reduce((n,v)=>n+v,0);
  initializationProfile.totalMs=performance.now()-started;
  initializationProfile.unattributedMs=Math.max(0,initializationProfile.totalMs-measured);
  Object.freeze(initializationProfile);
 }
 return {countSolutions,solve(values,geo=GEO_9x9){return countSolutions(values,1,geo)?output.slice():null;},metadata:Object.freeze({backend:'wasm-uniqueness-v1',abiVersion:1,binarySha256,bytes:bytes.length,memoryBytes:e.memory.buffer.byteLength,...(profile?{initializationProfile}:{})})};
}
