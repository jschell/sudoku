// Linux process duty cycling: freeze only this benchmark browser's renderer
// processes, including all worker threads. Node/Playwright/browser control stays live.
// CDP's page CPU override does not cover workers in current Chromium.
import {readdirSync,readFileSync} from 'node:fs';
function stat(pid) {
  try{const s=readFileSync(`/proc/${pid}/stat`,'utf8'),fields=s.slice(s.lastIndexOf(')')+2).split(' ');return {pid,ppid:Number(fields[1]),start:fields[19],state:fields[0]};}catch{return null;}
}
export function rendererProcesses(rootPid,rootStart) {
  const root=stat(rootPid);if(!root||root.start!==rootStart)throw Error('benchmark browser owner process is gone');
  const processes=readdirSync('/proc').filter(p=>/^\d+$/.test(p)).map(p=>stat(Number(p))).filter(Boolean);
  const descendants=new Set([rootPid]);
  for(let changed=true;changed;){changed=false;for(const p of processes)if(descendants.has(p.ppid)&&!descendants.has(p.pid)){descendants.add(p.pid);changed=true;}}
  return processes.filter(p=>{
    if(p.pid===rootPid||!descendants.has(p.pid))return false;
    try{return readFileSync(`/proc/${p.pid}/cmdline`,'utf8').split('\0').includes('--type=renderer');}catch{return false;}
  });
}
export function attachThrottle(rootPid,evidence,{listRenderers=null}={}) {
  if(process.platform!=='linux')throw Error('Synthetic worker throttling requires Linux; use the GitHub Actions benchmark or run the device page directly');
  const root=stat(rootPid);if(!root)throw Error('missing benchmark browser PID');
  let timer=null,rate=1,closed=false,epoch=0;
  const tracked=new Map(),periodMs=20;
  evidence.workerThrottle={method:'Linux renderer process SIGSTOP/SIGCONT duty cycle',discovery:listRenderers?'CDP SystemInfo for the launched browser':'owned process tree',periodMs,ownerPid:rootPid,renderers:[],rates:[],cycles:0,errors:[]};
  const info=evidence.workerThrottle;
  function signal(p,kind){
    if(stat(p.pid)?.start!==p.start)return; // Never signal a reused PID.
    try{process.kill(p.pid,kind);}catch(error){if(error.code!=='ESRCH')throw error;}
  }
  function resume(){for(const p of tracked.values())signal(p,'SIGCONT');}
  async function discover(){
    if(stat(rootPid)?.start!==root.start)throw Error('benchmark browser owner process is gone');
    const processes=listRenderers?(await listRenderers()).map(pid=>stat(pid)).filter(Boolean):rendererProcesses(rootPid,root.start);
    if(!processes.length)throw Error('no renderer processes discovered for benchmark browser');
    for(const p of processes){
      const key=`${p.pid}:${p.start}`;
      if(!tracked.has(key)){tracked.set(key,p);info.renderers.push({pid:p.pid,start:p.start});}
    }
  }
  function active(generation){
    if(closed||rate===1||generation!==epoch)return;
    try{resume();timer=setTimeout(()=>pause(generation),Math.max(1,periodMs/rate));}
    catch(error){fail(error);}
  }
  function fail(error){info.errors.push(String(error?.message??error));rate=1;try{resume();}catch{};}
  async function pause(generation){
    if(closed||rate===1||generation!==epoch)return;
    try{
      // Pause known renderers before discovery overhead. New same-browser renderers
      // are discovered and stopped every cycle, never by a global process-name match.
      for(const p of tracked.values())signal(p,'SIGSTOP');
      await discover();
      if(closed||rate===1||generation!==epoch)return;
      for(const p of tracked.values())signal(p,'SIGSTOP');
      info.cycles++;timer=setTimeout(()=>active(generation),periodMs-Math.max(1,periodMs/rate));
    }catch(error){fail(error);}
  }
  return {
    async setRate(next){
      if(closed||!Number.isFinite(next)||next<1||next>20)throw Error('invalid or closed throttle');
      const generation=++epoch;clearTimeout(timer);resume();rate=next;info.rates.push({rate,date:new Date().toISOString()});
      if(info.errors.length)throw Error('renderer throttle failed; see report');
      if(rate>1){await discover();active(generation);}
    },
    close(){closed=true;epoch++;clearTimeout(timer);rate=1;resume();},
  };
}
