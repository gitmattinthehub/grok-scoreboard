'use strict';
// LK-SPLIT Step D: js/ui/chrome.js (header-gestures, header-hide, calendar, loading-splash, a2hs, look-dock, lafx, dock, pinned-pill, pass2, finals-ticker, rope-motion)

// === header-gestures ===
(function headerUpgrades(){
  // 1. Expanding search pill (inline in .fb-row, never squeezes filter pills)
  const wrap=$('search-wrap'), pillBox=$('search-pill'), tog=$('search-toggle'), inp=$('search'), clr=$('search-clear'), hdrEl=document.querySelector('header');
  let searchOpen=false;
  function setSearch(open,focus){
    searchOpen=open;
    tog.classList.toggle('on',open); tog.setAttribute('aria-expanded',String(open));
    if(pillBox) pillBox.classList.toggle('open',open);
    if(hdrEl) hdrEl.classList.toggle('search-open',open);
    if(open){ wrap.hidden=false; wrap.classList.remove('closing'); if(focus) setTimeout(()=>inp.focus(),70); }
    else if(!wrap.hidden){ wrap.classList.add('closing'); setTimeout(()=>{ if(!searchOpen){wrap.hidden=true;wrap.classList.remove('closing'); moveSegIndicator();} },220); }
  }
  tog?.addEventListener('click',()=>{
    triggerHaptic('tap');
    if(searchOpen && !inp.value.trim()) setSearch(false);
    else setSearch(true,true);
  });
  clr?.addEventListener('click',()=>{ if(inp.value){inp.value=''; render(true);} setSearch(false); });
  inp?.addEventListener('keydown',e=>{ if(e.key==='Escape'){ inp.value=''; render(true); setSearch(false); } });
  inp?.addEventListener('input',()=>{ if(inp.value.trim() && !searchOpen) setSearch(true); });

  // 5. Tappable status pill
  const pill=$('note-pill');
  // keep #note text comparisons working: mirror text into note-txt
  const note=$('note'), txt=$('note-txt');
  const sync=()=>{
    // if something wrote directly to #note, move that text into the inner span
    for(const n of [...note.childNodes]) if(n!==pill){ if(n.nodeType===3 && n.textContent.trim()) txt.textContent=n.textContent; n.remove(); }
    note.classList.toggle('has-live', games.some(g=>g.state==='in'));
  };
  new MutationObserver(sync).observe(note,{childList:true,characterData:true,subtree:true});
  sync();
  pill?.addEventListener('click',async()=>{ refreshManual=true; note.classList.add('busy'); try{ await refresh(); }catch{} note.classList.remove('busy'); });

  // 4. Sticky mini header
  const mini=$('mini-hdr');
  mini.querySelector('.mh-top').addEventListener('click',()=>window.scrollTo({top:0,behavior:reduceMotion()?'auto':'smooth'}));
  const onScroll=()=>{
    const hdr=document.querySelector('header');
    const dlg=$('detail');
    const past=hdr && hdr.classList.contains('hdr-hide') && window.scrollY>120;
    const show=!!past && !(dlg&&dlg.open);
    mini.classList.toggle('show',show);
    mini.setAttribute('aria-hidden',String(!show));
    if(show) paintMini();
  };
  let scrollRaf=0;
  window.addEventListener('scroll',()=>{ if(!scrollRaf){ scrollRaf=requestAnimationFrame(()=>{ scrollRaf=0; onScroll(); }); } },{passive:true});
  window.__paintMini=()=>{ if(mini.classList.contains('show')) paintMini(); };
})();
const LIVE_COUNT_TTL=180000;
function sportLiveCount(sp){
  if(sp===sport) return games.filter(g=>laIsLive(g)).length;
  const c=load('livecount-v1-'+sp,null);
  if(!c||typeof c.n!=='number'||!c.at||Date.now()-c.at>LIVE_COUNT_TTL) return 0;
  return Math.max(0,c.n);
}
function saveLiveCount(sp,list){
  try{save('livecount-v1-'+sp,{n:(list||[]).filter(g=>g&&g.state==='in').length,at:Date.now()})}catch{}
}
function paintSportBadges(){
  for(const b of $('sports').children){
    const sp=b.dataset.sports; if(!sp) continue;
    const n=sportLiveCount(sp);
    let bd=b.querySelector('.lv-badge');
    if(n>0){
      if(!bd){ bd=document.createElement('span'); bd.className='lv-badge'; b.appendChild(bd); }
      const h='<i></i>'+n; if(bd.innerHTML!==h) bd.innerHTML=h;
    } else if(bd) bd.remove();
  }
}
function paintMini(){
  const m=$('mini-hdr'); if(!m) return;
  const sp=m.querySelector('.mh-sport'); const t=SPORTS[sport]?.label||'';
  if(sp.textContent!==t) sp.textContent=t;
  const n=games.filter(g=>laIsLive(g)).length, lv=m.querySelector('.mh-live');
  lv.hidden=!n; const h='<i></i>'+n+' live'; if(n && lv.innerHTML!==h) lv.innerHTML=h;
}
function moveSegIndicator(){
  const f=$('filters'); if(!f) return;
  let ind=f.querySelector('.seg-ind');
  if(!ind){ ind=document.createElement('span'); ind.className='seg-ind'; f.prepend(ind); }
  const on=f.querySelector('button.on'); if(!on){ ind.classList.remove('ready'); return; }
  const x=on.offsetLeft, w=on.offsetWidth;
  ind.style.width=w+'px';
  ind.style.transform='translate3d('+x+'px,0,0)';
  ind.classList.add('ready');
}
const HL_SPORT={nfl:'NFL',cfb:'college football',nba:'NBA',nhl:'NHL',mlb:'MLB'};
const HL_SERIES={f1:'F1',nascar:'NASCAR',motogp:'MotoGP',wrc:'WRC',nhra:'NHRA'};
function hlYT(q){ return 'https://www.youtube.com/results?search_query='+encodeURIComponent(String(q||'').replace(/\s+/g,' ').trim()); }
function hlDateWords(d){
  try{ if(!(d instanceof Date)||isNaN(d)) return ''; return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/New_York'}).replace(',',''); }catch{ return ''; }
}
function hlYear(d){ try{ if(!(d instanceof Date)||isNaN(d)) return ''; return d.toLocaleDateString('en-US',{year:'numeric',timeZone:'America/New_York'}); }catch{ return ''; } }
function hlTeamName(t){ return String(t?.nick||t?.full||t?.name||'').trim(); }
function highlightsLink(g,sp){
  if(!g||g.state!=='post') return null;
  sp=sp||g._laSport||sport;
  let q='';
  if(sp==='ufc'){
    const [R,B]=g.teams||[];
    q=[R?.full||R?.name,B?.full||B?.name].filter(Boolean).join(' vs ')+' '+(g.event||'')+' UFC highlights';
  } else {
    const [A,H]=g.teams||[];
    q=[hlTeamName(A),hlTeamName(H)].filter(Boolean).join(' vs ')+' '+(HL_SPORT[sp]||String(sp||'').toUpperCase())+' highlights '+hlDateWords(g.date);
  }
  return {href:hlYT(q),src:'youtube',q};
}
function hlEventHighlights(bouts){
  if(!bouts||!bouts.length||!bouts.every(b=>b.state==='post')) return null;
  const q=(bouts[0].event||'UFC')+' UFC highlights';
  return {href:hlYT(q),src:'youtube',q};
}
function hlAttr(h,label){ return 'href="'+esc(h.href)+'" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="'+esc(label+' — YouTube search: '+h.q)+'"'; }
function hlPillHTML(h,cls){
  if(!h) return '';
  return '<a class="hl-pill'+(cls?' '+cls:'')+'" '+hlAttr(h,'Highlights')+'>▶ Highlights</a>';
}
function hlFootHTML(g,sp){ const h=highlightsLink(g,sp); return h?'<div class="hl-foot">'+hlPillHTML(h)+'</div>':''; }
function hlStripHTML(g,sp,kind){
  sp=sp||sport;
  if(g && g.href && g.q!=null && !g.teams) return hlStripFrom(g,kind,'rp:'+(g.id||''));
  const h=kind==='event'?hlEventHighlights(g):highlightsLink(g,sp);
  return hlStripFrom(h,kind,kind==='event'?'ev:'+ufEvKey(g[0]):String(g.id));
}
function hlStripFrom(h,kind,id){
  if(!h) return '';
  const lab=kind==='fight'?'▶ Fight Highlights ↗':kind==='event'?'▶ Event Highlights ↗':kind==='race'?'▶ Race Highlights ↗':kind==='pga'?'▶ Tournament Highlights ↗':'▶ Watch Game Highlights ↗';
  return '<section class="hl-strip" data-hl-id="'+esc(id)+'" data-hl-kind="'+(kind||'game')+'" data-hl-src="youtube"><div class="hl-hd"><span class="hl-h">🎬 Highlights</span><span class="hl-src hl-src-yt">YouTube</span></div>'
    +'<div class="hl-body"><a class="hl-main" '+hlAttr(h,lab.replace(/[▶↗]/g,'').trim())+'><span>'+lab+'</span></a></div></section>';
}
let compactOn=load('scoreboardCompact',false)===true;
function applyCompact(){
  document.body.classList.toggle('compact',compactOn);
  const b=$('compact-toggle');
  if(b){b.classList.toggle('on',compactOn);b.setAttribute('aria-pressed',String(compactOn));}
}
applyCompact();
$('compact-toggle')?.addEventListener('click',()=>{compactOn=!compactOn;save('scoreboardCompact',compactOn);applyCompact(); if(sport==='ufc') render(true);});
function sheetReset(d){
  d=d||$('detail');
  d.classList.remove('sheet-drag','sheet-snap');
  d.style.transform='';
  d.style.transition='';
  d.style.opacity='';
  d.style.removeProperty('--bdop');
}
(function sheetSwipe(){
  const d=$('detail');
  let st=null;
  const body=()=>d.querySelector('.dp-panels, .rv3-m-body')||d.querySelector('.detail-body');
  d.addEventListener('touchstart',e=>{
    st=null;
    if(!d.open||e.touches.length!==1||d.classList.contains('bubble-out')) return;
    const t=e.touches[0];
    if(e.target.closest('.dp-tabs,.dp-hscroll,.bx-wrap,table')) return;
    const onGrab=!!e.target.closest('.sheet-grab,.dp-head,.dp-top,.rv3-m-head');
    st={x:t.clientX,y:t.clientY,t:e.timeStamp,onGrab,active:false,dy:0,lastY:t.clientY,lastT:e.timeStamp,vy:0,decided:false};
  },{passive:true});
  d.addEventListener('touchmove',e=>{
    if(!st||e.touches.length!==1) return;
    const t=e.touches[0];
    const dx=t.clientX-st.x, dy=t.clientY-st.y;
    if(!st.active){
      if(Math.abs(dx)<6&&Math.abs(dy)<6) return;
      const b=body();
      const atTop=!b||b.scrollTop<=0;
      const verticalDown=dy>0&&Math.abs(dy)>Math.abs(dx)*1.4;
      st.decided=true;
      if(!(verticalDown&&(st.onGrab||atTop))){st=null;return;}
      st.active=true;
      d.classList.remove('bubble-in','sheet-snap');
      d.classList.add('sheet-drag');
    }
    if(e.cancelable) e.preventDefault();
    const dt=Math.max(1,e.timeStamp-st.lastT);
    st.vy=(t.clientY-st.lastY)/dt;
    st.lastY=t.clientY; st.lastT=e.timeStamp;
    st.dy=Math.max(0,dy);
    d.style.transform='translate3d(0,'+st.dy+'px,0)';
    d.style.opacity=String(Math.max(.55,1-st.dy/700));
    d.style.setProperty('--bdop',String(Math.max(.25,1-st.dy/420)));
  },{passive:false});
  const end=(e,cancel)=>{
    if(!st) return;
    const s=st; st=null;
    if(!s.active) return;
    const flick=s.vy>0.5&&s.dy>24&&(e.timeStamp-s.lastT)<120;
    if(!cancel&&(s.dy>80||flick)){
      // finish dismiss from the dragged position
      d.classList.remove('sheet-drag');
      d.style.transform='';
      d.style.opacity='';
      closeToCard();
      return;
    }
    // spring back
    d.classList.remove('sheet-drag');
    d.classList.add('sheet-snap');
    d.style.transform='translate3d(0,0,0)';
    d.style.opacity='';
    setTimeout(()=>{ if(!d.classList.contains('sheet-drag')) sheetReset(d); },230);
  };
  d.addEventListener('touchend',e=>end(e,false),{passive:true});
  d.addEventListener('touchcancel',e=>end(e,true),{passive:true});
})();
(function pullToRefresh(){
  const el=$('ptr'); if(!el) return;
  const txt=el.querySelector('.ptr-txt');
  const TH=64, MAX=110;
  let st=null, busy=false;
  const setY=(y,anim)=>{ el.style.transition=anim?'transform .22s cubic-bezier(.2,.8,.2,1), opacity .2s ease':'none'; el.style.transform='translate3d(-50%,'+y+'px,0)'; el.style.opacity=String(Math.min(1,Math.max(0,(y+44)/50))); };
  const label=t=>{ if(txt.textContent!==t) txt.textContent=t; };
  let wasReady=false; // v2.2 PTR ring
  const setProg=p=>{ el.style.setProperty('--ptr-p',String(Math.max(0,Math.min(1,p)).toFixed(3))); };
  const modalOpen=()=>[...document.querySelectorAll('dialog')].some(d=>d.open)
    || (typeof ppOpen!=='undefined' && ppOpen) || !!(document.getElementById('pp-panel') && !document.getElementById('pp-panel').hidden) || document.body.classList.contains('pp-locked');
  const inPP=t=>!!(t && t.closest && t.closest('#pp-panel'));
  setY(-60,false);
  window.addEventListener('touchstart',e=>{
    st=null; wasReady=false;
    if(busy||e.touches.length!==1||modalOpen()||inPP(e.target)||window.scrollY>0) return;
    if(e.target.closest&&e.target.closest('#sports,#filters,dialog,input,.uf-rk-panel,.uf-rk-scroll')) return;
    for(let n=e.target;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){
      if(n.scrollTop>0) return;
    }
    st={x:e.touches[0].clientX,y:e.touches[0].clientY,active:false,dy:0};
  },{passive:true});
  window.addEventListener('touchmove',e=>{
    if(!st||e.touches.length!==1) return;
    if(modalOpen()||inPP(e.target)){ if(st.active){ setY(-60,true); setTimeout(()=>el.classList.remove('show','ready'),240); } st=null; return; }
    const dx=e.touches[0].clientX-st.x, dy=e.touches[0].clientY-st.y;
    if(!st.active){
      if(Math.abs(dx)<6&&Math.abs(dy)<6) return;
      if(!(dy>0&&dy>Math.abs(dx)*1.3&&window.scrollY<=0)){ st=null; return; }
      st.active=true; el.classList.add('show'); el.classList.remove('busy','done');
    }
    if(e.cancelable) e.preventDefault();
    const pull=Math.min(MAX, dy*0.5+Math.max(0,dy-80)*0.1);
    st.dy=pull;
    setY(-56+pull,false);
    const ready=pull>=TH;
    setProg(pull/TH);
    if(ready&&!wasReady){ wasReady=true; try{ triggerHaptic('tap'); }catch{} }
    else if(!ready&&wasReady){ wasReady=false; }
    el.classList.toggle('ready',ready);
    label(ready?'Release to refresh':'Pull to refresh');
  },{passive:false});
  const end=async cancel=>{
    if(!st) return;
    const s0=st; st=null;
    if(!s0.active) return;
    if(!cancel&&s0.dy>=TH&&!modalOpen()){
      busy=true;
      el.classList.remove('ready','done'); el.classList.add('busy');
      setProg(1);
      label('Refreshing…');
      setY(14,true);
      const t0=Date.now();
      refreshManual=true;
      try{ await refresh(); }catch{}
      const wait=Math.max(0,650-(Date.now()-t0));
      setTimeout(()=>{
        el.classList.remove('busy'); el.classList.add('done'); label('\u2713 Updated');
        setTimeout(()=>{ setY(-60,true); setTimeout(()=>{el.classList.remove('show','busy','done','ready'); setProg(0); busy=false;},240); },Math.min(220,wait));
      },Math.max(0,wait-220));
    }else{
      setY(-60,true); setTimeout(()=>{ el.classList.remove('show','ready','done'); setProg(0); },240);
    }
  };
  window.addEventListener('touchend',()=>end(false),{passive:true});
  window.addEventListener('touchcancel',()=>end(true),{passive:true});
})();
function _coreShow(){
  const sp0=sport;
  const mem=SPORT_MEM[sp0];
  if(mem&&Array.isArray(mem.games)&&mem.games.length){
    // SD-84: instant switch from hot memory — no localStorage parse, no skeleton, no "cached scores" flicker
    sportLoading=false;
    games=mem.games;
    slateReady=!!mem.slateReady;
    upcomingAt=mem.upcomingAt||0;
    updated=mem.updatedAt?new Date(mem.updatedAt):null;
    markIndoor(games);
    $('note-txt').textContent=updated?updatedNoteText():(games.length+' games');
    render();
    ppOpen=false; ppRender();
    {const sp=sport; const hadSt=standingsReady(sp); ensureStandings(sp).then(()=>{if(sport===sp){ if(!hadSt) render(true); if(ppOpen) ppRender(); }});} 
    if(memFresh(mem)){
      // fresh enough: no network fetch now; the regular poll timer picks it up
      clearTimeout(timer);
      if(!document.hidden){ const _pd=(typeof nextPollDelay==='function')?nextPollDelay(games,sport):(mem.hasLive?25000:120000); timer=setTimeout(()=>refresh({silent:true}),Math.max(1000,_pd-(Date.now()-mem.updatedAt))); }
    } else {
      refresh({silent:true}); // stale: silent background refresh, re-render only if changed
    }
    try{ prewarmKick(); }catch{}
    return;
  }
  sportLoading=true;
  slateReady=false;
  upcomingAt=0;
  const cachedGames=load('games-'+sport,[]).map(g=>({...g,date:new Date(g.date)}));
  games=cachedGames;
  markIndoor(games); // drop any weather saved in the cached NBA/NHL games
  updated=null;
  $('note-txt').textContent=games.length?'Showing cached scores…':'Loading…';
  render();
  ppOpen=false; ppRender();
  {const sp=sport; const hadSt=standingsReady(sp); ensureStandings(sp).then(()=>{if(sport===sp){ if(!hadSt) render(true); if(ppOpen) ppRender(); }});} 
  // if a background pre-warm for this sport is in flight, let it land first instead of duplicating the request
  const inflight=sportFetchInflight.get(sp0);
  if(inflight){
    inflight.then(()=>{ if(sport!==sp0) return; const m=SPORT_MEM[sp0]; if(m&&m.games&&m.games.length){ show(); } else refresh(); }).catch(()=>{ if(sport===sp0) refresh(); });
  } else if(!cachedGames.length && !idbBootDone){
    idbBootP.then(()=>{ if(sport!==sp0) return; const m=SPORT_MEM[sp0]; if(m&&m.games&&m.games.length&&!games.length){ show(); } else refresh(); });
  } else refresh();
}
document.addEventListener('keydown',e=>{ if((e.key==='Enter'||e.key===' ') && e.target.matches && e.target.matches('[data-ufs-bout]')){ e.preventDefault(); e.target.click(); } });
document.addEventListener('keydown',e=>{ if((e.key==='Enter'||e.key===' ') && e.target.matches && e.target.matches('.sched-row[data-sched]')){ e.preventDefault(); e.target.click(); } });
document.addEventListener('click',e=>{
  const openEl=e.target.closest&&e.target.closest('[data-open]');
  const teamEl=e.target.closest&&e.target.closest('[data-team]');
  const b=e.target.closest&&e.target.closest('button');
  const a=e.target.closest&&e.target.closest('a');
  const card=e.target.closest&&e.target.closest('.game');
  if(teamEl && !b){
    e.preventDefault();
    e.stopPropagation();
    const inPopup=!!$('detail').contains(teamEl);
    showTeamSchedule(teamEl.dataset.team, inPopup?lastCard:card, teamEl.dataset.game);
    return;
  }
  const schedEl=e.target.closest&&e.target.closest('[data-sched]');
  if(schedEl){
    const sg=games.find(g=>String(g.id)===String(schedEl.dataset.sched));
    if(sg) details(sg, lastCard);
    return;
  }
  if(a) return;
  if(b && b.dataset && b.dataset.ufCollapse!==undefined){
    const k=b.dataset.ufCollapse, card=b.closest('.uf-evcard');
    ufEvCollapsed.set(k, !(card && card.classList.contains('collapsed')));
    render(true); return;
  }
  if(b && b.dataset && b.dataset.ufSum!==undefined){ ufOpenSummary(b.dataset.ufSum, b); return; }
  if(openEl && !b){
    const wantBets=false;
    details(games.find(g=>g.id===openEl.dataset.open), card);
    if(wantBets) openDetailBetsTab();
    return;
  }
  if(card && !b && !teamEl){
    const id=card.dataset.open || card.querySelector('[data-open]')?.dataset.open;
    const csp=card.dataset.cardSport;
    if(id){
      let target=games.find(g=>g.id===id);
      if(!target && csp && window.__allLivePool) target=window.__allLivePool.get(csp+':'+id);
      if(target){
        if(csp && csp!==sport){ const prevSp=sport; sport=csp; try{ details(target, card); }finally{ sport=prevSp; } }
        else details(target, card);
      }
    }
    return;
  }
  if(!b)return;
  const d=b.dataset;
  if(d.mlbExpand!==undefined){mlbExpanded=!mlbExpanded;render(true);return}
  if(d.recentToggle!==undefined){recentExpanded=!recentExpanded;render(true)}
  else if(d.pinnedToggle!==undefined){pinnedExpanded=!pinnedExpanded;render(true)}
  else if(d.pinMore!==undefined){
    const k=pinKey(d.pinMore);
    if(pinMoreOpen.has(k)) pinMoreOpen.delete(k);
    else{pinMoreOpen.add(k); if(pinNextGames(d.pinMore).length<3) pinLoadSchedule(d.pinMore);}
    render(true);
  }
  else if(d.mlbExpand!==undefined){mlbExpanded=!mlbExpanded;render(true)}
  else if(d.upcomingToggle!==undefined){upcomingExpanded=!upcomingExpanded;render(true)}
  else if(d.resultsToggle!==undefined){resultsExpanded=!resultsExpanded;render(true)}
  else if(d.ppToggle!==undefined){ppToggle()}
  else if(d.sports){triggerHaptic('tab');recentExpanded=false;upcomingExpanded=false;resultsExpanded=false;pinnedExpanded=false;if(d.sports!==sport&&typeof window.__cvArm==='function') window.__cvArm(window.__cvSportDir(sport,d.sports));sport=d.sports;save('sport',sport);try{if(window.__klPersonal){window.__klPersonal.noteSportOpen(sport);const sf=window.__klPersonal.restoreSportFilter(sport);if(sf)filter=sf;}}catch{}show()}
  else if(d.tksort){triggerHaptic('tab');ticketSort=d.tksort;render(true)}
  else if(d.livesub){triggerHaptic('tab');liveSub=d.livesub==='close'?'close':d.livesub==='allSports'?'allSports':'all';if(liveSub==='allSports'&&typeof window.__loadAllLive==='function') window.__loadAllLive();render(true)}
  else if(d.filters){triggerHaptic('tab');recentExpanded=false;upcomingExpanded=false;resultsExpanded=false;pinnedExpanded=false;if(d.filters!==filter&&typeof window.__cvArm==='function') window.__cvArm(window.__cvFilterDir(filter,d.filters));filter=d.filters;try{if(window.__klPersonal)window.__klPersonal.saveSportFilter(sport,filter);}catch{}if(filter==='live'&&liveSub==='allSports'&&typeof window.__loadAllLive==='function') window.__loadAllLive();render()}
  else if(d.fav){
    triggerHaptic('fav');
    const fsp=card?.dataset?.cardSport||sport;
    const set=new Set(favs[fsp]||[]);
    const added=!set.has(d.fav);
    added?set.add(d.fav):set.delete(d.fav);
    favs[fsp]=[...set];save('scoreboardFavorites',favs);
    if(added&&!reduceMotion()){b.classList.remove('star-burst');void b.offsetWidth;b.classList.add('star-burst');}
    render();
    try{syncDetailFavs()}catch{}
  }else if(d.open){
    const csp=card?.dataset?.cardSport||b?.dataset?.cardSport;
    let target=(!csp||csp===sport)?games.find(g=>String(g.id)===String(d.open)):null;
    if(!target && csp && window.__allLivePool) target=window.__allLivePool.get(csp+':'+d.open);
    if(!target && csp && typeof SPORT_MEM!=='undefined' && SPORT_MEM[csp] && Array.isArray(SPORT_MEM[csp].games)) target=SPORT_MEM[csp].games.find(g=>String(g.id)===String(d.open));
    if(!target) target=games.find(g=>String(g.id)===String(d.open));
    if(target){
      if(csp && csp!==sport){ const prevSp=sport; sport=csp; try{ details(target, card); }finally{ sport=prevSp; } }
      else details(target, card);
    }
  }
});
let lastCard=null, lastCardRect=null;
let closeTimer=0, closeToken=0, allowNativeClose=false;
const reduceMotion=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches || !!getSettings().reducedMotion;
let bubbleOrigin=null;
function setBubbleOrigin(d, card, fromRect){
  const from=fromRect || (card?.isConnected ? card.getBoundingClientRect() : null);
  const to=d.getBoundingClientRect();
  let dx=0, dy=0, sx=.3, sy=.3;
  if(from && from.width > 0 && to.width > 0){
    sx=Math.min(1, from.width/to.width);
    sy=Math.min(1, from.height/to.height);
    dx=(from.left+from.width/2)-(to.left+to.width/2);
    dy=(from.top+from.height/2)-(to.top+to.height/2);
  }
  bubbleOrigin={dx,dy,sx,sy};
  const st=d.style;
  st.setProperty('--ox', dx+'px');
  st.setProperty('--oy', dy+'px');
  st.setProperty('--osx', sx);
  st.setProperty('--osy', sy);
}
function bubbleSnapshot(d){
  const cs=getComputedStyle(d);
  try{ return {m:new DOMMatrixReadOnly(cs.transform==='none'?undefined:cs.transform), op:parseFloat(cs.opacity)}; }catch(e){ return null; }
}
function bubbleFromCurrent(d, snap){
  const st=d.style;
  const m=snap && snap.m;
  if(!m || (Math.abs(m.a-1)<.002 && Math.abs(m.d-1)<.002 && Math.abs(m.e)<.5 && Math.abs(m.f)<.5)){
    for(const k of ['--bx','--by','--bsx','--bsy','--bop']) st.removeProperty(k);
    return;
  }
  // translate then scale: matrix e/f are the translation directly
  st.setProperty('--bx', m.e.toFixed(2)+'px');
  st.setProperty('--by', m.f.toFixed(2)+'px');
  st.setProperty('--bsx', Math.max(.05,m.a).toFixed(4));
  st.setProperty('--bsy', Math.max(.05,m.d).toFixed(4));
  st.setProperty('--bop', (isNaN(snap.op)?1:snap.op).toFixed(3));
}
function openFromCard(card,html){
  const d=$('detail');
  const tileGlow=card?.style?.getPropertyValue('--glow')?.trim();
  d.style.setProperty('--glow', tileGlow || 'transparent');
  closeToken++;
  clearTimeout(closeTimer);
  d.classList.remove('bubble-in','bubble-out','animating');
  d.style.transition='';
  d.style.opacity='';
  d.style.borderRadius='';
  const cardRect=(card?.isConnected)?card.getBoundingClientRect():null; // read before DOM writes
  const rm=reduceMotion();
  d.innerHTML='<div class="sheet-grab" aria-hidden="true"><i></i></div><div class="detail-body">'+html+'</div>';
  sheetReset(d);
  d.classList.toggle('dp-mode', html.includes('dp-stick'));
  d.classList.toggle('sched-mode', html.includes('sched-sheet'));
  d.classList.toggle('rv3-modal', html.includes('rv3-m-stick'));
  if(!d.open) d.showModal(); ScrollLock.syncDialogs();
  lastCard=card;
  lastCardRect=cardRect;
  if(!rm){
    setBubbleOrigin(d, card, cardRect);
    d.classList.add('bubble-in');
    const done=e=>{
      if(e.target!==d) return;
      d.classList.remove('bubble-in');
      d.removeEventListener('animationend', done);
    };
    d.addEventListener('animationend', done);
  }
}
function closeToCard(){
  const d=$('detail');
  if(!d.open || d.classList.contains('bubble-out')) return;
  if(reduceMotion()){
    d.classList.remove('bubble-in');
    allowNativeClose=true;
    d.close();
    return;
  }
  const midOpen=d.classList.contains('bubble-in');
  const snap=midOpen ? bubbleSnapshot(d) : null; // sample current frame before origin vars change
  // refresh origin from the card (reads happen before the class writes below)
  setBubbleOrigin(d, lastCard, (lastCard && lastCard.isConnected) ? null : lastCardRect);
  bubbleFromCurrent(d, snap);
  d.classList.remove('bubble-in','animating');
  d.style.transition='';
  d.classList.add('bubble-out');
  const token=++closeToken;
  let finished=false;
  const finish=()=>{
    if(finished || token!==closeToken) return;
    finished=true;
    clearTimeout(closeTimer);
    d.removeEventListener('animationend', onEnd);
    allowNativeClose=true;
    d.close();
    d.classList.remove('bubble-out','bubble-in');
    d.style.transform='';
    d.style.transition='';
  };
  const onEnd=e=>{ if(e.target===d && (e.animationName==='cheesecakeBalloonOut' || e.animationName==='bubbleOut')) finish(); };
  d.addEventListener('animationend', onEnd);
  closeTimer=setTimeout(finish, 260); // fallback if animationend is missed (close anim is 200ms)
}
$('detail').addEventListener('cancel', e=>{
  e.preventDefault();
  if(window.__dsIsOpen&&window.__dsIsOpen()){ window.__dsNative=true; window.__dsClose(); return; }
  closeToCard();
});
$('detail').addEventListener('close', ()=>{
  const d=$('detail');
  if(window.__dsNative){ if(!d.open) d.showModal(); ScrollLock.syncDialogs(); return; }
  if(allowNativeClose){ allowNativeClose=false; ScrollLock.syncDialogs(); return; }
  if(reduceMotion()){ ScrollLock.syncDialogs(); return; }
  d.showModal(); ScrollLock.syncDialogs();
  if(d.classList.contains('bubble-out')){
    d.classList.remove('bubble-out');
    void d.offsetWidth;
    d.classList.add('bubble-out');
  }else closeToCard();
});
$('detail').addEventListener('click',e=>{
  if(e.target===$('detail') || e.target.closest('form[method=dialog]')){
    e.preventDefault();
    closeToCard();
  }
});
let searchTimer=0;
$('search').addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>render(true),120);});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){_hiddenSinceAt=Date.now();clearTimeout(timer);return;}
  const now=Date.now();
  const hiddenGap=_hiddenSinceAt?(now-_hiddenSinceAt):0;
  _hiddenSinceAt=0;
  const hasLive=games.some(g=>g.state==='in');
  const staleMs=hasLive?20000:90000;
  const age=updated?(now-updated.getTime()):Infinity;
  if(hiddenGap>SNAPSHOT_FRESH_MS || age>SNAPSHOT_FRESH_MS){
    // Returned after a long gap: clear stale grace/moment state and require 1 fresh baseline poll before firing any moment triggers
    markResumeBaselineNeeded();
    try{ laFinal.clear(); laEvents.clear(); laSit.clear(); flashMap.clear(); }catch{}
  }
  if(age>=staleMs || _resumeBaselinePending) refresh({silent:true});
  else{clearTimeout(timer);timer=setTimeout(()=>refresh({silent:true}),Math.max(1000,staleMs-age));}
});
let touchStartX=0, touchStartY=0, touchStartT=0;
document.addEventListener('touchstart', e => {
  if($('detail').open || e.target.closest('#sports, button, a, input, .rp-series, .rp-controls, .rd-tabs, .uf-rk-panel, .uf-rk-scroll, .dp-tabs, .dp-hscroll')) return;
  touchStartX = e.changedTouches[0].screenX;
  touchStartY = e.changedTouches[0].screenY;
  touchStartT = e.timeStamp;
}, {passive:true});
document.addEventListener('touchend', e => {
  if($('detail').open || !touchStartX) return;
  const dx = e.changedTouches[0].screenX - touchStartX;
  const dy = e.changedTouches[0].screenY - touchStartY;
  const dt = Math.max(1, e.timeStamp - touchStartT);
  const vx = Math.abs(dx) / dt;
  const horizontal = Math.abs(dx) > Math.abs(dy)*1.2;
  const farEnough = Math.abs(dx) > 35;
  const flick = vx > 0.3 && Math.abs(dx) >= 20;
  if(horizontal && (farEnough || flick)){
    const sports = Object.keys(SPORTS);
    let idx = sports.indexOf(sport);
    if(dx < 0 && idx < sports.length-1) sport = sports[idx+1];
    else if(dx > 0 && idx > 0) sport = sports[idx-1];
    else { touchStartX=0; return; }
    recentExpanded=false;upcomingExpanded=false;resultsExpanded=false;pinnedExpanded=false;
    save('sport', sport);
    show();
  }
  touchStartX=0;
}, {passive:true});

