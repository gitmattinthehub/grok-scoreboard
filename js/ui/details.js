'use strict';
// LK-SPLIT v2.12.0: js/ui/details.js (details)

// === details ===
function dpLost(g,i){return rtLost(g,i)}
function dpSitHTML(g){
  const p=rtSitParts(g);
  if(g.tv) p.push('<span style="opacity:.8">📺 '+esc(g.tv.split(', ').slice(0,2).join(', '))+'</span>');
  return p.join('');
}
function dpHeadHTML(g){
  const [A,H]=g.teams, ca=klVibrantTeamHex(A), ch=klVibrantTeamHex(H);
  const bg='radial-gradient(64% 118% at 10% 48%,'+rtA(ca,.60)+' 0%,'+rtA(ca,.20)+' 42%,transparent 70%),radial-gradient(64% 118% at 90% 48%,'+rtA(ch,.60)+' 0%,'+rtA(ch,.20)+' 42%,transparent 70%),linear-gradient(180deg,#111b31 0%,#080e1c 100%)';
  const team=(t,i)=>{
    const tc=klVibrantTeamHex(t);
    const lg=t.logo?'<span class="dp-logo-disc" style="--rc:'+tc+'"><img src="'+esc(espnImg(t.logo,140))+'" alt="" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'" title="Team schedule"></span>':'<span class="rt-ab dp-ab-lg" style="background:'+tc+'" data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'">'+esc(t.name)+'</span>';
    const on=isFav(t.name);
    const star='<button type="button" class="dp-star'+(on?' on':'')+'" data-fav="'+esc(t.name)+'" aria-pressed="'+on+'" aria-label="Favorite '+esc(t.name)+'">'+(on?'★':'☆')+'</button>';
    return '<div class="dp-team'+(i?' r':'')+'">'+star+lg+'<span class="tn"><b data-team="'+esc(t.name)+'" data-game="'+esc(g.id)+'" title="Team schedule">'+esc(t.nick||t.name)+'</b><small><span class="dp-rt">'+esc(((sp=>sp?[t.record,isFav(t.name)?'★':''].filter(Boolean).join(' · '):[t.name,t.record,isFav(t.name)?'★':''].filter(Boolean).join(' · ')))(teamStreakPill(t)))+'</span>'+teamStreakPill(t)+'</small></span></div>';
  };
  const href=espnGameHref(g);
    const mid=g.state==='pre'
    ?'<span class="dp-when">'+esc(dayText(g.date))+'<br>'+esc(typeof klGameClockText==='function'?klGameClockText(g):clockText(g.date))+'</span>'
    :'<span id="dp-s0" class="score'+(dpLost(g,0)?' dim':'')+'">'+esc(A.score)+'</span><i>–</i><span id="dp-s1" class="score'+(dpLost(g,1)?' dim':'')+'">'+esc(H.score)+'</span>';
  const sc=href?'<a class="dp-sc" href="'+esc(href)+'" target="_blank" rel="noopener" title="Open on ESPN">'+mid+'</a>':'<a class="dp-sc" role="presentation">'+mid+'</a>';
  return '<div class="dp-head" style="--dphd:'+bg+'"><div class="dp-top"><span class="dp-lg">'+esc(SPORTS[sport].label)+'</span><span class="dp-tr"><span id="dp-status">'+rtBadge(g)+'</span><button type="button" class="dp-x" data-dp-close aria-label="Close"><svg class="dx-ic" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M2.5 2.5l9 9M11.5 2.5l-9 9"/></svg></button></span></div>'
    +'<div class="dp-score">'+team(A,0)+sc+team(H,1)+'</div><div class="dp-sit" id="dp-sit">'+dpSitHTML(g)+'</div>'+dpPinsHTML(g)+'</div>'+dpMiniBarHTML(g);
}
function dpMiniBarHTML(g){
  if(!g||!g.teams||g.teams.length<2) return '';
  const [A,H]=g.teams;
  const lg=(t)=>t.logo?'<img src="'+esc(espnImg(t.logo,60))+'" alt="">':'<span class="dpm-ab" style="background:'+rtHex(t.color)+'">'+esc(t.name)+'</span>';
  const st=g.state==='pre'?((g.date?dayText(g.date)+' '+(typeof klGameClockText==='function'?klGameClockText(g):clockText(g.date)):'')||'Upcoming'):(g.detail||g.stDetail||(g.state==='post'?'Final':'Live'));
  return '<div class="dp-mini" aria-hidden="true">'
    +'<span class="dpm-side a">'+lg(A)+'<b>'+esc(A.name)+'</b>'+(g.state!=='pre'?'<strong class="dpm-s0'+(dpLost(g,0)?' dim':'')+'">'+esc(A.score)+'</strong>':'')+'</span>'
    +'<span class="dpm-st'+(g.state==='in'?' live':'')+'">'+esc(st)+'</span>'
    +'<span class="dpm-side h">'+(g.state!=='pre'?'<strong class="dpm-s1'+(dpLost(g,1)?' dim':'')+'">'+esc(H.score)+'</strong>':'')+'<b>'+esc(H.name)+'</b>'+lg(H)+'</span>'
    +'<button type="button" class="dp-x dpm-x" data-dp-close aria-label="Close"><svg class="dx-ic" viewBox="0 0 14 14" width="12" height="12" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M2.5 2.5l9 9M11.5 2.5l-9 9"/></svg></button>'
    +'</div>';
}
function dpLineScore(g){
  const maxP=Math.max(...g.teams.map(t=>(t.periods||[]).length),0);
  if(!maxP||g.state==='pre') return '';
  const lbl=i=>{const r=RT_REG[sport];if(r&&i>=r[0]) return sport==='nhl'?(i===r[0]?'OT':'SO'):(i===r[0]?'OT':(i-r[0]+1)+'OT');return String(i+1)};
  const head='<tr><th></th>'+Array.from({length:maxP},(_,i)=>'<th>'+lbl(i)+'</th>').join('')+'<th>T</th></tr>';
  const rows=g.teams.map((t,i)=>'<tr><td class="tm">'+(t.logo?'<img src="'+esc(espnImg(t.logo,36))+'" alt="">':'')+esc(t.name)+'</td>'+Array.from({length:maxP},(_,k)=>'<td>'+esc(t.periods[k]??'–')+'</td>').join('')+'<td class="tot'+(dpLost(g,i)?' lose':'')+'">'+esc(t.score)+'</td></tr>').join('');
  return '<div class="dn-sb-ls"><div class="dn-sb-hd"><span>Line score</span></div><div class="dp-hscroll"><table class="dp-ls">'+head+rows+'</table></div></div>';
}
function dpInfoHTML(g){
  const loc=[g.city,g.st].filter(Boolean).join(', ');
  const rows=[];
  if(g.venue) rows.push(['Venue','📍 '+esc(g.venue+(loc?', '+loc:''))]);
  if(sport==='ufc'&&g.event) rows.push(['Event',esc(g.event)]);
  if(g.tv) rows.push(['TV','📺 '+esc(g.tv)]);
  const wx=indoorSport()?'':(g.weatherLong||g.weather||'');
  if(wx&&sport!=='ufc') rows.push(['Weather','<span class="dp-fv">'+esc(wx)+'</span>','dp-wx']);
  const href=espnGameHref(g);
  if(href) rows.push(['ESPN','<a href="'+esc(href)+'" target="_blank" rel="noopener">Open '+(sport==='ufc'?'fight':'game')+' on ESPN ↗</a>','dp-espn']);
  const box=(g.links||[]).find(l=>(l.rel||[]).includes('boxscore')&&/^https:\/\//.test(l.href||''));
  if(box&&g.state!=='pre') rows.push(['Box score','<a href="'+esc(box.href)+'" target="_blank" rel="noopener">Full box score on ESPN ↗</a>']);
  const calOK=g.state==='pre'&&g.date&&!isNaN(g.date);
  if(calOK) rows.splice(Math.min(1,rows.length),0,['Kickoff',esc((typeof klTimeUnknown==='function'&&klTimeUnknown(g))?((dayText(g.date)||'')+' · TBD'):whenText(g.date))]);
  const cal=calOK?'<button type="button" class="dp-pin dp-cal dp-cal-info" data-cal="'+esc(g.id)+'" aria-label="Add to calendar">📅 Add to Calendar<span class="cal-ok" aria-live="polite"></span></button>':'';
  if(!rows.length&&!cal) return '';
  if(g.attendance>0) rows.push(['Attendance', g.attendance.toLocaleString()]);
  if(g.series) rows.push(['Series', esc(g.series)]);
  const instantLeads = (g.leaders||[]).flat().slice(0,2).map(l=>esc(l.who)+' '+esc(l.val)+' '+esc(l.cat)).join(' · ');
  if(instantLeads) rows.push(['Standouts', instantLeads]);
  return '<section class="dp-sec dp-facts"><h4>'+(sport==='ufc'?'Fight info':'Game info')+'</h4>'+rows.map(r=>'<div class="dp-fr"'+(r[2]?' id="'+r[2]+'"':'')+'><span class="dp-fk">'+r[0]+'</span><span>'+r[1]+'</span></div>').join('')+cal+'</section>';
}
var DP_TABS=[['overview','Overview'],['stats','Stats'],['bets','Odds'],['info','Info']];
function syncDetailFavs(){
  const d=$('detail'); if(!d||!d.open) return;
  for(const b of d.querySelectorAll('.dp-star[data-fav],.dp-pin[data-fav]')){
    const on=isFav(b.dataset.fav);
    b.classList.toggle('on',on);
    b.setAttribute('aria-pressed',String(on));
    if(b.classList.contains('dp-star')) b.textContent=on?'★':'☆';
  }
}
function dpPinsHTML(g){
  if(sport==='ufc'){const b=t=>{const on=isFav(t.name);return '<button type="button" class="dp-pin'+(on?' on':'')+'" data-fav="'+esc(t.name)+'" aria-pressed="'+on+'" aria-label="'+(on?'Unpin ':'Pin ')+esc(t.name)+'">'+(on?'★':'☆')+' '+esc(t.name)+'</button>'};return '<div class="dp-pins">'+g.teams.map(b).join('')+'</div>';}
  const b=t=>{const on=isFav(t.name);return '<button type="button" class="dp-pin'+(on?' on':'')+'" data-fav="'+esc(t.name)+'" aria-pressed="'+on+'" aria-label="'+(on?'Unpin ':'Pin ')+esc(t.name)+'">'+(on?'★':'☆')+' '+esc(t.name)+'</button>'};
  const cal=g.state==='pre'&&g.date&&!isNaN(g.date)?'<button type="button" class="dp-pin dp-cal" data-cal="'+esc(g.id)+'" aria-label="Add to calendar">📅 Add to Calendar<span class="cal-ok" aria-live="polite"></span></button>':'';
  return '';
}
function openDetailBetsTab(){
  const d=$('detail'); if(!d.open) return;
  const t=d.querySelector('.dp-tab[data-dp-tab="bets"]');
  if(t && !t.hidden && d.querySelector('.dp-panel[data-panel="bets"]')) dpSwitch('bets',0,true);
}
function details(g, cardEl){
  if(!g) return;
  detailGameId=g.id; window.__detailGameRef=g; dpPlaysExpanded=false; // v2.2: lets bolt-on modules resolve past games opened from Last Meetings
  const dSp=g._laSport||sport;
  if(dSp==='ufc') return ufcDetails(g,cardEl);
  const glowColor=rtAccent(g);
  $('detail').style.boxShadow='0 0 50px '+glowColor+'99, 0 0 90px '+glowColor+'44, 0 25px 70px #000c';
  $('detail').style.border='2px solid '+glowColor+'77';
  const fin=g.state==='post', liveOrDone=g.state==='in'||fin;
  try{ if(window.__klPersonal) window.__klPersonal.noteGameOpen(g, dSp); }catch{}
  const klOverviewSnap = (typeof window.__klDetailSnapHTML === 'function') ? window.__klDetailSnapHTML(g, dSp) : '';
  const panels={
    overview:klOverviewSnap + (fin?(hlStripHTML(g,dSp,'game')+'<div id="dp-post-recap"><div class="dp-loading">Loading postgame recap…</div></div><div id="dp-wp-chart" hidden></div>'):'<div id="dp-wp" class="dp-wp rt-wp" hidden></div><div id="dp-wp-chart" hidden></div><div id="dp-ov-load" class="dp-loading">Loading game story…</div><div id="popup-news">'+popupNewsHTML(g)+'</div><div id="story" class="story" hidden></div><div id="injuries" hidden></div>'),
    stats:(liveOrDone?'<div id="leaders"><div class="dp-loading">Loading scoring leaders…</div></div>':'')+(dpLineScore(g)||liveOrDone?'<section class="dp-sec dn-scorebox" id="dn-scorebox">'+dpLineScore(g)+(liveOrDone?'<section class="dn-sb-part" id="dp-tstats" hidden></section>':'')+'</section>':'')+(liveOrDone?'<section class="dp-sec" id="dp-plays" hidden></section>':''),
    bets:(()=>{
      if(typeof window.__v3OddsTabHTML==='function') return window.__v3OddsTabHTML(g,dSp);
      const [tA,tH]=g.teams||[];
      const hasLines=!!(g.spread||g.total||(tA&&tA.ml!==''&&tA.ml!=null&&tH&&tH.ml!==''&&tH.ml!=null));
      const tr=trackerHTML(g);
      if(!hasLines&&!tr) return fin?'':'<section class="dp-sec" id="dp-odds-sec"><h4>Odds &amp; lines</h4><div class="pp-note" style="padding:6px 2px">No betting lines posted for this game.</div></section>';
      return '<section class="dp-sec" id="dp-odds-sec"><h4>Odds &amp; lines</h4>'+(hasLines?oddsBarHTML(g,g.total):'')+tr+'</section>';
    })(),
    info:dpInfoHTML(g)
  };
  const tabs=DP_TABS.filter(([k])=>panels[k]);
  const html='<div class="dp-stick">'+dpHeadHTML(g)+'<div class="dp-tabs" role="tablist">'+tabs.map(([k,l])=>'<button type="button" class="dp-tab" role="tab" data-dp-tab="'+k+'" aria-selected="false">'+l+'</button>').join('')+'</div></div>'
    +(liveOrDone?'<div id="dp-scoring" class="dp-scoring"></div>':'')
    +'<div class="dp-panels">'+tabs.map(([k])=>'<div class="dp-panel" role="tabpanel" data-panel="'+k+'" hidden>'+panels[k]+'</div>').join('')+'</div>';
  openFromCard(cardEl, html);
  const savedTab = (window.__klPersonal && window.__klPersonal.getDetailTab) ? window.__klPersonal.getDetailTab() : '';
  const initTab = (savedTab && tabs.some(([k]) => k === savedTab)) ? savedTab : (tabs[0]?.[0] || 'info');
  dpSwitch(initTab, 0, true);
  dpSync();
  if(!fin){
    Promise.allSettled([loadInjuries(g),loadStory(g)]).then(()=>{const l=$('dp-ov-load'); if(l&&String(detailGameId)===String(g.id)) l.remove(); dpSync();});
  }
  if(liveOrDone) Promise.allSettled([loadLeaders(g),dpLoadTeamStats(g),dpLoadPlays(g),dpLoadScoring(g),dpLoadBrownieOverview(g)]).then(dpSync);
}
function dpTabsVisible(){return [...$('detail').querySelectorAll('.dp-tab')].filter(t=>!t.hidden)}
function moveDpTabIndicator(){
  const d=$('detail'); if(!d||!d.open) return;
  const bar=d.querySelector('.dp-tabs'); if(!bar) return;
  let ind=bar.querySelector('.dp-tab-ind');
  if(!ind){ ind=document.createElement('span'); ind.className='dp-tab-ind'; ind.setAttribute('aria-hidden','true'); bar.prepend(ind); }
  const on=bar.querySelector('.dp-tab.on:not([hidden])');
  if(!on){ ind.classList.remove('ready'); return; }
  ind.style.width=on.offsetWidth+'px';
  ind.style.transform='translate3d('+on.offsetLeft+'px,0,0)';
  ind.classList.add('ready');
}
function dpSwitch(name,dir,instant){
  const d=$('detail'); const tabs=[...d.querySelectorAll('.dp-tab')]; if(!tabs.length) return;
  const curTab=d.querySelector('.dp-tab.on'), cur=curTab?.dataset.dpTab;
  if(!instant&&cur&&cur!==name) triggerHaptic('tab');
  if(dir==null){const vis=dpTabsVisible().map(t=>t.dataset.dpTab); dir=Math.sign(vis.indexOf(name)-vis.indexOf(cur));}
  for(const t of tabs){const on=t.dataset.dpTab===name;t.classList.toggle('on',on);t.setAttribute('aria-selected',String(on));t.tabIndex=on?0:-1;}
  for(const p of d.querySelectorAll('.dp-panel')){
    const on=p.dataset.panel===name;
    p.hidden=!on; p.classList.remove('in-l','in-r');
    if(on&&!instant&&cur&&cur!==name&&!reduceMotion()){void p.offsetWidth;p.classList.add(dir<0?'in-r':'in-l');}
  }
  const bar=d.querySelector('.dp-tabs'), t=d.querySelector('.dp-tab.on');
  if(bar&&t&&bar.scrollWidth>bar.clientWidth){const l=t.offsetLeft,r=l+t.offsetWidth; if(l<bar.scrollLeft) bar.scrollTo({left:l-8,behavior:'smooth'}); else if(r>bar.scrollLeft+bar.clientWidth) bar.scrollTo({left:r-bar.clientWidth+8,behavior:'smooth'});}
  requestAnimationFrame(moveDpTabIndicator);
  if(!instant&&cur!==name){
    try{ if(window.__klPersonal && window.__klPersonal.saveDetailTab) window.__klPersonal.saveDetailTab(name); }catch{}
    const scroller=d.querySelector('.dp-panels')||d.querySelector('.detail-body'); if(scroller&&scroller.scrollTop>0) scroller.scrollTo({top:0,behavior:reduceMotion()?'auto':'smooth'});
  }
}
function dpHasContent(p){return [...p.children].some(el=>!el.hidden&&getComputedStyle(el).display!=='none'&&(el.textContent.trim()||el.querySelector('img')))}
function dpSync(){
  const d=$('detail'); if(!d.open||!d.classList.contains('dp-mode')) return;
  let first=null;
  for(const t of d.querySelectorAll('.dp-tab')){
    const p=d.querySelector('.dp-panel[data-panel="'+t.dataset.dpTab+'"]');
    const has=!!p&&dpHasContent(p);
    t.hidden=!has; if(has&&!first) first=t.dataset.dpTab;
  }
  const cur=d.querySelector('.dp-tab.on');
  if((!cur||cur.hidden)&&first) dpSwitch(first,0,true);
}
var DP_STATS={
  nfl:[['totalYards','Total yards'],['netPassingYards','Passing'],['rushingYards','Rushing'],['firstDowns','First downs'],['thirdDownEff','3rd down'],['turnovers','Turnovers',1],['possessionTime','Possession']],
  nba:[['fieldGoalPct','FG %'],['threePointFieldGoalPct','3PT %'],['totalRebounds','Rebounds'],['assists','Assists'],['pointsInPaint','Paint pts'],['fastBreakPoints','Fast break'],['turnovers','Turnovers',1]],
  nhl:[['shotsTotal','Shots'],['faceoffPercent','Faceoff %'],['powerPlayGoals','PP goals'],['hits','Hits'],['blockedShots','Blocked shots'],['takeaways','Takeaways'],['giveaways','Giveaways',1]]
};
DP_STATS.cfb=DP_STATS.nfl;
function dpNum(v){const s=String(v??'').trim();if(/^\d+:\d{2}$/.test(s)){const[a,b]=s.split(':');return +a*60+ +b}const m=s.match(/^(\d+)\s*[-\/]\s*(\d+)$/);if(m)return +m[2]?+m[1]/+m[2]:0;const n=parseFloat(s);return Number.isFinite(n)?n:null}
async function dpLoadTeamStats(g){
  const el=$('dp-tstats'); if(!el) return;
  try{
    const data=await getSummary(g);
    if($('dp-tstats')!==el) return;
    const T=byTeams(g,data.boxscore?.teams||[]);
    if(!T[0]||!T[1]){el.remove();return;}
    const get=(t,n)=>(t.statistics||[]).find(s=>s.name===n);
    const ca=rtHex(g.teams[0].color), ch=rtHex(g.teams[1].color);
    const barA=readableTeamColor(ca), barH=readableTeamColor(ch);
    const rows=(DP_STATS[sport]||[]).map(([n,lab,low])=>{
      const a=get(T[0],n),b=get(T[1],n); if(!a||!b) return '';
      const x=dpNum(a.displayValue),y=dpNum(b.displayValue); if(x==null||y==null) return '';
      const mx=Math.max(x,y)||1;
      const wa=Math.max(4,x/mx*100), wb=Math.max(4,y/mx*100);
      const aBetter=low?x<y:x>y, bBetter=low?y<x:y>x;
      return '<div class="dp-cmp"><span class="v'+(bBetter?' lo':'')+'">'+esc(a.displayValue)+'</span><span class="bl"><i style="width:'+wa.toFixed(1)+'%;background:'+barA+'"></i></span><span class="k">'+lab+'</span><span class="br"><i style="width:'+wb.toFixed(1)+'%;background:'+barH+'"></i></span><span class="v r'+(aBetter?' lo':'')+'">'+esc(b.displayValue)+'</span></div>';
    }).filter(Boolean);
    if(!rows.length){el.remove();return;}
    el.classList.add('dn-sb-part');
    el.innerHTML='<h4>Team stats <span class="dp-key"><span style="color:'+barA+'">● '+esc(g.teams[0].name)+'</span><span style="color:'+barH+'">● '+esc(g.teams[1].name)+'</span></span></h4>'+rows.join('');
    el.hidden=false; document.body.classList.remove('no-ticker');
  }catch{el.remove();}
}
function dpHeadshot(ath){
  const h=typeof ath?.headshot==='string'?ath.headshot:ath?.headshot?.href;
  if(h) return espnImg(h,76);
  return ath?.id&&HS_PATH[sport]?espnImg('https://a.espncdn.com/i/headshots/'+HS_PATH[sport]+'/players/full/'+encodeURIComponent(ath.id)+'.png',76):'';
}
async function loadLeaders(g){
  const el=$('leaders');
  if(!el) return;
  try{
    const data=await getSummary(g);
    if($('leaders')!==el) return;
    const ou=data.odds?.[0]?.overUnder||data.pickcenter?.[0]?.overUnder||g.total||'';
    const bar=$('odds-bar');
    if(bar&&(ou||g.total||g.spread)) bar.outerHTML=oddsBarHTML(g,ou);
    const leaders=data.leaders||[];
    if(!leaders.length){el.remove();return;}
    const per=byTeams(g,leaders);
    const cols=g.teams.map((t,i)=>{
      const L=per[i]; const picks=L?pickTeamLeaders(L,data,g):[];
      const rows=picks.map(pick=>{
        const ath=pick.ath||{}, name=ath.displayName||ath.shortName||ath.fullName||'';
        const img=dpHeadshot(ath), ini=rtIni(name);
        const pic=img?'<img src="'+esc(img)+'" alt="" loading="lazy" data-ini="'+esc(ini)+'" onerror="rtImgFail(this,\'dp-ini\')">':'<span class="dp-ini">'+esc(ini)+'</span>';
        const lv=String(pick.val).length>7;
        const inner=pic+'<span class="dp-pn"><b class="leader-name">'+esc(name)+'</b>'+(lv?'<span class="dp-pv2">'+esc(pick.val)+'</span>':'')+'<small>'+esc(pick.catName)+'</small></span>'+(lv?'':'<span class="dp-pv">'+esc(pick.val)+'</span>');
        const href=leaderHref(ath,g);
        return href?'<a class="dp-pl" href="'+esc(href)+'" target="_blank" rel="noopener" title="Player stats">'+inner+'</a>':'<div class="dp-pl">'+inner+'</div>';
      }).join('');
      return '<div><h5 style="color:'+readableTeamColor(t.color)+'">'+esc(t.nick||t.name)+'</h5>'+(rows||'<div class="dp-pl"><small style="color:var(--dim)">No leaders yet</small></div>')+'</div>';
    });
    el.innerHTML='<h4 class="dp-h">Scoring leaders</h4><div class="dp-lead">'+cols.join('')+'</div>';
  }catch(e){el.remove();}
}
function stSec(title,body){return '<div class="st-sec"><h4 class="dp-h">'+title+'</h4><div class="st-b">'+body+'</div></div>'}
function milestoneHTML(g,s){
  if(g.state!=='pre'||(sport!=='nfl'&&sport!=='cfb'&&sport!=='nhl')) return '';
  const per=summaryLeaderList(g,s);
  let all=g.teams.flatMap((t,i)=>msFrom(per[i]||[],t.name));
  if(!all.length&&(sport==='nfl'||sport==='cfb')) all=g.teams.flatMap(t=>msFrom(t.sl||[],t.name));
  all=all.filter(m=>!msPlayerBlocked(m,s));
  all=all.filter(m=>!msNeedsCheck(m,s));
  if(!all.length) return '';
  all.sort((a,b)=>a.s-b.s);
  return stSec('Milestone watch',all.slice(0,2).map(m=>{
    const t=g.teams.find(x=>x.name===m.tm), col=readableTeamColor(t?.color);
    const pct=m.tgt?Math.max(2,Math.min(100,m.cur/m.tgt*100)):0;
    return '<div class="dp-ms"><div class="dp-mst"><span>🎯 '+esc(m.long)+'</span>'+(m.tgt?'<b>'+Number(m.cur).toLocaleString()+' / '+Number(m.tgt).toLocaleString()+'</b>':'')+'</div>'+(m.tgt?'<div class="dp-msb"><i style="width:'+pct.toFixed(1)+'%;background:'+col+'"></i></div>':'')+'</div>';
  }).join(''));
}
function dpChips(g,sk){
  const out=[];
  try{if(sk?.card) out.push(sk.card);}catch{}
  try{const sr=cardStreak(g); if(sr) out.push(sr);}catch{}
  try{const ms=cardMilestone(g); if(ms?.card) out.push('🎯 '+ms.card);}catch{}
  return [...new Set(out)].slice(0,3);
}
function stakesHeader(g,s){
  try{ if(upsetLabel(g)) return 'Upset watch'; }catch{}
  let sk=null; try{ sk=storyStakes(g); }catch{}
  const txt=((sk?.card||'')+' '+(sk?.long||'')).toLowerCase();
  const st=ST_PATH[sport]?stNow(sport):null;
  const [A,B]=st?g.teams.map(t=>stFind(st,t)):[null,null];
  if(sport==='cfb'){
    const hl=(Array.isArray(g.notes)?g.notes:[]).map(n=>n?.headline).filter(Boolean)[0]||'';
    if(/playoff/i.test(hl)||/playoff/.test(txt)) return 'Playoff implications';
  }
  if(sk && /playoff|seed|wild card|play-in|clinched|eliminated|division lead/.test(txt)) {
    if(/division lead/.test(txt)) return 'Division battle';
    return 'Playoff implications';
  }
  if(A&&B&&A.div&&A.div===B.div) return 'Division battle';
  const streak3=g.teams.some((t,i)=>{
    const x=st?stFind(st,t):null; let so=streakOf(x);
    if(!so&&s){ const lf=byTeams(g,s.lastFiveGames||[])[i]; const ev=(lf?.events||[]).filter(e=>e.gameResult).slice().sort((a,b)=>new Date(b.gameDate)-new Date(a.gameDate)); if(ev.length){let n=0;while(n<ev.length&&ev[n].gameResult===ev[0].gameResult)n++; so={w:ev[0].gameResult==='W',n};} }
    return so && (so.w?so.n>=3:so.n>=3);
  });
  if(streak3) return 'Streak on the line';
  return 'The stakes';
}
const teamFormCache=new Map();
function formFromSchedule(tid,datas){
  const seen=new Set(), out=[];
  for(const d of datas){
    for(const e of (d&&d.events)||[]){
      const c=(e.competitions||[])[0]; if(!c||seen.has(String(e.id))) continue;
      const st=c.status&&c.status.type; if(!st||!(st.completed||st.state==='post')) continue;
      const comps=c.competitors||[];
      const me=comps.find(x=>String(x.id)===String(tid)||String(x.team&&x.team.id)===String(tid));
      if(!me) continue;
      const op=comps.find(x=>x!==me);
      const sv=x=>{const v=x&&x.score; const n=parseFloat(v&&typeof v==='object'?v.value!=null?v.value:v.displayValue:v); return Number.isFinite(n)?n:null;};
      let res=null;
      if(me.winner===true) res='W'; else if(op&&op.winner===true) res='L';
      else { const a=sv(me), b=sv(op); if(a!=null&&b!=null) res=a>b?'W':a<b?'L':'T'; }
      if(!res) continue;
      seen.add(String(e.id));
      const ms=x=>{const v=x&&x.score; return v&&typeof v==='object'?(v.displayValue!=null?v.displayValue:v.value):v;};
      out.push({id:String(e.id), date:e.date, res:res, opp:(op&&op.team&&op.team.abbreviation)||'', atVs:c.neutralSite?'vs':me.homeAway==='away'?'@':'vs', score:(ms(me)!=null&&ms(op)!=null)?ms(me)+'-'+ms(op):''});
    }
  }
  out.sort((a,b)=>new Date(a.date)-new Date(b.date));
  return out;
}
function ensureTeamForm(sp,tid,g){
  if(!tid||!SPORTS[sp]||sp==='ufc') return;
  const k=sp+':'+tid, cur=teamFormCache.get(k);
  if(cur) return;
  teamFormCache.set(k,{state:'loading',games:[]});
  const base=API+SPORTS[sp].path+'/teams/'+encodeURIComponent(tid)+'/schedule';
  // default + regular season + postseason (CFB default only returns the current postseason)
  Promise.all([getJSON(base).catch(()=>null), getJSON(base+'?seasontype=2').catch(()=>null), getJSON(base+'?seasontype=3').catch(()=>null)]).then(ds=>{
    teamFormCache.set(k,{state:ds.some(Boolean)?'ok':'err', games:formFromSchedule(tid,ds)});
    try{
      const d=$('detail');
      if(sport===sp&&d&&d.open&&String(detailGameId)===String(g.id)){
        const el=$('story'); const cur=games.find(x=>String(x.id)===String(g.id))||g;
        if(el&&cur.state!=='post'){ const memo=summaryMemo.get(sp+':'+g.id); const h=storyHTML(cur,memo&&memo.data||null); el.innerHTML=h; el.hidden=!h; dpSync(); }
      }
    }catch(e){}
  });
}
function stakesFormRows(g,s){
  const st=ST_PATH[sport]?stNow(sport):null;
  const lfAll=s?byTeams(g,s.lastFiveGames||[]):[null,null];
  const rows=g.teams.map((t,i)=>{
    const x=st?stFind(st,t):null;
    let ev=(lfAll[i]?.events||[]).filter(e=>e.gameResult).slice().sort((a,b)=>new Date(a.gameDate)-new Date(b.gameDate)).map(e=>({res:String(e.gameResult).toUpperCase(),opp:e.opponent?.abbreviation||'',atVs:e.atVs||'',score:e.score||''}));
    if(!ev.length&&t.tid){
      const fk=sport+':'+t.tid, fc=teamFormCache.get(fk);
      if(!fc) ensureTeamForm(sport,String(t.tid),g);
      else if(fc.state==='ok') ev=fc.games.filter(x=>x.id!==String(g.id)).map(x=>({res:x.res,opp:x.opp,atVs:x.atVs,score:x.score}));
    }
    ev=ev.slice(-5);
    let form='';
    if(ev.length){
      form='<span class="sk-form" aria-label="Last '+ev.length+' games, oldest to newest">'+ev.map(e=>{const r=e.res;const c=r==='W'?'w':r==='L'?'l':'t';return '<i class="sk-dot '+c+'" title="'+esc((e.atVs||'')+' '+(e.opp||'')+' '+r+(e.score?' '+e.score:''))+'">'+esc(r)+'</i>';}).join('')+'</span>';
    }else{
      let so=streakOf(x), sk='';
      if(so) sk=so.n===1?(so.w?'Won last game':'Lost last game'):(so.w?'Won ':'Lost ')+so.n+' straight';
      if(sk) form='<span class="sk-txt '+(so.w?'w':'l')+'">'+esc(sk)+'</span>';
    }
    const home=t.home||x?.home||'', road=t.road||x?.road||'';
    const isHome=t.homeAway? t.homeAway==='home' : i===1;
    let split='';
    if(isHome&&home) split='Home '+home;
    else if(!isHome&&road) split='Road '+road;
    else split=[home&&'Home '+home,road&&'Road '+road].filter(Boolean).join(' · ');
    if(!form&&!split) return '';
    return '<div class="sk-row"><b style="color:'+readableTeamColor(t.color)+'">'+esc(t.name)+'</b>'+(form||'<span></span>')+'<span class="sk-split">'+esc(split)+'</span></div>';
  });
  return rows.filter(Boolean).join('');
}
function stakesH2H(g,s){
  if(!s) return '';
  const ser=(s.seasonseries||[]).find(x=>x.type==='season')||(s.seasonseries||[])[0];
  let series='', last='';
  if(ser){
    series=ser.summary||'';
    const past=(ser.events||[]).filter(e=>String(e.id)!==String(g.id)&&(e.statusType?.completed||e.statusType?.state==='post'||e.status==='post')).sort((a,b)=>new Date(b.date)-new Date(a.date));
    const e=past[0];
    if(e){
      const cs=e.competitors||[], sc=c=>{const v=c?.score; return v&&typeof v==='object'?(v.displayValue??v.value):v;};
      const w=cs.find(c=>c.winner), l=cs.find(c=>!c.winner);
      if(w&&l&&sc(w)!=null&&sc(l)!=null&&sc(w)!==''&&sc(l)!=='') last='Last: '+(w.team?.abbreviation||'')+' '+sc(w)+'-'+sc(l)+(l.homeAway==='home'?' @ ':' vs ')+(l.team?.abbreviation||'');
      else{
        const aw=cs.find(c=>c.homeAway==='away'), hm=cs.find(c=>c.homeAway==='home');
        if(aw&&hm&&sc(aw)!=null&&sc(hm)!=null) last='Last: '+(aw.team?.abbreviation||'')+' '+sc(aw)+' @ '+(hm.team?.abbreviation||'')+' '+sc(hm);
      }
    }
  }
  if(!last){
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
    if(best){const e=best.e; last='Last: '+best.me+' '+e.score+' '+(e.atVs||'vs')+' '+(e.opponent?.abbreviation||'');}
  }
  const bits=[series,last].filter(Boolean);
  return bits.length?'<div class="sk-h2h">'+esc(bits.join(' · '))+'</div>':'';
}
function storyHTML(g,s){
  if(sport==='ufc'||g.state==='post') return '';
  const out=[];
  try{
    let sk=null; try{sk=storyStakes(g);}catch{}
    const head=stakesHeader(g,s);
    let line=sk?.long||'';
    const hl0=(Array.isArray(g.notes)?g.notes:[]).map(n=>n?.headline).filter(Boolean)[0]||'';
    if(line && hl0 && line.toLowerCase().indexOf(hl0.toLowerCase().slice(0,18))>=0){
      const formBits=[];
      try{
        g.teams.forEach((t,i)=>{
          const x=ST_PATH[sport]?stFind(stNow(sport),t):null;
          const so=x&&typeof streakOf==='function'?streakOf(x):null;
          if(so&&so.n) formBits.push((t.nick||t.name)+' '+(so.w?'won ':'lost ')+so.n+' straight');
        });
      }catch{}
      line=formBits.length?formBits.join(' · ')+'.':'';
    }
    const chips=dpChips(g,sk).filter(c=>!(sk?.card&&c===sk.card)).filter(c=>!/straight|lost \d/i.test(c));
    const form=stakesFormRows(g,s);
    const h2h=stakesH2H(g,s);
    if(line||chips.length||form||h2h){
      const ca=rtHex(g.teams[0].color), ch=rtHex(g.teams[1].color);
      out.push('<div class="dp-hero sk-card" style="--ha:'+rtA(ca,.45)+';--hb:'+rtA(ch,.45)+'"><div class="dp-hk">'+esc(head)+'</div>'
        +(line?'<div class="dp-hh">'+esc(line)+'</div>':'')
        +(chips.length?'<div class="dp-chips">'+chips.map(c=>'<span class="dp-chip">'+esc(c)+'</span>').join('')+'</div>':'')
        +((form||h2h)?'<div class="sk-div"></div>':'')
        +form+h2h+'</div>');
    }
  }catch{}
  for(const f of [milestoneHTML,keyMatchupHTML]){try{const h=f(g,s);if(h)out.push(h)}catch{}}
  return out.join('');
}
function refreshOpenDetail(){
  const d=$('detail');
  if(!d.open||detailGameId==null||!d.classList.contains('dp-mode'))return;
  const g=games.find(x=>String(x.id)===String(detailGameId));
  if(!g)return;
  if(sport==='ufc'){dpLive(g);return;}
  if(g.state==='post'){
    for(const id of ['story','injuries','popup-news','dp-ov-load']) $(id)?.remove();
  }
  const bp=d.querySelector('.dp-panel[data-panel="bets"]');
  if(bp && typeof window.__v3OddsTabHTML==='function'){
    const freshOdds=window.__v3OddsTabHTML(g,g._laSport||sport);
    if(freshOdds && bp.__v22OddsSig!==freshOdds){ bp.__v22OddsSig=freshOdds; bp.innerHTML=freshOdds; } // v2.2: avoid needless DOM rebuild while scrolling
  }
  refreshPopupNews();
  const bar=d.querySelector('#odds-bar');
  if(bar){
    const tmp=document.createElement('div');
    tmp.innerHTML=oddsBarHTML(g,g.total);
    const fresh=tmp.firstElementChild;
    if(fresh&&fresh.outerHTML!==bar.outerHTML&&!bar.querySelector('[data-ou-summary]')) bar.replaceWith(fresh);
  }
  const wx=indoorSport()?'':(g.weatherLong||g.weather||'');
  const row=$('dp-wx');
  if(wx){
    if(row){const v=row.querySelector('.dp-fv'); if(v&&v.textContent!==wx) v.textContent=wx;}
    else{
      const facts=d.querySelector('.dp-facts');
      if(facts){
        const r=document.createElement('div'); r.className='dp-fr'; r.id='dp-wx';
        r.innerHTML='<span class="dp-fk">Weather</span><span><span class="dp-fv"></span></span>'; r.querySelector('.dp-fv').textContent=wx;
        const espn=$('dp-espn'), calB=facts.querySelector('.dp-cal-info'); if(espn) facts.insertBefore(r,espn); else if(calB) facts.insertBefore(r,calB); else facts.appendChild(r);
      }
    }
  }else if(row) row.remove();
  dpLive(g);
  if(g.state==='in'){dpLoadPlays(g);dpLoadScoring(g);}
  dpSync();
}
const spOpen=new Set();
function spPeriodLabel(n){
  n=+n||0; if(!n) return '';
  if(sport==='nhl') return n<=3?'P'+n:(n===4?'OT':'OT'+(n-3));
  return n<=4?'Q'+n:(n===5?'OT':'OT'+(n-4));
}
function scoringPlaysHTML(g,data){
  const plays=Array.isArray(data?.scoringPlays)?data.scoringPlays.filter(p=>p&&(p.text||p.type?.text)):[];
  if(!plays.length) return '';
  const rows=plays.map(p=>{
    const when=[spPeriodLabel(p.period?.number),p.clock?.displayValue||''].filter(Boolean).join(' ');
    const tid=String(p.team?.id||'');
    const t=g.teams.find(x=>tid&&String(x.tid)===tid)||g.teams.find(x=>p.team?.abbreviation&&x.name===p.team.abbreviation);
    const abbr=t?.name||p.team?.abbreviation||'';
    const col=rtHex(t?.color||p.team?.color||'94a3b8');
    const aw=p.awayScore, hm=p.homeScore;
    const scTxt=(aw!=null&&hm!=null)?esc(g.teams[0].name)+' '+esc(aw)+'–'+esc(hm):'';
    return '<div class="sp-row"><span class="sp-when">'+esc(when)+'</span><span class="sp-tm" style="--tc:'+col+'"><i></i>'+esc(abbr)+'</span><span class="sp-txt">'+esc(p.text||p.type?.text||'')+'</span><span class="sp-sc">'+scTxt+'</span></div>';
  }).join('');
  const open=spOpen.has(sport+':'+g.id);
  return '<details class="sp-acc"'+(open?' open':'')+' data-sp-key="'+esc(sport+':'+g.id)+'"><summary><span>Scoring Plays <b>('+plays.length+')</b></span><span class="sp-car" aria-hidden="true">▾</span></summary><div class="sp-list">'+rows+'</div></details>';
}
function findPlayTextById(data, playId) {
  if (!data || !playId) return '';
  const pid = String(playId);
  for (const p of data.scoringPlays || []) if (String(p.id) === pid) return p.text || p.type?.text || '';
  for (const p of data.plays || []) if (String(p.id) === pid) return p.text || p.type?.text || '';
  const drives = [...(data.drives?.previous || []), ...(data.drives?.current ? [data.drives.current] : [])];
  for (const dr of drives) {
    for (const p of dr.plays || []) if (String(p.id) === pid) return p.text || p.type?.text || '';
  }
  return '';
}
function analyzeWinProb(g, data) {
  const raw = Array.isArray(data?.winprobability) ? data.winprobability : [];
  const pts = raw.map(p => ({
    h: typeof p.homeWinPercentage === 'number' ? Math.max(0, Math.min(1, p.homeWinPercentage)) : null,
    playId: p.playId || ''
  })).filter(p => p.h !== null);
  if (pts.length < 3) return null;
  let maxDelta = 0, maxIdx = -1;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.abs(pts[i].h - pts[i - 1].h);
    if (d > maxDelta) { maxDelta = d; maxIdx = i; }
  }
  let swing = null;
  if (maxIdx > 0 && maxDelta >= 0.05) {
    const dirHome = pts[maxIdx].h > pts[maxIdx - 1].h;
    const team = dirHome ? g.teams[1] : g.teams[0];
    const pct = Math.round(maxDelta * 100);
    const playTxt = playCleanText(findPlayTextById(data, pts[maxIdx].playId), true);
    swing = { team, pct, idx: maxIdx, text: playTxt };
  }
  return { pts, swing };
}
function indexPlaysById(data) {
  const map = new Map();
  if (!data) return map;
  const add = p => {
    if (!p || p.id == null) return;
    const pid = String(p.id);
    if (!map.has(pid)) map.set(pid, p);
  };
  for (const p of data.scoringPlays || []) add(p);
  for (const p of data.plays || []) add(p);
  const drives = [...(data.drives?.previous || []), ...(data.drives?.current ? [data.drives.current] : [])];
  for (const dr of drives) for (const p of dr.plays || []) add(p);
  return map;
}
let _donutScrubSeq = 0;
function winProbChartHTML(g, data) {
  const wp = analyzeWinProb(g, data);
  if (!wp) return '';
  const { pts, swing } = wp;
  const A = g.teams[0], H = g.teams[1];
  const colA = readableTeamColor(A.color) || '#f97316';
  const colH = readableTeamColor(H.color) || '#22d3ee';
  const W = 320, Ht = 96, padX = 8, padY = 8;
  const innerW = W - padX * 2, innerH = Ht - padY * 2;
  const xy = (i, h) => [padX + (i / (pts.length - 1)) * innerW, padY + (1 - h) * innerH];
  const coords = pts.map((p, i) => xy(i, p.h));
  const pathD = coords.map((c, i) => (i === 0 ? 'M' : 'L') + c[0].toFixed(1) + ' ' + c[1].toFixed(1)).join(' ');
  const midY = padY + innerH / 2;
  const areaD = pathD + ' L' + coords[coords.length - 1][0].toFixed(1) + ' ' + midY.toFixed(1) + ' L' + coords[0][0].toFixed(1) + ' ' + midY.toFixed(1) + ' Z';
  const last = pts[pts.length - 1];
  const endH = Math.round(last.h * 100);
  const endLabel = endH >= 50 ? (H.name + ' ' + endH + '%') : (A.name + ' ' + (100 - endH) + '%');
  const endCol = endH >= 50 ? colH : colA;

  // Lead-change indices & crisp HTML overlay diamonds (never stretched by SVG aspect ratio)
  const flipIdxs = [];
  let flipMarksHTML = '';
  for (let i = 1; i < pts.length; i++) {
    const prevSide = pts[i - 1].h >= 0.5 ? 1 : -1;
    const curSide = pts[i].h >= 0.5 ? 1 : -1;
    if (prevSide !== curSide) {
      flipIdxs.push(i);
      const lxPct = (coords[i][0] / W) * 100;
      const lyPct = (midY / Ht) * 100;
      flipMarksHTML += '<i class="donut-flip-mk" style="left:' + lxPct.toFixed(2) + '%;top:' + lyPct.toFixed(2) + '%"></i>';
    }
  }
  const tpMarkHTML = swing
    ? '<i class="donut-tp-mk" style="left:' + ((coords[swing.idx][0] / W) * 100).toFixed(2) + '%;top:' + ((coords[swing.idx][1] / Ht) * 100).toFixed(2) + '%"></i>'
    : '';

  const playIndex = indexPlaysById(data);
  const scrubPts = pts.map((p, i) => {
    const po = p.playId ? playIndex.get(String(p.playId)) : null;
    const when = po ? [spPeriodLabel(po.period?.number), po.clock?.displayValue || ''].filter(Boolean).join(' ') : '';
    const score = (po && po.awayScore != null && po.homeScore != null)
      ? (A.name + ' ' + po.awayScore + '–' + po.homeScore + ' ' + H.name)
      : '';
    const rawTxt = (i === swing?.idx && swing.text) ? swing.text : (po ? (playCleanText(po.text || po.type?.text || '', true) || '') : '');
    return {
      h: p.h,
      t: rawTxt.slice(0, 200),
      when,
      score,
      tp: !!(swing && i === swing.idx),
      flip: flipIdxs.includes(i),
    };
  });

  const defaultIdx = swing ? swing.idx : (pts.length - 1);
  const uid = String(g.id) + ':' + (++_donutScrubSeq);
  if (typeof window.__donutRegisterScrub === 'function') {
    window.__donutRegisterScrub(uid, {
      gid: String(g.id),
      home: H.name, away: A.name, colH, colA,
      W, Ht, padX, padY, innerW, innerH,
      defaultIdx,
      pts: scrubPts,
    });
  }

  const dp = scrubPts[defaultIdx] || { h: last.h, t: '', when: '', score: '', tp: false, flip: false };
  const dpHP = Math.round(dp.h * 100), dpAP = 100 - dpHP;
  const defXPct = ((coords[defaultIdx][0] / W) * 100).toFixed(3);
  const defYPct = ((coords[defaultIdx][1] / Ht) * 100).toFixed(3);
  const dpTag = dp.tp ? '⚡ Turning Point' : dp.flip ? '◆ Lead Flip' : 'Momentum';
  const dpTxt = dp.t || (dp.when ? (dp.when + (dp.score ? ' · ' + dp.score : '')) : (A.name + ' ' + dpAP + '% vs ' + H.name + ' ' + dpHP + '%'));
  const kmBtns = (swing ? '<button type="button" class="donut-km-btn" data-donut-jump="' + swing.idx + '">⚡ Turning Pt</button>' : '')
    + flipIdxs.slice(0, 2).map((fi, n) => '<button type="button" class="donut-km-btn flip" data-donut-jump="' + fi + '">◆ Flip ' + (n + 1) + '</button>').join('')
    + '<button type="button" class="donut-km-btn reset" data-donut-scrub-reset hidden>↺ Reset</button>';

  return '<section class="dp-sec wp-chart-card donut-wp-card" data-donut-uid="' + esc(uid) + '" data-donut-cur="' + defaultIdx + '">'
    + '<div class="wp-ch-hdr"><span class="wp-ch-t">Win Probability' + (flipIdxs.length ? ' · ' + flipIdxs.length + ' flip' + (flipIdxs.length === 1 ? '' : 's') : '') + '</span><span class="wp-ch-end" style="color:' + endCol + '">' + esc(endLabel) + '</span></div>'
    + '<div class="wp-ch-wrap">'
    +   '<div class="wp-ch-axis"><span style="color:' + colH + '">' + esc(H.name) + '</span><span>50%</span><span style="color:' + colA + '">' + esc(A.name) + '</span></div>'
    +   '<div class="donut-ch-stage" role="slider" aria-label="Scrub win probability timeline" aria-valuemin="1" aria-valuemax="' + pts.length + '" aria-valuenow="' + (defaultIdx + 1) + '">'
    +     '<svg class="wp-svg" viewBox="0 0 ' + W + ' ' + Ht + '" preserveAspectRatio="none" aria-hidden="true">'
    +       '<defs><linearGradient id="wpG-' + esc(g.id) + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="' + colH + '" stop-opacity=".35"/><stop offset="50%" stop-color="' + colH + '" stop-opacity=".04"/><stop offset="50%" stop-color="' + colA + '" stop-opacity=".04"/><stop offset="100%" stop-color="' + colA + '" stop-opacity=".35"/></linearGradient></defs>'
    +       '<line x1="' + padX + '" y1="' + midY.toFixed(1) + '" x2="' + (W - padX) + '" y2="' + midY.toFixed(1) + '" stroke="rgba(148,163,184,.35)" stroke-dasharray="3 3" stroke-width="1" vector-effect="non-scaling-stroke"/>'
    +       '<path d="' + areaD + '" fill="url(#wpG-' + esc(g.id) + ')"/>'
    +       '<path d="' + pathD + '" fill="none" stroke="' + endCol + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'
    +     '</svg>'
    +     '<div class="donut-ch-overlay">'
    +       flipMarksHTML + tpMarkHTML
    +       '<div class="donut-needle" style="left:' + defXPct + '%"><span class="donut-needle-knob"></span></div>'
    +       '<span class="donut-needle-dot" style="left:' + defXPct + '%;top:' + defYPct + '%"></span>'
    +       '<div class="donut-callout' + (dp.tp ? ' is-tp' : dp.flip ? ' is-flip' : '') + '" style="left:' + Math.max(22, Math.min(78, +defXPct)).toFixed(2) + '%">'
    +         '<div class="donut-co-odds">'
    +           '<span class="donut-co-tm' + (dpAP >= dpHP ? ' lead' : '') + '" data-co-a style="color:' + colA + '">' + esc(A.name) + ' ' + dpAP + '%</span>'
    +           '<span class="donut-co-tm' + (dpHP >= dpAP ? ' lead' : '') + '" data-co-h style="color:' + colH + '">' + esc(H.name) + ' ' + dpHP + '%</span>'
    +         '</div>'
    +         '<div class="donut-co-meta">'
    +           '<span data-co-when>' + esc(dp.when || ('Play ' + (defaultIdx + 1) + '/' + pts.length)) + '</span>'
    +           '<span data-co-score>' + esc(dp.score || (dp.tp ? '⚡ Turning Pt' : dp.flip ? '◆ Lead Flip' : '')) + '</span>'
    +         '</div>'
    +       '</div>'
    +     '</div>'
    +   '</div>'
    + '</div>'
    + '<div class="donut-km-bar"><span class="donut-km-hint">↔ Drag needle</span><span class="donut-km-chips">' + kmBtns + '</span></div>'
    + '<div class="donut-play-bar' + (dp.tp ? ' is-tp' : dp.flip ? ' is-flip' : '') + '" aria-live="polite">'
    +   '<div class="donut-play-head"><span data-play-tag>' + dpTag + '</span><span class="donut-play-idx" data-play-idx>Play ' + (defaultIdx + 1) + '/' + pts.length + '</span></div>'
    +   '<div class="donut-play-txt" data-play-txt>' + esc(dpTxt) + '</div>'
    + '</div>'
    + '</section>';
}
function postgameRecapHTML(g, data, dSp) {
  const A = g.teams[0], H = g.teams[1];
  const sa = parseFloat(A.score) || 0, sh = parseFloat(H.score) || 0;
  const winIdx = sh > sa ? 1 : 0;
  const winT = g.teams[winIdx], losT = g.teams[1 - winIdx];

  // 1. Game MVP from data.leaders (winning team's top performer) or g.leaders
  let mvpText = '';
  const sumLeaders = Array.isArray(data?.leaders) ? data.leaders : [];
  const teamBlock = sumLeaders.find(b => String(b.team?.id) === String(winT.tid) || b.team?.abbreviation === winT.name) || sumLeaders[0];
  if (teamBlock?.leaders?.length) {
    const topCat = teamBlock.leaders[0];
    const topAth = topCat?.leaders?.[0];
    if (topAth?.athlete?.displayName) {
      mvpText = topAth.athlete.displayName + (topAth.displayValue ? ' · ' + topAth.displayValue : '');
    }
  }
  if (!mvpText) {
    const wLeads = (g.leaders && g.leaders[winIdx]) || (g.leaders || []).flat();
    if (wLeads && wLeads[0]) mvpText = wLeads[0].who + ' · ' + wLeads[0].val + ' ' + wLeads[0].cat;
  }

  // 2. Biggest turning point from winprobability
  const wp = analyzeWinProb(g, data);
  const tpText = wp?.swing ? (wp.swing.team.name + ' +' + wp.swing.pct + '%' + (wp.swing.text ? ' — ' + wp.swing.text.slice(0, 90) : '')) : '';

  // 3. Vegas / O-U result summary
  let vegasText = '';
  if (typeof window.__v3VegasReport === 'function') {
    const vr = window.__v3VegasReport(g, dSp);
    if (vr) {
      const bits = [];
      if (vr.spreadText) bits.push(vr.spreadText);
      if (vr.ouText) bits.push(vr.ouText);
      vegasText = bits.join(' · ');
    }
  }
  if (!vegasText && (g.spread || g.total)) {
    const totPts = sa + sh;
    const ouRes = g.total ? (totPts > +g.total ? 'OVER ' + g.total + ' (' + totPts + ')' : totPts < +g.total ? 'UNDER ' + g.total + ' (' + totPts + ')' : 'PUSH ' + g.total) : '';
    vegasText = [g.spread ? 'Line: ' + g.spread : '', ouRes].filter(Boolean).join(' · ');
  }

  const rows = [];
  if (mvpText) rows.push('<div class="pg-rec-row"><span class="pg-rec-k">🏆 Game MVP</span><span class="pg-rec-v">' + esc(mvpText) + '</span></div>');
  if (tpText) rows.push('<div class="pg-rec-row"><span class="pg-rec-k">⚡ Turning Point</span><span class="pg-rec-v">' + esc(tpText) + '</span></div>');
  if (vegasText) rows.push('<div class="pg-rec-row"><span class="pg-rec-k">🎲 Line &amp; Total</span><span class="pg-rec-v">' + esc(vegasText) + '</span></div>');
  if (!rows.length) return '';

  const winCol = readableTeamColor(winT.color) || '#22d3ee';
  return '<section class="dp-sec pg-recap-card" style="--wc:' + winCol + '">'
    + '<div class="pg-rec-hdr"><span>POSTGAME RECAP</span><strong>' + esc(winT.name) + ' ' + esc(winT.score) + '–' + esc(losT.score) + ' ' + esc(losT.name) + '</strong></div>'
    + rows.join('')
    + '</section>';
}
async function dpLoadBrownieOverview(g) {
  if (!g || sport === 'ufc') return;
  const chartEl = $('dp-wp-chart');
  const recapEl = $('dp-post-recap');
  if (!chartEl && !recapEl) return;
  try {
    const data = await getSummary(g);
    if (String(detailGameId) !== String(g.id)) return;
    if (chartEl && $('dp-wp-chart') === chartEl) {
      const ch = winProbChartHTML(g, data);
      chartEl.innerHTML = ch;
      chartEl.hidden = !ch;
      if (ch && typeof window.__donutInitScrubCard === 'function') window.__donutInitScrubCard(chartEl);
    }
    if (recapEl && $('dp-post-recap') === recapEl) {
      const rc = postgameRecapHTML(g, data, g._laSport || sport);
      recapEl.innerHTML = rc;
      recapEl.hidden = !rc;
    }
  } catch {
    if (recapEl && $('dp-post-recap') === recapEl) recapEl.remove();
  }
}
async function dpLoadScoring(g){
  const el=$('dp-scoring');
  if(!el||!g) return;
  if(g.state==='pre'||sport==='ufc'){el.innerHTML='';return;}
  try{
    const data=await getSummary(g);
    if($('dp-scoring')!==el||String(detailGameId)!==String(g.id)) return;
    const h=scoringPlaysHTML(g,data);
    if(el.innerHTML!==h) el.innerHTML=h;
  }catch{}
}
function playCleanText(t,stripClock){
  let x=String(t||'').replace(/\u00a0/g,' ');
  if(stripClock) x=x.replace(/^\s*\(\d{1,2}:\d{2}\)\s*/,'');
  x=x.replace(/\(\s*\(\d{1,2}:\d{2}\)\s*/g,'(');
  x=x.replace(/\s+/g,' ').replace(/\s+([,.;:])/g,'$1').replace(/,(?=\S)/g,', ').replace(/\s+,/g,',').trim();
  return x;
}
function playKind(text,typeText,sp){
  const raw=(String(typeText||'')+' '+String(text||''));
  const t=raw.toLowerCase().replace(/[\u2018\u2019]/g,"'");
  const review=/\bchalleng(e|ed|es)\b|under (automatic )?review|official review|booth review|ruling on the field|play stands|(play|call)( is)? overturned|\breversed\b|reviewed/.test(t);
  // baseball foul balls are NOT fouls
  const ft=t.replace(/foul balls?/g,' ').replace(/foul(s|ed)? off/g,' ').replace(/foul tip/g,' ').replace(/\bno foul\b/g,' ').replace(/fouled out/g,' ');
  let flag=/\bpenalt(y|ies)\b|\bflag(ged)?\b|\bholding\b|pass interference|false start|\boffside\b|encroachment|roughing|unnecessary roughness|unsportsmanlike|face ?mask|\billegal\b|intentional grounding|delay of game|personal foul|neutral zone infraction|too many men|\bflagrant\b|technical foul|shooting foul|offensive foul|personal foul|\bfoul(s|ed)?\b|\btripping\b|\bhooking\b|\bslashing\b|\bboarding\b|high-sticking|cross-checking|\binterference\b/.test(ft);
  if(sp==='mlb') flag=/\bpenalt(y|ies)\b|catcher'?s interference|\bbalk\b/.test(ft) && !/foul/.test(ft.replace(/foul/g,'')) ? /\bpenalt(y|ies)\b|catcher'?s interference/.test(ft) : /\bpenalt(y|ies)\b|catcher'?s interference/.test(ft);
  const foulWord=sp==='nba'||sp==='wnba'||/\bfoul/.test(ft)&&sp!=='nfl'&&sp!=='cfb'&&sp!=='nhl';
  return {review:review, flag:flag, challengeWord:/challeng/.test(t), foulWord:foulWord};
}
function playBadgesHTML(k){
  let h='';
  if(k.review) h+='<span class="pl-badge pl-b-rv">'+(k.challengeWord?'CHALLENGE':'REVIEW')+'</span>';
  if(k.flag) h+='<span class="pl-badge pl-b-fl">'+(k.foulWord?'FOUL':'&#128681; FLAG')+'</span>';
  return h;
}
function playKindCls(k){ return k.review?' pl-rv':(k.flag?' pl-fl':''); }
function summaryPlays(data){
  if(Array.isArray(data?.plays)&&data.plays.length) return data.plays;
  const drives=data?.drives||{}, list=[];
  for(const d of drives.previous||[]) for(const p of d.plays||[]) list.push(p);
  for(const p of drives.current?.plays||[]) list.push(p);
  return list;
}
function isScoringPlay(p){
  if(!p) return false;
  if(p.scoringPlay) return true;
  return /\b(touchdown|field goal is good|extra point is good|safety|home run|scores|goal\b|makes .* (three|3-pt|jumper|layup|dunk|free throw))/i.test(String(p.text||''));
}
let _dpLastPlaysCache=[];
const DP_PLAYS_CAP=3;
let dpPlaysExpanded=false;
function renderDpPlaysList(el){
  if(!el) return;
  const all=_dpLastPlaysCache;
  if(!all.length){el.hidden=true;el.innerHTML='';dpSync();return;}
  const scoring=all.filter(isScoringPlay);
  const pool=(dpScoringOnly?scoring:all);
  const shown=(dpPlaysExpanded?pool:pool.slice(-DP_PLAYS_CAP)).slice().reverse(); // v2.2: last 3 by default, Show more reveals the rest
  const hiddenN=pool.length-Math.min(pool.length,DP_PLAYS_CAP);
  const rows=shown.length?shown.map(p=>{
    const per=p.period?.displayValue||(p.period?.number?(typeof spPeriodLabel==='function'&&['nba','nhl','nfl','cfb'].includes(sport)?spPeriodLabel(p.period.number):String(p.period.number)):'');
    const clk=p.clock?.displayValue||'';
    const k=playKind(p.text,p.type?.text,sport);
    const score=isScoringPlay(p);
    const meta=(per?'<span class="pl-chip pl-per">'+esc(per)+'</span>':'')+(clk?'<span class="pl-chip pl-clk">'+esc(clk)+'</span>':'')+(score?'<span class="pl-badge pl-b-sc">SCORE</span>':'')+playBadgesHTML(k);
    return '<div class="dp-play'+playKindCls(k)+(score?' pl-sc':'')+'">'+(meta?'<div class="dp-play-meta">'+meta+'</div>':'')+'<div class="dp-play-txt">'+esc(playCleanText(p.text,!!clk))+'</div></div>';
  }).join(''):'<div class="dp-play"><div class="dp-play-txt" style="color:#94a3b8">No scoring plays yet.</div></div>';
  el.innerHTML='<div class="dp-plays-hd"><h4>Recent plays</h4></div><div class="dp-play-list">'+rows+'</div>'+(hiddenN>0?'<button type="button" class="dp-plays-more" data-dp-plays-more aria-expanded="'+dpPlaysExpanded+'">'+(dpPlaysExpanded?'Show less':(dpScoringOnly?'Show more ('+hiddenN+' more scoring)':'Show more ('+hiddenN+' more)'))+'</button>':'');
  el.hidden=false; document.body.classList.remove('no-ticker');
  dpSync();
}
async function dpLoadPlays(g){
  const el=$('dp-plays');
  if(!el) return;
  try{
    const data=await getSummary(g);
    if($('dp-plays')!==el) return;
    _dpLastPlaysCache=summaryPlays(data).filter(p=>p&&p.text);
    renderDpPlaysList(el);
  }catch{el.hidden=true;}
}
function dpLive(g){
  const d=$('detail');
  if(!g||!d.open||!d.classList.contains('dp-mode')||String(detailGameId)!==String(g.id)) return;
  const st=$('dp-status'); if(st){const h=rtBadge(g); if(st.innerHTML!==h) st.innerHTML=h;}
  if(sport==='ufc') return;
  for(const i of [0,1]){
    const s=$('dp-s'+i); if(!s) continue;
    const v=String(g.teams[i].score??'');
    if(s.textContent!==v){s.textContent=v; if(g.state==='in'&&!reduceMotion()){s.classList.remove('score-red');void s.offsetWidth;s.classList.add('score-red');}}
    s.classList.toggle('dim',dpLost(g,i));
  }
  const si=$('dp-sit'); if(si){const h=dpSitHTML(g); if(si.innerHTML!==h) si.innerHTML=h;}
  try{dpWPSync(g);}catch(e){}
  for(const i of [0,1]){ const ms=d.querySelector('.dpm-s'+i); if(!ms) continue; const v=String(g.teams[i].score??''); if(ms.textContent!==v) ms.textContent=v; ms.classList.toggle('dim',dpLost(g,i)); }
  const mst=d.querySelector('.dp-mini .dpm-st'); if(mst&&g.state!=='pre'){ const v=String(g.detail||g.stDetail||''); if(v&&mst.textContent!==v) mst.textContent=v; }
}
function ufcDetails(g,cardEl){
  const glowColor=ufcGlow(g);
  $('detail').style.boxShadow='0 0 50px '+glowColor+'99, 0 0 90px '+glowColor+'44, 0 25px 70px #000c';
  $('detail').style.border='2px solid '+glowColor+'77';
  const [R,B]=g.teams, done=g.state==='post', rl=done&&B.winner, bl=done&&R.winner;
  const champ=ufcChampLabel(g,true);
  const fh=t=>t.tid?'https://www.espn.com/mma/fighter/_/id/'+encodeURIComponent(t.tid):'';
  const nm=(t,i,lost)=>{const h=fh(t);const lab=(i?'':'<span class="cdot red"></span>')+esc(t.full||t.name)+(i?'<span class="cdot blue"></span>':'');return '<div class="'+(i?'r':'')+(lost?' lost':'')+'">'+(h?'<a href="'+esc(h)+'" target="_blank" rel="noopener" title="Fighter profile on ESPN">'+lab+'</a>':'<b>'+lab+'</b>')+'<small id="dp-nick'+i+'">'+esc(t.record)+'</small>'+(done&&t.winner?'<em>WINNER</em>':'')+'</div>';};
  const head='<div class="dp-head ufp-head"><div class="dp-top"><span class="dp-lg">'+esc(g.event||'UFC')+'</span><span class="dp-tr"><span id="dp-status">'+rtBadge(g)+'</span><button type="button" class="dp-x" data-dp-close aria-label="Close"><svg class="dx-ic" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M2.5 2.5l9 9M11.5 2.5l-9 9"/></svg></button></span></div>'
    +'<div class="ufp-face">'+ufPhoto(R,'ufp-ph l',rl)+ufPhoto(B,'ufp-ph r',bl)+'<div class="ufp-vs">VS</div></div>'
    +'<div class="ufp-names">'+nm(R,0,rl)+nm(B,1,bl)+'</div>'
    +'<div class="dp-sit">'+[g.weight&&'<span>'+esc(g.weight)+'</span>',g.rounds&&'<span>'+g.rounds+' rounds</span>',champ&&'<span class="uf-gold" style="margin:0">'+esc(champ)+'</span>',g.tv&&'<span style="opacity:.8">📺 '+esc(g.tv)+'</span>'].filter(Boolean).join('')+'</div>'+dpPinsHTML(g)+'</div>';
  const body=[
    done?'<section class="dp-sec" id="fight-result">'+ufcResultHTML(g,null)+'</section>':'',
    done?hlStripHTML(g,'ufc','fight'):'',
    dpRoundsHTML(g),
    '<section class="dp-sec" id="dp-tot"><h4>Tale of the tape</h4><div class="dp-loading">Loading fighter stats…</div></section>',
    done?'':'<section class="dp-sec" id="dp-uodds" hidden></section>',
    dpInfoHTML(g)
  ].join('');
  openFromCard(cardEl,'<div class="dp-stick" style="position:relative">'+head+'</div><div class="dp-panels"><div class="dp-panel" data-panel="ufc">'+body+'</div></div>');
  if(done) loadUfcResult(g);
  dpLoadTape(g);
  if(!done) dpLoadUfcOdds(g);
}
function dpRoundsHTML(g){
  const n=+g.rounds||0; if(!n) return '';
  const p=+g.period||0;
  const cells=Array.from({length:n},(_,i)=>{
    const r=i+1;let cls='dim',sub='';
    if(g.state==='in'){if(r<p){cls='done';sub='done';}else if(r===p){cls='now';sub=g.clock?g.clock+' left':'live';}}
    else if(g.state==='post'&&p){if(r<p){cls='done';sub='done';}else if(r===p){cls='end';sub=g.clock?'ended '+g.clock:'ended';}}
    return '<div class="dp-rd '+cls+'">R'+r+(sub?'<small>'+esc(sub)+'</small>':'')+'</div>';
  }).join('');
  return '<section class="dp-sec"><h4>Rounds'+(g.state==='pre'?' <span class="dp-tag">scheduled</span>':'')+'</h4><div class="dp-rds">'+cells+'</div></section>';
}
async function dpLoadTape(g){
  const el=$('dp-tot'); if(!el) return;
  try{
    const res=await Promise.all(g.teams.map(t=>t.tid?cached('https://site.web.api.espn.com/apis/common/v3/sports/mma/athletes/'+encodeURIComponent(t.tid),720).catch(()=>null):Promise.resolve(null)));
    if($('dp-tot')!==el) return;
    const A=res.map(r=>r?.athlete||null);
    if(!A.some(Boolean)){el.remove();return;}
    A.forEach((a,i)=>{const n=$('dp-nick'+i); if(n&&a?.nickname){const rec=g.teams[i].record; n.textContent=i?(rec?rec+' · ':'')+'"'+a.nickname+'"':'"'+a.nickname+'"'+(rec?' · '+rec:'');}});
    const stat=(a,name)=>a?.statsSummary?.statistics?.find(s=>s.name===name)?.displayValue||'';
    const first=dv=>{const m=String(dv).match(/^(\d+)/);return m?+m[1]:null};
    const inch=s=>{const m=String(s||'').match(/(\d+)'\s*(\d+)/);return m?+m[1]*12+ +m[2]:null};
    const pct=dv=>{const m=String(dv).match(/^(\d+)-(\d+)(?:-(\d+))?/);if(!m)return null;const w=+m[1],l=+m[2],d=+(m[3]||0);return w+l+d?w/(w+l+d):null};
    const last5=r=>Object.values(r?.eventsMap||{}).filter(e=>/^[WLD]$/.test(e.gameResult||'')&&e.gameDate).sort((a,b)=>new Date(b.gameDate)-new Date(a.gameDate)).slice(0,5);
    const rows=[
      ['g','Physical'],
      ['Age',a=>a?.age!=null?String(a.age):''],
      ['Height',a=>a?.displayHeight||'',a=>inch(a?.displayHeight)],
      ['Reach',a=>a?.displayReach||'',a=>parseFloat(a?.displayReach)||null],
      ['Weight',a=>a?.displayWeight||''],
      ['Stance',a=>a?.stance?.text||''],
      ['g','Record'],
      ['Record',a=>stat(a,'wins-losses-draws')||'',a=>pct(stat(a,'wins-losses-draws')),a=>{const p=pct(stat(a,'wins-losses-draws'));return p==null?'':Math.round(p*100)+'%'}],
      ['KO/TKO wins',a=>{const v=first(stat(a,'tkos-tkoLosses'));return v==null?'':String(v)},a=>first(stat(a,'tkos-tkoLosses'))],
      ['Submission wins',a=>{const v=first(stat(a,'submissions-submissionLosses'));return v==null?'':String(v)},a=>first(stat(a,'submissions-submissionLosses'))],
      ['Fighting style',a=>a?.displayFightingStyle||'']
    ];
    let html='<div class="ut-hd"><span class="rv"><span class="ut-e" style="background:#dc2626"></span>'+esc(String(g.teams[0].full||g.teams[0].name).split(' ').slice(-1)[0])+'</span><span class="lb"></span><span class="bv">'+esc(String(g.teams[1].full||g.teams[1].name).split(' ').slice(-1)[0])+'<span class="ut-e" style="background:#2563eb"></span></span></div>';
    let group='', groupHTML='';
    const flush=()=>{if(groupHTML) html+='<div class="ut-g">'+group+'</div>'+groupHTML; groupHTML='';};
    const CMPROWS=new Set(['Height','Reach','Record','KO/TKO wins','Submission wins']);
    const fmtDiff=d=>{const n=Math.round(Math.abs(d)*10)/10;return Number.isInteger(n)?String(n):n.toFixed(1)};
    for(const r of rows){
      if(r[0]==='g'){flush();group=r[1];continue;}
      const [lab,val,num,sub]=r; const v=A.map(a=>val(a));
      if(!v[0]&&!v[1]) continue;
      let e=-1; const n=num?A.map(a=>num(a)):[null,null]; if(num){ if(n[0]!=null&&n[1]!=null&&n[0]!==n[1]) e=n[0]>n[1]?0:1;}
      if(CMPROWS.has(lab) && num){
        // Clean number-to-number comparison: winner's value in a corner-tinted pill, loser muted, difference pill beside the winner
        let diff='';
        if(e>=0){
          if(lab==='Record'){
            const p=n.map(x=>Math.round(x*100)); const d=Math.abs(p[0]-p[1]);
            if(!d) e=-1; else diff='+'+d+'%';
          } else if(lab==='Height'||lab==='Reach') diff='+'+fmtDiff(n[0]-n[1])+'"';
          else diff='+'+fmtDiff(n[0]-n[1]);
        }
        const sv=sub?A.map(a=>sub(a)):['',''];
        const side=i=>{
          const cls=e===i?' edge':e===1-i?' trail':'';
          const pill=(e===i&&diff)?'<span class="ut-d '+(i?'b':'r')+'">'+esc(diff)+'</span>':'';
          const val='<span class="ut-v">'+esc(v[i]||'—')+(sv[i]?'<small>'+esc(sv[i])+'</small>':'')+'</span>';
          return '<span class="'+(i?'bv':'rv')+cls+'">'+(i?pill+val:val+pill)+'</span>';
        };
        groupHTML+='<div class="ut-r ut-cmp">'+side(0)+'<span class="lb">'+lab+'</span>'+side(1)+'</div>';
        continue;
      }

      groupHTML+='<div class="ut-r"><span class="rv'+(e===0?' edge':'')+'">'+(e===0?'<span class="ut-e" style="background:#ef4444"></span>':'')+esc(v[0]||'—')+'</span><span class="lb">'+lab+'</span><span class="bv'+(e===1?' edge':'')+'">'+esc(v[1]||'—')+(e===1?'<span class="ut-e" style="background:#3b82f6"></span>':'')+'</span></div>';
    }
    const l5=res.map(last5);
    if(l5[0].length||l5[1].length){
      const methHint=e=>{const r=e?.status?.result||{}; const t=String((r.name||'')+' '+(r.displayName||'')).toLowerCase(); if(!t.trim()) return ''; if(/no contest|draw/.test(t)) return 'NC'; if(/sub/.test(t)) return 'SUB'; if(/ko|tko/.test(t)) return 'KO'; if(/dec/.test(t)) return 'DEC'; return '';};
      const chips=L=>L.length?'<span class="ut-wl">'+L.map(e=>{const mh=methHint(e);return '<i class="'+e.gameResult+(mh?' has-m':'')+'" title="'+esc(e.gameResult+(mh?' · '+(e.status?.result?.displayName||mh):'')+' vs '+(e.opponent?.displayName||'')+' · '+new Date(e.gameDate).toLocaleDateString())+'"><b>'+e.gameResult+'</b>'+(mh?'<small>'+mh+'</small>':'')+'</i>';}).join('')+'</span>':'—';
      groupHTML+='<div class="ut-r"><span class="rv">'+chips(l5[0])+'</span><span class="lb">Last 5</span><span class="bv">'+chips(l5[1])+'</span></div>';
    }
    flush();
    el.innerHTML='<h4>Tale of the tape</h4>'+html;
  }catch{el.remove();}
}
async function dpLoadUfcOdds(g){
  const el=$('dp-uodds'); if(!el||!g.eventId) return;
  try{
    const d=await cached('https://sports.core.api.espn.com/v2/sports/mma/leagues/ufc/events/'+encodeURIComponent(g.eventId)+'/competitions/'+encodeURIComponent(g.id)+'/odds',10);
    if($('dp-uodds')!==el) return;
    const it=(d?.items||[])[0]; if(!it){el.remove();return;}
    const sides=[it.awayAthleteOdds,it.homeAthleteOdds].filter(Boolean);
    const idOf=s=>((s?.athlete?.$ref||'').match(/athletes\/(\d+)/)||[])[1]||'';
    const pick=t=>sides.find(s=>idOf(s)===String(t.tid));
    const ml=s=>{const v=s?.current?.moneyLine?.american??s?.moneyLine;return v==null||v===''?'':(typeof v==='number'&&v>0?'+'+v:String(v))};
    const op=s=>s?.open?.moneyLine?.american||'';
    const S=g.teams.map(pick);
    const cur=S.map(ml); if(!cur[0]||!cur[1]){el.remove();return;}
    const kh=kalshiHref(g);
    const fav=S.map(s=>!!s?.favorite);
    const opn=S.map(op);
    el.innerHTML='<h4>Moneyline'+(it.provider?.name?' <span class="dp-tag">'+esc(it.provider.name)+'</span>':'')+'</h4>'
      +'<div class="dp-uml"><a href="'+esc(kh)+'" target="_blank" rel="noopener" class="'+(fav[0]?'fav':'')+'" title="View on Kalshi">'+esc(cur[0])+'</a><span class="lb">Current</span><a href="'+esc(kh)+'" target="_blank" rel="noopener" class="bl'+(fav[1]?' fav':'')+'" title="View on Kalshi">'+esc(cur[1])+'</a></div>'
      +(opn[0]&&opn[1]?'<div class="dp-um2">Opened '+esc(opn[0])+' / '+esc(opn[1])+' → now '+esc(cur[0])+' / '+esc(cur[1])+'</div>':'')
      +'<div style="text-align:center;margin-top:10px"><a class="dp-kbtn" href="'+esc(kh)+'" target="_blank" rel="noopener">Open on Kalshi ↗</a></div>';
    el.hidden=false; document.body.classList.remove('no-ticker');
  }catch{el.remove();}
}
$('detail').addEventListener('toggle',e=>{
  const d=e.target; if(!d||!d.classList||!d.classList.contains('sp-acc')) return;
  const k=d.dataset.spKey; if(d.open) spOpen.add(k); else spOpen.delete(k);
},true);
$('detail').addEventListener('click',e=>{
  const tb=e.target.closest&&e.target.closest('[data-dp-tab]');
  if(tb){e.preventDefault();dpSwitch(tb.dataset.dpTab);return;}
  if(e.target.closest&&e.target.closest('[data-dp-close],[data-close]')){e.preventDefault();closeToCard();}
});
$('detail').addEventListener('keydown',e=>{
  const tb=e.target.closest&&e.target.closest('.dp-tab'); if(!tb||(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')) return;
  const vis=dpTabsVisible(), i=vis.indexOf(tb), j=e.key==='ArrowRight'?i+1:i-1;
  if(j>=0&&j<vis.length){e.preventDefault();dpSwitch(vis[j].dataset.dpTab);vis[j].focus();}
});
(function(){
  const d=$('detail'); let sx=0,sy=0,track=false;
  d.addEventListener('touchstart',e=>{
    track=false;
    if(!d.classList.contains('dp-mode')||e.touches.length!==1) return;
    return; // tab swipe replaced by swipe between games
    const pn=e.target.closest&&e.target.closest('.dp-panels'); if(!pn||!d.querySelector('.dp-tab')) return;
    for(let el=e.target;el&&el!==pn;el=el.parentElement){ if(el.scrollWidth>el.clientWidth+2&&/(auto|scroll)/.test(getComputedStyle(el).overflowX)) return; }
    sx=e.touches[0].clientX; sy=e.touches[0].clientY; track=true;
  },{passive:true});
  d.addEventListener('touchmove',e=>{
    if(!track) return;
    const dx=e.touches[0].clientX-sx, dy=e.touches[0].clientY-sy;
    if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)) track=false; // vertical scroll wins
  },{passive:true});
  d.addEventListener('touchend',e=>{
    if(!track) return; track=false;
    const t=e.changedTouches[0], dx=t.clientX-sx, dy=t.clientY-sy;
    if(Math.abs(dx)<48||Math.abs(dx)<Math.abs(dy)*1.4) return;
    const vis=dpTabsVisible().map(x=>x.dataset.dpTab), i=vis.indexOf(d.querySelector('.dp-tab.on')?.dataset.dpTab), j=dx<0?i+1:i-1;
    if(i<0||j<0||j>=vis.length) return;
    dpSwitch(vis[j],dx<0?1:-1);
  },{passive:true});
  d.addEventListener('touchcancel',()=>{track=false},{passive:true});
})();
