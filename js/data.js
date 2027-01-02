'use strict';
// LK-SPLIT Step C: data layer (storage, data-fetch-cache, story-standings, slate-refresh, weather, markets-odds, prewarm)

// === storage (main 15464-15689) ===
const FILTERS={all:'All',live:'Live',upcoming:'Upcoming',final:'Results',favs:ICONS.star};
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// Quota-safe TTL localStorage manager (evicts oldest cache keys on QuotaExceededError; protects user state)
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

// ===== SD-84: hot in-memory per-sport cache + async IndexedDB cache =====
const SPORT_MEM=Object.create(null); // sp -> {games, updatedAt, hasLive, slateReady, upcomingAt}
window.SPORT_MEM=SPORT_MEM;
const IDB_NAME='grok-scoreboard-cache-v1';
const IDB_HEAVY_RE=/^(games-|scoreboardDays-v1-|rp-cache-|st-v2-|pm-v1-|om-cache-|ttl-cache-|jolpica-)/;
const idbMirror=new Map(); // heavy key -> parsed value (sync reads without localStorage)
let idbOK=null, idbDbP=null;
const idbPending=new Map(); let idbFlushT=0;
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
function idbGet(k){ return idbReq('readonly',st=>st.get(k)).then(r=>r&&typeof r==='object'&&'v' in r?r.v:undefined); }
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
// route heavy cache blobs through the mirror + IndexedDB; everything else stays in localStorage
function save(k,v){
  if(IDB_HEAVY_RE.test(k)){ idbSet(k,v); return; }
  return _lsSaveImpl(k,v);
};
function load(k,d){
  if(IDB_HEAVY_RE.test(k)&&idbMirror.has(k)){ const v=idbMirror.get(k); return v===undefined?d:v; }
  return _lsLoadImpl(k,d);
};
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
// boot: synchronous localStorage seed (legacy caches), then async IndexedDB hydration for everything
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

// === data-fetch-cache (main 15883-16031) ===
const rateLimitUntil=new Map(), rateLimitHits=new Map(), apiInflight=new Map();
const SYNC_KEY='sb-last-synced-v1';

const NetHealth={
  online:typeof navigator!=='undefined'?navigator.onLine!==false:true,
  consecutiveFails:0,
  lastSyncedAt:Number(load(SYNC_KEY,0))||0,
  formatAgo(ts){
    if(!ts) return '';
    const m=Math.max(0,Math.round((Date.now()-ts)/60000));
    if(m<1) return 'just now';
    if(m<60) return m+'m ago';
    const h=Math.round(m/60);
    return h+'h ago';
  },
  render(){
    const el=$('net-banner');
    if(!el) return;
    if(!this.online){
      const ago=this.formatAgo(this.lastSyncedAt);
      el.className='net-banner is-offline';
      el.textContent='📡 Offline · showing cached scores'+(ago?' from '+ago:'');
      el.hidden=false;
    } else if(this.consecutiveFails>=2){
      const ago=this.formatAgo(this.lastSyncedAt);
      el.className='net-banner';
      el.textContent='📶 Weak signal · retrying…'+(ago?' (cached '+ago+')':'');
      el.hidden=false;
    } else {
      el.hidden=true;
      el.textContent='';
    }
  },
  onSuccess(){
    this.online=typeof navigator!=='undefined'?navigator.onLine!==false:true;
    this.consecutiveFails=0;
    this.lastSyncedAt=Date.now();
    save(SYNC_KEY,this.lastSyncedAt);
    this.render();
  },
  onFailure(){
    this.online=typeof navigator!=='undefined'?navigator.onLine!==false:true;
    this.consecutiveFails++;
    this.render();
  }
};
window.NetHealth=NetHealth;

window.addEventListener('offline',()=>{ NetHealth.online=false; NetHealth.render(); });
window.addEventListener('online',()=>{
  NetHealth.online=true;
  NetHealth.consecutiveFails=0;
  rateLimitUntil.clear();
  rateLimitHits.clear();
  NetHealth.render();
  try{ if(typeof refresh==='function') refresh({silent:true}); }catch{}
});

const UnifiedCache={
  get:ttlGet,
  set:ttlSet,
  async clearAll(){
    memTtlCache.clear();
    idbMirror.clear();
    idbPending.clear();
    rateLimitUntil.clear();
    rateLimitHits.clear();
    apiInflight.clear();
    try{ for(const k of Object.keys(SPORT_MEM)) delete SPORT_MEM[k]; }catch{}
    try{ if(typeof memo!=='undefined'&&memo.clear) memo.clear(); }catch{}
    try{ if(typeof summaryMemo!=='undefined'&&summaryMemo.clear) summaryMemo.clear(); }catch{}
    try{ if(typeof stMemo!=='undefined'&&stMemo.clear) stMemo.clear(); }catch{}
    try{
      const toDel=[];
      for(let i=0;i<localStorage.length;i++){
        const k=localStorage.key(i);
        if(k&&!PROTECTED_KEYS.has(k)&&EVICTABLE_RE.test(k)) toDel.push(k);
      }
      for(const k of toDel){ localStorage.removeItem(k); savedRaw.delete(k); }
    }catch{}
    try{
      await idbReq('readwrite',st=>st.clear());
    }catch{}
    try{ indexedDB.deleteDatabase(IDB_NAME); idbDbP=null; }catch{}
  }
};
window.UnifiedCache=UnifiedCache;

async function apiFetch(url,opts={}){
  const timeoutMs=Number(opts.timeoutMs)>0?Number(opts.timeoutMs):9000;
  const longTtl=opts.ttlMs??longTtlForUrl(url);
  if(longTtl>0&&!opts.bypassCache){
    const cachedVal=ttlGet(url);
    if(cachedVal!==undefined) return cachedVal;
  }
  const dedupKey=opts.dedupKey||url;
  if(!opts.noDedup&&apiInflight.has(dedupKey)) return apiInflight.get(dedupKey);

  let host=''; try{host=new URL(url,location.href).host;}catch{}
  const blockedUntil=host?(rateLimitUntil.get(host)||0):0;
  if(blockedUntil>Date.now()){
    const stale=load(ttlKey(url),null);
    if(stale&&stale.data!==undefined) return stale.data;
    throw Error('backoff-cooldown');
  }

  const run=(async()=>{
    const ctrl=typeof AbortController!=='undefined'?new AbortController():null;
    const tId=ctrl?setTimeout(()=>{ try{ctrl.abort();}catch{} },timeoutMs):0;
    try{
      const fOpts=Object.assign({},opts.fetchOpts||{});
      if(ctrl&&!fOpts.signal) fOpts.signal=ctrl.signal;
      const r=await fetch(url,fOpts);
      if(r.status===429||r.status>=500){
        const hits=(rateLimitHits.get(host)||0)+1;
        rateLimitHits.set(host,hits);
        const ra=parseInt(r.headers.get('Retry-After')||'',10);
        const base=r.status===429?15000:5000;
        const cap=r.status===429?300000:120000;
        const waitMs=Number.isFinite(ra)&&ra>0?ra*1000:Math.min(cap,base*Math.pow(2,hits-1));
        if(host) rateLimitUntil.set(host,Date.now()+waitMs);
        NetHealth.onFailure();
        const stale=load(ttlKey(url),null);
        if(stale&&stale.data!==undefined) return stale.data;
        throw Error('HTTP-'+r.status);
      }
      if(!r.ok) throw Error('HTTP-'+r.status);
      if(host) rateLimitHits.delete(host);
      const data=opts.rawText?await r.text():await r.json();
      if(longTtl>0) ttlSet(url,data,longTtl);
      NetHealth.onSuccess();
      return data;
    }catch(err){
      if(err&&err.name==='AbortError') NetHealth.onFailure();
      else if(!String(err?.message||'').startsWith('HTTP-4')) NetHealth.onFailure();
      const stale=load(ttlKey(url),null);
      if(stale&&stale.data!==undefined&&!opts.noStaleFallback) return stale.data;
      throw err;
    }finally{
      if(tId) clearTimeout(tId);
      apiInflight.delete(dedupKey);
    }
  })();

  if(!opts.noDedup) apiInflight.set(dedupKey,run);
  return run;
}
window.apiFetch=apiFetch;
const getJSON=(url,opts)=>apiFetch(url,opts);

