import {test} from 'node:test';import assert from 'node:assert/strict';import {TabLock} from '../js/lock.js';
test('initial lock acquisition settles on rejected and synchronous API failures without allowing writes',async()=>{
 const nav=Object.getOwnPropertyDescriptor(globalThis,'navigator'),channel=globalThis.BroadcastChannel;
 try{globalThis.BroadcastChannel=undefined;
  for(const request of [()=>Promise.reject(Error('rejected')),()=>{throw Error('thrown');}]){
   Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request}}});
   const lock=new TabLock({});assert.equal(await lock.acquire(),'error');assert.equal(lock.held,false);
  }
 }finally{if(nav)Object.defineProperty(globalThis,'navigator',nav);else delete globalThis.navigator;globalThis.BroadcastChannel=channel;}
});
