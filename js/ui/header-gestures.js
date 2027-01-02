'use strict';
// LK-SPLIT v2.12.0: js/ui/header-gestures.js (header-gestures)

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
function hlYT(q){ return 'https://www.youtube.com/results?search_query='+encodeURIComponent(String(q||'').replace(/\s+/g,' ').trim()); }
function hlDateWords(d){
  try{ if(!(d instanceof Date)||isNaN(d)) return ''; return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/New_York'}).replace(',',''); }catch{ return ''; }
}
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