// === header-hide ===
(function(){
  const hdr=document.querySelector('header'); if(!hdr) return;
  let lastY=Math.max(0,window.scrollY||0), acc=0, hidden=false;
  const setHidden=h=>{ if(h===hidden) return; hidden=h; hdr.classList.toggle('hdr-hide',h); };
  const onScroll=()=>{
    const y=window.scrollY||0;
    const dlg=document.getElementById('detail');
    if(dlg&&dlg.open){ lastY=Math.max(0,y); return; } // don't react while the detail popup is open
    if(y<40){ setHidden(false); acc=0; lastY=Math.max(0,y); return; } // near top (also iOS bounce y<=0)
    if(hdr.contains(document.activeElement) && document.activeElement!==hdr && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)){ setHidden(false); lastY=y; return; }
    const dy=y-lastY; lastY=y;
    if(!dy) return;
    if((dy>0)!==(acc>0)) acc=0; // direction change resets the accumulator
    acc+=dy;
    if(acc>9 && y>70) setHidden(true);
    else if(acc<-4) setHidden(false);
  };
  window.addEventListener('scroll',onScroll,{passive:true});
  hdr.addEventListener('focusin',()=>setHidden(false));
})();

// === calendar ===
const CAL_DUR={nfl:180,cfb:180,nba:150,nhl:150,ufc:180};
function calTitle(g){
  const [A,H]=g.teams;
  const lab=SPORTS[sport]?.label||sport.toUpperCase();
  if(sport==='ufc') return (A.full||A.name)+' vs '+(H.full||H.name)+' ('+lab+')';
  return A.name+' at '+H.name+' ('+lab+')';
}
function calLoc(g){const loc=[g.city,g.st].filter(Boolean).join(', ');return [g.venue,loc].filter(Boolean).join(', ')}
function calDurText(m){return (m%60?Math.floor(m/60)+'.5':String(m/60))+' hrs'}
function calWhen(g){return g.date.toLocaleString([], {weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'})}
let calGameId=null;
function calOpen(gid){
  const g=games.find(x=>String(x.id)===String(gid));
  if(!g||g.state!=='pre') return;
  calGameId=g.id;
  let ov=$('cal-ov');
  if(!ov){ov=document.createElement('dialog');ov.id='cal-ov';document.body.appendChild(ov);
  ov.addEventListener('cancel',e=>{e.preventDefault();calClose();});
  ov.addEventListener('click',e=>{if(e.target===ov) calClose();});}
  const dur=CAL_DUR[sport]||180, loc=calLoc(g);
  const rows=[['When','🗓️ '+esc(calWhen(g))+'<small>About '+calDurText(dur)+' · reminder 15 min before</small>']];
  if(g.tv) rows.push(['TV','📺 '+esc(g.tv)]);
  if(loc) rows.push(['Venue','📍 '+esc(loc)]);
  ov.innerHTML='<div class="cal-sheet" role="dialog" aria-modal="true" aria-labelledby="cal-title"><div class="cal-k">Add to Calendar</div><h3 id="cal-title">'+esc(calTitle(g))+'</h3>'
    +rows.map(r=>'<div class="cal-r"><span class="cal-fk">'+r[0]+'</span><span class="cal-fv">'+r[1]+'</span></div>').join('')
    +'<div class="cal-btns"><button type="button" class="cal-btn" data-cal-cancel>Cancel</button><button type="button" class="cal-btn pri" data-cal-add>📅 Add to Calendar</button></div></div>';
  if(!ov.open) ov.showModal();
  requestAnimationFrame(()=>ov.classList.add('on'));
}
function calClose(){
  const ov=$('cal-ov'); if(!ov) return;
  ov.classList.remove('on');
  setTimeout(()=>{if(!ov.classList.contains('on')&&ov.open) ov.close();},180);
  calGameId=null;
}
const icsEsc=v=>String(v??'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
function icsDate(d){return d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')}
function icsFold(line){
  const enc=new TextEncoder(); let out='', cur='', len=0;
  for(const ch of line){const n=enc.encode(ch).length; if(len+n>74){out+=cur+'\r\n ';cur='';len=1;} cur+=ch; len+=n;}
  return out+cur;
}
function calICS(g){
  const dur=CAL_DUR[sport]||180;
  const start=g.date, end=new Date(start.getTime()+dur*60e3);
  const desc=[calTitle(g), g.tv?'TV: '+g.tv:'', 'Added from Grok Scoreboard'].filter(Boolean).join('\n');
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Grok Scoreboard//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH','BEGIN:VEVENT',
    'UID:'+sport+'-'+g.id+'@grok-scoreboard','DTSTAMP:'+icsDate(new Date()),'DTSTART:'+icsDate(start),'DTEND:'+icsDate(end),
    'SUMMARY:'+icsEsc(calTitle(g))];
  const loc=calLoc(g); if(loc) L.push('LOCATION:'+icsEsc(loc));
  L.push('DESCRIPTION:'+icsEsc(desc),'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+icsEsc(calTitle(g)+' starts in 15 minutes'),'TRIGGER:-PT15M','END:VALARM','END:VEVENT','END:VCALENDAR');
  return L.map(icsFold).join('\r\n')+'\r\n';
}
function calDownload(g){
  const blob=new Blob([calICS(g)],{type:'text/calendar;charset=utf-8'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url; a.download=(calTitle(g).replace(/[^\w]+/g,'-').replace(/^-|-$/g,'')||'game')+'.ics';
  a.style.display='none'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function calAddedFlash(gid){
  const b=$('detail').querySelector('.dp-cal[data-cal="'+CSS.escape(String(gid))+'"]');
  if(!b) return;
  const ok=b.querySelector('.cal-ok'); if(ok) ok.textContent=' ✓ Added';
  b.classList.add('added');
  setTimeout(()=>{b.classList.remove('added'); if(ok) ok.textContent='';},2200);
}
document.addEventListener('click',e=>{
  const t=e.target; if(!t||!t.closest) return;
  const cb=t.closest('[data-cal]');
  if(cb){e.preventDefault();e.stopPropagation();calOpen(cb.dataset.cal);return;}
  if(t.closest('[data-cal-cancel]')||t.id==='cal-ov'){e.preventDefault();calClose();return;}
  if(t.closest('[data-cal-add]')){
    e.preventDefault();
    const g=games.find(x=>String(x.id)===String(calGameId));
    const gid=calGameId;
    if(g) calDownload(g);
    calClose();
    if(g) calAddedFlash(gid);
  }
},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('cal-ov')&&$('cal-ov').open){e.preventDefault();e.stopPropagation();calClose();}},true);

// === loading-splash ===
var refreshManual=false, sportLoading=false, loadCount=0, topHideT=0, noteHoldT=0;
function loadBegin(){
  loadCount++;
  clearTimeout(topHideT);
  const tb=$('topbar'); if(tb){tb.classList.remove('done');tb.classList.add('on');}
  clearTimeout(noteHoldT);
  const n=$('note'); if(n) n.classList.add('refreshing');
  const tx=$('note-txt'); if(tx) tx.textContent='Refreshing\u2026';
}
function loadEnd(current, manual){
  loadCount=Math.max(0,loadCount-1);
  if(loadCount>0) return;
  sportLoading=false;
  const tb=$('topbar');
  if(tb&&tb.classList.contains('on')){tb.classList.add('done');topHideT=setTimeout(()=>tb.classList.remove('on','done'),260);}
  const restore=()=>{
    if(loadCount>0) return;
    const n=$('note'); if(n) n.classList.remove('refreshing');
    const tx=$('note-txt');
    if(tx&&/^Refreshing/.test(tx.textContent)&&updated) tx.textContent=updatedNoteText();
    paintUpdatedNote();
  };
  noteHoldT=setTimeout(restore,220);
  if(!updated&&!games.length) render(true);
  splashDone();
  if(manual&&current){
    const L=$('list');
    if(L&&!reduceMotion()){L.classList.remove('settle');void L.offsetWidth;L.classList.add('settle');setTimeout(()=>L.classList.remove('settle'),220);}
  }
}
function skeletonHTML(spKey){
  // v2.2: sport-aware skeletons (AG v4.1 idea) — same placeholder pass as before, laid out like the tab's cards
  const sp=spKey||(typeof sport!=='undefined'?sport:'nfl');
  const sh='<span class="sk-shine"></span>';
  if(sp==='racing'){
    const hero='<div class="sk-card sk-hero" aria-hidden="true" style="--ski:0"><div class="sk-top"><i class="sk-b sk-w2"></i><i class="sk-b sk-pill"></i></div><i class="sk-b sk-title"></i><i class="sk-b sk-sub"></i>'+sh+'</div>';
    const rRow='<div class="sk-rrow"><i class="sk-shd"></i><i class="sk-b sk-w3"></i><i class="sk-b sk-gap"></i></div>';
    const race=i=>'<div class="sk-card sk-race" aria-hidden="true" style="--ski:'+i+'"><i class="sk-stripe"></i><div class="sk-top"><i class="sk-b sk-w1"></i><i class="sk-b sk-pill"></i></div><i class="sk-b sk-title"></i>'+rRow+rRow+rRow+rRow+sh+'</div>';
    return hero+race(1)+race(2)+race(3);
  }
  if(sp==='ufc'){
    const bout=i=>'<div class="sk-card sk-ufc" aria-hidden="true" style="--ski:'+i+'"><div class="sk-top"><i class="sk-b sk-w2"></i><i class="sk-b sk-pill"></i></div><div class="sk-vs"><div class="sk-fighter"><i class="sk-c sk-clg"></i><i class="sk-b sk-w2"></i></div><i class="sk-b sk-vsp"></i><div class="sk-fighter"><i class="sk-c sk-clg"></i><i class="sk-b sk-w2"></i></div></div>'+sh+'</div>';
    return '<h2 class="sk-h"><i class="sk-b sk-w2"></i></h2>'+bout(0)+bout(1)+bout(2);
  }
  if(sp==='boxing'){
    const bout=i=>'<div class="sk-card sk-ufc" aria-hidden="true" style="--ski:'+i+'"><div class="sk-top"><i class="sk-b sk-w2"></i><i class="sk-b sk-pill"></i></div><div class="sk-vs"><div class="sk-fighter"><i class="sk-c sk-clg"></i><i class="sk-b sk-w2"></i></div><i class="sk-b sk-vsp"></i><div class="sk-fighter"><i class="sk-c sk-clg"></i><i class="sk-b sk-w2"></i></div></div>'+sh+'</div>';
    return '<h2 class="sk-h"><i class="sk-b sk-w2"></i></h2>'+bout(0)+bout(1)+bout(2);
  }
  if(sp==='pga'){
    const pRow='<div class="sk-prow"><i class="sk-b sk-ppos"></i><i class="sk-b sk-w3"></i><i class="sk-b sk-sc"></i></div>';
    const trn=i=>'<div class="sk-card sk-pga" aria-hidden="true" style="--ski:'+i+'"><div class="sk-top"><i class="sk-b sk-w1"></i><i class="sk-b sk-pill"></i></div><i class="sk-b sk-title"></i>'+pRow+pRow+pRow+pRow+pRow+sh+'</div>';
    return trn(0)+trn(1);
  }
  const game=i=>'<div class="sk-card sk-game" aria-hidden="true" style="--ski:'+i+'"><div class="sk-top"><i class="sk-b sk-w1"></i><i class="sk-b sk-pill"></i></div><div class="sk-row"><i class="sk-c"></i><div class="sk-nm"><i class="sk-b sk-w3"></i><i class="sk-b sk-rec"></i></div><i class="sk-b sk-sc"></i></div><div class="sk-row"><i class="sk-c"></i><div class="sk-nm"><i class="sk-b sk-w3"></i><i class="sk-b sk-rec"></i></div><i class="sk-b sk-sc"></i></div>'+sh+'</div>';
  return '<h2 class="sk-h"><i class="sk-b sk-w2"></i></h2>'+game(0)+game(1)+game(2)+game(3);
}
var splashGone=false, splashStart=performance.now();
function splashHide(){
  const el=$('splash'); if(!el||splashGone) return;
  splashGone=true;
  el.classList.add('ready'); // v2.2: ignition lights flash green as the splash leaves
  el.classList.add('out');
  el.style.pointerEvents='none';
  setTimeout(()=>{el.style.display='none';},260);
}
function splashDone(){
  if(splashGone) return;
  const wait=Math.max(0,400-(performance.now()-splashStart));
  setTimeout(()=>{ const el=$('splash'); if(el&&!splashGone) el.classList.add('ready'); },Math.max(0,wait-120));
  setTimeout(splashHide,wait);
}
setTimeout(splashHide,1500);

// === a2hs ===
(function(){
  const KEY='sb_a2hs_dismissed_v2';
  let deferred=null, shown=false;
  const standalone=()=>{try{return window.matchMedia('(display-mode: standalone)').matches||window.matchMedia('(display-mode: fullscreen)').matches||window.navigator.standalone===true}catch{return false}};
  const dismissed=()=>{try{return localStorage.getItem(KEY)==='1'}catch{return false}};
  const ua=navigator.userAgent||'';
  const iOS=/iPad|iPhone|iPod/.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const mobile=()=>iOS||/Android/i.test(ua)||window.matchMedia('(pointer: coarse)').matches||innerWidth<=768;
  function hide(persist){
    const el=document.getElementById('a2hs');
    if(persist){try{localStorage.setItem(KEY,'1')}catch{}}
    if(!el) return;
    el.classList.remove('on');
    setTimeout(()=>{el.hidden=true;},220);
  }
  function show(){
    if(IS_PREVIEW_BUILD||shown||standalone()||dismissed()) return;
    if(!deferred&&!mobile()) return;
    const sp=document.getElementById('splash');
    if(sp&&getComputedStyle(sp).display!=='none'){setTimeout(show,250);return;}
    shown=true;
    let el=document.getElementById('a2hs');
    if(!el){el=document.createElement('div');el.id='a2hs';el.setAttribute('role','dialog');el.setAttribute('aria-label','Install Scoreboard');document.body.appendChild(el);}
    const canPrompt=!!deferred;
    const sub=canPrompt?'Get live scores like an app.':iOS?'Tap Share \u2192 Add to Home Screen':'Tap \u22EE \u2192 Add to Home screen';
    el.innerHTML='<div class="a2-ico" aria-hidden="true"><img src="./icon-192.png?v=2" alt="" onerror="this.replaceWith(document.createTextNode(\u0027\uD83C\uDFC8\u0027))"></div><div class="a2-txt"><b>Install Scoreboard</b><small>'+sub+'</small></div>'
      +(canPrompt?'<button type="button" class="a2-btn" data-a2-install>Install App</button>':'<button type="button" class="a2-btn ghost" data-a2-dismiss>Got it</button>')
      +'<button type="button" class="a2-x" data-a2-dismiss aria-label="Dismiss install banner">\u2715</button>';
    el.hidden=false; document.body.classList.remove('no-ticker');
    requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('on')));
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;if(shown){shown=false;const el=document.getElementById('a2hs');if(el)el.remove();}show();});
  window.addEventListener('appinstalled',()=>{deferred=null;hide(true);});
  document.addEventListener('click',async e=>{
    const t=e.target; if(!t||!t.closest) return;
    if(t.closest('#a2hs [data-a2-dismiss]')){hide(true);return;}
    if(t.closest('#a2hs [data-a2-install]')){
      const d=deferred; if(!d){hide(true);return;}
      deferred=null;
      try{d.prompt();await d.userChoice;}catch{}
      hide(true);
    }
  });
  const start=()=>setTimeout(show,900);
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();

// === look-dock ===
(function(){
  const LG={nfl:'#22d3ee',cfb:'#22c55e',nba:'#f97316',nhl:'#38bdf8',ufc:'#ef4444'};
  const hdr=document.querySelector('header');
  const panel=$('pp-panel');
  const dlg=$('detail');
  // 1. League ambient glow
  function clearSportLit(){
    const ae=document.activeElement;
    if(ae && ae!==document.body && ae.closest && ae.closest('#sports')) ae.blur();
    for(const b of sportsNav.querySelectorAll('button[data-sports]')){
      const on=b.dataset.sports===sport;
      if(b.classList.contains('on')!==on) b.classList.toggle('on',on);
      for(const c of ['active','tap-refresh','lit']) if(b.classList.contains(c)) b.classList.remove(c);
      b.setAttribute('aria-pressed',String(on));
    }
  }
  function paintGlow(){ document.documentElement.style.setProperty('--lg',LG[sport]||'#22d3ee'); document.body.dataset.league=sport; queueMicrotask(clearSportLit); }
  paintGlow();
  const sportsNav=$('sports');
  new MutationObserver(paintGlow).observe(sportsNav,{attributes:true,subtree:true,attributeFilter:['class']});

  // 5. Playoff modal chrome + body lock
  let savedY=0, locked=false;
  function lockBody(on){
    if(on===locked) return;
    locked=on;
    if(on){ savedY=window.scrollY; document.body.classList.add('pp-locked'); document.body.style.position='fixed'; document.body.style.top=(-savedY)+'px'; document.body.style.left='0'; document.body.style.right='0'; document.body.style.width='100%'; }
    else { document.body.classList.remove('pp-locked'); document.body.style.position=''; document.body.style.top=''; document.body.style.left=''; document.body.style.right=''; document.body.style.width=''; window.scrollTo(0,savedY); }
  }
  function decoratePanel(){
    if(!panel) return;
    const open=ppOpen && !panel.hidden;
    panel.classList.toggle('pp-modal',open);
    if(open && !panel.querySelector('.pp-sheet')){
      const mode=isInPlayoffWindow(sport)?ppMode(sport):'standings';
      const body=panel.querySelector('.pp-body');
      const sheet=document.createElement('div'); sheet.className='pp-sheet'; sheet.setAttribute('role','dialog'); sheet.setAttribute('aria-modal','true');
      const top=document.createElement('div'); top.className='pp-sheet-top'+(mode==='standings'?' standings':'');
      const title=mode==='playoff'?'🏆 Playoff Picture':'📊 Standings';
      top.innerHTML='<b>'+title+' · '+esc(SPORTS[sport]?.label||'')+'</b><button type="button" class="pp-close" data-pp-close aria-label="Close">✕</button>';
      sheet.setAttribute('aria-label',title);
      const sb=document.createElement('div'); sb.className='pp-sheet-body';
      if(body) sb.appendChild(body);
      sheet.appendChild(top); sheet.appendChild(sb);
      panel.innerHTML=''; panel.appendChild(sheet);
      sb.scrollTop=0;
    }
    lockBody(open);
    const bar=document.querySelector('#playoff .pp-bar');
    if(bar){ bar.setAttribute('aria-haspopup','dialog'); }
  }
  window.__onAfterPpRender=decoratePanel;
  decoratePanel();
  function closePP(){ if(!ppOpen) return; ppOpen=false; ppRender(); }
  panel?.addEventListener('click',e=>{
    if(e.target===panel || (e.target.closest && e.target.closest('[data-pp-close]'))){ e.preventDefault(); closePP(); }
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape' && ppOpen){ e.preventDefault(); closePP(); } },true);

  // 3. Auto-hide filter row, keep league dock pinned
  let lastY=Math.max(0,window.scrollY||0), acc=0, tucked=false;
  // Tucking/untucking changes the header height, which makes the browser adjust scrollY
  // (scroll anchoring / bottom clamp). Those scroll events are layout noise, not user intent,
  // so direction detection pauses while the height animates and resyncs afterwards.
  let settling=false, settleT=0;
  function setTucked(t){
    if(t===tucked) return; tucked=t; hdr.classList.toggle('filters-tucked',t); hdr.classList.remove('hdr-hide');
    settling=true; clearTimeout(settleT);
    settleT=setTimeout(()=>{ settling=false; lastY=Math.max(0,window.scrollY||0); acc=0; },340);
  }
  addEventListener('pageshow',()=>clearSportLit());
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) clearSportLit(); });
  window.upgUntuck=()=>setTucked(false);
  window.addEventListener('scroll',()=>{
    hdr.classList.remove('hdr-hide');
    const y=Math.max(0,window.scrollY||0);
    if(locked || (dlg&&dlg.open)){ lastY=y; acc=0; return; }
    if(y<40){ setTucked(false); acc=0; lastY=y; return; }
    const dy=y-lastY; lastY=y;
    if(!dy) return;
    if(settling) return;
    if((dy>0)!==(acc>0)) acc=0;
    acc+=dy;
    if(acc>9 && y>70) setTucked(true);
    else if(acc<-4) setTucked(false);
  },{passive:true});

  // 4. Tap active league tab: top + refresh
  sportsNav.addEventListener('click',e=>{
    const b=e.target.closest && e.target.closest('button[data-sports]'); if(!b) return;
    if(b.dataset.sports!==sport) return;
    e.preventDefault(); e.stopPropagation();
    setTucked(false);
    window.scrollTo({top:0,behavior:reduceMotion()?'auto':'smooth'});
    b.classList.remove('tap-refresh'); void b.offsetWidth; b.classList.add('tap-refresh');
    setTimeout(()=>{ b.classList.remove('tap-refresh'); if(b.dataset.sports!==sport) b.classList.remove('on','active'); },700);
    const pill=$('note-pill');
    refreshManual=true; pill?.classList.add('busy');
    Promise.resolve().then(()=>refresh()).catch(()=>{}).finally(()=>pill?.classList.remove('busy'));
  },true);

  // helpers for swipes
  function inHScroll(target,stop){
    for(let el=target; el && el!==stop && el!==document.body; el=el.parentElement){
      if(el.scrollWidth>el.clientWidth+2 && /(auto|scroll)/.test(getComputedStyle(el).overflowX)) return true;
    }
    return false;
  }
  function modalOpen(){ return ppOpen || !!($('cal-ov')&&$('cal-ov').open) || !!document.querySelector('dialog[open]:not(#detail)'); }

  // 2a. Main feed swipe -> leagues (replaces older, looser handler by overriding its start guard)
  let ms=null;
  document.addEventListener('touchstart',e=>{
    ms=null;
    if(e.touches.length!==1 || dlg.open || modalOpen()) return;
    if(e.target.closest && e.target.closest('header,#a2hs,input,textarea,select')) return;
    if(inHScroll(e.target,null)) return;
    const t=e.touches[0]; ms={x:t.clientX,y:t.clientY,bad:false};
  },{passive:true,capture:true});
  document.addEventListener('touchmove',e=>{
    if(!ms) return;
    const t=e.touches[0], dx=t.clientX-ms.x, dy=t.clientY-ms.y;
    if(dy>12 && Math.abs(dy)>Math.abs(dx) && window.scrollY<=0) ms.bad=true; // pull-to-refresh zone
  },{passive:true,capture:true});
  document.addEventListener('touchend',e=>{
    if(!ms) return; const s=ms; ms=null;
    touchStartX=0; // cancel the older league-swipe handler for this gesture
    if(s.bad || dlg.open || modalOpen()) return;
    const t=e.changedTouches[0], dx=t.clientX-s.x, dy=t.clientY-s.y;
    if(Math.abs(dx)<60 || Math.abs(dx)<=Math.abs(dy)*1.5) return;
    if(document.querySelector('.ds-sheet') || document.getElementById('sport-drawer')?.hidden===false) return; // driver sheet / All Sports drawer open
    return; // SD-83: sport swipe handled by the conveyor swipe handler (visible order + wrap-around)
    const sports=Object.keys(SPORTS), idx=sports.indexOf(sport), j=dx<0?idx+1:idx-1;
    if(j<0||j>=sports.length) return;
    recentExpanded=false;upcomingExpanded=false;resultsExpanded=false;pinnedExpanded=false;
    sport=sports[j]; save('sport',sport); show(); paintGlow();
  },{passive:true,capture:true});

  // 2b. Detail popup swipe -> next/previous game in the visible list
  function visibleGameIds(){
    const ids=[];
    for(const el of $('list').querySelectorAll('[data-open]')){
      const id=el.dataset.open; if(id && !ids.includes(id) && games.some(g=>String(g.id)===String(id))) ids.push(id);
    }
    return ids;
  }
  let ds=null;
  dlg.addEventListener('touchstart',e=>{
    ds=null;
    if(!dlg.open || e.touches.length!==1 || ($('cal-ov')&&$('cal-ov').open)) return;
    if(dlg.querySelector('.team-sched,.sched')) return;
    if(inHScroll(e.target,dlg)) return;
    const t=e.touches[0];
    // Header (.dp-head / grab) -> switch games; tab content below -> switch tabs; UFC (no tabs) -> switch fights anywhere.
    const hasTabs=!!dlg.querySelector('.dp-tab');
    const onHead=!!(e.target.closest && e.target.closest('.dp-head,.sheet-grab'));
    ds={x:t.clientX,y:t.clientY,mode:(!hasTabs||onHead)?'game':'tab'};
  },{passive:true});
  dlg.addEventListener('touchend',e=>{
    if(!ds) return; const s=ds; ds=null;
    const t=e.changedTouches[0], dx=t.clientX-s.x, dy=t.clientY-s.y;
    if(Math.abs(dx)<60 || Math.abs(dx)<=Math.abs(dy)*1.5) return;
    if(s.mode==='tab'){
      const vis=dpTabsVisible().map(x=>x.dataset.dpTab), i=vis.indexOf(dlg.querySelector('.dp-tab.on')?.dataset.dpTab), j=dx<0?i+1:i-1;
      if(i<0||j<0||j>=vis.length) return;
      dpSwitch(vis[j],dx<0?1:-1);
      return;
    }
    const ids=visibleGameIds(), i=ids.findIndex(id=>String(id)===String(detailGameId));
    if(i<0) return;
    const j=dx<0?i+1:i-1;
    if(j<0||j>=ids.length) return;
    const g=games.find(x=>String(x.id)===String(ids[j])); if(!g) return;
    const tab=dlg.querySelector('.dp-tab.on')?.dataset.dpTab;
    const card=[...$('list').querySelectorAll('[data-open]')].find(el=>String(el.dataset.open)===String(g.id));
    details(g, card||lastCard);
    if(tab && dlg.querySelector('.dp-tab[data-dp-tab="'+tab+'"]')) dpSwitch(tab,null,true);
    const pn=dlg.querySelector('.dp-panels'); if(pn) pn.scrollTop=0; dlg.scrollTop=0;
    if(!reduceMotion()){ dlg.classList.remove('gm-in-l','gm-in-r'); void dlg.offsetWidth; dlg.classList.add(dx<0?'gm-in-l':'gm-in-r'); }
  },{passive:true});
  dlg.addEventListener('touchcancel',()=>{ds=null},{passive:true});
})();
(function(){
  const dock=document.querySelector('header'); if(!dock) return;
  let fullH=0;
  const set=()=>{
    const h=Math.round(dock.getBoundingClientRect().height);
    if(h>0){
      document.documentElement.style.setProperty('--dock-h',h+'px');
      if(!dock.classList.contains('filters-tucked') || h>fullH){
        fullH=Math.max(h, fullH);
        document.documentElement.style.setProperty('--dock-h-full',fullH+'px');
      }
    }
  };
  set();
  if(window.ResizeObserver) new ResizeObserver(set).observe(dock);
  addEventListener('resize',()=>{ fullH=0; set(); },{passive:true});
})();

// === lafx ===
const laFx=(()=>{
  const items=new Map(); let raf=0,last=0,io=null;
  const rm=()=>LA_RM();
  const rgb=hex=>{const m=/^#?([0-9a-f]{6})$/i.exec(String(hex||'').trim());if(!m) return null;const n=parseInt(m[1],16);return [(n>>16)&255,(n>>8)&255,n&255];};
  const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
  function mode(card){
    const c=card.classList;
    const burst=c.contains('la-flash')||c.contains('la-ko');
    let amb=null;
    if(c.contains('la-upset')||c.contains('la-champ')) amb='gold';
    else if(c.contains('la-nohit')) amb='silver';
    else if(c.contains('la-cold')) amb='frost';
    else if(c.contains('la-run')) amb='streak';
    else if((c.contains('la-fire')&&!c.contains('la-ot'))||c.contains('la-2min')) amb='ember';
    return {amb,burst};
  }
  function spawn(p,it,init){
    const W=it.w,H=it.h,m=it.amb;
    if(m==='ember'){
      if(Math.random()<0.7){p.x=W*(0.55+Math.random()*0.45);p.y=H+(init?-Math.random()*H*0.9:4);}
      else{p.x=W-Math.random()*10;p.y=init?Math.random()*H:H*Math.random();}
      p.vy=-(8+Math.random()*14);
    }else if(m==='frost'){
      const corner=Math.floor(Math.random()*4), top=corner<2, left=corner%2===0;
      p.x=left?Math.random()*W*0.3:W-Math.random()*W*0.3;
      p.y=init?Math.random()*H:(top?-4:H*0.55+Math.random()*H*0.45);
      if(top&&!init) p.y=-4;
      p.vy=5+Math.random()*9;            // snow drifts downward, slowly
      p.cx=left; p.top=top;
    }else if(m==='streak'){
      // run: rising streak motes along the hot team's side
      const right=it.card.dataset.runSide==='r';
      p.x=right?W-4-Math.random()*W*0.2:4+Math.random()*W*0.2;
      p.y=init?Math.random()*H:H+4;
      p.vy=-(22+Math.random()*26);
    }else if(m==='silver'){
      const left=Math.random()<0.5;
      p.x=left?Math.random()*W*0.28:W-Math.random()*W*0.28;
      p.y=init?Math.random()*H:-4;
      p.vy=4+Math.random()*7;
    }else{
      // gold: along the perimeter
      const side=Math.random();
      if(side<0.45){p.x=W-Math.random()*14;p.y=Math.random()*H;}
      else if(side<0.7){p.x=Math.random()*14;p.y=Math.random()*H;}
      else if(side<0.85){p.x=Math.random()*W;p.y=Math.random()*10;}
      else{p.x=Math.random()*W;p.y=H-Math.random()*10;}
      p.vy=-(3+Math.random()*6);
    }
    p.r=0.75+Math.random()*0.75;
    p.ph=Math.random()*Math.PI*2;p.sw=(m==='frost'?3:4)+Math.random()*7;p.sf=0.5+Math.random()*0.8;
    p.life=init?Math.random()*6:0;p.max=4+Math.random()*4;p.warm=Math.random();
  }
  function size(it){
    const r=it.card.getBoundingClientRect(); it.w=r.width; it.h=r.height;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    it.cv.width=Math.max(1,Math.round(it.w*dpr)); it.cv.height=Math.max(1,Math.round(it.h*dpr));
    it.ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  function burstOrigin(it){
    const card=it.card, cr=card.getBoundingClientRect();
    const sc=card.querySelector('.rt-row .score.la-pop');
    if(sc){const r=sc.getBoundingClientRect();return [r.left-cr.left+r.width/2, r.top-cr.top+r.height/2];}
    if(card.classList.contains('uf')){
      const win=card.querySelector('.uf-f .win'); const f=win?win.closest('.uf-f'):null;
      const right=f&&f.classList.contains('r');
      return [it.w*(right?0.78:0.22), it.h*0.55];
    }
    return [it.w*(card.classList.contains('la-flash-h')?0.86:0.14), it.h*0.5];
  }
  function makeBurst(it){
    const card=it.card;
    const kind=card.dataset.burst||(card.classList.contains('la-ko')?'ko':'');
    let col=card.classList.contains('la-ko')?[248,113,113]:(rgb(getComputedStyle(card).getPropertyValue('--fc'))||[110,231,183]);
    col=mix(col,[255,255,255],kind==='ko'?0.3:0.2);
    it.burstKind=kind;
    const [ox,oy]=burstOrigin(it);
    const key=card.dataset.fxk||String(performance.now());
    if(it.burstKey===key) return;
    it.burstKey=key;
    it.burst=[];
    const slam=kind==='slam';
    const pick6=kind==='pick6', hat=kind==='hat';
    const N=slam?96:pick6?64:hat?56:kind==='ko'?34:28;
    for(let i=0;i<N;i++){
      const a=Math.random()*Math.PI*2, sp=kind==='ko'?30+Math.random()*64:22+Math.random()*52;
      let bc=col;
      if(kind==='goal') bc=Math.random()<0.45?[240,249,255]:mix(col,[224,242,254],0.35);
      if(kind==='hr') bc=Math.random()<0.55?[253,224,71]:col;
      if(pick6){ const q=Math.random(); bc=q<0.4?[253,224,71]:q<0.7?[239,68,68]:q<0.85?[255,247,214]:mix(col,[255,255,255],0.3); }
      if(hat){ const q=Math.random(); bc=q<0.38?[253,224,71]:q<0.62?[224,242,254]:q<0.8?[251,191,36]:mix(col,[255,255,255],0.3); }
      if(slam){ const q=Math.random(); bc=q<0.42?[253,224,71]:q<0.62?[251,191,36]:q<0.74?[255,247,214]:q<0.88?mix(col,[255,255,255],0.25):[245,158,11]; }
      if(kind==='ko') bc=Math.random()<0.45?[255,255,255]:(Math.random()<0.5?[239,68,68]:[251,113,133]);
      const up=kind==='hr'||slam||pick6||hat;
      if(pick6||hat){
        const sa=Math.random()*Math.PI*2, ssp=(hat?26:36)+Math.random()*(hat?80:110);
        it.burst.push({x:ox,y:oy,vx:Math.cos(sa)*ssp,vy:-(36+Math.random()*(hat?80:105))+Math.sin(sa)*ssp*0.35,r:(hat?1.4:1.2)+Math.random()*1.5,life:0,max:1.6+Math.random()*0.8,col:bc,g:hat?52:66,tw:Math.random()*6.28});
      } else if(slam){
        // dense golden starburst: launch high and wide, then rain down across the tile
        const sa=Math.random()*Math.PI*2, ssp=40+Math.random()*120;
        it.burst.push({x:ox,y:oy,vx:Math.cos(sa)*ssp,vy:-(40+Math.random()*110)+Math.sin(sa)*ssp*0.35,r:1.2+Math.random()*1.5,life:0,max:1.7+Math.random()*0.8,col:bc,g:70,tw:Math.random()*6.28});
      } else
      it.burst.push({x:ox,y:oy,vx:Math.cos(a)*sp*(up?0.7:1),vy:up?-(30+Math.random()*60):Math.sin(a)*sp,r:(kind==='ko'?1.8+Math.random()*1.0:1.0+Math.random()*1.0),life:0,max:(kind==='ko'?1.5:1.2)+Math.random()*0.5,col:bc,g:up?46:22});
    }
    it.slam=slam?{ox,oy,col}:null;
    it.burstT=performance.now();
  }
  function dot(ctx,x,y,r,col,a){
    if(a<=0.01) return;
    const g=ctx.createRadialGradient(x,y,0,x,y,r*3.2);
    g.addColorStop(0,'rgba('+col+','+a+')');g.addColorStop(0.35,'rgba('+col+','+(a*0.55)+')');g.addColorStop(1,'rgba('+col+',0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r*3.2,0,Math.PI*2);ctx.fill();
  }
  function draw(it,dt,now){
    const ctx=it.ctx,W=it.w,H=it.h;
    ctx.clearRect(0,0,W,H);
    if(it.amb){
      for(const p of it.P){
        p.life+=dt;p.y+=p.vy*dt;p.ph+=p.sf*dt;
        if(p.life>p.max||p.y<-6||p.y>H+6) spawn(p,it,false);
        const x=p.x+Math.sin(p.ph)*p.sw;
        const t=p.life/p.max; const a=Math.sin(Math.PI*Math.min(1,t));
        let edge,col,peak;
        if(it.amb==='ember'){edge=Math.min(1,Math.max(0,(x-W*0.42)/(W*0.25))+Math.max(0,(p.y-H*0.7)/(H*0.2)));col=p.warm<0.7?'255,176,92':'255,214,150';peak=0.85;}
        else if(it.amb==='frost'){const dx=Math.min(x,W-x)/(W*0.26);edge=Math.min(1,Math.max(0,1-dx)+Math.max(0,(p.y-H*0.72)/(H*0.2))*0.6);col=p.warm<0.6?'186,230,253':'224,242,254';peak=0.7;}
        else if(it.amb==='streak'){edge=1;col=p.warm<0.55?'103,232,249':'252,211,77';peak=0.8;}
        else if(it.amb==='silver'){const dx=Math.min(x,W-x)/(W*0.24);edge=Math.min(1,Math.max(0,1-dx));col=p.warm<0.5?'203,213,225':'186,230,253';peak=0.6;}
        else{const dx=Math.min(x,W-x)/(W*0.2), dy=Math.min(p.y,H-p.y)/(H*0.22);edge=Math.min(1,Math.max(0,1-Math.min(dx,dy)));col=p.warm<0.6?'250,204,96':'253,230,138';peak=0.75;}
        dot(ctx,x,p.y,p.r,col,a*peak*Math.min(1,edge));
      }
    }
    if(it.burst&&it.burst.length){
      let alive=false;
      for(const b of it.burst){
        b.life+=dt; if(b.life>b.max) continue; alive=true;
        b.vy+=(b.g||22)*dt; b.x+=b.vx*dt; b.y+=b.vy*dt; b.vx*=(1-1.2*dt);
        const k=1-b.life/b.max;
        const tw=b.tw!=null?(0.72+0.28*Math.sin(b.life*26+b.tw)):1;
        dot(ctx,b.x,b.y,b.r,b.col.join(','),Math.min(1,k*1.4)*tw);
      }
      if(it.slam){
        const age=(now-(it.burstT||now))/1000, S=it.slam, R=Math.max(it.w,it.h)*0.62;
        // central golden flash
        if(age<0.5) dot(ctx,S.ox,S.oy,10+age*30,'255,236,160',(1-age/0.5)*0.75);
        // multi-ring shockwave: gold, white-gold, team color
        const rings=[[0,1.0,'253,224,71',2.4],[0.10,0.8,'255,247,214',1.6],[0.22,1.15,S.col.join(','),2.0],[0.36,0.9,'251,191,36',1.4]];
        for(const [dl,sc,c,lw] of rings){
          const t=(age-dl)/1.15; if(t<=0||t>=1) continue; alive=true;
          const rad=6+R*sc*(1-Math.pow(1-t,2.2));
          ctx.save(); ctx.globalAlpha=(1-t)*0.85; ctx.strokeStyle='rgba('+c+',1)'; ctx.lineWidth=lw*(1-t*0.6);
          ctx.shadowColor='rgba('+c+',.9)'; ctx.shadowBlur=10;
          ctx.beginPath(); ctx.ellipse(S.ox,S.oy,rad,rad*0.82,0,0,Math.PI*2); ctx.stroke(); ctx.restore();
        }
        if(age>2.6) it.slam=null;
      }
      if(!alive){ it.burst=null; it.slam=null; }
    }
  }
  function tick(now){
    raf=0;
    const dt=Math.min(0.05,(now-last)/1000||0.016); last=now;
    let active=false;
    for(const [card,it] of items){
      if(!card.isConnected){items.delete(card); if(io) io.unobserve(card); continue;}
      if(!it.vis||document.hidden) continue;
      active=true; draw(it,dt,now);
    }
    if(active) raf=requestAnimationFrame(tick);
  }
  function kick(){ if(!raf && !rm()){ last=performance.now(); raf=requestAnimationFrame(tick); } }
  function sync(){
    if(!io && 'IntersectionObserver' in window){
      io=new IntersectionObserver(es=>{for(const e of es){const it=items.get(e.target); if(it) it.vis=e.isIntersecting;} kick();},{rootMargin:'40px'});
    }
    for(const [card,it] of items){ if(!card.isConnected){items.delete(card); if(io) io.unobserve(card);} }
    for(const card of document.querySelectorAll('#list .game')){
      const {amb,burst}=mode(card);
      let cv=card.querySelector(':scope > canvas.la-fx');
      if(!amb&&!burst){ if(cv) cv.remove(); if(items.has(card)){items.delete(card); if(io) io.unobserve(card);} continue; }
      if(rm()){ if(cv) cv.remove(); continue; }
      if(!cv){ cv=document.createElement('canvas'); cv.className='la-fx'; cv.setAttribute('aria-hidden','true'); card.insertBefore(cv,card.firstChild); }
      let it=items.get(card);
      if(!it||it.cv!==cv){
        it={card,cv,ctx:cv.getContext('2d'),w:0,h:0,amb,P:[],vis:true,burst:null,burstKey:null};
        items.set(card,it); size(it);
        if(io) io.observe(card);
      }else if(it.amb!==amb){ it.amb=amb; it.P=[]; }
      if(it.amb && !it.P.length){ const N=it.amb==='gold'?22:it.amb==='frost'?26:it.amb==='silver'?20:it.amb==='streak'?22:30; for(let i=0;i<N;i++){const p={};spawn(p,it,true);it.P.push(p);} }
      const r=card.getBoundingClientRect(); if(Math.abs(r.width-it.w)>1||Math.abs(r.height-it.h)>1) size(it);
      if(burst) makeBurst(it);
    }
    kick();
  }
  document.addEventListener('visibilitychange',kick);
  addEventListener('resize',()=>{for(const it of items.values()) size(it);},{passive:true});
  const list=document.getElementById('list');
  let syncQ=0;
  const scheduleSync=recs=>{
    if(syncQ) return;
    if(recs&&recs.every(m=>m.target&&m.target.classList&&m.target.classList.contains('la-fx'))) return;
    // SD-92: run after the updated cards have painted (double rAF), so canvas sizing/bursts never delay the score paint
    syncQ=requestAnimationFrame(()=>{ syncQ=requestAnimationFrame(()=>{ syncQ=0; sync(); }); });
  };
  if(list) new MutationObserver(scheduleSync).observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  return {sync};
})();
const SI_MS=1500, SI_NEUTRAL=240;
const SI_TITLE={run:'🔥 SCORING RUN',rz:'🏈 RED ZONE',twoMin:'⏱ 2-MIN DRILL',fourthDown:'🔥 4TH DOWN',upset:'🏆 UPSET ALERT',crunch:'🔥 DOWN TO THE WIRE',blowout:'BLOWOUT',cold:'❄️ COLD QTR',clutch:'🔥 CLUTCH',pp:'⚡ POWER PLAY',pp53:'⚡⚡ 5-ON-3 PP',emptyNet:'🥅 EMPTY NET',ot:'OT',basesLoaded:'⚾ BASES LOADED',noHitter:'🧊 NO-HIT WATCH',ufcTitle:'🏆 TITLE FIGHT',ufcChamp:'🔥 CHAMP RDS',pick6:'🚨 PICK-6',to:'🚨 TURNOVER',hat:'🎩 HAT TRICK',lead:'🔄 LEAD CHANGE',slam:'💥 GRAND SLAM'};
const SI_PRIO=['pick6','slam','hat','to','lead','run','rz','fourthDown','twoMin','basesLoaded','pp53','pp','emptyNet','crunch','upset','ufcChamp','ufcTitle','blowout','cold','noHitter','ot','clutch'];
const siPrev=new Map(), siSeen=new Set(), siAct=new Map(), siCleanT=new Map();
let siSport=null;
function siFlags(card){
  const c=card.classList, f=[];
  if(c.contains('la-run')) f.push('run');
  if(c.contains('la-rz')) f.push('rz');
  if(c.contains('la-2min')) f.push('twoMin');
  if(c.contains('la-4th')) f.push('fourthDown');
  if(c.contains('la-upset')) f.push('upset');
  if(c.contains('la-buzzer')) f.push('crunch');
  if(c.contains('la-blow')) f.push('blowout');
  if(c.contains('la-cold')) f.push('cold');
  if(c.contains('la-fire')) f.push('clutch');
  if(c.contains('la-pp53')) f.push('pp53'); else if(c.contains('la-pp')) f.push('pp');
  if(c.contains('la-en')) f.push('emptyNet');
  if(c.contains('la-ot')) f.push('ot');
  if(c.contains('la-risp')) f.push('basesLoaded');
  if(c.contains('la-nohit')) f.push('noHitter');
  if(c.contains('uf')&&c.contains('la-champ')) f.push('ufcTitle');
  if(c.contains('la-cr')) f.push('ufcChamp');
  if(c.contains('la-pick6')) f.push('pick6'); else if(c.contains('la-to')) f.push('to');
  if(c.contains('la-hat')) f.push('hat');
  if(c.contains('la-leadchg')) f.push('lead');
  if(c.contains('la-slam')&&!c.contains('la-hat')) f.push('slam');
  return f;
}
function siSyncLive(){
  if(window.__laDemo) return;
  const list=document.getElementById('list'); if(!list) return;
  if(siSport!==sport){ siSport=sport; }
  const now=Date.now();
  for(const card of list.querySelectorAll('article.game')){
    const gid=card.dataset.open; if(!gid) continue;
    const cardSp=card.dataset.cardSport||sport;
    const key=cardSp+':'+gid, flags=siFlags(card), set=new Set(flags);
    if(!siSeen.has(key)){ siSeen.add(key); siPrev.set(key,set); siClearIntro(card); continue; }
    const prev=siPrev.get(key)||new Set();
    const born=flags.filter(f=>!prev.has(f));
    siPrev.set(key,set);
    if(born.length && !LA_RM() && card.classList.contains('live')){
      born.sort((a,b)=>SI_PRIO.indexOf(a)-SI_PRIO.indexOf(b));
      siAct.set(key,{kind:born[0],at:now});
    }
    const act=siAct.get(key);
    if(act && now-act.at<SI_MS && !LA_RM() && flags.includes(act.kind)){
      if(card.getAttribute('data-si')!==String(act.at) || !card.classList.contains('fx-state-intro')) siStartIntro(card,act.kind,now-act.at,act.at);
      else siKeepDelay(card,now-act.at);
      siScheduleClean(card,key,SI_MS-(now-act.at));
    }else{ if(act) siAct.delete(key); siClearIntro(card); }
  }
}
function siScheduleClean(card,key,ms){
  clearTimeout(siCleanT.get(key));
  siCleanT.set(key,setTimeout(()=>{ siCleanT.delete(key); siAct.delete(key); const c=card.isConnected?card:null; if(c) siClearIntro(c); },Math.max(30,ms)+40));
}
function siKeepDelay(card,el){ card.style.setProperty('--sid',(-Math.max(0,el))+'ms'); }
const SI_KINDS=Object.keys(SI_TITLE);
function siClearIntro(card){
  if(!card.classList.contains('fx-state-intro') && !card.hasAttribute('data-si') && !card.querySelector(':scope .si-fx, :scope .si-banner')) return;
  card.classList.remove('fx-state-intro'); for(const k of SI_KINDS) card.classList.remove('si-k-'+k);
  card.removeAttribute('data-si'); card.style.removeProperty('--sid');
  for(const e of card.querySelectorAll('.si-fx, .si-banner')) e.remove();
  for(const e of card.querySelectorAll('.si-slam')) e.classList.remove('si-slam');
  for(const e of card.querySelectorAll('.si-zero')) e.classList.remove('si-zero');
  for(const e of card.querySelectorAll('[style*="--d:"],[style*="--whip"]')){ e.style.removeProperty('--d'); e.style.removeProperty('--whip'); }
}
function siEl(cls,style){ const i=document.createElement('i'); i.className='si-fx '+cls; i.setAttribute('aria-hidden','true'); if(style) i.setAttribute('style',style); return i; }
function siTeamColor(card,side){ const v=getComputedStyle(card).getPropertyValue(side==='r'?'--b':'--a').trim(); return /^#[0-9a-f]{6}$/i.test(v)?v:''; }
function siFbGeo(card){
  const mk=card.querySelector('.hudt .fmkr');
  let los=50; if(mk){ const l=parseFloat(mk.style.left); if(Number.isFinite(l)) los=l; }
  let dir=mk&&mk.classList.contains('dl')?'l':mk&&mk.classList.contains('dr')?'r':'r';
  return {los:Math.max(2,Math.min(98,los)),dir};
}
function siStartIntro(card,kind,elapsed,stamp){
  siClearIntro(card);
  card.classList.add('fx-state-intro','si-k-'+kind);
  card.setAttribute('data-si',String(stamp||Date.now()));
  siKeepDelay(card,elapsed||0);
  card.appendChild(siEl('si-sweep'));
  // title slam target: matching pill, else slam badge, else a transient banner
  const pills=[...card.querySelectorAll('.la-pill, .la-plus-hat, .la-plus-slam')];
  let tgt=null;
  const want={run:/RUN/,upset:/UPSET/,twoMin:/2-MIN/,fourthDown:/4TH/,crunch:/CRUNCH/,blowout:/BLOWOUT/,cold:/COLD/,pp:/^PP$|POWER/,pp53:/5-ON-3/,emptyNet:/EMPTY/,ot:/OT|SHOOTOUT/,basesLoaded:/BASES|RISP/,noHitter:/NO-HIT/,ufcTitle:/TITLE|MAIN/,ufcChamp:/TITLE|MAIN|CHAMP/,pick6:/PICK/,to:/TURNOVER/,lead:/LEAD/,hat:/HAT/,slam:/SLAM/,clutch:/CLUTCH/,rz:/RED ZONE/}[kind];
  if(want) tgt=pills.find(p=>want.test(p.textContent.toUpperCase()))||null;
  if(!tgt && pills.length && kind!=='rz') tgt=pills[0];
  if(tgt) tgt.classList.add('si-slam');
  else if(kind==='rz' || !pills.length){
    const b=document.createElement('b'); b.className='si-banner si-slam'; b.setAttribute('aria-hidden','true');
    let t=SI_TITLE[kind]||'';
    if(kind==='rz'){ const ll=card.querySelector('.live-line .ll-txt'); if(ll&&/goal/i.test(ll.textContent)) t='🏈 RED ZONE · GOAL TO GO'; }
    if(kind==='run'){ const hr=card.querySelector('.hud-run'); const m=hr&&/(\d+-0)/.exec(hr.textContent); if(m) t='🔥 '+m[1]+' RUN'; }
    b.textContent=t; card.appendChild(b);
  }
  siChoreo(card,kind);
}
function siChoreo(card,kind){
  const hud=card.querySelector('.hudt');
  const track=card.querySelector('.hudt.hud-fb .track');
  const seg=hud&&hud.querySelector('.seg');
  if(kind==='pick6' && track){
    const G=siFbGeo(card);
    // the returning team attacks the opposite end zone from where the offense was driving: direction = new possession's attack
    const col=siTeamColor(card,G.dir)||'#fde047';
    // Pick-6: the INT happens deep in the returning team's own territory, so launch the bolt from there (at least ~2/3 of the field away)
    // and let it streak across the whole field into the opposite end zone.
    const start=G.dir==='l'?Math.max(G.los,68):Math.min(G.los,32);
    track.appendChild(siEl('fb-pick6-laser '+G.dir,'--los:'+start+'%;--lzc:'+col));
    track.appendChild(siEl('fb-ez-flash '+G.dir,'--lzc:'+col));
  }else if(kind==='to' && track){
    const G=siFbGeo(card);
    // short bolt leaves the line of scrimmage heading the old offense's way, then flips back
    const old=G.dir==='l'?'r':'l';
    track.appendChild(siEl('fb-to-laser '+old,'--los:'+G.los+'%;--lzc:#f87171'));
  }else if(kind==='rz' && track){
    const G=siFbGeo(card);
    track.appendChild(siEl('fb-rz-scan '+G.dir));
  }else if(kind==='run'){
    card.appendChild(siEl('si-heat'));
    const pill=card.querySelector('.si-slam')||card.querySelector('.rt-top');
    const cr=card.getBoundingClientRect(), pr=pill?pill.getBoundingClientRect():cr;
    for(let n=0;n<7;n++){ const e=siEl('si-ember','left:'+Math.round(pr.left-cr.left+Math.random()*Math.max(20,pr.width))+'px;top:'+Math.round(pr.top-cr.top+pr.height*(0.3+Math.random()*0.6))+'px;--d:'+(260+n*55)+'ms;--dx:'+Math.round((Math.random()-.5)*30)+'px'); card.appendChild(e); }
  }else if(kind==='twoMin' || kind==='crunch'){
    card.appendChild(siEl('si-strobe'));
  }else if(kind==='cold'){
    card.appendChild(siEl('si-frost'));
  }else if(kind==='lead' && hud){
    const tw=hud.querySelector('.tugwrap'), puck=hud.querySelector('.tug-puck');
    if(tw&&puck){
      const lp=parseFloat(puck.style.left); const side=lp>=50?1:-1;
      const w=tw.getBoundingClientRect().width||200;
      puck.style.setProperty('--whip',(side*Math.max(12,Math.min(40,Math.abs(50-lp)+14))/100*w).toFixed(1)+'px');
      tw.appendChild(siEl('si-midtick'));
    }
  }else if((kind==='pp'||kind==='pp53') && seg){
    seg.appendChild(siEl('si-bolt b1')); seg.appendChild(siEl('si-bolt b2')); seg.appendChild(siEl('si-arc'));
    if(kind==='pp53'){ const b3=siEl('si-bolt b1','left:36.5%'); b3.style.animationDelay='calc(var(--sid,0ms) + 140ms)'; seg.appendChild(b3); }
  }else if(kind==='emptyNet' && seg){
    // trailing team = lower score; its end is the left (away) or right (home) side of the ice bar
    const sc=[...card.querySelectorAll('.rt-score')].map(e=>parseFloat(e.textContent)||0);
    const side=sc.length>=2&&sc[1]<sc[0]?'r':'l';
    seg.appendChild(siEl('si-crease '+side));
  }else if(kind==='hat'){
    for(let n=0;n<6;n++) card.appendChild(Object.assign(siEl('si-hatfall','left:'+(6+n*15.5)+'%;--d:'+(n%3)*110+'ms'),{textContent:'🎩'}));
    for(let n=0;n<12;n++) card.appendChild(siEl('si-spark','left:'+(3+Math.random()*94).toFixed(1)+'%;top:-6px;--d:'+Math.round(Math.random()*420)+'ms'));
  }else if(kind==='basesLoaded' || kind==='slam'){
    const row=card.querySelector('.hudt .hudmlb'), svg=row&&row.querySelector('.mb-dia');
    if(row&&svg){
      const rr=row.getBoundingClientRect(), sr=svg.getBoundingClientRect();
      const bases=svg.querySelectorAll('.mb-b'); // order in markup: 2nd, 3rd, 1st
      const pos=(el)=>{ const b=el.getBoundingClientRect(); return [b.left-rr.left+b.width/2, b.top-rr.top+b.height/2]; };
      const seq=[];
      if(bases.length>=3){ seq.push([bases[2],0],[bases[0],1],[bases[1],2]); }
      const step=kind==='slam'?150:230;
      for(const [el,n] of seq){ const [x,y]=pos(el); row.appendChild(siEl('si-bring','left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px;--d:'+(120+n*step)+'ms')); el.style.setProperty('--d',(120+n*step)+'ms'); }
      if(kind==='slam'){
        const hp=svg.querySelector('polygon');
        if(hp){ const [x,y]=pos(hp); row.appendChild(siEl('si-bring','left:'+x.toFixed(1)+'px;top:'+y.toFixed(1)+'px;--d:'+(120+3*step)+'ms;border-color:#fff')); }
        const cr=card.getBoundingClientRect();
        const cx=sr.left-cr.left+sr.width/2, cy=sr.top-cr.top+sr.height/2;
        for(let n=0;n<14;n++){ const a=n/14*Math.PI*2, d=26+Math.random()*26; card.appendChild(siEl('si-fw','left:'+cx.toFixed(1)+'px;top:'+cy.toFixed(1)+'px;--dx:'+(Math.cos(a)*d).toFixed(1)+'px;--dy:'+(Math.sin(a)*d).toFixed(1)+'px;--d:'+(560+Math.round(Math.random()*160))+'ms')); }
      }
    }
  }else if(kind==='noHitter'){
    card.appendChild(siEl('si-gleam'));
    const z=[...card.querySelectorAll('.rt-score')].find(e=>/^\s*0\b/.test(e.textContent));
    if(z) z.classList.add('si-zero');
  }else if(kind==='ufcTitle' || kind==='ufcChamp'){
    card.appendChild(siEl('si-spots'));
  }
}
const SI_DEMO_LOOP={'la-demo-2min':['twoMin',['la-2min']],'la-demo-rz':['rz',['la-rz']],'la-demo-upset':['upset',['la-upset']],'la-demo-4th':['fourthDown',['la-4th']],'la-demo-run':['run',['la-run']],'la-demo-buzzer':['crunch',['la-buzzer']],'la-demo-blow':['blowout',['la-blow','la-tilt-l','la-tilt-r']],'la-demo-cold':['cold',['la-cold']],'la-demo-pp':['pp',['la-pp']],'la-demo-en':['emptyNet',['la-en']],'la-demo-pp53':['pp53',['la-pp','la-pp53']],'la-demo-ot':['ot',['la-ot']],'la-demo-title':['ufcTitle',['la-champ']],'la-demo-cr':['ufcChamp',['la-cr','la-champ']],'la-demo-risp':['basesLoaded',['la-risp']],'la-demo-nohit':['noHitter',['la-nohit']]};
const SI_DEMO_EVT={'la-demo-to':'pick6','la-demo-hat':'hat','la-demo-lead':'lead','la-demo-slam':'slam'};
const siDemoSeq={}, siDemoT={}, siDemoPrev={};
function siDemoCancel(id){ for(const t of (siDemoT[id]||[])) clearTimeout(t); siDemoT[id]=[]; siDemoSeq[id]=(siDemoSeq[id]||0)+1; return siDemoSeq[id]; }
function siDemoLater(id,seq,ms,fn){ siDemoT[id].push(setTimeout(()=>{ if(siDemoSeq[id]!==seq||!laDemo) return; fn(); },ms)); }
function siDemoRestoreLoop(id){
  const card=document.getElementById(id), P=siDemoPrev[id]; if(!card||!P) return card;
  card.classList.remove('si-neutral');
  for(const c of P.cls) card.classList.add(c);
  for(const cv of card.querySelectorAll(':scope > canvas.la-fx')) cv.remove();
  laFx.sync();
  delete siDemoPrev[id];
  return card;
}
function siDemoLoopReplay(id){
  const [kind,cls]=SI_DEMO_LOOP[id];
  siDemoCancel(id); const seq=siDemoSeq[id];
  // clean slate from the template (also clears any in-flight intro)
  if(siDemoPrev[id]) siDemoRestoreLoop(id);
  let card=laDemoSwapCard(id); if(!card) return;
  if(LA_RM()){ laDemoRestartAnims(card); return; }
  // 1) calm neutral ~240ms
  const had=cls.filter(c=>card.classList.contains(c));
  siDemoPrev[id]={cls:had};
  for(const c of had) card.classList.remove(c);
  card.classList.add('si-neutral');
  for(const cv of card.querySelectorAll(':scope > canvas.la-fx')) cv.remove();
  laFx.sync();
  // 2) dramatic intro
  siDemoLater(id,seq,SI_NEUTRAL,()=>{
    const c=siDemoRestoreLoop(id); if(!c) return;
    laDemoRestartAnims(c);
    siStartIntro(c,kind,0);
  });
  // 3) settle into the ongoing loop
  siDemoLater(id,seq,SI_NEUTRAL+SI_MS,()=>{ const c=document.getElementById(id); if(c) siClearIntro(c); });
}
function siDemoEventIntro(id){
  const kind=SI_DEMO_EVT[id];
  const seq=siDemoCancel(id);
  const card=document.getElementById(id); if(!card||LA_RM()) return;
  siStartIntro(card,kind,0);
  siDemoLater(id,seq,SI_MS+(kind==='hat'?300:0),()=>{ const c=document.getElementById(id); if(c) siClearIntro(c); });
}
function siDemoResetAll(){ for(const id of Object.keys(siDemoSeq)){ siDemoCancel(id); if(siDemoPrev[id]) delete siDemoPrev[id]; } }
function laDemoReplayCard(btn){
  if(!laDemo) return;
  const lab=btn.closest('.la-demo-lab'); const card=lab&&lab.nextElementSibling;
  if(!card||!card.id) return;
  const id=card.id;
  if(LA_DEMO_EVENTS.has(id)){
    laDemoRP[id]=(laDemoRP[id]||0)+1;
    laDemoSwapCard(id);
    if(SI_DEMO_EVT[id]) siDemoEventIntro(id); // SD-65: signature intro choreography
    clearTimeout(laDemoRT[id]);
    laDemoRT[id]=setTimeout(()=>{ delete laDemoRT[id]; delete laDemoRP[id]; if(laDemo&&!laDemoPop) laDemoSwapCard(id); },9000);
    return;
  }
  if(SI_DEMO_LOOP[id]){ siDemoLoopReplay(id); return; } // SD-65: neutral → dramatic intro → loop
  const fresh=laDemoSwapCard(id);
  if(fresh) laDemoRestartAnims(fresh);
}
function fbSpecialDemoSection(){
  if(!IS_PREVIEW_BUILD) return '';
  const mk=(id,a,h,scA,scH,sit,det,stName)=>({id,date:new Date(),state:'in',_laSport:'nfl',detail:det,stName:stName||'',period:4,clock:'2:14',teams:[{name:a,full:a,nick:a,score:String(scA),color:'#004C54',tid:'1',ml:'+175',record:'10-4'},{name:h,full:h,nick:h,score:String(scH),color:'#E31837',tid:'2',ml:'-210',record:'11-3'}],sit,spread:h+' -3.5',total:'47.5',tv:['CBS']});
  const gKo=mk('demo-ko','PHI','KC',24,21,{down:0,yl:65,rz:true,posTxt:'PHI 35',possId:'1',awayTO:2,homeTO:3,playType:'Kickoff',play:'J.Elliott kicks 65 yards from PHI 35 to end zone, Touchback.'},'Q4 2:14');
  const gBlk=mk('demo-blk','BUF','BAL',20,20,{down:4,yl:28,rz:false,posTxt:'BAL 28',possId:'1',awayTO:1,homeTO:2,playType:'Blocked Field Goal',play:'T.Bass 46 yard field goal is BLOCKED by K.Hamilton!'},'Q4 0:52');
  const gTo=mk('demo-to','DET','SF',27,24,{down:2,yl:18,rz:true,posTxt:'DET 18',possId:'2',awayTO:3,homeTO:1,playType:'Pass Interception',play:'B.Purdy pass deep middle intended for B.Aiyuk INTERCEPTED by B.Branch at DET 12!'},'Q4 1:38');
  return '<h2>Special Teams &amp; High-Impact Demos (Preview Only)</h2>'+card(gKo)+card(gBlk)+card(gTo);
}
function laShowDemo(){
  if(!IS_PREVIEW_BUILD) return;
  laDemo=true; window.__laDemo=true; document.body.classList.add('la-demo-on');
  const list=$('list');
  list.innerHTML=laDemoHTML()+fbSpecialDemoSection();
  const m=document.getElementById('la-menu'); if(m) m.hidden=true;
  laFx.sync();
}
if(!IS_PREVIEW_BUILD){
  const _mb=document.getElementById('la-menu-btn'); if(_mb) _mb.remove();
  const _mm=document.getElementById('la-menu'); if(_mm) _mm.remove();
}
function laExitDemo(){
  laDemo=false; window.__laDemo=false; laDemoPop=0; laDemoFwAt=0; clearTimeout(laDemoFwTick); laDemoWoAt=0; clearTimeout(laDemoWoTick); laDemoScore=21; document.body.classList.remove('la-demo-on');
  for(const k in laDemoRP) delete laDemoRP[k]; for(const k in laDemoRT){clearTimeout(laDemoRT[k]); delete laDemoRT[k];}
  clearTimeout(laDemoTimer);
  siDemoResetAll();
  render(true);
}
document.addEventListener('click',e=>{
  const t=e.target;
  if(t.closest&&t.closest('#la-menu-btn')){if(!IS_PREVIEW_BUILD)return;const m=document.getElementById('la-menu');if(!m)return;const r=t.closest('#la-menu-btn').getBoundingClientRect();m.hidden=!m.hidden;m.style.top=(r.bottom+6)+'px';m.style.right=Math.max(8,innerWidth-r.right)+'px';return;}
  if(t.closest&&t.closest('#la-preview')){if(!IS_PREVIEW_BUILD)return;laShowDemo();return;}
  if(t.closest&&t.closest('#la-exit')){laExitDemo();return;}
  if(t.closest&&(t.closest('#la-fw-replay')||t.closest('[data-fw-replay]'))){laFwReplayDemo();return;}
  if(t.closest&&t.closest('[data-wo-replay]')){laWoReplayDemo();return;}
  if(t.closest&&t.closest('[data-la-replay]')){laDemoReplayCard(t.closest('[data-la-replay]'));return;}
  if(t.closest&&t.closest('#la-pop')){
    laDemoScore=27; laDemoPop=1; laDemoSeq++;
    for(const k in laDemoRP) delete laDemoRP[k]; for(const k in laDemoRT){clearTimeout(laDemoRT[k]); delete laDemoRT[k];}
    laShowDemo();
    clearTimeout(laDemoTimer);
    if(laDemoPop) laDemoTimer=setTimeout(()=>{if(laDemo&&laDemoPop){laDemoPop=0;laShowDemo();}},9000);
    return;
  }
  const m=document.getElementById('la-menu'); if(m&&!m.hidden&&!(t.closest&&t.closest('#la-menu'))) m.hidden=true;
});

// === dock ===
(function(){
  const nav=$('sports'); if(!nav) return;
  const hdr=nav.closest('header');
  const wrap=document.createElement('div'); wrap.className='dock-sports';
  nav.parentNode.insertBefore(wrap,nav); wrap.appendChild(nav);
  const more=document.createElement('button'); more.type='button'; more.id='sport-more';
  more.setAttribute('aria-haspopup','dialog'); more.setAttribute('aria-expanded','false'); more.setAttribute('aria-label','All sports');
  more.innerHTML='<span class="sm-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span>';more.title='All sports';
  wrap.appendChild(more);
  const drawer=document.createElement('div'); drawer.id='sport-drawer'; drawer.hidden=true;
  drawer.setAttribute('role','dialog'); drawer.setAttribute('aria-label','All sports');
  document.body.appendChild(drawer);
  const PIN_KEY='sportPins-v1';
  const HIDE_KEY='hiddenSports-v1';
  const getHidden=()=>{const h=load(HIDE_KEY,[]);if(!Array.isArray(h))return [];const all=Object.keys(SPORTS);const out=[...new Set(h.filter(s=>all.includes(s)))];return out.length>=all.length?out.slice(0,all.length-1):out};
  let hideHint='';
  function applyHidden(){
    const hid=getHidden();
    for(const b of btns()) b.classList.toggle('sd-hide',hid.includes(b.dataset.sports));
    updateFade();
  }
  function updateFade(){
    const noScroll=nav.scrollWidth<=nav.clientWidth+1;
    const atEnd=!noScroll&&nav.scrollLeft+nav.clientWidth>=nav.scrollWidth-2;
    wrap.classList.toggle('no-fade',noScroll); wrap.classList.toggle('at-end',atEnd);
  }
  nav.addEventListener('scroll',()=>updateFade(),{passive:true});
  window.addEventListener('resize',()=>updateFade());
  const getPins=()=>{const p=load(PIN_KEY,[]);return Array.isArray(p)?p.filter(s=>SPORTS[s]):[]};
  const ORDER_KEY='sportOrder-v1';
  const DEFAULT_ORDER=['nfl','cfb','nba','nhl','ufc','boxing','mlb','racing','pga'];
  function defaultOrder(){ const all=Object.keys(SPORTS); const d=DEFAULT_ORDER.filter(s=>all.includes(s)); for(const s of all) if(!d.includes(s)) d.push(s); return d; }
  // Fixed user order: saved sportOrder-v1 (missing/new sports appended). Never reshuffled by live counts or season.
  function getOrder(){
    const all=Object.keys(SPORTS); let o=load(ORDER_KEY,null);
    if(!Array.isArray(o)){ o=defaultOrder(); const pins=getPins().filter(s=>all.includes(s)); if(pins.length) o=[...pins,...o.filter(s=>!pins.includes(s))]; save(ORDER_KEY,o); }
    o=[...new Set(o.filter(s=>all.includes(s)))]; for(const s of all) if(!o.includes(s)) o.push(s);
    return o;
  }
  function setOrder(o){ save(ORDER_KEY,o); }
  function order(){
    const base=getOrder();
    const pins=new Set(getPins());
    const pinned=[], active=[], off=[];
    for(const s of base){
      if(pins.has(s)) pinned.push(s);
      else if(typeof isSportInSeason!=='function' || isSportInSeason(s)) active.push(s);
      else off.push(s);
    }
    return [...pinned, ...active, ...off];
  }
  const btns=()=>[...nav.querySelectorAll('button[data-sports]')];
  let lastOrder='';
  function applyOrder(){
    const o=order(), key=o.join(',');
    const cur=btns().map(b=>b.dataset.sports).join(',');
    if(key!==cur){
      const map={}; for(const b of btns()) map[b.dataset.sports]=b;
      for(const s of o) if(map[s]) nav.appendChild(map[s]);
    }
    lastOrder=key; paintPins();
  }
  function paintPins(){
    const pins=getPins();
    for(const b of btns()){
      const spKey=b.dataset.sports;
      const isPin=pins.includes(spKey);
      const isOff=!isPin && typeof isSportInSeason==='function' && !isSportInSeason(spKey);
      b.classList.toggle('is-offseason',isOff);
      let m=b.querySelector('.sd-pinned');
      if(isPin){ if(!m){m=document.createElement('span');m.className='sd-pinned';m.setAttribute('aria-hidden','true');m.textContent='📌';b.appendChild(m);} }
      else if(m) m.remove();
    }
  }
  function scrollSel(smooth){
    const b=nav.querySelector('button[data-sports="'+sport+'"]'); if(!b) return;
    const bl=b.offsetLeft-nav.offsetLeft, br=bl+b.offsetWidth;
    if(bl<nav.scrollLeft+2 || br>nav.scrollLeft+nav.clientWidth-24){
      nav.scrollTo({left:Math.max(0,bl-4),behavior:smooth&&!reduceMotion()?'smooth':'auto'});
    }
  }
  function sportState(s){ return getHidden().includes(s)?'hidden':getPins().includes(s)?'pinned':'visible'; }
  function buildDrawer(){
    const cells=order().map(s=>{
      const src=nav.querySelector('button[data-sports="'+s+'"]');
      const ico=src?(src.querySelector('img')||src.querySelector('.sp-emo'))?.outerHTML||'':'';
      const n=sportLiveCount(s), st=sportState(s);
      const isOff=st!=='pinned' && typeof isSportInSeason==='function' && !isSportInSeason(s);
      const badge=st==='pinned'?'📌 Pinned':st==='hidden'?'🙈 Hidden':isOff?'🌙 Offseason':'👁 Active';
      const next=st==='visible'?'Hidden':st==='hidden'?'Pinned':'Visible';
      return '<div class="sd-cell"><button type="button" class="sd-pick'+(s===sport?' on':'')+(st==='hidden'?' is-hidden':'')+(st==='pinned'?' is-pinned':'')+(isOff?' is-offseason':'')+'" data-sd-pick="'+s+'" aria-pressed="'+(s===sport)+'">'
        +'<span class="sd-cyc '+st+(isOff?' off':'')+'" data-sd-cycle="'+s+'" role="button" tabindex="0" aria-label="'+SPORTS[s].label+': '+st+'. Tap to change to '+next+'." title="Tap to cycle Visible → Hidden → Pinned">'+badge+'</span>'
        +'<span class="sd-grip" data-sd-grip aria-hidden="true">⋮⋮</span>'+ico+'<span>'+(SPORTS[s].label)+'</span>'+(n>0?'<span class="lv-badge"><i></i>'+n+'</span>':'')+'</button></div>';
    }).join('');
    const hid=getHidden();
    const custom=getOrder().join(',')!==defaultOrder().join(',');
    const acts='<span class="sd-actions">'+(custom?'<button type="button" class="sd-showall sd-reset" data-sd-reset>Reset order</button>':'')+(hid.length?'<button type="button" class="sd-showall" data-sd-showall>Show all</button>':'')+'</span>';
    const sub=hideHint||'In-season & Racing upfront · Out-of-season pushed back · Drag ⋮⋮ or Pin to override';
    drawer.innerHTML='<div class="sd-h"><span class="sd-t">All Sports</span>'+acts+'</div><div class="sd-sub'+(hideHint?' warn':'')+'">'+sub+'</div><div class="sd-grid">'+cells+'</div>';
  }
  function openDrawer(){ hideHint=''; applyOrder(); applyHidden(); buildDrawer(); drawer.hidden=false; more.setAttribute('aria-expanded','true'); }
  function closeDrawer(){ if(drawer.hidden) return; drawer.hidden=true; more.setAttribute('aria-expanded','false'); }
  more.addEventListener('click',e=>{ e.stopPropagation(); drawer.hidden?openDrawer():closeDrawer(); });
  function cycleSport(s){
    triggerHaptic('toggle');
    const st=sportState(s); let pins=getPins(), hid=getHidden(); const all=Object.keys(SPORTS);
    hideHint='';
    if(st==='visible'){
      pins=pins.filter(x=>x!==s);
      if(all.length-hid.length<=1){ hideHint='Keep at least 1 sport visible'; pins=[...pins,s]; }
      else hid=[...hid.filter(x=>x!==s),s];
    } else if(st==='hidden'){
      hid=hid.filter(x=>x!==s);
      pins=[...pins.filter(x=>x!==s),s];
      setOrder([s,...getOrder().filter(x=>x!==s)]);
    } else {
      pins=pins.filter(x=>x!==s);
      hid=hid.filter(x=>x!==s);
    }
    save(PIN_KEY,pins); save(HIDE_KEY,hid); applyOrder(); applyHidden(); buildDrawer();
    if(typeof window.__syncSettingsHidden==='function') window.__syncSettingsHidden();
  }
  drawer.addEventListener('click',e=>{
    const cyc=e.target.closest('[data-sd-cycle]');
    if(cyc){ e.stopPropagation(); e.preventDefault(); cycleSport(cyc.dataset.sdCycle); return; }
    if(e.target.closest('[data-sd-reset]')){ e.stopPropagation(); setOrder(defaultOrder()); applyOrder(); buildDrawer(); return; }
    if(e.target.closest('[data-sd-showall]')){ e.stopPropagation(); save(HIDE_KEY,[]); hideHint=''; applyHidden(); buildDrawer(); return; }
    const pick=e.target.closest('[data-sd-pick]');
    if(pick){ const s=pick.dataset.sdPick; closeDrawer();
      if(s!==sport){ const b=nav.querySelector('button[data-sports="'+s+'"]'); b&&b.click(); }
      requestAnimationFrame(()=>scrollSel(true)); }
  });
  // ---- drag to reorder (drawer grid) ----
  let dg=null, suppressClick=false;
  function cellAt(x,y){
    const cells=[...drawer.querySelectorAll('.sd-cell')];
    let best=null,bd=Infinity;
    for(const c of cells){ const r=c.getBoundingClientRect(); if(x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom) return c; const d=Math.hypot(x-(r.left+r.width/2),y-(r.top+r.height/2)); if(d<bd){bd=d;best=c;} }
    return bd<60?best:null;
  }
  drawer.addEventListener('pointerdown',e=>{
    if(e.button!=null&&e.button>0) return;
    const cell=e.target.closest('.sd-cell'); if(!cell||e.target.closest('[data-sd-cycle]')) return;
    dg={cell,pick:cell.querySelector('.sd-pick'),id:e.pointerId,x:e.clientX,y:e.clientY,active:false,grip:!!e.target.closest('[data-sd-grip]'),timer:null,target:null};
    if(!dg.grip) dg.timer=setTimeout(()=>{ if(dg&&!dg.active) startDrag(dg.x,dg.y); },380);
  });
  function startDrag(x,y){
    dg.active=true; suppressClick=true;
    try{ drawer.setPointerCapture(dg.id); }catch{}
    dg.pick.classList.add('sd-dragging');
    dg.ox=x; dg.oy=y;
    try{ triggerHaptic('drag'); }catch{}
  }
  drawer.addEventListener('pointermove',e=>{
    if(!dg||e.pointerId!==dg.id) return;
    const dx=e.clientX-dg.x, dy=e.clientY-dg.y;
    if(!dg.active){
      if(Math.hypot(dx,dy)>(dg.grip?4:8)){ clearTimeout(dg.timer); startDrag(e.clientX,e.clientY); }
      else return;
    }
    e.preventDefault();
    const vx=(e.clientX-(dg.lx??e.clientX)); dg.lx=e.clientX;
    const tilt=reduceMotion()?0:Math.max(-8,Math.min(8,vx*0.55));
    dg.pick.style.transform='translate3d('+(e.clientX-dg.ox)+'px,'+(e.clientY-dg.oy)+'px,0) scale(1.06) rotate('+tilt.toFixed(1)+'deg)';
    const t=cellAt(e.clientX,e.clientY);
    for(const c of drawer.querySelectorAll('.sd-cell.sd-drop')) if(c!==t) c.classList.remove('sd-drop');
    if(t&&t!==dg.cell) t.classList.add('sd-drop'); else if(t) t.classList.remove('sd-drop');
    dg.target=t;
  });
  function endDrag(e,cancel){
    if(!dg||(e&&e.pointerId!==dg.id)) return;
    clearTimeout(dg.timer);
    const d=dg; dg=null;
    if(!d.active) return;
    d.pick.classList.remove('sd-dragging'); d.pick.style.transform='';
    for(const c of drawer.querySelectorAll('.sd-cell.sd-drop')) c.classList.remove('sd-drop');
    const from=d.pick.dataset.sdPick, to=d.target&&d.target.querySelector('.sd-pick')?.dataset.sdPick;
    if(!cancel&&to&&to!==from){
      const o=getOrder().filter(x=>x!==from); const i=o.indexOf(to);
      const fromIdx=getOrder().indexOf(from), toIdx=getOrder().indexOf(to);
      o.splice(fromIdx<toIdx?i+1:i,0,from);
      setOrder(o); applyOrder();
    }
    buildDrawer();
    setTimeout(()=>{ suppressClick=false; },350);
  }
  drawer.addEventListener('pointerup',e=>endDrag(e,false));
  drawer.addEventListener('pointercancel',e=>endDrag(e,true));
  drawer.addEventListener('click',e=>{ if(suppressClick){ e.stopPropagation(); e.preventDefault(); suppressClick=false; } },true);
  drawer.addEventListener('contextmenu',e=>{ if(dg&&dg.active) e.preventDefault(); });
  document.addEventListener('pointerdown',e=>{ if(drawer.hidden) return; if(drawer.contains(e.target)||more.contains(e.target)) return; closeDrawer(); },true);
  document.addEventListener('keydown',e=>{ if(e.key==='Escape') closeDrawer(); });
  nav.addEventListener('click',e=>{ if(e.target.closest('button[data-sports]')) requestAnimationFrame(()=>scrollSel(true)); });
  registerPostRenderHook(()=>{ try{ applyOrder(); applyHidden(); if(!drawer.hidden) buildDrawer(); requestAnimationFrame(()=>scrollSel(false)); }catch{} });
  applyOrder(); applyHidden(); scrollSel(false); requestAnimationFrame(updateFade);
  // ---- Direct drag-and-drop on #sports rail (long-press to reorder; taps always click) ----
  // Short tap (<10px, released before 320ms) -> native click switches sport.
  // Move >8px before long-press -> long-press cancelled, strip scrolls natively.
  // Hold still ~320ms -> reorder mode; tabs swap live as you drag; order saved on release.
  let rd=null, rdSuppress=false, rdSuppressT=0;
  const RD_HOLD=320, RD_SLOP=8;
  function rdClearSuppress(){ rdSuppress=false; clearTimeout(rdSuppressT); }
  function rdLockScroll(on){ nav.classList.toggle('rail-reordering',!!on); }
  nav.addEventListener('pointerdown',e=>{
    if(e.button!=null&&e.button>0) return;
    if(rd) endRailDrag(null,true);           // stale state from a missed release
    rdClearSuppress();                        // a fresh press never inherits an old drag's suppression
    const btn=e.target.closest('button[data-sports]'); if(!btn) return;
    rd={btn,id:e.pointerId,x:e.clientX,y:e.clientY,lx:e.clientX,active:false,moved:false,timer:null,orig:btns().slice(),startLeft:0,scroll0:nav.scrollLeft};
    rd.timer=setTimeout(()=>{
      if(!rd||rd.active||rd.moved) return;
      rd.active=true; rdSuppress=true;
      rd.startLeft=rd.btn.getBoundingClientRect().left;
      try{ nav.setPointerCapture(rd.id); }catch{}
      rd.btn.classList.add('rail-dragging');
      rdLockScroll(true);
      try{ triggerHaptic('drag'); }catch{}
    },RD_HOLD);
  });
  function rdSwap(clientX){
    const btn=rd.btn;
    const vis=btns().filter(b=>!b.classList.contains('sd-hide'));
    const i=vis.indexOf(btn);
    const prev=vis[i-1], next=vis[i+1];
    let swapWith=null, before=false;
    if(prev){ const r=prev.getBoundingClientRect(); if(clientX<r.left+r.width/2){ swapWith=prev; before=true; } }
    if(!swapWith&&next){ const r=next.getBoundingClientRect(); if(clientX>r.left+r.width/2){ swapWith=next; before=false; } }
    if(!swapWith) return;
    const oldLeft=btn.getBoundingClientRect().left;
    if(before) nav.insertBefore(btn,swapWith); else nav.insertBefore(swapWith,btn);
    // keep the lifted tab under the finger after the DOM move
    const shift=btn.getBoundingClientRect().left-oldLeft;
    rd.startLeft+=shift;
    try{ triggerHaptic('tick'); }catch{}
  }
  nav.addEventListener('pointermove',e=>{
    if(!rd||e.pointerId!==rd.id) return;
    const dist=Math.hypot(e.clientX-rd.x,e.clientY-rd.y);
    if(!rd.active){
      if(dist>RD_SLOP){ rd.moved=true; clearTimeout(rd.timer); rd.timer=null; }
      return;
    }
    if(e.cancelable) e.preventDefault();
    const dx=e.clientX-rd.x;
    const vx=e.clientX-rd.lx; rd.lx=e.clientX;
    rdSwap(e.clientX);
    const tilt=reduceMotion()?0:Math.max(-7,Math.min(7,vx*0.5));
    rd.btn.style.transform='translate3d('+(e.clientX-rd.x)+'px,-4px,0) scale(1.07) rotate('+tilt.toFixed(1)+'deg)';
  });
  // block native strip scrolling only while actively reordering
  nav.addEventListener('touchmove',e=>{ if(rd&&rd.active&&e.cancelable) e.preventDefault(); },{passive:false});
  function endRailDrag(e,cancel){
    if(!rd||(e&&e.pointerId!=null&&e.pointerId!==rd.id)) return;
    clearTimeout(rd.timer);
    const d=rd; rd=null;
    if(!d.active) return;
    d.btn.classList.remove('rail-dragging'); d.btn.style.transform='';
    for(const b of btns()) b.classList.remove('rail-drop');
    rdLockScroll(false);
    try{ nav.releasePointerCapture(d.id); }catch{}
    if(cancel){
      for(const b of d.orig) nav.appendChild(b);
    } else {
      const cur=btns();
      const hidden=d.orig.filter(b=>!cur.includes(b));
      const o=cur.map(b=>b.dataset.sports);
      setOrder(o); applyOrder();
      if(cur.some((b,i)=>b!==d.orig[i])){ try{ triggerHaptic('drop'); }catch{} }
    }
    // suppress only this drag's trailing click; auto-expire so later taps are never swallowed
    clearTimeout(rdSuppressT);
    rdSuppressT=setTimeout(()=>{ rdSuppress=false; },400);
  }
  nav.addEventListener('pointerup',e=>endRailDrag(e,false));
  nav.addEventListener('pointercancel',e=>endRailDrag(e,true));
  window.addEventListener('pointerup',e=>{ if(rd&&!nav.contains(e.target)) endRailDrag(e,false); },true);
  window.addEventListener('pointercancel',e=>{ if(rd) endRailDrag(e,true); },true);
  window.addEventListener('blur',()=>{ if(rd) endRailDrag(null,true); rdClearSuppress(); });
  document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(rd) endRailDrag(null,true); rdClearSuppress(); } });
  nav.addEventListener('click',e=>{ if(rdSuppress){ rdClearSuppress(); e.stopPropagation(); e.preventDefault(); } },true);
  nav.addEventListener('contextmenu',e=>{ if(rd&&rd.active) e.preventDefault(); });
  window.__dockHidden=getHidden;
  window.__dockOrder=()=>btns().map(b=>b.dataset.sports);
  window.__dockRestore=function(s){
    const hid=s?getHidden().filter(x=>x!==s):[];
    save(HIDE_KEY,hid); applyHidden(); if(!drawer.hidden) buildDrawer();
  };
})();

// === pinned-pill ===
(function(){
  const KEY='scoreboardPinnedGame';
  const STALE_MS=24*3600e3, MISSING_GRACE_MS=6*3600e3;
  const PIN_SVG='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
  let pin=null, pill=null, pollT=0, polling=false, lastPoll=0, missSince=0, lastSig='';
  const isEv=sp=>!!(SPORTS[sp]&&SPORTS[sp].event);
  function readPin(){
    const p=load(KEY,null);
    if(!p||!p.id||!p.sport||!SPORTS[p.sport]||!p.snapshot) return null;
    if(p.sport==='racing'){ if(p.snapshot.kind!=='race') return null; }
    else if(isEv(p.sport)||!Array.isArray(p.snapshot.teams)||p.snapshot.teams.length<2) return null;
    if(!p.at||Date.now()-p.at>STALE_MS){ try{localStorage.removeItem(KEY)}catch{} return null; }
    p.snapshot.date=new Date(p.snapshot.date);
    return p;
  }
  function writePin(){
    if(!pin){ try{localStorage.removeItem(KEY)}catch{} return; }
    const s=pin.snapshot;
    save(KEY,{id:pin.id,sport:pin.sport,at:pin.at,snapshot:{...s,date:(s.date instanceof Date?s.date:new Date(s.date)).toISOString()}});
  }
  function snap(g,sp){
    const tm=t=>({name:t.name,nick:t.nick,full:t.full,logo:t.logo,score:t.score,color:t.color,tid:t.tid,winner:!!t.winner});
    const s=g.sit||null;
    return {id:String(g.id),sport:sp,state:g.state,detail:g.detail||'',date:(g.date instanceof Date?g.date:new Date(g.date)),slate:g.slate||'',period:g.period||0,clock:g.clock||'',
      teams:g.teams.slice(0,2).map(tm),sit:s?{dd:s.dd||'',possId:s.possId||'',posTxt:s.posTxt||''}:null};
  }
  // ---- Racing pins (series badge + P1/P2 leaders or event name; real feed fields only) ----
  const RB=()=>window.__racingBridge;
  const RD_MODAL=()=>RB()&&RB().modal?RB().modal():null;
  const raceEv=id=>(RB()?RB().events():[]).find(e=>String(e.id)===String(id))||null;
  const lastNm=n=>String(n||'').trim().split(/\s+/).slice(-1)[0]||'';
  function snapRace(e){
    const f=e.focus||null;
    const leaders=((f&&f.order)||[]).slice(0,2).map((o,i)=>({pos:o.pos||i+1,name:o.name||'',cls:o.cls||''}));
    const d=e.raceDate||e.date;
    return {kind:'race',id:String(e.id),sport:'racing',series:e.series,state:e.state,cancelled:!!e.cancelled,name:e.name||'',
      date:(d instanceof Date?d:new Date(d)),session:f&&f.name||'',lap:f?+f.period||0:0,totalLaps:f?+f.totalLaps||0:0,leaders};
  }
  function raceBtnHTML(e,cls){
    const on=isPinned(e.id,'racing');
    const lab=(on?'Unpin ':'Pin ')+e.name+' '+(on?'from':'to')+' floating scoreboard';
    return '<button type="button" class="gp-btn gp-race'+(cls?' '+cls:'')+(on?' on':'')+'" data-gp-pin="'+esc(e.id)+'" data-gp-sport="racing" aria-pressed="'+on+'" aria-label="'+esc(lab)+'" title="'+(on?'Unpin from floating scoreboard':'Pin to floating scoreboard')+'">'+PIN_SVG+'</button>';
  }
  function racePillHTML(){
    const s=pin.snapshot;
    const live=s.state==='in', fin=s.state==='post';
    let st=live?'<span class="pp-live" aria-label="Live"></span>':fin?'<span class="pp-badge fin">🏁 FINAL</span>':'<span class="pp-badge pre">'+esc(clockText(s.date))+'</span>';
    st+='<span class="pp-rbadge s-'+esc(s.series)+'">'+esc(RB()?RB().series(s.series):s.series)+'</span>';
    const L=s.leaders||[];
    let mid='';
    if(L.length&&(live||fin)){
      mid=L.map((o,i)=>'<span class="pp-rlead"><span class="pp-rp'+(i===0?' m1':i===1?' m2':'')+'">'+(s.series==='nhra'?'🏆':'P'+esc(o.pos))+'</span><span class="pp-rn'+(i?' sub':'')+'">'+esc(s.series==='nhra'&&o.cls?o.cls:lastNm(o.name))+'</span></span>'+(i<L.length-1?'<span class="pp-rsep"></span>':'')).join('');
    } else {
      mid='<span class="pp-rname">'+esc(String(s.name).replace(/^(NASCAR Cup Series at)\s+/i,''))+'</span>';
    }
    let clk='';
    if(live){
      const lap=s.lap>0&&/^(race|sprint|sr)$/i.test(s.session||'')?'Lap '+s.lap+(s.totalLaps>=s.lap?'/'+s.totalLaps:''):'';
      const ses=String(s.session||'').toUpperCase();
      clk='<span class="pp-clk"><b>'+esc(lap||'LIVE')+'</b>'+(lap&&ses?'<small style="color:#fecaca">'+esc(ses)+'</small>':'')+'</span>';
    } else if(!fin){
      clk='<span class="pp-clk"><b>'+esc(dayText(s.date))+'</b></span>';
    }
    return '<span class="pp-st">'+st+'</span>'+mid+clk
      +'<button type="button" class="pp-x" aria-label="Unpin '+esc(s.name)+'" title="Unpin">✕</button>';
  }
  const isPinned=(id,sp)=>!!pin&&String(pin.id)===String(id)&&(sp||sport)===pin.sport;
  function btnHTML(g,cls){
    const on=isPinned(g.id);
    const lab=(on?'Unpin ':'Pin ')+(g.teams[0].name+' vs '+g.teams[1].name)+' to floating scoreboard';
    return '<button type="button" class="gp-btn'+(cls?' '+cls:'')+(on?' on':'')+'" data-gp-pin="'+esc(g.id)+'" aria-pressed="'+on+'" aria-label="'+esc(lab)+'" title="'+(on?'Unpin from floating scoreboard':'Pin to floating scoreboard')+'">'+PIN_SVG+'</button>';
  }
  // Inject pin buttons into freshly built card / popup markup (render functions stay untouched)
  function injectCards(root){
    if(root&&sport==='racing'&&RB()){
      for(const a of root.querySelectorAll('article.rp-card[data-rd-open]:not(.s-pga)')){
        if(a.querySelector(':scope > .rp-top > .gp-btn')) continue;
        const e=raceEv(a.dataset.rdOpen); if(!e) continue;
        const top=a.querySelector(':scope > .rp-top'); if(top) top.insertAdjacentHTML('beforeend',raceBtnHTML(e));
      }
      return;
    }
    if(!root||isEv(sport)) return;
    for(const a of root.querySelectorAll('article.game[data-open]')){
      if(a.querySelector(':scope > .rt-top > .rt-tr > .gp-btn, :scope > .uf-top > .gp-btn')) continue;
      const g=games.find(x=>String(x.id)===String(a.dataset.open)); if(!g||!g.teams||g.teams.length<2) continue;
      const host=a.querySelector(':scope > .rt-top > .rt-tr')||a.querySelector(':scope > .uf-top');
      if(host) host.insertAdjacentHTML('beforeend',btnHTML(g));
    }
  }
  function injectDetail(){
    const d=$('detail');
    if(d&&d.open&&sport==='racing'&&RD_MODAL()){
      const top=d.querySelector('.rd-head .rp-top');
      if(!d.querySelector('.rd-head .gp-btn')){ const e=raceEv(RD_MODAL()); const top=d.querySelector('.rd-head .rp-top'); const x=top&&top.querySelector('.rd-x'); if(e&&x) x.insertAdjacentHTML('beforebegin',raceBtnHTML(e,'dp-gp')); }
      return;
    }
    if(!d||!d.open||detailGameId==null||isEv(sport)) return;
    const top=d.querySelector('.dp-head .dp-top .dp-tr'); if(!top||top.querySelector('.gp-btn')) return;
    const g=games.find(x=>String(x.id)===String(detailGameId)); if(!g||!g.teams||g.teams.length<2) return;
    const x=top.querySelector('.dp-x');
    if(x) x.insertAdjacentHTML('beforebegin',btnHTML(g,'dp-gp')); else top.insertAdjacentHTML('beforeend',btnHTML(g,'dp-gp'));
  }
  function syncButtons(){
    for(const b of document.querySelectorAll('.gp-btn[data-gp-pin]')){
      const inDetail=!!$('detail').contains(b);
      const on=isPinned(b.dataset.gpPin);
      if(b.classList.contains('on')!==on) b.classList.toggle('on',on);
      b.setAttribute('aria-pressed',String(on));
      b.title=on?'Unpin from floating scoreboard':'Pin to floating scoreboard';
    }
  }
  function ensurePill(){
    if(pill) return pill;
    pill=document.createElement('div');
    pill.id='pin-pill'; pill.hidden=true;
    pill.setAttribute('role','button'); pill.tabIndex=0;
    document.body.appendChild(pill);
    pill.addEventListener('click',e=>{
      if(e.target.closest('.pp-x')){ e.stopPropagation(); clearPin(); return; }
      if(e.target.closest('[data-v24-pip-launch]')){ e.stopPropagation(); if(typeof window.__v24OpenPiP==='function') window.__v24OpenPiP(pin); return; }
      openPinned();
    });
    pill.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openPinned(); } });
    return pill;
  }
  function a2hsH(){
    const el=document.getElementById('a2hs');
    if(el&&el.classList.contains('on')) document.documentElement.style.setProperty('--a2hs-h',Math.round(el.getBoundingClientRect().height)+'px');
  }
  function shortDetail(s){
    s=String(s||'').replace(/\s+/g,' ').trim();
    let m=s.match(/^(\d{1,2}:\d{2})\s*-\s*(.+)$/);
    if(m) return m[2]+' '+m[1];
    return s.replace(/\s*-\s*/,' ');
  }
  function pillHTML(){
    const s=pin.snapshot, sp=pin.sport, [A,H]=s.teams;
    const live=s.state==='in', fin=s.state==='post';
    const sa=parseFloat(A.score), sh=parseFloat(H.score);
    const la=(live||fin)&&sa>sh, lh=(live||fin)&&sh>sa;
    const other=sp!==sport;
    let st='';
    if(live) st='<span class="pp-live" aria-label="Live"></span>';
    else if(fin) st='<span class="pp-badge fin">FINAL</span>';
    else st='<span class="pp-badge pre">'+esc((typeof klTimeUnknown==='function'&&klTimeUnknown(s))?'TBD':clockText(s.date))+'</span>';
    if(other) st+='<span class="pp-sport">'+esc(SPORTS[sp].label)+'</span>';
    const lg=(t,cls)=>t.logo?'<img src="'+esc(espnImg(t.logo,44))+'" alt="" class="'+cls+'">':'';
    const nm=t=>sp==='ufc'?String(t.full||t.name).split(' ').slice(-1)[0]:t.name;
    const score=t=>(live||fin)?esc(t.score):'';
    let clk='';
    if(live){
      let sub='';
      if((sp==='nfl'||sp==='cfb')&&s.sit&&s.sit.dd){
        const pt=s.teams?null:s.teams;
        const who=[A,H].find(t=>s.sit.possId&&String(t.tid)===String(s.sit.possId));
        sub=(who?'🏈 '+who.name+' · ':'')+s.sit.dd;
      }
      clk='<span class="pp-clk"><b>'+esc(shortDetail(s.detail)||'LIVE')+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span>';
    }else if(fin){
      const d=shortDetail(s.detail);
      clk=d&&!/^final$/i.test(d)?'<span class="pp-clk"><b>'+esc(d.replace(/^final\/?/i,''))+'</b></span>':'';
    }else{
      clk='<span class="pp-clk"><b>'+esc(dayText(s.date))+'</b></span>';
    }
    return '<span class="pp-st">'+st+'</span>'
      +'<span class="pp-side a'+(la?' lead':'')+'">'+lg(A,'')+'<span class="pp-ab">'+esc(nm(A))+'</span>'+(score(A)?'<span class="pp-sc">'+score(A)+'</span>':'')+'</span>'
      +'<span class="pp-div"></span>'
      +'<span class="pp-side h'+(lh?' lead':'')+'">'+(score(H)?'<span class="pp-sc">'+score(H)+'</span>':'')+'<span class="pp-ab">'+esc(nm(H))+'</span>'+lg(H,'')+'</span>'
      +clk
      +('documentPictureInPicture' in window ? '<button type="button" class="pp-pip" data-v24-pip-launch aria-label="Pop out mini scoreboard" title="Pop out mini scoreboard">⧉</button>' : '')
      +'<button type="button" class="pp-x" aria-label="Unpin '+esc(A.name+' vs '+H.name)+'" title="Unpin">✕</button>';
  }
  window.__v24GetPinned = () => pin;
  function renderPill(anim){
    const p=ensurePill();
    if(!pin){ p.hidden=true; document.body.classList.remove('has-pin-pill'); lastSig=''; return; }
    const isRace=pin.sport==='racing';
    const html=isRace?racePillHTML():pillHTML();
    const sig=pin.sport+'|'+pin.id+'|'+html;
    if(sig!==lastSig){
      const wasShown=!p.hidden, prevKey=lastSig.split('|').slice(0,2).join('|'), key=pin.sport+'|'+pin.id;
      p.innerHTML=html; lastSig=sig;
      p.classList.toggle('live',pin.snapshot.state==='in');
      if(isRace){
        const rc={f1:'#e10600',nascar:'#facc15',motogp:'#38bdf8',nhra:'#f59e0b',wrc:'#22c55e'}[pin.snapshot.series]||'#f43f5e';
        p.style.setProperty('--pa',pin.snapshot.state==='in'?rc:'transparent');
        p.style.setProperty('--pb',pin.snapshot.state==='in'?rc:'transparent');
        p.setAttribute('aria-label','Pinned racing event: '+pin.snapshot.name+((pin.snapshot.leaders||[])[0]?', leader '+pin.snapshot.leaders[0].name:'')+'. Tap to open.');
      } else {
      const [A,H]=pin.snapshot.teams;
      p.style.setProperty('--pa',pin.snapshot.state==='in'?rtA(rtHex(A.color),.9):'transparent');
      p.style.setProperty('--pb',pin.snapshot.state==='in'?rtA(rtHex(H.color),.9):'transparent');
      p.setAttribute('aria-label','Pinned '+(SPORTS[pin.sport].label)+' game: '+A.name+' '+A.score+', '+H.name+' '+H.score+(pin.snapshot.detail?', '+pin.snapshot.detail:'')+'. Tap to open.');
      }
      if(anim==='in'||!wasShown){ p.classList.remove('pp-in','pp-swap'); void p.offsetWidth; p.classList.add('pp-in'); }
      else if(prevKey&&prevKey!==key){ p.classList.remove('pp-in','pp-swap'); void p.offsetWidth; p.classList.add('pp-swap'); }
    }
    p.hidden=false;
    document.body.classList.add('has-pin-pill');
    a2hsH();
  }
  function setSnapshot(g,sp){
    if(!pin) return;
    pin.snapshot=snap(g,sp);
    pin.at=Date.now();
    missSince=0;
    writePin();
  }
  function clearPin(){
    pin=null; missSince=0; writePin();
    clearTimeout(pollT);
    renderPill(); syncButtons();
  }
  function togglePin(id,sp){
    if((sp||sport)==='racing'){
      const e=raceEv(id); if(!e) return;
      if(isPinned(id,'racing')){ clearPin(); return; }
      const had=!!pin;
      pin={id:String(e.id),sport:'racing',at:Date.now(),snapshot:snapRace(e)};
      missSince=0; writePin();
      renderPill(had?'swap':'in'); syncButtons(); schedulePoll();
      return;
    }
    const g=games.find(x=>String(x.id)===String(id)); if(!g||isEv(sport)) return;
    if(isPinned(id)){ clearPin(); return; }
    const had=!!pin;
    pin={id:String(g.id),sport,at:Date.now(),snapshot:snap(g,sport)};
    missSince=0; writePin();
    renderPill(had?'swap':'in'); syncButtons(); schedulePoll();
  }
  // Same-sport sync: whenever the viewed sport's games include the pinned game, refresh its snapshot.
  function syncFromCurrent(){
    if(pin&&pin.sport==='racing'){
      const e=raceEv(pin.id);
      if(e){ pin.snapshot=snapRace(e); pin.at=Date.now(); missSince=0; writePin(); return; }
      if(sport!=='racing'||!RB()||!RB().loaded()) return;
      const s=pin.snapshot, started=s.date instanceof Date&&Date.now()-s.date.getTime()>0;
      if(s.state==='post'||started){ if(!missSince) missSince=Date.now(); if(Date.now()-missSince>MISSING_GRACE_MS) clearPin(); }
      else clearPin();
      return;
    }
    if(!pin||pin.sport!==sport||isEv(sport)) return;
    const g=games.find(x=>String(x.id)===String(pin.id));
    if(g){ setSnapshot(g,sport); return; }
    if(!updated||!games.length) return; // not loaded yet: keep the saved snapshot
    // Not in the feed: keep a final/started snapshot briefly (feeds drop older games), otherwise clear.
    const s=pin.snapshot, started=s.date instanceof Date&&Date.now()-s.date.getTime()>0;
    if(s.state==='post'||started){
      if(!missSince) missSince=Date.now();
      if(Date.now()-missSince>MISSING_GRACE_MS) clearPin();
    }else clearPin();
  }
  function afterRender(){
    try{ injectCards($('list')); injectDetail(); syncFromCurrent(); renderPill(); syncButtons(); schedulePoll(); }catch(e){ console.error(e); }
  }
  // Cross-sport refresh: only when viewing a different sport and the pinned game isn't final.
  function needsPoll(){ return !!pin && pin.sport!==sport && pin.snapshot.state!=='post' && !document.hidden; }
  function schedulePoll(delay){
    clearTimeout(pollT);
    if(!needsPoll()) return;
    const live=pin.snapshot.state==='in'||(pin.snapshot.date instanceof Date&&Date.now()>=pin.snapshot.date.getTime()-5*60e3);
    const wait=delay!=null?delay:(live?25000:120000);
    pollT=setTimeout(poll,wait);
  }
  async function poll(){
    if(!needsPoll()||polling) return;
    polling=true; lastPoll=Date.now();
    const sp=pin.sport, id=String(pin.id), cfg=SPORTS[sp];
    if(sp==='racing'){
      try{ if(RB()){ await RB().refresh(); const e=raceEv(id); if(pin&&pin.sport==='racing'&&String(pin.id)===id&&e){ pin.snapshot=snapRace(e); pin.at=Date.now(); writePin(); renderPill(); } } }
      catch(e){}
      finally{ polling=false; schedulePoll(); }
      return;
    }
    try{
      const ds=pin.snapshot.slate||etYmd(pin.snapshot.date);
      const data=await getJSON(API+cfg.path+'/scoreboard?dates='+ds+'&limit='+(sp==='cfb'?CFB_DAY_LIMIT:SCORE_MONTH_LIMIT));
      if(!pin||pin.sport!==sp||String(pin.id)!==id) return;
      const prevSport=sport; let list;
      try{ sport=sp; list=bucketGames(data,ds); } finally { sport=prevSport; } // parse with the pinned sport's rules
      const g=list.find(x=>String(x.id)===id);
      if(g){ setSnapshot(g,sp); renderPill(); }
    }catch(e){}
    finally{ polling=false; schedulePoll(); }
  }
  function openPinned(){
    if(!pin) return;
    const sp=pin.sport, id=String(pin.id);
    const d=$('detail');
    if(d.open&&String(detailGameId)===id&&sport===sp) return;
    const tryOpen=()=>{
      if(sport!==sp) return false;
      if(sp==='racing'){ if(!raceEv(id)) return false; return RB().open(id); }
      const g=games.find(x=>String(x.id)===id);
      if(!g) return false;
      const card=[...document.querySelectorAll('#list article.game[data-open]')].find(a=>String(a.dataset.open)===id)||null;
      if(d.open){ try{ d.close(); }catch{} }
      details(g,card);
      return true;
    };
    if(sport!==sp){
      sport=sp; save('sport',sport);
      recentExpanded=false; upcomingExpanded=false; resultsExpanded=false;
      show();
      window.scrollTo({top:0});
    }
    if(tryOpen()) return;
    let n=0;
    const iv=setInterval(()=>{ if(tryOpen()||++n>48||sport!==sp) clearInterval(iv); },250);
  }
  // Pin button clicks (capture so cards/popups don't also open)
  document.addEventListener('click',e=>{
    const b=e.target.closest&&e.target.closest('.gp-btn[data-gp-pin]');
    if(!b) return;
    e.preventDefault(); e.stopPropagation();
    togglePin(b.dataset.gpPin,b.dataset.gpSport);
  },true);
  registerPostRenderHook(afterRender);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){ clearTimeout(pollT); return; }
    if(needsPoll()) schedulePoll(Date.now()-lastPoll>20000?800:undefined);
  });
  // Detail popup can be (re)built without a list render; watch for it.
  new MutationObserver(()=>{ try{ injectDetail(); syncButtons(); }catch{} }).observe($('detail'),{childList:true,subtree:true});
  let a2Q=0;
  const a2=new MutationObserver(()=>{
    if(a2Q||!document.getElementById('a2hs')) return;
    a2Q=requestAnimationFrame(()=>{ a2Q=0; try{ a2hsH(); }catch{} });
  });
  a2.observe(document.body,{childList:true,subtree:false});
  // Racing/PGA paint the list directly (rpRender), bypassing render(); watch #list so racing pin buttons get injected.
  let rpTick=0;
  new MutationObserver(()=>{ if(sport!=='racing'||rpTick) return; rpTick=1; queueMicrotask(()=>{ rpTick=0; try{ afterRender(); }catch{} }); }).observe($('list'),{childList:true,subtree:true});
  pin=readPin();
  afterRender();
  window.__pinGame={get:()=>pin,toggle:togglePin,clear:clearPin,poll};
})();

