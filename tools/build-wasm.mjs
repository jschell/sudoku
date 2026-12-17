// Maintainer build; --check needs only Node and checks all committed identities.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url),crate=new URL('wasm/sudoku-core/',root);
const binary=new URL('js/wasm/sudoku-core-v1.wasm',root),manifest=new URL('js/wasm/sudoku-core-v1.json',root);
const hash=b=>createHash('sha256').update(b).digest('hex');
const sources=['Cargo.toml','Cargo.lock','rust-toolchain.toml','src/lib.rs'];
const verifyBuild=process.argv.includes('--verify-build');
if(!process.argv.includes('--check')){
 const r=spawnSync('cargo',['build','--locked','--release','--target','wasm32-unknown-unknown'],{cwd:fileURLToPath(crate),stdio:'inherit',env:{...process.env,RUSTFLAGS:'-C link-arg=--initial-memory=262144 -C link-arg=--max-memory=262144 -C link-arg=-zstack-size=65536'}});
 if(r.error)throw r.error;if(r.status!==0)process.exit(r.status??1);
 const bytes=await readFile(new URL('target/wasm32-unknown-unknown/release/sudoku_core.wasm',crate));
 if(verifyBuild){
  const expected=await readFile(binary);if(!bytes.equals(expected))throw Error('Rebuilt Wasm differs from checked-in binary');
 }else{
 await mkdir(new URL('js/wasm/',root),{recursive:true});await writeFile(binary,bytes);
 const sourceFiles={};for(const p of sources)sourceFiles[p]=hash(await readFile(new URL(p,crate)));
 await writeFile(manifest,JSON.stringify({format:1,abiVersion:1,toolchain:'rustc 1.85.1',target:'wasm32-unknown-unknown',binary:'sudoku-core-v1.wasm',binarySha256:hash(bytes),bytes:bytes.length,memoryBytes:262144,buildRecipeSha256:hash(await readFile(fileURLToPath(import.meta.url))),sourceFiles},null,2)+'\n');
 }
}
const m=JSON.parse(await readFile(manifest));const bytes=await readFile(binary);
if(hash(await readFile(fileURLToPath(import.meta.url)))!==m.buildRecipeSha256)throw Error('Wasm build recipe identity mismatch');
if(hash(bytes)!==m.binarySha256||bytes.length!==m.bytes)throw Error('Wasm binary identity mismatch');
for(const p of sources)if(hash(await readFile(new URL(p,crate)))!==m.sourceFiles[p])throw Error(`Wasm source identity mismatch: ${p}`);
const mod=new WebAssembly.Module(bytes);if(WebAssembly.Module.imports(mod).length)throw Error('Wasm must have no host imports');
console.log(`Verified Wasm ${bytes.length} bytes ${m.binarySha256}`);
