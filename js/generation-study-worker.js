import { studyTrial } from './generation-study.js';
self.onmessage=({data})=>{try{self.postMessage({result:studyTrial(data)});}catch(error){self.postMessage({error:String(error?.message??error)});}};
