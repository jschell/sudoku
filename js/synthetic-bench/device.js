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
    capabilities:{
      worker:typeof Worker==='function',webAssembly:typeof WebAssembly==='object'&&typeof WebAssembly.instantiate==='function',
      webCrypto:Boolean(globalThis.crypto?.subtle),monotonicClock:typeof performance?.now==='function',
      webGPUExposed:Boolean(navigator.gpu),serviceWorker:'serviceWorker' in navigator,
      coarsePointer:matchMedia('(pointer: coarse)').matches,hover:matchMedia('(hover: hover)').matches,
    },
  };
}
// Parse only the information the browser reports. Display dimensions can suggest
// compatibility, but never identify one exact iPhone generation.
export function detectDevice(observed) {
  const ua = observed.userAgent ?? '';
  const definitions = [
    ['Edge', /(?:EdgiOS|EdgA|Edg)\/([\d.]+)/],
    ['Chrome', /(?:CriOS|Chrome)\/([\d.]+)/],
    ['Firefox', /(?:FxiOS|Firefox)\/([\d.]+)/],
    ['Opera', /(?:OPiOS|OPR)\/([\d.]+)/],
    ['Safari', /Version\/([\d.]+).*Safari\//],
  ];
  let browser = { name: 'Browser', version: null, label: 'Browser version unavailable', source: 'unavailable' };
  // Opera/Edge UAs can also contain Chrome, so prefer their specific tokens.
  const ordered = [definitions[0], definitions[3], definitions[1], definitions[2], definitions[4]];
  for (const [name, pattern] of ordered) {
    const match = pattern.exec(ua);
    if (match) { browser = { name, version: match[1], label: `${name} ${match[1]}`, source: 'user-agent' }; break; }
  }
  if (browser.source === 'unavailable') {
    const brand = observed.userAgentData?.brands?.find(b => /Chromium|Chrome|Edge|Firefox/.test(b.brand));
    if (brand) browser = { name: brand.brand, version: brand.version, label: `${brand.brand} ${brand.version}`, source: 'client-hints' };
  }
  const iphone = /iPhone/.test(ua);
  const ipad = /iPad/.test(ua) || (/Mac/.test(observed.platform ?? '') && observed.maxTouchPoints > 1);
  const ios = iphone || ipad;
  const osToken = /(?:CPU (?:iPhone )?OS|iPhone OS) ([\d_]+)/.exec(ua)?.[1]?.replaceAll('_', '.') ?? null;
  // Safari's Version token is a browser version, not an actual OS version.
  const frozenIOS = ios && (Number.parseInt(browser.version, 10) >= 26 && browser.name === 'Safari' || osToken === '18.6' || osToken === '18.7');
  let os = { family: ios ? (ipad ? 'iPadOS' : 'iOS') : 'OS', version: null, reportedVersion: osToken, source: 'unavailable' };
  if (ios) os = { ...os, version: frozenIOS ? null : osToken, source: frozenIOS ? 'user-agent-version-unreliable' : osToken ? 'user-agent' : 'device-family' };
  else if (/Android/.test(ua)) os = { family: 'Android', version: /Android ([\d.]+)/.exec(ua)?.[1] ?? null, source: 'user-agent' };
  else if (/Windows/.test(ua)) os = { family: 'Windows', version: null, source: 'user-agent-family' };
  else if (/Mac/.test(ua)) os = { family: 'macOS', version: null, source: 'user-agent-family' };
  else if (/Linux/.test(ua)) os = { family: 'Linux', version: null, source: 'user-agent-family' };
  os.label = os.version ? `${os.family} ${os.version}` : `${os.family} (version unavailable)`;
  const family = iphone ? 'iPhone' : ipad ? 'iPad' : /Android/.test(ua) ? 'Android device' : /Windows|Mac|Linux/.test(ua) ? 'Computer' : 'Device';
  const screen = observed.screen;
  const seDisplayCompatible = iphone && screen && Math.min(screen.width, screen.height) === 375 && Math.max(screen.width, screen.height) === 667 && screen.pixelRatio === 2;
  return {
    family, label: `${family} (exact model unavailable)`, browser, os,
    automationReported: observed.webdriver === true, exactModelVerified: false,
    display: screen ? `${screen.width} × ${screen.height}, ${screen.pixelRatio}×` : 'Display unavailable',
    seDisplayCompatible: Boolean(seDisplayCompatible),
    notes: [
      ...(seDisplayCompatible ? ['Display is compatible with SE 2020/2022 and other iPhones; generation cannot be distinguished.'] : []),
      ...(frozenIOS ? ['The browser does not reliably report the actual iOS version.'] : []),
    ],
  };
}
export function assessIdentity(observed,declaration=null,artifact=null,{synthetic=false}={}) {
  const inconsistencies=[],notes=[];
  if(synthetic)return {status:'synthetic',exactModelVerified:false,inconsistencies,notes:['Desktop/browser automation run; no physical-device claim.']};
  if(!declaration){const detected=detectDevice(observed);return {status:detected.family==='Device'?'unknown':'observed',exactModelVerified:false,inconsistencies,notes:[`${detected.family} and ${detected.browser.label} detected; exact model is unavailable.`,...detected.notes]};}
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
