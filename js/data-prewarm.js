'use strict';
// LK-SPLIT v2.12.0: js/data-prewarm.js (prewarm)

// === prewarm ===
const sportFetchInflight=new Map();
function bgDayCache(sp){
  const raw=load('scoreboardDays-v1-'+sp,null);
  const days={};
  if(raw&&raw.days) for(const [k,list] of Object.entries(raw.days)) days[k]=(list||[]).map(g=>({...g,date:new Date(g.date),slate:g.slate||k}));
  return {days, upcomingAt:raw?.upcomingAt||0};
}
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
