import {DIAGNOSTIC_VERSION,DIAGNOSTIC_BUILD,BUNDLED_KERNEL} from './release.js';
const normalized=id=>/^[a-f0-9]{12}$/.test(id??'')?id:'development';
const kernelLabel=k=>k?`ABI ${k.abiVersion} · ${k.bytes.toLocaleString('en-US')} bytes · SHA-256 ${k.binarySha256}`:'Unavailable in this development build';
export function mountReleaseView({usesKernel=true}={}){
 const $=id=>document.getElementById(id);
 const fields=[['Release','diagnostic-version'],['Build','diagnostic-build'],['Bundled Wasm kernel','kernel-version'],['Loaded Wasm kernel','loaded-kernel'],['Offline cache build','cache-version']];
 const required=[...fields.map(([,id])=>id),'check-release','release-consistency','release-status'];
 const missingMarkup=required.some(id=>!$(id));
 // A newer script can meet an older cached HTML shell. Restore the identity
 // panel so it can explain the mismatch instead of failing benchmark startup.
 if(missingMarkup){
  $('release-heading')?.closest('section')?.remove();
  const panel=document.createElement('section'),title=document.createElement('h2'),list=document.createElement('dl');
  title.id='release-heading';title.textContent='Diagnostics version';panel.append(title,list);
  for(const [label,id] of fields){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.id=id;list.append(dt,dd);}
  for(const id of ['release-consistency','release-status']){const p=document.createElement('p');p.id=id;p.setAttribute('role','status');panel.append(p);}
  const check=document.createElement('button');check.type='button';check.id='check-release';check.textContent='Check for updates';
  const link=document.createElement('a');link.href='./';link.textContent='Open Sudoku to apply updates';panel.append(check,document.createTextNode(' '),link);
  document.querySelector('h1').after(panel);
 }
 const button=$('check-release');
 const state={version:DIAGNOSTIC_VERSION,buildId:normalized(DIAGNOSTIC_BUILD),pageBuildId:missingMarkup?'unversioned':normalized($('diagnostic-build').dataset.build),
  bundledKernel:BUNDLED_KERNEL,loadedKernel:null,cache:{status:'not-controlled',version:null},update:{status:'not-checked',checkedAt:null,serverBuildId:null}};
 let running=false,pending=null;
 function render(){
  $('diagnostic-version').textContent=`Diagnostics ${state.version}`;
  $('diagnostic-build').textContent=state.buildId;
  $('kernel-version').textContent=kernelLabel(state.bundledKernel);
  $('loaded-kernel').textContent=!usesKernel?'Not used by this JavaScript-only study.':state.loadedKernel?kernelLabel(state.loadedKernel):'Not loaded; verified when the Wasm comparison runs.';
  $('cache-version').textContent=state.cache.version??(state.cache.status==='not-controlled'?'No service worker controls this page.':'Cache version unavailable.');
  const mixed=state.cache.status==='controller-changed'||state.pageBuildId!==state.buildId||(state.cache.version&&state.cache.version!==state.buildId)||
   (state.loadedKernel&&state.bundledKernel&&state.loadedKernel.binarySha256!==state.bundledKernel.binarySha256);
  state.identityConsistent=!mixed;
  $('release-consistency').textContent=mixed?'Page, script, cache or loaded kernel versions differ. Open Sudoku, apply its update, then reopen diagnostics.':'';
  const labels={checking:'Checking deployed build…',current:'This build matches the deployed release.','different-build':'A different build is deployed. Open Sudoku, apply its update, then reopen diagnostics.',offline:'Offline — deployed build could not be checked.',unavailable:'Deployed build could not be checked. You can still run tests.','not-checked':'Deployed build has not been checked.','paused':'Update check paused for measurements.'};
  $('release-status').textContent=labels[state.update.status]??labels.unavailable;
  button.disabled=running||state.update.status==='checking';
 }
 async function cacheVersion(signal){
  const sw=navigator.serviceWorker,target=sw?.controller;
  if(!target){state.cache={status:'not-controlled',version:null};render();return;}
  await new Promise(resolve=>{
   let timer;
   const finish=version=>{clearTimeout(timer);sw.removeEventListener('message',message);signal.removeEventListener('abort',cancel);state.cache={status:version?'observed':'unavailable',version};resolve();};
   const message=event=>{if(event.source===target&&event.data?.type==='version'&&/^[a-f0-9]{12}$/.test(event.data.version??''))finish(event.data.version);};
   const cancel=()=>finish(null);
   sw.addEventListener('message',message);signal.addEventListener('abort',cancel,{once:true});
   timer=setTimeout(cancel,750);try{target.postMessage({type:'version'});}catch{cancel();}
  });
  render();
 }
 async function check(){
  if(running)return;
  pending?.abort();const request=new AbortController();pending=request;
  state.update={status:'checking',checkedAt:new Date().toISOString(),serverBuildId:null};render();
  const timeout=setTimeout(()=>request.abort(),2000);
  const cache=cacheVersion(request.signal);
  try{
   // Existing service workers explicitly bypass their cache for no-store requests.
   const response=await fetch(new URL('../../release.json',import.meta.url),{cache:'no-store',signal:request.signal});
   if(!response.ok)throw Error('release unavailable');
   const release=await response.json(),id=release.diagnostics?.buildId;
   if(release.format!==1||!/^[a-f0-9]{12}$/.test(id??''))throw Error('invalid release identity');
   if(pending===request)state.update={status:id===state.buildId?'current':'different-build',checkedAt:new Date().toISOString(),serverBuildId:id};
  }catch{
   if(pending===request)state.update={status:running?'paused':navigator.onLine===false?'offline':'unavailable',checkedAt:new Date().toISOString(),serverBuildId:null};
  }finally{clearTimeout(timeout);await cache;if(pending===request){pending=null;render();}}
 }
 button.onclick=()=>{void check();};
 navigator.serviceWorker?.addEventListener('controllerchange',()=>{
  state.cache={status:'controller-changed',version:null};render();if(!running)void check();
 });
 render();void check();
 return {
  snapshot:()=>JSON.parse(JSON.stringify(state)),
  pause(){running=true;pending?.abort();render();},
  resume(){running=false;render();},
  observeRows(rows){
   let metadata=null;
   for(let i=rows.length-1;i>=0;i--){const candidate=rows[i].backendMetadata??rows[i].result?.metadata;if(candidate?.binarySha256){metadata=candidate;break;}}
   if(metadata)state.loadedKernel={abiVersion:metadata.abiVersion,bytes:metadata.bytes,binarySha256:metadata.binarySha256};
   render();
  },
 };
}