// === pass2 ===
(function pass2Module(){
  applySettings();
  const sm=$('settings-modal'), sbtn=$('settings-btn');
  function hiddenList(){ return typeof window.__dockHidden==='function'?window.__dockHidden():load('hiddenSports-v1',[]); }
  // [Grouped Settings modal lives in 05-settings-dock-ticker.js]
  // ===== SD-72: Cross-Sport All Live Engine =====
  const AL_ORDER_KEY='allLiveOrder-v1';
  const alCache={};
  const alPool=new Map();
  window.__allLivePool=alPool;
  let alFetching=false;

  function getAlOrder(){
    const base=typeof window.__dockOrder==='function'?window.__dockOrder():Object.keys(SPORTS);
    let o=load(AL_ORDER_KEY,null);
    if(!Array.isArray(o)) o=[...base];
    const all=Object.keys(SPORTS);
    o=[...new Set(o.filter(k=>all.includes(k)))];
    for(const k of base) if(!o.includes(k)) o.push(k);
    return o;
  }
  function setAlOrder(o){ save(AL_ORDER_KEY,o); }
  function enabledSports(){
    const hid=new Set(hiddenList());
    return getAlOrder().filter(k=>!hid.has(k));
  }
  function readCachedLiveFor(sp){
    if(sp===sport&&!SPORTS[sp]?.event) return games.filter(g=>laIsLive(g));
    if(alCache[sp]&&Array.isArray(alCache[sp].games)) return alCache[sp].games;
    if(SPORTS[sp]?.event){
      const d=load('rp-cache-'+sp,null);
      const evs=Array.isArray(d?.events)?d.events:[];
      return evs.filter(e=>e.state==='in');
    }
    const raw=load('games-'+sp,[]);
    if(!Array.isArray(raw)) return [];
    return raw.map(g=>({...g,date:new Date(g.date),_laSport:sp})).filter(g=>g.state==='in');
  }
  window.__allLiveTotal=function(){
    let total=0;
    for(const sp of enabledSports()) total+=readCachedLiveFor(sp).length;
    return total;
  };
  window.__loadAllLive=async function(){
    if(alFetching) return;
    alFetching=true;
    const now=Date.now();
    const today=etShift(0), yesterday=etShift(-1);
    const list=enabledSports().filter(sp=>!SPORTS[sp]?.event);
    try{
      await runBatched(list, async sp=>{
        if(sp===sport){ alCache[sp]={at:now,games:games.filter(g=>laIsLive(g)).map(g=>({...g,_laSport:sp}))}; return; }
        if(alCache[sp]&&now-alCache[sp].at<30000) return;
        try{
          const cfg=SPORTS[sp];
          const fetched=await loadSlate(sp,cfg,new Set([today,yesterday]),false);
          const all=[];
          for(const arr of Object.values(fetched||{})) if(Array.isArray(arr)) all.push(...arr);
          const live=all.filter(g=>g.state==='in').map(g=>({...g,_laSport:sp}));
          alCache[sp]={at:Date.now(),games:live};
        }catch{}
      }, 4);
    }finally{
      alFetching=false;
      if(filter==='live'&&liveSub==='allSports') render(true);
    }
  };
  window.__renderAllLiveHTML=function(q){
    alPool.clear();
    const order=enabledSports();
    const teamLive=[];
    const eventLive=[];
    for(const sp of order){
      let items=readCachedLiveFor(sp);
      if(q){
        items=items.filter(g=>{
          if(SPORTS[sp]?.event) return String(g.name||'').toLowerCase().includes(q);
          return (g.teams||[]).some(t=>(t.name+' '+(t.nick||'')).toLowerCase().includes(q));
        });
      }
      if(!items.length) continue;
      if(SPORTS[sp]?.event){
        for(const ev of items) eventLive.push({sp,ev});
      }else{
        for(const g of items){
          const sw=typeof computeSweatIndex==='function'?computeSweatIndex(g,sp):0;
          const fav=(g.teams||[]).some(t=>isFav(t.name));
          teamLive.push({sp,g,sw,fav});
        }
      }
    }
    if(!teamLive.length&&!eventLive.length){
      return '<div class="empty">'+(alFetching?'Checking all enabled sports for live games…':'No live games across your enabled sports right now.')+'</div>';
    }
    // Sweat-ranked global sort: highest Sweat Index at the top (ties break by favorite, then sport order)
    teamLive.sort((a,b)=>(b.sw-a.sw)||((b.fav?1:0)-(a.fav?1:0))||(order.indexOf(a.sp)-order.indexOf(b.sp)));
    const prevSp=sport;
    let out='';
    try{
      if(teamLive.length){
        const cardsHtml=teamLive.map(({sp,g})=>{
          sport=sp;
          const gg={...g,_laSport:sp};
          alPool.set(sp+':'+gg.id,gg);
          return card(gg);
        }).join('');
        out+='<section class="al-sec al-sweat-sec">'
          +'<div class="al-hdr al-sweat-hdr"><span class="al-title">🔥 Top Live Action<span class="al-cnt"><i></i>'+teamLive.length+'</span></span><span class="al-sweat-tag">Ranked by Sweat Index</span></div>'
          +'<div class="al-cards">'+cardsHtml+'</div>'
          +'</section>';
      }
      if(eventLive.length){
        const evHtml=eventLive.map(({sp,ev})=>{
          const f=ev.focus; const lap=(f&&f.period&&f.totalLaps)?' · Lap '+f.period+'/'+f.totalLaps:'';
          const top3=(f&&f.order?f.order.slice(0,3):[]).map((o,i)=>'P'+(o.pos||i+1)+' '+esc(o.name)).join(' · ');
          return '<article class="rp-card rv3 live" data-al-jump="'+sp+'"><div class="rv3-stripe"></div><div class="rp-top"><span class="rv3-sbadge">'+esc((ev.series||SPORTS[sp].label).toUpperCase())+'</span><span class="rp-st live">● LIVE'+lap+'</span></div><div class="rp-title">'+esc(ev.name||'Live Event')+'</div>'+(top3?'<div class="rp-venue" style="color:#e2e8f0;font-weight:750">'+top3+'</div>':(ev.venue?'<div class="rp-venue">'+esc(ev.venue)+'</div>':''))+'</article>';
        }).join('');
        out+='<section class="al-sec"><div class="al-hdr"><span class="al-title">🏁 Live Events<span class="al-cnt"><i></i>'+eventLive.length+'</span></span></div><div class="al-cards">'+evHtml+'</div></section>';
      }
    }finally{
      sport=prevSp;
    }
    return out;
  };

  document.addEventListener('click',e=>{
    const mv=e.target.closest&&e.target.closest('[data-al-move]');
    if(mv){
      e.stopPropagation();
      triggerHaptic('tap');
      const sp=mv.dataset.alTarget, dir=mv.dataset.alMove==='up'?-1:1;
      const o=getAlOrder();
      const vis=[...document.querySelectorAll('.al-sec')].map(el=>el.dataset.alSp);
      const vi=vis.indexOf(sp), vj=vi+dir;
      if(vi>=0&&vj>=0&&vj<vis.length){
        const other=vis[vj];
        const i=o.indexOf(sp), j=o.indexOf(other);
        if(i>=0&&j>=0){ [o[i],o[j]]=[o[j],o[i]]; setAlOrder(o); render(true); }
      }
      return;
    }
    const jmp=e.target.closest&&e.target.closest('[data-al-jump]');
    if(jmp){
      const sp=jmp.dataset.alJump;
      if(SPORTS[sp]){ triggerHaptic('tab'); sport=sp; save('sport',sp); liveSub='all'; show(); }
    }
  });
  let alDrag=null;
  document.addEventListener('pointerdown',e=>{
    const grip=e.target.closest&&e.target.closest('[data-al-grip]'); if(!grip) return;
    const sec=grip.closest('.al-sec'); if(!sec) return;
    e.preventDefault();
    alDrag={sec,sp:sec.dataset.alSp,id:e.pointerId,target:null};
    sec.classList.add('al-dragging');
    triggerHaptic('drag');
  });
  document.addEventListener('pointermove',e=>{
    if(!alDrag||e.pointerId!==alDrag.id) return;
    const secs=[...document.querySelectorAll('.al-sec')];
    let best=null, bd=Infinity;
    for(const sc of secs){
      const r=sc.getBoundingClientRect();
      const d=Math.abs(e.clientY-(r.top+r.height/2));
      if(d<bd){bd=d;best=sc;}
    }
    for(const sc of secs) sc.classList.toggle('al-drop',!!(best&&best===sc&&best!==alDrag.sec));
    alDrag.target=best&&best!==alDrag.sec?best:null;
  });
  document.addEventListener('pointerup',e=>{
    if(!alDrag||e.pointerId!==alDrag.id) return;
    const d=alDrag; alDrag=null;
    d.sec.classList.remove('al-dragging');
    for(const sc of document.querySelectorAll('.al-sec')) sc.classList.remove('al-drop');
    if(d.target){
      const from=d.sp, to=d.target.dataset.alSp;
      const o=getAlOrder().filter(x=>x!==from);
      const fromIdx=getAlOrder().indexOf(from), toIdx=getAlOrder().indexOf(to);
      const i=o.indexOf(to);
      o.splice(fromIdx<toIdx?i+1:i,0,from);
      setAlOrder(o); triggerHaptic('drop'); render(true);
    }
  });

  // ===== PASS 3 Event Wiring =====
  document.addEventListener('click',e=>{
    const t=e.target;
    if(!t||!t.closest) return;
    const swBtn=t.closest('[data-sweat-sort]');
    if(swBtn){
      e.stopPropagation();
      triggerHaptic('toggle');
      sweatSort=!sweatSort;
      render(true);
      return;
    }
    const wBtn=t.closest('[data-watch-game]');
    if(wBtn){
      e.stopPropagation();
      toggleWatchGame(wBtn.dataset.watchGame,wBtn.dataset.watchSp||sport);
      render(true);
      return;
    }
    if(t.closest('#ufc-rankings-toggle')){
      triggerHaptic('toggle');
      ufcRankOpen=!ufcRankOpen;
      if(ufcRankOpen&&ufcRankState==='idle') loadUfcRankings(false);
      else if(sport==='ufc') render(true);
      return;
    }
    if(t.closest('[data-ufc-rk-retry]')){
      triggerHaptic('tap');
      loadUfcRankings(true);
      return;
    }
    if(t.closest('#dp-plays-scoring-toggle')){
      triggerHaptic('toggle');
      dpScoringOnly=!dpScoringOnly;
      renderDpPlaysList($('dp-plays'));
      return;
    }
  });
  document.addEventListener('toggle',e=>{
    const det=e.target;
    if(det&&det.matches&&det.matches('details.uf-rk-div[data-uf-div]')){
      const k=det.dataset.ufDiv;
      if(det.open) ufcDivOpen.add(k); else ufcDivOpen.delete(k);
    }
  },true);

  window.addEventListener('resize',()=>{ try{moveSegIndicator();moveDpTabIndicator();}catch{} });
})();