// === story-standings (main 16032-16347) ===
function readableTeamColor(c){
  let teamColor=c||'var(--accent)';
  if(teamColor.startsWith('#') && teamColor.length===7){
    const r=parseInt(teamColor.slice(1,3),16), gC=parseInt(teamColor.slice(3,5),16), b=parseInt(teamColor.slice(5,7),16);
    const lum=(0.299*r+0.587*gC+0.114*b)/255;
    if(lum<0.45) teamColor='#'+[r,gC,b].map(v=>Math.min(255,v+80).toString(16).padStart(2,'0')).join('');
  }
  return teamColor;
}
// Order ESPN per-team arrays strictly [away, home] like g.teams
function byTeams(g,arr){
  const pick=t=>arr.find(x=>t.tid&&String(x?.team?.id)===String(t.tid))||arr.find(x=>x?.team?.abbreviation===t.name)||arr.find(x=>(x?.team?.displayName||'').includes(t.nick||'@@'));
  return g.teams.map(pick);
}
function recOf(x,kind){
  const re=kind==='home'?/^home/i:/^(road|away)/i;
  const r=(x.records||[]).find(r=>re.test(r.type||'')||re.test(r.name||''));
  return r?.summary||'';
}
function slOf(x,state,sp=sport){
  if(state!=='pre'||(sp!=='nfl'&&sp!=='cfb')) return [];
  return (x.leaders||[]).map(L=>{const top=L.leaders?.[0];const a=top?.athlete||{};return top?{cat:L.name||'',dv:String(top.displayValue||''),name:a.displayName||a.fullName||'',short:a.shortName||a.displayName||'',id:a.id||''}:null}).filter(Boolean);
}
const ST_PATH={nfl:'football/nfl',nba:'basketball/nba',nhl:'hockey/nhl'};
const ST_TTL=20*60e3, CFP_TTL=30*60e3, ST_STALE=12*36e5;
const stMem=new Map(), stFly=new Map();
function stRec(sp){
  let m=stMem.get(sp);
  if(!m){const s=load('st-v2-'+sp,null); if(s&&s.data&&s.at){m=s;stMem.set(sp,s);}}
  return m&&Date.now()-m.at<ST_STALE?m:null;
}
const stNow=sp=>stRec(sp)?.data||null;
function stTeamFrom(e,conf,div){
  const s={}; for(const x of e.stats||[]) s[x.name]=x;
  const v=k=>{const n=Number(s[k]?.value);return Number.isFinite(n)?n:null};
  const t=e.team||{};
  const diffObj=s.differential||s.pointDifferential||s.goalDifferential||s.runDifferential||Object.values(s).find(z=>z&&/^(DIFF|PD|GD|RD)$/i.test(z.abbreviation||''));
  const diffNum=diffObj!=null&&Number.isFinite(Number(diffObj.value))?Number(diffObj.value):null;
  const diffStr=diffObj?.displayValue!=null&&String(diffObj.displayValue).trim()!==''?String(diffObj.displayValue).trim():(diffNum!=null?(diffNum>0?'+'+diffNum:String(diffNum)):'');
  const col=t.color?(String(t.color).startsWith('#')?t.color:'#'+t.color):'';
  return {id:String(t.id||''),abbr:t.abbreviation||'',name:t.shortDisplayName||t.name||'',logo:t.logos?.[0]?.href||'',color:col,
    seed:v('playoffSeed'),rec:String(s.overall?.displayValue||'').replace(/,\s*\d+\s*PTS$/i,''),w:v('wins')||0,l:v('losses')||0,t:v('ties')||0,
    gp:v('gamesPlayed')??((v('wins')||0)+(v('losses')||0)+(v('ties')||0)+(v('otLosses')||0)),pct:String(s.winPercent?.displayValue||''),pts:v('points'),cl:String(s.clincher?.displayValue||'').trim(),streak:String((s.streak||Object.values(s).find(z=>z&&z.abbreviation==='STRK'))?.displayValue||''),
    diff:diffStr,diffNum,home:s.Home?.displayValue||'',road:s.Road?.displayValue||'',gb:s.gamesBehind?.displayValue||'',conf,div};
}
function parseStandings(sp,d){
  const confs=[];
  for(const c of d.children||[]){
    const conf={name:c.name||'',abbr:c.abbreviation||'',divs:[],teams:[]};
    const subs=(c.children&&c.children.length)?c.children:[c];
    for(const dv of subs){
      const dn=dv===c?'':(dv.name||'');
      const list=(dv.standings?.entries||[]).map(e=>stTeamFrom(e,conf.abbr,dn));
      if(dn) conf.divs.push({name:dn,abbr:dv.abbreviation||''});
      conf.teams.push(...list);
    }
    conf.teams.sort((a,b)=>(a.seed??99)-(b.seed??99));
    confs.push(conf);
  }
  return {confs};
}
function parseCfp(d){
  const rk=d.rankings||[];
  let p=rk.find(r=>r.type==='tournament'), kind='seeds';
  if(!p){p=rk.find(r=>r.type==='cfp');kind='rank';}
  const apP=rk.find(r=>r.type==='ap');
  const mp=r=>({seed:r.current,id:String(r.team?.id||''),abbr:r.team?.abbreviation||'',name:r.team?.location||r.team?.nickname||'',logo:r.team?.logos?.[0]?.href||'',rec:r.recordSummary||''});
  const ap=(apP?.ranks||[]).slice(0,25).map(mp);
  if(!p) return {seeds:[],headline:'',kind:'none',ap};
  const ranks=(p.ranks||[]).slice(0,kind==='seeds'?12:12);
  return {kind,headline:p.shortHeadline||p.headline||p.name||'',seeds:ranks.map(mp),ap};
}
function standingsReady(sp){ // true when render() can already use cached standings (or the sport has none)
  if(!ST_PATH[sp]&&sp!=='cfb') return true;
  return !!stRec(sp);
}
function ensureStandings(sp, force){
  if(!ST_PATH[sp]&&sp!=='cfb') return Promise.resolve(null);
  const m=stRec(sp), ttl=sp==='cfb'?CFP_TTL:ST_TTL;
  if(!force && m && Date.now()-m.at<ttl) return Promise.resolve(m.data);
  if(force) stMem.delete(sp);
  if(!force && stFly.has(sp)) return stFly.get(sp);
  const url=sp==='cfb'?API+'football/college-football/rankings':'https://site.api.espn.com/apis/v2/sports/'+ST_PATH[sp]+'/standings'+(sp==='nba'?'':'?level=3');
  const p=getJSON(url, force ? {bypassCache:true, noDedup:true} : undefined).then(d=>{const data=sp==='cfb'?parseCfp(d):parseStandings(sp,d);const rec={at:Date.now(),data};stMem.set(sp,rec);save('st-v2-'+sp,rec);return data})
    .catch(()=>m?.data||null).finally(()=>stFly.delete(sp));
  stFly.set(sp,p);
  return p;
}
function stFind(st,t){
  if(!st?.confs) return null;
  const all=st.confs.flatMap(c=>c.teams);
  return (t.tid&&all.find(x=>x.id===String(t.tid)))||all.find(x=>x.abbr===t.name)||null;
}
const CL_TEXT={
  nfl:{'*':'clinched division + bye',z:'clinched division',y:'clinched wild card',x:'clinched playoff berth',e:'eliminated'},
  nba:{z:'clinched conference',y:'clinched division',x:'clinched playoff berth',pi:'clinched play-in',p:'clinched play-in',e:'eliminated',o:'eliminated'},
  nhl:{p:'clinched Presidents’ Trophy',z:'clinched conference',y:'clinched division',x:'clinched playoff berth',e:'eliminated'}};
const clText=(sp,c)=>c?((CL_TEXT[sp]||{})[String(c).toLowerCase()]||''):'';
const isElim=x=>/^(e|o)$/i.test(x?.cl||'');
const confShort=c=>({'American Football Conference':'AFC','National Football Conference':'NFC'})[c.name]||(/east/i.test(c.name)?'East':/west/i.test(c.name)?'West':c.abbr);
function nhlFormat(conf){
  const divs=conf.divs.map(d=>({name:d.name,short:d.name.replace(/ Division$/,''),top:conf.teams.filter(t=>t.div===d.name).slice(0,3)}));
  const inTop=new Set(divs.flatMap(d=>d.top.map(t=>t.abbr)));
  const rest=conf.teams.filter(t=>!inTop.has(t.abbr));
  return {divs,wc:rest.slice(0,2),hunt:rest.slice(2)};
}
function nhlPos(st,x){
  const c=st.confs.find(c=>c.abbr===x.conf); if(!c) return null;
  const f=nhlFormat(c);
  for(const d of f.divs){const i=d.top.indexOf(x); if(i>=0) return {in:true,label:d.short+' #'+(i+1)};}
  const w=f.wc.indexOf(x); if(w>=0) return {in:true,label:'WC'+(w+1),wc:w+1,f};
  const h=f.hunt.indexOf(x); return {in:false,label:'out',hunt:h,f};
}
function storyStakes(g){
  if(sport==='cfb') return cfbStakes(g);
  const st=stNow(sport); if(!st||!ST_PATH[sport]) return null;
  const [A,B]=g.teams.map(t=>stFind(st,t)); if(!A||!B) return null;
  const sp=sport, isN=sp==='nhl';
  const gap=(x,y)=>isN?((x.pts||0)-(y.pts||0)):(((x.w-x.l)-(y.w-y.l))/2);
  const gt=n=>{n=Math.abs(n);return isN?n+' pt'+(n===1?'':'s'):n+' game'+(n===1?'':'s')};
  const cOf=x=>st.confs.find(c=>c.abbr===x.conf);
  const line=sp==='nfl'?7:sp==='nba'?10:8;
  // 1) Division lead on the line (NFL/NHL)
  if((sp==='nfl'||isN)&&A.div&&A.div===B.div&&!isElim(A)&&!isElim(B)){
    const dt=cOf(A).teams.filter(t=>t.div===A.div), ra=dt.indexOf(A), rb=dt.indexOf(B), ds=A.div.replace(/ Division$/,'');
    if(ra===0||rb===0){
      const [L,F]=ra<rb?[A,B]:[B,A], n=gap(L,F);
      if(n<=(isN?4:2)) return {card:'⚡ '+ds+' lead on the line'+(n?' · '+L.abbr+' up '+gt(n):''),
        long:ds+' lead on the line: '+L.abbr+' ('+L.rec+') '+(n?'leads '+F.abbr+' ('+F.rec+') by '+gt(n)+'.':'is tied atop the division with '+F.abbr+' ('+F.rec+').')};
    }
  }
  // 2) Seed battle: same conference, both near the playoff line, at least one in
  const zone=x=>isN?(()=>{const p=nhlPos(st,x);return p&&(p.in||p.hunt<2)})():(x.seed!=null&&x.seed<=line+2);
  const inn=x=>isN?!!nhlPos(st,x)?.in:(x.seed!=null&&x.seed<=line);
  const lab=x=>isN?nhlPos(st,x).label:'#'+x.seed;
  if(A.conf===B.conf&&!isElim(A)&&!isElim(B)&&zone(A)&&zone(B)&&(inn(A)||inn(B))){
    const cs=confShort(cOf(A)), n=gap(A,B), pi=sp==='nba'&&(A.seed>6||B.seed>6)&&(A.seed<=10||B.seed<=10);
    return {card:'⚡ '+cs+' '+lab(A)+' vs '+lab(B)+(isN?' playoff race':pi?' seed / play-in battle':' seed battle'),
      long:cs+' playoff race: '+A.abbr+' '+lab(A)+' ('+A.rec+') vs '+B.abbr+' '+lab(B)+' ('+B.rec+')'+(n?', '+gt(n)+' apart.':', dead even.')};
  }
  // 3) Bubble team near a line
  const bubbles=[];
  for(const x of [A,B]){
    if(isElim(x)) continue;
    const c=cOf(x), cs=confShort(c), T=s=>c.teams.find(t=>t.seed===s);
    if(isN){
      const p=nhlPos(st,x); if(!p) continue;
      if(p.wc){const o=p.f.hunt[0]; if(o){const n=gap(x,o); bubbles.push({n,card:'⚡ '+x.abbr+' holds '+cs+' WC'+p.wc+' · '+gt(n)+' up',long:x.abbr+' ('+x.rec+', '+x.pts+' pts) holds the '+cs+' wild card #'+p.wc+', '+gt(n)+' ahead of '+o.abbr+' (first team out).'});}}
      else if(!p.in&&p.hunt<2){const w=p.f.wc[1]; if(w){const n=gap(w,x); bubbles.push({n,card:'⚡ '+x.abbr+' '+gt(n)+' back of '+cs+' wild card',long:x.abbr+' ('+x.rec+', '+x.pts+' pts) sits '+gt(n)+' behind '+w.abbr+' for the last '+cs+' wild card spot.'});}}
      continue;
    }
    const lines=sp==='nba'?[6,10]:[7];
    for(const L of lines){
      if(x.seed==null||Math.abs(x.seed-(L+.5))>2) continue;
      const what=sp==='nba'?(L===6?'top-6 (no play-in)':'play-in'):'playoff';
      if(x.seed<=L){const o=T(L+1); if(o){const n=gap(x,o); bubbles.push({n,card:'⚡ '+x.abbr+' '+cs+' #'+x.seed+' · '+(n?gt(n)+' up on #'+(L+1):'tied with #'+(L+1)),long:x.abbr+' ('+x.rec+') holds '+cs+' #'+x.seed+', '+(n?gt(n)+' ahead of':'tied with')+' #'+(L+1)+' '+o.abbr+' in the '+what+' race.'});}}
      else{const o=T(L); if(o){const n=gap(o,x); bubbles.push({n,card:'⚡ '+x.abbr+' '+cs+' #'+x.seed+' · '+(n?gt(n)+' back of #'+L:'tied with #'+L),long:x.abbr+' ('+x.rec+') is '+cs+' #'+x.seed+', '+(n?gt(n)+' behind':'tied with')+' #'+L+' '+o.abbr+' in the '+what+' race.'});}}
    }
  }
  if(bubbles.length){bubbles.sort((a,b)=>Math.abs(a.n)-Math.abs(b.n));return bubbles[0];}
  // 4) Top seed
  for(const x of [A,B]){
    const c=cOf(x); if(c.teams[0]!==x) continue;
    const s2=c.teams[1], n=s2?gap(x,s2):0, cs=confShort(c);
    return {card:'👑 '+x.abbr+' holds '+cs+' #1 seed',long:x.abbr+' ('+x.rec+') holds the '+cs+' #1 seed'+(s2?', '+gt(n)+' ahead of #2 '+s2.abbr+'.':'.')+(x.cl&&!isElim(x)&&clText(sp,x.cl)?' ('+clText(sp,x.cl)+')':'')};
  }
  // 5) Clinched / eliminated
  const cl=[A,B].filter(x=>x.cl&&clText(sp,x.cl));
  if(cl.length){
    const good=cl.find(x=>!isElim(x));
    const long=cl.map(x=>x.abbr+' ('+x.rec+') '+clText(sp,x.cl)).join('; ')+'.';
    return {card:good?'✅ '+good.abbr+' '+clText(sp,good.cl):null,long};
  }
  return null;
}
function cfbSeed(t){const c=stNow('cfb');if(!c||c.kind!=='seeds')return null;return c.seeds.find(s=>(t.tid&&s.id===String(t.tid))||s.abbr===t.name)||null}
function cfbStakes(g){
  const hl=(Array.isArray(g.notes)?g.notes:[]).map(n=>n?.headline).filter(Boolean)[0]||'';
  const [a,b]=g.teams.map(cfbSeed);
  if(/College Football Playoff/i.test(hl)){
    const round=hl.replace(/^College Football Playoff\s*/i,'').replace(/\s*Game$/i,'').trim()||'Playoff';
    const pair=a&&b?' · #'+a.seed+' '+a.abbr+' vs #'+b.seed+' '+b.abbr:'';
    let long='College Football Playoff '+round+(a&&b?': #'+a.seed+' seed '+a.abbr+' vs #'+b.seed+' seed '+b.abbr:'')+'.';
    if(a&&b&&/first round/i.test(round)&&a.seed+b.seed===17){
      const opp=stNow('cfb').seeds.find(s=>s.seed===9-Math.min(a.seed,b.seed));
      if(opp) long+=' Winner faces #'+opp.seed+' '+opp.abbr+' ('+opp.rec+') in the quarterfinals.';
    }
    return {card:'🏆 CFP '+round+pair,long};
  }
  const rk=t=>t.rank&&t.rank<=25?'#'+t.rank+' ':'';
  if(hl){
    const rs=g.teams.filter(t=>rk(t)).map(t=>rk(t)+t.name).join(' vs ');
    return {card:'🏟️ '+hl+(rs?' · '+rs:''),long:hl+(rs?' — ranked: '+rs:'')+'.'};
  }
  if(rk(g.teams[0])&&rk(g.teams[1])) return {card:'⚡ Ranked matchup · '+rk(g.teams[0])+g.teams[0].name+' vs '+rk(g.teams[1])+g.teams[1].name,long:'Top-25 matchup: '+rk(g.teams[0])+g.teams[0].name+' vs '+rk(g.teams[1])+g.teams[1].name+' (CFP rankings).'};
  return null;
}
// Milestones from real ESPN season totals (only before kickoff, when leaders are season stats)
const MS_FB=[
  {re:/^passing/i,lab:'pass',long:'passing',yt:[3000,4000,5000],yw:300,tt:[20,30,40,50],tw:2},
  {re:/^rushing/i,lab:'rush',long:'rushing',yt:[1000,1500,2000],yw:150,tt:[10,15,20],tw:1},
  {re:/^receiving/i,lab:'rec',long:'receiving',yt:[1000,1500,2000],yw:150,tt:[10,15,20],tw:1}];
