'use strict';
// LK-SPLIT v2.12.0: js/ui/cards.js (pins-ranking, cards-render)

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
