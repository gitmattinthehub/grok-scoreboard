'use strict';
// LK-SPLIT v2.12.0: js/data-slate.js (slate-refresh, weather, markets-odds)

// === slate-refresh ===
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

// === weather ===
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
const indoorSport=(sp=sport)=>sp==='nba'||sp==='nhl';
function markIndoor(list,sp=sport){ if(indoorSport(sp)) for(const g of list){g.weather='';g.weatherLong='';} }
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

// === markets-odds ===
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
function teamPct(g,t){
  if(!g.poly)return null;
  const part=g.poly.split(' · ').find(p=>p.toUpperCase().startsWith(t.name.toUpperCase()+' '));
  const n=part?parseFloat(part.replace(/.*\s/,'')):NaN;
  return Number.isFinite(n)?n:null;
}
const mlNum=v=>{const n=parseFloat(String(v??'').replace(/[^\d.+-]/g,''));return Number.isFinite(n)&&Math.abs(n)>=100?n:null};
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
const CLOSE_MARGIN={nfl:8,cfb:8,nba:8,nhl:2};