const MS_NHL=[{re:/^goals$/i,lab:'goals',step:10,min:10,w:2},{re:/^assists$/i,lab:'assists',step:10,min:20,w:2},{re:/^points$/i,lab:'points',step:25,min:25,w:3}];
function msFrom(list,team){ // list: [{cat,dv,value,name,short}]
  const out=[];
  for(const L of list){
    if(sport==='nfl'||sport==='cfb'){
      const r=MS_FB.find(r=>r.re.test(L.cat)); if(!r) continue;
      const yds=Number(((L.dv.match(/([\d,]+)\s*YDS/i)||[])[1]||'').replace(/,/g,''));
      const td=Number((L.dv.match(/(\d+)\s*TD/i)||[])[1]);
      if(yds>0) for(const T of r.yt){const left=T-yds; if(left>0&&left<=r.yw) out.push({tm:team,cur:yds,tgt:T,pid:String(L.id||L.ath?.id||''),pn:L.name,s:left/r.yw,card:L.short+' '+left+' '+r.lab+' yds from '+T.toLocaleString(),long:L.name+' ('+team+') is '+left+' '+r.long+' yards from '+T.toLocaleString()+' on the season ('+yds.toLocaleString()+' entering this game).'});}
      if(Number.isFinite(td)) for(const T of r.tt){const left=T-td; if(left>0&&left<=r.tw) out.push({tm:team,cur:td,tgt:T,pid:String(L.id||L.ath?.id||''),pn:L.name,s:left/r.tw+.05,card:L.short+' '+left+' '+r.lab+' TD'+(left===1?'':'s')+' from '+T,long:L.name+' ('+team+') is '+left+' '+r.long+' TD'+(left===1?'':'s')+' from '+T+' on the season ('+td+' entering this game).'});}
    }else if(sport==='nhl'){
      const r=MS_NHL.find(r=>r.re.test(L.cat)); if(!r) continue;
      const v=Number(L.value); if(!Number.isFinite(v)) continue;
      const T=Math.ceil((v+1)/r.step)*r.step, left=T-v;
      if(T>=r.min&&left>0&&left<=r.w) out.push({tm:team,cur:v,tgt:T,pid:String(L.id||L.ath?.id||''),pn:L.name,s:left/r.w,card:L.short+' '+left+' '+(left===1?r.lab.replace(/s$/,''):r.lab)+' from '+T,long:L.name+' ('+team+') is '+left+' '+(left===1?r.lab.replace(/s$/,''):r.lab)+' from '+T+' this season ('+v+' entering this game).'});
    }
  }
  return out;
}
// ---- Injury status checks (ESPN injury entries: status + type.abbreviation/description/name) ----
function injInactiveMS(i){ // Milestone watch: Out, IR, Doubtful, PUP, NFI, Suspended / inactive
  const a=String(i?.type?.abbreviation||'').toUpperCase().replace(/[^A-Z]/g,'');
  const t=[i?.status,i?.type?.name,i?.type?.description].map(x=>String(x||'')).join(' ');
  if(['O','OUT','IR','INJUREDRESERVE','D','DOUBTFUL','PUP','NFI','SUSP','SUS','SUSPENDED','SUSPENSION'].includes(a)) return true;
  return /\bout\b|injured reserve|\bir\b|doubtful|physically unable|non.?football injur|suspen/i.test(t);
}
function injOutIR(i){ // NBA/NHL Key matchup: Out or Injured Reserve only
  const a=String(i?.type?.abbreviation||'').toUpperCase().replace(/[^A-Z]/g,'');
  const t=[i?.status,i?.type?.name,i?.type?.description].map(x=>String(x||'')).join(' ');
  return ['O','OUT','IR','INJUREDRESERVE'].includes(a)||/\bout\b|injured reserve/i.test(t);
}
const injNorm=n=>String(n||'').toLowerCase().replace(/[^a-z]/g,'');
function summaryInactive(s,test){ // {ids,names} from the game summary's injuries list
  const ids=new Set(), names=new Set();
  for(const T of s?.injuries||[]) for(const i of T.injuries||[]){
    if(!test(i)) continue;
    if(i.athlete?.id) ids.add(String(i.athlete.id));
    for(const n of [i.athlete?.displayName,i.athlete?.fullName]) if(n) names.add(injNorm(n));
  }
  return {ids,names};
}
function inInactive(set,id,name){return !!set&&((!!id&&set.ids.has(String(id)))||(!!name&&set.names.has(injNorm(name))))}
// ESPN game summaries can omit long-term injuries (NE's Drake Maye is listed Out on his ESPN player page but
// missing from the NE @ KC summary injuries), so NFL/CFB milestone players are also checked against their player page.
const athInjMemo=new Map();
function athInjKey(sp,id){return sp+':'+id}
function athleteInactiveMS(sp,id){
  if(!id||(sp!=='nfl'&&sp!=='cfb')) return Promise.resolve(false);
  const k=athInjKey(sp,id), h=athInjMemo.get(k);
  if(h&&Date.now()-h.at<30*60e3) return h.p;
  const lg=sp==='cfb'?'football/college-football':'football/nfl';
  const rec={at:Date.now(),p:null,done:false,bad:false};
  rec.p=getJSON('https://site.web.api.espn.com/apis/common/v3/sports/'+lg+'/athletes/'+encodeURIComponent(id))
    .then(d=>{const a=d?.athlete||{};const list=a.injuries||[];const bad=list.some(injInactiveMS)||/suspend/i.test(String(a.status?.type||a.status?.name||''));rec.bad=bad;rec.done=true;return bad})
    .catch(()=>{athInjMemo.delete(k);rec.done=true;rec.bad=false;return false});
  athInjMemo.set(k,rec);
  return rec.p;
}
function athleteKnownInactive(sp,id){const h=athInjMemo.get(athInjKey(sp,id));return !!(h&&h.done&&h.bad)}
function athleteChecked(sp,id){const h=athInjMemo.get(athInjKey(sp,id));return !!(h&&h.done)}
function msPlayerBlocked(m,s){
  if(s&&inInactive(summaryInactive(s,injInactiveMS),m.pid,m.pn)) return true;
  return athleteKnownInactive(sport,m.pid);
}
function msNeedsCheck(m,s){
  if(sport!=='nfl'&&sport!=='cfb') return false;
  if(!m?.pid||athleteChecked(sport,m.pid)) return false;
  return !(s&&inInactive(summaryInactive(s,injInactiveMS),m.pid,m.pn));
}
function cardMilestone(g){
  if(g.state!=='pre') return null;
  const sm=summaryMemo.get(sport+':'+g.id)?.data||null;
  const all=g.teams.flatMap(t=>msFrom(t.sl||[],t.name)).filter(m=>!msPlayerBlocked(m,sm));
  all.sort((a,b)=>a.s-b.s);
  // NFL/CFB: hold a milestone off the card until the player's ESPN status has been checked
  if(msNeedsCheck(all[0],sm)) return null;
  return all[0]||null;
}
// Card preview: verify milestone players (only games whose card story line would be a milestone), then repaint.
const msCardPending=new Set();
function verifyCardMilestones(){
  if(sport!=='nfl'&&sport!=='cfb') return;
  const sp=sport, ids=[];
  for(const g of games){
    if(g.state!=='pre') continue;
    let sk=null; try{sk=storyStakes(g)}catch{}
    if(sk?.card) continue;
    const sm=summaryMemo.get(sp+':'+g.id)?.data||null;
    const all=g.teams.flatMap(t=>msFrom(t.sl||[],t.name)).filter(m=>!msPlayerBlocked(m,sm)).sort((a,b)=>a.s-b.s);
    // check the top candidate and the next one (shown if the top one turns out inactive)
    for(const m of all.slice(0,2)) if(m?.pid&&!athleteChecked(sp,m.pid)&&!msCardPending.has(athInjKey(sp,m.pid))) ids.push(m.pid);
  }
  if(!ids.length) return;
  const uniq=[...new Set(ids)];
  uniq.forEach(id=>msCardPending.add(athInjKey(sp,id)));
  Promise.all(uniq.map(id=>athleteInactiveMS(sp,id))).then(()=>{uniq.forEach(id=>msCardPending.delete(athInjKey(sp,id)));if(sport===sp)render(true)});
}
function streakOf(x){const m=/^([WL])(\d+)$/.exec(x?.streak||'');return m?{w:m[1]==='W',n:+m[2]}:null}
function cardStreak(g){
  const st=stNow(sport); if(!st||!ST_PATH[sport]) return null;
  const ss=g.teams.map(t=>{const x=stFind(st,t);return {t,s:streakOf(x)}}).filter(o=>o.s);
  const w=ss.filter(o=>o.s.w&&o.s.n>=3).sort((a,b)=>b.s.n-a.s.n)[0];
  if(w) return '🔥 '+w.t.name+' '+w.s.n+' straight';
  const l=ss.filter(o=>!o.s.w&&o.s.n>=5).sort((a,b)=>b.s.n-a.s.n)[0];
  if(l) return '🧊 '+l.t.name+' lost '+l.s.n+' straight';
  return null;
}
function athStamp(){
  let done=0,bad=0;
  for(const h of athInjMemo.values()){if(h.done)done++;if(h.bad)bad++;}
  return done+':'+bad;
}

