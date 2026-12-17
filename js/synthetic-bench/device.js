// Observations are consistency evidence, never hardware attestation.
// A-model mapping: https://support.apple.com/en-us/108044
export const SE2022_MODELS=Object.freeze(['A2595','A2782','A2783','A2784','A2785']);
export function observeEnvironment() {
  return {
    userAgent:navigator.userAgent,platform:navigator.platform,maxTouchPoints:navigator.maxTouchPoints??null,
    hardwareConcurrency:navigator.hardwareConcurrency??null,deviceMemoryGB:navigator.deviceMemory??null,
    userAgentData:navigator.userAgentData?.toJSON?.()??null,webdriver:navigator.webdriver??null,
    screen:{width:screen.width,height:screen.height,availWidth:screen.availWidth,availHeight:screen.availHeight,pixelRatio:devicePixelRatio},
    viewport:{width:innerWidth,height:innerHeight},
    standalone:matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
    secureContext:isSecureContext,
  };
}
export function assessIdentity(observed,declaration=null,artifact=null,{synthetic=false}={}) {
  const inconsistencies=[],notes=[];
  if(synthetic)return {status:'synthetic',exactModelVerified:false,inconsistencies,notes:['Desktop/browser automation run; no physical-device claim.']};
  if(!declaration)return {status:'unknown',exactModelVerified:false,inconsistencies,notes:['No device model declared.']};
  if(observed.webdriver===true)inconsistencies.push('Browser reports automation (webdriver=true).');
  if(!/iPhone/.test(observed.userAgent??''))inconsistencies.push('User agent does not report an iPhone.');
  if(!(observed.maxTouchPoints>0))notes.push('Touch capability unavailable; cannot confirm an iPhone-like browser.');
  if(declaration.modelNumber&&!SE2022_MODELS.includes(declaration.modelNumber.toUpperCase()))inconsistencies.push('Declared A-model number is not an iPhone SE (3rd generation).');
  const screen=observed.screen;
  if(screen&&!(Math.min(screen.width,screen.height)===375&&Math.max(screen.width,screen.height)===667&&screen.pixelRatio===2))notes.push('Display differs from the standard SE 2020/2022 profile; zoom/privacy settings can affect this.');
  if(artifact?.deviceModelCode&&!/^iPhone\d+,\d+$/.test(artifact.deviceModelCode))inconsistencies.push('Artifact model is not an iPhone.');
  // OS versions in Safari 26+ UA strings are frozen: never compare the UA OS token
  // to the declared current iOS release. Artifact OS can come from an older capture.
  if(artifact?.captureTime&&Number.isFinite(Date.parse(artifact.captureTime))&&Date.now()-Date.parse(artifact.captureTime)>30*86400000)notes.push('Artifact is more than 30 days old; it may describe an earlier device/OS state.');
  if(artifact)notes.push('Crash artifact supports a device-family declaration; it is not bound to this run and does not attest the exact SE model.');
  notes.push('Screen size, capabilities, UA and speed cannot uniquely identify an SE generation.');
  return {status:inconsistencies.length?'inconsistent':artifact?'evidence-supported':'declared',exactModelVerified:false,inconsistencies,notes};
}
const safeText=(value,max=100)=>typeof value==='string'&&value.length<=max&&!/[\u0000-\u001f]/.test(value)?value:null;
// Apple .ips crash reports contain a one-line metadata object followed by a
// second JSON report. Parse locally and return ONLY the allowlisted fields.
// https://developer.apple.com/documentation/xcode/interpreting-the-json-format-of-a-crash-report
export function parseCrashArtifact(text) {
  if(typeof text!=='string'||text.length>5*1024*1024)throw Error('Crash artifact must be at most 5 MiB');
  const split=text.indexOf('\n');if(split<0)throw Error('Expected Apple .ips metadata and report JSON');
  let header,body;try{header=JSON.parse(text.slice(0,split));body=JSON.parse(text.slice(split+1));}catch{throw Error('Cannot parse Apple crash-report JSON');}
  if(String(header.bug_type)!=='309'||!safeText(body.modelCode)||!/^iPhone\d+,\d+$/.test(body.modelCode))throw Error('Expected an iPhone bug_type 309 crash report with modelCode');
  return {format:'apple-crash-309',deviceModelCode:body.modelCode,
    osVersion:{train:safeText(body.osVersion?.train),build:safeText(body.osVersion?.build),release:safeText(body.osVersion?.release)},
    captureTime:safeText(body.captureTime)};
}
export async function artifactEvidence(file) {
  if(file.size>5*1024*1024)throw Error('Crash artifact must be at most 5 MiB');
  const bytes=await file.arrayBuffer();
  const safe=parseCrashArtifact(new TextDecoder().decode(bytes));
  const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  return {...safe,sha256,bytes:bytes.byteLength};
}
