import {runHintRequest} from './hints.js';
self.onmessage=event=>{
 const request=event.data;
 try{self.postMessage({...runHintRequest(request),requestId:request.requestId});}
 catch{self.postMessage({version:1,revision:request?.revision,requestId:request?.requestId,status:'unavailable',message:'This position could not be checked.'});}
};