// === slate-refresh (main 17813-18050) ===
const ET_YMD_FMT=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
function etParts(d=new Date()){
  const p=ET_YMD_FMT.formatToParts(d);
  const g=t=>+p.find(x=>x.type===t).value;
  return {y:g('year'),m:g('month'),d:g('day')};
}
const etYmd=d=>{
  const x=d instanceof Date?d:new Date(d);
  if(Number.isNaN(x.getTime()))return '';
  const t=etParts(x);
  return `${t.y}${String(t.m).padStart(2,'0')}${String(t.d).padStart(2,'0')}`;
};
function etShift(n){
  const t=etParts();
  const dt=new Date(Date.UTC(t.y,t.m-1,t.d+n,12));
  return `${dt.getUTCFullYear()}${String(dt.getUTCMonth()+1).padStart(2,'0')}${String(dt.getUTCDate()).padStart(2,'0')}`;
}
const slateDay=g=>etYmd(g?.date);
const SCORE_MONTH_LIMIT=500, CFB_DAY_LIMIT=300, UPCOMING_MS=10*60e3;
let slateReady=false, upcomingAt=0;
function slateWindow(cfg){
  const days=[];
  for(let i=-(cfg.behind||14);i<=(cfg.ahead||14);i++) days.push(etShift(i));
  return {days, daySet:new Set(days)};
}
function loadDayCache(sp){
  const raw=load('scoreboardDays-v1-'+sp,null);
  const days={};
  if(raw&&raw.days) for(const [k,list] of Object.entries(raw.days)){
    days[k]=(list||[]).map(g=>({...g,date:new Date(g.date),slate:g.slate||k}));
  }
  return {days, upcomingAt:raw?.upcomingAt||0};
}
function saveDayCache(sp,days,at){
  const out={};
  for(const [k,list] of Object.entries(days)) out[k]=(list||[]).map(g=>({...g,date:g.date.toISOString(),slate:g.slate||k}));
  save('scoreboardDays-v1-'+sp,{upcomingAt:at,days:out});
}

// Standings-only conference toggle (outside the playoff window)
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-pp-st-conf]');
  if (!b) return;
  e.preventDefault();
  ppStConfSport = sport;
  ppStConfIdx = +b.dataset.ppStConf || 0;
  ppRender();
});
function gamesByDay(list){
  const days={};
  for(const g of list||[]){
    const k=g.slate||slateDay(g);
    if(!k) continue;
    (days[k]||(days[k]=[])).push(g);
  }
  return days;
}
function settledDay(list){return Array.isArray(list)&&list.every(g=>g.state==='post')}
async function fetchScoreDay(url,ds,limit){
  try{return await getJSON(`${url}?dates=${ds}&limit=${limit}`);}
  catch{return null;}
}
function bucketGames(data,dayKey,sp=sport){
  const list=parse(data||{events:[]},sp);
  for(const g of list) g.slate=dayKey||slateDay(g);
  return list;
}
async function fetchScoreMonth(url,ym,wantDays,sp=sport){
  let data=null;
  try{data=await getJSON(url+'?dates='+ym+'&limit='+SCORE_MONTH_LIMIT);}catch{}
  const events=data?.events||[];
  if(!data||events.length>=SCORE_MONTH_LIMIT){
    const days=[...wantDays].filter(ds=>ds.startsWith(ym));
    const parts=await runBatched(days,async ds=>{
      const day=await fetchScoreDay(url,ds,SCORE_MONTH_LIMIT);
      return day?{ds,games:bucketGames(day,ds,sp)}:null;
    },6);
    return parts.filter(Boolean);
  }
  const buckets=new Map();
  for(const g of bucketGames(data,null,sp)){
    if(!wantDays.has(g.slate)) continue;
    if(!buckets.has(g.slate)) buckets.set(g.slate,[]);
    buckets.get(g.slate).push(g);
  }
  return [...wantDays].filter(ds=>ds.startsWith(ym)).map(ds=>({ds,games:buckets.get(ds)||[]}));
}
async function loadSlate(key,cfg,wantDays,full){
  const url=API+cfg.path+'/scoreboard';
  const next={};
  if(key==='cfb'||!full){
    const limit=key==='cfb'?CFB_DAY_LIMIT:SCORE_MONTH_LIMIT;
    const parts=await runBatched([...wantDays],async ds=>{
      const day=await fetchScoreDay(url,ds,limit);
      return day?{ds,games:bucketGames(day,ds,key)}:null;
    },6);
    for(const part of parts) if(part) next[part.ds]=part.games;
    return next;
  }
  const months=[...new Set([...wantDays].map(ds=>ds.slice(0,6)))];
  const parts=await Promise.all(months.map(ym=>fetchScoreMonth(url,ym,wantDays,key)));
  for(const list of parts) for(const part of list) next[part.ds]=part.games;
  return next;
}
function flattenDays(days,bounds){
  const seen=new Set(), found=[];
  for(const ds of bounds.days){
    for(const g of days[ds]||[]){
      if(seen.has(g.id)) continue;
      seen.add(g.id);
      found.push(g);
    }
  }
  return found;
}

function gamesSig(list){
  try{ return (list||[]).map(g=>[g.id,g.state,g.detail||'',(g.teams||[]).map(t=>t.score).join('-'),g.clock||'',g.period||'',g.sit?.dd||'',g.sit?.play||'',g.spread||'',g.total||'',g.poly||'',g.weather||''].join(':')).join('|'); }catch{ return String(Math.random()); }
}
async function _coreRefresh(opts){
  const silent=!!(opts&&opts.silent===true);
  clearTimeout(timer);
  const manual=refreshManual; refreshManual=false;
  if(!silent) loadBegin();
  const mine=++request,key=sport;
  const _sportInflight=(sportFetchInflight.get(key));
  if(_sportInflight){ try{ await _sportInflight; }catch{} if(mine!==request||key!==sport){ if(!silent) loadCount=Math.max(0,loadCount-1); return; } }
  const cfg=SPORTS[key];
  try{
    const bounds=slateWindow(cfg);
    const cachedDays=loadDayCache(key);
    const days=slateReady?gamesByDay(games):{...cachedDays.days};
    if(!slateReady&&!upcomingAt) upcomingAt=cachedDays.upcomingAt||0;
    const full=!slateReady;
    const want=new Set();
    const today=etShift(0), yesterday=etShift(-1);
    if(full){
      for(const ds of bounds.days){
        const past=ds<yesterday;
        if(key==='cfb'&&past&&Object.prototype.hasOwnProperty.call(days,ds)&&settledDay(days[ds])) continue;
        want.add(ds);
      }
    }else{
      const live=new Set([today,yesterday]);
      for(const g of games) if(g.state==='in') live.add(g.slate||slateDay(g));
      for(const ds of live) if(bounds.daySet.has(ds)) want.add(ds);
      if(Date.now()-upcomingAt>=UPCOMING_MS){
        for(const ds of bounds.days) if(ds>today) want.add(ds);
      }
    }
    const fetched=want.size?await loadSlate(key,cfg,want,full):{};
    if(mine!==request){loadCount=Math.max(0,loadCount-1);return;}
    let replaced=0;
    for(const ds of want){
      if(!Object.prototype.hasOwnProperty.call(fetched,ds)) continue;
      days[ds]=fetched[ds];
      replaced++;
    }
    for(const ds of Object.keys(days)) if(!bounds.daySet.has(ds)) delete days[ds];
    const found=flattenDays(days,bounds);
    if(full&&!replaced&&!found.length) throw Error('scores');
    if(replaced) slateReady=true;
    if(full||Date.now()-upcomingAt>=UPCOMING_MS) upcomingAt=Date.now();
    if(mine!==request||key!==sport){loadCount=Math.max(0,loadCount-1);return;}
    const prev=new Map(games.map(x=>[x.id,x]));
    const _gotFreshData=replaced>0;
    const _freshSnap=!!(_gotFreshData && updated && isSnapshotFresh(updated));
    if(_freshSnap){ // only fire live/final moments when new data arrived AND previous snapshot came from a fresh poll (<=3m)
      for(const g of found){
        const o=prev.get(g.id);
        if(!o||o.state!=='in'||g.state!=='in')continue;
        const ch=g.teams.map((t,i)=>String(t.score)!==String(o.teams?.[i]?.score));
        if(ch.some(Boolean)) flashMap.set(String(g.id),{at:Date.now(),ch});
      }
      try{laTrack(prev,found,updated,key);}catch(e){}
      try{laSitDetect(prev,found,updated,key);}catch(e){}
      try{ if(typeof window.__v3RecordDelta==='function') window.__v3RecordDelta(prev,found,key,updated); }catch{}
    }else if(_gotFreshData){
      // First real fetch after a stale/offline gap: silently clear any lingering grace/flash state so finished games go straight to Results
      for(const g of found){
        if(g.state!=='in'){ try{ laFinal.delete(laFwKey(String(g.id),key)); laRuns.delete(String(g.id)); }catch{} }
      }
    }
    for(const g of found){const o=prev.get(g.id);if(o&&o.state===g.state){g.weather=o.weather;g.weatherLong=o.weatherLong;if(o.poly)g.poly=o.poly;if(o.pmMkts)g.pmMkts=o.pmMkts;}}
    try{ if(typeof recordWinProbSwings==='function') recordWinProbSwings(found,key); }catch{}
    const _changed=gamesSig(found)!==gamesSig(games);
    games=found; if(key==='ufc') buildUfcEventMap(found);
    if(_gotFreshData) updated=new Date();
    try{ memPutSport(key,found,{updatedAt:_gotFreshData?Date.now():(updated?updated.getTime():0),slateReady,upcomingAt}); }catch{}
    if(!/^\d+ (games?|fights?)/.test($('note').textContent)) $('note-txt').textContent=updatedNoteText();
    carryClosingLines(found,key);
    recordOdds(found,key);
    save('games-'+key,found.map(g=>({...g,date:g.date.toISOString()})));
    saveLiveCount(key,found);
    saveDayCache(key,days,upcomingAt);
    if(!silent||_changed||sportLoading) render();
    if(_gotFreshData) markSnapshotFresh(updated.getTime());
    const extrasBefore=extrasKey(found);
    addExtras(found,cfg,key).then(()=>{if(mine===request&&key===sport){if(extrasKey(found)!==extrasBefore)render(true);refreshOpenDetail();}});
  }catch(err){
    if(mine!==request){loadCount=Math.max(0,loadCount-1);return;}
    $('note-txt').textContent=games.length?'Showing saved scores. Check connection.':'Couldn’t load scores. Check connection. ('+err.message+')';
  }
  if(!silent) loadEnd(mine===request, manual);
  else if(mine===request) sportLoading=false;
  const pollDelay=(typeof nextPollDelay==='function')?nextPollDelay(games,key):(games.some(g=>g.state==='in')?25000:120000);
  window.__pollCadenceMs=pollDelay;
  if(!document.hidden && !window.__v3SimActive)timer=setTimeout(()=>refresh({silent:true}),pollDelay);
  try{ prewarmKick(); }catch{}
}

