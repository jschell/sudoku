import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {attachThrottle,rendererProcesses} from '../tools/synthetic-throttle.mjs';
const state=pid=>{const s=readFileSync(`/proc/${pid}/stat`,'utf8');return s.slice(s.lastIndexOf(')')+2).split(' ');};
const until=async fn=>{const end=Date.now()+3000;while(Date.now()<end){if(fn())return;await new Promise(r=>setTimeout(r,5));}throw Error('state did not arrive');};
test('process throttler limits signals to owned renderers and resumes them on cleanup',{skip:process.platform!=='linux'},async()=>{
  const root=spawn(process.execPath,['-e',`const{spawn}=require('node:child_process');const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)','--','--type=renderer'],{stdio:'ignore'});console.log(child.pid);setInterval(()=>{},1000);`],{stdio:['ignore','pipe','inherit']});
  const unrelated=spawn(process.execPath,['-e','setInterval(()=>{},1000)','--','--type=renderer'],{stdio:'ignore'});
  let childPid,throttle;
  try{
    childPid=await new Promise((resolve,reject)=>{root.stdout.once('data',b=>resolve(Number(b.toString().trim())));root.once('error',reject);});
    const renderers=rendererProcesses(root.pid,state(root.pid)[19]);
    assert.ok(renderers.some(p=>p.pid===childPid));assert.ok(!renderers.some(p=>p.pid===unrelated.pid));
    const evidence={};throttle=attachThrottle(root.pid,evidence);await throttle.setRate(4);
    await until(()=>state(childPid)[0]==='T');assert.notEqual(state(unrelated.pid)[0],'T');
    throttle.close();throttle=null;await until(()=>state(childPid)[0]!=='T');
    assert.ok(evidence.workerThrottle.cycles>0);assert.equal(evidence.workerThrottle.errors.length,0);
  }finally{throttle?.close();if(childPid)try{process.kill(childPid,'SIGKILL');}catch{};root.kill('SIGKILL');unrelated.kill('SIGKILL');}
});
