'use strict';
// LK-SPLIT v2.12.0: js/ui/cards-core.js (sentient, paint)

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