function nextPollDelay(list,sp){
  const live=(list||[]).filter(g=>g&&g.state==='in');
  if(!live.length) return 120000;
  if(!FEATURES.adaptivePolling || (typeof getSettings==='function' && getSettings().adaptivePolling===false)) return 25000;
  const fast=live.some(g=>{
    try{
      if(isRedZoneGame(g)||isCrunchGame(g)||fbImpactState(g)) return true;
      if(typeof isClosingMinutes==='function' && isClosingMinutes(g,sp||sport)) return true;
      if(computeSweatIndex(g,sp)>=72) return true;
      if(watchedGames&&watchedGames[(sp||sport)+':'+g.id]) return true;
      if(g.teams&&g.teams.some(t=>isFav(t.name))) return true;
    }catch{}
    return false;
  });
  if(fast) return 15000;
  const activePlay=live.some(g=>{
    try{
      if(typeof isGameBreak==='function' && isGameBreak(g)) return false;
      const a=parseFloat(g.teams?.[0]?.score), h=parseFloat(g.teams?.[1]?.score);
      const blow=Number.isFinite(a)&&Number.isFinite(h)&&Math.abs(a-h)>=(sp==='nba'?24:(sp==='nfl'||sp==='cfb'?21:(sp==='nhl'||sp==='mlb'?5:20)))&&(+g.period||0)>=3;
      return !blow;
    }catch{}
    return true;
  });
  return activePlay?20000:30000;
}

// === weather (main 18051-18281) ===
const memo=new Map();
const inflight=new Map();
function cached(url,minutes){
  const hit=memo.get(url);
  if(hit&&Date.now()-hit.at<minutes*6e4)return Promise.resolve(hit.data);
  const pending=inflight.get(url);
  if(pending)return pending;
  const p=getJSON(url).then(d=>{memo.set(url,{at:Date.now(),data:d});return d}).catch(e=>{memo.delete(url);throw e}).finally(()=>inflight.delete(url));
  inflight.set(url,p);
  return p;
}