// === finals-ticker ===
(function(){
  const FT_TEAM_SPORTS=['nfl','cfb','nba','nhl','mlb'];
  const ftMap=new Map();
  let ftSig='', ftPool=null, ftPaused=false, ftResumeT=0;
  function ftEl(){
    let el=document.getElementById('finals-ticker');
    if(!el){
      el=document.createElement('div');
      el.id='finals-ticker'; el.hidden=true;
      el.setAttribute('aria-label','Final results ticker');
      el.innerHTML='<div class="ft-view"><div class="ft-track"></div></div>';
      const anchor=document.getElementById('util-row')||document.getElementById('list');
      if(anchor&&anchor.parentNode) anchor.parentNode.insertBefore(el,anchor); else document.body.prepend(el);
      const pause=()=>{ clearTimeout(ftResumeT); ftPaused=true; el.classList.add('ft-paused'); };
      const resume=(delay)=>{ clearTimeout(ftResumeT); ftResumeT=setTimeout(()=>{ ftPaused=false; el.classList.remove('ft-paused'); },delay||0); };
      
      el.addEventListener('pointerup',()=>resume(900));
      el.addEventListener('pointercancel',()=>resume(300));
      el.addEventListener('touchstart',pause,{passive:true});
      el.addEventListener('touchend',()=>resume(900),{passive:true});
      
      
      const openTile=t=>{
        const ent=ftMap.get(t.dataset.ftKey); if(!ent) return;
        try{ triggerHaptic('tap'); }catch{}
        const prev=sport;
        if(ent.sp!==sport){ sport=ent.sp; try{ details(ent.g,t); } finally { sport=prev; } }
        else details(ent.g,t);
      };
      el.addEventListener('click',e=>{
        const t=e.target.closest&&e.target.closest('.ft-tile'); if(!t) return;
        e.preventDefault(); e.stopPropagation();
        openTile(t);
      });
      el.addEventListener('keydown',e=>{
        if(e.key!=='Enter'&&e.key!==' ') return;
        const t=e.target.closest&&e.target.closest('.ft-tile'); if(!t) return;
        e.preventDefault(); openTile(t);
      });
    }
    return el;
  }
  function ftHiddenSports(){ try{ const h=load('hiddenSports-v1',[]); return new Set(Array.isArray(h)?h:[]); }catch{ return new Set(); } }
  function ftCached(sp){
    const raw=load('games-'+sp,[]);
    if(!Array.isArray(raw)) return [];
    return raw.map(g=>({...g,date:new Date(g.date)}));
  }
  function ftFinalsOf(list,sp){
    return (list||[]).filter(g=>g&&g.state==='post'&&Array.isArray(g.teams)&&g.teams.length>=2&&g.teams[0]&&g.teams[1]
      &&g.teams[0].score!==''&&g.teams[0].score!=null&&g.teams[1].score!==''&&g.teams[1].score!=null
      &&Number.isFinite(parseFloat(g.teams[0].score))&&Number.isFinite(parseFloat(g.teams[1].score)))
      .map(g=>({g,sp}));
  }
  function ftAcross(){
    const hid=ftHiddenSports(), out=[];
    for(const sp of FT_TEAM_SPORTS){
      if(hid.has(sp)&&sp!==sport) continue;
      const list=(sp===sport&&FT_TEAM_SPORTS.includes(sport))?games:ftCached(sp);
      out.push(...ftFinalsOf(list,sp));
    }
    return out;
  }
  function ftCollect(){
    if(window.__laDemo) return [];
    const allLive=filter==='live'&&liveSub==='allSports';
    if(allLive) return ftAcross();
    if(!FT_TEAM_SPORTS.includes(sport)) return [];
    const own=ftFinalsOf(games,sport);
    return own.length?own:ftAcross();
  }
  function ftLum(hex){ const n=parseInt(hex.slice(1),16); return (0.2126*((n>>16)&255)+0.7152*((n>>8)&255)+0.0722*(n&255))/255; }
  function ftMix(hex,to,amt){ const n=parseInt(hex.slice(1),16); return '#'+[(n>>16)&255,(n>>8)&255,n&255].map(v=>Math.round(v+(to-v)*amt).toString(16).padStart(2,'0')).join(''); }
  function ftColors(c){
    const hex=rtHex(c), L=ftLum(hex);
    // very dark team colors get lifted toward white for the accent bar so they never sink into the dark background
    const bar=L<0.16?ftMix(hex,255,0.42):hex;
    const a=L>0.82?0.34:0.5;
    return {tint:rtA(L<0.16?ftMix(hex,255,0.25):hex,a),bar};
  }
  const FT_ANGLES=[102,118,86];
  function ftOtTag(g){
    const txt=[g.detail,g.stDetail,g.stDesc,g.stName].map(x=>String(x||'')).join(' ');
    if(/\bSO\b|shootout/i.test(txt)) return 'SO';
    const m=txt.match(/\b(\d)?OT\b/i)||txt.match(/overtime/i);
    if(!m) return '';
    return m[1]&&+m[1]>1?m[1]+'OT':'OT';
  }
  function ftTile(ent,dup,idx){
    const g=ent.g, key=ent.sp+':'+String(g.id);
    ftMap.set(key,ent);
    const [A,H]=g.teams;
    const sa=parseFloat(A.score), sh=parseFloat(H.score);
    let wA=sa>sh, wH=sh>sa;
    if(A.winner||H.winner){ wA=!!A.winner&&!H.winner; wH=!!H.winner&&!A.winner; }
    const tie=!wA&&!wH;
    const ca=ftColors(A.color), ch=ftColors(H.color);
    // winner-side color weight: the winning side reads slightly richer
    const boost=(t,win)=>win?t.replace(/,([\d.]+)\)$/,(_,a)=>','+Math.min(0.72,+a+0.16).toFixed(2)+')'):t;
    const ang=FT_ANGLES[(idx||0)%FT_ANGLES.length];
    const ot=ftOtTag(g);
    const margin=Math.abs(sa-sh);
    const closeLim=(ent.sp==='nhl'||ent.sp==='mlb')?1:3;
    const close=!tie&&Number.isFinite(margin)&&margin<=closeLim;
    const spBlocked = !!(window.__jellybean && window.__jellybean.isSpoilerBlocked && window.__jellybean.isSpoilerBlocked(ent.sp, key));
    const otPill=(ot&&!spBlocked)?'<i class="ft-ot" aria-hidden="true">'+ot+'</i>':'';
    const row=(t,win,lose)=>'<span class="ft-row '+(spBlocked||tie?'ft-tie':win?'ft-win':'ft-lose')+'"><span class="ft-ab">'+esc(String(t.name||'').toUpperCase())+'</span>'+(win&&otPill?otPill:'')+'<span class="ft-sc">'+esc(String(t.score))+'</span></span>';
    const ftEvt=(typeof classifyEventTheme==='function')?classifyEventTheme(g,ent.sp):'';
    const ftEvtIco=ftEvt&&typeof EVT_ICONS==='object'&&EVT_ICONS[ftEvt]?EVT_ICONS[ftEvt]:'';
    const ftEvtHTML=ftEvt?'<i class="ft-evt-top" aria-hidden="true"></i>'+(ftEvtIco?'<i class="ft-evt-ico" aria-hidden="true">'+ftEvtIco+'</i>':''):'';
    const label=spBlocked?(String(A.name)+' vs '+String(H.name)+' final score hidden (Spoiler Shield). Tap to reveal'):(String(A.name)+' '+A.score+', '+String(H.name)+' '+H.score+' final'+(ot?' ('+ot+')':'')+'. Open game details');
    const flipWin=!spBlocked&&wH;
    return '<div class="ft-tile'+(close&&!spBlocked?' ft-close':'')+(spBlocked?' jb-spoiler-hidden':'')+'" data-ft-key="'+esc(key)+'" data-ft-sport="'+esc(ent.sp)+'"'+(ftEvt?' data-evt="'+esc(ftEvt)+'"':'')+(dup?' aria-hidden="true"':' role="button" tabindex="0" aria-label="'+esc(label)+'"')
      +' style="--ang:'+ang+'deg;--ca:'+(flipWin?boost(ch.tint,wH):(spBlocked?ca.tint:boost(ca.tint,wA)))+';--ch:'+(flipWin?boost(ca.tint,wA):(spBlocked?ch.tint:boost(ch.tint,wH)))+';--caf:'+(flipWin?ch.bar:ca.bar)+';--chf:'+(flipWin?ca.bar:ch.bar)+'">'+ftEvtHTML+(flipWin?row(H,wH,wA)+row(A,wA,wH):row(A,wA,wH)+row(H,wH,wA))+'</div>';
  }
  window.__renderFinalsTicker=function(){
    try{
      const el=ftEl(), track=el.querySelector('.ft-track');
      const on=getSettings().finalsTicker!==false;
      let items=on?ftCollect():[];
      // newest finals first
      items=items.slice().sort((x,y)=>(+new Date(y.g.date)||0)-(+new Date(x.g.date)||0));
      const seen=new Set();
      items=items.filter(e=>{const k=e.sp+':'+e.g.id; if(seen.has(k)) return false; seen.add(k); return true;}).slice(0,30);
      if(!items.length){ if(!el.hidden){ el.hidden=true; document.body.classList.add('no-ticker'); track.innerHTML=''; ftSig=''; } return; }
      const rm=reduceMotion();
      const spd=getSettings().tickerSpeed||'normal';
      const _hd=getSettings().holidayDecor!==false?(window.__donutPreviewEvent||'1'):'0';
      const _spSig=items.map(e=>(window.__jellybean&&window.__jellybean.isSpoilerBlocked&&window.__jellybean.isSpoilerBlocked(e.sp,e.sp+':'+e.g.id))?'1':'0').join('');
      const sig=(rm?'rm|':'mv|')+spd+'|hd:'+_hd+'|sp:'+_spSig+'|'+items.map(e=>e.sp+':'+e.g.id+':'+e.g.teams[0].score+'-'+e.g.teams[1].score+':'+(e.g.teams[0].winner?1:0)+(e.g.teams[1].winner?1:0)+':'+(e.g.detail||'')).join(',');
      el.hidden=false; document.body.classList.remove('no-ticker');
      if(sig===ftSig) return;
      ftSig=sig;
      ftMap.clear();
      // forever-carousel engine handles motion (Reduced Motion = cruise speed 0, manual scrub still works)
      // repeat the sequence until one copy is wide enough to cover the viewport, then duplicate once for a seamless loop
      const vw=Math.max(320,el.clientWidth||innerWidth||394);
      const perSeq=Math.max(1,Math.ceil((vw+40)/(items.length*90)));
      let seqItems=[]; for(let i=0;i<perSeq;i++) seqItems=seqItems.concat(items);
      const seq=seqItems.map((e,i)=>ftTile(e,i>=items.length,i)).join('');
      track.innerHTML='<div class="ft-seq">'+seq+'</div><div class="ft-seq" aria-hidden="true">'+seqItems.map((e,i)=>ftTile(e,true,i)).join('')+'</div>';
      // ~7s per tile at Normal (lazily readable); Relaxed ~35% slower, Brisk ~30% faster. Scaled by measured track width.
      const mult=spd==='relaxed'?1.35:spd==='brisk'?0.7:1;
      const halfW=(track.scrollWidth||0)/2;
      const tileW=halfW>0?halfW/Math.max(1,seqItems.length):90;
      const secs=Math.max(16,seqItems.length*7*mult*(tileW/90));
      track.dataset.ftN=String(seqItems.length); track.dataset.ftSpd=spd;
      try{ if(window.__ftRebuilt) window.__ftRebuilt(); }catch{}
    }catch(err){ try{ const el=document.getElementById('finals-ticker'); if(el) el.hidden=true; }catch{} }
  };
})();
window.__cvSportOrder=function cvSportOrder(){
  let o=[];
  try{ o=typeof window.__dockOrder==='function'?window.__dockOrder():[...document.querySelectorAll('#sports [data-sports]')].map(b=>b.dataset.sports); }catch{}
  if(!o||!o.length) o=Object.keys(SPORTS);
  let hid=[]; try{ hid=load('hiddenSports-v1',[]); }catch{}
  const hs=new Set(Array.isArray(hid)?hid:[]);
  return o.filter(s=>SPORTS[s]&&(!hs.has(s)||s===sport));
};
window.__cvSportDir=()=>0;
window.__cvFilterDir=()=>0;
window.__cvArm=()=>{};
window.__cvBeforePaint=()=>null;
window.__cvAfterPaint=()=>{};
window.__cvDrag=()=>{};
window.__cvDragEnd=()=>{};

