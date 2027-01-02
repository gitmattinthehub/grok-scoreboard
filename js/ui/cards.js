'use strict';
// LK-SPLIT Step D: js/ui/cards.js (sentient, paint, pins-ranking, cards-render, hud-livefx, card)

// === sentient ===
const WATCHED_KEY='scoreboardWatched-v1';
let watchedGames=load(WATCHED_KEY,{});
if(!watchedGames||typeof watchedGames!=='object'||Array.isArray(watchedGames)) watchedGames={};
const alertedGames=new Set();
let sweatSort=false;
let dpScoringOnly=false;
const prevWinProb=new Map();
const winProbSwing=new Map();
const wpHistory=new Map();
window.__wpHistory=wpHistory;
function recordWinProbSwings(list,sp){
  if(!Array.isArray(list)) return;
  for(const g of list){
    if(!g||g.state!=='in') continue;
    const gsp=sp||g._laSport||sport;
    const wp=rtWP(g);
    if(!wp||!Number.isFinite(wp.h)) continue;
    const key=gsp+':'+g.id;
    const prev=prevWinProb.get(key);
    const swing=prev!=null?Math.min(18,Math.round(Math.abs(wp.h-prev)*1.2)):0;
    winProbSwing.set(key,swing);
    prevWinProb.set(key,wp.h);
    let hist=wpHistory.get(key);
    if(!hist){ hist=[]; wpHistory.set(key,hist); }
    const val=Math.max(1,Math.min(99,Math.round(wp.h)));
    if(!hist.length||hist[hist.length-1]!==val||hist.length<2){
      hist.push(val);
      if(hist.length>24) hist.shift();
    }
  }
}
window.__recordWinProbSwings=recordWinProbSwings;
function computeSweatIndex(g,sp){
  sp=sp||g._laSport||sport;
  if(!g||g.state!=='in') return 0;
  if(sp==='ufc') return 75;
  const a=parseFloat(g.teams?.[0]?.score), h=parseFloat(g.teams?.[1]?.score);
  if(!Number.isFinite(a)||!Number.isFinite(h)) return 0;
  const margin=Math.abs(a-h);
  let closeScore=0;
  if(sp==='nhl'||sp==='mlb') closeScore=margin===0?42:margin===1?34:margin===2?18:margin===3?6:0;
  else if(sp==='nba') closeScore=margin<=3?42:margin<=6?32:margin<=10?18:margin<=15?8:0;
  else closeScore=margin<=3?42:margin<=7?34:margin<=8?28:margin<=14?14:0;
  const el=(rtElapsed(g)||0)/100;
  const timeScore=Math.round(el*32);
  const rzBonus=isRedZoneGame(g)?18:(fbImpactState(g)?16:0);
  const swingBonus=winProbSwing.get(sp+':'+g.id)||0;
  return Math.max(0,Math.min(100,closeScore+timeScore+rzBonus+swingBonus));
}
function sentientAlertLine(g,sp){
  sp=sp||g._laSport||sport;
  if(!g||g.state!=='in'||sp==='ufc') return '';
  const el=rtElapsed(g)||0;
  const a=parseFloat(g.teams?.[0]?.score), h=parseFloat(g.teams?.[1]?.score);
  if(!Number.isFinite(a)||!Number.isFinite(h)) return '';
  // Live Upset Alert: +150 or worse underdog leading in 2nd half (el >= 50)
  if(el>=50){
    const mA=mlNum(g.teams[0].ml), mH=mlNum(g.teams[1].ml);
    if(mA!=null&&mA>=150&&a>h) return '🚨 UPSET ALERT: '+g.teams[0].name+' (+'+mA+') leading';
    if(mH!=null&&mH>=150&&h>a) return '🚨 UPSET ALERT: '+g.teams[1].name+' (+'+mH+') leading';
  }
  // Backdoor Cover Watch: el >= 75 and within 2 pts of spread
  if(el>=75&&g.spread){
    const m=/([A-Z0-9]+)\s*([+-]?\d+(?:\.\d+)?)/.exec(String(g.spread));
    if(m){
      const favName=m[1].toUpperCase(), favLine=parseFloat(m[2]);
      if(Number.isFinite(favLine)&&favLine<0){
        const isAwayFav=g.teams[0].name.toUpperCase()===favName;
        const isHomeFav=g.teams[1].name.toUpperCase()===favName;
        if(isAwayFav||isHomeFav){
          const favScore=isAwayFav?a:h, dogScore=isAwayFav?h:a;
          if(Math.abs((favScore-dogScore)+favLine)<=2){
            return '👀 BACKDOOR COVER WATCH ('+g.spread+')';
          }
        }
      }
    }
  }
  return '';
}
function toggleWatchGame(id,sp){
  const k=(sp||sport)+':'+String(id);
  if(watchedGames[k]) delete watchedGames[k];
  else watchedGames[k]=Date.now();
  save(WATCHED_KEY,watchedGames);
  triggerHaptic('toggle');
}
function checkCrunchTimeAlerts(list,sp){
  sp=sp||sport;
  if(!Array.isArray(list)||!list.length) return;
  const st=typeof getSettings==='function'?getSettings():{};
  for(const g of list){
    if(g.state!=='in') continue;
    const k=sp+':'+String(g.id);
    if(!watchedGames[k]) continue;
    const rz=isRedZoneGame(g);
    const imp=fbImpactState(g);
    const sw=computeSweatIndex(g,sp);
    const reason=imp?imp.label:(rz?'RED ZONE':(sw>=82?'CRUNCH TIME (Sweat '+sw+')':''));
    if(!reason) continue;
    const dedupe=k+':'+reason;
    if(alertedGames.has(dedupe)) continue;
    alertedGames.add(dedupe);
    if(typeof window.pushScoreboardAlert==='function'){
      window.pushScoreboardAlert({ id:g.id, sp, tag:dedupe, kind:'crunch', badge:'🔥 '+reason, title:g.teams[0].name+' '+g.teams[0].score+' – '+g.teams[1].score+' '+g.teams[1].name, sub:g.detail||'Live now' });
    }
    if(st.alerts?.browserNotify&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
      try{
        new Notification(g.teams[0].name+' '+g.teams[0].score+' - '+g.teams[1].score+' '+g.teams[1].name,{body:reason+' · '+(g.detail||'')});
      }catch{}
    }
  }
}
function renderBestGameBanner(liveList,sp){
  sp=sp||sport;
  const active=(liveList||[]).filter(g=>g.state==='in');
  if(!active.length) return '';
  let best=null, bestScore=-1;
  for(const g of active){
    const s=computeSweatIndex(g,sp);
    if(s>bestScore){bestScore=s;best=g;}
  }
  if(!best||bestScore<25) return '';
  const mu=best.teams[0].name+' '+best.teams[0].score+' - '+best.teams[1].score+' '+best.teams[1].name;
  const sub=sentientAlertLine(best,sp)||liveSitLine(best)||best.detail||'Live now';
  return '<div class="best-game-banner" data-open="'+esc(best.id)+'" role="button" tabindex="0" aria-label="Best Game On: '+esc(mu)+'">'
    +'<div class="bgb-left"><span class="bgb-kicker">🔥 BEST GAME ON</span><span class="bgb-title">'+esc(mu)+'</span><span class="bgb-sub">'+esc(sub)+'</span></div>'
    +'<span class="bgb-sweat">'+bestScore+'<small>SWEAT</small></span></div>';
}
function storyLineHTML(g){
  const sp=g._laSport||sport;
  if(sp==='ufc'||g.state==='post') return '';
  const liveAlert=sentientAlertLine(g,sp);
  if(liveAlert) return '<div class="story-line is-alert" title="'+esc(liveAlert)+'">'+esc(liveAlert)+'</div>';
  const stamp=sp+'|'+(stRec(sp)?.at||0)+'|'+(summaryMemo.get(sp+':'+g.id)?.at||0)+'|'+athStamp()+'|'+g.state+'|'+(g.teams||[]).map(t=>t.record).join('/');
  if(g._storyStamp===stamp&&g._storyHTML!=null) return g._storyHTML;
  let txt='';
  try{
    const sk=storyStakes(g), ms=cardMilestone(g), sr=cardStreak(g);
    txt=sk?.card||(ms?'🎯 '+ms.card:'')||sr||'';
    if(txt&&sr&&!txt.startsWith('🔥')&&!txt.startsWith('🧊')&&(txt+' · '+sr).length<=48) txt+=' · '+sr.replace(/^(🔥|🧊) /,'');
  }catch{txt=''}
  const html=txt?'<div class="story-line" title="'+esc(txt)+'">'+esc(txt)+'</div>':'';
  g._storyStamp=stamp;
  g._storyHTML=html;
  return html;
}
function lastMeetingHTML(g,s){
  if(!s) return '';
  const ser=(s.seasonseries||[]).find(x=>x.type==='season')||(s.seasonseries||[])[0];
  let txt='',rec='';
  const fmtD=d=>{const x=new Date(d);return x.toLocaleDateString([], {month:'short',day:'numeric',year:x.getFullYear()!==new Date().getFullYear()?'numeric':undefined})};
  if(ser){
    rec=ser.summary||(ser.seriesScore?(ser.seriesLabel||'Season')+' series '+ser.seriesScore:'');
    const past=(ser.events||[]).filter(e=>String(e.id)!==String(g.id)&&(e.statusType?.completed||e.statusType?.state==='post'||e.status==='post')).sort((a,b)=>new Date(b.date)-new Date(a.date));
    const e=past[0];
    if(e){
      const cs=e.competitors||[], aw=cs.find(c=>c.homeAway==='away'), hm=cs.find(c=>c.homeAway==='home');
      if(aw&&hm&&aw.score!=null&&hm.score!=null&&aw.score!==''&&hm.score!==''){
        const det=String(e.statusType?.shortDetail||'').replace(/^Final\/?/,'');
        txt=fmtD(e.date)+': '+(aw.team?.abbreviation||'')+' '+aw.score+' @ '+(hm.team?.abbreviation||'')+' '+hm.score+(det?' ('+det+')':'');
      }
    }
  }
  if(!txt){
    let best=null;
    for(const lf of s.lastFiveGames||[]){
      const me=lf.team?.abbreviation, other=g.teams.find(t=>t.name!==me);
      if(!other||!g.teams.some(t=>t.name===me)) continue;
      for(const e of lf.events||[]){
        if(e.opponent?.abbreviation!==other.name&&!(other.tid&&String(e.opponent?.id)===String(other.tid))) continue;
        if(!e.score||!e.gameResult) continue;
        if(!best||new Date(e.gameDate)>new Date(best.e.gameDate)) best={e,me};
      }
    }
    if(best){const e=best.e;txt=fmtD(e.gameDate)+': '+best.me+' '+(e.gameResult==='W'?'won':e.gameResult==='L'?'lost':'tied')+' '+e.score+' '+(e.atVs||'vs')+' '+(e.opponent?.abbreviation||'');}
  }
  if(!txt) return '';
  return stSec('Last meeting',esc(txt)+(rec?'<div class="st-dim">'+esc(rec)+'</div>':''));
}
function streaksHTML(g,s){
  const st=ST_PATH[sport]?stNow(sport):null;
  const rows=g.teams.map((t,i)=>{
    const x=st?stFind(st,t):null;
    let sk='';
    const so=streakOf(x);
    if(so) sk=so.n===1?(so.w?'Won last game':'Lost last game'):(so.w?'Won ':'Lost ')+so.n+' straight';
    else if(s){
      const lf=byTeams(g,s.lastFiveGames||[])[i];
      const ev=(lf?.events||[]).filter(e=>e.gameResult).slice().sort((a,b)=>new Date(b.gameDate)-new Date(a.gameDate));
      if(ev.length){let n=0;while(n<ev.length&&ev[n].gameResult===ev[0].gameResult)n++;const word=ev[0].gameResult==='W'?'Won':ev[0].gameResult==='L'?'Lost':'Tied';sk=n===ev.length?word+' last '+n:word+' '+n+' straight';}
    }
    const home=t.home||x?.home||'', road=t.road||x?.road||'';
    const bits=[sk,home&&'Home '+home,road&&'Road '+road].filter(Boolean);
    if(!bits.length) return '';
    return '<div class="st-row"><b style="color:'+readableTeamColor(t.color)+'">'+esc(t.name)+'</b><span>'+bits.map(esc).join(' · ')+'</span></div>';
  });
  if(!rows.some(Boolean)) return '';
  return stSec('Streaks',rows.join(''));
}
function summaryLeaderList(g,s){ // per team [{cat,dv,value,name,short,ath}]
  return byTeams(g,s?.leaders||[]).map(T=>(T?.leaders||[]).map(c=>{const top=c.leaders?.[0];const a=top?.athlete||{};return top?{cat:c.name||'',label:c.displayName||c.name||'',dv:String(top.displayValue||''),value:top.value,name:a.displayName||a.fullName||'',short:a.shortName||a.displayName||'',ath:a}:null}).filter(Boolean));
}
const KM_PREF=['pointsPerGame','points','passingYards','passingLeader','goals','rating'];
const fbStatMemo=new Map();
function fbTeamStats(sp,tid){
  const lg=sp==='cfb'?'college-football':'nfl', k=lg+':'+tid, h=fbStatMemo.get(k);
  if(h&&Date.now()-h.at<30*60e3) return h.p;
  const p=(async()=>{
    const site=await getJSON(API+'football/'+lg+'/teams/'+encodeURIComponent(tid)+'/statistics');
    const own=site?.results?.stats?.categories||[], opp=Array.isArray(site?.results?.opponent)?site.results.opponent:(site?.results?.opponent?.categories||[]);
    const yr=site?.season?.year, ty=site?.season?.type||2;
    let core=null;
    if(yr) core=await getJSON('https://sports.core.api.espn.com/v2/sports/football/leagues/'+lg+'/seasons/'+yr+'/types/'+ty+'/teams/'+encodeURIComponent(tid)+'/statistics').catch(()=>null);
    const find=(cats,cn,n)=>{const c=(cats||[]).find(x=>x.name===cn);return c?.stats?.find(x=>x.name===n)||null};
    const val=x=>{if(!x) return null;const n=Number(x.value);return Number.isFinite(n)?n:null};
    const rk=x=>{const n=Number(x?.rank);return Number.isFinite(n)&&n>0?n:null};
    const cc=core?.splits?.categories||[];
    const ppgS=find(own,'scoring','totalPointsPerGame')||find(own,'passing','totalPointsPerGame');
    const ypgS=find(own,'passing','yardsPerGame')||find(own,'rushing','yardsPerGame');
    const papgS=find(opp,'scoring','totalPointsPerGame')||find(opp,'passing','totalPointsPerGame');
    const oypgS=find(opp,'passing','yardsPerGame')||find(opp,'rushing','yardsPerGame');
    return {
      ppg:val(ppgS), ppgD:ppgS?.displayValue, ppgR:rk(find(cc,'scoring','totalPointsPerGame'))??rk(find(cc,'passing','totalPointsPerGame'))??rk(ppgS),
      ypg:val(ypgS), ypgD:ypgS?.displayValue, ypgR:rk(find(cc,'passing','yardsPerGame'))??rk(ypgS),
      pass:find(own,'passing','passingYardsPerGame')?.displayValue||null, rush:find(own,'rushing','rushingYardsPerGame')?.displayValue||null,
      papg:val(papgS), papgD:papgS?.displayValue, papgR:rk(papgS),
      oypg:val(oypgS), oypgD:oypgS?.displayValue, oypgR:rk(oypgS),
      take:find(own,'miscellaneous','totalTakeaways')?.displayValue??null
    };
  })().catch(e=>{fbStatMemo.delete(k);throw e});
  fbStatMemo.set(k,{at:Date.now(),p});
  return p;
}
function ensureFbStats(g){
  if(sport!=='nfl'&&sport!=='cfb') return Promise.resolve(null);
  const sp=sport, ids=g.teams.map(t=>t.tid);
  if(!ids[0]||!ids[1]) return Promise.resolve(null);
  return Promise.all(ids.map(id=>fbTeamStats(sp,id).catch(()=>null))).then(r=>{fbStatMemo.set('game:'+sp+':'+g.id,{at:Date.now(),r});return r});
}
function fbGameStats(g){return fbStatMemo.get('game:'+sport+':'+g.id)?.r||null}
const fbAvg=(...xs)=>{const v=xs.filter(n=>Number.isFinite(n));return v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
function fbPickAngle(A,H){ // 'awayOff' = away offense vs home defense; 'awayDef' = away defense vs home offense
  const u={awayOff:fbAvg(A.ppgR,A.ypgR),awayDef:fbAvg(A.papgR,A.oypgR),homeOff:fbAvg(H.ppgR,H.ypgR),homeDef:fbAvg(H.papgR,H.oypgR)};
  if(Object.values(u).every(Number.isFinite)){
    // strongest unit = best (lowest) average league rank; ties -> away offense side first
    const order=['awayOff','homeDef','awayDef','homeOff'];
    const best=order.reduce((b,k)=>u[k]<u[b]-1e-9?k:b,order[0]);
    return (best==='awayOff'||best==='homeDef')?'awayOff':'awayDef';
  }
  // Fallback without ranks: each side's edge over the unit it faces, relative to the two-team average
  const rel=(a,b,lowerBetter)=>{if(!Number.isFinite(a)||!Number.isFinite(b)) return null;const m=(a+b)/2;if(!m) return null;return lowerBetter?(b-a)/m:(a-b)/m};
  const e1=fbAvg(rel(A.ppg,H.papg,false),rel(A.ypg,H.oypg,false));
  const e2=fbAvg(rel(A.papg,H.ppg,true),rel(A.oypg,H.ypg,true));
  if(Number.isFinite(e1)&&Number.isFinite(e2)) return e2>e1+1e-9?'awayDef':'awayOff';
  return 'awayOff';
}
function fbUnitHTML(g,s){
  const r=fbGameStats(g); if(!r||!r[0]||!r[1]) return '';
  const [A,H]=r;
  if(![A.ppg,A.ypg,H.ppg,H.ypg].some(Number.isFinite)) return '';
  const angle=fbPickAngle(A,H);
  const ok=v=>v!=null&&v!==''&&!/nan|undefined|null/i.test(String(v));
  const line=(v,lab)=>ok(v)?'<div class="km-val">'+esc(v)+' <span class="km-lab">'+lab+'</span></div>':'';
  const off=x=>line(x.ppgD,'PPG')+line(x.ypgD,'yds/g')+((ok(x.pass)||ok(x.rush))?'<div class="km-sub">'+[ok(x.pass)?esc(x.pass)+' pass':'',ok(x.rush)?esc(x.rush)+' rush':''].filter(Boolean).join(' · ')+'/g</div>':'');
  const def=x=>line(x.papgD,'pts allowed/g')+line(x.oypgD,'yds allowed/g')+line(x.take,'takeaways');
  const side=(t,unit,x)=>'<div class="km-side"><div class="km-name" style="color:'+readableTeamColor(t.color)+'">'+esc(t.name)+' '+(unit==='off'?'Offense':'Defense')+'</div>'+(unit==='off'?off(x):def(x))+'</div>';
  const [lu,ru]=angle==='awayOff'?['off','def']:['def','off'];
  const lab=u=>u==='off'?'Offense':'Defense';
  const head='<div class="km-cat"><b style="color:'+readableTeamColor(g.teams[0].color)+'">'+esc(g.teams[0].name)+' '+lab(lu)+'</b> vs <b style="color:'+readableTeamColor(g.teams[1].color)+'">'+esc(g.teams[1].name)+' '+lab(ru)+'</b>'+(g.state==='pre'?' · season':'')+'</div>';
  return stSec('Key matchup',head+'<div class="st-km">'+side(g.teams[0],lu,A)+'<div class="km-vs">vs</div>'+side(g.teams[1],ru,H)+'</div>');
}
function keyMatchupHTML(g,s){
  if(sport==='nfl'||sport==='cfb') return fbUnitHTML(g,s);
  const per=summaryLeaderList(g,s);
  if(!per[0]?.length||!per[1]?.length) return '';
  if(sport==='nba'||sport==='nhl'){
    const bad=summaryInactive(s,injOutIR);
    const lists=byTeams(g,s?.leaders||[]).map(T=>(T?.leaders||[]).map(c=>({cat:c.name||'',label:c.displayName||c.name||'',ls:(c.leaders||[]).map(top=>{const a=top?.athlete||{};return {cat:c.name||'',label:c.displayName||c.name||'',dv:String(top.displayValue||''),value:top.value,name:a.displayName||a.fullName||'',short:a.shortName||a.displayName||'',ath:a}}).filter(L=>L.name&&!inInactive(bad,L.ath.id,L.name))})).filter(c=>c.ls.length));
    let picked=false;
    if(lists[0]?.length&&lists[1]?.length){
      const cats=[...KM_PREF,...lists[0].map(x=>x.cat)];
      for(const c of cats){
        const a=lists[0].find(x=>x.cat===c), b=lists[1].find(x=>x.cat===c);
        if(a&&b){per[0]=[{...a.ls[0],label:a.label}];per[1]=[{...b.ls[0],label:b.label}];picked=true;break;}
      }
    }
    if(!picked) return '';
  }
  let cat=KM_PREF.find(c=>per[0].some(x=>x.cat===c)&&per[1].some(x=>x.cat===c));
  if(!cat) cat=per[0].find(x=>per[1].some(y=>y.cat===x.cat))?.cat;
  if(!cat) return '';
  const side=(L,t)=>{
    const img=typeof L.ath.headshot==='string'?L.ath.headshot:L.ath.headshot?.href||'';
    const href=leaderHref(L.ath,g);
    const inner=(img?'<img src="'+esc(espnImg(img,80))+'" alt="">':'')+'<div class="km-name">'+esc(L.name)+'</div><div class="km-team" style="color:'+readableTeamColor(t.color)+'">'+esc(t.name)+'</div><div class="km-val">'+esc(L.dv)+'</div>';
    return href?'<a class="km-side" href="'+esc(href)+'" target="_blank" rel="noopener" title="Player stats">'+inner+'</a>':'<div class="km-side">'+inner+'</div>';
  };
  const a=per[0].find(x=>x.cat===cat), b=per[1].find(x=>x.cat===cat);
  if(!a?.name||!b?.name) return '';
  return stSec('Key matchup','<div class="km-cat">'+esc(a.label)+(g.state==='pre'?' · season':'')+'</div><div class="st-km">'+side(a,g.teams[0])+'<div class="km-vs">vs</div>'+side(b,g.teams[1])+'</div>');
}
async function loadStory(g){
  const id=String(g.id), sp=sport;
  const paint=s=>{
    if(sport!==sp||String(detailGameId)!==id) return;
    const el=$('story'); if(!el) return;
    const cur=games.find(x=>String(x.id)===id)||g;
    if(cur.state==='post'){el.remove();return;}
    const h=storyHTML(cur,s);
    el.innerHTML=h; el.hidden=!h;
  };
  paint(null);
  const [,s]=await Promise.all([ensureStandings(sp).catch(()=>null),getSummary(g).catch(()=>null)]);
  if(sp==='nfl'||sp==='cfb'){
    const ids=new Set();
    try{
      const per=s?summaryLeaderList(g,s):[];
      let all=g.teams.flatMap((t,i)=>msFrom(per[i]||[],t.name));
      if(!all.length) all=g.teams.flatMap(t=>msFrom(t.sl||[],t.name));
      const bad=s?summaryInactive(s,injInactiveMS):null;
      for(const m of all) if(m.pid&&!inInactive(bad,m.pid,m.pn)) ids.add(m.pid);
    }catch{}
    await Promise.all([ensureFbStats(g).catch(()=>null),...[...ids].map(id=>athleteInactiveMS(sp,id))]);
  }
  paint(s);
  if(sp===sport){ try{ const cur=games.find(x=>String(x.id)===id); if(cur) dpWPSync(cur); }catch(e){} try{render(true)}catch(e){} }
}

// === paint ===
const paintSrcMap=new WeakMap();
function paintUnchanged(oldEl,newEl,html){
  const prev=paintSrcMap.get(oldEl);
  return prev!==undefined ? prev===html : oldEl.outerHTML===html;
}
function rewriteCardInner(oldEl,newEl){
  const cv=oldEl.querySelector(':scope > canvas.la-fx');
  const pin=oldEl.querySelector(':scope > .rt-top > .rt-tr > .gp-btn, :scope > .uf-top > .gp-btn');
  oldEl.innerHTML=newEl.innerHTML;
  if(cv) oldEl.insertBefore(cv,oldEl.firstChild);
  if(pin){
    const host=oldEl.querySelector(':scope > .rt-top > .rt-tr')||oldEl.querySelector(':scope > .uf-top');
    if(host&&!host.querySelector(':scope > .gp-btn')) host.appendChild(pin);
  }
}
let __v23UserScrolling = false, __v23ScrollTimer = 0, __v23PendingHtml = null, __v23ForceNext = false;
window.__v23ForceNextPaint = () => { __v23ForceNext = true; };
(function bindUserScrollGuard() {
  const markActive = () => {
    __v23UserScrolling = true;
    clearTimeout(__v23ScrollTimer);
    __v23ScrollTimer = setTimeout(() => {
      __v23UserScrolling = false;
      if (__v23PendingHtml != null) {
        const h = __v23PendingHtml;
        __v23PendingHtml = null;
        try { paintList(h); } catch {}
      }
    }, 120);
  };
  window.addEventListener('touchmove', markActive, { passive: true });
  window.addEventListener('wheel', markActive, { passive: true });
  document.addEventListener('click', () => { __v23ForceNext = true; }, true);
})();
function _directContentKids(el) {
  return [...el.children].filter(c => !(c.tagName === 'CANVAS' && c.classList.contains('la-fx')));
}
function trySurgicalPatch(oldEl, newEl) {
  if (!oldEl || !newEl || !oldEl.classList.contains('game') || !newEl.classList.contains('game')) return false;
  // SD-97d: has-smart-tab toggles with the tab tray; ignore it here and sync it below instead of rebuilding the card.
  const _noTab = c => String(c || '').split(/\s+/).filter(t => t && t !== 'has-smart-tab').join(' ');
  if (_noTab(oldEl.className) !== _noTab(newEl.className)) return false;
  const _noTray = k => k.filter(c => !(c.classList && (c.classList.contains('smart-tab-row') || c.classList.contains('evt-deco') || c.classList.contains('hz-fx') || c.classList.contains('kl-wx-fx'))));
  const oKids = _noTray(_directContentKids(oldEl)), nKids = _noTray(_directContentKids(newEl));
  if (oKids.length !== nKids.length) return false;
  for (let i = 0; i < oKids.length; i++) {
    if (oKids[i].tagName !== nKids[i].tagName || oKids[i].className !== nKids[i].className) return false;
  }
  const oSc = oldEl.querySelectorAll('.rt-score'), nSc = newEl.querySelectorAll('.rt-score');
  if (oSc.length !== nSc.length) return false;
  for (let i = 0; i < oSc.length; i++) {
    if (oSc[i].className !== nSc[i].className || oSc[i].innerHTML !== nSc[i].innerHTML) {
      // Let 3D flip-clock / score-flash animations run cleanly via full inner rewrite
      if (nSc[i].classList.contains('la-pop') || nSc[i].classList.contains('score-flash') || nSc[i].querySelector('.v22-flip')) return false;
      oSc[i].className = nSc[i].className;
      oSc[i].innerHTML = nSc[i].innerHTML;
    }
  }
  const syncSel = sel => {
    const a = oldEl.querySelector(sel), b = newEl.querySelector(sel);
    if (!a && !b) return true;
    if (!a || !b) return false;
    if (a.className !== b.className) a.className = b.className;
    if (a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML;
    return true;
  };
  // SD-97: keep the top-right header pills (smart state pill, TV, bell) fresh on surgical patches; preserve the injected pin button.
  {
    const a = oldEl.querySelector(':scope > .rt-top > .rt-tr'), b = newEl.querySelector(':scope > .rt-top > .rt-tr');
    if (!!a !== !!b) return false;
    if (a && b) {
      const pin = a.querySelector(':scope > .gp-btn');
      const cmp = a.cloneNode(true); cmp.querySelectorAll(':scope > .gp-btn').forEach(n => n.remove());
      if (cmp.innerHTML !== b.innerHTML) { a.innerHTML = b.innerHTML; if (pin && !a.querySelector(':scope > .gp-btn')) a.appendChild(pin); }
    }
  }
  // SD-97b/d: smart tab tray is a direct child of the card; add/remove/update 1-4 tabs + toggle has-smart-tab on surgical patches.
  {
    const a = oldEl.querySelector(':scope > .smart-tab-row'), b = newEl.querySelector(':scope > .smart-tab-row');
    if (a && b) { if (a.outerHTML !== b.outerHTML) a.replaceWith(b.cloneNode(true)); }
    else if (a && !b) a.remove();
    else if (!a && b) { const top = oldEl.querySelector(':scope > .rt-top'); if (top) top.after(b.cloneNode(true)); else oldEl.appendChild(b.cloneNode(true)); }
    oldEl.classList.toggle('has-smart-tab', !!b);
  }
  // v2.4 Donut: sync data-evt attribute & .evt-deco atomically on surgical patches
  {
    const nEvt = newEl.getAttribute('data-evt');
    if (nEvt) oldEl.setAttribute('data-evt', nEvt); else oldEl.removeAttribute('data-evt');
    const a = oldEl.querySelector(':scope > .evt-deco'), b = newEl.querySelector(':scope > .evt-deco');
    if (a && b) { if (a.outerHTML !== b.outerHTML) a.replaceWith(b.cloneNode(true)); }
    else if (a && !b) a.remove();
    else if (!a && b) oldEl.prepend(b.cloneNode(true));
  }
  // v2.11 Key Lime: sync outdoor weather/dusk progression attributes & .kl-wx-fx atomically
  {
    for (const attr of ['data-wx-prog', 'data-wx-stage', 'data-dusk-stage']) {
      const nv = newEl.getAttribute(attr);
      if (nv) oldEl.setAttribute(attr, nv); else oldEl.removeAttribute(attr);
    }
    const wa = oldEl.querySelector(':scope > .kl-wx-fx'), wb = newEl.querySelector(':scope > .kl-wx-fx');
    if (wa && wb) { if (wa.outerHTML !== wb.outerHTML) wa.replaceWith(wb.cloneNode(true)); }
    else if (wa && !wb) wa.remove();
    else if (!wa && wb) oldEl.prepend(wb.cloneNode(true));
  }
  if (!syncSel('.v3-moment-strip')) return false;
  if (!syncSel('.rt-badge') || !syncSel('.v3-turf') || !syncSel('.v3-court') || !syncSel('.live-line') || !syncSel('.rt-wp')) return false;
  return true;
}
if(!window.__klLaterWeekBound){
  window.__klLaterWeekBound=true;
  document.addEventListener('toggle', e => {
    const d = e.target && e.target.closest && e.target.closest('[data-later-week]');
    if (!d) return;
    try { localStorage.setItem('sb-later-week-open', d.open ? '1' : '0'); } catch {}
  }, true);
}
function paintList(html){
  if(window.__laDemo){return;}
  if(__v23UserScrolling && !__v23ForceNext){ __v23PendingHtml = html; return; }
  __v23ForceNext = false;
  __v23PendingHtml = null;
  const cvP=(typeof window.__cvBeforePaint==='function')?window.__cvBeforePaint():null;
  const list=$('list');
  const tpl=document.createElement('template');
  tpl.innerHTML=html||'';
  const next=[...tpl.content.children];
  const key=el=>{
    if(el.dataset&&el.dataset.gid) return 'gid:'+el.dataset.gid;
    if(el.dataset&&el.dataset.rpId) return 'rp:'+el.dataset.rpId;
    if(el.dataset&&el.dataset.open) return 'g:'+el.dataset.open;
    if(el.dataset&&el.dataset.alSp) return 'al:'+el.dataset.alSp;
    const open=el.querySelector&&el.querySelector('[data-open]');
    if(open) return 't:'+open.dataset.open;
    return el.tagName+':'+(el.className||'')+':'+(el.textContent||'').slice(0,48);
  };
  const cur=[...list.children];
  const wasSkeleton=cur.some(el=>el.classList&&el.classList.contains('sk-card'));
  const hasReal=next.some(el=>el.classList&&(el.classList.contains('game')||el.classList.contains('rp-card')||el.classList.contains('uf-evcard')||el.classList.contains('al-sec')));
  const savedY=window.scrollY||document.documentElement.scrollTop||0;
  const prevH=list.offsetHeight;
  if(savedY>0 && prevH>0) list.style.minHeight=prevH+'px';
  const patchEl=(oldEl,newEl)=>{
    if(paintUnchanged(oldEl,newEl,newEl.outerHTML)) return false;
    if(trySurgicalPatch(oldEl,newEl)) return true;
    const oldImgs=[...oldEl.querySelectorAll('img')];
    const newImgs=[...newEl.querySelectorAll('img')];
    const keep=oldImgs.length===newImgs.length&&oldImgs.every((img,n)=>img.getAttribute('src')===newImgs[n].getAttribute('src'));
    if(keep){
      oldEl.className=newEl.className;
      if(newEl.getAttribute('style')!=null) oldEl.setAttribute('style', newEl.getAttribute('style'));
      else oldEl.removeAttribute('style');
      if(newEl.dataset.open) oldEl.dataset.open=newEl.dataset.open;
      for(const at of ['data-la','data-fxk','data-burst','data-run-side']){ if(newEl.hasAttribute(at)) oldEl.setAttribute(at,newEl.getAttribute(at)); else oldEl.removeAttribute(at); }
      rewriteCardInner(oldEl,newEl);
      [...oldEl.querySelectorAll('img')].forEach((img,n)=>{if(oldImgs[n]) img.replaceWith(oldImgs[n]);});
      return true;
    }
    oldEl.replaceWith(newEl);
    return true;
  };
  const same=cur.length===next.length&&cur.every((el,i)=>key(el)===key(next[i]));
  const touched=[];
  if(!same){
    // Reuse existing keyed DOM nodes in-place instead of wiping all cards (prevents mobile scroll-to-top snaps & layout thrash)
    const byKey=new Map();
    for(const el of cur){ const k=key(el); if(!byKey.has(k)) byKey.set(k,el); }
    const nextNodes=[];
    for(const newEl of next){
      const k=key(newEl);
      const existing=byKey.get(k);
      if(existing && existing.tagName===newEl.tagName){
        byKey.delete(k);
        if(!paintUnchanged(existing,newEl,newEl.outerHTML)){
          if(trySurgicalPatch(existing,newEl)){ nextNodes.push(existing); touched.push(existing); continue; }
          const oldImgs=[...existing.querySelectorAll('img')];
          const newImgs=[...newEl.querySelectorAll('img')];
          const keep=oldImgs.length===newImgs.length&&oldImgs.every((img,n)=>img.getAttribute('src')===newImgs[n].getAttribute('src'));
          if(keep){
            existing.className=newEl.className;
            if(newEl.getAttribute('style')!=null) existing.setAttribute('style', newEl.getAttribute('style'));
            else existing.removeAttribute('style');
            if(newEl.dataset.open) existing.dataset.open=newEl.dataset.open;
            for(const at of ['data-la','data-fxk','data-burst','data-run-side']){ if(newEl.hasAttribute(at)) existing.setAttribute(at,newEl.getAttribute(at)); else existing.removeAttribute(at); }
            rewriteCardInner(existing,newEl);
            [...existing.querySelectorAll('img')].forEach((img,n)=>{if(oldImgs[n]) img.replaceWith(oldImgs[n]);});
            nextNodes.push(existing);
            touched.push(existing);
          } else {
            nextNodes.push(newEl);
            touched.push(newEl);
          }
        } else {
          nextNodes.push(existing);
        }
      } else {
        nextNodes.push(newEl);
        touched.push(newEl);
      }
    }
    const nextSet=new Set(nextNodes);
    for(const el of cur) if(!nextSet.has(el)) el.remove();
    let ref=null;
    for(let i=nextNodes.length-1;i>=0;i--){
      const node=nextNodes[i];
      if(node.nextSibling!==ref || node.parentNode!==list) list.insertBefore(node,ref);
      ref=node;
    }
    if(wasSkeleton&&hasReal&&!reduceMotion()){
      list.classList.remove('list-handoff');
      void list.offsetWidth;
      list.classList.add('list-handoff');
    }
  } else {
    for(let i=0;i<next.length;i++){
      if(patchEl(cur[i],next[i])) touched.push(list.children[i]);
    }
  }
  for(const el of touched) fitParlayPills(el);
  try{ siSyncLive(); }catch(e){}
  if(savedY>0){
    const afterY=window.scrollY||document.documentElement.scrollTop||0;
    if(Math.abs(afterY-savedY)>1) window.scrollTo({top:savedY,behavior:'instant'});
    requestAnimationFrame(()=>{
      list.style.minHeight='';
      const y2=window.scrollY||document.documentElement.scrollTop||0;
      if(Math.abs(y2-savedY)>1 && !document.body.classList.contains('modal-open')) window.scrollTo({top:savedY,behavior:'instant'});
    });
  } else if(list.style.minHeight){
    list.style.minHeight='';
  }
  {const kids=list.children; for(let i=0;i<next.length&&i<kids.length;i++) paintSrcMap.set(kids[i],next[i].outerHTML);}
  if(cvP&&typeof window.__cvAfterPaint==='function') window.__cvAfterPaint(cvP);
}

// === pins-ranking ===
function isCloseGame(g){
  if(!g||g.state!=='in') return false;
  if(sport==='ufc') return true;
  const a=parseFloat(g.teams?.[0]?.score), h=parseFloat(g.teams?.[1]?.score);
  if(!Number.isFinite(a)||!Number.isFinite(h)) return false;
  return Math.abs(a-h)<=(CLOSE_MARGIN[sport]??8);
}
function filterCounts(){
  const q=($('search').value||'').toLowerCase().trim();
  const m=g=>!q||g.teams.some(t=>(t.name+' '+t.nick).toLowerCase().includes(q));
  return {live:games.filter(g=>laIsLive(g)&&m(g)).length, close:games.filter(g=>isCloseGame(g)&&m(g)).length};
}
const pinMoreOpen=new Set();
const pinSched=new Map();
function pinKey(team){return sport+':'+team}
function pinTeamGames(team){
  const byId=new Map();
  for(const g of games) if(g.teams.some(t=>t.name===team)) byId.set(String(g.id),g);
  const tid=pinTeamId(team);
  const ex=tid?pinSched.get(sport+':'+tid):null;
  for(const g of ex?.games||[]) if(!byId.has(String(g.id))) byId.set(String(g.id),g);
  return [...byId.values()].sort((a,b)=>a.date-b.date);
}
function pinTeamId(team){
  for(const g of games){const t=g.teams.find(t=>t.name===team); if(t&&t.tid) return String(t.tid)}
  for(const v of pinSched.values()) for(const g of v.games||[]){const t=g.teams.find(t=>t.name===team); if(t&&t.tid) return String(t.tid)}
  return '';
}
function pinNextGames(team){
  const all=pinTeamGames(team);
  const live=all.filter(g=>g.state==='in');
  const up=all.filter(g=>g.state==='pre'&&g.date.getTime()>Date.now()-6*36e5);
  return [...live,...up];
}
function pinParseSchedule(data){
  const evs=(data?.events||[]).map(ev=>{
    const c=(ev.competitions||[])[0]||{};
    const comps=(c.competitors||[]).map(x=>({...x,score:(x.score&&typeof x.score==='object')?(x.score.displayValue??x.score.value??''):x.score, team:x.team||{}}));
    return {...ev, competitions:[{...c, competitors:comps, status:c.status||ev.status}]};
  });
  return parse({events:evs});
}
async function pinLoadSchedule(team){
  const tid=pinTeamId(team);
  if(!tid||sport==='ufc') return; // UFC fighters: use loaded fights only
  const k=sport+':'+tid;
  const cur=pinSched.get(k);
  if(cur&&(cur.state==='loading'||cur.state==='ok')) return;
  pinSched.set(k,{state:'loading',games:[]});
  const sp=sport;
  render(true);
  try{
    const data=await getJSON(`${API}${SPORTS[sp].path}/teams/${encodeURIComponent(tid)}/schedule`);
    pinSched.set(k,{state:'ok',games:pinParseSchedule(data)});
  }catch{pinSched.set(k,{state:'err',games:[]})}
  if(sport===sp) render(true);
}
function pinnedTeamsHTML(q, skipIds){
  const teams=(favs[sport]||[]).filter(Boolean);
  if(!teams.length) return {html:'', ids:new Set()};
  const skip = skipIds instanceof Set ? skipIds : new Set();
  const ids=new Set();
  const stData=typeof stNow==='function'?stNow(sport):null;
  const hubChips=[];
  let cardsBody='';
  for(const team of teams){
    const nextAll=pinNextGames(team);
    const next=nextAll.filter(g=>!skip.has(String(g.id)));
    if(q && !nextAll.some(g=>g.teams.some(t=>(t.name+' '+t.nick).toLowerCase().includes(q))) && !team.toLowerCase().includes(q)) continue;
    const open=pinMoreOpen.has(pinKey(team));
    const list=open?next.slice(0,3):next.slice(0,1);
    const ref=pinTeamGames(team).flatMap(g=>g.teams).find(t=>t.name===team);
    const stRow=stData&&typeof stFind==='function'?stFind(stData,{tid:ref?.tid||'',name:team}):null;
    const tid=pinTeamId(team);
    const st=tid?pinSched.get(sport+':'+tid):null;

    // Build compact My Teams glance chip (live score, recent final, or next game, streak, playoff seed)
    const g0=nextAll[0]||pinTeamGames(team).filter(g=>g.state==='post').slice(-1)[0]||null;
    let statusTxt='No game soon', isLiveChip=false;
    const isFinalChip=!!(g0&&g0.state==='post');
    const mtGid=g0?(sport+':'+String(g0.id)):'';
    const mtBlocked=isFinalChip&&window.__jellybean&&window.__jellybean.isSpoilerBlocked?window.__jellybean.isSpoilerBlocked(sport,mtGid):false;
    if(g0){
      const opp=g0.teams.find(t=>t.name!==team)||g0.teams[0];
      const me=g0.teams.find(t=>t.name===team)||g0.teams[0];
      if(g0.state==='in'){
        isLiveChip=true;
        statusTxt='● '+me.score+'–'+opp.score+' vs '+opp.name+(g0.detail?' · '+g0.detail:'');
      }else if(isFinalChip){
        statusTxt='Final · '+me.score+'–'+opp.score+' '+(g0.teams[0].name===team?'@ ':'vs ')+opp.name;
      }else{
        const when=g0.date?g0.date.toLocaleDateString([],{weekday:'short'})+' '+g0.date.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'';
        statusTxt=(g0.teams[0].name===team?'@ ':'vs ')+opp.name+(when?' · '+when:'');
      }
    }
    const metaBits=[];
    if(stRow?.seed) metaBits.push('#'+stRow.seed+(stRow.conf?' '+stRow.conf:''));
    if(stRow?.rec) metaBits.push(stRow.rec);
    if(stRow?.streak) metaBits.push(stRow.streak);
    const logoSrc=ref?.logo||stRow?.logo||'';
    hubChips.push('<button type="button" class="mt-chip'+(isLiveChip?' live':'')+(isFinalChip?' is-final':'')+(mtBlocked?' jb-spoiler-hidden':'')+'"'+(g0?' data-open="'+esc(g0.id)+'" data-mt-gid="'+esc(mtGid)+'" data-mt-sport="'+esc(sport)+'" data-mt-state="'+esc(g0.state)+'"':' data-mt-scroll="'+esc(team)+'"')+'>'
      +(logoSrc?'<img class="mt-logo" src="'+esc(espnImg(logoSrc,40))+'" alt="">':'<span class="mt-ini">'+esc(team.slice(0,3))+'</span>')
      +'<span class="mt-info"><span class="mt-top"><strong>'+esc(ref?.nick||stRow?.name||team)+'</strong>'+(metaBits.length?'<span class="mt-meta">'+esc(metaBits.join(' · '))+'</span>':'')+'</span>'
      +'<span class="mt-sub'+(isLiveChip?' live':'')+'">'+esc(statusTxt)+'</span></span></button>');

    if(list.length || !skip.size){
      cardsBody+='<div class="pin-team'+(open?' pin-open':'')+'" data-pin-team="'+esc(team)+'">'
        +'<div class="pin-team-h">'+(logoSrc?'<img src="'+esc(espnImg(logoSrc,36))+'" alt="">':'')+'<span>★ '+esc(ref?.nick||stRow?.name||team)+'</span>'
        +(metaBits.length?'<span class="pin-team-meta">'+esc(metaBits.join(' · '))+'</span>':'')
        +(st?.state==='loading'?'<span style="color:var(--dim);font-weight:500">Loading…</span>':'')+'</div>';
      if(list.length){ for(const g of list){ ids.add(String(g.id)); cardsBody+=card(g); } }
      else cardsBody+='<div class="pin-empty">No upcoming '+(sport==='ufc'?'fights':'games')+' found for '+esc(team)+'.</div>';
      const canFetch=sport!=='ufc'&&!!tid&&(!st||st.state==='err');
      if(open || next.length>1 || (next.length>=1 && canFetch) || (!next.length && canFetch)){
        cardsBody+='<div class="pin-more-wrap"><button type="button" class="pin-more" data-pin-more="'+esc(team)+'" aria-expanded="'+open+'">'+(open?'Hide next 3 ▴':'Show next 3 ▾')+'</button></div>';
      }
      cardsBody+='</div>';
    }
  }
  if(!cardsBody && !hubChips.length) return {html:'', ids};
  const hubHTML=hubChips.length?'<div id="my-teams" class="mt-hub" aria-label="My Teams quick glance">'+hubChips.join('')+'</div>':'';
  return {html:'<h2 class="pinned-h sec-h">★ My Teams</h2>'+hubHTML+cardsBody, ids};
}
function liveSecsRemaining(g, sp) {
  if (!g || g.state !== 'in') return 99999;
  sp = sp || g._laSport || sport;
  const p = Math.max(1, +g.period || 1);
  let remInP = null;
  try { if (typeof clockSecs === 'function') remInP = clockSecs(g.clock); } catch {}
  if (remInP == null) {
    const m = String(g.clock || g.detail || '').match(/(\d{1,2}):(\d{2})/);
    if (m) remInP = (+m[1]) * 60 + (+m[2]);
  }
  if (sp === 'mlb') return p >= 9 ? 0 : (9 - p) * 420;
  if (sp === 'nhl') {
    if (p >= 4) return 0;
    return (3 - p) * 1200 + (remInP != null ? remInP : 600);
  }
  if (sp === 'nfl' || sp === 'cfb') {
    if (p >= 5) return 0;
    return (4 - p) * 900 + (remInP != null ? remInP : 450);
  }
  if (sp === 'nba' || sp === 'wnba') {
    const perLen = sp === 'wnba' ? 600 : 720;
    if (p >= 5) return 0;
    return (4 - p) * perLen + (remInP != null ? remInP : perLen / 2);
  }
  if (sp === 'ufc') {
    const maxR = /main|title|champ/i.test(String(g.detail || g.note || '')) ? 5 : 3;
    if (p >= maxR) return remInP != null ? remInP : 120;
    return (maxR - p) * 300 + (remInP != null ? remInP : 150);
  }
  return remInP != null ? remInP : 1800;
}
function isClosingMinutes(g, sp, remSec) {
  if (!g || g.state !== 'in') return false;
  sp = sp || g._laSport || sport;
  const rem = remSec != null ? remSec : liveSecsRemaining(g, sp);
  if (sp === 'mlb') return (+g.period || 0) >= 9;
  if (sp === 'ufc') return rem <= 180;
  return rem <= 360;
}
function pickBestLiveGame(liveList, sp) {
  sp = sp || sport;
  const active = (liveList || []).filter(g => g && g.state === 'in' && g.teams && g.teams.length >= 2);
  if (!active.length) return null;
  let best = null, bestScore = -1;
  for (const g of active) {
    const s = typeof computeSweatIndex === 'function' ? computeSweatIndex(g, g._laSport || sp) : 0;
    if (s > bestScore) { bestScore = s; best = g; }
  }
  if (!best || bestScore < 25) return null;
  return { game: best, score: bestScore };
}
function compareLiveGames(a, b, sp, bestId) {
  const spA = a._laSport || sp || sport, spB = b._laSport || sp || sport;
  const autoFloat = !(window.__jbPrefs && window.__jbPrefs.get().autoFloat === false);
  const remA = liveSecsRemaining(a, spA), remB = liveSecsRemaining(b, spB);
  if (!autoFloat) return remB - remA;
  const favA = !!(a.teams && a.teams.some(t => (favs[spA] || []).includes(t.name)));
  const favB = !!(b.teams && b.teams.some(t => (favs[spB] || []).includes(t.name)));
  const bestA = !!(bestId && String(a.id) === String(bestId));
  const bestB = !!(bestId && String(b.id) === String(bestId));
  const closeA = isClosingMinutes(a, spA, remA) || (typeof isRedZoneGame === 'function' && isRedZoneGame(a)) || (typeof isCrunchGame === 'function' && isCrunchGame(a));
  const closeB = isClosingMinutes(b, spB, remB) || (typeof isRedZoneGame === 'function' && isRedZoneGame(b)) || (typeof isCrunchGame === 'function' && isCrunchGame(b));
  const poA = typeof klPostseasonInfo === 'function' && klPostseasonInfo(a, spA).isPlayoff;
  const poB = typeof klPostseasonInfo === 'function' && klPostseasonInfo(b, spB).isPlayoff;
  if (poA !== poB) return poA ? -1 : 1;
  const tierA = (closeA || bestA) ? 0 : favA ? 1 : 2;
  const tierB = (closeB || bestB) ? 0 : favB ? 1 : 2;
  if (tierA !== tierB) return tierA - tierB;
  if (tierA === 0) return remA - remB;
  if (tierA === 1) return remA - remB;
  // v2.11 Key Lime: gentle capped learning boost strictly within non-pinned regular tier (never outranks pinned/best/crunch)
  if (tierA === 2 && window.__klPersonal && typeof window.__klPersonal.gameBoost === 'function') {
    const ba = window.__klPersonal.gameBoost(a, spA);
    const bb = window.__klPersonal.gameBoost(b, spB);
    if (Math.abs(ba - bb) >= 0.08) return bb - ba;
  }
  return remB - remA;
}
const KL_RIVALRIES = {
  nfl: [['DAL','PHI'],['DAL','NYG'],['DAL','WSH'],['GB','CHI'],['GB','MIN'],['GB','DET'],['KC','BUF'],['KC','CIN'],['KC','LV'],['BAL','PIT'],['BAL','CIN'],['SF','SEA'],['SF','LAR'],['NE','NYJ'],['NE','MIA'],['NO','ATL']],
  nba: [['BOS','LAL'],['BOS','NYK'],['BOS','PHI'],['BOS','MIA'],['LAL','LAC'],['LAL','GSW'],['NYK','BKN'],['NYK','MIA'],['DAL','SAS'],['DEN','LAL'],['MIL','BOS'],['PHX','DAL']],
  nhl: [['BOS','MTL'],['BOS','TOR'],['NYR','NYI'],['NYR','NJD'],['PIT','PHI'],['PIT','WSH'],['EDM','CGY'],['COL','DET'],['CHI','STL'],['TOR','MTL'],['VGK','EDM']],
  mlb: [['NYY','BOS'],['NYY','NYM'],['LAD','SF'],['CHC','STL'],['PHI','NYM'],['ATL','PHI'],['HOU','TEX'],['SD','LAD']],
  cfb: [['MICH','OSU'],['ALA','AUB'],['TEX','OU'],['USC','ND'],['FLA','FSU'],['UGA','FLA'],['ORE','WASH'],['CLEM','SC']]
};
function klIsRivalryPair(sp, a, b) {
  const list = KL_RIVALRIES[sp];
  if (!list || !a || !b) return false;
  const x = String(a).toUpperCase(), y = String(b).toUpperCase();
  return list.some(([p, q]) => (p === x && q === y) || (p === y && q === x));
}
function klParseRecPct(rec) {
  const m = String(rec || '').match(/^(\d+)-(\d+)(?:-(\d+))?/);
  if (!m) return null;
  const w = +m[1], l = +m[2], t = +(m[3] || 0), tot = w + l + t;
  return tot >= 3 ? (w + 0.5 * t) / tot : null;
}
function klParseSpreadAbs(g) {
  const raw = String(g?.spread || g?.od?.d || '');
  const m = raw.match(/([+-]?\d+(?:\.\d+)?)/);
  return m ? Math.abs(parseFloat(m[1])) : null;
}
function klCleanStakeText(s) {
  return String(s || '').replace(/^[\s⚡🔥🏆🎯🚨★·•-]+/u, '').trim();
}
function upcomingImportanceInfo(g, sp) {
  const sk = sp || g?._laSport || sport;
  const [A, H] = (g && Array.isArray(g.teams) && g.teams.length >= 2) ? g.teams : [null, null];
  if (!A || !H) return { score: 0, reason: 'Upcoming matchup', proof: '', isFav: false, isPlayoff: false, isRivalry: false, isCloseOdds: false };

  let score = 0;
  let reason = '', proof = '';

  // 1. Favorites first (sport-aware)
  const favA = typeof klTeamIsFav === 'function' ? klTeamIsFav(A, sk) : (favs[sk] || []).includes(A.name);
  const favH = typeof klTeamIsFav === 'function' ? klTeamIsFav(H, sk) : (favs[sk] || []).includes(H.name);
  const isFavMatch = favA || favH;
  if (favA && favH) score += 1200;
  else if (isFavMatch) score += 1000;

  // 2. Loaded stakes: playoff / clinch / division lead / seed battle / game notes
  let stObj = null;
  try { if (typeof ST_PATH !== 'undefined' && ST_PATH[sk] && typeof stNow === 'function') stObj = stNow(sk); } catch {}
  const stA = stObj && typeof stFind === 'function' ? stFind(stObj, A) : null;
  const stB = stObj && typeof stFind === 'function' ? stFind(stObj, H) : null;
  let stake = null;
  try { if (typeof storyStakes === 'function' && sk === sport) stake = storyStakes(g); } catch {}

  const noteHl = Array.isArray(g.notes)
    ? (g.notes.map(n => n?.headline || n?.text || '').filter(Boolean)[0] || '')
    : (typeof g.notes === 'string' ? g.notes.trim() : '');
  const stakeTxt = ((stake?.card || '') + ' ' + (stake?.long || '') + ' ' + noteHl).toLowerCase();
  const hasClinch = !!(stA?.cl || stB?.cl || /clinch|playoff|postseason|bowl|championship|cup|finals|wild card|play-in|division lead/.test(stakeTxt));
  const po = (typeof klPostseasonInfo === 'function') ? klPostseasonInfo(g, sk) : { isPlayoff: false, boost: 0, kind: '' };
  const isPlayoff = !!(po.isPlayoff || (stake && /playoff|seed|wild card|play-in|clinch|division lead/.test(stakeTxt)) || /playoff|championship|finals|wild card/.test(noteHl.toLowerCase()));

  if (po.boost) score += po.boost + (po.isPlayoff ? 2400 : 0);
  else if (hasClinch || isPlayoff) score += (stake && /division lead|clinch/.test(stakeTxt)) ? 340 : 280;
  else if (stake) score += 210;
  if ((A.rank && A.rank <= 25) || (H.rank && H.rank <= 25)) score += 70;

  // 3. Rivalry or same-division matchup
  const sameDiv = !!(stA && stB && stA.div && stA.div === stB.div);
  const classicRiv = klIsRivalryPair(sk, A.name, H.name);
  const isRivalry = sameDiv || classicRiv;
  if (isRivalry) score += sameDiv && classicRiv ? 200 : 175;

  // 4. Close standings / two winning teams
  let closeStandings = false;
  if (stA && stB && stA.conf && stA.conf === stB.conf) {
    const gap = sk === 'nhl' ? Math.abs((stA.pts || 0) - (stB.pts || 0)) : Math.abs(((stA.w - stA.l) - (stB.w - stB.l)) / 2);
    if (gap <= (sk === 'nhl' ? 4 : 2)) { closeStandings = true; score += 140; }
  }
  const aRec = A.record || A.rec || stA?.rec || '', hRec = H.record || H.rec || stB?.rec || '';
  const pA = klParseRecPct(aRec), pH = klParseRecPct(hRec);
  const bothWinning = pA !== null && pH !== null && pA >= 0.55 && pH >= 0.55;
  if (bothWinning) score += closeStandings ? 60 : 115;

  // 5. Close pregame odds
  const spAbs = klParseSpreadAbs(g);
  const isCloseOdds = spAbs !== null && spAbs <= 3.5;
  if (spAbs !== null) {
    if (spAbs <= 2.5) score += 115;
    else if (spAbs <= 3.5) score += 90;
    else if (spAbs <= 5.5) score += 45;
  }

  // 6. National TV + gentle capped on-device learning boost
  if (/\b(ABC|CBS|FOX|NBC|ESPN|TNT|Prime)\b/i.test(String(g.tv || ''))) score += 35;
  try {
    if (!isFavMatch && window.__klPersonal && typeof window.__klPersonal.gameBoost === 'function') {
      score += Math.round(window.__klPersonal.gameBoost(g, sk) * 30);
    }
  } catch {}

  // Build ONE honest reason + proof strictly from already-loaded facts
  const recPair = (aRec && hRec) ? (A.name + ' ' + aRec + ' at ' + H.name + ' ' + hRec) : (g.venue || (A.nick || A.name) + ' at ' + (H.nick || H.name));
  const aNick = A.nick || A.name, hNick = H.nick || H.name;

  if (isFavMatch) {
    const mine = favA && favH ? (aNick + ' vs ' + hNick) : (favH ? ('Your ' + hNick + ' at home') : ('Your ' + aNick + ' on the road'));
    reason = mine;
    proof = stake ? klCleanStakeText(stake.card) : recPair;
  } else if (stake && stake.card) {
    reason = klCleanStakeText(stake.card);
    proof = stake.long ? stake.long.replace(/\.$/, '') : recPair;
    if (proof.length > 56) proof = recPair;
  } else if (noteHl && /playoff|bowl|championship|cup|finals|classic|game \d/i.test(noteHl)) {
    reason = noteHl.slice(0, 44);
    proof = recPair;
  } else if (sameDiv) {
    const divName = String(stA.div || '').replace(/ Division$/i, '').trim();
    reason = (divName ? divName + ' matchup' : 'Division rivalry');
    proof = recPair;
  } else if (classicRiv) {
    reason = A.name + ' vs ' + H.name + ' rivalry';
    proof = recPair;
  } else if (bothWinning) {
    reason = 'Winning-record matchup';
    proof = recPair;
  } else if (isCloseOdds && (g.spread || g.od?.d)) {
    reason = 'Close line · ' + String(g.spread || g.od?.d).trim();
    proof = g.total ? ('O/U ' + g.total + (aRec && hRec ? ' · ' + aRec + ' vs ' + hRec : '')) : recPair;
  } else {
    reason = aNick + ' at ' + hNick;
    proof = (aRec && hRec) ? (A.name + ' ' + aRec + ' · ' + H.name + ' ' + hRec) : (g.venue || (g.tv ? String(g.tv).split(', ')[0] : 'Scheduled matchup'));
  }

  return { score, reason, proof, isFav: isFavMatch, isPlayoff, isRivalry, isCloseOdds };
}
function compareUpcomingGames(a, b, sp) {
  const ia = upcomingImportanceInfo(a, sp);
  const ib = upcomingImportanceInfo(b, sp);
  const poA = typeof klPostseasonInfo === 'function' ? klPostseasonInfo(a, sp) : { isPlayoff: false };
  const poB = typeof klPostseasonInfo === 'function' ? klPostseasonInfo(b, sp) : { isPlayoff: false };
  if (!!poA.isPlayoff !== !!poB.isPlayoff) return poA.isPlayoff ? -1 : 1;
  if (ia.score !== ib.score) return ib.score - ia.score;
  const da = (a.date instanceof Date && !isNaN(a.date)) ? a.date.getTime() : 9e15;
  const db = (b.date instanceof Date && !isNaN(b.date)) ? b.date.getTime() : 9e15;
  if (da !== db) return da - db;
  return String(a.id || '').localeCompare(String(b.id || ''));
}
function compareUpcomingChronoThenImportance(a, b, sp) {
  const aTbd = typeof klTimeUnknown === 'function' && klTimeUnknown(a);
  const bTbd = typeof klTimeUnknown === 'function' && klTimeUnknown(b);
  const da = (a.date instanceof Date && !isNaN(a.date)) ? a.date.getTime() : 9e15;
  const db = (b.date instanceof Date && !isNaN(b.date)) ? b.date.getTime() : 9e15;
  const dayA = a.date instanceof Date ? a.date.toDateString() : '';
  const dayB = b.date instanceof Date ? b.date.toDateString() : '';
  if (dayA !== dayB) return da - db;
  if (aTbd !== bTbd) return aTbd ? 1 : -1;
  if (!aTbd && !bTbd) {
    const wa = clockText(a.date), wb = clockText(b.date);
    if (wa !== wb) return da - db;
  }
  return compareUpcomingGames(a, b, sp);
}
function compareFeaturedUpcoming(a, b, sp) {
  const ba = typeof klDayBucket === 'function' ? klDayBucket(a) : 5;
  const bb = typeof klDayBucket === 'function' ? klDayBucket(b) : 5;
  const aFar = ba >= 3, bFar = bb >= 3;
  if (aFar !== bFar) return aFar ? 1 : -1;
  if (ba !== bb) return ba - bb;
  return compareUpcomingGames(a, b, sp);
}

// === cards-render ===
function _coreRender(skipTimer){
  for(const [id,items,current] of [['filters',Object.entries(FILTERS),filter]]){
    const html=items.map(([k,v])=>`<button data-${id}="${k}" class="${k===current?'on':''}" aria-pressed="${k===current}">${v}</button>`).join('');
    if($(id).dataset.html!==html){$(id).innerHTML=html;$(id).dataset.html=html;}
  }
  queueMicrotask(()=>{try{paintSportBadges();moveSegIndicator();paintMini();}catch{}});
  if(typeof requestAnimationFrame==='function') requestAnimationFrame(()=>{try{moveSegIndicator();}catch{}});
  for(const b of $('sports').children){const on=b.dataset.sports===sport;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
  const q=($('search').value||'').toLowerCase().trim();
  // Recent completed games for the All tab: last ~36h, or the most recent completed day if none
  const recentFinals=new Set();
  {
    const now=Date.now();
    const done=games.filter(g=>g.state==='post');
    for(const g of done) if(now-g.date.getTime()<=36*36e5) recentFinals.add(g);
    if(!recentFinals.size && done.length){
      const last=done.reduce((a,b)=>b.date>a.date?b:a);
      for(const g of done) if(ymd(g.date)===ymd(last.date)) recentFinals.add(g);
    }
  }
  const isUpcomingFresh=g=>{
    if(!g||g.state!=='pre'||!(g.date instanceof Date)||isNaN(g.date)) return false;
    if(/postpon|delay|suspend|cancel/i.test(String(g.detail||''))) return false;
    return g.date.getTime()>=Date.now()-4*36e5;
  };
  const tests={
    all:g=>g.state==='post'?recentFinals.has(g):(g.state!=='pre'||isUpcomingFresh(g)),
    live:g=>laIsLive(g),
    upcoming:g=>isUpcomingFresh(g) && g.date<=new Date(Date.now()+(sport==='ufc'?90:21)*864e5),
    final:g=>g.state==='post',
    favs:g=>g.teams.some(t=>isFav(t.name)),
  };
  const matchesLiveVibe=g=>{
    if(filter!=='live') return true;
    if(liveSub==='close') return isCloseGame(g);
    return true;
  };
  const matchesSearch=g=>!q || g.teams.some(t=>(t.name+' '+t.nick).toLowerCase().includes(q));
  const matchesTimeWindow=g=>{
    const tw=(window.__keyLime && window.__keyLime.getTimeWindow)?window.__keyLime.getTimeWindow():'any';
    if(tw==='any') return true;
    if(!g || !(g.date instanceof Date) || isNaN(g.date)) return true;
    const now=Date.now(), ts=g.date.getTime(), todayStr=ymd(new Date()), gDay=ymd(g.date);
    if(tw==='today') return laIsLive(g) || gDay===todayStr;
    if(tw==='tonight') return laIsLive(g) || (gDay===todayStr && g.date.getHours()>=17);
    if(tw==='next48') return laIsLive(g) || (g.state==='pre' && ts>=now-4*36e5 && ts<=now+48*36e5);
    if(tw==='recent') return g.state==='post' && ts>=now-24*36e5;
    return true;
  };
  const rank=g=>filter==='all'?(laIsLive(g)?0:g.state==='post'?1:2):(laIsLive(g)?0:ymd(g.date)>=ymd(new Date())?1:2);
  if (filter === 'live' && !q && Array.isArray(games) && games.length && !games.some(g => laIsLive(g)) && window.__klPersonal && window.__klPersonal.consumeRestoredLiveFallback(sport)) {
    filter = 'all';
    for (const [id, items, current] of [['filters', Object.entries(FILTERS), filter]]) {
      const h2 = items.map(([k, v]) => `<button data-${id}="${k}" class="${k === current ? 'on' : ''}" aria-pressed="${k === current}">${v}</button>`).join('');
      if ($(id).dataset.html !== h2) { $(id).innerHTML = h2; $(id).dataset.html = h2; }
    }
  }
  const filtered=games.filter(g=>tests[filter](g) && matchesSearch(g) && matchesLiveVibe(g) && matchesTimeWindow(g));
  const bestLive=pickBestLiveGame(filtered.filter(g=>laIsLive(g)), sport);
  const bestLiveId=bestLive?bestLive.game.id:null;
  const sortMode=(window.__keyLime && window.__keyLime.getSort)?window.__keyLime.getSort():'smart';
  const scoreMargin=g=>{
    if(!g||!Array.isArray(g.teams)||g.teams.length<2) return 999;
    const sa=parseFloat(g.teams[0].score), sh=parseFloat(g.teams[1].score);
    if(g.state==='pre'){
      const m=String(g.spread||g.od?.d||'').match(/([+-]?\d+(?:\.\d+)?)/);
      return m?Math.abs(parseFloat(m[1])):99;
    }
    return (Number.isFinite(sa)&&Number.isFinite(sh))?Math.abs(sa-sh):999;
  };
  const combinedScore=g=>{
    if(!g||!Array.isArray(g.teams)||g.teams.length<2) return -1;
    if(g.state==='pre'){
      const ou=parseFloat(g.total||g.od?.ou||'');
      return Number.isFinite(ou)?ou:-1;
    }
    const sa=parseFloat(g.teams[0].score), sh=parseFloat(g.teams[1].score);
    return (Number.isFinite(sa)&&Number.isFinite(sh))?(sa+sh):-1;
  };
  const shown=filtered.sort((a,b)=>{
    const ra=rank(a), rb=rank(b);
    if(ra!==rb) return ra-rb;
    if(sortMode==='closest'){
      const dm=scoreMargin(a)-scoreMargin(b);
      if(dm!==0) return dm;
    } else if(sortMode==='soonest'){
      if(ra===0 && laIsLive(a) && laIsLive(b)){
        const remA=liveSecsRemaining(a, a._laSport||sport), remB=liveSecsRemaining(b, b._laSport||sport);
        if(remA!==remB) return remA-remB;
      }
      return a.date-b.date;
    } else if(sortMode==='highscore'){
      const dc=combinedScore(b)-combinedScore(a);
      if(dc!==0) return dc;
    }
    if(ra===0 && laIsLive(a) && laIsLive(b)) return compareLiveGames(a,b,sport,bestLiveId);
    if(sortMode==='smart' && a.state==='pre' && b.state==='pre') return compareUpcomingChronoThenImportance(a,b,sport);
    // Gentle capped learning boost within same date/window for non-pinned games when Smart Sort is active
    if (sortMode === 'smart' && window.__klPersonal && typeof window.__klPersonal.gameBoost === 'function') {
      const sameDay = a.date instanceof Date && b.date instanceof Date && ymd(a.date) === ymd(b.date);
      const sameWin = sameDay && (a.state !== 'pre' || clockText(a.date) === clockText(b.date));
      if (sameWin) {
        const favA = !!(a.teams && a.teams.some(t => isFav(t.name)));
        const favB = !!(b.teams && b.teams.some(t => isFav(t.name)));
        if (favA !== favB) return favA ? -1 : 1;
        if (!favA && !favB) {
          const ba = window.__klPersonal.gameBoost(a, a._laSport || sport);
          const bb = window.__klPersonal.gameBoost(b, b._laSport || sport);
          if (Math.abs(ba - bb) >= 0.12) return bb - ba;
        }
      }
    }
    return (filter==='all'?(a.state==='post'&&!isJustFinal(a)):ra===2)?b.date-a.date:a.date-b.date;
  });
  try{ if(window.__keyLime && window.__keyLime.syncFilterState) window.__keyLime.syncFilterState(); }catch{}
  if(sport==='nba' && filter==='final') shown.length=Math.min(shown.length,100);
  // MLB: cap the feed at 10 games — favourites, then live, then upcoming (soonest first), then recent finals
  let mlbCapNote='';
  if(sport==='mlb' && shown.length>MLB_CAP && !mlbExpanded){
    const total=shown.length;
    const fav=g=>g.teams.some(t=>isFav(t.name));
    const tier=g=>fav(g)?0:laIsLive(g)?1:g.state==='pre'?2:3;
    const picked=shown.map((g,i)=>({g,i})).sort((a,b)=>tier(a.g)-tier(b.g)||(tier(a.g)===3?b.g.date-a.g.date:a.g.date-b.g.date)||a.i-b.i).slice(0,MLB_CAP);
    const keep=new Set(picked.map(x=>x.g));
    for(let i=shown.length-1;i>=0;i--) if(!keep.has(shown[i])) shown.splice(i,1);
    mlbCapNote='<div class="mlb-cap">Showing '+MLB_CAP+' of '+total+' · <button data-mlb-expand aria-expanded="false">Show all</button></div>';
  } else if(sport==='mlb' && shown.length>MLB_CAP && mlbExpanded){
    mlbCapNote='<div class="mlb-cap">Showing all '+shown.length+' · <button data-mlb-expand aria-expanded="true">Show fewer</button></div>';
  }
  const NHL_UPCOMING_CAP=6, NHL_RESULTS_CAP=10;
  const capResults=sport==='nhl' && filter==='final';
  const resultsTotal=shown.length;
  if(capResults && !resultsExpanded) shown.length=Math.min(shown.length,NHL_RESULTS_CAP);
  checkCrunchTimeAlerts(games,sport);
  let lastDay='', lastWindow='', html='', recentHeader=false;
  const laterWeek=[];
  const phoneLater=(typeof window.matchMedia==='function' && window.innerWidth<640 && (filter==='all'||filter==='upcoming') && !q);
  if(filter==='live'){
    const lc=filterCounts();
    const gw2=sport==='ufc'?'fight':'game';
    const alTot=typeof window.__allLiveTotal==='function'?window.__allLiveTotal():0;
    html+='<div class="tk-sort lv-sort"><span>🔴 '+(liveSub==='allSports'?(alTot+' live across sports'):(lc.live+' live '+gw2+(lc.live===1?'':'s')))+'</span><span class="tk-toggle" role="group" aria-label="Live filter"><button data-livesub="all" class="'+(liveSub==='all'?'on':'')+'" aria-pressed="'+(liveSub==='all')+'">'+esc(SPORTS[sport].label)+(lc.live>0?' <span class="fc">'+lc.live+'</span>':'')+'</button><button data-livesub="close" class="'+(liveSub==='close'?'on':'')+'" aria-pressed="'+(liveSub==='close')+'">Close'+(lc.close>0?' <span class="fc">'+lc.close+'</span>':'')+'</button><button data-sweat-sort class="'+(sweatSort?'on':'')+'" aria-pressed="'+sweatSort+'" title="Sort by Live Sweat Index">🔥 Sweat</button><button data-livesub="allSports" class="'+(liveSub==='allSports'?'on':'')+'" aria-pressed="'+(liveSub==='allSports')+'">🌐 All Live'+(alTot>0?' <span class="fc">'+alTot+'</span>':'')+'</button></span></div>';
    if(liveSub!=='allSports'){
      if(sweatSort) shown.sort((a,b)=>computeSweatIndex(b,sport)-computeSweatIndex(a,sport));
      html+=renderBestGameBanner(shown,sport);
    }
    if(liveSub==='allSports'&&typeof window.__renderAllLiveHTML==='function'){
      const allLiveHTML=window.__renderAllLiveHTML(q);
      if(typeof window.__klD3ActiveIds==='function'){
        window.__klActiveD3Ids=window.__klD3ActiveIds(window.__allLivePool?[...window.__allLivePool.values()]:[],'all');
      }
      paintList(html+allLiveHTML);
      if(!skipTimer&&!timer&&!window.__v3SimActive) timer=setTimeout(()=>{timer=0;refresh({silent:true});},60000);
      return;
    }
  }
  // KL-FIX1 / KL-TV-B: Deduplicate D3 TV board (wide screens) & UP NEXT / C2 strip so no game ever shows twice.
  const klTw=(window.__keyLime&&window.__keyLime.getTimeWindow)?window.__keyLime.getTimeWindow():'any';
  const klViewNow=document.documentElement.dataset.klView||'cards';
  const d3Eligible=filter==='all'&&!q&&klTw==='any'&&sortMode==='smart'&&klViewNow!=='board';
  const d3Ids=(d3Eligible&&typeof window.__klD3ActiveIds==='function')?window.__klD3ActiveIds(shown,sport):new Set();
  window.__klActiveD3Ids=d3Ids;
  // Pinned ★ teams on the All tab (skipped when D3 TV board is active since D3 already ranks favorites first with zero duplicates).
    const upNextActive=!d3Ids.size&&klViewNow!=='board'&&filter==='all'&&!q&&klTw==='any'&&sortMode==='smart'&&!games.some(g=>g.state==='in');
  const upNextIds=(upNextActive&&typeof window.__v4UpNextIds==='function')?window.__v4UpNextIds(shown,sport):new Set();
  window.__v4ActiveUpNextIds=upNextIds;
  const pinSec=(filter==='all'&&!d3Ids.size)?pinnedTeamsHTML(q, upNextIds):{html:'',ids:new Set()};
  const restAfterPin=pinSec.ids.size?shown.filter(g=>!pinSec.ids.has(String(g.id))):shown;
  const rest=d3Ids.size?shown.filter(g=>!d3Ids.has(String(g.id))):(upNextIds.size?restAfterPin.filter(g=>!upNextIds.has(String(g.id))):restAfterPin);
  html+=pinSec.html;
  const capRecent=(sport==='nba'||sport==='nhl') && filter==='all';
  const capUpcoming=sport==='nhl' && (filter==='all'||filter==='upcoming') && !q;
  const upcomingList=capUpcoming?rest.filter(g=>g.state==='pre'):[];
  // NHL upcoming: show the next slate day, but never more than 6 games
  let upCap=upcomingList.length;
  if(upcomingList.length){
    const d0=ymd(upcomingList[0].date);
    upCap=Math.min(NHL_UPCOMING_CAP, upcomingList.filter(g=>ymd(g.date)===d0).length);
  }
  const upMore=upcomingList.length>upCap?`<div class="show-more-wrap"><button class="show-more" data-upcoming-toggle aria-expanded="${upcomingExpanded}">${upcomingExpanded?'Show less':'Show more'}</button></div>`:'';
  let upSeen=0;
  const recentTotal=capRecent?rest.filter(g=>g.state==='post'&&!isJustFinal(g)).length:0;
  let recentSeen=0;
  const moreBtn=()=>recentTotal>3?`<div class="show-more-wrap"><button class="show-more" data-recent-toggle aria-expanded="${recentExpanded}">${recentExpanded?'Show less':'Show more'}</button></div>`:'';
  const liveShownCnt=rest.filter(g=>laIsLive(g)).length;
  let liveSpotOpen=false;
  if(sport==='ufc'){
    html+=ufGroupedHTML(rest,filter,recentHeader).html;
  } else
  for(const g of rest){
    if(capRecent && !(g.state==='post'&&!isJustFinal(g)) && recentHeader && recentSeen===recentTotal){
      // leaving the recent section: place the toggle after it
      html+=moreBtn();
      recentSeen=-1;
    }
    if(capRecent && g.state==='post' && !isJustFinal(g)){
      recentSeen++;
      if(!recentExpanded && recentSeen>3) continue;
    }
    if(capUpcoming && g.state==='pre'){
      upSeen++;
      if(!upcomingExpanded && upSeen>upCap) continue;
    }
    if(filter==='all' && g.state==='post' && !isJustFinal(g) && !recentHeader){
      recentHeader=true;
      html+='<h2 class="sec-h sec-rec">Recent results</h2>';
      lastDay='';
    }
    if(phoneLater && g.state==='pre' && typeof klDayBucket==='function' && klDayBucket(g)>=3){
      laterWeek.push(g);
      continue;
    }
    const day=laIsLive(g)?'Live now':dayName(g.date);
    if(day!==lastDay){
      if(liveSpotOpen){ html+='</div>'; liveSpotOpen=false; }
      html+=`<h2 class="sec-h${day==='Live now'?' sec-live':(recentHeader&&g.state==='post'&&!isJustFinal(g)?' sec-day':'')}">${day==='Live now'?'<i class="sec-dot" aria-hidden="true"></i>':''}${lastDay=day}</h2>`;
      if(day==='Live now' && liveShownCnt>0 && liveShownCnt<=2){
        html+=`<div class="live-spotlight ls-${liveShownCnt}">`;
        liveSpotOpen=true;
      }
      lastWindow='';
    }
    if(g.state==='pre' && day!=='Live now'){
      const tbd=typeof klTimeUnknown==='function' && klTimeUnknown(g);
      const t=tbd?'TBD':clockText(g.date);
      const windowLabel=tbd?'Time TBD':(t+' window');
      if(windowLabel!==lastWindow){
        html+=`<div class="time-window">${esc(windowLabel)}</div>`;
        lastWindow=windowLabel;
      }
    }
    html+=card(g);
  }
  if(laterWeek.length){
    let laterOpen=false;
    try{ laterOpen=localStorage.getItem('sb-later-week-open')==='1'; }catch{}
    html+='<details class="kl-later-week"'+(laterOpen?' open':'')+' data-later-week><summary>Later this week · '+laterWeek.length+'</summary>';
    let laterDay='', laterWin='';
    for(const g of laterWeek){
      const day=dayName(g.date);
      if(day!==laterDay){ html+=`<h2 class="sec-h">${laterDay=day}</h2>`; laterWin=''; }
      const tbd=typeof klTimeUnknown==='function' && klTimeUnknown(g);
      const windowLabel=tbd?'Time TBD':(clockText(g.date)+' window');
      if(windowLabel!==laterWin){ html+=`<div class="time-window">${esc(windowLabel)}</div>`; laterWin=windowLabel; }
      html+=card(g);
    }
    html+='</details>';
  }
  if(liveSpotOpen){ html+='</div>'; liveSpotOpen=false; }
  if(capRecent && recentHeader && recentSeen===recentTotal) html+=moreBtn();
  if(capUpcoming && upSeen>0) html+=upMore;
  if(capResults && resultsTotal>NHL_RESULTS_CAP) html+=`<div class="show-more-wrap"><button class="show-more" data-results-toggle aria-expanded="${resultsExpanded}">${resultsExpanded?'Show less':'Show more'}</button></div>`;
  const gw=sport==='ufc'?'fights':'games';
  const emptyMsg=filter==='live'&&liveSub==='close'?`No close live ${gw} right now.`:filter==='live'&&liveSub==='hot'?`No Sweat 70+ ${gw} right now.`:filter==='live'&&liveSub==='upsets'?`No live upsets right now.`:filter==='live'&&liveSub==='crunch'?`No Crunch / Red Zone ${gw} right now.`:filter==='favs'?`No favorite ${gw}. Tap ☆ next to a team to pin it.`:filter==='live'?`No live ${gw} right now.`:`No ${gw} in this range.`;
  if(filter==='live' && !shown.length) html+=`<div class="empty">${emptyMsg}</div>`;
  if(sportLoading && !games.length && !updated) html=skeletonHTML();
  if(sport==='ufc') html=ufViewBarHTML()+html;
  const marqueeUp = !!(upNextIds && upNextIds.size) || !!(d3Ids && d3Ids.size);
  paintList((html || (marqueeUp ? '' : `<div class="empty">${emptyMsg}</div>`))+(sport==='mlb'?mlbCapNote:''));
  try{verifyCardMilestones()}catch{}
  try{if($('detail').open&&detailGameId!=null) dpLive(games.find(x=>String(x.id)===String(detailGameId)));}catch{}
  if(updated && !skipTimer) paintUpdatedNote();
  try{ if(typeof window.__renderFinalsTicker==='function') window.__renderFinalsTicker(); }catch{}
}
function updatedNoteText(){
  const live=games.filter(g=>laIsLive(g)).length, noun=sport==='ufc'?'fights':'games';
  const turbo=live&&window.__pollCadenceMs===15000?' · ⚡15s Turbo':(live&&window.__v3SimActive?' · ⚡LIVE SIM':'');
  return games.length+' '+noun+(live?' \u00b7 '+live+' live'+turbo:'');
}
function paintUpdatedNote(){
  if(!updated) return;
  const n=$('note'); if(!/^\d+ (games?|fights?)/.test(n.textContent)) return;
  const t=updatedNoteText(); if(n.textContent!==t) $('note-txt').textContent=t;
}
function showTeamSchedule(team, card, refId){
  detailGameId=null;
  try{ if(window.__klPersonal) window.__klPersonal.noteTeamOpen(card?.dataset?.cardSport||sport, team); }catch{}
  const all=games.filter(g=>g.teams.some(t=>t.name===team)).sort((a,b)=>a.date-b.date);
  // reference: the game that was clicked; otherwise the live or next upcoming game
  let ref=refId!=null?all.findIndex(g=>String(g.id)===String(refId)):-1;
  if(ref<0) ref=all.findIndex(g=>g.state==='in');
  if(ref<0) ref=all.findIndex(g=>g.state==='pre');
  if(ref<0) ref=all.length-1;
  const list=ref<0?[]:all.slice(Math.max(0,ref-2), ref+3);
  // highlight the live game, otherwise the next upcoming game
  let hi=all.find(g=>g.state==='in');
  if(!hi) hi=all.find(g=>g.state==='pre');
  const me=all.map(g=>g.teams.find(t=>t.name===team)).find(Boolean)||{name:team};
  const teamCol=rtHex(me.color);
  const title=me.full||[me.loc,me.nick].filter(Boolean).join(' ')||me.nick||me.name||team;
  const logoHTML=(t,cls)=>{
    const col=rtHex(t&&t.color), ab=esc((t&&t.name)||'?');
    const img=t&&t.logo?'<img src="'+esc(espnImg(t.logo,100))+'" alt="" loading="lazy" onerror="this.remove()">':'';
    return '<span class="'+cls+'" style="--tc:'+col+'"><b>'+ab+'</b>'+img+'</span>';
  };
  const today=new Date();
  const sameDay=(a,b)=>a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
  // recent form: last up to 5 completed games in the loaded range, oldest -> newest
  const done=all.filter(g=>g.state==='post'&&g.teams.every(t=>t.score!==''&&t.score!=null&&Number.isFinite(+t.score)));
  const form=done.slice(-5).map(g=>{
    const i=g.teams.findIndex(t=>t.name===team), a=+g.teams[i].score, b=+g.teams[1-i].score;
    return a>b?'w':a<b?'l':'t';
  });
  const formHTML=form.length
    ? '<span>Recent form</span><span class="sched-form">'+form.map(r=>'<i class="'+r+'">'+r.toUpperCase()+'</i>').join('')+'</span><span aria-hidden="true">·</span><span>'+form.length+'-game window</span>'
    : '<span>No completed games in the loaded range</span>';
  const rows=list.map(g=>{
    const i=Math.max(0,g.teams.findIndex(t=>t.name===team)), opp=g.teams[1-i]||{};
    const isHome=i===1, neutral=!!g.neutral;
    const ha=neutral?'N':(isHome?'VS':'@');
    const haTxt=neutral?'Neutral':(isHome?'Home':'Away');
    const isCurrent=!!hi && g.id===hi.id;
    const live=g.state==='in', post=g.state==='post';
    const day=sameDay(g.date,today)?'Today':dayText(g.date);
    const sub=post?(g.detail&&!/^final/i.test(g.detail)?g.detail:'Final'):live?(g.detail||'Live'):((typeof klTimeUnknown==='function'&&klTimeUnknown(g))?'TBD':clockText(g.date));
    const tv=String(g.tv||'').split(', ').filter(Boolean)[0]||'';
    const spread=(live||g.state==='pre')&&g.spread?String(g.spread).trim():'';
    const meta=['<span>'+haTxt+'</span>'];
    if(tv) meta.push('<span class="sched-tv">'+esc(tv)+'</span>');
    if(spread) meta.push('<span class="sched-spr">'+esc(spread)+'</span>');
    let right;
    if(live||post){
      const ms=g.teams[i].score, os=opp.score, mn=+ms, on=+os;
      const ok=ms!==''&&os!==''&&Number.isFinite(mn)&&Number.isFinite(on);
      const score='<span class="sched-score"><span class="'+(ok&&mn<on?'dim':'')+'">'+esc(ms)+'</span>–<span class="'+(ok&&on<mn?'dim':'')+'">'+esc(os)+'</span></span>';
      let pill;
      if(live) pill='<span class="sched-wl live"><i class="sched-pulse"></i>LIVE</span>';
      else { const r=!ok?'':mn>on?'w':mn<on?'l':'t'; pill=r?'<span class="sched-wl '+r+'">'+r.toUpperCase()+'</span>':''; }
      right=pill+score;
    } else right='<span class="sched-up">Upcoming</span>';
    return '<div class="sched-row'+(isCurrent?' is-current':'')+(live?' is-live':'')+'" data-sched="'+esc(g.id)+'" role="button" tabindex="0" aria-label="'+esc(day+' '+haTxt+' '+(opp.nick||opp.name||''))+'">'
      +'<span class="sched-date"><span class="sched-day">'+esc(day)+'</span><span class="sched-time">'+esc(sub)+'</span></span>'
      +'<span class="sched-opp">'
        +'<span class="sched-ha'+(isHome&&!neutral?' vs':'')+'">'+ha+'</span>'
        +logoHTML(opp,'sched-ologo')
        +'<span class="sched-oinfo">'
          +'<span class="sched-oname"><span class="sched-onick">'+esc(opp.nick||opp.name||'TBD')+'</span>'+(opp.record?'<span class="sched-orec">'+esc(opp.record)+'</span>':'')+'</span>'
          +'<span class="sched-ometa">'+meta.join('<span class="sched-dot" aria-hidden="true">·</span>')+'</span>'
        +'</span>'
      +'</span>'
      +'<span class="sched-right">'+right+'</span>'
    +'</div>';
  }).join('');
  const html='<div class="sched-sheet" style="--sched-team:'+teamCol+'">'
    +'<div class="sched-hdr">'
      +'<div class="sched-hl">'
        +logoHTML(me,'sched-tlogo')
        +'<div class="sched-htxt">'
          +'<div class="sched-title"><h3>'+esc(title)+'</h3>'+(me.record?'<span class="sched-rec">'+esc(me.record)+'</span>':'')+'</div>'
          +'<div class="sched-hsub">'+formHTML+'</div>'
        +'</div>'
      +'</div>'
      +'<button type="button" class="sched-x" data-close aria-label="Close schedule">✕</button>'
    +'</div>'
    +'<div class="sched-list">'+(rows||'<p class="sched-empty">No '+(sport==='ufc'?'fights':'games')+' in the loaded range.</p>')+'</div>'
    +'<div class="sched-actions"><span class="sched-hint">Tap any game to open full matchup details</span><form method="dialog"><button type="submit" class="sched-close">Close</button></form></div>'
  +'</div>';
  openFromCard(card, html);
}
let detailGameId=null;
const summaryMemo=new Map();
function getSummary(g){
  if(!g || /^sim-/i.test(String(g.id||''))) return Promise.resolve({leaders:[],injuries:[],scoringPlays:[],drives:{},boxscore:{},header:{}});
  const k=sport+':'+g.id, h=summaryMemo.get(k), ttl=g.state==='in'?60e3:10*60e3;
  if(h&&Date.now()-h.at<ttl)return h.p;
  const p=getJSON(`${API}${SPORTS[sport].path}/summary?event=${g.id}`).catch(e=>{summaryMemo.delete(k);throw e});
  const rec={at:Date.now(),p};
  p.then(d=>{rec.data=d; try{wpNoteSummary(g,d,k.split(':')[0]);}catch(e){} }).catch(()=>{});
  summaryMemo.set(k,rec);
  return p;
}
function lineMoveText(g){
  const m=g.lm;
  if(!m||g.state!=='pre'||sport==='ufc')return '';
  const num=v=>{const n=parseFloat(String(v??'').replace(/^[ou]/i,''));return Number.isFinite(n)?n:null};
  const fmt=v=>v>0?'+'+v:v===0?'PK':String(v);
  const parts=[];
  const ao=num(m.ao),ac=num(m.ac),ho=num(m.ho),hc=num(m.hc);
  if(ac!=null&&hc!=null&&(ao!=null||ho!=null)){
    const i=ac<=hc?0:1, team=g.teams[i].name;
    const o=i?(ho??(ao!=null?-ao:null)):(ao??(ho!=null?-ho:null)), c=i?hc:ac;
    if(o!=null) parts.push(o===c?`Spread steady ${team} ${fmt(c)}`:`Spread opened ${team} ${fmt(o)} → now ${fmt(c)}`);
  }
  const to=num(m.to),tc=num(m.tc);
  if(to!=null&&tc!=null) parts.push(to===tc?`Total steady ${tc}`:`Total opened ${to} → now ${tc}`);
  return parts.join(' · ');
}
function lineMoveHTML(g){
  const t=lineMoveText(g);
  return t?`<div class="line-move">📈 ${esc(t)}</div>`:'';
}
function injType(i){
  const d=i?.details||{};
  const ok=v=>{const s=String(v??'').trim();return s&&!/^(not specified|undisclosed|unknown|n\/a|other)$/i.test(s)?s:''};
  let t=ok(d.type)||ok(d.detail)||ok(d.location)||'';
  t=t.split(/\s+-\s+/)[0].replace(/\s*\([^)]*\)\s*/g,' ').trim().toLowerCase();
  return t.length>18?t.slice(0,17).trim()+'…':t;
}
const INJ_RANK={OUT:0,D:1,Q:2,DTD:3,IR:4};
const POS_RANK={nfl:{QB:0,RB:1,WR:1,TE:2},cfb:{QB:0,RB:1,WR:1,TE:2}};
function injTag(i){
  const a=String(i.type?.abbreviation||'').toUpperCase(), st=String(i.status||'');
  if(a==='IR'||/injured reserve/i.test(st))return 'IR';
  if(a==='O'||a==='OUT'||/^out/i.test(st))return 'OUT';
  if(a==='D'||/doubt/i.test(st))return 'D';
  if(a==='Q'||/question/i.test(st))return 'Q';
  if(/day.to.day/i.test(st)||a==='DD'||a==='DTD')return 'DTD';
  return (a||st).slice(0,4).toUpperCase();
}
async function loadInjuries(g){
  const el=$('injuries');
  if(!el)return;
  try{
    const data=await getSummary(g);
    if($('injuries')!==el||String(detailGameId)!==String(g.id))return;
    refreshPopupNews();
    const all=data.injuries||[];
    const pr=POS_RANK[sport]||{};
    const cols=g.teams.map(t=>{
      const T=byTeams(g,all)[g.teams.indexOf(t)];
      const list=(T?.injuries||[]).map(i=>({tag:injTag(i),name:i.athlete?.shortName||i.athlete?.displayName||'',pos:i.athlete?.position?.abbreviation||'',href:(i.athlete&&(i.athlete.id||i.athlete.links?.length))?leaderHref(i.athlete,g):'',inj:injType(i)}))
        .filter(x=>x.name)
        .sort((a,b)=>(INJ_RANK[a.tag]??5)-(INJ_RANK[b.tag]??5)||(pr[a.pos]??3)-(pr[b.pos]??3))
        .slice(0,3);
      const teamInj=teamInjuriesHref(T?.team,t);
      return {t,list,teamInj};
    });
    if(!cols.some(c=>c.list.length)){el.remove();return}
    el.innerHTML='<h4 class="dp-h">Injuries</h4><div class="inj-cols">'+
      cols.map(c=>`<div class="inj-col">${c.teamInj?`<a class="inj-team inj-team-link" href="${esc(c.teamInj)}" target="_blank" rel="noopener" title="Team injuries on ESPN" style="color:${readableTeamColor(c.t.color)}">${esc(c.t.name)}</a>`:`<div class="inj-team" style="color:${readableTeamColor(c.t.color)}">${esc(c.t.name)}</div>`}${c.list.length?c.list.map(x=>`<div class="inj-row"><span class="inj-tag inj-${esc(x.tag)}">${esc(x.tag)}</span>${x.pos?`<small class="inj-pos">${esc(x.pos)}</small>`:''}${x.href?`<a class="inj-link" href="${esc(x.href)}" target="_blank" rel="noopener" title="Player stats"><span class="inj-name">${esc(x.name)}</span>${x.inj?` <small class="inj-what">(${esc(x.inj)})</small>`:''}</a>`:`<span class="inj-name">${esc(x.name)}</span>${x.inj?` <small class="inj-what">(${esc(x.inj)})</small>`:''}`}</div>`).join(''):'<div class="inj-row"><small>None listed</small></div>'}</div>`).join('')+'</div>';
    el.hidden=false; document.body.classList.remove('no-ticker');
  }catch{ el.remove(); }
}
function leaderNormName(ath){
  return String(ath?.displayName||ath?.fullName||ath?.shortName||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
}
function leaderKey(ath){
  const id=ath?.id!=null&&ath.id!==''?String(ath.id):'';
  if(id) return 'id:'+id;
  const n=leaderNormName(ath);
  return n?'nm:'+n:'';
}
function boxNum(v){const m=String(v??'').match(/-?\d+(\.\d+)?/);return m?+m[0]:0;}
function boxTeamFor(L,data){
  const bp=data?.boxscore?.players||[];
  const tid=L?.team?.id!=null?String(L.team.id):'';
  return bp.find(t=>tid&&String(t.team?.id)===tid)||bp.find(t=>L?.team?.abbreviation&&t.team?.abbreviation===L.team.abbreviation)||null;
}
function boxCandidates(L,data){
  const bt=boxTeamFor(L,data); if(!bt) return [];
  const idx=(s,names,labels)=>{const ks=s.keys||[],ls=s.labels||[];for(const n of names){const i=ks.indexOf(n);if(i>=0)return i;}for(const l of labels){const i=ls.indexOf(l);if(i>=0)return i;}return -1;};
  const out=new Map();
  const put=(a,score,val,catName,tier)=>{
    const ath=a.athlete||{}; const k=leaderKey(ath); if(!k||a.didNotPlay) return;
    const prev=out.get(k);
    if(!prev||tier<prev.tier||(tier===prev.tier&&score>prev.score)) out.set(k,{ath,score,val,catName,tier});
  };
  for(const s of bt.statistics||[]){
    const nm=s.name||'';
    if(sport==='nba'){
      const iP=idx(s,['points'],['PTS']), iR=idx(s,['rebounds'],['REB']), iA=idx(s,['assists'],['AST']);
      if(iP<0) continue;
      for(const a of s.athletes||[]){
        const st=a.stats||[]; const p=boxNum(st[iP]), r=iR>=0?boxNum(st[iR]):0, as=iA>=0?boxNum(st[iA]):0;
        put(a,p*1e6+r*1e3+as,p+' PTS, '+r+' REB, '+as+' AST','Points',0);
      }
    }else if(sport==='nhl'){
      if(nm==='goalies'){
        const iSV=idx(s,['saves'],['SV']), iSA=idx(s,['shotsAgainst'],['SA']);
        for(const a of s.athletes||[]){const st=a.stats||[];const sv=iSV>=0?boxNum(st[iSV]):0,sa=iSA>=0?boxNum(st[iSA]):0;put(a,sv,sv+' SV'+(sa?' on '+sa+' SA':''),'Saves',1);}
        continue;
      }
      const iG=idx(s,['goals'],['G']), iA=idx(s,['assists'],['A']), iS=idx(s,['shotsTotal'],['S']);
      if(iG<0&&iA<0) continue;
      for(const a of s.athletes||[]){
        const st=a.stats||[]; const gl=iG>=0?boxNum(st[iG]):0, as=iA>=0?boxNum(st[iA]):0, sh=iS>=0?boxNum(st[iS]):0, pts=gl+as;
        if(pts>0) put(a,pts*1e6+gl*1e3+sh,pts+' PTS ('+gl+' G, '+as+' A)','Points',0);
        else put(a,sh,sh+' SOG','Shots on Goal',0);
      }
    }else if(sport==='nfl'||sport==='cfb'){
      const iY=idx(s,['yards'],['YDS']), iT=idx(s,['totalTackles'],['TOT']);
      for(const a of s.athletes||[]){
        const st=a.stats||[]; const y=iY>=0?boxNum(st[iY]):0;
        if(nm==='passing') put(a,y,(st[0]?st[0]+', ':'')+y+' YDS','Passing Yards',0);
        else if(nm==='rushing') put(a,y,(st[0]||'0')+' CAR, '+y+' YDS','Rushing Yards',0);
        else if(nm==='receiving') put(a,y,(st[0]||'0')+' REC, '+y+' YDS','Receiving Yards',0);
        else if(nm==='defensive'){const t=iT>=0?boxNum(st[iT]):0;put(a,t,t+' TKL','Tackles',1);}
      }
    }
  }
  return [...out.values()].sort((a,b)=>a.tier-b.tier||b.score-a.score);
}
function pickTeamLeaders(L,data,g){
  const picks=[], seen=new Set();
  const isSeen=ath=>{const k=leaderKey(ath),n=leaderNormName(ath);return !k||seen.has(k)||(!!n&&seen.has('nm:'+n));};
  const add=(ath,val,catName)=>{
    if(picks.length>=3||!ath||isSeen(ath)) return false;
    if(val==null||val==='') return false;
    seen.add(leaderKey(ath)); const n=leaderNormName(ath); if(n) seen.add('nm:'+n);
    picks.push({ath,val:String(val),catName:catName||''}); return true;
  };
  const cats=L?.leaders||[];
  // 1) primary categories (first 3), first unpicked athlete in each
  for(const cat of cats.slice(0,3)){
    for(const top of cat.leaders||[]){
      if(top&&add(top.athlete,top.displayValue??top.value,cat.displayName||cat.name)) break;
    }
  }
  // 2) remaining entries: later athletes in primary categories, then other categories
  if(picks.length<3){
    const pool=[...cats.slice(0,3).flatMap(c=>(c.leaders||[]).slice(1).map(x=>[c,x])),...cats.slice(3).flatMap(c=>(c.leaders||[]).map(x=>[c,x]))];
    for(const [cat,top] of pool){ if(picks.length>=3) break; if(top) add(top.athlete,top.displayValue??top.value,cat.displayName||cat.name); }
  }
  // 3) box score (live/final)
  if(picks.length<3){
    for(const c of boxCandidates(L,data)){ if(picks.length>=3) break; add(c.ath,c.val,c.catName); }
  }
  // 4) scoreboard competitor leaders (season leaders kept on the game for pre-game football)
  if(picks.length<3&&g){
    const t=(g.teams||[]).find(t=>(t.tid&&L?.team?.id&&String(t.tid)===String(L.team.id))||t.name===L?.team?.abbreviation);
    for(const x of t?.sl||[]){ if(picks.length>=3) break; add({id:x.id,displayName:x.name,shortName:x.short},x.dv,x.cat); }
  }
  return picks;
}
function espnGameHref(g){
  const links=g.links||[];
  const has=(l,r)=>(l.rel||[]).includes(r);
  // Event page (gamecast/summary), not the box score
  const evl=(g.eventLinks&&g.eventLinks.length)?g.eventLinks:links.filter(l=>!has(l,'boxscore'));
  const pick=evl.find(l=>has(l,'summary'))||evl.find(l=>has(l,'event')&&!has(l,'boxscore'))||evl.find(l=>has(l,'gamecast'))||evl.find(l=>!has(l,'boxscore')&&(l.href||'').startsWith('https://'));
  const href=pick?.href||'';
  if(href.startsWith('https://') && !/boxscore/.test(href)) return href;
  if(sport==='ufc') return g.eventId?`https://www.espn.com/mma/fightcenter/_/id/${g.eventId}/league/ufc`:'';
  const league={nfl:'nfl',nba:'nba',cfb:'college-football',nhl:'nhl'}[sport]||'nfl';
  return g.id?`https://www.espn.com/${league}/game/_/gameId/${g.id}`:'';
}
function teamInjuriesHref(team,t){
  const lg={nfl:'nfl',nba:'nba',nhl:'nhl',cfb:'college-football'}[sport];
  if(!lg) return '';
  if(sport==='cfb'){ const id=team?.id; return id?`https://www.espn.com/college-football/team/injuries/_/id/${encodeURIComponent(id)}`:''; }
  const ab=String(team?.abbreviation||t?.name||'').toLowerCase();
  return ab?`https://www.espn.com/${lg}/team/injuries/_/name/${encodeURIComponent(ab)}`:'';
}
function leaderHref(ath,g){
  const links=ath?.links||[];
  const stats=links.find(l=>(l.rel||[]).includes('stats')&&(l.href||'').startsWith('https://'));
  if(stats) return stats.href;
  if(ath?.id && sport!=='ufc') return `https://www.espn.com/${({nfl:"nfl",nba:"nba",cfb:"college-football",ufc:"mma",nhl:"nhl"})[sport]}/player/stats/_/id/${ath.id}`;
  const card=links.find(l=>(l.href||'').startsWith('https://'));
  if(card) return card.href;
  return espnGameHref(g);
}
const KALSHI_CATEGORY={nfl:'https://kalshi.com/category/sports/football',cfb:'https://kalshi.com/category/sports/football',nba:'https://kalshi.com/category/sports/basketball',ufc:'https://kalshi.com/category/sports/mma',nhl:'https://kalshi.com/category/sports/hockey'};
const KALSHI_SERIES={
  nfl:{series:'kxnflgame',slug:'nfl-game',map:{JAX:'JAC',WSH:'WAS'},maxDays:12},
  nba:{series:'kxnbagame',slug:'nba-game',map:{UTAH:'UTA',WSH:'WAS',NY:'NYK',GS:'GSW',SA:'SAS',NO:'NOP'},maxDays:3},
  nhl:{series:'kxnhlgame',slug:'nhl-game',map:{},maxDays:3}
};
const ET_PARTS=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'2-digit',month:'short',day:'2-digit'});
function kalshiTicker(g){
  const k=KALSHI_SERIES[sport];
  if(!k||!g||!(g.date instanceof Date)||isNaN(g.date))return '';
  if((g.date-Date.now())/864e5>k.maxDays)return ''; // Kalshi lists games only a few days ahead
  if(g.teams.length!==2||g.teams.some(t=>!t.name||t.name==='TBD'))return '';
  const p=Object.fromEntries(ET_PARTS.formatToParts(g.date).map(x=>[x.type,x.value]));
  const codes=g.teams.map(t=>k.map[t.name]||t.name); // teams[0]=away, teams[1]=home
  return `${k.series}-${p.year}${p.month}${p.day}${codes[0]}${codes[1]}`.toLowerCase();
}
function kalshiHref(g){
  const t=kalshiTicker(g);
  if(t){const k=KALSHI_SERIES[sport];return `https://kalshi.com/markets/${k.series}/${k.slug}/${t}`;}
  return KALSHI_CATEGORY[sport]||'https://kalshi.com/category/sports/all-sports';
}
function oddsBarHTML(g,ou){
  if(g&&g.state==='in'){ carryClosingLines([g], g._laSport||sport); if(!ou) ou=g.total; }
  const currentTotal=g.teams.reduce((s,t)=>s+(+t.score||0),0);
  const pre=g.state!=='post';
  const parts=[];
  if(pre&&sport!=='ufc'&&g.spread) parts.push('<span class="od-pill od-pill-spr"><small>Spread</small>'+oddsLegHTML(g,g.spread)+'</span>');
  if(sport!=='ufc'&&pre&&g.teams.every(t=>t.ml!==''&&t.ml!=null)){
    parts.push('<span class="od-pill od-pill-ml"><small>ML</small>'+g.teams.map(t=>'<span class="od-team" style="color:'+oddsTeamColor(t.color)+'">'+esc(t.name)+'</span> <span class="'+oddsPriceCls(mlFmt(t.ml))+'">'+esc(mlFmt(t.ml))+'</span>').join('<span class="od-sep"> · </span>')+'</span>');
  }
  if(ou) parts.push('<span class="od-pill od-pill-tot"><small>O/U</small><span class="od-totn">'+esc(ou)+'</span></span>');
  if(sport!=='ufc'&&(g.state==='in'||g.state==='post')) parts.push('<span class="od-pill od-pill-cur"><small>Current</small><span style="color:#67e8f9">'+currentTotal+'</span></span>');
  const body='<span class="od-row">'+parts.join('')+'</span>';
  const has=parts.length>0;
  const inner=has&&g.state!=='post'?'<a class="popup-link odds-link" href="'+esc(kalshiHref(g))+'" target="_blank" rel="noopener" title="View on Kalshi" style="display:block;color:inherit"><span class="plink-text">'+body+'</span></a>':body;
  return '<div id="odds-bar" class="od-bar" style="text-align:center;margin:8px 0 12px;font-size:.9rem;font-weight:700;background:#0f1724aa;padding:8px;border-radius:12px;display:'+(has?'block':'none')+'">'+inner+'</div>';
}
function ufcRoundsText(g){
  const r=g.rounds||0;
  const parts=[];
  if(r) parts.push(r+' rounds');
  const cl=ufcChampLabel(g); if(cl) parts.push(cl);
  return parts.join(' · ');
}
function ufcMethodFromDetails(g){
  const t=(g.fightDetails||[]).join(' | ');
  if(/No Contest/i.test(t)) return 'No Contest';
  if(/Submission/.test(t) && !/Kotko/.test(t)) return 'Submission';
  if(/Kotko/.test(t) && !/Submission/.test(t)) return 'KO/TKO';
  if(/Decision/.test(t)) return 'Decision';
  return '';
}
function ufcResultHTML(g,res){
  const method=res?.displayName || ufcMethodFromDetails(g);
  const how=res?.displayDescription && !method.toLowerCase().includes(res.displayDescription.toLowerCase()) ? res.displayDescription : '';
  const winner=g.teams.find(t=>t.winner);
  const nc=/no contest|draw/i.test(method) || (!winner && g.state==='post');
  const rt=(g.period?`R${g.period}`:'')+(g.period&&g.clock?` · ${g.clock}`:'');
  const line2=[method+(how?` (${how})`:''), rt].filter(Boolean).join(' · ');
  const rounds=ufcRoundsText(g);
  return `<div style="margin:0 0 8px;font-weight:700;font-size:.95rem;text-align:center;color:#f1f5f9;letter-spacing:.02em">Fight Result</div>
    <div style="text-align:center;font-weight:750;font-size:1.05rem;color:#fde68a">${nc?esc(method||'No winner'):'🏆 '+esc(winner.full||winner.name)+' wins'}</div>
    ${line2&&!(nc&&line2===method)?`<div style="text-align:center;margin-top:4px;font-weight:650;font-size:.9rem;color:#e2e8f0">${esc(line2)}</div>`:''}
    ${rounds?`<div style="text-align:center;margin-top:4px;font-size:.78rem;color:var(--dim)">Scheduled: ${esc(rounds)}</div>`:''}`;
}
function ufcResultBox(g){
  const box=(inner)=>`<div id="fight-result" style="margin:10px 0;padding:12px;border:2px solid ${glowColorFor(g)}66;border-radius:14px;background:#0f1724cc;box-shadow:inset 0 0 24px ${glowColorFor(g)}33">${inner}</div>`;
  if(g.state==='post') return box(ufcResultHTML(g,null));
  const rounds=ufcRoundsText(g)||'';
  return rounds?box(`<div style="text-align:center;font-weight:700;font-size:.95rem;color:#f1f5f9">${esc(rounds)}</div>`):'';
}
function glowColorFor(g){ try{ return ufcGlow(g)||'#22d3ee'; }catch{ return '#22d3ee'; } }
async function loadUfcResult(g){
  if(!g.eventId||!g.id) return;
  try{
    const res=await cached(`https://sports.core.api.espn.com/v2/sports/mma/leagues/ufc/events/${g.eventId}/competitions/${g.id}/status`, g.state==='post'?720:5);
    const el=$('fight-result');
    if(el && res?.result){
      if(res.period) g.period=res.period;
      if(res.displayClock) g.clock=res.displayClock;
      el.innerHTML=ufcResultHTML(g,res.result);
    }
  }catch{}
}

// === hud-livefx ===
var HS_PATH={nfl:'nfl',nba:'nba',nhl:'nhl',cfb:'college-football'};
function rtHex(c){return /^#[0-9a-f]{6}$/i.test(c||'')?c:'#475569'}
function rtA(c,a){const n=parseInt(rtHex(c).slice(1),16);return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')'}
function rtIni(s){return String(s||'').replace(/[^A-Za-z\u00C0-\u024F .'-]/g,'').split(/\s+/).filter(Boolean).map(w=>w[0]).slice(0,2).join('').toUpperCase()||'?'}
function rtImgFail(img,cls){const s=document.createElement('span');s.className=cls;s.textContent=img.dataset.ini||'?';s.setAttribute('aria-label',img.alt||'');img.replaceWith(s);}
var RT_REG={nfl:[4,900,'Q'],cfb:[4,900,'Q'],nba:[4,720,'Q'],nhl:[3,1200,'P'],mlb:[9,0,'I']};
function rtClockSecs(c){const s=String(c||'');if(/^\d+:\d+(\.\d+)?$/.test(s)){const[a,b]=s.split(':');return +a*60+parseFloat(b)}const n=parseFloat(s);return Number.isFinite(n)?n:null}
function rtElapsed(g,sp){
  const sk=sp||g._laSport||sport;
  const r=RT_REG[sk]; if(!r||g.state!=='in') return null;
  if(sk==='mlb'){
    const p=+g.period||0; if(!p) return null;
    const bot=/bot/i.test(g.detail||'');
    const mid=/mid/i.test(g.detail||'');
    const end=/end/i.test(g.detail||'');
    const frac=end?1:bot?0.75:mid?0.5:0.25;
    return Math.max(2,Math.min(100,((Math.min(p,9)-1)+frac)/9*100));
  }
  if(/half/i.test(g.detail||'')) return 50;
  const p=+g.period||0; if(!p) return null;
  if(p>r[0]) return 100;
  const s=rtClockSecs(g.clock); if(s==null) return null;
  if(/end/i.test(g.detail||'')) return Math.min(100,p/r[0]*100);
  return Math.max(0,Math.min(100,((p-1)*r[1]+(r[1]-s))/(r[0]*r[1])*100));
}
function gameClockBarHTML(g,sp){
  const sk=sp||g._laSport||sport;
  const el=rtElapsed(g,sk);
  if(el==null) return '';
  const reg=RT_REG[sk]||[4,900,'Q'];
  const segs=reg[0], pfx=reg[2];
  const p=+g.period||1;
  const isOT=p>segs;
  const isHalf=/half/i.test(g.detail||'');
  const pct=Math.round(el);
  let leftCue='';
  if(sk==='mlb'){
    leftCue=g.detail||('Inn '+p);
  }else if(isHalf){
    leftCue='Halftime';
  }else if(isOT){
    leftCue=(p===segs+1?'OT':'OT'+(p-segs))+(g.clock?' · '+g.clock:'');
  }else{
    leftCue=(pfx+p)+(g.clock?' · '+g.clock:g.detail?' · '+g.detail:'');
  }
  const rightCue=isOT?'OT':isHalf?'HALF':(pct+'%');
  let ticks='';
  for(let i=1;i<segs;i++){
    const pos=(i/segs*100).toFixed(2);
    const isMid=(segs===4&&i===2);
    ticks+='<i class="rt-clk-tick'+(isMid?' mid':'')+'" style="left:'+pos+'%"></i>';
  }
  const segLbls=sk==='mlb'?'':Array.from({length:segs},(_,i)=>'<span class="'+(p===i+1&&!isOT?'cur':p>i+1?'done':'')+'">'+pfx+(i+1)+'</span>').join('');
  return '<div class="rt-clkbar'+(isOT?' is-ot':'')+(isHalf?' is-half':'')+'" role="progressbar" aria-label="Game clock progress: '+esc(leftCue)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'">'
    +'<div class="rt-clk-top"><span class="rt-clk-lbl"><span class="rt-clk-ico" aria-hidden="true">⏱</span>'+esc(leftCue)+'</span>'+(segLbls?'<span class="rt-clk-segs" aria-hidden="true">'+segLbls+'</span>':'')+'<span class="rt-clk-pct">'+esc(rightCue)+'</span></div>'
    +'<div class="rt-clk-track"><div class="rt-clk-fill" style="width:'+el.toFixed(1)+'%"></div>'+ticks+'</div>'
    +'</div>';
}
function oddsBarColor(c){
  let h=String(c||'').trim();
  if(/^#?[0-9a-f]{3}$/i.test(h)){ const raw=h.replace('#',''); h='#'+raw[0]+raw[0]+raw[1]+raw[1]+raw[2]+raw[2]; }
  else if(/^[0-9a-f]{6}$/i.test(h)) h='#'+h;
  if(!/^#[0-9a-f]{6}$/i.test(h)) return {hex:'#cbd5e1',H:215,S:0.06,L:0.8,rgb:[203,213,225]};
  let r=parseInt(h.slice(1,3),16)/255,g=parseInt(h.slice(3,5),16)/255,b=parseInt(h.slice(5,7),16)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn; let L=(mx+mn)/2, S=d===0?0:d/(1-Math.abs(2*L-1)), H=0;
  if(d){H=mx===r?((g-b)/d)%6:mx===g?(b-r)/d+2:(r-g)/d+4;H=(H*60+360)%360;}
  if(S<0.12){S=0.06;H=215;L=Math.max(L,0.78);} else {S=Math.max(S,0.62);L=Math.max(L,0.56);}
  L=Math.min(L,0.8);
  const C=(1-Math.abs(2*L-1))*S,X=C*(1-Math.abs((H/60)%2-1)),m=L-C/2;let q;
  if(H<60)q=[C,X,0];else if(H<120)q=[X,C,0];else if(H<180)q=[0,C,X];else if(H<240)q=[0,X,C];else if(H<300)q=[X,0,C];else q=[C,0,X];
  const out=q.map(v=>Math.round((v+m)*255));
  return {hex:'#'+out.map(v=>v.toString(16).padStart(2,'0')).join(''),H,S,L,rgb:out};
}
function wpBarColors(A,H){
  const a=oddsBarColor(A.color); let b=oddsBarColor(H.color);
  const dist=(x,y)=>Math.hypot(x.rgb[0]-y.rgb[0],x.rgb[1]-y.rgb[1],x.rgb[2]-y.rgb[2]);
  const hueD=(x,y)=>{const d=Math.abs(x.H-y.H)%360;return Math.min(d,360-d)};
  const close=(x,y)=>(x.S>=0.12&&y.S>=0.12&&hueD(x,y)<40)||dist(x,y)<90;
  if(close(a,b)){
    const cands=[H.alt,A.alt].filter(Boolean).map(oddsBarColor);
    const pick=cands.find(c=>!close(a,c)&&dist(a,c)>=90);
    if(pick&&H.alt&&pick===cands[0]) b=pick;
    else { const nl=b.L>0.66?Math.max(0.42,b.L-0.24):Math.min(0.8,b.L+0.24); b=oddsBarColor(hslHex((b.H+ (b.S<0.12?0:0))%360, b.S, nl)); if(close(a,b)) b=oddsBarColor(hslHex((a.H+150)%360,0.7,0.66)); }
  }
  return [a.hex,b.hex];
}
function hslHex(H,S,L){const C=(1-Math.abs(2*L-1))*S,X=C*(1-Math.abs((H/60)%2-1)),m=L-C/2;let q;if(H<60)q=[C,X,0];else if(H<120)q=[X,C,0];else if(H<180)q=[0,C,X];else if(H<240)q=[0,X,C];else if(H<300)q=[X,0,C];else q=[C,0,X];return '#'+q.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');}
const liveWPCache=new Map();
const sumWPCache=new Map();
const wpKey=g=>sport+':'+String(g.id);
function wpNum(v){ if(v==null||v==='') return null; const n=typeof v==='number'?v:parseFloat(String(v).replace('%','')); return Number.isFinite(n)?n:null; }
function wpPair(a,h){
  a=wpNum(a); h=wpNum(h);
  if(a==null||h==null) return null;
  if(a>1||h>1){ a/=100; h/=100; }
  if(a<0||h<0||a+h<=0) return null;
  return [a/(a+h)*100, h/(a+h)*100];
}
function wpFromProb(p){
  if(!p||typeof p!=='object') return null;
  const a=wpNum(p.awayWinPercentage), h=wpNum(p.homeWinPercentage);
  const t=wpNum(p.tiePercentage)||0;
  if(h!=null&&a==null) return wpPair(1-h-t,h);
  if(a!=null&&h==null) return wpPair(a,1-a-t);
  return wpPair(a,h);
}
function wpFromSummary(d){
  const arr=Array.isArray(d&&d.winprobability)?d.winprobability:[];
  for(let i=arr.length-1;i>=0;i--){ const w=wpFromProb(arr[i]); if(w) return w; }
  return null;
}
function wpFromPredictor(d){
  const pr=d&&d.predictor; if(!pr) return null;
  return wpPair(pr.awayTeam&&pr.awayTeam.gameProjection, pr.homeTeam&&pr.homeTeam.gameProjection);
}
const SPREAD_SIGMA={nfl:13.5,cfb:16,nba:12};
function mlImpliedPair(a,h){
  a=mlNum(a); h=mlNum(h);
  if(a==null||h==null) return null;
  const imp=m=>m<0?-m/(-m+100):100/(m+100);
  const pa=imp(a), ph=imp(h);
  if(!(pa+ph>0)) return null;
  return [pa/(pa+ph)*100, ph/(pa+ph)*100];
}
function normCdf69(x){
  const t=1/(1+0.2316419*Math.abs(x));
  const d=0.3989422804*Math.exp(-x*x/2);
  const p=d*t*(0.319381530+t*(-0.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
  return x>=0?1-p:p;
}
function spreadInfo(g){
  const s=String(g.spread||'').trim();
  const m=s.match(/^(.+?)\s*([+-]\d+(?:\.\d+)?)$/); if(!m) return null;
  const team=m[1].trim().toUpperCase(), v=parseFloat(m[2]);
  let fi=g.teams.findIndex(t=>t.name.toUpperCase()===team);
  if(fi<0) fi=g.teams.findIndex(t=>[t.nick,t.loc,t.full].filter(Boolean).some(x=>x.toUpperCase()===team));
  if(fi<0||!Number.isFinite(v)||v===0) return null;
  if(v>0) fi=1-fi;
  return {fav:fi, favLine:-Math.abs(v)};
}
function spreadImplied69(g,sp){
  const sig=SPREAD_SIGMA[sp]; if(!sig) return null;
  let fav=-1, mag=null, txt='';
  const si=spreadInfo(g);
  if(si){ fav=si.fav; mag=Math.abs(si.favLine); txt=String(g.spread||'').trim(); }
  else {
    const sm=sumWPCache.get(sp+':'+String(g.id));
    const pc=sm&&sm.pc;
    if(pc&&pc.spread){ const m=String(pc.spread).trim().match(/^(.+?)\s*([+-]\d+(?:\.\d+)?)$/);
      if(m){ const team=m[1].trim().toUpperCase(); let fi=g.teams.findIndex(t=>t.name.toUpperCase()===team);
        if(fi<0) fi=g.teams.findIndex(t=>[t.nick,t.loc,t.full].filter(Boolean).some(x=>x.toUpperCase()===team));
        const v=parseFloat(m[2]); if(fi>=0&&v!==0){ fav=v>0?1-fi:fi; mag=Math.abs(v); txt=String(pc.spread).trim(); } } }
  }
  if(fav<0||!(mag>0)) return null;
  const pf=normCdf69(mag/sig)*100;
  const wp=fav===0?[pf,100-pf]:[100-pf,pf];
  return {wp, txt};
}
function rtWPInfo(g,sp){
  sp=sp||sport;
  if(!g||g.state==='post'||sp==='ufc'||!g.teams||g.teams.length<2) return null;
  if(typeof klOddsEmpty5050==='function' && klOddsEmpty5050(g)) return null;
  const sm=sumWPCache.get(sp+':'+String(g.id));
  if(g.state==='in'){
    const live=rtWP(g);
    if(live) return {wp:live, src:'live', label:'Win probability'};
  } else {
    const a=teamPct(g,g.teams[0]),h=teamPct(g,g.teams[1]);
    if(a!=null&&h!=null&&a+h>0) return {wp:[a/(a+h)*100,h/(a+h)*100], src:'pm', label:'Market odds'};
  }
  let ml=mlImpliedPair(g.teams[0].ml,g.teams[1].ml);
  if(!ml&&sm&&sm.pc) ml=mlImpliedPair(sm.pc.mla,sm.pc.mlh);
  if(ml) return {wp:ml, src:'ml', label:'ESPN ML implied'};
  const spr=spreadImplied69(g,sp);
  if(spr) return {wp:spr.wp, src:'spread', label:'Spread implied'+(spr.txt?' \u00b7 '+spr.txt:'')};
  if(sm&&sm.pred) return {wp:sm.pred, src:'pred', label:'ESPN Predictor'};
  return {wp:null, src:'none', label:'No market line posted'};
}
function rtWPBarHTML(g,info,cls){
  const [A,H]=g.teams;
  if(!info) return '';
  if(!info.wp) return '<div class="'+(cls||'rt-wp')+' rt-wp-none"><div class="rt-wpb rt-wpb-none"></div><div class="rt-wpl rt-wpl-none"><span>No market line posted</span></div></div>';
  const wp=info.wp, bc=wpBarColors(A,H);
  const mid=info.src==='live'&&cls?'ESPN win probability':info.label;
  const nm=t=>cls?(t.nick||t.name):t.name;
  const pa=Math.max(0,Math.min(100,Math.round(wp[0]))), ph=100-pa;
  return '<div class="'+(cls||'rt-wp')+'" data-wp-src="'+info.src+'"><div class="rt-wpb"><i style="width:'+wp[0].toFixed(1)+'%;background:'+bc[0]+'"></i><i style="width:'+(100-wp[0]).toFixed(1)+'%;background:'+bc[1]+'"></i></div><div class="rt-wpl"><span><span style="color:'+oddsTeamColor(A.color)+'">'+esc(nm(A))+'</span> <b class="rt-wpp">'+pa+'%</b></span><span title="'+esc(info.label)+'">'+esc(mid)+'</span><span><b class="rt-wpp">'+ph+'%</b> <span style="color:'+oddsTeamColor(H.color)+'">'+esc(nm(H))+'</span></span></div></div>';
}
function rtWP(g){
  if(g.state==='post'||sport==='ufc') return null;
  if(g.state==='in'){
    const k=wpKey(g);
    const direct=wpPair(g.sit&&g.sit.wpA,g.sit&&g.sit.wpH);
    if(direct){ liveWPCache.set(k,direct); return direct; }
    const sm=sumWPCache.get(k);
    if(sm&&sm.wp){ liveWPCache.set(k,sm.wp); return sm.wp; }
    const c=liveWPCache.get(k); if(c) return c;
    if(sm&&sm.pred) return sm.pred;
    return null;
  }
  const a=teamPct(g,g.teams[0]),h=teamPct(g,g.teams[1]);
  if(a==null||h==null||a+h<=0) return null;
  return [a/(a+h)*100,h/(a+h)*100];
}
function wpNoteSummary(g,d,sp){
  if(!g||!d) return;
  const S=sp||sport;
  const k=S+':'+String(g.id);
  let fbRun=null;
  try{ if(S==='nfl'||S==='cfb') fbRun=fbRunFromSummary(g,d); }catch(e){}
  let pc69=null;
  try{ const p=(Array.isArray(d.pickcenter)&&d.pickcenter[0])||(Array.isArray(d.odds)&&d.odds[0])||null;
    if(p){ const mla=p.moneyline?.away?.close?.odds??p.awayTeamOdds?.moneyLine??'', mlh=p.moneyline?.home?.close?.odds??p.homeTeamOdds?.moneyLine??'';
      pc69={mla,mlh,spread:/[+-]\d/.test(String(p.details||''))?String(p.details):''}; } }catch(e){}
  sumWPCache.set(k,{wp:wpFromSummary(d),pred:wpFromPredictor(d),fbRun:fbRun,pc:pc69,at:Date.now()});
}
function dpWPHTML(g){
  if(!g||g.state==='post'||sport==='ufc') return '';
  const info=rtWPInfo(g); if(!info) return '';
  if(!info.wp) return '<div class="rt-wpb rt-wpb-none"></div><div class="rt-wpl rt-wpl-none"><span>No market line posted</span></div>';
  const wp=info.wp;
  const A=g.teams[0], H=g.teams[1], bc=wpBarColors(A,H);
  const head=g.state==='in'?(info.src==='live'?'Win probability':'Win probability · pregame line'):'Market odds';
  const mid=info.src==='live'?'ESPN win probability':info.label;
  const pa=Math.max(0,Math.min(100,Math.round(wp[0]))), ph=100-pa;
  return '<div class="dp-hk" data-wp-src="'+info.src+'">'+esc(head)+'</div><div class="rt-wpb"><i style="width:'+wp[0].toFixed(1)+'%;background:'+bc[0]+'"></i><i style="width:'+(100-wp[0]).toFixed(1)+'%;background:'+bc[1]+'"></i></div>'
    +'<div class="rt-wpl"><span><span style="color:'+oddsTeamColor(A.color)+'">'+esc(A.nick||A.name)+'</span> <b class="rt-wpp">'+pa+'%</b></span><span>'+esc(mid)+'</span><span><b class="rt-wpp">'+ph+'%</b> <span style="color:'+oddsTeamColor(H.color)+'">'+esc(H.nick||H.name)+'</span></span></div>';
}
function dpWPSync(g){
  const box=document.getElementById('dp-wp'); if(!box) return;
  const h=dpWPHTML(g);
  if(box.innerHTML!==h) box.innerHTML=h;
  box.hidden=!h;
}
function rtLost(g,i){
  if(g.state==='pre') return false;
  if(g.state==='post'&&sport==='ufc') return !!g.teams[1-i].winner;
  if(g.state==='post'&&(g.teams[0].winner||g.teams[1].winner)) return !!g.teams[1-i].winner;
  const a=parseFloat(g.teams[i].score),b=parseFloat(g.teams[1-i].score);
  return Number.isFinite(a)&&Number.isFinite(b)&&a<b;
}
function kickoffLabel(ms){
  if(!(ms>0)) return '';
  const m=Math.max(1,Math.round(ms/60000));
  if(ms<60000) return 'in <1m';
  if(m<60) return 'in '+m+'m';
  const h=Math.floor(m/60), mm=m%60;
  if(h<48) return 'in '+h+'h'+(mm?' '+mm+'m':'');
  return 'in '+Math.floor(h/24)+'d';
}
function tickCountdowns(){
  const now=Date.now();
  for(const el of document.querySelectorAll('[data-cd]')){
    const label=kickoffLabel(+el.dataset.cd-now);
    if(el.textContent!==label) el.textContent=label;
  }
}
function rtBadge(g){
  if(g.state==='in') return '<span class="rt-badge live"><span class="rt-dot"></span><span class="rt-live-txt">LIVE'+(g.detail?' · ':'')+'</span>'+(g.detail?esc(g.detail):'')+'</span>';
  if(g.state==='post'){const d=String(g.detail||'Final');return '<span class="rt-badge final">'+esc(/^final/i.test(d)?d.toUpperCase():'FINAL · '+d)+'</span>';}
  const tbd=typeof klTimeUnknown==='function' && klTimeUnknown(g);
  const t=tbd?(dayText(g.date)+' · TBD'):clockText(g.date);
  const tv=(g.tv||'').split(', ')[0];
  const left=tbd?(typeof klDaysOnlyLabel==='function'?klDaysOnlyLabel(g):''):kickoffLabel(g.date.getTime()-Date.now());
  return '<span class="rt-badge pre">'+esc(t)+(left?'<span class="rt-cd-wrap"> · <span class="rt-cd"'+(tbd?'':' data-cd="'+g.date.getTime()+'"')+'>'+esc(left)+'</span></span>':'')+'</span>';
}
function upsetDogIndex(g, sp){
  const s = sp || g?._laSport || sport;
  if(s==='ufc' || s==='boxing') return -1;
  const [A,H]=g.teams;
  const rk=t=>{const r=+t.rank||0; return r>=1&&r<=25?r:0;};
  const ra=rk(A), rh=rk(H);
  // rankings: unranked leading ranked, or ranked >=5 spots worse
  let rankDog=-1;
  if(rh&&!ra) rankDog=0; else if(ra&&!rh) rankDog=1;
  else if(ra&&rh){ if(ra-rh>=5) rankDog=0; else if(rh-ra>=5) rankDog=1; }
  const od=g.od||g.odds||{};
  let fav=-1; // favorite index
  if(od.fa===true&&od.fh!==true) fav=0; else if(od.fh===true&&od.fa!==true) fav=1;
  let mag=null;
  const spNum=parseFloat(od.sp);
  if(Number.isFinite(spNum)&&spNum!==0) mag=Math.abs(spNum);
  const d=String(od.d||od.details||g.spread||'');
  const m=d.match(/^(.*?)\s*([+-]?\d+(?:\.\d+)?)\s*$/);
  if(m){
    if(mag==null) mag=Math.abs(parseFloat(m[2]));
    if(fav<0){const nm=m[1].trim().toUpperCase(); if(nm){ if(nm===String(A.name).toUpperCase()) fav=0; else if(nm===String(H.name).toUpperCase()) fav=1; }}
  }
  let oddsDog=-1;
  if(fav>=0){
    const dog=1-fav;
    if(s==='nhl'){
      const ml=parseFloat(String(g.teams[dog].ml||'').replace('+',''));
      if((mag!=null&&mag>=1.5)||(Number.isFinite(ml)&&ml>=140)) oddsDog=dog;
    }else if(mag!=null){
      const need=s==='nba'?4.5:3.5;
      if(mag>=need) oddsDog=dog;
    }
  }
  if(oddsDog>=0) return oddsDog;
  return rankDog;
}
function isGameBreak(g){
  if(!g||g.state!=='in') return false;
  if(/STATUS_(HALFTIME|END_PERIOD|DELAYED|RAIN_DELAY|POSTPONED|SUSPENDED)/.test(String(g.stName||''))) return true;
  const t=[g.detail,g.stDesc,g.stDetail].map(x=>String(x||'')).join(' | ').toLowerCase();
  if(/\bhalftime\b|\bhalf\s*time\b|\bintermission\b/.test(t)) return true;
  if(/\bend of\b|\bend (of )?\d+(st|nd|rd|th)\b/.test(t)) return true;
  if(/\bdelayed\b|rain delay|weather delay|\bsuspended\b|\bpostponed\b/.test(t)) return true;
  const sp=g._laSport||sport;
  if(sp==='mlb' && (/^\s*(mid|middle)\b/.test(String(g.detail||'').toLowerCase()) || /^\s*end\b/.test(String(g.detail||'').toLowerCase()))) return true;
  // bare "Half" status (not active "1st Half" / "2nd Half")
  if(/^\s*half\s*$/.test(String(g.detail||'').toLowerCase())) return true;
  return false;
}
function upsetLabel(g, sp){
  const s = sp || g?._laSport || sport;
  if(isGameBreak(g)) return '';
  if(s==='ufc'||s==='boxing'||(g.state!=='in'&&g.state!=='post')) return '';
  const dog=upsetDogIndex(g, s);
  if(dog<0) return '';
  const a=parseFloat(g.teams[0].score), h=parseFloat(g.teams[1].score);
  if(!Number.isFinite(a)||!Number.isFinite(h)||a===h) return '';
  const lead=a>h?0:1;
  if(lead!==dog) return '';
  if(g.state==='post') return (g.teams[dog].winner||lead===dog)?'UPSET':'';
  const p=+g.period||0;
  const need=s==='nhl'?2:(s==='mlb'?6:3);
  return p>=need?'UPSET ALERT':'';
}
function tvShort(n){
  n=String(n||'').trim();
  if(!n) return '';
  const k=n.toLowerCase();
  const map=[[/nba league pass/,'NBA LP'],[/nhl center ice/,'Center Ice'],[/nfl sunday ticket|sunday ticket/,'Sun Ticket'],[/mlb\.tv/,'MLB.TV'],[/fanduel sports|bally sports/,'FanDuel SN'],[/monumental sports/,'Monumental'],[/spectrum sportsnet/,'Spectrum SN'],[/msg\s*sportsnet/,'MSG SN'],[/nbcs\s*bay area/,'NBCS BA'],[/nbcs\s*california/,'NBCS CA'],[/espn\s*deportes/,'ESPN Dep'],[/^prime video|^amazon prime|^prime$/,'Prime'],[/^peacock/,'Peacock'],[/^paramount\+/,'Paramount+'],[/^espn\+|espn plus/,'ESPN+'],[/^espn2/,'ESPN2'],[/^espnu/,'ESPNU'],[/^espn$/,'ESPN'],[/^abc/,'ABC'],[/^cbs sports network|cbssn/,'CBSSN'],[/^cbs/,'CBS'],[/^fox sports 1|fs1/,'FS1'],[/^fox/,'FOX'],[/^nbc/,'NBC'],[/^tnt/,'TNT'],[/^tbs/,'TBS'],[/^nfl network|nfln/,'NFLN'],[/^nba tv/,'NBA TV'],[/^nhl network/,'NHL Net'],[/^usa network|^usa$/,'USA'],[/^trutv/,'truTV'],[/^apple tv/,'Apple TV'],[/^netflix/,'Netflix'],[/^youtube/,'YouTube'],[/^hulu/,'Hulu'],[/^sec network|secn/,'SECN'],[/^acc network|accn/,'ACCN'],[/^big ten network|btn/,'BTN'],[/^cw/,'CW']];
  for(const [re,v] of map) if(re.test(k)) return v;
  if(n.length<=16) return n;
  const cut=n.slice(0,16), spIdx=cut.lastIndexOf(' ');
  return (spIdx>=6?cut.slice(0,spIdx):cut).trim();
}
function tvRawNames(c){
  const raw=[];
  for(const b of c?.broadcasts||[]) for(const n of b.names||[]) raw.push(String(n||'').trim());
  for(const b of c?.geoBroadcasts||[]) { const n=b?.media?.name||b?.media?.shortName; if(n) raw.push(String(n).trim()); }
  if(c?.broadcast) raw.push(String(typeof c.broadcast==='string'?c.broadcast:(c.broadcast.name||'')).trim());
  const out=[];
  for(const n of raw){ if(n&&!out.includes(n)) out.push(n); }
  return out.slice(0,2).join(', ');
}
function tvNames(c){
  const raw=[];
  for(const b of c?.broadcasts||[]) for(const n of b.names||[]) raw.push(n);
  for(const b of c?.geoBroadcasts||[]) { const n=b?.media?.shortName||b?.media?.name; if(n) raw.push(n); }
  if(c?.broadcast) raw.push(typeof c.broadcast==='string'?c.broadcast:(c.broadcast.name||''));
  const out=[];
  for(const n of raw){const sN=tvShort(n); if(sN&&!out.includes(sN)) out.push(sN);}
  return out.slice(0,2).join(', ');
}
function tvPill(g){
  const parts=String(g.tv||'').split(', ').filter(Boolean).slice(0,g.state==='pre'?1:2);
  if(!parts.length) return '';
  const mainNet=parts[0];
  const extraNet=(parts[1] && (mainNet.length + parts[1].length) <= 7)?parts[1]:'';
  const full=g.tvRaw||g.tv||parts.join(' · ');
  return '<span class="tv-pill" title="'+esc(full)+'"><span class="tv-ico" aria-hidden="true">📺 </span><span class="tv-main">'+esc(mainNet)+'</span>'+(extraNet?'<span class="tv-extra"> · '+esc(extraNet)+'</span>':'')+'</span>';
}
function clockSecs(c){
  const m=String(c||'').trim().match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  if(!m) return null;
  return (m[1]?+m[1]*60:0)+parseFloat(m[2]);
}
function isKickoffState(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return false;
  const s=g.sit;
  const dd=String(s.dd||s.ddLong||'').toLowerCase();
  const pt=String(s.playType||'').toLowerCase();
  const pl=String(s.play||'').toLowerCase();
  const pos=String(s.posTxt||'').toLowerCase();
  if(/kickoff/.test(dd)||/kickoff/.test(pt)) return true;
  const noDown=(s.down!=null&&s.down<=0)||(!dd||!/^(1st|2nd|3rd|4th)\b/i.test(dd));
  const atOwn35=/\b35\b/.test(pos)&&(noDown||Number(s.yl)===65||Number(s.yl)===35);
  const postScore=/(touchdown|extra point|two-point|2-pt|field goal is good|safety)/i.test(pl)||/extra point|kickoff|touchdown|field goal/i.test(pt)||!!s.scoring;
  if(noDown&&(atOwn35||postScore)) return true;
  if(noDown&&/kicks\s+\d+\s+yards|touchback/i.test(pl)) return true;
  return false;
}
function fbBreakInfo(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')) return null;
  const st=(String(g.stName||'')+' '+String(g.stDesc||'')+' '+String(g.stDetail||'')+' '+String(g.detail||'')).toLowerCase();
  const pl=(String(g.sit?.playType||'')+' '+String(g.sit?.play||'')).toLowerCase();
  if(/commercial|media timeout|tv timeout|official timeout/.test(st)||/commercial|media timeout|tv timeout|official timeout/.test(pl)){
    return {kind:'tv',label:'📺 COMMERCIAL BREAK',cls:'fb-st-tv'};
  }
  if(/two[- ]minute warning/.test(st)||/two[- ]minute warning/.test(pl)){
    return {kind:'tv',label:'📺 2-MIN BREAK',cls:'fb-st-tv'};
  }
  if(/timeout/.test(st)||/^timeout\b|charged timeout|team timeout/.test(pl)){
    const m=/timeout\s*(?:#\d+\s*)?(?:by\s+)?([A-Za-z0-9 .]+?)(?:\s+at|\.|,|$)/i.exec(g.sit?.play||'');
    const who=m&&m[1]?m[1].trim().slice(0,12):'';
    return {kind:'to',label:'⏸ TIMEOUT'+(who?' · '+who.toUpperCase():''),cls:'fb-st-to'};
  }
  return null;
}
function fbSpecialState(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return null;
  const s=g.sit;
  const dd=String(s.dd||s.ddLong||'').toLowerCase();
  const pt=String(s.playType||'').toLowerCase();
  const pl=String(s.play||'').toLowerCase();
  const txt=pt+' '+pl+' '+dd;
  if(/onside kick/.test(txt)) return {label:'🔥 ONSIDE KICK',cls:'fb-st-kick'};
  if(/(kickoff|punt) return.*touchdown|return for a touchdown/.test(txt)) return {label:'⚡ RETURN TD',cls:'fb-st-good'};
  if(/missed.*(extra point|pat|xp)|(extra point|pat|xp).*(no good|missed|wide|failed)/.test(txt)) return {label:'❌ MISSED XP',cls:'fb-st-miss'};
  if(/(missed|no good|wide right|wide left|short).*field goal|field goal.*(no good|missed|wide|short)/.test(txt)) return {label:'❌ MISSED FG',cls:'fb-st-miss'};
  if(/two-point|2-pt|2 point/.test(txt)) return {label:'⚡ 2-PT TRY',cls:'fb-st-kick'};
  if(/extra point|\bpat\b|\bxp\b/.test(pt+' '+dd)||/extra point attempt/.test(pl)) return {label:'🎯 PAT / XP',cls:'fb-st-kick'};
  if(/field goal is good|field goal good/.test(txt)) return {label:'✅ FG GOOD',cls:'fb-st-good'};
  if(/blocked/.test(txt)) return null;
  if(/field goal/.test(pt+' '+dd)||/field goal attempt/.test(pl)) return {label:'🥅 FG ATTEMPT',cls:'fb-st-kick'};
  if(/\bpunt\b/.test(pt+' '+dd)||/punts \d+ yards/.test(pl)) return {label:'🦵 PUNT',cls:'fb-st-ko'};
  if(isKickoffState(g)) return {label:'🏈 KICKOFF',cls:'fb-st-ko'};
  return null;
}
function fbImpactState(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return null;
  const pt=String(g.sit.playType||'').toLowerCase();
  const pl=String(g.sit.play||'').toLowerCase();
  const txt=pt+' '+pl;
  if(/blocked/.test(txt)){
    if(/field goal|\bfg\b/.test(txt)) return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED FG',detail:g.sit.play||''};
    if(/punt/.test(txt)) return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED PUNT',detail:g.sit.play||''};
    if(/extra point|\bxp\b|\bpat\b/.test(txt)) return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED XP',detail:g.sit.play||''};
    return {kind:'block',cls:'fb-impact-block',label:'🚫 BLOCKED KICK',detail:g.sit.play||''};
  }
  // 1. Evaluate ESPN structured playType FIRST (authoritative over prose)
  // Own-team fumble recovery is not a turnover — do not fall through to "recovered by" text.
  if(/fumble/.test(pt) && /\bown\b/.test(pt)) return null;
  if(/fumble/.test(pt)){
    if(/fumble return|opponent|lost|touchdown|turnover|recovery/.test(pt) && !/\bown\b/.test(pt)){
      return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · FUMBLE',detail:g.sit.play||''};
    }
  }
  if(/intercept/.test(pt)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · INT',detail:g.sit.play||''};
  if(/muffed/.test(pt)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 MUFFED KICK',detail:g.sit.play||''};
  if(/turnover on downs/.test(pt)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER ON DOWNS',detail:g.sit.play||''};
  // 2. Fallback to play text: when both intercept & fumble appear, pick whichever happened LAST
  if(/muffed (punt|kick)/.test(pl)&&/recover/.test(pl)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 MUFFED KICK',detail:g.sit.play||''};
  const hasInt=/intercept(ed|ion)?/.test(pl);
  const hasFum=/fumble/.test(pl)&&/(lost|recovered by|fumble return)/.test(pl);
  if(hasInt && hasFum){
    const lastIdx=(s,re)=>{let m,pos=-1;while((m=re.exec(s))!==null) pos=m.index; return pos;};
    const iPos=lastIdx(pl,/intercept\w*/g), fPos=lastIdx(pl,/fumble\w*/g);
    return fPos>=iPos
      ? {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · FUMBLE',detail:g.sit.play||''}
      : {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · INT',detail:g.sit.play||''};
  }
  if(hasFum) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · FUMBLE',detail:g.sit.play||''};
  if(hasInt) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER · INT',detail:g.sit.play||''};
  if(/turnover on downs/.test(pl)) return {kind:'turnover',cls:'fb-impact-to',label:'🔄 TURNOVER ON DOWNS',detail:g.sit.play||''};
  return null;
}
function fbTimeoutsHTML(g,idx){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return '';
  const n=idx===0?g.sit.awayTO:g.sit.homeTO;
  if(n==null||!Number.isFinite(n)||n<0||n>3) return '';
  let dots='';
  for(let k=0;k<3;k++) dots+='<i class="'+(k<n?'on':'')+'"></i>';
  return '<span class="fb-tos" title="'+n+' timeout'+(n===1?'':'s')+' left" aria-label="'+n+' timeouts remaining">'+dots+'</span>';
}
function fbDriveContext(g){
  const s=g&&g.sit; if(!s||!Array.isArray(g.teams)||g.teams.length<2) return null;
  const [A,H]=g.teams;
  const possId=s.possId!=null?String(s.possId):'';
  const possA=!!possId && String(A.tid)===possId;
  const possH=!!possId && String(H.tid)===possId;
  if(!possA && !possH) return null;
  const driveRight=possA;
  const txt=String(s.posTxt||'').trim();
  let pos=null;
  const m=/^([A-Za-z]{2,4})\s+(\d{1,2})$/.exec(txt);
  if(m){
    const ab=m[1].toUpperCase(), n=+m[2];
    if(ab===String(A.name||'').toUpperCase()) pos=n;
    else if(ab===String(H.name||'').toUpperCase()) pos=100-n;
  }else if(/^50$/.test(txt)||/^midfield$/i.test(txt)){
    pos=50;
  }
  let yardsToGoal=null;
  if(pos!=null && Number.isFinite(pos)){
    pos=Math.max(0,Math.min(100,pos));
    yardsToGoal=driveRight?(100-pos):pos;
  }else if(s.yl!=null && s.yl!=='' && Number.isFinite(+s.yl) && +s.yl>0 && +s.yl<100){
    // Only trust numeric s.yl when posTxt did not identify a side (ESPN yardLine = yards to opponent goal)
    const yl=+s.yl;
    if(!txt){
      yardsToGoal=yl;
      pos=driveRight?(100-yl):yl;
    }
  }
  return {pos,driveRight,possA,possH,yardsToGoal,possTeam:possA?A:H};
}
function isRedZoneGame(g){
  const sp=g._laSport||sport;
  if(g.state!=='in'||(sp!=='nfl'&&sp!=='cfb')||!g.sit) return false;
  if(isGameBreak(g)) return false;
  if(isKickoffState(g)) return false;
  if(g.sit.down!=null&&g.sit.down<=0) return false;
  const dd=String(g.sit.dd||g.sit.ddLong||'');
  const ctx=fbDriveContext(g);
  if(ctx && ctx.yardsToGoal!=null){
    if(ctx.yardsToGoal>20 && !/goal/i.test(dd)) return false;
    if(ctx.yardsToGoal>0 && ctx.yardsToGoal<=20) return true;
  }
  if(g.sit.rz || g.sit.isRedZone) return true;
  return /goal/i.test(dd);
}
function isCrunchGame(g, sp){
  const s = sp || g?._laSport || sport;
  if(!g || g.state!=='in') return false;
  if(isGameBreak(g)) return false;
  const p=+g.period||0, secs=clockSecs(g.clock);
  const a=parseFloat(g.teams?.[0]?.score), h=parseFloat(g.teams?.[1]?.score);
  if(!Number.isFinite(a)||!Number.isFinite(h)) return false;
  const margin=Math.abs(a-h);
  if(s==='nba') return secs!=null && secs>0 && ((p===4&&secs<=120)||p>4) && margin<=8;
  if(s==='nhl') return secs!=null && secs>0 && ((p===3&&secs<=120)||p>3) && margin<=2;
  if(s==='nfl'||s==='cfb') return secs!=null && secs>0 && ((p===4&&secs<=240)||p>4) && margin<=8;
  if(s==='mlb') return p>=8 && margin<=2;
  return false;
}
function hotLabel(g){
  if(isRedZoneGame(g)) return 'RED ZONE';
  if(isCrunchGame(g)) return 'DOWN TO THE WIRE';
  return '';
}
function liveSitLine(g){
  if(g.state!=='in') return '';
  if(isGameBreak(g)) return '';
  const s=g.sit;
  if(!s) return '';
  const cardSp=g._laSport||sport;
  const trunc=t=>{t=String(t||'').replace(/\s+/g,' ').trim(); const lim=(cardSp==='nfl'||cardSp==='cfb')?180:90; return t.length>lim?t.slice(0,lim-2).trim()+'…':t;};
  if(cardSp==='mlb'){
    const bits=[];
    if(Number.isFinite(+s.balls)&&s.balls!=null) bits.push((+s.balls)+'-'+(Number.isFinite(+s.strikes)?+s.strikes:0));
    if(Number.isFinite(+s.outs)&&s.outs!=null) bits.push((+s.outs)+(+s.outs===1?' out':' outs'));
    const on=[s.on1?'1st':'',s.on2?'2nd':'',s.on3?'3rd':''].filter(Boolean);
    if(s.on1!=null||s.on2!=null||s.on3!=null) bits.push(on.length?(on.length===3?'bases loaded':'runners on '+on.join(' & ')):'bases empty');
    return bits.join(' · ');
  }
  if(cardSp==='nfl'||cardSp==='cfb'){
    const pt=g.teams.find(t=>s.possId&&String(t.tid)===String(s.possId));
    let dd=s.dd||s.ddLong||'';
    const spot=s.posTxt||'';
    if(dd && spot && !/ at | on |goal/i.test(dd)) dd+=' at '+spot;
    const parts=[];
    if(pt) parts.push(pt.name+' ball');
    if(dd) parts.push(dd);
    if(s.play) parts.push(String(s.play).replace(/\s+/g,' ').trim());
    else if(!parts.length && s.play) parts.push(s.play);
    return parts.length?trunc(parts.join(' · ')):'';
  }
  return s.play?trunc(s.play):'';
}
function rtSitParts(g){
  if(g.state!=='in'||!g.sit) return [];
  if(isGameBreak(g)) return g.sit.play?['<span class="rt-play dp-lastplay"><span class="dp-play-meta"><span class="pl-chip pl-per">Last play</span>'+playBadgesHTML(playKind(g.sit.play,'',sport))+'</span><span class="dp-play-txt">'+esc(playCleanText(g.sit.play,true))+'</span></span>']: [];
  const out=[];
  if(sport==='nfl'||sport==='cfb'){
    if(g.sit.dd) out.push('<span>'+esc(g.sit.dd)+'</span>');
    const pt=g.teams.find(t=>g.sit.possId&&String(t.tid)===String(g.sit.possId));
    if(pt) out.push('<span>🏈 '+esc(pt.name)+' ball</span>');
    if(g.sit.rz) out.push('<span class="rt-chip rz">RED ZONE</span>');
  }
  if(g.sit.play){
    const k=playKind(g.sit.play,'',sport);
    const meta='<span class="dp-play-meta"><span class="pl-chip pl-per">Last play</span>'+playBadgesHTML(k)+'</span>';
    out.push('<span class="rt-play dp-lastplay'+playKindCls(k)+'">'+meta+'<span class="dp-play-txt">'+esc(playCleanText(g.sit.play,true))+'</span></span>');
  }
  return out;
}
function rtAccent(g){
  const hasFav=g.teams.some(t=>isFav(t.name));
  const winnerTeam=g.teams.find(t=>t.winner)||g.teams[0];
  const favored=g.state==='pre'&&g.spread?(g.spread.toUpperCase().includes(g.teams[0].name)?g.teams[0]:g.teams[1]):null;
  const accentTeam=g.state==='post'?winnerTeam:(favored||(hasFav?g.teams.find(t=>isFav(t.name)):g.teams[1]));
  return sport==='ufc'?ufcGlow(g):(accentTeam?.color||(g.state==='in'?'#ef4444':'#22d3ee'));
}
const LA_RM=()=>window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const laScores=new Map();
const laEvents=new Map();
const laRuns=new Map();
const laFinal=new Map();
const LA_FW_GRACE=60000;
const LA_FW_TAKE=4400;
let laFwTimer=0, laFwTimerAt=0;
const laFwKey=(id,sp)=>(sp||sport)+':'+String(id);
function laFinalAt(id,sp){const t=laFinal.get(laFwKey(id,sp));if(!t) return 0;if(Date.now()-t>LA_FW_GRACE){laFinal.delete(laFwKey(id,sp));return 0;}return t;}
function isJustFinal(g,sp){return !!g && g.state==='post' && !!laFinalAt(g.id,sp||g._laSport);}
function laIsLive(g){return g.state==='in' || isJustFinal(g);}
function laFwSchedule(){
  const now=Date.now(); let next=Infinity;
  for(const [k,t] of laFinal){
    if(now-t>LA_FW_GRACE){laFinal.delete(k);continue;}
    const a=t+LA_FW_TAKE+80, b=t+LA_FW_GRACE+40;
    if(a>now && a<next) next=a;
    if(b>now && b<next) next=b;
  }
  if(next===Infinity){clearTimeout(laFwTimer);laFwTimer=0;laFwTimerAt=0;return;}
  if(laFwTimer && laFwTimerAt && laFwTimerAt<=next) return;
  clearTimeout(laFwTimer); laFwTimerAt=next;
  laFwTimer=setTimeout(()=>{laFwTimer=0;laFwTimerAt=0;try{if(!window.__laDemo) render(true);}catch(e){}laFwSchedule();},Math.max(0,next-Date.now()));
}
function laFwWinner(g){
  const t=g.teams||[]; if(t.length<2) return -1;
  if(t[0].winner&&!t[1].winner) return 0; if(t[1].winner&&!t[0].winner) return 1;
  const a=parseFloat(t[0].score), b=parseFloat(t[1].score);
  if(Number.isFinite(a)&&Number.isFinite(b)){ if(a>b) return 0; if(b>a) return 1; }
  return -1;
}
function laFwOverlay(g,at,force,walk){
  const w=laFwWinner(g), t=(g.teams||[])[w];
  const col=w>=0?rtHex(t.color):'#fde68a';
  const d=force!=null?force:Math.max(0,Date.now()-at);
  const win=w>=0?'<em>🏆 '+esc(t.nick||t.name||'')+' win'+(/s$/i.test(String(t.nick||''))?'':'s')+'</em>':'';
  if(walk) return '<i class="la-fw la-fw-wo" aria-hidden="true" style="--fwc:'+col+';--fwd:-'+Math.round(d)+'ms;--fwx:'+(w===0?'28%':w===1?'72%':'50%')+'"><i class="la-fw-burst"></i><i class="la-fw-ring"></i><i class="la-fw-sweep"></i><span class="la-fw-badge"><b>🎉 WALK-OFF</b><small>⚾ WALK-OFF WIN</small>'+win+'</span></i>';
  return '<i class="la-fw" aria-hidden="true" style="--fwc:'+col+';--fwd:-'+Math.round(d)+'ms;--fwx:'+(w===0?'28%':w===1?'72%':'50%')+'"><i class="la-fw-burst"></i><i class="la-fw-ring"></i><i class="la-fw-sweep"></i><span class="la-fw-badge"><b>🏁 FINAL</b><small>FINAL WHISTLE</small>'+win+'</span></i>';
}
function laClockSec(c){const m=/^(\d+):(\d+)/.exec(String(c||''));return m?(+m[1])*60+(+m[2]):null;}
function laIsOT(g,sp){const s=sp||g?._laSport||sport;const d=String(g.detail||'');const p=+g.period||0;if(/\bOT\b|overtime|shootout|\bSO\b/i.test(d)) return true;if(s==='nhl') return p>3;if(s==='mlb') return p>9;return p>4;}
function laIsSO(g,sp){const s=sp||g?._laSport||sport;return s==='nhl'&&(/shootout|\bSO\b/i.test(String(g.detail||''))||(+g.period||0)>4);}
function laScoreLabel(sp,d){
  if(sp==='nfl'||sp==='cfb'){ if(d===6) return 'TD +6'; if(d===3) return 'FG +3'; if(d===2) return '+2'; if(d===1) return '+1'; if(d===7) return 'TD +7'; if(d===8) return 'TD +8'; return '+'+d; }
  if(sp==='nhl') return d===1?'+1 GOAL':'+'+d;
  if(sp==='mlb') return '+'+d;
  return '+'+d;
}
function laIsSlam(sp,d,g){ if(sp!=='mlb') return false; d=Number(d)||0; if(d>=4) return true; return d>=2 && /grand slam/i.test(String(g&&g.sit&&g.sit.play||'')); }
function laTagText(sp,d){
  if(sp==='nfl'||sp==='cfb'){ if(d===6||d===7||d===8) return 'TD'; if(d===3) return 'FG'; return ''; }
  if(sp==='nhl') return d===1?'GOAL':'';
  return '';
}
function laPopColor(c){
  let h=rtHex(c);
  let ch=[0,2,4].map(i=>parseInt(h.slice(1+i,3+i),16));
  const lum=x=>(0.299*x[0]+0.587*x[1]+0.114*x[2])/255;
  // dark navy/black teams: scale channels up (keeps hue) and boost saturation so the tint survives the white mix
  if(lum(ch)<0.5){
    const mx=Math.max(...ch,1), f=Math.min(6,200/mx);
    ch=ch.map(v=>v*f);
    const avg=(ch[0]+ch[1]+ch[2])/3;
    ch=ch.map(v=>Math.max(0,Math.min(255,Math.round(avg+(v-avg)*1.35))));
  }
  return '#'+ch.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
}
function laScoreSwapHTML(laPop,d,score){
  const curSc=Number(score), delta=Number(d);
  if(laPop&&delta>0&&Number.isFinite(curSc)){
    const oldSc=curSc-delta;
    if(Number.isInteger(oldSc)&&oldSc>=0) return '<span class="la-sc-swap"><i class="la-sc-old">'+oldSc+'</i><i class="la-sc-new">'+esc(String(score))+'</i></span>';
  }
  return esc(String(score??''));
}
function laPopKind(sp){return sp==='nhl'?' la-pop-ice':sp==='mlb'?' la-pop-gold':'';}
function laRunNeed(sp){return (sp==='nfl'||sp==='cfb')?6:sp==='nba'?8:sp==='nhl'?2:99;}
function laTrack(prev,found,updated,sp){
  const now=Date.now();
  const fresh=!!(updated && isSnapshotFresh(updated));
  for(const g of found){
    const id=String(g.id), o=prev.get(g.id);
    const sc=[parseFloat(g.teams[0]?.score)||0, parseFloat(g.teams[1]?.score)||0];
    if(!fresh){
      if(g.state!=='in'){ laRuns.delete(id); laFinal.delete(laFwKey(id,sp)); }
      continue;
    }
    if(updated && o){
      if(o.state==='in' && g.state==='post'){ laFinal.set(laFwKey(id,sp),now); laFwSchedule(); }
      if(o.state==='in' && g.state==in_()){
        const osc=[parseFloat(o.teams?.[0]?.score)||0, parseFloat(o.teams?.[1]?.score)||0];
        for(let i=0;i<2;i++){
          const d=sc[i]-osc[i];
          if(d>0){
            laEvents.set(id,{i,d,label:laScoreLabel(sp,d),at:now});
            const r=laRuns.get(id);
            const fb=sp==='nfl'||sp==='cfb';
            const per=String(g.period==null?'':g.period);
            if(r && r.team===i && sc[1-i]===osc[1-i]){
              r.pts+=d;
              if(fb){
                // TD (+6) followed by PAT (+1) / 2-pt (+2) on the same possession = ONE scoring possession
                const samePoss=!!r.tdPend && (d===1||d===2) && (now-(r.tdAt||0)<=180000) && r.per===per;
                if(!samePoss) r.poss=(r.poss||0)+1;
                r.tdPend = samePoss ? false : d===6;
                r.tdAt=now; r.per=per;
              }
            } else {
              laRuns.set(id,{team:i,pts:d,at:now,poss:1,tdPend:fb&&d===6,tdAt:now,per:per});
            }
            const rr=laRuns.get(id); rr.at=now;
            if(sc[1-i]!==osc[1-i]) laRuns.set(id,{team:i,pts:d,at:now,poss:1,tdPend:fb&&d===6,tdAt:now,per:per});
          }
        }
        if(sc[0]!==osc[0] && sc[1]!==osc[1]) laRuns.delete(id);
      }
      if(g.state!=='in'){ laRuns.delete(id); }
    }
  }
}
function in_(){return 'in';}
const laSit=new Map();
const laSitSeen=new Map();
const laWalk=new Map();
const laLeadMem=new Map();
const laLeadEvt=new Map();
const LA_SIT_MS=6000, LA_HAT_MS=5200, LA_LEAD_MS=5000;
let laSitTimer=0;
const laSitKey=(id,sp)=>(sp||sport)+':'+String(id);
function laSitSchedule(ms){
  if(window.__laDemo) return;
  clearTimeout(laSitTimer);
  laSitTimer=setTimeout(()=>{laSitTimer=0;try{if(!window.__laDemo) render(true);}catch(e){}},Math.max(50,ms));
}
function laSitGet(id,sp){
  const k=laSitKey(id,sp), e=laSit.get(k); if(!e) return null;
  const dur=e.kind==='hat'?LA_HAT_MS:LA_SIT_MS;
  if(Date.now()-e.at>dur){laSit.delete(k);return null;}
  return e;
}
const LA_TO_RE=/intercepted|\bINT\b|interception|fumble.*(?:recover|return)|turnover on downs/i;
const LA_FUM_TD_RE=/scoop[- ]?(?:and|&)[- ]?score|fumble.*(?:return.*touchdown|touchdown)|touchdown.*fumble/i;
const LA_INT_TD_RE=/pick[- ]?six|intercept(?:ed|ion).*(?:return.*touchdown|touchdown)|touchdown.*interception/i;
const LA_P6_RE=/pick[- ]?six|scoop[- ]?(?:and|&)[- ]?score|returned.*for.*touchdown|(?:interception|fumble).*touchdown|touchdown.*(?:interception|fumble)/i;
function laSitDetect(prev,found,updated,sp){
  const now=Date.now();
  const fb=sp==='nfl'||sp==='cfb';
  for(const g of found){
    const id=String(g.id), o=prev.get(g.id), k=laSitKey(id,sp);
    const sc=[parseFloat(g.teams[0]?.score)||0, parseFloat(g.teams[1]?.score)||0];
    const play=String(g.sit?.play||'');
    if(!updated || !o){
      // first sight: remember current play so a stale last-play text never fires later
      if(fb) laSitSeen.set(k, LA_TO_RE.test(play)?play:'');
      if(sp==='nba'){ const l=sc[0]>sc[1]?0:sc[1]>sc[0]?1:-1; laLeadMem.set(id,{lead:l,lastNonZero:l}); }
      continue;
    }
    if(o.state==='in' && g.state==='in'){
      const osc=[parseFloat(o.teams?.[0]?.score)||0, parseFloat(o.teams?.[1]?.score)||0];
      // 1. NFL/CFB turnover / Pick-6
      if(fb && LA_TO_RE.test(play) && laSitSeen.get(k)!==play){
        laSitSeen.set(k,play);
        const d=[sc[0]-osc[0], sc[1]-osc[1]];
        const scorer=d[0]>0?0:d[1]>0?1:-1;
        const oPoss=String(o.sit?.possId||''); const oi=o.teams.findIndex(t=>String(t.tid)===oPoss);
        const nPoss=String(g.sit?.possId||''); const ni=g.teams.findIndex(t=>String(t.tid)===nPoss);
        const defense = oi>=0 ? 1-oi : -1;
        const td = scorer>=0 && (d[scorer]===6||d[scorer]===7||d[scorer]===8) && (defense<0 || defense===scorer);
        const ptLow = String(g.sit?.playType||'').toLowerCase();
        const isFumTd = LA_FUM_TD_RE.test(play) || (/fumble/.test(ptLow) && (td || /touchdown/.test(ptLow)));
        const isIntTd = !isFumTd && (LA_INT_TD_RE.test(play) || (/intercept/.test(ptLow) && (td || /touchdown/.test(ptLow))) || (!/fumble/i.test(play) && (LA_P6_RE.test(play) || td)));
        const defTd = isFumTd || isIntTd;
        const team = defTd && scorer>=0 ? scorer : (ni>=0 ? ni : defense);
        laSit.set(k,{kind:isFumTd?'scoop':(isIntTd?'pick6':'to'),at:now,i:team,key:play});
        laSitSchedule(LA_SIT_MS+80);
      } else if(fb && !LA_TO_RE.test(play) && play && laSitSeen.get(k)) {
        laSitSeen.delete(k);
      }
      // 4b. NHL hat trick
      if(sp==='nhl'){
        const d=[sc[0]-osc[0], sc[1]-osc[1]];
        const scorer=d[0]>0?0:d[1]>0?1:-1;
        const hk=k+'|hat';
        if(scorer>=0 && /hat[- ]?trick|3rd goal of the game|third goal/i.test(play) && laSitSeen.get(hk)!==play+'|'+sc.join('-')){
          laSitSeen.set(hk,play+'|'+sc.join('-'));
          laSit.set(k,{kind:'hat',at:now,i:scorer,key:play});
          laSitSchedule(LA_HAT_MS+80);
        }
      }
      // 5. NBA late lead change (final 2:00 of Q4 / OT)
      if(sp==='nba'){
        const l=sc[0]>sc[1]?0:sc[1]>sc[0]?1:-1;
        const mem=laLeadMem.get(id)||{lead:l,lastNonZero:l};
        const per=+g.period||0, sec=laClockSec(g.clock);
        const late=per>=4 && sec!=null && sec<=120;
        let flip=false;
        if(l!==mem.lead){
          if(mem.lead!==-1 && l!==-1) flip=true;                                  // direct flip
          else if(mem.lead===-1 && l!==-1 && mem.lastNonZero!==-1 && l!==mem.lastNonZero) flip=true; // tie broken by the other team
        }
        if(flip && late){ laLeadEvt.set(id,{i:l,at:now}); laSitSchedule(LA_LEAD_MS+80); }
        laLeadMem.set(id,{lead:l,lastNonZero:l!==-1?l:mem.lastNonZero});
      }
    }
    // 3. MLB walk-off: in -> post, home wins in the 9th or extras
    if(sp==='mlb' && o.state==='in' && g.state==='post'){
      const hs=parseFloat(g.teams[1]?.score), as=parseFloat(g.teams[0]?.score);
      const per=Math.max(+g.period||0, +o.period||0);
      const op=String(o.sit?.play||'')+' '+String(o.detail||'');
      const txt=play+' '+String(g.detail||'')+' '+op;
      const ohs=parseFloat(o.teams?.[1]?.score)||0, oas=parseFloat(o.teams?.[0]?.score)||0;
      const bottom=/bottom|bot\b/i.test(op);
      const wonRightThere = hs>ohs && ohs<=oas && (bottom || (+o.period||0)>=9);
      if(hs>as && per>=9 && (/walk[- ]?off/i.test(txt) || wonRightThere)){
        laWalk.set(k,{at:now});
      }
    }
    if(g.state!=='in' && sp!=='mlb'){ laLeadMem.delete(id); }
  }
}
function laLeadGet(id){const e=laLeadEvt.get(String(id));if(!e) return null;if(Date.now()-e.at>LA_LEAD_MS){laLeadEvt.delete(String(id));return null;}return e;}
function laIsWalk(g){ const sp=g._laSport||sport; if(sp!=='mlb'||g.state!=='post') return false; const w=laWalk.get(laSitKey(g.id,sp)); return !!w && !!laFinalAt(g.id,sp); }
function la4thInfo(g){
  const sp=g._laSport||sport;
  if(g.state!=='in' || !(sp==='nfl'||sp==='cfb') || !g.sit) return null;
  const dd=String(g.sit.dd||g.sit.ddLong||'').trim();
  if(!/^4th\b/i.test(dd)) return null;
  if(laTheme(g)==='blow') return null;
  const ctx=typeof fbDriveContext==='function'?fbDriveContext(g):null;
  const rz=isRedZoneGame(g) || (ctx&&ctx.yardsToGoal!=null&&ctx.yardsToGoal>0&&ctx.yardsToGoal<=20) || /goal/i.test(dd);
  const a=parseFloat(g.teams[0]?.score)||0, h=parseFloat(g.teams[1]?.score)||0, m=Math.abs(a-h);
  const per=+g.period||0, sec=laClockSec(g.clock);
  const late=per>=4 && (m<=8 || (sec!=null && sec<=300));
  if(!rz && !late) return null;
  return {goal:/goal/i.test(dd)};
}
function laPP53(g){
  const sp=g._laSport||sport;
  if(g.state!=='in' || sp!=='nhl') return false;
  const txt=String(g.sit?.play||'')+' '+String(g.detail||'')+' '+String(g.sit?.dd||'');
  return /5[- ]on[- ]3|two[- ]man advantage|5v3/i.test(txt);
}
function laEvent(id){const e=laEvents.get(String(id));if(!e) return null;if(Date.now()-e.at>2600){laEvents.delete(String(id));return null;}return e;}
function fbRunFromSummary(g,d){
  const drives=[];
  const dr=(d&&d.drives)||{};
  for(const x of dr.previous||[]) drives.push(x);
  if(dr.current && !drives.some(x=>String(x.id)===String(dr.current.id))) drives.push(dr.current);
  const seq=[]; let last=[0,0];
  const add=(team,drive,pts)=>{ const L=seq[seq.length-1]; if(L&&L.team===team&&L.drive===drive){L.pts+=pts;return;} seq.push({team:team,drive:drive,pts:pts}); };
  if(drives.length){
    for(const x of drives){
      for(const p of x.plays||[]){
        const a=parseFloat(p.awayScore), h=parseFloat(p.homeScore);
        if(!Number.isFinite(a)||!Number.isFinite(h)) continue;
        const da=a-last[0], dh=h-last[1];
        if(da>0) add(0,String(x.id),da);
        if(dh>0) add(1,String(x.id),dh);
        last=[a,h];
      }
    }
  }else{
    let k2=0;
    for(const p of (d&&d.scoringPlays)||[]){
      const a=parseFloat(p.awayScore), h=parseFloat(p.homeScore);
      if(!Number.isFinite(a)||!Number.isFinite(h)) continue;
      const da=a-last[0], dh=h-last[1];
      if(da>0) add(0,'s'+(k2++),da);
      if(dh>0) add(1,'s'+(k2++),dh);
      last=[a,h];
    }
  }
  if(!seq.length) return null;
  const team=seq[seq.length-1].team; let poss=0, pts=0;
  for(let i=seq.length-1;i>=0&&seq[i].team===team;i--){poss++;pts+=seq[i].pts;}
  return {team:team,poss:poss,pts:pts};
}
function laRun(id,sp){
  const r=laRuns.get(String(id));
  if(sp==='nfl'||sp==='cfb'){
    // Football run stays marked while the unanswered 3+ scoring-possession streak stands (cleared when the opponent scores or the game ends).
    const sm0=sumWPCache.get(sp+':'+String(id));
    const sm=sm0&&sm0.fbRun;
    if(sm && (!r || sm0.at>=(r.at||0))){
      if(sm.poss<3) return null;
      return {team:sm.team,pts:sm.pts,poss:sm.poss,at:sm0.at};
    }
    if(!r) return null;
    if((r.poss||0)<3) return null;
    return r;
  }
  if(!r) return null;if(r.pts<laRunNeed(sp)) return null;if(Date.now()-r.at>45000) return null;return r;
}
function laFinalFx(id,sp){const t=laFinalAt(id,sp);return !!t && Date.now()-t<=LA_FW_TAKE;}
function laTheme(g){
  if(g._laTheme!==undefined) return g._laTheme;
  if(isGameBreak(g)) return null;
  const sp=g._laSport||sport;
  if(sp==='ufc'||g.state!=='in') return null;
  const a=parseFloat(g.teams[0].score)||0, h=parseFloat(g.teams[1].score)||0, m=Math.abs(a-h), tot=a+h;
  const p=+g.period||0, sec=laClockSec(g.clock), ot=laIsOT(g), fb=(sp==='nfl'||sp==='cfb');
  // upset
  let upset=false;
  if(a!==h){
    const dog=upsetDogIndex(g);
    if(dog>=0 && ((a>h?0:1)===dog)){
      const late = sp==='nhl' ? p>=3 : p>=3;
      const ml=parseFloat(String(g.teams[dog].ml||'').replace('+',''));
      const strong = (Number.isFinite(ml)&&ml>=150) || sp==='cfb' || ml!==ml;
      if(late && strong) upset=true;
    }
  }
  if(upset) return 'upset';
  if(ot) return 'ot';
  // clutch
  let clutch=false;
  if(fb && p>=4 && m<=8) clutch=true;
  if(fb && p>=4 && g.sit?.rz && m<=8) clutch=true;
  if(sp==='nba' && p>=4 && sec!=null && sec<=300 && m<=6) clutch=true;
  if(sp==='nhl' && p>=3 && m<=1) clutch=true;
  if(clutch) return 'fire';
  // blowout
  let blow=false;
  if(fb && ((p>=3&&m>=21)||(p===2&&m>=24))) blow=true;
  if(sp==='nba' && ((p===3&&m>=22)||(p>=4&&m>=18))) blow=true;
  if(sp==='nhl' && p>=2 && m>=4) blow=true;
  if(blow) return 'blow';
  // frozen
  let cold=false;
  const half2 = p>2 || (p===2 && sec!=null && sec<= (fb?450:360));
  if(fb && half2 && tot<=13) cold=true;
  if(sp==='nba' && p>=2 && tot<= (p===2?80: p===3?120:160)) cold=true;
  if(sp==='nhl' && p>=2 && tot<=1) cold=true;
  if(cold) return 'cold';
  return null;
}
function laPill(cls,txt){return '<span class="la-pill '+cls+'">'+txt+'</span>';}
function laDecor(g){
  if(isGameBreak(g)) return {cls:'',layers:'',pills:'',style:'',poss:-1,rteam:-1,fxk:'',pp:-1};
  const th=laTheme(g), id=String(g.id);
  const out={cls:'',layers:'',pills:'',style:'',poss:-1,rteam:-1,fxk:'',pp:-1};
  if(th==='upset'){out.cls=' la-upset';out.layers='<i class="la-laser" aria-hidden="true"><i></i></i>';out.pills=laPill('la-p-upset','UPSET ALERT');}
  else if(th==='ot'){out.cls=' la-ot';out.layers='<i class="la-laser" aria-hidden="true"><i></i></i>';out.pills=laPill('la-p-ot',laIsSO(g)?'SHOOTOUT':'OT');}
  else if(th==='fire'){out.cls=' la-fire';out.pills=laPill('la-p-clutch','🔥 CLUTCH');}
  else if(th==='blow'){const a=parseFloat(g.teams[0].score)||0,h=parseFloat(g.teams[1].score)||0;out.cls=' la-blow'+(a>=h?' la-tilt-l':' la-tilt-r');out.layers='';out.pills=laPill('la-p-blow','BLOWOUT');}
  else if(th==='cold'){out.cls=' la-cold';out.pills=laPill('la-p-cold','❄️ COLD · SLOW');}
  const run=g.state==='in'?laRun(id,g._laSport||sport):null;
  if(run){out.cls+=' la-run';out.rteam=run.team;out.style+='--runc:'+rtHex(g.teams[run.team].color)+';';out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';out.pills+=laPill('la-p-run','⚡ RUN');}
  const ev=laEvent(id);
  if(ev && g.state==='in'){out.cls+=' la-flash'+(ev.i?' la-flash-h':' la-flash-a');out.style+='--fc:'+rtHex(g.teams[ev.i].color)+';--fd:-'+(Date.now()-ev.at)+'ms;';out.fxk=String(ev.at);}
  const sp=g._laSport||sport, sec=laClockSec(g.clock), per=+g.period||0;
  if(g.state==='in' && !th){
    if((sp==='nfl'||sp==='cfb') && g.sit?.rz){out.cls+=' la-rz';}
    if(sp==='nhl' && per>=3 && /empty net|pulled/i.test(String(g.sit?.play||'')+' '+String(g.detail||''))){out.cls+=' la-en';out.pills+=laPill('la-p-en','🥅 EMPTY NET');}
  }
  if(g.state==='in' && sp==='nba' && per>=4 && sec!=null && sec>0 && sec<=120 && Math.abs((parseFloat(g.teams[0].score)||0)-(parseFloat(g.teams[1].score)||0))<=5){out.cls+=' la-buzzer';out.pills+=laPill('la-p-buzz','🔥 DOWN TO THE WIRE');}
  if(g.sit?.possId){const pi=g.teams.findIndex(t=>String(t.tid)===String(g.sit.possId)); if(pi>=0) out.poss=pi;}
  // NFL/CFB two-minute drill (Q2/Q4/OT, clock <= 2:00; skip Q4/OT if leading team is up >8 pts and has the ball)
  if(g.state==='in' && (sp==='nfl'||sp==='cfb') && sec!=null && sec>0 && sec<=120 && (per===2||per>=4) && !/la-blow/.test(out.cls)){
    const _a=parseFloat(g.teams[0]?.score)||0, _h=parseFloat(g.teams[1]?.score)||0, _lead=_a>_h?0:(_h>_a?1:-1);
    const _iced = per>=4 && Math.abs(_a-_h)>8 && _lead>=0 && out.poss===_lead;
    if(!_iced){out.cls+=' la-2min';out.pills+=laPill('la-p-2min','⏱ 2-MIN DRILL');}
  }
  // NHL power play
  if(g.state==='in' && sp==='nhl'){
    const txt=String(g.sit?.play||'')+' '+String(g.detail||'')+' '+String(g.sit?.dd||'');
    if(/power[ -]?play|\bPP\b|advantage/i.test(txt) && !/power play goal|\bPPG\b/i.test(String(g.sit?.play||''))){
      out.cls+=' la-pp';out.pills+=laPill('la-p-pp','PP');
      const ab=g.teams.map(t=>String(t.name||'').toUpperCase());
      const m=/([A-Z]{2,4})\s+(?:on the\s+)?power[ -]?play/i.exec(txt);
      if(m){const k=ab.indexOf(m[1].toUpperCase()); if(k>=0) out.pp=k;}
      if(out.pp==null||out.pp<0){ if(g.sit?.ppId){const k=g.teams.findIndex(t=>String(t.tid)===String(g.sit.ppId)); if(k>=0) out.pp=k;} }
    }
  }
  if(g.state==='post'){
    const fwAt=laFinalAt(id,g._laSport);
    if(fwAt){
      const w=laFwWinner(g); out.style+='--fwc:'+(w>=0?rtHex(g.teams[w].color):'#fde68a')+';';
      out.cls+=' la-fwkeep';
      if(Date.now()-fwAt<=LA_FW_TAKE && !LA_RM()){out.cls+=' la-finalfx';out.layers=laFwOverlay(g,fwAt);}
    }
  }
  if(/la-rz/.test(out.cls)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';
  else if(/la-(buzzer|en|2min|pp)/.test(out.cls) && !/la-laser/.test(out.layers)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';
  // MLB: runners in scoring position / bases loaded, no-hitter watch
  if(sp==='mlb' && g.state==='in' && g.sit){
    if(g.sit.on2||g.sit.on3){out.cls+=' la-risp'; if(!/la-laser/.test(out.layers)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';}
    const hits=(g.teams||[]).map(t=>t.hits).filter(h=>h!=null);
    if(hits.length===2 && hits.some(h=>+h===0) && (+g.period||0)>=6) out.cls+=' la-nohit';
  }
  // SD-63 high-leverage situations
  const sitEv=g.state==='in'?laSitGet(id,sp):null;
  if(sitEv && (sitEv.kind==='to'||sitEv.kind==='pick6'||sitEv.kind==='scoop')){
    const isScoop=sitEv.kind==='scoop';
    const p6=sitEv.kind==='pick6'||isScoop;
    out.cls+=' la-to'+(p6?' la-pick6':'');
    out.style+='--tod:-'+(Date.now()-sitEv.at)+'ms;';
    if(p6 && sitEv.i>=0){ out.style+='--fc:'+rtHex(g.teams[sitEv.i].color)+';'; if(!out.fxk){ out.cls+=' la-flash'+(sitEv.i?' la-flash-h':' la-flash-a'); out.fxk='p6'+sitEv.at; } }
    out.p6=p6; out.sitAt=sitEv.at;
    out.pills+=laPill(p6?'la-p-pick6':'la-p-to',isScoop?'🚨 SCOOP & SCORE':(p6?'🚨 PICK-6':'🚨 TURNOVER'));
  }
  if(sitEv && sitEv.kind==='hat'){
    out.hat=true; out.hatI=sitEv.i; out.hatAt=sitEv.at;
    out.cls+=' la-hat';
    if(!out.fxk){ out.cls+=' la-flash'+(sitEv.i?' la-flash-h':' la-flash-a'); out.style+='--fc:'+rtHex(g.teams[sitEv.i].color)+';--fd:-'+(Date.now()-sitEv.at)+'ms;'; out.fxk='hat'+sitEv.at; }
  }
  const f4=la4thInfo(g);
  if(f4){ out.cls+=' la-4th'; out.pills+=laPill('la-p-4th',f4.goal?'🔥 4TH &amp; GOAL':'🔥 4TH DOWN'); }
  if(laPP53(g)){
    out.cls=out.cls.replace(/ la-pp(?!\w)/g,'');
    out.pills=out.pills.replace(/<span class="la-pill la-p-pp">PP<\/span>/,'');
    out.cls+=' la-pp la-pp53'; out.pills+=laPill('la-p-pp53','⚡⚡ 5-ON-3 PP');
    if(!/la-laser/.test(out.layers)) out.layers+='<i class="la-laser" aria-hidden="true"><i></i></i>';
  }
  const lc=sp==='nba'&&g.state==='in'?laLeadGet(id):null;
  if(lc){
    out.cls+=' la-leadchg'; out.style+='--lcc:'+rtHex(g.teams[lc.i]?.color)+';--lcd:-'+(Date.now()-lc.at)+'ms;';
    out.pills+=laPill('la-p-leadchg','🔄 LEAD CHANGE');
  }
  if(g.state==='post' && laIsWalk(g)){
    out.cls+=' la-walkoff';
    const fwAt=laFinalAt(id,sp);
    if(Date.now()-fwAt<=LA_FW_TAKE && !LA_RM()){ out.layers=laFwOverlay(g,fwAt,null,true); }
  }
  return out;
}
function laPlusKind(sp){return sp==='nhl'?' la-plus-ice':'';}
function laPing(cls){return /la-(rz|ot|buzzer|en|run|2min|pp|upset|risp)/.test(cls||'');}
function hudFieldPos(g){
  const s=g.sit; if(!s) return null;
  const A=g.teams[0],H=g.teams[1];
  const txt=String(s.posTxt||'').trim();
  let pos=null;
  const m=/^([A-Za-z]{2,4})\s+(\d{1,2})$/.exec(txt);
  if(m){
    const ab=m[1].toUpperCase(), n=+m[2];
    if(ab===String(A.name).toUpperCase()) pos=n;
    else if(ab===String(H.name).toUpperCase()) pos=100-n;
  }else if(/^50$/.test(txt)||/^midfield$/i.test(txt)) pos=50;
  if(pos==null&&s.yl!=null&&s.yl!==''&&Number.isFinite(+s.yl)) pos=100-(+s.yl);
  if(pos==null||!Number.isFinite(pos)) return null;
  return Math.max(0,Math.min(100,pos));
}
function fmFail(img){const m=img.closest('.fmkr');if(m)m.classList.add('nologo');img.remove();}
function fieldMarkerHTML(g,homeBall,awayBall,pos){
  const [A,H]=g.teams;
  const dir=homeBall?'dl':awayBall?'dr':'';
  const t=homeBall?H:awayBall?A:null;
  const col=t&&/^#[0-9a-f]{6}$/i.test(t.color||'')?t.color:'#fb923c';
  const rz=isRedZoneGame(g);
  const lp=Math.max(3,Math.min(97,pos)).toFixed(1);
  const logo=t&&t.logo?'<img src="'+esc(t.logo)+'" alt="" loading="lazy" onerror="fmFail(this)">':'';
  return '<span class="fmkr'+(dir?' '+dir:'')+(rz?' rz':'')+(logo?'':' nologo')+'" style="left:'+lp+'%;--fmc:'+col+'" aria-hidden="true">'+(dir?'<i class="fm-arr"></i>':'')+'<span class="fm-puck">'+logo+'</span></span>';
}
function tugFail(img){const m=img.closest('.tug-puck');if(m)m.classList.add('nologo');img.remove();}
function segFail(img){const m=img.closest('.seg-mk');if(m)m.classList.add('nologo');img.remove();}
function winTugHTML(g,wp){
  const [A,H]=g.teams;
  const bc=wpBarColors(A,H);
  const pa=Math.max(0,Math.min(100,wp[0]));
  const lp=Math.max(5,Math.min(95,pa)).toFixed(1);
  const ra=Math.max(0,Math.min(100,Math.round(wp[0]))), rh=100-ra;
  const dir=ra>rh?'dl':rh>ra?'dr':'';
  const lead=ra>rh?A:(rh>ra?H:null);
  const col=lead&&/^#[0-9a-f]{6}$/i.test(lead.color||'')?lead.color:'#e2e8f0';
  const logo=lead&&lead.logo?'<img src="'+esc(lead.logo)+'" alt="" loading="lazy" onerror="tugFail(this)">':'';
  const puck='<span class="tug-puck'+(dir?' '+dir:'')+(logo?'':' nologo')+'" style="left:'+lp+'%;--tgc:'+col+'" aria-hidden="true">'+(dir?'<span class="tug-arr"></span>':'')+'<span class="tug-disc">'+logo+'</span></span>';
  return '<div class="hudrow"><span class="hudtag">WIN %</span><div class="tugwrap"><div class="tug"><i style="width:'+pa.toFixed(1)+'%;background:'+bc[0]+'"></i><i style="width:'+(100-pa).toFixed(1)+'%;background:'+bc[1]+'"></i>'+puck+'</div>'
    +'<div class="pct"><span style="color:'+oddsTeamColor(A.color)+'">'+esc(A.name)+' '+ra+'%</span><span style="color:'+oddsTeamColor(H.color)+'">'+rh+'% '+esc(H.name)+'</span></div></div></div>';
}
function nbaHudHTML(g){
  if(!g.period) return '';
  let out=''; // v2.2: bottom CLOCK row removed from live NBA cards (top-right LIVE pill is the only clock)
  // Real scoring run ONLY from live score-delta tracker (laRun) or explicit ESPN play text
  let runHTML='';
  const r=laRun(g.id,'nba');
  if(r&&g.teams[r.team]){
    runHTML='<span class="hud-run">🔥 '+esc(g.teams[r.team].name)+' '+r.pts+'-0 RUN ▶</span>';
  }else{
    const txt=String(g.sit?.play||'')+' '+String(g.sit?.dd||'');
    const rm=/\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s+run\b/i.exec(txt);
    if(rm){
      const before=txt.slice(0,rm.index), after=txt.slice(rm.index+rm[0].length);
      let tm='';
      for(const t of g.teams){
        const names=[t.name,t.nick,t.loc,t.full].map(x=>String(x||'').trim()).filter(Boolean);
        if(names.some(n=>{const re=new RegExp('\\b'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i');return re.test(before)||re.test(after);})){ tm=String(t.name).toUpperCase(); break; }
      }
      runHTML='<span class="hud-run">🔥 '+(tm?esc(tm)+' ':'')+rm[1]+'-'+rm[2]+' RUN ▶</span>';
    }
  }
  if(runHTML) out+='<div class="hudrow hudsub"><span class="hudtag">RUN</span>'+runHTML+'</div>';
  return out;
}
function mlbHudHTML(g){
  const s=g.sit, d=String(g.detail||'');
  const hasSit=s&&(s.on1||s.on2||s.on3||Number.isFinite(+s.balls)||Number.isFinite(+s.strikes)||Number.isFinite(+s.outs));
  const halfM=/\b(top|bot(?:tom)?|mid|end)\b/i.exec(d);
  if(!hasSit&&!halfM) return '';
  const o1=!!s?.on1, o2=!!s?.on2, o3=!!s?.on3;
  const base=(x,y,on)=>'<rect x="'+(x-6.5)+'" y="'+(y-6.5)+'" width="13" height="13" rx="1.8" transform="rotate(45 '+x+' '+y+')" class="mb-b'+(on?' on':'')+'"/>';
  const dia='<svg class="mb-dia" viewBox="0 0 64 64" aria-hidden="true">'
    +'<path d="M32 13 L51 32 L32 51 L13 32 Z" fill="rgba(16,185,129,.12)" stroke="rgba(148,163,184,.38)" stroke-width="1.5"/>'
    +base(32,13,o2)+base(13,32,o3)+base(51,32,o1)
    +'<polygon points="32,46 37,50 35,55 29,55 27,50" fill="rgba(226,232,240,.65)" stroke="#94a3b8" stroke-width="1"/>'
    +'</svg>';
  const dots=(n,max,cls)=>{
    let h='<span class="mb-dots '+cls+'">';
    for(let i=0;i<max;i++) h+='<b'+(i<n?' class="on"':'')+'></b>';
    return h+'</span>';
  };
  const bN=s&&s.balls!=null&&s.balls!==''&&Number.isFinite(+s.balls)?Math.max(0,Math.min(3,+s.balls)):null;
  const sN=s&&s.strikes!=null&&s.strikes!==''&&Number.isFinite(+s.strikes)?Math.max(0,Math.min(2,+s.strikes)):null;
  const oN=s&&s.outs!=null&&s.outs!==''&&Number.isFinite(+s.outs)?Math.max(0,Math.min(2,+s.outs)):null;
  const cnt=(bN!=null||sN!=null||oN!=null)?'<div class="mb-cnt">'
    +(bN!=null?'<span class="k">B</span>'+dots(bN,3,'b'):'')
    +(sN!=null?'<span class="k">S</span>'+dots(sN,2,'s'):'')
    +(oN!=null?'<span class="k">O</span>'+dots(oN,2,'o'):'')
    +'</div>':'';
  const [A,H]=g.teams;
  let bat='';
  if(halfM){
    const h0=halfM[1].toLowerCase();
    const isTop=h0==='top', isBot=h0.startsWith('bot');
    const bt=isTop?A:(isBot?H:null);
    const tri=isTop?'▲ ':(isBot?'▼ ':'');
    const lg=bt&&bt.logo?'<img src="'+esc(bt.logo)+'" alt="" loading="lazy" onerror="this.remove()">':'';
    bat='<div class="mb-bat">'+lg+'<div class="t"><span>'+tri+esc(d)+'</span>'+(bt?'<small>'+esc(bt.name)+' at bat</small>':'')+'</div></div>';
  }
  let inn='';
  const ip=+g.period||0;
  if(ip>0){
    const tot=Math.max(9,ip);
    const hm=/\b(top|bot(?:tom)?|mid|end)\b/i.exec(d);
    const halfDone=hm&&/^(mid|end)/i.test(hm[1]);
    let cells='';
    for(let i=1;i<=tot;i++) cells+='<i class="'+(i<ip?'done':(i===ip?(halfDone?'done':'cur'):''))+'"></i>';
    inn='<div class="hudrow mb-inn"><span class="hudtag">INN</span><div class="mb-innb" style="--n:'+tot+'">'+cells+'</div><span class="hudclk">'+esc(d||('Inn '+ip))+'</span></div>';
  }
  return '<div class="hudrow hudmlb">'+dia+cnt+bat+'</div>'+inn;
}
function nhlHudHTML(g){
  const per=+g.period||0; if(!per) return '';
  const isSO=laIsSO(g);
  const tot=isSO?4:Math.max(3,per);
  const dur=per>3?300:1200;
  const rem=clockSecs(g.clock);
  const frac=isSO?1:(rem==null?0.5:Math.max(0,Math.min(1,1-rem/dur)));
  const [A,H]=g.teams;
  const sa=parseFloat(A.score)||0, sh=parseFloat(H.score)||0;
  const lead=sa>sh?A:(sh>sa?H:null);
  const col=lead&&/^#[0-9a-f]{6}$/i.test(lead.color||'')?lead.color:'#38bdf8';
  const logo=lead&&lead.logo?'<img src="'+esc(lead.logo)+'" alt="" loading="lazy" onerror="segFail(this)">':'';
  const mk='<span class="seg-mk ice'+(logo?'':' nologo')+'" style="left:'+Math.max(6,Math.min(94,frac*100)).toFixed(1)+'%;--sgc:'+col+'" aria-hidden="true">'+logo+'</span>';
  let labs='', bars='';
  for(let i=1;i<=tot;i++){
    const lb=i<=3?'P'+i:(isSO&&i===4?'SO':(i===4?'OT':(i-3)+'OT'));
    labs+='<span'+(i===per?' class="on"':'')+'>'+lb+'</span>';
    const w=i<per?100:(i===per?+(frac*100).toFixed(1):0);
    bars+='<div class="s"><div class="f nhl" style="width:'+w+'%"></div>'+(i===per?mk:'')+'</div>';
  }
  const perLbl=isSO?'SO':(per<=3?'P'+per:(per===4?'OT':(per-3)+'OT'));
  const clk=[g.clock,perLbl].filter(Boolean).join(' · ');
  let out='<div class="hudrow hudseg"><span class="hudtag">ICE</span><div class="seg"><div class="labs">'+labs+'</div><div class="bars">'+bars+'</div></div><span class="hudclk">'+esc(clk)+'</span></div>';
  // Real Power Play / Empty Net ONLY from ESPN situation or status text
  const txt=String(g.sit?.play||'')+' '+String(g.detail||'')+' '+String(g.sit?.dd||'');
  const isPP=!!g.sit?.pp || (/power[ -]?play|\bPP\b|advantage/i.test(txt) && !/power play goal|\bPPG\b/i.test(String(g.sit?.play||'')));
  const isEN=per>=3 && /empty net|pulled/i.test(txt);
  const pills=[];
  if(isPP){
    let pt='';
    if(g.sit?.ppId){ const f=g.teams.find(t=>String(t.tid)===String(g.sit.ppId)); if(f) pt=f.name; }
    if(!pt){ const m=/([A-Z]{2,4})\s+(?:on the\s+)?power[ -]?play/i.exec(txt); if(m){ const ab=g.teams.map(t=>String(t.name||'').toUpperCase()); if(ab.includes(m[1].toUpperCase())) pt=m[1].toUpperCase(); } }
    pills.push('<span class="hud-pp">⚡ '+(pt?esc(pt)+' ':'')+'POWER PLAY'+(g.sit?.ppClock?' · '+esc(g.sit.ppClock):'')+'</span>');
  }
  if(isEN) pills.push('<span class="hud-en">🥅 EMPTY NET</span>');
  if(pills.length) out+='<div class="hudrow hudsub"><span class="hudtag">ALERT</span>'+pills.join('')+'</div>';
  return out;
}
function ufcHudHTML(g){
  if(g.state!=='in') return '';
  const per=+g.period||0; if(!per) return '';
  const lt=ufcCardType(g);
  const tot=Math.max(per, g.rounds>=5?5:(g.rounds===3?3:(lt==='champ'||lt==='main'?5:3)));
  const secs=clockSecs(g.clock);
  // ESPN MMA clock counts down from 5:00 (300s) — bar shows time remaining in the round
  const left=secs==null?50:Math.max(0,Math.min(100,(Math.min(300,secs)/300)*100));
  const clap=secs!=null && secs<=10;
  const champR=tot>=5 && per>=4;
  let oct='';
  for(let i=1;i<=tot;i++){
    const cr=tot>=5 && i>=4?' cr':'';
    if(i<per) oct+='<div class="o done'+cr+'"><span>R'+i+' ✓</span></div>';
    else if(i===per) oct+='<div class="o cur'+cr+'"><span>R'+i+'</span></div>';
    else oct+='<div class="o'+cr+'"><span>R'+i+'</span></div>';
  }
  const clk=g.clock?esc(g.clock):'—';
  return '<div class="hudt hud-ufc'+(champR?' hud-cr':'')+(clap?' hud-clap':'')+'" aria-label="Round progress"><i class="uf-cage" aria-hidden="true"></i>'
    +'<div class="hudrow ufh-top"><span class="ufh-rd">ROUND '+per+'<small>/'+tot+'</small></span>'+(champR?'<span class="ufh-cr">🏆 CHAMPIONSHIP ROUNDS</span>':'<span class="ufh-cr bout">OCTAGON</span>')+(clap?'<span class="ufh-clap">🔔 10-SEC</span>':'')+'</div>'
    +'<div class="hudrow"><div class="oct">'+oct+'</div></div>'
    +'<div class="hudrow ufh-clkrow"><span class="ufh-clk">'+clk+'<small> left</small></span><div class="ufh-bar" role="progressbar" aria-label="Round clock"><i style="width:'+left.toFixed(1)+'%"></i></div><span class="ufh-tot">5:00</span></div></div>';
}
function ufSubFxHTML(g){
  return '<i class="uf-subfx" aria-hidden="true"><i class="uf-subwave"></i><i class="uf-subshock"></i><b class="uf-subbadge">🔒 SUBMISSION</b></i>';
}
function hudDupCls(g){
  if(g.state!=='in'||!['nba','mlb','nhl'].includes(sport)) return '';
  const hud=hudTrayHTML(g,rtWP(g)); if(!hud) return '';
  if(sport==='mlb') return hud.includes('hudmlb')?' hud-dup':'';
  if(sport==='nba') return hud.includes('hud-run')?' hud-dup':'';
  if(sport==='nhl'){ const t=String(liveSitLine(g)); return (hud.includes('hud-pp')&&/power[ -]?play|\bPP\b/i.test(t))||(hud.includes('hud-en')&&/empty net|pulled/i.test(t))?' hud-dup':''; }
  return '';
}
function hudDDInfo(g){
  const dd=String(g.sit?.dd||g.sit?.ddLong||'').replace(/\s+/g,' ').trim();
  if(!dd) return null;
  const m=/^\s*(1st|2nd|3rd|4th)\b/i.exec(dd);
  const dm=/&\s*(\d{1,2})\b/.exec(dd);
  const goal=/goal/i.test(dd);
  const short=dd.replace(/\s+(at|on)\s+.*$/i,'').trim();
  return {txt:short||dd, down:m?m[1].toLowerCase():'', dist:dm?+dm[1]:null, goal};
}
function hudDDPillHTML(g){
  const d=hudDDInfo(g); if(!d) return '';
  return '<span class="hud-dd'+(d.down?' d-'+d.down:'')+'">'+esc(d.txt)+'</span>';
}
function hudFirstDownHTML(g,homeBall,awayBall,pos){
  if(!homeBall&&!awayBall) return '';
  const d=hudDDInfo(g); if(!d||(d.dist==null&&!d.goal)) return '';
  let fd;
  if(d.goal) fd=homeBall?0:100;
  else {
    const yl=Number(g.sit?.yl);
    const toGoal=(Number.isFinite(yl)&&yl>0)?yl:null;
    fd=homeBall?pos-d.dist:pos+d.dist;
    if(toGoal!=null&&d.dist>=toGoal) fd=homeBall?0:100;
  }
  if(!Number.isFinite(fd)) return '';
  fd=Math.max(0.5,Math.min(99.5,fd));
  return '<span class="fdl" style="left:'+fd.toFixed(1)+'%" aria-hidden="true"></span>';
}
function hudTrayHTML(g,wp){
  if(g.state!=='in') return '';
  let h='';
  // v2.3: Legacy grey .hudfield removed for NFL/CFB (single green __v3TurfHTML is the sole field tracker). NBA/MLB/NHL HUDs kept.
  if(sport==='nba'){
    // SD-100: the hardwood .v3-court tracker replaces the legacy NBA RUN row (no duplicate run/momentum bar).
    if(!(typeof window.__v3CourtHTML==='function'&&window.__v3CourtHTML(g,g._laSport||sport))) h+=nbaHudHTML(g);
  }else if(sport==='mlb'){
    h+=mlbHudHTML(g);
  }else if(sport==='nhl'){
    h+=nhlHudHTML(g);
  }
  if(!h) return '';
  const sp=g._laSport||sport;
  const hc=['hudt'];
  if(sp==='nfl'||sp==='cfb'){ hc.push('hud-fb','hud-'+sp); if(isRedZoneGame(g)) hc.push('hud-rz'); }
  else if(sp==='nba'){ hc.push('hud-nba'); if(isCrunchGame(g)) hc.push('hud-clutch'); }
  else if(sp==='nhl'){ hc.push('hud-nhl'); if(h.includes('hud-pp')) hc.push('hud-ppx'); if(laPP53(g)) hc.push('hud-pp53x'); if(h.includes('hud-en')) hc.push('hud-enx'); }
  else if(sp==='mlb'){ hc.push('hud-mlb'); }
  return '<div class="'+hc.join(' ')+'" aria-label="Live game tracker">'+h+'</div>';
}
function enrichmentTagsHTML(g, sp) {
  const pills = [];
  if (g.series) pills.push('<span class="enr-pill ser">🏆 ' + esc(g.series) + '</span>');
  if (g.neutral) pills.push('<span class="enr-pill">NEUTRAL</span>');
  else if (g.confComp && (sp === 'cfb' || sp === 'nfl')) pills.push('<span class="enr-pill">CONF</span>');
  let prob = '';
  if (g.state === 'pre') {
    const ps = (g.probables || []).map((p, i) => p && p.name ? (g.teams[i].name + ': ' + p.name + (p.stat ? ' (' + p.stat + ')' : '')) : '').filter(Boolean);
    if (ps.length) prob = '<div class="enr-prob">' + (sp === 'nhl' ? '🥅 ' : '⚾ ') + esc(ps.join(' · ')) + '</div>';
    else {
      const aH = g.teams[0]?.road, hH = g.teams[1]?.home;
      if (aH && hH) prob = '<div class="enr-prob">Road ' + esc(aH) + ' · Home ' + esc(hH) + '</div>';
    }
  }
  return (pills.length ? '<div class="enr-tags">' + pills.join('') + '</div>' : '') + prob;
}
function finalSummaryStyleAHTML(g, sp) {
  if (!FEATURES.styleASummaries || g.state !== 'post') return '';
  const a = g.teams[0], h = g.teams[1];
  const sa = parseFloat(a?.score), sh = parseFloat(h?.score);
  const diff = (Number.isFinite(sa) && Number.isFinite(sh)) ? Math.abs(sa - sh) : null;
  const winIdx = h?.winner ? 1 : (a?.winner ? 0 : (sh > sa ? 1 : 0));
  const winTeam = g.teams[winIdx] || a;
  let badge = '📊 FINAL', bCls = '', stat = '';
  const det = String(g.detail || g.stDetail || '').toUpperCase();

  if (sp === 'ufc') {
    const fd = (g.fightDetails || []).join(' ');
    if (/KO|TKO/i.test(fd)) { badge = '💥 ' + (g.period ? 'R' + g.period + ' ' : '') + 'KO/TKO'; bCls = 'ko'; }
    else if (/SUB/i.test(fd)) { badge = '🥋 ' + (g.period ? 'R' + g.period + ' ' : '') + 'SUB'; bCls = 'hot'; }
    else { badge = '⚖️ DECISION'; }
    stat = winTeam.full + (g.clock ? ' · ' + g.clock : '');
  } else {
    if ((sa === 0 || sh === 0) && (sa > 0 || sh > 0)) { badge = '🧱 SHUTOUT'; bCls = 'shutout'; }
    else if (/OT|SO|F\/\d+/.test(det)) { badge = '🔥 ' + (det.includes('SO') ? 'SHOOTOUT' : 'OT'); bCls = 'hot'; }
    else if (diff !== null && ((sp === 'nhl' || sp === 'mlb') ? diff <= 1 : (sp === 'nfl' || sp === 'cfb') ? diff <= 3 : diff <= 4)) { badge = '⚡ THRILLER'; bCls = 'hot'; }
    else if (diff !== null && ((sp === 'nba') ? diff >= 20 : (sp === 'nfl' || sp === 'cfb') ? diff >= 17 : diff >= 4)) { badge = '💨 BLOWOUT'; }

    // Key stat from ESPN leaders or teamStats or headline (0 extra API calls)
    const wLeads = (g.leaders && g.leaders[winIdx]) || [];
    const topL = wLeads[0];
    if (topL && topL.who) {
      stat = topL.who + ' ' + topL.val + (topL.cat ? ' ' + topL.cat : '');
      if (wLeads[1] && wLeads[1].who === topL.who) stat += ', ' + wLeads[1].val + ' ' + wLeads[1].cat;
    } else if (g.headline) {
      stat = g.headline;
    } else {
      const ts = (g.teamStats && g.teamStats[winIdx]) || {};
      const fg = ts.fieldGoalPct || ts.savePct || ts.hits;
      if (fg) stat = winTeam.name + ' ' + fg + (ts.savePct ? ' SV%' : ts.fieldGoalPct ? '% FG' : ' H');
      else stat = winTeam.name + ' wins ' + (winIdx === 1 ? sh + '–' + sa : sa + '–' + sh);
    }
  }
  return '<div class="fs-line"><span class="fs-badge ' + bCls + '">' + esc(badge) + '</span><span class="fs-stat">' + esc(stat) + '</span></div>';
}
function marketPulseHTML(g, sp) {
  if (!FEATURES.marketPulse) return '';
  const cardSp = sp || g._laSport || sport;
  if (g.state === 'in' && typeof carryClosingLines === 'function') carryClosingLines([g], cardSp);
  const a = g.teams[0], h = g.teams[1];
  const hasOdds = g.spread || g.total || a?.ml || h?.ml || g.poly;
  if (!hasOdds) return '';
  if (typeof klOddsEmpty5050 === 'function' && klOddsEmpty5050(g)) return '';

  const rep = typeof window.__v3VegasReport === 'function' ? window.__v3VegasReport(g, cardSp) : null;

  // Compact single-row Vegas Recap strip on finished games (when odds were posted)
  if (g.state === 'post') {
    if (!rep || !rep.verdict) return '';
    const bits = [];
    if (rep.spread) bits.push('<span class="v3-vgf-item ' + rep.spread.cls + '"><b>' + esc(rep.spread.label) + '</b> ' + esc(rep.spread.short) + '</span>');
    if (rep.total) bits.push('<span class="v3-vgf-item ' + rep.total.cls + '"><b>' + esc(rep.total.label) + '</b> ' + esc(rep.total.short) + '</span>');
    return '<div class="v3-vg-final ' + rep.verdict.cls + '"><span class="v3-vgf-bits">' + bits.join('') + '</span></div>';
  }

  // Parse implied probabilities from Polymarket or Moneyline
  let pA = null, pH = null, src = 'Vegas ML';
  if (g.poly) {
    const ms = [...String(g.poly).matchAll(/(\d+)%/g)].map(m => +m[1]);
    if (ms.length >= 2) { pA = Math.max(0, Math.min(100, ms[0])); pH = 100 - pA; src = 'Market'; }
  }
  if (pA == null && a?.ml && h?.ml) {
    const mlToP = v => { const n = parseFloat(v); if (!Number.isFinite(n) || n === 0) return null; return n < 0 ? (-n) / (-n + 100) : 100 / (n + 100); };
    const pa0 = mlToP(a.ml), ph0 = mlToP(h.ml);
    if (pa0 && ph0) { const tot = pa0 + ph0; pA = Math.round((pa0 / tot) * 100); pH = 100 - pA; }
  }

  // SD-103: richer bar colors; lifts very dark team colors and separates similar pairs.
  const [colA, colH] = typeof wpBarColors === 'function' ? wpBarColors(a || {}, h || {}) : [oddsBarColor(a?.color).hex, oddsBarColor(h?.color).hex];
  const verdictHTML = '<span class="mp-src">' + src + '</span>'; // v2.1.1: Vegas-verdict badge (ON PAR etc.) removed

  let bar = '';
  if (pA != null && pH != null) {
    bar = '<div class="mp-bar-hdr"><span>' + esc(a.name) + ' ' + pA + '%</span>' + verdictHTML + '<span>' + pH + '% ' + esc(h.name) + '</span></div>'
      + '<div class="mp-bar" style="--split:' + pA + '%"><div class="mp-seg" style="width:' + pA + '%;background:' + colA + '"></div><div class="mp-seg" style="width:' + pH + '%;background:' + colH + '"></div><i class="mp-tick" aria-hidden="true"></i></div>';
  } else if (g.state === 'in' && rep && rep.verdict) {
    bar = '<div class="mp-bar-hdr"><span>Vegas Line Check</span>' + verdictHTML + '</div>';
  }

  // Subtle line-movement arrows from g.lm
  const mv = (o, c) => {
    const a0 = parseFloat(o), b0 = parseFloat(c);
    if (!Number.isFinite(a0) || !Number.isFinite(b0) || Math.abs(b0 - a0) < 0.4) return '';
    return b0 > a0 ? '<span class="mp-mv up">↑</span>' : '<span class="mp-mv dn">↓</span>';
  };
  const spMv = mv(g.lm?.ho, g.lm?.hc) || mv(g.lm?.ao, g.lm?.ac);
  const totMv = mv(g.lm?.to, g.lm?.tc);
  const mlHTML = (a?.ml || h?.ml)
    ? ((a.ml ? '<span class="ml-side">' + esc(a.name) + ' <b>' + esc(a.ml) + '</b></span>' : '')
      + (a.ml && h.ml ? '<span class="ml-sep" aria-hidden="true">·</span>' : '')
      + (h.ml ? '<span class="ml-side">' + esc(h.name) + ' <b>' + esc(h.ml) + '</b></span>' : ''))
    : '';

  const chip = (label, val, liveTrack, extraCls) => {
    if (!val) return '';
    const cls = (liveTrack ? (' vg-' + liveTrack.cls) : '') + (extraCls ? (' ' + extraCls) : '');
    const sub = liveTrack ? '<em class="v3-vg-sub ' + liveTrack.cls + '">' + esc(liveTrack.short) + '</em>' : '';
    return '<div class="mp-chip' + cls + '"' + (liveTrack ? ' title="' + esc(liveTrack.detail) + '"' : '') + '>'
      + '<small>' + label + '</small><span>' + val + '</span>' + sub + '</div>';
  };

  const spreadVal = g.state === 'in' && rep ? (rep.spread?.label || g.spread || '') : (g.spread || '');
  const chips = chip('Spread', spreadVal ? (esc(spreadVal) + spMv) : '', g.state === 'in' && rep ? rep.spread : null, 'mp-sp')
    + chip('Total O/U', g.total ? (esc(String(g.total)) + totMv) : '', g.state === 'in' && rep ? rep.total : null, 'mp-ou')
    + chip('Moneyline', mlHTML, null, 'mp-ml');
  if (!bar && !chips) return '';
  return '<div class="mp-wrap' + (g.state === 'in' && rep ? ' v3-vg-live' : '') + '">' + bar
    + (chips ? '<div class="mp-chips">' + chips + '</div>' : '')
    + '</div>';
}
function klVibrantTeamHex(t){
  const pick=c=>{ const h=rtHex(c).replace('#',''); if(h.length!==6) return {hex:'#38bdf8',lum:0.3}; const ch=i=>{const v=parseInt(h.slice(i,i+2),16)/255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}; return {hex:'#'+h,lum:0.2126*ch(0)+0.7152*ch(2)+0.0722*ch(4)}; };
  const p=pick(t&&t.color);
  if(p.lum>=0.014 && p.lum<=0.78) return p.hex;
  if(t&&t.alt){ const a=pick(t.alt); if(a.lum>=0.06 && a.lum<=0.86) return a.hex; }
  return p.lum>0.78 ? '#94a3b8' : '#64748b';
}
function klColorState(g, sp){
  const empty={state:'',wpA:null,wpH:null,hasOdds:false};
  if(!FEATURES.colorMixB||!g||g.state==='post'||!Array.isArray(g.teams)||g.teams.length<2) return empty;
  const s=sp||g._laSport||sport;
  if(s==='ufc'||s==='boxing'||s==='racing'||s==='pga') return empty;
  let info=null;
  try{ info=typeof rtWPInfo==='function'?rtWPInfo(g,s):null; }catch{}
  if(!info||!Array.isArray(info.wp)||info.wp.length<2||info.src==='none') return empty;
  const wpA=Math.max(1,Math.min(99,Math.round(info.wp[0]))), wpH=100-wpA;
  const hi=Math.max(wpA,wpH);
  let state='';
  if(g.state==='in'){
    let dog=-1;
    try{ dog=typeof upsetDogIndex==='function'?upsetDogIndex(g,s):-1; }catch{}
    const sa=parseFloat(g.teams[0].score), sh=parseFloat(g.teams[1].score);
    const dogLeads=dog>=0&&Number.isFinite(sa)&&Number.isFinite(sh)&&(dog===0?sa>sh:sh>sa);
    const dogFavNow=dog>=0&&(dog===0?wpA>=54:wpH>=54);
    if(dogLeads||dogFavNow){
      state='upset';
    }else if(hi>=85){
      state='heavy';
    }else{
      let crunch=false, rz=false;
      try{ crunch=typeof isCrunchGame==='function'&&isCrunchGame(g,s); }catch{}
      try{ rz=typeof isRedZoneGame==='function'&&isRedZoneGame(g); }catch{}
      if(hi<=68||crunch||rz) state='close';
    }
  }else if(g.state==='pre'){
    if(hi>=76) state='heavy';
    else if(hi<=58) state='close';
  }
  return {state,wpA,wpH,hasOdds:true};
}
if(typeof registerFeature==='function') registerFeature('colorMixB',{classify:klColorState});

// === card ===
function card(g){
  const cardSp=g._laSport||sport;
  if(cardSp==='ufc') return ufcCard(g);
  const hasFav=g.teams.some(t=>isFav(t.name));
  const fl=flashInfo(g);
  const [A,H]=g.teams, ca=klVibrantTeamHex(A), ch=klVibrantTeamHex(H);
  const accentColor=rtAccent(g);
  const bg='linear-gradient(180deg,#10182b 0%,#080d18 100%)';
  const klSt=klColorState(g,cardSp);
  const favored=g.state==='pre'&&g.spread?(g.spread.toUpperCase().includes(g.teams[0].name)?g.teams[0]:g.teams[1]):null;
  const kh=kalshiHref(g);
  const laD=laDecor(g);
  const laSlamEv=laEvent(g.id), laSlamCard=!!(laSlamEv&&g.state==='in'&&laIsSlam(g._laSport||sport,laSlamEv.d,g));
  const rows=g.teams.map((t,i)=>{
    const lost=rtLost(g,i);
    const rowCol=klVibrantTeamHex(t);
    const logo=t.logo?'<img class="rt-logo" src="'+esc(espnImg(t.logo,g.state==='post'?96:116))+'" alt="" loading="lazy" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'">':'<span class="rt-ab" style="background:'+rowCol+'" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'">'+esc(t.name)+'</span>';
    const poss=g.state==='in'&&g.sit?.possId&&String(g.sit.possId)===String(t.tid)&&(cardSp==='nfl'||cardSp==='cfb')?'<span class="rt-poss" title="Possession">🏈</span>':'';
    const tos=fbTimeoutsHTML(g,i);
    const laT=laTheme(g), laEv=laEvent(g.id);
    const laSA=parseFloat(g.teams[0].score)||0, laSH=parseFloat(g.teams[1].score)||0;
    const laTrail=laT==='blow' && ((i===0&&laSA<laSH)||(i===1&&laSH<laSA));
    const laLead=laT==='blow' && ((i===0&&laSA>laSH)||(i===1&&laSH>laSA));
    const laPop=laEv&&laEv.i===i&&g.state==='in';
    const laHatRow=!!(laD.hat&&laD.hatI===i&&g.state==='in');
    let right='';
    if(g.state==='pre'){
      const isF=favored&&t.name===favored.name;

      // SD-103: team-row ML pills removed (duplicate of the MONEYLINE box in the odds strip below); keep line-move arrows.
      const pm=pctMove(g,i);
      right=pm?'<span class="rt-ml">'+pm+'</span>':'';
    }else{
      const flash=fl&&fl.ch[i]&&g.state==='in';
      right=(laLead?'<span class="la-margin">+'+Math.abs(laSA-laSH)+'</span>':'')+(laHatRow?'<b class="la-plus la-plus-hat">🎩 HAT TRICK</b>':'')+(laPop&&laIsSlam(g._laSport||sport,laEv.d,g)?'<b class="la-plus la-plus-slam">GRAND SLAM</b>':!laHatRow&&laPop&&laTagText(g._laSport||sport,laEv.d)?'<b class="la-plus'+laPlusKind(g._laSport||sport)+'">'+esc(laTagText(g._laSport||sport,laEv.d))+'</b>':'')+'<span class="score rt-score'+(flash?' score-flash score-red':'')+(laPop?' la-pop':'')+'" data-open="'+esc(g.id)+'"'+(laPop?' style="--popc:'+laPopColor(t.color)+';--v22-fd:-'+Math.max(0,Date.now()-laEv.at)+'ms'+'"':(flash?' style="animation-delay:-'+fl.el+'ms"':''))+'>'+laScoreSwapHTML(laPop,laPop?laEv.d:0,t.score)+'</span>';
    }
    const laSide=(laLead?'<i class="la-accent" aria-hidden="true"></i>':'')+(/(^| )la-run( |$)/.test(laD.cls)&&laD.rteam===i?'<i class="la-accent la-accent-run" aria-hidden="true"></i>':'')+(/la-pp/.test(laD.cls)&&laD.pp===i?'<i class="la-poss la-poss-pp" aria-hidden="true"></i>':'')+(/la-(rz|run|en|buzzer|2min)/.test(laD.cls)&&laD.poss===i?'<i class="la-poss" aria-hidden="true"></i>':'');
    const isLeadRow=g.state!=='pre'&&!lost&&laSA!==laSH&&((i===0&&laSA>laSH)||(i===1&&laSH>laSA));
    return '<div class="rt-row'+(lost?' dim':'')+(isLeadRow?' kl-lead':'')+(laTrail?' la-trail':'')+'" style="--rc:'+rowCol+'">'+laSide+'<button class="star '+(isFav(t.name)?'on':'')+'" data-fav="'+esc(t.name)+'" aria-label="Favorite '+esc(t.name)+'">'+(isFav(t.name)?'★':'☆')+'</button>'+logo+'<span class="rt-name"><span class="team-hit" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'" style="cursor:pointer"><b class="kl-tm-code">'+esc(t.name)+'</b>'+(t.record?' <small>'+esc(t.record)+'</small>':'')+'</span>'+poss+tos+'</span>'+right+'</div>';
  }).join('');
  const wp=rtWP(g);
  const wpi=g.state==='post'?null:rtWPInfo(g);
  // One win-chance bar per card: Market Pulse wins when it renders a probability bar; otherwise keep the older rtWPBarHTML bar.
  const mpHTML=marketPulseHTML(g,cardSp);
  const wpHTML=mpHTML.includes('class="mp-bar"')?'':rtWPBarHTML(g,wpi);
  const sitLine=liveSitLine(g);
  const hot=hotLabel(g);
  const upset=upsetLabel(g,cardSp);
  const el=rtElapsed(g);
  const ou=g.total?'O/U '+g.total:'';
  const line=g.state==='pre'?[g.spread,ou].filter(Boolean).join(' · '):'';
  // indoor football: weather text already ends with 🏟️; if there's no forecast (e.g. >7 days out) still show the indoor icon
  const wxTxt=g.weather||(g.indoor?'🏟️':'');
  const wxTop=(!indoorSport(cardSp)&&wxTxt)?'<span class="rt-wx"> · '+esc(wxTxt)+'</span>':'';
  const ps='';
  // odds line only when there is no parlay strip (the strip already shows spread/total); no Details link
  const meta=(!ps&&line)?'<div class="meta" style="flex-wrap:nowrap;overflow:hidden;gap:6px"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+line.split(' · ').map(x=>/^O\/U\s/i.test(x)?'<span class="od-tot">O/U</span> <span class="od-totn">'+esc(x.replace(/^O\/U\s*/i,''))+'</span>':oddsLegHTML(g,x)).join('<span class="od-sep"> · </span>')+(g.state==='pre'?spreadMove(g):'')+'</span></div>':'';
  const fbSp=fbSpecialState(g);
  const fbBrk=fbBreakInfo(g);
  const fbImp=fbImpactState(g);
  const sw=g.state==='in'?computeSweatIndex(g,cardSp):0;
  const wOn=!!watchedGames[cardSp+':'+String(g.id)];
  const wBtn=g.state!=='post'?'<button type="button" class="watch-btn'+(wOn?' on':'')+'" data-watch-game="'+esc(g.id)+'" data-watch-sp="'+esc(cardSp)+'" aria-pressed="'+wOn+'" title="'+(wOn?'Alerts ON (tap to mute)':'Crunch-time / Red Zone alerts')+'">🔔</button>':'';
  const momentBanner=(typeof window.__v3MomentStripHTML==='function')?window.__v3MomentStripHTML(g,cardSp,{hot,upset,fbSp,fbBrk,fbImp,laD,sw}):'';
  const swPill=smartTabRowHTML(smartStatePills(g,cardSp,sw,hot,upset,laD,momentBanner));
  const jumboHTML=(typeof window.__v3JumboHTML==='function')?window.__v3JumboHTML(g,cardSp):'';
  const turfHTML=(g.state==='in'&&(cardSp==='nfl'||cardSp==='cfb')&&typeof window.__v3TurfHTML==='function')?window.__v3TurfHTML(g,cardSp):'';
  const hasMarketBar=mpHTML.includes('class="mp-bar"');
  const courtHTML=(g.state==='in'&&!(cardSp==='nba'&&hasMarketBar)&&typeof window.__v3CourtHTML==='function')?window.__v3CourtHTML(g,cardSp):'';
  const sparkHTML=(g.state==='in'&&typeof window.__v3SparklineHTML==='function')?window.__v3SparklineHTML(g,cardSp):'';
  const saN=parseFloat(A.score)||0, shN=parseFloat(H.score)||0;
  const leadAttr=g.state==='in'?(saN>shN?' data-lead="a"':shN>saN?' data-lead="h"':' data-lead="t"'):'';
  const impBanner=!momentBanner&&fbImp?'<div class="fb-impact-banner '+fbImp.kind+'"><span>'+esc(fbImp.label)+'</span>'+(fbImp.detail?'<small>'+esc(fbImp.detail.slice(0,56))+'</small>':'')+'</div>':'';
  // Keep top-right header crisp & uncluttered: Sweat + TV channel + Bell + Live Clock (big moments live in the dedicated colorful Moment Strip!)
  const topRight=(momentBanner?'':(hot?'<span class="hot-pill">'+hot+'</span>':'')+(upset&&laTheme(g)!=='upset'?'<span class="upset-pill">'+upset+'</span>':'')+laD.pills)+tvPill(g)+wBtn+rtBadge(g);
  const cls=g.state==='in'?' live':g.state==='post'?' final':' pre';
  const evt=classifyEventTheme(g,cardSp);
  const evtHTML=evt?eventDecoHTML(evt):'';
  const wxProg=(typeof window.__klGameProg==='function')?window.__klGameProg(g,cardSp,el):null;
  const wxProgAttrs=wxProg?(
    (wxProg.wx?' data-wx-prog="'+esc(wxProg.wx)+'" data-wx-stage="'+wxProg.wxStage+'"':'')
    +(wxProg.duskStage?' data-dusk-stage="'+wxProg.duskStage+'"':'')
  ):'';
  const wxProgHTML=(wxProg && (wxProg.wx || wxProg.duskStage))?wxProg.html:'';
  return '<article class="game rt'+cls+(hasFav?' fav':'')+(fl?' flash':'')+(hot?' hot':'')+(sw>=75?' v3-sweat-hot':'')+(swPill?' has-smart-tab':'')+(jumboHTML?' v3-has-jumbo':'')+(fbImp?' '+fbImp.cls:'')+laD.cls+(laD.fxk&&laSlamCard?' la-slam':'')+'" data-gid="'+esc(cardSp+':'+g.id)+'" data-open="'+esc(g.id)+'" data-card-sport="'+esc(cardSp)+'"'+(klSt.state?' data-kl-st="'+klSt.state+'"':'')+(evt?' data-evt="'+esc(evt)+'"':'')+wxProgAttrs+leadAttr+' data-la="'+(laTheme(g)||'')+'"'+(laD.fxk?' data-fxk="'+esc(laD.fxk)+'"':'')+(/la-run/.test(laD.cls)?' data-run-side="'+(laD.rteam?'r':'l')+'"':'')+(laD.fxk&&(g._laSport||sport)==='nhl'?' data-burst="'+(laD.hat?'hat':'goal')+'"':'')+(laD.fxk&&laD.p6?' data-burst="pick6"':'')+(laD.fxk&&(g._laSport||sport)==='mlb'?' data-burst="'+(laSlamCard?'slam':'hr')+'"':'')+' style="'+laD.style+(fl?'animation-delay:-'+fl.el+'ms;':'')+'--glow:'+accentColor+';--rtbg:'+bg+';--a:'+ca+';--b:'+ch+';cursor:pointer">'
    +wxProgHTML+evtHTML+laD.layers+jumboHTML+'<div class="rt-top"><span class="rt-lg">'+esc(SPORTS[cardSp]?.label||SPORTS[sport].label)+(hasFav?' · <span class="pinned">★ PINNED</span>':'')+wxTop+'</span><span class="rt-tr">'+topRight+'</span></div>'+swPill
    +momentBanner+impBanner+rows+turfHTML+courtHTML+(turfHTML?'':wpHTML)
    +(sitLine&&!momentBanner?'<div class="live-line'+hudDupCls(g)+((cardSp==='nfl'||cardSp==='cfb')?' f1-play':'')+'" title="'+esc(sitLine)+'">'+(laPing(laD.cls)?'<i class="la-ping" aria-hidden="true"></i>':hot==='RED ZONE'?'<span class="ll-ico">🏈</span>':'')+'<span class="ll-txt">'+esc(sitLine)+'</span></div>':'')
    +(turfHTML?'':sparkHTML) /* v2.2: middle quarter-progress clock bar removed (top-right LIVE pill is the only clock) */
    +enrichmentTagsHTML(g,cardSp)+mpHTML+finalSummaryStyleAHTML(g,cardSp)+storyLineHTML(g)+hudTrayHTML(g,wp)+hlFootHTML(g,g._laSport||sport)+(fl?'<i class="flash-glow" aria-hidden="true" style="animation-delay:-'+fl.el+'ms"></i>':'')+'</article>';
}
function donutNthDow(y, m, dow, n) {
  const first = new Date(y, m - 1, 1).getDay();
  return 1 + ((dow - first + 7) % 7) + (n - 1) * 7;
}
function classifyEventTheme(g, sp) {
  try {
    if (typeof window.__donutPreviewEvent === 'string' && window.__donutPreviewEvent) {
      return window.__donutPreviewEvent === 'none' ? '' : window.__donutPreviewEvent;
    }
    if (typeof getSettings === 'function' && getSettings().holidayDecor === false) return '';
    if (!g) return '';
    const notes = (Array.isArray(g.notes) ? g.notes : []).map(n => (n && (n.headline || n.text)) || (typeof n === 'string' ? n : '')).join(' ') + ' ' + (g.event || '');
    if (/super bowl|world series|stanley cup final|nba finals|national championship|\bchampionship game\b/i.test(notes)) return 'championship';
    if (/opening day/i.test(notes)) return 'openingday';
    const d = g.date instanceof Date && !isNaN(g.date) ? g.date : null;
    if (!d) return '';
    const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
    if (m === 12 && (day === 24 || day === 25)) return 'christmas';
    if (m === 11) {
      const thx = donutNthDow(y, 11, 4, 4);
      if (day === thx) return 'thanksgiving';
      if (day === thx + 1) return 'blackfriday';
    }
    if ((m === 12 && day === 31) || (m === 1 && (day === 1 || day === 2))) return 'newyear';
    if (sp === 'cfb' && /\bbowl\b/i.test(notes)) return 'bowl';
    if (m === 1 && sp === 'nba' && day === donutNthDow(y, 1, 1, 3)) return 'mlk';
    if (m === 10 && day === 31) return 'halloween';
    if (m === 7 && day === 4) return 'july4';
    if (sp === 'mlb' && m === 3 && day >= 26 && day <= 29) return 'openingday';
    return '';
  } catch { return ''; }
}
const EVT_LABELS = {
  christmas: 'Christmas',
  thanksgiving: 'Thanksgiving',
  blackfriday: 'Black Friday',
  newyear: 'New Year',
  bowl: 'Bowl Game',
  championship: 'Championship',
  halloween: 'Halloween',
  july4: 'July 4th',
  openingday: 'Opening Day',
  mlk: 'MLK Day',
};
const EVT_ICONS = {
  christmas: '🎄',
  thanksgiving: '🍁',
  blackfriday: '🏷️',
  newyear: '✦',
  bowl: '🏈',
  championship: '🏆',
  halloween: '🎃',
  july4: '★',
  openingday: '⚾',
  mlk: '✦',
};
const EVT_WRAP = {
  christmas:    { kind: 'pine',     c: ['#166534', '#22c55e', '#15803d'], acc: ['#ef4444', '#facc15', '#38bdf8', '#f8fafc'] },
  thanksgiving: { kind: 'vine',     c: ['#92400e', '#ea580c', '#d97706'], acc: ['#dc2626', '#f59e0b', '#b45309'] },
  halloween:    { kind: 'web',      c: ['#a855f7', '#f97316', '#7e22ce'], acc: ['#f97316', '#c084fc'] },
  newyear:      { kind: 'confetti', c: ['#eab308', '#fde68a', '#94a3b8'], acc: ['#facc15', '#f8fafc', '#f59e0b', '#cbd5e1'] },
  bowl:         { kind: 'laurel',   c: ['#ca8a04', '#fbbf24', '#3b82f6'], acc: ['#fbbf24', '#60a5fa'] },
  championship: { kind: 'laurel',   c: ['#b45309', '#fbbf24', '#fde047'], acc: ['#fde047', '#f59e0b'] },
  july4:        { kind: 'bunting',  c: ['#1e40af', '#dc2626', '#f8fafc'], acc: ['#dc2626', '#f8fafc', '#3b82f6'] },
  openingday:   { kind: 'stitch',   c: ['#dc2626', '#f8fafc', '#2563eb'], acc: ['#dc2626', '#f8fafc'] },
  mlk:          { kind: 'laurel',   c: ['#a16207', '#fde68a', '#d97706'], acc: ['#fde68a', '#f59e0b'] },
  blackfriday:  { kind: 'ribbon',   c: ['#eab308', '#18181b', '#fde047'], acc: ['#fde047', '#27272a'] },
};
const EVT_VB = { W: 358, H: 236 };
const ewN = v => String(Math.round(v * 10) / 10);
function ewStar(cx, cy, r, fill) {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    p += (i ? 'L' : 'M') + ewN(cx + rr * Math.cos(a)) + ' ' + ewN(cy + rr * Math.sin(a));
  }
  return '<path d="' + p + 'Z" fill="' + fill + '"/>';
}
function ewLeaf(x, y, ang, len, fill) {
  const w = len * 0.46;
  return '<g transform="translate(' + ewN(x) + ' ' + ewN(y) + ') rotate(' + ewN(ang) + ')">'
    + '<path d="M0 0Q' + ewN(len * .5) + ' ' + ewN(-w) + ' ' + ewN(len) + ' 0Q' + ewN(len * .5) + ' ' + ewN(w) + ' 0 0Z" fill="' + fill + '"/>'
    + '<path d="M.5 0H' + ewN(len * .85) + '" stroke="rgba(69,26,3,.5)" stroke-width=".6" vector-effect="non-scaling-stroke"/></g>';
}
function ewTuft(x, y, ang, len, col) {
  let d = '';
  for (const da of [-34, 0, 34]) {
    const a = (ang + da) * Math.PI / 180;
    d += 'M' + ewN(x) + ' ' + ewN(y) + 'L' + ewN(x + len * Math.cos(a)) + ' ' + ewN(y + len * Math.sin(a));
  }
  return '<path d="' + d + '" stroke="' + col + '" stroke-width="1.4" stroke-linecap="round" fill="none" vector-effect="non-scaling-stroke"/>';
}
function ewFramePath(W, H) {
  const x0 = 4.5, x1 = W - 4.5, yt = 10.5, yb = H - 9.5, r = 21, k = 56;
  // top edge intentionally left clear (smart tabs live there); the wrap starts at the outer top corners
  return 'M' + ewN(x0 + k) + ' ' + ewN(yb) + 'H' + ewN(x0 + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x0) + ' ' + ewN(yb - r)
    + 'V' + ewN(yt + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x0 + r * 0.3) + ' ' + ewN(yt + r * 0.05)
    + 'M' + ewN(x1 - r * 0.3) + ' ' + ewN(yt + r * 0.05) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x1) + ' ' + ewN(yt + r)
    + 'V' + ewN(yb - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + ewN(x1 - r) + ' ' + ewN(yb) + 'H' + ewN(x1 - k);
}
function ewSamples(W, H) {
  const x0 = 4.5, x1 = W - 4.5, yt = 10.5, yb = H - 9.5, r = 21, k = 56;
  const o = [];
  const ln = (ax, ay, bx, by, nx, ny) => o.push({ ax, ay, bx, by, nx, ny, len: Math.hypot(bx - ax, by - ay) });
  const ar = (cx, cy, a0, a1) => o.push({ cx, cy, a0, a1, len: Math.abs(a1 - a0) * Math.PI / 180 * r });
  ln(x0 + k, yb, x0 + r, yb, 0, 1);
  ar(x0 + r, yb - r, 90, 180);
  ln(x0, yb - r, x0, yt + r, -1, 0);
  ar(x0 + r, yt + r, 180, 250);
  ar(x1 - r, yt + r, 290, 360);
  ln(x1, yt + r, x1, yb - r, 1, 0);
  ar(x1 - r, yb - r, 0, 90);
  ln(x1 - r, yb, x1 - k, yb, 0, 1);
  return o;
}
function ewAt(segs, t) {
  for (const s of segs) {
    if (t <= s.len || s === segs[segs.length - 1]) {
      const f = s.len ? Math.min(1, Math.max(0, t / s.len)) : 0;
      if (s.cx != null) {
        const a = (s.a0 + (s.a1 - s.a0) * f) * Math.PI / 180;
        return { x: s.cx + 21 * Math.cos(a), y: s.cy + 21 * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), tx: -Math.sin(a), ty: Math.cos(a) };
      }
      const L = s.len || 1;
      return { x: s.ax + (s.bx - s.ax) * f, y: s.ay + (s.by - s.ay) * f, nx: s.nx, ny: s.ny, tx: (s.bx - s.ax) / L, ty: (s.by - s.ay) / L };
    }
    t -= s.len;
  }
  return { x: 0, y: 0, nx: 0, ny: -1, tx: 1, ty: 0 };
}
function evtWrapInner(evt, W, H) {
  const T = EVT_WRAP[evt];
  if (!T || W < 120 || H < 80) return '';
  const [c0, c1, c2] = T.c;
  const d = ewFramePath(W, H);
  const segs = ewSamples(W, H);
  const total = segs.reduce((n, s) => n + s.len, 0);
  const stroke = (col, w, extra) => '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"' + (extra || '') + '/>';
  const step = (sp, fn) => { let i = 0; for (let t = sp / 2; t < total - sp / 4; t += sp, i++) fn(ewAt(segs, t), i); };
  const blx = 4.5 + 6, bly = H - 9.5 - 6, brx = W - 4.5 - 6, bry = H - 9.5 - 6;
  let h = '';
  if (T.kind === 'pine') {
    h += stroke(c0, 3.6);
    step(10, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI, side = i % 2 ? 1 : -1;
      h += ewTuft(p.x, p.y, base + side * 64, 4.4, i % 3 ? c1 : c2);
    });
    step(27, (p, i) => { h += '<circle cx="' + ewN(p.x) + '" cy="' + ewN(p.y) + '" r="2.6" fill="' + T.acc[i % 4] + '"/>'; });
    // flat holly wreath with red bow, bottom-left corner; gold star, bottom-right corner
    h += '<circle cx="' + ewN(blx) + '" cy="' + ewN(bly - 1) + '" r="5.6" fill="none" stroke="#14532d" stroke-width="3.2" vector-effect="non-scaling-stroke"/>'
      + '<circle cx="' + ewN(blx) + '" cy="' + ewN(bly - 1) + '" r="5.6" fill="none" stroke="#22c55e" stroke-width="1.4" stroke-dasharray="2 2.4" vector-effect="non-scaling-stroke"/>'
      + '<path d="M' + ewN(blx) + ' ' + ewN(bly + 4.4) + 'l-4.4 3.2l1 -3.8Z M' + ewN(blx) + ' ' + ewN(bly + 4.4) + 'l4.4 3.2l-1 -3.8Z" fill="#dc2626"/>'
      + '<circle cx="' + ewN(blx) + '" cy="' + ewN(bly + 4.4) + '" r="1.4" fill="#ef4444"/>';
    h += ewStar(brx, bry, 6.2, '#facc15');
  } else if (T.kind === 'vine') {
    h += stroke(c0, 2);
    step(14, (p, i) => {
      const base = Math.atan2(p.ny, p.nx) * 180 / Math.PI;
      h += ewLeaf(p.x, p.y, base + (i % 2 ? 36 : -36), 7, T.acc[i % 3]);
      if (i % 3 === 0) h += '<circle cx="' + ewN(p.x - p.nx) + '" cy="' + ewN(p.y - p.ny) + '" r="1.3" fill="#fde68a"/>';
    });
  } else if (T.kind === 'web') {
    h += stroke(c0, 1.3, ' stroke-dasharray="5 4"');
    const corners = [[4.5, 10.5, 1, 1], [W - 4.5, 10.5, -1, 1], [4.5, H - 9.5, 1, -1], [W - 4.5, H - 9.5, -1, -1]];
    for (const [cx, cy, sx, sy] of corners) {
      let wd = '';
      for (let i = 0; i <= 4; i++) { const a = (i / 4) * Math.PI / 2; wd += 'M' + ewN(cx) + ' ' + ewN(cy) + 'L' + ewN(cx + sx * 24 * Math.cos(a)) + ' ' + ewN(cy + sy * 24 * Math.sin(a)); }
      for (const rr of [9, 16, 23]) wd += 'M' + ewN(cx + sx * rr) + ' ' + ewN(cy) + 'A' + rr + ' ' + rr + ' 0 0 ' + (sx * sy > 0 ? 1 : 0) + ' ' + ewN(cx) + ' ' + ewN(cy + sy * rr);
      h += '<path class="evt-web-stroke" d="' + wd + '" fill="none" stroke="#e2e8f0" stroke-width=".9" vector-effect="non-scaling-stroke" opacity=".85"/>';
    }
    step(34, (p, i) => { h += '<circle cx="' + ewN(p.x) + '" cy="' + ewN(p.y) + '" r="2.1" fill="' + T.acc[i % 2] + '"/>'; });
    h += '<ellipse cx="' + ewN(blx) + '" cy="' + ewN(bly) + '" rx="5.8" ry="4.6" fill="#f97316"/><rect x="' + ewN(blx - .9) + '" y="' + ewN(bly - 7) + '" width="1.8" height="3" rx=".6" fill="#15803d"/>'
      + '<path d="M' + ewN(blx - 2.6) + ' ' + ewN(bly - .8) + 'l1.6 1.4h-3.2Z M' + ewN(blx + 2.6) + ' ' + ewN(bly - .8) + 'l1.6 1.4h-3.2Z" fill="#2e1065"/>';
    h += '<path d="M' + ewN(brx - 8) + ' ' + ewN(bry) + 'q3 -4 5.5 -1q1.5 -3 2.5 -3q1 0 2.5 3q2.5 -3 5.5 1q-3 -1 -4.5 2q-1.5 -1.5 -3.5 -1.5t-3.5 1.5q-1.5 -3 -4.5 -2Z" fill="#1e1b4b" stroke="#c084fc" stroke-width=".7" vector-effect="non-scaling-stroke"/>';
  } else if (T.kind === 'confetti') {
    h += stroke(c0, 1.5);
    step(15, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI + (i % 2 ? 25 : -25);
      const x = p.x + p.nx * (i % 2 ? 1.2 : 0), y = p.y + p.ny * (i % 2 ? 1.2 : 0);
      if (i % 3 === 2) h += ewStar(x, y, 3.2, T.acc[1]);
      else h += '<polygon points="0,-3.4 3.2,2.6 -3.2,2.6" fill="' + T.acc[i % 4] + '" transform="translate(' + ewN(x) + ' ' + ewN(y) + ') rotate(' + ewN(base) + ')"/>';
    });
  } else if (T.kind === 'laurel' || T.kind === 'stitch') {
    h += stroke(c0, 1.7);
    step(12, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
      h += ewLeaf(p.x, p.y, base + (i % 2 ? 52 : 128), 6.2, i % 2 ? c1 : c2);
    });
    if (T.kind === 'stitch') step(24, p => { h += '<circle cx="' + ewN(p.x) + '" cy="' + ewN(p.y) + '" r="1.4" fill="#f8fafc"/>'; });
    h += ewStar(blx, bly, 5.4, T.acc[0]) + ewStar(brx, bry, 5.4, T.acc[1] || T.acc[0]);
  } else if (T.kind === 'bunting' || T.kind === 'ribbon') {
    h += stroke(c0, 1.5);
    step(14, (p, i) => {
      const base = Math.atan2(p.ty, p.tx) * 180 / Math.PI;
      const x = p.x - p.nx * 0.8, y = p.y - p.ny * 0.8;
      h += '<polygon points="-4.2,0 4.2,0 0,7.2" fill="' + T.acc[i % T.acc.length] + '" stroke="rgba(15,23,42,.35)" stroke-width=".5" vector-effect="non-scaling-stroke" transform="translate(' + ewN(x) + ' ' + ewN(y) + ') rotate(' + ewN(base) + ')"/>';
    });
    if (T.kind === 'bunting') h += ewStar(blx, bly, 5.4, '#f8fafc') + ewStar(brx, bry, 5.4, '#ef4444');
  }
  return h;
}
function evtWrapSVG(evt, w, h) {
  const W = Math.round(w) + 8, H = Math.round(h) + 20;
  return '<svg class="evt-frame" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + evtWrapInner(evt, W, H) + '</svg>';
}
let _evtWrapRO = null;
function evtWrapFit(card) {
  const deco = card.querySelector(':scope > .evt-deco');
  if (!deco) return;
  const w = card.offsetWidth, h = card.offsetHeight;
  if (!w || !h) return;
  const key = card.getAttribute('data-evt') + '|' + w + 'x' + h;
  if (deco.dataset.fit === key) return;
  deco.dataset.fit = key;
  const old = deco.querySelector('.evt-frame');
  const svg = evtWrapSVG(card.getAttribute('data-evt'), w, h);
  if (old) old.outerHTML = svg; else deco.insertAdjacentHTML('afterbegin', svg);
}
function evtWrapSync() {
  const cards = document.querySelectorAll('#list .game.rt[data-evt]');
  if (!cards.length) return;
  if (!_evtWrapRO && typeof ResizeObserver === 'function') _evtWrapRO = new ResizeObserver(es => { for (const en of es) evtWrapFit(en.target); });
  for (const c of cards) {
    if (_evtWrapRO && !c.__evtRO) { c.__evtRO = true; _evtWrapRO.observe(c); }
    evtWrapFit(c);
  }
}
if (typeof registerPostRenderHook === 'function') registerPostRenderHook(() => { try { evtWrapSync(); } catch {} });
function eventDecoHTML(evt) {
  if (!evt || !EVT_LABELS[evt]) return '';
  const parts = '<svg class="evt-frame" viewBox="0 0 ' + EVT_VB.W + ' ' + EVT_VB.H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' + evtWrapInner(evt, EVT_VB.W, EVT_VB.H) + '</svg>';
  return '<div class="evt-deco" aria-hidden="true">' + parts + '<span class="evt-pill">' + EVT_ICONS[evt] + ' ' + EVT_LABELS[evt] + '</span></div>';
}