const GAME_HOURS={nfl:3.25,cfb:3.5,nba:2.5,ufc:4,nhl:2.75};
const US_STATES={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
function wxInfo(code,isDay=1){
  if(code===0)return [isDay?ICONS.sun:ICONS.moon,isDay?'Sunny':'Clear'];
  if(code<=2)return [isDay?ICONS.partly:ICONS.cloud,'Partly cloudy'];
  if(code===3)return [ICONS.cloud,'Cloudy'];
  if(code<=48)return [ICONS.fog,'Fog'];
  if(code<=57)return [ICONS.drizzle,'Drizzle'];
  if(code<=67)return [ICONS.rain,'Rain'];
  if(code<=77)return [ICONS.snow,'Snow'];
  if(code<=82)return [ICONS.rain,'Showers'];
  if(code<=86)return [ICONS.snowShower,'Snow showers'];
  return [ICONS.storm,'Thunderstorms'];
}
// ---- Open-Meteo access: persistent cache, queue (max 2 at a time, spaced), 429 backoff ----
const OM_STORE='om-cache-v1';
const omMemo=new Map();
const omInflight=new Map();
const omFailUntil=new Map();
let omStore=null;
function omLoadStore(){
  if(omStore)return omStore;
  omStore=load(OM_STORE,{})||{};
  const cutoff=Date.now()-10*864e5;
  for(const k of Object.keys(omStore)) if(!omStore[k]||omStore[k].at<cutoff) delete omStore[k];
  return omStore;
}
let omSaveTimer=null;
function omSaveStore(){
  clearTimeout(omSaveTimer);
  omSaveTimer=setTimeout(()=>{try{localStorage.setItem(OM_STORE,JSON.stringify(omStore))}catch{try{localStorage.removeItem(OM_STORE)}catch{}}},400);
}
function omGet(key,ttl){
  const m=omMemo.get(key)||omLoadStore()[key];
  if(m&&Date.now()-m.at<ttl){omMemo.set(key,m);return m.data}
  return undefined;
}
function omSet(key,data){
  const rec={at:Date.now(),data};
  omMemo.set(key,rec);
  omLoadStore()[key]=rec;
  omSaveStore();
}
const omQueue=[];
let omActive=0,omNextAt=0,omBlockedUntil=0,omBackoff=5000,omTimer=null;
const OM_MAX=2,OM_GAP=350;
const omSleep=ms=>new Promise(r=>setTimeout(r,ms));
function omPump(){
  clearTimeout(omTimer);
  if(omActive>=OM_MAX||!omQueue.length)return;
  const wait=Math.max(omNextAt,omBlockedUntil)-Date.now();
  if(wait>0){omTimer=setTimeout(omPump,wait);return}
  const job=omQueue.shift();
  omActive++;
  omNextAt=Date.now()+OM_GAP;
  (async()=>{
    try{
      for(let attempt=0;;attempt++){
        const w=omBlockedUntil-Date.now();
        if(w>0)await omSleep(w);
        const data=await apiFetch(job.url,{timeoutMs:9000,ttlMs:0});
        omBackoff=5000;
        job.resolve(data);
        return;
      }
    }catch(e){job.reject(e)}
    finally{omActive--;setTimeout(omPump,OM_GAP)}
  })();
  if(omActive<OM_MAX&&omQueue.length)omTimer=setTimeout(omPump,OM_GAP);
}
function omFetch(url){
  return new Promise((resolve,reject)=>{omQueue.push({url,resolve,reject});omPump()});
}
// Cached + deduped request. On failure, don't retry the same URL for 10 minutes.
function omCached(key,url,ttl){
  const hit=omGet(key,ttl);
  if(hit!==undefined)return Promise.resolve(hit);
  if(omInflight.has(key))return omInflight.get(key);
  if((omFailUntil.get(key)||0)>Date.now())return Promise.reject(Error('cooldown'));
  const p=omFetch(url).then(d=>{omSet(key,d);return d}).catch(e=>{omFailUntil.set(key,Date.now()+10*6e4);throw e}).finally(()=>omInflight.delete(key));
  omInflight.set(key,p);
  return p;
}
const geoInflight=new Map();
async function locate(g){
  const st=(g.st||'').toUpperCase();
  const key=`geo2-${g.city}-${st}`.toLowerCase();
  let p=load(key,null);
  if(p)return p;
  if(geoInflight.has(key))return geoInflight.get(key);
  const job=(async()=>{
    const stateName=US_STATES[st];
    const url=`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(g.city)}&count=10${stateName?'&countryCode=US':''}`;
    const geo=await omCached('geo|'+url,url,30*864e5);
    const res=geo.results||[];
    const hit=(stateName&&res.find(r=>r.admin1===stateName))||res[0];
    if(!hit)return null;
    p={latitude:hit.latitude,longitude:hit.longitude};
    save(key,p);
    return p;
  })().finally(()=>geoInflight.delete(key));
  geoInflight.set(key,job);
  return job;
}
const WX_PARAMS='hourly=temperature_2m,precipitation_probability,weather_code,is_day&current=temperature_2m,weather_code,is_day&temperature_unit=fahrenheit&timeformat=unixtime';
function wxTTL(g,end){
  const now=Date.now();
  if(g.state==='post'&&now>end+6*3600000)return 7*864e5; // archive: past results rarely change
  return 45*6e4; // forecasts / live
}
function applyWeather(g,w,start,end,sp=sport){
  let temp,code,isDay,rain=null,tag;
  if(g.state==='in'&&w.current){
    temp=w.current.temperature_2m;code=w.current.weather_code;isDay=w.current.is_day;tag='Now';
  }else{
    const h=w.hourly;if(!h?.time)return;
    const from=Math.floor(start/3600000)*3600000;
    const idx=h.time.map((t,i)=>[t*1000,i]).filter(([t])=>t>=from&&t<end).map(([,i])=>i);
    if(!idx.length && g.state==='in'){
      let best=0,min=Infinity,nowMs=Date.now();
      h.time.forEach((t,i)=>{const d=Math.abs(t*1000-nowMs);if(d<min){min=d;best=i;}});
      idx.push(best);
    }
    if(!idx.length)return;
    const temps=idx.map(i=>h.temperature_2m[i]).filter(v=>v!=null);
    if(!temps.length)return;
    temp=temps.reduce((a,b)=>a+b,0)/temps.length;
    code=Math.max(...idx.map(i=>h.weather_code[i]??0));
    isDay=h.is_day[idx[Math.floor(idx.length/2)]]??1;
    if(g.state==='pre')rain=Math.max(...idx.map(i=>h.precipitation_probability?.[i]??0));
    tag=g.state==='pre'?'Gametime':sp==='ufc'?'Fight':'Game';
  }
  const [icon,label]=wxInfo(code,isDay);
  const t=Math.round(temp);
  const indoor=g.indoor?' '+ICONS.stadium:'';
  g.wxCode=Number.isFinite(code)?code:null;
  g.wxTemp=Number.isFinite(t)?t:null;
  g.wxIsDay=isDay!=null?isDay:null;
  g.weather=icon+' '+t+'°'+(g.state==='in'?' · live':'')+(rain>=20?' · '+rain+'%':'')+indoor;
  g.weatherLong=(tag==='Now'?'Current':tag==='Gametime'?'Gametime forecast':'Weather during '+(sp==='ufc'?'fight':'game'))+': '+icon+' '+t+'°F '+label+(rain!=null?' · '+rain+'% precip':'')+(g.indoor?' · Indoor':'');
}
// NBA and NHL are always indoors: no Indoor tag on cards or in the popup (Matt, Dec 16), and never call Open-Meteo (forecast or geocoding).
const indoorSport=(sp=sport)=>sp==='nba'||sp==='nhl';
function markIndoor(list,sp=sport){ if(indoorSport(sp)) for(const g of list){g.weather='';g.weatherLong='';} }
async function weather(g,sp=sport){
  if(!g.city||sp==='ufc'||indoorSport(sp))return;
  await weatherAll([g],sp);
}
// Batch weather for a list of games: dedupe by venue+dates, use multi-location requests.
async function weatherAll(list,sp=sport){
  if(sp==='ufc')return;
  if(indoorSport(sp)){markIndoor(list,sp);return}
  const now=Date.now();
  const jobs=[];
  for(const g of list){
    if(!g.city)continue;
    const start=g.date.getTime();
    const end=start+(GAME_HOURS[sp]||3)*3600000;
    if(g.state==='pre'&&start-now>168*3600000){
      // Matt: upcoming forecasts only within 7 days
      g.weather='';
      g.weatherLong=g.indoor?'Indoor':'Forecast available closer to kickoff';
      continue;
    }
    if(now-start>90*864e5)continue;
    jobs.push({g,start,end});
  }
  await Promise.allSettled(jobs.map(async j=>{j.p=await locate(j.g).catch(()=>null)}));
  const groups=new Map();
  for(const j of jobs){
    if(!j.p)continue;
    j.lat=(+j.p.latitude).toFixed(3);j.lon=(+j.p.longitude).toFixed(3);
    j.d0=new Date(j.start).toISOString().slice(0,10);
    j.d1=new Date(j.end).toISOString().slice(0,10);
    j.key=`wx|${j.lat},${j.lon}|${j.d0}|${j.d1}`;
    j.ttl=wxTTL(j.g,j.end);
    const hit=omGet(j.key,j.ttl);
    if(hit!==undefined){try{applyWeather(j.g,hit,j.start,j.end,sp)}catch{}continue}
    const gk=`${j.d0}|${j.d1}`;
    if(!groups.has(gk))groups.set(gk,new Map());
    const locs=groups.get(gk);
    const lk=`${j.lat},${j.lon}`;
    if(!locs.has(lk))locs.set(lk,[]);
    locs.get(lk).push(j);
  }
  const tasks=[];
  for(const [gk,locs] of groups){
    const [d0,d1]=gk.split('|');
    const entries=[...locs.entries()];
    for(let i=0;i<entries.length;i+=50){
      const chunk=entries.slice(i,i+50);
      tasks.push((async()=>{
        // if every location in chunk is already being fetched, fall through to per-key inflight
        const lats=chunk.map(([lk])=>lk.split(',')[0]).join(',');
        const lons=chunk.map(([lk])=>lk.split(',')[1]).join(',');
        const url=`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&${WX_PARAMS}&start_date=${d0}&end_date=${d1}`;
        const bkey='batch|'+url;
        let data;
        try{
          if(chunk.length===1){
            const j0=chunk[0][1][0];
            data=[await omCached(j0.key,url,j0.ttl)];
          }else{
            if(omInflight.has(bkey)) data=await omInflight.get(bkey);
            else if((omFailUntil.get(bkey)||0)>Date.now()) return;
            else{
              const pr=omFetch(url).then(d=>{const arr=Array.isArray(d)?d:[d];chunk.forEach(([lk,js],n)=>{if(arr[n])omSet(js[0].key,arr[n])});return arr}).catch(e=>{omFailUntil.set(bkey,Date.now()+10*6e4);throw e}).finally(()=>omInflight.delete(bkey));
              omInflight.set(bkey,pr);
              data=await pr;
            }
          }
        }catch{return}
        chunk.forEach(([lk,js],n)=>{const w=data&&data[n];if(!w)return;for(const j of js){try{applyWeather(j.g,w,j.start,j.end)}catch{}}});
      })());
    }
  }
  await Promise.allSettled(tasks);
}

// === markets-odds (main 18282-18709) ===
const PM_TTL=3*60e3;
function pmList(v){
  if(Array.isArray(v)) return v;
  try{return JSON.parse(v||'[]')}catch{return []}
}
function hydratePmMarket(m){
  if(!m||m.names) return m;
  const names=pmList(m.outcomes).map(s=>String(s).toLowerCase());
  const prices=pmList(m.outcomePrices).map(Number);
  m.names=names;
  m.prices=prices;
  return m;
}
function hydratePmEvents(events){
  for(const ev of events||[]) for(const m of ev.markets||[]) hydratePmMarket(m);
  return events;
}
function extrasKey(list){
  return (list||[]).map(g=>(g.weather||'')+'\t'+(g.poly||'')+'\t'+(g.pmMkts||[]).map(m=>(m.outcomePrices||'')+'|'+(m.line??'')).join(',')).join('\n');
}
function slimPmEvent(ev){
  return {title:ev.title||'',endDate:ev.endDate||'',markets:(ev.markets||[]).map(m=>{
    const outcomes=typeof m.outcomes==='string'?m.outcomes:JSON.stringify(m.outcomes||[]);
    const outcomePrices=typeof m.outcomePrices==='string'?m.outcomePrices:JSON.stringify(m.outcomePrices||[]);
    return hydratePmMarket({
      sportsMarketType:m.sportsMarketType||'',
      question:m.question||'',
      line:m.line,
      outcomes,
      outcomePrices
    });
  })};
}
async function fetchPolymarket(series){
  const events=[];
  for(let offset=0;offset<500;offset+=100){
    const page=await getJSON(`https://gamma-api.polymarket.com/events?series_id=${encodeURIComponent(series)}&active=true&closed=false&limit=100&offset=${offset}`);
    const list=Array.isArray(page)?page:[];
    for(const ev of list) events.push(slimPmEvent(ev));
    if(list.length<100) break;
  }
  save('pm-v1-'+series,{at:Date.now(),events:events.map(ev=>({title:ev.title,endDate:ev.endDate,markets:(ev.markets||[]).map(m=>({sportsMarketType:m.sportsMarketType,question:m.question,line:m.line,outcomes:m.outcomes,outcomePrices:m.outcomePrices}))}))});
  return events;
}
async function polymarketEvents(series){
  const hit=load('pm-v1-'+series,null);
  const cachedEvents=hit&&Array.isArray(hit.events)?hit.events:null;
  if(cachedEvents&&Date.now()-hit.at<PM_TTL) return hydratePmEvents(cachedEvents);
  if(cachedEvents){
    fetchPolymarket(series).then(events=>{
      if(sport&&SPORTS[sport]?.series===series){
        const before=extrasKey(games);
        for(const g of games){g.pmMkts=[];g.poly='';}
        polymarket(games,series,events).then(()=>{carryClosingLines(games);recordOdds(games);if(extrasKey(games)!==before)render(true)});
      }
    }).catch(()=>{});
    return hydratePmEvents(cachedEvents);
  }
  return fetchPolymarket(series);
}
function exactTeamIndex(names,candidate){
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\s]/g,'').replace(/\s+/g,' ').trim();
  const target=norm(candidate); if(!target) return -1;
  const exact=names.findIndex(o=>norm(o)===target);
  if(exact>=0) return exact;
  const rx=new RegExp('\\b'+target.replace(/[.*+?^$|()[\]\\{}]/g,'\\$&')+'\\b');
  return names.findIndex(o=>rx.test(norm(o)));
}
function wordBoundaryMatch(text,candidate){
  const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9\s]/g,'').replace(/\s+/g,' ').trim();
  const t=norm(text), c=norm(candidate); if(!t||!c) return false;
  const rx=new RegExp('\\b'+c.replace(/[.*+?^$|()[\]\\{}]/g,'\\$&')+'\\b');
  return rx.test(t);
}
async function polymarket(list,series,ready,sp=sport){
  if(!series)return;
  try{
    const events=hydratePmEvents(ready||await polymarketEvents(series));
    for(const g of list){
      if(g.state==='post')continue;
      const nicks=g.teams.map(t=>t.nick.toLowerCase());
      const locs=g.teams.map(t=>(t.loc||'').toLowerCase());
      if(nicks.some(n=>!n))continue;
      const evMatchesGame=(ev)=>{
        const tt=ev.title||'';
        if(nicks.every(n=>wordBoundaryMatch(tt,n))) return true;
        if(sp==='cfb'&&locs.every(Boolean)&&locs.every(l=>wordBoundaryMatch(tt,l))) return true;
        for(const m of ev.markets||[]){
          hydratePmMarket(m);
          if(m.sportsMarketType==='spreads'||m.sportsMarketType==='totals') continue;
          const names=m.names||[];
          if(names.length!==2) continue;
          let at=nicks.map(n=>exactTeamIndex(names,n));
          if(sp==='cfb'&&(at[0]<0||at[1]<0||at[0]===at[1])&&locs.every(Boolean)) at=locs.map(n=>exactTeamIndex(names,n));
          if(at[0]>=0&&at[1]>=0&&at[0]!==at[1]) return true;
        }
        return false;
      };
      for(const ev of events){
        if(Math.abs(new Date(ev.endDate)-g.date)>12*864e5)continue;
        if(/more markets/i.test(ev.title||'')) {
          const tt=ev.title||'';
          if(nicks.every(n=>wordBoundaryMatch(tt,n))) for(const m of ev.markets||[]) if(m.sportsMarketType==='spreads'||m.sportsMarketType==='totals') (g.pmMkts||(g.pmMkts=[])).includes(m)||g.pmMkts.push(hydratePmMarket(m));
          continue;
        }
        if(!evMatchesGame(ev)) continue;
        for(const m of ev.markets||[]){
          hydratePmMarket(m);
          if(m.sportsMarketType==='spreads'||m.sportsMarketType==='totals'){ (g.pmMkts||(g.pmMkts=[])).includes(m)||g.pmMkts.push(m); continue; }
          if(sp==='cfb' && m.question!==ev.title) continue;
          const names=m.names||[];
          const prices=m.prices||[];
          let at=nicks.map(n=>exactTeamIndex(names,n));
          if(sp==='cfb' && (at[0]<0 || at[1]<0 || at[0]===at[1])){
            if(locs.every(Boolean)) at=locs.map(n=>exactTeamIndex(names,n));
          }
          if(names.length===2&&at[0]>=0&&at[1]>=0&&at[0]!==at[1]&&!g.poly)
            g.poly=at.map((j,i)=>g.teams[i].name+' '+Math.round(prices[j]*100)+'%').join(' · ');
        }
      }
    }
  }catch{}
}

function addExtras(list,cfg,sp=sport){
  const outdoor=list.filter(g=>g.city&&sp!=='ufc'&&!indoorSport(sp));
  markIndoor(list,sp);
  const now=Date.now();
  const soon=outdoor.filter(g=>g.state==='in' || Math.abs(g.date.getTime()-now)<24*3600000);
  const later=outdoor.filter(g=>g.state!=='in' && Math.abs(g.date.getTime()-now)>=24*3600000);
  const soonP=weatherAll(soon,sp);
  const laterP=Promise.allSettled([weatherAll(later,sp),...(cfg.series?[polymarket(list,cfg.series,null,sp)]:[])]).then(()=>{if(sp===sport&&list===games){carryClosingLines(list,sp);recordOdds(list,sp);}});
  return Promise.allSettled([soonP, laterP]);
}

const isFav=name=>(favs[sport]||[]).includes(name);
function klTeamIsFav(t, sp){
  try{
    if(!t) return false;
    const list=(favs[sp||sport]||[]);
    if(!Array.isArray(list) || !list.length) return false;
    return [t.name, t.nick, t.full, t.abbr].some(k=>k && list.includes(k));
  }catch{ return false; }
}
const dayName=d=>{
  const near={[ymd(offset(-1))]:'Yesterday',[ymd(offset(0))]:'Today',[ymd(offset(1))]:'Tomorrow'};
  return near[ymd(d)]||dayText(d);
};