// === rope-motion ===
(function(){
  // tiles only: never section wrappers (.al-sec holds sport headings) or any headings/labels/buttons
  const SEL='#list .game.rt,#list .rp-card,#list .uf-evcard';
  const rm=()=>{ try{ return reduceMotion(); }catch{ return false; } };
  let items=[]; // visible cached items
  let running=false;
  const K=0.19, D=0.75; // horizontal drag-follow spring

  // Cached card list (rebuilt only when the list DOM changes) + visible set from IntersectionObserver.
  let all=[]; const vis=new Set(); let dirty=true;
  const io=('IntersectionObserver' in window)?new IntersectionObserver(es=>{ for(const e of es){ if(e.isIntersecting) vis.add(e.target); else vis.delete(e.target); } },{rootMargin:'60px 0px 60px 0px'}):null;
  function rebuild(){
    dirty=false;
    const els=[];
    for(const el of document.querySelectorAll(SEL)){ if(el.closest('.cv-exit')) continue; const par=el.parentElement&&el.parentElement.closest('.game.rt,.rp-card,.uf-evcard'); if(par) continue; els.push(el); }
    const set=new Set(els);
    for(const el of all){ if(!set.has(el)){ if(io) io.unobserve(el); vis.delete(el); clearT(el); } }
    const prev=new Set(all);
    for(const el of els){ if(!prev.has(el)){ if(io) io.observe(el); else vis.add(el); } }
    all=els;
  }
  const state=new WeakMap();
  function st(el){ let it=state.get(el); if(!it){ it={el,x:0,y:0,vx:0,vy:0,tx:0,ty:0,kx:0,wx:'',wy:'',ws:''}; state.set(el,it);} return it; }
  function clearT(el){ if(el.style.transform) el.style.transform=''; }
  function sync(){
    if(dirty) rebuild();
    const next=[];
    for(const el of all){ if(vis.has(el) && el.isConnected) next.push(st(el)); if(next.length>=10) break; }
    const keep=new Set(next.map(it=>it.el));
    for(const it of items){ if(!keep.has(it.el)){ clearT(it.el); it.x=it.y=it.vx=it.vy=it.tx=it.ty=0; } }
    items=next;
  }
  const listEl=document.getElementById('list');
  if(listEl) new MutationObserver(()=>{ dirty=true; }).observe(listEl,{childList:true,subtree:true});
  function step(){
    const hdrag=!!(drag&&drag.horiz);
    let moving=false;
    for(const it of items){
      if(!hdrag) it.tx=0;
      const kx=it.kx||K;
      it.vx=(it.vx+(it.tx-it.x)*kx)*D; it.x+=it.vx;
      if(Math.abs(it.x)<0.08&&Math.abs(it.vx)<0.08&&it.tx===0){ it.x=0; it.vx=0; }
      if(it.x||it.vx||it.tx) moving=true;
    }
    for(const it of items) writeT(it);
    if(moving||hdrag){ requestAnimationFrame(step); }
    else { running=false; for(const it of items){ clearT(it.el); it.kx=0; it.wx=it.wy=it.ws=''; } }
  }
  function writeT(it){
    const xs=it.x?it.x.toFixed(2):'0';
    if(xs===it.wx) return;
    it.wx=xs;
    it.el.style.transform=(xs==='0')?'':'translate3d('+xs+'px,0,0)';
  }
  function wake(){ if(!running){ running=true; requestAnimationFrame(step); } }
  const anchorEl=null, vy=0;

  // ---- horizontal live drag-follow ----
  let drag=null;
  const IGNORE='#finals-ticker,header,#sport-drawer,#a2hs,dialog,#pp-panel,#cal-ov,input,textarea,select,.dp-hscroll,.hscroll,.overflow-x,.uf-rk-scroll,.uf-viewbar,.sm-seg,.pp-body,.rp-series,.rp-controls,.rd-tabs,.uf-rk-panel,.uf-rk-scroll';
  function allowed(t){
    if(rm()) return false;
    if(t.closest&&t.closest(IGNORE)) return false;
    if(document.querySelector('dialog[open],.sd-dragging,.rail-dragging,.al-dragging')) return false;
    if(!(t.closest&&t.closest('main#list,#util-row')) && t!==document.body) return false;
    try{ if(typeof inHScroll==='function' && inHScroll(t,null)) return false; }catch{}
    return true;
  }
  const rubber=(dx)=>{ const a=Math.abs(dx); if(a<=120) return dx; return Math.sign(dx)*(120+(a-120)*0.35); };
  document.addEventListener('touchstart',e=>{
    drag=null;
    if(e.touches.length!==1) return;
    if(!allowed(e.target)) return;
    drag={x:e.touches[0].clientX,y:e.touches[0].clientY,horiz:false,dead:false,t0:performance.now(),lead:-1};
  },{passive:true,capture:true});
  document.addEventListener('touchmove',e=>{
    if(!drag||drag.dead||e.touches.length!==1) return;
    const t=e.touches[0], dx=t.clientX-drag.x, dy=t.clientY-drag.y;
    if(!drag.horiz){
      if(Math.abs(dy)>12&&Math.abs(dy)>=Math.abs(dx)){ drag.dead=true; return; }
      if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.3){
        drag.horiz=true;
        sync();
        // lead = card closest to touchstart Y
        let best=-1, bd=Infinity;
        items.forEach((it,i)=>{ const r=it.el.getBoundingClientRect(); const cy=(r.top+r.bottom)/2; const d=Math.abs(cy-drag.y); if(d<bd){bd=d;best=i;} });
        drag.lead=best<0?0:best;
      } else return;
    }
    const pull=rubber(dx);
    if(typeof window.__cvDrag==='function') window.__cvDrag(pull); // whole list follows the finger
    else wake();
  },{passive:true,capture:true});
  function releaseDrag(){
    if(!drag) return;
    const wasH=drag.horiz;
    drag=null;
    if(wasH&&typeof window.__cvDragEnd==='function') window.__cvDragEnd(false);
    for(const it of items){ it.tx=0; it.kx=0; }
    wake();
  }
  document.addEventListener('touchend',e=>{
    if(!drag) return;
    const d=drag;
    if(!d.horiz){ drag=null; return; }
    const t=e.changedTouches[0];
    const dx=t?t.clientX-d.x:0, dy=t?t.clientY-d.y:0;
    const dt=Math.max(1,performance.now()-d.t0);
    const flick=Math.abs(dx)>28 && Math.abs(dx)/dt>0.4;
    const pass=(Math.abs(dx)>52||flick) && Math.abs(dx)>Math.abs(dy)*1.45;
    // prevent the older touchend swipe handlers from double-switching
    try{ touchStartX=0; }catch{}
    e.stopImmediatePropagation();
    drag=null;
    if(!pass){ if(typeof window.__cvDragEnd==='function') window.__cvDragEnd(false); return; }
    if(sport==='racing'&&window.__rpSwipeSeries&&window.__rpSwipeSeries(dx<0?1:-1)){ if(typeof window.__cvDragEnd==='function') window.__cvDragEnd(false); return; }
    let o=[]; try{ o=window.__cvSportOrder?window.__cvSportOrder():[]; }catch{}
    if(!o.length){ try{ o=typeof window.__dockOrder==='function'?window.__dockOrder():Object.keys(SPORTS); }catch{ o=Object.keys(SPORTS);} }
    if(o.length<2){ if(typeof window.__cvDragEnd==='function') window.__cvDragEnd(false); return; }
    let i=o.indexOf(sport); if(i<0) i=0;
    const stp=dx<0?1:-1;
    const next=o[(i+stp+o.length)%o.length];
    // committed swipe: drop the drag offset instantly so the incoming slide starts clean (no spring-back)
    if(typeof window.__cvDragEnd==='function') window.__cvDragEnd(true);
    for(const it of items){ it.tx=0; it.kx=0; it.x=0; it.vx=0; it.wx=it.wy=''; if(!it.y) clearT(it.el); else writeT(it); }
    if(!next||next===sport){ if(typeof window.__cvDragEnd==='function') window.__cvDragEnd(false); return; }
    try{ triggerHaptic('tab'); }catch{}
    if(typeof window.__cvArm==='function') window.__cvArm(stp);
    recentExpanded=false;upcomingExpanded=false;resultsExpanded=false;pinnedExpanded=false;
    sport=next; save('sport',sport); show();
    try{ if(typeof paintGlow==='function') paintGlow(); }catch{}
    sync(); wake();
  },{passive:true,capture:true});
  document.addEventListener('touchcancel',()=>{ releaseDrag(); },{passive:true,capture:true});
  window.__ropeState=()=>items.map(it=>({x:+it.x.toFixed(2),y:+it.y.toFixed(2),anchor:it.el===anchorEl,tf:it.el.style.transform}));
  window.__ropeDir=()=>Math.sign(vy);
  window.__ropeRunning=()=>running;
  window.__ropeVisibleCount=()=>items.length;
})();
(function(){
  const rm=()=>{ try{ return reduceMotion(); }catch{ return false; } };

  // ---------- 2. Elastic dual-edge catch-up pill ----------
  function pillSpring(ind, target){
    const host=ind.parentNode;
    let st=host.__pill;
    if(!st){ st=host.__pill={l:target.l,r:target.r,vl:0,vr:0,tl:target.l,tr:target.r,raf:0,placed:false,ind:null}; }
    const fresh=st.ind!==ind;
    if(fresh){
      // indicator element was re-created by a re-render: carry the in-flight edges over so the spring continues
      if(st.raf){ cancelAnimationFrame(st.raf); st.raf=0; }
      st.ind=ind; ind.__pill=st;
      if(st.placed){ ind.style.transform='translate3d('+st.l.toFixed(2)+'px,0,0)'; ind.style.width=Math.max(0,st.r-st.l).toFixed(2)+'px'; }
    }
    const snap=()=>{ st.l=st.tl; st.r=st.tr; st.vl=st.vr=0; st.placed=true; paint(); if(st.raf){cancelAnimationFrame(st.raf); st.raf=0;} };
    function paint(){ ind.style.transform='translate3d('+st.l.toFixed(2)+'px,0,0)'; ind.style.width=Math.max(0,st.r-st.l).toFixed(2)+'px'; }
    st.tl=target.l; st.tr=target.r;
    if(!target.ready){ ind.classList.remove('ready'); return; }
    const wasReady=st.placed ? true : ind.classList.contains('ready');
    ind.classList.add('ready');
    if(rm()||!st.placed||!wasReady||!ind.isConnected||target.w===0){ snap(); return; }
    if(Math.abs(st.tl-st.l)<0.15&&Math.abs(st.tr-st.r)<0.15&&!st.raf){ snap(); return; }
    if(st.raf) return; // retarget: running loop picks up new targets seamlessly
    const step=()=>{
      st.raf=0;
      if(rm()){ snap(); return; }
      const goingRight=(st.tl+st.tr)>=(st.l+st.r);
      // leading edge: fast; trailing edge: soft, lags and stretches the pill
      const kL=goingRight?0.20:0.36, dL=goingRight?0.74:0.76;
      const kR=goingRight?0.36:0.20, dR=goingRight?0.76:0.74;
      // each edge remembers the side it started from; once it reaches its target it settles there (no flying past)
      if(st.sl==null||st.sTl!==st.tl){ st.sl=Math.sign(st.tl-st.l)||1; st.sTl=st.tl; }
      if(st.sr==null||st.sTr!==st.tr){ st.sr=Math.sign(st.tr-st.r)||1; st.sTr=st.tr; }
      st.vl=(st.vl+(st.tl-st.l)*kL)*dL; st.l+=st.vl;
      st.vr=(st.vr+(st.tr-st.r)*kR)*dR; st.r+=st.vr;
      if((st.tl-st.l)*st.sl<=0){ st.l=st.tl; st.vl=0; }
      if((st.tr-st.r)*st.sr<=0){ st.r=st.tr; st.vr=0; }
      const done=Math.abs(st.tl-st.l)<0.15&&Math.abs(st.tr-st.r)<0.15&&Math.abs(st.vl)<0.15&&Math.abs(st.vr)<0.15;
      if(done){ snap(); return; }
      paint();
      st.raf=requestAnimationFrame(step);
    };
    st.raf=requestAnimationFrame(step);
  }
  window.__pillSpring=pillSpring;
  const segOrig=moveSegIndicator, dpOrig=moveDpTabIndicator;
  moveSegIndicator=function(){
    const f=document.getElementById('filters'); if(!f) return;
    let ind=f.querySelector('.seg-ind');
    if(!ind){ ind=document.createElement('span'); ind.className='seg-ind'; f.prepend(ind); }
    const on=f.querySelector('button.on');
    if(!on){ ind.classList.remove('ready'); return; }
    const visible=on.offsetWidth>0 && f.offsetWidth>0;
    pillSpring(ind,{l:on.offsetLeft,r:on.offsetLeft+on.offsetWidth,ready:visible,w:on.offsetWidth});
  };
  moveDpTabIndicator=function(){
    const d=document.getElementById('detail'); if(!d||!d.open) return;
    const bar=d.querySelector('.dp-tabs'); if(!bar) return;
    let ind=bar.querySelector('.dp-tab-ind');
    if(!ind){ ind=document.createElement('span'); ind.className='dp-tab-ind'; ind.setAttribute('aria-hidden','true'); bar.prepend(ind); }
    const on=bar.querySelector('.dp-tab.on:not([hidden])');
    if(!on){ ind.classList.remove('ready'); return; }
    pillSpring(ind,{l:on.offsetLeft,r:on.offsetLeft+on.offsetWidth,ready:on.offsetWidth>0,w:on.offsetWidth});
  };
  // when the detail popup closes/opens, reset placement so it snaps into place rather than sliding from stale edges
  document.addEventListener('toggle',e=>{ if(e.target&&e.target.id==='detail'&&!e.target.open){ const bar=e.target.querySelector('.dp-tabs'); if(bar&&bar.__pill){ bar.__pill.placed=false; if(bar.__pill.raf){ cancelAnimationFrame(bar.__pill.raf); bar.__pill.raf=0; } } } },true);
  const _reSyncSeg=()=>{ try{ moveSegIndicator(); }catch{} };
  _reSyncSeg();
  if(typeof requestAnimationFrame==='function') requestAnimationFrame(_reSyncSeg);
  try{ if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>requestAnimationFrame(_reSyncSeg)); }catch{}
  try{
    const _fEl=document.getElementById('filters');
    if(_fEl&&typeof ResizeObserver==='function') new ResizeObserver(()=>requestAnimationFrame(_reSyncSeg)).observe(_fEl);
  }catch{}
})();
(function(){
  let el=null, track=null;
  function ftEngineInit(){
  el=document.getElementById('finals-ticker'); if(!el||el.__ftEngine) return;
  track=el.querySelector('.ft-track'); if(!track) return;
  el.__ftEngine=true;
  const rm=()=>{ try{ return reduceMotion(); }catch{ return false; } };
  let x=0, setW=0, speed=0, vx=0, raf=0, lastT=0;
  let mode='cruise'; // cruise | drag | momentum | pause | ramp
  let pauseUntil=0, hover=false, built=false;
  const PAUSE_MS=1500;

  let cruiseCache=null;
  function cruise(){
    if(cruiseCache!=null) return rm()?0:cruiseCache;
    if(rm()) return 0;
    const n=+(track.dataset.ftN||0)||Math.max(1,track.querySelectorAll('.ft-seq:first-child .ft-tile').length);
    const spd=track.dataset.ftSpd||'normal';
    const mult=spd==='relaxed'?1.35:spd==='brisk'?0.7:1;
    const tileW=setW>0?setW/n:90;
    const secs=Math.max(16,n*7*mult*(tileW/90));
    cruiseCache=setW>0?setW/secs/60:0; return cruiseCache; // px per frame at 60fps
  }
  function wrap(){ if(setW>0){ x=((x%setW)+setW)%setW; } }
  function paint(){ track.style.setProperty('transform','translate3d('+(-x).toFixed(2)+'px,0,0)','important'); }
  function measure(){
    const seqs=track.querySelectorAll('.ft-seq');
    if(seqs.length<2){ setW=0; return; }
    setW=seqs[1].offsetLeft-seqs[0].offsetLeft; cruiseCache=null;
    wrap(); paint();
  }
  function active(){ return !document.hidden && !el.hidden && setW>0; }
  function wake(){ if(!raf && active()){ lastT=performance.now(); raf=requestAnimationFrame(frame); } }
  function frame(now){
    raf=0;
    if(!active()){ return; }
    const dt=Math.min(50,Math.max(1,now-lastT)); lastT=now;
    const f=dt/16.667;
    const target=cruise();
    let busy=true;
    if(mode==='drag'){
      // finger drives x directly
    } else if(mode==='momentum'){
      x+=vx*f; vx*=Math.pow(0.93,f);
      if(Math.abs(vx)<0.25){ vx=0; mode='pause'; pauseUntil=now+PAUSE_MS; speed=0; }
    } else if(mode==='pause'){
      if(!hover && now>=pauseUntil){ mode='ramp'; speed=0; }
    } else if(mode==='ramp'){
      if(hover){ mode='pause'; }
      else {
        speed+=(target-speed)*(1-Math.pow(1-0.035,f));
        x+=speed*f;
        if(Math.abs(target-speed)<0.01){ speed=target; mode='cruise'; }
      }
    } else { // cruise
      if(hover){ mode='pause'; speed=0; }
      else { speed+=(target-speed)*0.2; if(target===0&&Math.abs(speed)<0.01) speed=0; x+=speed*f; }
    }
    wrap(); paint();
    if(mode==='cruise' && target===0 && Math.abs(speed)<0.01){ speed=0; busy=false; }
    if(mode==='pause' && hover){ busy=true; } // keep waiting cheaply? hover pause can sleep: resume on leave
    if(mode==='pause' && hover) busy=false;
    if(busy) raf=requestAnimationFrame(frame);
  }

  // rebuild hook: called by renderer after innerHTML changes
  window.__ftRebuilt=function(){
    built=true;
    // ensure coverage: total track width must be >= viewport + setW so scrubbing either way never shows a blank
    const seqs=[...track.querySelectorAll('.ft-seq')];
    if(seqs.length){
      const vw=el.clientWidth||innerWidth||394;
      const one=seqs.length>1?(seqs[1].offsetLeft-seqs[0].offsetLeft):seqs[0].offsetWidth;
      const need=Math.max(2,Math.ceil((vw+8)/Math.max(1,one))+1);
      const tpl=seqs[0];
      while(track.querySelectorAll('.ft-seq').length<need){ const c=tpl.cloneNode(true); c.setAttribute('aria-hidden','true'); c.querySelectorAll('[tabindex]').forEach(t=>t.removeAttribute('tabindex')); track.appendChild(c); }
    }
    el.classList.remove('ft-static');
    measure();
    if(mode!=='drag'&&mode!=='momentum'){ if(mode==='cruise') speed=Math.min(speed,cruise())||speed; }
    wake();
  };
  new MutationObserver(()=>{ if(track.querySelector('.ft-seq') && !track.dataset.ftBusy){ track.dataset.ftBusy='1'; try{ window.__ftRebuilt(); }finally{ delete track.dataset.ftBusy; } } }).observe(track,{childList:true});
  new ResizeObserver(()=>{ measure(); wake(); }).observe(el);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden){ if(raf){cancelAnimationFrame(raf); raf=0;} } else wake(); });
  new MutationObserver(()=>{ if(el.hidden){ if(raf){cancelAnimationFrame(raf); raf=0;} } else wake(); }).observe(el,{attributes:true,attributeFilter:['hidden']});

  // ---- pointer scrubbing ----
  let p=null, suppressClick=false, samples=[];
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse'&&e.button!==0) return;
    suppressClick=false;
    if(mode!=='drag'){ mode='pause'; speed=0; vx=0; pauseUntil=Infinity; }
    p={id:e.pointerId,sx:e.clientX,sy:e.clientY,lx:e.clientX,moved:0,horiz:false,dead:false};
    samples=[{x:e.clientX,t:performance.now()}];
  });
  el.addEventListener('pointermove',e=>{
    if(!p||e.pointerId!==p.id||p.dead) return;
    const dx=e.clientX-p.lx, tot=e.clientX-p.sx, ty=e.clientY-p.sy;
    if(!p.horiz){
      if(Math.abs(ty)>10&&Math.abs(ty)>Math.abs(tot)){ p.dead=true; return; } // vertical page scroll
      if(Math.abs(tot)>4){
        p.horiz=true; mode='drag'; vx=0; speed=0;
        el.classList.add('ft-grab');
        try{ el.setPointerCapture(e.pointerId); }catch{}
      } else return;
    }
    p.lx=e.clientX; p.moved=Math.max(p.moved,Math.abs(tot));
    x-=dx; wrap(); paint(); wake();
    const now=performance.now(); samples.push({x:e.clientX,t:now}); while(samples.length>2&&now-samples[0].t>120) samples.shift();
  });
  function endPointer(e,cancel){
    if(!p||(e&&e.pointerId!==p.id)) return;
    const wasHoriz=p.horiz, moved=p.moved;
    p=null; el.classList.remove('ft-grab');
    if(!wasHoriz){ if(mode==='pause'&&!hover){ mode='pause'; pauseUntil=performance.now()+(moved>8?PAUSE_MS:350); } wake(); return; }
    if(moved>8) suppressClick=true;
    // momentum from recent samples
    let v=0;
    if(!cancel&&samples.length>=2){ const a=samples[0], b=samples[samples.length-1]; const dt=Math.max(1,b.t-a.t); if(performance.now()-b.t<90) v=-(b.x-a.x)/dt*16.667; }
    const now=performance.now();
    if(Math.abs(v)>0.6){ vx=Math.max(-45,Math.min(45,v)); mode='momentum'; }
    else { vx=0; mode='pause'; pauseUntil=now+PAUSE_MS; speed=0; }
    wake();
  }
  el.addEventListener('pointerup',e=>endPointer(e,false));
  el.addEventListener('pointercancel',e=>endPointer(e,true));
  el.addEventListener('lostpointercapture',e=>{ if(p) endPointer(e,false); });
  // suppress click after a scrub so dragging never opens the detail popup
  el.addEventListener('click',e=>{ if(suppressClick){ suppressClick=false; e.preventDefault(); e.stopImmediatePropagation(); } },true);
  // keep ticker touches from reaching swipe handlers (bubble safety net)
  for(const ev of ['touchstart','touchmove','touchend']) el.addEventListener(ev,e=>e.stopPropagation(),{passive:true});

  // desktop horizontal wheel / trackpad scrub
  let wheelT=0;
  el.addEventListener('wheel',e=>{
    const dx=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:(e.shiftKey?e.deltaY:0);
    if(!dx) return;
    e.preventDefault();
    x+=dx; wrap(); paint();
    mode='pause'; speed=0; pauseUntil=performance.now()+PAUSE_MS;
    clearTimeout(wheelT); wheelT=setTimeout(()=>{ pauseUntil=performance.now()+PAUSE_MS; wake(); },60);
    wake();
  },{passive:false});

  // hover pause (mouse only) + ramp back on leave
  el.addEventListener('pointerenter',e=>{ if(e.pointerType!=='mouse') return; hover=true; if(mode==='cruise'||mode==='ramp'){ mode='pause'; speed=0; } if(raf){cancelAnimationFrame(raf); raf=0;} });
  el.addEventListener('pointerleave',e=>{ if(e.pointerType!=='mouse') return; hover=false; if(mode==='pause'&&!p){ mode='ramp'; speed=0; } wake(); });

  window.__ftState=()=>({x:+x.toFixed(2),setW:+setW.toFixed(2),speed:+speed.toFixed(3),cruise:+cruise().toFixed(3),mode,vx:+vx.toFixed(2),seqs:track.querySelectorAll('.ft-seq').length,trackW:track.scrollWidth,tx:getComputedStyle(track).transform,rm:rm()});
  try{ if(track.querySelector('.ft-seq')) window.__ftRebuilt(); }catch{}
  }
  ftEngineInit();
  if (!el || !el.isConnected) {
    const _ftMo = new MutationObserver(() => {
      ftEngineInit();
      if (el && el.isConnected) _ftMo.disconnect();
    });
    _ftMo.observe(document.body || document.documentElement, { childList: true });
  }
})();
