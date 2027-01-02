'use strict';
// LK-SPLIT v2.12.0: js/data.js (storage)

// === storage ===
const FILTERS={all:'All',live:'Live',upcoming:'Upcoming',final:'Results',favs:ICONS.star};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const PROTECTED_KEYS=new Set([
  'scoreboardFavorites','scoreboardSettings-v1','scoreboardLockedTickets-v1',
  'scoreboardWatched-v1','scoreboardPinnedGame-v1','scoreboardDockOrder',
  'scoreboardDockHidden','scoreboardTrack-v1','sport','compact','racingSeries',
  'sportPins-v1','hiddenSports-v1','sportOrder-v1','allLiveOrder-v1','scoreboardFavs','sb-notif-prefs-v2','sb-notif-prompted-v2','racingNascarSub','a2hs-dismissed','sb-last-synced-v1'
]);
const EVICTABLE_RE=/^(scoreboardDays-|games-|pm-v1-|om-cache-|geo2-|st-v2-|ttl-cache-|liveCounts|rp-cache-|jolpica-)/;
const savedRaw=new Map();
function _lsLoadImpl(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch{return d;}}
function evictOldCaches(){
  const items=[];
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i);
    if(!k||PROTECTED_KEYS.has(k)||!EVICTABLE_RE.test(k)) continue;
    let ts=0;
    try{const parsed=JSON.parse(localStorage.getItem(k)||'null');ts=Number(parsed?.at||parsed?.ts||parsed?.exp||0);}catch{}
    items.push({k,ts});
  }
  items.sort((a,b)=>a.ts-b.ts);
  const drop=Math.max(4,Math.ceil(items.length/2));
  for(const it of items.slice(0,drop)){try{localStorage.removeItem(it.k);savedRaw.delete(it.k);}catch{}}
}
function _lsSaveImpl(k,v){
  let raw; try{raw=JSON.stringify(v);}catch{return;}
  if(savedRaw.get(k)===raw) return;
  try{localStorage.setItem(k,raw);savedRaw.set(k,raw);}
  catch(e){
    if(e&&(e.name==='QuotaExceededError'||e.code===22||e.code===1014)){
      evictOldCaches();
      try{localStorage.setItem(k,raw);savedRaw.set(k,raw);}catch{}
    }
  }
}
function ttlKey(k){return 'ttl-cache-'+k;}
const memTtlCache=new Map();
function ttlGet(k){
  const m=memTtlCache.get(k);
  if(m){ if(Date.now()<=m.exp) return m.data; memTtlCache.delete(k); }
  const rec=load(ttlKey(k),null);
  if(!rec||typeof rec!=='object'||!rec.exp) return undefined;
  if(Date.now()>rec.exp){try{localStorage.removeItem(ttlKey(k));savedRaw.delete(ttlKey(k));idbMirror.delete(ttlKey(k));}catch{} return undefined;}
  memTtlCache.set(k,rec);
  return rec.data;
}
function ttlSet(k,data,ttlMs){
  if(!(ttlMs>0)) return;
  const rec={at:Date.now(),exp:Date.now()+ttlMs,data};
  memTtlCache.set(k,rec);
  save(ttlKey(k),rec);
}
const SPORT_MEM=Object.create(null);
window.SPORT_MEM=SPORT_MEM;
const IDB_NAME='grok-scoreboard-cache-v1';
const IDB_HEAVY_RE=/^(games-|scoreboardDays-v1-|rp-cache-|st-v2-|pm-v1-|om-cache-|ttl-cache-|jolpica-)/;
const idbMirror=new Map();
let idbOK=null, idbDbP=null;
const idbPending=new Map();
let idbFlushT=0;
function idbOpen(){
  if(idbDbP) return idbDbP;
  idbDbP=new Promise(res=>{
    try{
      if(typeof indexedDB==='undefined'||!indexedDB){ idbOK=false; return res(null); }
      const req=indexedDB.open(IDB_NAME,1);
      req.onupgradeneeded=()=>{ const db=req.result; if(!db.objectStoreNames.contains('kv')) db.createObjectStore('kv',{keyPath:'k'}); };
      req.onsuccess=()=>{ idbOK=true; res(req.result); };
      req.onerror=()=>{ idbOK=false; res(null); };
      req.onblocked=()=>{ idbOK=false; res(null); };
    }catch{ idbOK=false; res(null); }
  });
  return idbDbP;
}
function idbReq(mode,fn){
  return idbOpen().then(db=>{
    if(!db) return undefined;
    return new Promise(res=>{
      try{
        const tx=db.transaction('kv',mode); const st=tx.objectStore('kv');
        const r=fn(st);
        tx.oncomplete=()=>res(r&&'result' in r?r.result:true);
        tx.onerror=()=>res(undefined); tx.onabort=()=>res(undefined);
      }catch{ res(undefined); }
    });
  }).catch(()=>undefined);
}
function idbGetAll(){ return idbReq('readonly',st=>st.getAll()).then(r=>Array.isArray(r)?r:[]); }
function idbFlush(){
  idbFlushT=0;
  if(!idbPending.size) return Promise.resolve();
  const batch=[...idbPending.entries()]; idbPending.clear();
  return idbOpen().then(db=>{
    if(!db){ for(const [k,v] of batch){ if(v!==undefined) _lsSaveImpl(k,v); } return false; }
    return new Promise(res=>{
      try{
        const tx=db.transaction('kv','readwrite'); const st=tx.objectStore('kv');
        for(const [k,v] of batch){ if(v===undefined) st.delete(k); else st.put({k,v,at:Date.now()}); }
        tx.oncomplete=()=>{ // IDB holds the heavy blob: drop the duplicate localStorage copy
          for(const [k] of batch){ try{ localStorage.removeItem(k); savedRaw.delete(k); }catch{} }
          res(true);
        };
        tx.onerror=()=>{ for(const [k,v] of batch){ if(v!==undefined) _lsSaveImpl(k,v); } res(false); };
        tx.onabort=tx.onerror;
      }catch{ for(const [k,v] of batch){ if(v!==undefined) _lsSaveImpl(k,v); } res(false); }
    });
  });
}
function idbSet(k,v){
  if(v===undefined) idbMirror.delete(k); else idbMirror.set(k,v);
  idbPending.set(k,v);
  if(!idbFlushT) idbFlushT=setTimeout(idbFlush,250);
}
function idbDel(k){ idbSet(k,undefined); }
function idbPrune(maxAgeMs){
  const cut=Date.now()-(maxAgeMs||14*864e5);
  return idbGetAll().then(rows=>{ for(const r of rows){ if(r&&r.at&&r.at<cut) idbDel(r.k); } });
}
function save(k,v){
  if(IDB_HEAVY_RE.test(k)){ idbSet(k,v); return; }
  return _lsSaveImpl(k,v);
}
;
function load(k,d){
  if(IDB_HEAVY_RE.test(k)&&idbMirror.has(k)){ const v=idbMirror.get(k); return v===undefined?d:v; }
  return _lsLoadImpl(k,d);
}
;
function memHasLive(list){ return (list||[]).some(g=>g&&g.state==='in'); }
function memPutSport(sp,list,extra){
  const prev=SPORT_MEM[sp]||{};
  SPORT_MEM[sp]={
    games:list,
    updatedAt:(extra&&extra.updatedAt)||Date.now(),
    hasLive:memHasLive(list),
    slateReady:extra&&'slateReady' in extra?!!extra.slateReady:(prev.slateReady!==false),
    upcomingAt:extra&&extra.upcomingAt!=null?extra.upcomingAt:(prev.upcomingAt||Date.now()),
  };
  return SPORT_MEM[sp];
}
function memFresh(mem){
  if(!mem||!mem.updatedAt) return false;
  return Date.now()-mem.updatedAt < (mem.hasLive?20_000:90_000);
}
function memHydrateRaw(sp,raw,at,slateReady,upcomingAt){
  if(!Array.isArray(raw)||!raw.length) return;
  if(SPORT_MEM[sp]&&SPORT_MEM[sp].updatedAt>=at) return;
  const list=raw.map(g=>({...g,date:new Date(g.date)})).filter(g=>!Number.isNaN(g.date.getTime()));
  try{ markIndoor(list,sp); }catch{}
  SPORT_MEM[sp]={games:list,updatedAt:at||0,hasLive:memHasLive(list),slateReady:!!slateReady,upcomingAt:upcomingAt||0,fromCache:true};
}
function memSeedFromLocalStorage(){
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i); if(!k) continue;
      if(k.startsWith('games-')){
        const sp=k.slice(6); if(!SPORTS[sp]) continue;
        const raw=_lsLoadImpl(k,null); if(!Array.isArray(raw)) continue;
        const dc=_lsLoadImpl('scoreboardDays-v1-'+sp,null);
        memHydrateRaw(sp,raw,0,!!(dc&&dc.days),dc?.upcomingAt||0);
      }
    }
  }catch{}
}
let idbBootDone=false;
const idbBootP=idbGetAll().then(rows=>{
  for(const r of rows||[]){ if(r&&r.k&&!idbMirror.has(r.k)) idbMirror.set(r.k,r.v); }
  for(const r of rows||[]){
    if(!r||!r.k||!r.k.startsWith('games-')) continue;
    const sp=r.k.slice(6); if(!SPORTS[sp]||sp==='racing'||sp==='pga'||sp==='boxing') continue;
    const dc=idbMirror.get('scoreboardDays-v1-'+sp);
    memHydrateRaw(sp,r.v,r.at||0,!!(dc&&dc.days)||true,dc?.upcomingAt||0);
  }
  // standings -> stMem
  try{ for(const [k,v] of idbMirror){ if(k.startsWith('st-v2-')&&v&&v.data&&v.at){ const sp=k.slice(6); if(!stMem.has(sp)) stMem.set(sp,v); } } }catch{}
  // racing / PGA caches -> RP (module loads later; it reads via load() which sees the mirror)
  idbBootDone=true;
  try{ window.dispatchEvent(new CustomEvent('idb-hydrated')); }catch{}
  // legacy localStorage heavy keys: migrate into IDB once, then drop the localStorage copy
  if(idbOK){
    try{
      const mig=[];
      for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); if(k&&IDB_HEAVY_RE.test(k)) mig.push(k); }
      for(const k of mig){ if(!idbMirror.has(k)){ const v=_lsLoadImpl(k,undefined); if(v!==undefined){ idbMirror.set(k,v); idbPending.set(k,v); } } else { try{ localStorage.removeItem(k); }catch{} } }
      if(idbPending.size&&!idbFlushT) idbFlushT=setTimeout(idbFlush,250);
    }catch{}
  }
  try{ idbPrune(); }catch{}
  return true;
}).catch(()=>{ idbBootDone=true; return false; });
idbOpen();
function longTtlForUrl(url){
  const u=String(url||'');
  if(u.includes('en.wikipedia.org/')) return 24*3600e3;
  if(u.includes('api.jolpi.ca/')) return 12*3600e3;
  if(u.includes('thesportsdb.com/')) return 24*3600e3;
  if(u.includes('archive-api.open-meteo.com/')) return 24*3600e3;
  if(/\/racing\/|\/golf\//.test(u)&&/[?&]dates=\d{4}(?:&|$)/.test(u)) return 6*3600e3;
  if(/\/(standings|rankings)(?:\?|$)/.test(u)) return 60*60e3;
  return 0;
}
async function runBatched(items,fn,batchSize=6){
  const out=[];
  for(let i=0;i<items.length;i+=batchSize){
    const res=await Promise.all(items.slice(i,i+batchSize).map(fn));
    out.push(...res);
  }
  return out;
}
function smartInterval(fn,ms){return setInterval(()=>{if(!document.hidden)fn();},ms);}
function espnImg(url,w,h){
  if(!url) return '';
  h=h||w;
  if(typeof url!=='string'||url.indexOf('espncdn.com/')<0||url.indexOf('/combiner/')>=0) return url;
  try{return 'https://a.espncdn.com/combiner/i?img='+new URL(url).pathname+'&w='+w+'&h='+h}
  catch{return url}
}
function espnPhoto(url,tall){
  if(!url) return '';
  return espnImg(url, Math.round(tall*600/436), tall);
}