let ufcEventMap=new Map(), ufcEventMapRef=null;
function buildUfcEventMap(list){
  const m=new Map();
  for(const x of list||[]){
    if(!x||!x.event||!x.date) continue;
    const t=x.date instanceof Date?x.date.getTime():new Date(x.date).getTime();
    if(!Number.isFinite(t)) continue;
    let rec=m.get(x.event);
    if(!rec){rec={count:0,min:Infinity,max:-Infinity,mid:0};m.set(x.event,rec);}
    rec.count++; if(t<rec.min) rec.min=t; if(t>rec.max) rec.max=t;
  }
  for(const rec of m.values()) rec.mid=(rec.min+rec.max)/2;
  ufcEventMap=m; ufcEventMapRef=list;
  return m;
}
function ufcCardType(g){
  if(sport!=='ufc') return null;
  const txt=((g.event||'')+(g.notes||'')+(g.detail||'')).toLowerCase();
  if(/champ|title|belt/.test(txt)) return 'champ';
  if(ufcEventMapRef!==games) buildUfcEventMap(games);
  const info=ufcEventMap.get(g.event);
  if(!info||info.count<2) return 'main';
  const isMain=g.date.getTime()>=info.mid;
  if(isMain && /ufc\s*\d{2,}/i.test(g.event||'')) return 'champ';
  return isMain ? 'main' : 'prelim';
}
// Numbered UFC events (e.g. "UFC 324"): label with the event number instead of Title/Championship
function ufcNumberLabel(g){
  if(sport!=='ufc') return '';
  const m=String(g.event||'').match(/\bUFC\s+(\d{2,3})\b/i);
  return m?'UFC '+m[1]:'';
}
function ufcChampLabel(g,long){
  if(ufcCardType(g)!=='champ') return null;
  return ufcNumberLabel(g) || (long?'Championship fight':'Title');
}
function ufcGlow(g){
  const t=ufcCardType(g);
  if(t==='champ') return '#fbbf24';
  if(t==='prelim') return '#10b981';
  return '#ef4444';
}

