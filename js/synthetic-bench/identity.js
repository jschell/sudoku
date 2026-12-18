const digest=async bytes=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
export async function sourceIdentity({signal,pairedGeneration=false,onProgress=()=>{},extraPaths=[]}={}) {
  const files={},identityWarnings=[],seen=new Set(),root=new URL('../../',import.meta.url);
  async function visit(url) {
    if(seen.has(url.href))return;seen.add(url.href);
    if(url.origin!==root.origin||!url.href.startsWith(root.href))throw Error('benchmark dependencies must be local');
    const response=await fetch(url,{signal});if(!response.ok)throw Error(`source identity fetch failed: ${url.pathname}`);
    const bytes=await response.arrayBuffer(),path=url.href.slice(root.href.length);
    files[path]={sha256:await digest(bytes),bytes:bytes.byteLength};
    onProgress({files:Object.keys(files).length,path});
    if(url.pathname.endsWith('.js')){
      const source=new TextDecoder().decode(bytes);
      const refs=[...source.matchAll(/(?:from\s*|import\s*\()\s*['"](\.[^'"]+)['"]/g)];
      for(const ref of refs)await visit(new URL(ref[1],url));
    }
  }
  for(const path of ['synthetic-bench.html','js/synthetic-bench/page.js','js/synthetic-bench/client.js','js/synthetic-bench/core.js','js/synthetic-bench/probe.js','js/synthetic-bench/worker.js','js/synthetic-bench/identity.js','js/synthetic-bench/corpus.json'])await visit(new URL(path,root));
  for(const path of extraPaths)await visit(new URL(path,root));
  if(pairedGeneration)for(const path of ['js/wasm/sudoku-core-v1.wasm','js/wasm/sudoku-core-v1.json']) {
    try { await visit(new URL(path,root)); }
    catch(error) { if(signal?.aborted)throw error;identityWarnings.push({path,error:String(error?.message??error)}); }
  }
  const sorted=Object.fromEntries(Object.entries(files).sort(([a],[b])=>a.localeCompare(b)));
  return {files:sorted,...(identityWarnings.length?{identityWarnings}:{}),sourceSha256:await digest(new TextEncoder().encode(JSON.stringify(sorted))),corpusSha256:files['js/synthetic-bench/corpus.json'].sha256,totalSourceBytes:Object.values(files).reduce((n,f)=>n+f.bytes,0)};
}
