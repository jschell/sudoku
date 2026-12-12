export const SESSION_LIMIT=5;
export const SESSION_DATA_VERSION=1;
export const sessionKey=id=>'session:'+id;
export const legacySessionId=state=>'legacy:'+String(state.startedAt??0)+':'+String(state.puzzle?.id??'puzzle');
export const newSessionId=()=>globalThis.crypto?.randomUUID?.()??`game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
export function normaliseActiveTime(raw,fresh=false){return {version:1,prior:fresh||(raw?.version===1&&raw.prior==='known')?'known':'unknown',elapsedMs:Number.isFinite(raw?.elapsedMs)&&raw.elapsedMs>=0?raw.elapsedMs:0,runningSince:null};}
export function formatDuration(ms){const s=Math.floor(Math.max(0,ms)/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?`${h}:${String(m).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`:`${m}:${String(s%60).padStart(2,'0')}`;}
export function activeTimeLabel(raw){const t=normaliseActiveTime(raw);return t.prior==='known'?`Active ${formatDuration(t.elapsedMs)}`:t.elapsedMs?`Tracked ${formatDuration(t.elapsedMs)} · earlier time unknown`:'Active time unknown';}
export class PlayClock{
 constructor(state,{now=()=>performance.now(),wall=()=>Date.now()}={}){this.state=state;this.now=now;this.wall=wall;this.since=null;state.activeTime=normaliseActiveTime(state.activeTime);}
 get running(){return this.since!==null;}
 elapsed(){return this.state.activeTime.elapsedMs+(this.running?Math.max(0,this.now()-this.since):0);}
 resume(){if(this.running||this.state.paused||this.state.status!=='playing')return;this.since=this.now();this.state.activeTime.runningSince=this.wall();}
 checkpoint(){if(!this.running)return;const at=this.now();this.state.activeTime.elapsedMs+=Math.max(0,at-this.since);this.since=at;this.state.activeTime.runningSince=this.wall();}
 pause(){this.checkpoint();this.since=null;this.state.activeTime.runningSince=null;}
}