const FLASH_MS=800;
const flashMap=new Map();
function flashInfo(g){
  const f=flashMap.get(String(g.id));
  if(!f)return null;
  const el=Date.now()-f.at;
  if(el>=FLASH_MS){flashMap.delete(String(g.id));return null}
  return {el,ch:f.ch};
}
// Favorites Ticket: 2–3 moneyline legs from upcoming games, each ≥51% on Polymarket (already loaded data only)
function teamPct(g,t){
  if(!g.poly)return null;
  const part=g.poly.split(' · ').find(p=>p.toUpperCase().startsWith(t.name.toUpperCase()+' '));
  const n=part?parseFloat(part.replace(/.*\s/,'')):NaN;
  return Number.isFinite(n)?n:null;
}
const mlNum=v=>{const n=parseFloat(String(v??'').replace(/[^\d.+-]/g,''));return Number.isFinite(n)&&Math.abs(n)>=100?n:null};
const mlDecimal=ml=>ml>0?1+ml/100:1+100/Math.abs(ml);
const fmtAm=n=>n>0?'+'+n:String(n);
function legOdds(L){
  const m=String(L.market||'ml').toLowerCase();
  if(m==='ml'){const n=mlNum(L.line);if(n!=null)return n;}
  return -110; // spread/total (or missing ML): standard juice
}
function legResult(L,g){
  if(!g||g.state!=='post')return '';
  const pick=String(L.pick||'').toUpperCase();
  const i=g.teams.findIndex(t=>t.name.toUpperCase()===pick||(t.full||'').toUpperCase().includes(pick)&&pick.length>2);
  const m=String(L.market||'ml').toLowerCase();
  const sc=g.teams.map(t=>parseFloat(t.score));
  if(m==='total'){
    const mt=String(L.line||'').match(/([OU])\w*\s*([\d.]+)/i); if(!mt||sc.some(isNaN))return '';
    const tot=sc[0]+sc[1], num=+mt[2]; if(tot===num)return 'push';
    return (mt[1].toUpperCase()==='O')===(tot>num)?'win':'loss';
  }
  if(i<0)return '';
  if(m==='spread'){
    const ln=parseFloat(L.line); if(isNaN(ln)||sc.some(isNaN))return '';
    const diff=sc[i]+ln-sc[1-i]; return diff===0?'push':diff>0?'win':'loss';
  }
  return g.teams[i].winner?'win':g.teams[1-i].winner?'loss':'';
}
const TRACK_KEY='odds-track-v1';
let trackStore=null;
function trackGet(){ if(!trackStore) trackStore=load(TRACK_KEY,{})||{}; return trackStore; }
function spreadVal(str){
  const m=String(str||'').match(/^(.+?)\s+([+-]?\d+(?:\.\d+)?|EVEN|PK)$/i);
  if(!m) return null;
  const v=/even|pk/i.test(m[2])?0:parseFloat(m[2]);
  return {team:m[1].trim().toUpperCase(), v};
}
function pctArr(g){ return g.teams.map(t=>g.poly?teamPct(g,t):null); }
function snapStr(g){
  const [pa,ph]=pctArr(g);
  return [g.spread||'', g.total||'', g.teams[0].ml??'', g.teams[1].ml??'', pa??'', ph??''].join('|');
}
function recordOdds(list,sp=sport){
  try{
    const st=trackGet(), bag=st[sp]||(st[sp]={}), now=Date.now();
    for(const g of list){
      const id=String(g.id);
      if(g.state==='post'){ if(bag[id]) delete bag[id]; continue; }
      if(g.state!=='pre'||g.date.getTime()<now-8*3600e3) continue;
      if(!g.spread && g.teams.every(t=>t.ml===''||t.ml==null) && !g.poly) continue;
      const sn=snapStr(g), rec=bag[id];
      if(!rec){ bag[id]={o:sn, h:[], d:g.date.getTime()}; continue; }
      const [npa,nph]=pctArr(g);
      if(npa!=null){ // first time % is seen becomes the baseline for %
        const ov=rec.o.split('|');
        if(ov[4]===''&&ov[5]===''){ ov[4]=String(npa); ov[5]=String(nph??''); rec.o=ov.join('|');
          rec.h=rec.h.map(x=>{const y=x.split('|'); if(y[4]===''&&y[5]===''){y[4]=ov[4];y[5]=ov[5];} return y.join('|');}); }
      }
      const last=rec.h.length?rec.h[rec.h.length-1]:rec.o;
      if(last!==sn){
        let v=sn.split('|'); const lv=last.split('|');
        if(v[4]===''&&lv[4]!=='') v[4]=lv[4];
        if(v[5]===''&&lv[5]!=='') v[5]=lv[5];
        const merged=v.join('|');
        if(merged!==last){ rec.h.push(merged); if(rec.h.length>8) rec.h=rec.h.slice(-8); }
      }
    }
    for(const id of Object.keys(bag)) if(now-(bag[id].d||0)>36*3600e3) delete bag[id];
    save(TRACK_KEY, st);
  }catch{}
}
// v2.1.1: ESPN drops pregame odds from the live scoreboard feed. Carry the closing line forward
// from the existing odds-track-v1 snapshot (0 new calls), falling back to matched Polymarket spread/total markets.
function carryClosingLines(list,sp=sport){
  try{
    const bag=trackGet()[sp]||{};
    for(const g of list||[]){
      if(!g||g.state!=='in'||!g.teams||g.teams.length<2) continue;
      const rec=bag[String(g.id)];
      if(rec){
        const sn=parseSnap(rec.h&&rec.h.length?rec.h[rec.h.length-1]:rec.o);
        if(!g.spread&&sn.spread) g.spread=sn.spread;
        if(!g.total&&sn.total) g.total=sn.total;
        if((g.teams[0].ml===''||g.teams[0].ml==null)&&sn.mla) g.teams[0].ml=sn.mla;
        if((g.teams[1].ml===''||g.teams[1].ml==null)&&sn.mlh) g.teams[1].ml=sn.mlh;
      }
      for(const m of g.pmMkts||[]){
        const ln=parseFloat(m.line);
        if(!Number.isFinite(ln)) continue;
        if(m.sportsMarketType==='totals'&&!g.total) g.total=Math.abs(ln);
        if(m.sportsMarketType==='spreads'&&!g.spread){
          const nm=(m.names||[])[0]||'';
          const t=g.teams.find(x=>nm&&(String(x.full||'').toLowerCase().includes(nm)||String(x.nick||'').toLowerCase()===nm));
          if(t) g.spread=t.name+' '+(ln>0?'+':'')+ln;
        }
      }
    }
  }catch{}
}
function trackRec(g){ return (trackGet()[sport]||{})[String(g.id)]||null; }
function parseSnap(sn){ const v=String(sn).split('|'); const n=x=>x===''?null:(Number.isFinite(+x)?+x:null); return {spread:v[0],total:v[1],mla:v[2],mlh:v[3],pa:n(v[4]),ph:n(v[5])}; }
function arrow(dir,title){ return `<span class="mv ${dir>0?'up':'down'}" title="${esc(title)}">${dir>0?'▲':'▼'}</span>`; }
function pctMove(g,i){
  const r=trackRec(g); if(!r||g.state!=='pre') return '';
  const o=parseSnap(r.o), cur=pctArr(g)[i], ov=i?o.ph:o.pa;
  if(cur==null||ov==null) return '';
  const d=cur-ov;
  return Math.abs(d)>=3?arrow(d, `${g.teams[i].name} win % first seen ${Math.round(ov)}% → now ${Math.round(cur)}%`):'';
}
function spreadMove(g){
  const r=trackRec(g); if(!r||!g.spread) return '';
  const a=spreadVal(parseSnap(r.o).spread), b=spreadVal(g.spread);
  if(!a||!b) return '';
  if(a.team!==b.team) return arrow(1, `Favorite changed: ${parseSnap(r.o).spread} → ${g.spread}`);
  const d=Math.abs(b.v)-Math.abs(a.v);
  return Math.abs(d)>=0.5?arrow(d, `Spread first seen ${parseSnap(r.o).spread} → now ${g.spread}`):'';
}
function sparkSVG(vals){
  if(vals.length<3) return '';
  const w=64,h=18,mn=Math.min(...vals),mx=Math.max(...vals),span=Math.max(4,mx-mn);
  const pts=vals.map((v,i)=>`${(i/(vals.length-1)*w).toFixed(1)},${(h-2-((v-mn)/span)*(h-4)).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="#c4b5fd" stroke-width="1.6" stroke-linejoin="round" points="${pts}"/></svg>`;
}
function trackerText(g){
  const r=trackRec(g); if(!r||g.state==='post') return '';
  const o=parseSnap(r.o), parts=[];
  const cur=pctArr(g);
  g.teams.forEach((t,i)=>{
    const ov=i?o.ph:o.pa;
    if(ov!=null&&cur[i]!=null&&Math.round(ov)!==Math.round(cur[i])) parts.push(`${t.name} ${Math.round(ov)}% → ${Math.round(cur[i])}%`);
  });
  if(o.spread && g.spread && o.spread!==g.spread && !lineMoveText(g).includes('Spread')) parts.push(`Spread ${o.spread} → ${g.spread}`);
  if(o.total && g.total && String(o.total)!==String(g.total) && !lineMoveText(g).includes('Total')) parts.push(`O/U ${o.total} → ${g.total}`);
  return parts.length?`Since first seen: ${parts.join(' · ')}`:'';
}
function trackerHTML(g){
  const base=lineMoveText(g), tr=trackerText(g);
  const r=trackRec(g);
  let spark='';
  if(r&&g.state!=='post'){
    const seq=[r.o,...r.h].map(parseSnap).map(x=>x.pa).filter(v=>v!=null);
    spark=sparkSVG(seq);
  }
  const txt=[base,tr].filter(Boolean).join(' · ');
  return txt||spark?`<div class="line-move">${txt?'📈 '+esc(txt):''}${spark}</div>`:'';
}

// ---- Odds color helpers ----
function oddsTeamFor(g,label){
  const L=String(label||'').trim().toUpperCase();
  let best=null;
  for(const t of (g.teams||[])){
    for(const n of [t.name,t.nick,t.loc,t.full].filter(Boolean)){
      const N=String(n).toUpperCase();
      if((L===N||L.startsWith(N+' ')) && (!best||N.length>best.len)) best={t,len:N.length,name:String(n)};
    }
  }
  return best;
}
function oddsLegKind(label){
  const L=String(label||'').trim();
  if(/^(O|U|OVER|UNDER)\s*\d/i.test(L)) return 'tot';
  if(/\bML\b/i.test(L)) return 'ml';
  if(/[+-]\d/.test(L)) return 'spr';
  return 'ml';
}
function oddsPriceCls(v){ const s=String(v||'').trim(); if(s.startsWith('-')||s.startsWith('\u2212')) return 'od-minus'; if(s.startsWith('+')) return 'od-plus'; const n=parseFloat(s.replace(/[^\d.]/g,'')); return Number.isFinite(n)&&n>0&&!/^even$/i.test(s)?'od-plus':'od-even'; }
function mlFmt(v){ const s=String(v??'').trim(); return /^\d/.test(s)&&parseFloat(s)>0?'+'+s:s; }
function oddsTeamColor(c){
  let h=String(readableTeamColor(c)||'');
  if(!/^#[0-9a-f]{6}$/i.test(h)) return '#e2e8f0';
  const L=x=>{const v=[0,2,4].map(i=>parseInt(x.slice(1+i,3+i),16)/255).map(y=>y<=0.03928?y/12.92:Math.pow((y+0.055)/1.055,2.4));return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]};
  const bg=L('#16213a');
  for(let k=0;k<12;k++){
    if((Math.max(L(h),bg)+0.05)/(Math.min(L(h),bg)+0.05)>=5.2) break;
    h='#'+[0,2,4].map(i=>{const v=parseInt(h.slice(1+i,3+i),16);return Math.min(255,Math.round(v+(255-v)*0.18)+6).toString(16).padStart(2,'0')}).join('');
  }
  return h;
}
function oddsLegHTML(g,label){
  const kind=oddsLegKind(label), L=String(label||'').trim();
  if(kind==='tot'){ const m=/^(\S+)\s*(.*)$/.exec(L); return '<span class="od-tot">'+esc(m?m[1]:L)+'</span> <span class="od-totn">'+esc(m?m[2]:'')+'</span>'; }
  const hit=oddsTeamFor(g,L);
  const cls=kind==='spr'?'od-spr':'od-ml';
  if(!hit) return '<span class="'+cls+'">'+esc(L)+'</span>';
  const rest=L.slice(hit.name.length).trim();
  const team='<span class="od-team" style="color:'+oddsTeamColor(hit.t.color)+'">'+esc(L.slice(0,hit.name.length))+'</span>';
  if(!rest) return team;
  if(kind==='ml'){ const mm=/^(ML)\s*(.*)$/i.exec(rest); if(mm) return team+' <span class="od-ml">'+esc(mm[1])+'</span>'+(mm[2]?' <span class="'+oddsPriceCls(mm[2])+'">'+esc(mm[2])+'</span>':''); }
  return team+' <span class="'+cls+'">'+esc(rest)+'</span>';
}
function fitParlayPills(){}
function injuryNote(g){
  const h=summaryMemo.get(sport+':'+g.id);
  const data=h&&h.data; if(!data) return '';
  for(const T of data.injuries||[]){
    const team=(T.team?.abbreviation)||'';
    for(const i of T.injuries||[]){
      const tag=injTag(i), pos=i.athlete?.position?.abbreviation||'';
      if((tag==='OUT'||tag==='D') && pos==='QB') {
        const nm=i.athlete?.shortName||i.athlete?.displayName||'';
        if(nm) return `🚑 ${team}: ${nm} (${pos}) ${tag}`;
      }
    }
  }
  return '';
}
function popupNewsHTML(g){
  if(!g||sport==='ufc'||g.state==='post') return '';
  let h='';
  const qb=injuryNote(g); if(qb) h+=`<span class="pn-row">${esc(qb)}</span>`;
  return h;
}
function refreshPopupNews(){
  const el=$('popup-news'); if(!el||detailGameId==null) return;
  const g=games.find(x=>String(x.id)===String(detailGameId)); if(!g) return;
  const h=popupNewsHTML(g); if(el.innerHTML!==h) el.innerHTML=h;
}


// Close games: in-progress games within a sport-aware margin (NFL/CFB/NBA <= 8, NHL <= 2; UFC: any live fight)
const CLOSE_MARGIN={nfl:8,cfb:8,nba:8,nhl:2};

// === prewarm (main 23646-23752) ===
const sportFetchInflight=new Map();
function bgDayCache(sp){
  const raw=load('scoreboardDays-v1-'+sp,null);
  const days={};
  if(raw&&raw.days) for(const [k,list] of Object.entries(raw.days)) days[k]=(list||[]).map(g=>({...g,date:new Date(g.date),slate:g.slate||k}));
  return {days, upcomingAt:raw?.upcomingAt||0};
}
// Fetches sport sp WITHOUT touching global games/sport/slateReady/DOM. Stores into SPORT_MEM + IndexedDB.
function fetchSportIsolated(sp){
  if(sportFetchInflight.has(sp)) return sportFetchInflight.get(sp);
  const p=(async()=>{
    const cfg=SPORTS[sp]; if(!cfg||sp==='racing'||sp==='pga'||sp==='boxing') return null;
    const mem=SPORT_MEM[sp];
    const bounds=slateWindow(cfg);
    const dc=bgDayCache(sp);
    let days, slateReady, upcomingAt;
    if(mem&&mem.slateReady&&Array.isArray(mem.games)){ days=gamesByDay(mem.games); slateReady=true; upcomingAt=mem.upcomingAt||dc.upcomingAt||0; }
    else { days={...dc.days}; slateReady=false; upcomingAt=dc.upcomingAt||0; }
    const full=!slateReady;
    const want=new Set();
    const today=etShift(0), yesterday=etShift(-1);
    if(full){
      for(const ds of bounds.days){
        const past=ds<yesterday;
        if(sp==='cfb'&&past&&Object.prototype.hasOwnProperty.call(days,ds)&&settledDay(days[ds])) continue;
        want.add(ds);
      }
    }else{
      const live=new Set([today,yesterday]);
      for(const g of mem.games) if(g.state==='in') live.add(g.slate||slateDay(g));
      for(const ds of live) if(bounds.daySet.has(ds)) want.add(ds);
      if(Date.now()-upcomingAt>=UPCOMING_MS) for(const ds of bounds.days) if(ds>today) want.add(ds);
    }
    const fetched=want.size?await loadSlate(sp,cfg,want,full):{};
    let replaced=0;
    for(const ds of want){ if(!Object.prototype.hasOwnProperty.call(fetched,ds)) continue; days[ds]=fetched[ds]; replaced++; }
    for(const ds of Object.keys(days)) if(!bounds.daySet.has(ds)) delete days[ds];
    const found=flattenDays(days,bounds);
    if(full&&!replaced&&!found.length) return null;
    if(replaced) slateReady=true;
    if(full||Date.now()-upcomingAt>=UPCOMING_MS) upcomingAt=Date.now();
    const prevList=(SPORT_MEM[sp]&&SPORT_MEM[sp].games)||[];
    const prev=new Map(prevList.map(x=>[x.id,x]));
    for(const g of found){ const o=prev.get(g.id); if(o&&o.state===g.state){ g.weather=o.weather; g.weatherLong=o.weatherLong; if(o.poly) g.poly=o.poly; if(o.pmMkts) g.pmMkts=o.pmMkts; } }
    markIndoor(found,sp);
    memPutSport(sp,found,{updatedAt:Date.now(),slateReady,upcomingAt});
    save('games-'+sp,found.map(g=>({...g,date:g.date.toISOString()})));
    saveDayCache(sp,days,upcomingAt);
    try{ saveLiveCount(sp,found); paintSportBadges(); }catch{}
    try{ ensureStandings(sp); }catch{}
    return SPORT_MEM[sp];
  })().finally(()=>{ sportFetchInflight.delete(sp); });
  sportFetchInflight.set(sp,p);
  return p;
}
const PW={queue:[],running:false,started:false,timer:0,done:[]};
function pwIdle(fn,delay){
  PW.timer=setTimeout(()=>{
    PW.timer=0;
    if(typeof requestIdleCallback==='function') requestIdleCallback(()=>fn(),{timeout:600});
    else fn();
  },delay);
}
function pwOrder(){
  let o=[];
  try{ o=typeof window.__cvSportOrder==='function'?window.__cvSportOrder():Object.keys(SPORTS); }catch{ o=Object.keys(SPORTS); }
  return o.filter(s=>SPORTS[s]);
}
function pwBuildQueue(){
  const o=pwOrder(); if(!o.length) return [];
  let i=o.indexOf(sport); if(i<0) i=0;
  const seen=new Set([sport]), out=[];
  // adjacent first: right, left, then expanding outward
  for(let d=1; d<o.length; d++){
    for(const j of [i+d, i-d]){
      const idx=((j%o.length)+o.length)%o.length;
      const sp=o[idx];
      if(seen.has(sp)) continue;
      seen.add(sp); out.push(sp);
    }
  }
  return out;
}
function pwStep(){
  PW.running=false;
  if(document.hidden||navigator.onLine===false) return; // paused; resumes on visibilitychange
  const sp=PW.queue.shift();
  if(!sp){ PW.started=true; return; }
  const next=()=>{ pwIdle(pwStep, 350+Math.floor(Math.random()*100)); };
  if(sp===sport){ next(); return; }
  if(sp==='boxing'){ next(); return; }
  if(sp==='racing'||sp==='pga'){
    try{ if(typeof window.__rpPrewarm==='function') Promise.resolve(window.__rpPrewarm(sp)).catch(()=>{}).then(next); else next(); }catch{ next(); }
    return;
  }
  if(memFresh(SPORT_MEM[sp]) || sportFetchInflight.has(sp)){ next(); return; }
  fetchSportIsolated(sp).then(()=>{ PW.done.push(sp); }).catch(()=>{}).then(next);
}
function prewarmKick(){
  if(PW.started||PW.running||PW.timer) return;
  if(document.hidden||navigator.onLine===false) return;
  PW.running=true;
  pwIdle(()=>{ PW.queue=pwBuildQueue(); PW.running=true; pwStep(); }, 900);
}
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && PW.queue.length && !PW.running && !PW.timer){ PW.running=true; pwIdle(pwStep,400); } });
window.__prewarmState=()=>({queue:PW.queue.slice(),done:PW.done.slice(),started:PW.started,mem:Object.fromEntries(Object.entries(SPORT_MEM).map(([k,v])=>[k,{n:v.games.length,updatedAt:v.updatedAt,hasLive:v.hasLive,slateReady:v.slateReady,fromCache:!!v.fromCache}]))});
