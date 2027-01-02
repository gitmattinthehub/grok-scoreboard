'use strict';
// LK-SPLIT v2.12.0: js/data-fetch.js (data-fetch-cache, story-standings)

// === data-fetch-cache ===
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

// === story-standings ===
function readableTeamColor(c){
  let teamColor=c||'var(--accent)';
  if(teamColor.startsWith('#') && teamColor.length===7){
    const r=parseInt(teamColor.slice(1,3),16), gC=parseInt(teamColor.slice(3,5),16), b=parseInt(teamColor.slice(5,7),16);
    const lum=(0.299*r+0.587*gC+0.114*b)/255;
    if(lum<0.45) teamColor='#'+[r,gC,b].map(v=>Math.min(255,v+80).toString(16).padStart(2,'0')).join('');
  }
  return teamColor;
}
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
