'use strict';
// LK-SPLIT Step D: js/ui/playoffs.js (playoffs)

// === playoffs ===
let ppOpen=false;
function streakPillHTML(v){
  const m=/^([WL])(\d+)$/.exec(String(v||'').trim().toUpperCase());
  if(!m||+m[2]<1) return '';
  return '<span class="stk-pill '+(m[1]==='W'?'hot':'cold')+'" title="'+(m[1]==='W'?'Won ':'Lost ')+(+m[2])+' straight">'+m[1]+(+m[2])+'</span>';
}
function teamStreakPill(t){
  if(!ST_PATH[sport]) return '';
  try{const x=stFind(stNow(sport),t);return streakPillHTML(x?.streak)}catch{return ''}
}
const PP_ME={nfl:'NE',nba:'BOS'};
function isPpMe(sp,abbr){
  const list=favs&&Array.isArray(favs[sp])?favs[sp]:[];
  if(list.length) return list.includes(abbr);
  return PP_ME[sp]===abbr;
}
function ppBadge(sp,c){if(!c) return '';const t=clText(sp,c);return '<span class="pp-badge'+(isElim({cl:c})?' e':'')+'" title="'+esc(t||c)+'">'+esc(c)+'</span>';}
function ppDeltaBadgeHTML(sp,abbr){
  try{
    const fn=window.__ppLiveRefresh&&window.__ppLiveRefresh.badgeHTML;
    return typeof fn==='function'?fn(sp,abbr):'';
  }catch{return '';}
}
function ppRow(sp,x,seed,extra,cls){
  const me=isPpMe(sp,x.abbr)?' pp-me':'';
  const chg=ppDeltaBadgeHTML(sp,x.abbr);
  return '<div class="pp-row'+(cls?' '+cls:'')+me+(chg?' pp-row-upd':'')+'"><span class="pp-seed">'+esc(seed)+'</span>'+(x.logo?'<img src="'+esc(espnImg(x.logo,36))+'" alt="" loading="lazy">':'')+'<span class="pp-tm">'+esc(x.abbr)+'</span>'+ppBadge(sp,x.cl)+chg+'<span class="pp-rec">'+esc(x.rec)+streakPillHTML(x.streak)+'</span><span class="pp-x">'+esc(extra||'')+'</span></div>';
}
function seasonGP(st){
  const gp=(st?.confs||[]).flatMap(c=>c.teams).map(x=>x.gp??((x.w||0)+(x.l||0)+(x.t||0))).sort((a,b)=>a-b);
  if(!gp.length) return null;
  const m=Math.floor(gp.length/2);
  return gp.length%2?gp[m]:(gp[m-1]+gp[m])/2;
}
const PP_GP_MIN={nfl:11,nba:55,nhl:55};
function ppMode(sp){
  const st=stNow(sp);
  if(sp==='cfb'){
    const m=new Date().getMonth(); // Nov, Dec, Jan = CFP/bowl window
    if(m===10||m===11||m===0) return 'playoff';
    return st&&st.kind==='seeds'&&st.seeds?.length?'playoff':'standings';
  }
  const mo=new Date().getMonth(); // NFL Dec/Jan/Feb: playoff race is on regardless of load state
  if(sp==='nfl'&&(mo===11||mo===0||mo===1)) return 'playoff';
  const gp=seasonGP(st);
  if(gp==null) return 'standings';
  return gp>=PP_GP_MIN[sp]?'playoff':'standings';
}
const confTone=(sp,c)=>{const cs=confShort(c);if(sp==='nfl')return cs==='AFC'?'conf-red':'conf-blue';if(sp==='nba')return cs==='East'?'conf-blue':'conf-red';if(sp==='nhl')return cs==='East'?'conf-red':'conf-blue';return ''};
function stRow(sp,x,rank,nhl){
  const me=isPpMe(sp,x.abbr)?' pp-me':'';
  const chg=ppDeltaBadgeHTML(sp,x.abbr);
  const rec=nhl?[x.w,x.l,(x.gp!=null?Math.max(0,x.gp-x.w-x.l):0)].join('-'):esc(x.rec);
  const a=nhl?(x.pts!=null?x.pts:''):(x.pct||'');
  const b=nhl?(x.pct||''):(x.gb&&x.gb!=='-'?x.gb:(x.gb==='-'?'\u2014':''));
  return '<div class="st-row'+me+(chg?' pp-row-upd':'')+'"><span class="pp-seed">'+rank+'</span><span class="st-tm">'+(x.logo?'<img src="'+esc(espnImg(x.logo,36))+'" alt="" loading="lazy">':'')+esc(x.abbr)+chg+'</span><span class="st-n st-rec">'+rec+streakPillHTML(x.streak)+'</span><span class="st-n">'+esc(String(a))+'</span><span class="st-n">'+esc(String(b))+'</span><span class="st-n">'+esc(x.streak||'')+'</span></div>';
}
function stHead(nhl){return '<div class="st-hd"><span></span><span>Team</span><span class="st-n">'+(nhl?'W-L-OTL':'W-L')+'</span><span class="st-n">'+(nhl?'PTS':'PCT')+'</span><span class="st-n">'+(nhl?'PCT':'GB')+'</span><span class="st-n">STRK</span></div>';}
function standingsHTML(sp){
  const st=stNow(sp);
  if(!st) return '<div class="pp-note">Loading standings…</div>';
  if(sp==='cfb'){
    const ap=st.ap?.length?st.ap:(st.kind==='rank'?st.seeds:[]);
    if(!ap.length) return '<div class="pp-note">Rankings not available from ESPN right now.</div>';
    return '<div class="pp-card"><h4>AP Top 25</h4>'+ap.map(s=>ppRow(sp,{...s,cl:''},s.seed,'')).join('')+'</div><div class="pp-note">AP Poll · ESPN</div>';
  }
  if(!st.confs?.length) return '<div class="pp-note">Standings not available from ESPN right now.</div>';
  const nhl=sp==='nhl';
  const byPts=(a,b)=>nhl?((b.pts||0)-(a.pts||0))||((b.w||0)-(a.w||0)):((b.w-b.l)-(a.w-a.l))||((b.w||0)-(a.w||0));
  const cards=[];
  const onlyConf = (!isInPlayoffWindow(sp) && st.confs.length > 1) ? st.confs[Math.min(ppStConfIdx, st.confs.length - 1)] : null;
  for(const c of st.confs){
    if(onlyConf && c !== onlyConf) continue;
    const cs=confShort(c);
    let h='<div class="pp-card '+confTone(sp,c)+'"><h4>'+esc(cs==='East'||cs==='West'?cs+'ern Conference':cs)+'</h4>'+stHead(nhl);
    if(nhl&&c.divs.length){
      for(const d of c.divs){
        const dt=c.teams.filter(x=>x.div===d.name).sort(byPts);
        h+='<div class="pp-sub">'+esc(d.name.replace(/ Division$/,''))+'</div>'+dt.map((x,i)=>stRow(sp,x,i+1,true)).join('');
      }
    }else{
      const ts=[...c.teams].sort((a,b)=>(a.seed??99)-(b.seed??99)||byPts(a,b));
      h+=ts.map((x,i)=>stRow(sp,x,i+1,false)).join('');
    }
    cards.push(h+'</div>');
  }
  return cards.join('')+'<div class="pp-note">ESPN standings'+(nhl?' · W-L-OTL, points':'')+'</div>';
}
function ppHTML(sp){
  if(ppMode(sp)==='standings') return standingsHTML(sp);
  const st=stNow(sp);
  if(!st) return '<div class="pp-note">Loading standings…</div>';
  if(sp==='cfb'){
    if(!st.seeds?.length) return '<div class="pp-note">CFP field not available from ESPN right now.</div>';
    const S=n=>st.seeds.find(s=>s.seed===n);
    if(st.kind!=='seeds') return '<div class="pp-card"><h4>CFP Rankings — Top 12</h4>'+st.seeds.map(s=>ppRow(sp,s,s.seed,'')).join('')+'</div><div class="pp-note">Official 12-team seeds not posted yet.</div>';
    const fr=(hi,lo)=>{
      const H=S(hi),L=S(lo); if(!H||!L) return '';
      const gm=games.find(x=>x.teams.some(t=>t.name===H.abbr||String(t.tid)===H.id)&&x.teams.some(t=>t.name===L.abbr||String(t.tid)===L.id));
      const when=gm?(gm.state==='pre'?gm.date.toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):gm.state==='in'?'Live · '+gm.teams.map(t=>t.name+' '+t.score).join(', '):'Final · '+gm.teams.map(t=>t.name+' '+t.score).join(', ')):'';
      const top=S(9-hi);
      return '<div class="pp-match">'+ppRow(sp,L,lo,L.rec?'':'')+ppRow(sp,H,hi,'')+'<div class="pp-when">'+esc(when||'First round · at #'+hi)+'</div>'+(top?'<div class="pp-next">Winner → #'+top.seed+' '+esc(top.abbr)+' (quarterfinal)</div>':'')+'</div>';
    };
    return '<div class="pp-card"><h4>First-round byes</h4>'+[1,2,3,4].map(n=>S(n)?ppRow(sp,S(n),n,''):'').join('')+'</div>'
      +'<div class="pp-card"><h4>First round</h4>'+fr(8,9)+fr(5,12)+fr(6,11)+fr(7,10)+'</div>'
      +'<div class="pp-note">'+esc(st.headline||'CFP Seedings')+' · ESPN</div>';
  }
  const cards=[];
  for(const c of st.confs){
    const cs=confShort(c);
    let h='<div class="pp-card '+confTone(sp,c)+'"><h4>'+esc(cs==='East'||cs==='West'?cs+'ern Conference':cs)+'</h4>';
    if(sp==='nfl'){
      const alive=c.teams.filter(x=>!isElim(x));
      h+=c.teams.filter(x=>x.seed<=7).map(x=>ppRow(sp,x,x.seed,x.seed<=4?'Div':'WC')).join('');
      const hunt=alive.filter(x=>x.seed>7);
      if(hunt.length) h+='<div class="pp-line">In the hunt</div>'+hunt.map(x=>{const s7=c.teams.find(t=>t.seed===7);const n=s7?(((s7.w-s7.l)-(x.w-x.l))/2):0;return ppRow(sp,x,x.seed,n>0?n+' GB':'')}).join('');
      const el=c.teams.filter(isElim);
      if(el.length) h+='<div class="pp-out">Eliminated: '+el.map(x=>esc(x.abbr)).join(', ')+'</div>';
    }else if(sp==='nba'){
      h+=c.teams.filter(x=>x.seed<=6).map(x=>ppRow(sp,x,x.seed,x.gb&&x.gb!=='-'?x.gb+' GB':'')).join('');
      h+='<div class="pp-line pi">Play-In</div>'+c.teams.filter(x=>x.seed>=7&&x.seed<=10).map(x=>ppRow(sp,x,x.seed,x.gb&&x.gb!=='-'?x.gb+' GB':'','pp-pi')).join('');
      const out=c.teams.filter(x=>x.seed>10);
      if(out.length) h+='<div class="pp-out">Outside: '+out.map(x=>esc(x.abbr)).join(', ')+'</div>';
    }else if(sp==='nhl'){
      const f=nhlFormat(c);
      for(const d of f.divs) h+='<div class="pp-sub">'+esc(d.short)+'</div>'+d.top.map((x,i)=>ppRow(sp,x,d.short[0]+(i+1),x.pts!=null?x.pts+' pts':'')).join('');
      h+='<div class="pp-sub">Wild Card</div>'+f.wc.map((x,i)=>ppRow(sp,x,'WC'+(i+1),x.pts!=null?x.pts+' pts':'')).join('');
      const w2=f.wc[1];
      if(f.hunt.length) h+='<div class="pp-line">In the hunt</div>'+f.hunt.slice(0,4).map(x=>ppRow(sp,x,'',w2&&x.pts!=null?((w2.pts-x.pts)>0?'-'+(w2.pts-x.pts)+' pts':'tied'):'')).join('');
    }
    cards.push(h+'</div>');
  }
  return cards.join('')+'<div class="pp-note">ESPN standings'+(sp==='nhl'?' · top 3 per division + 2 wild cards':'')+'</div>';
}
let ppViewMode = 'seeds';
let ppConfIdx = 0;
function ppLivePillFor(abbr) {
  const g = (games || []).find(x => x.state === 'in' && x.teams?.some(t => t.name === abbr));
  if (!g) return '';
  const sc = g.teams[0].score + '–' + g.teams[1].score;
  return '<button type="button" class="pp-live-pill" data-open="' + esc(g.id) + '" title="Open live game">● LIVE ' + esc(sc) + '</button>';
}
const muRegistry = new Map();
const muH2HCache = new Map();
function muTeamColor(t, sp, fallback) {
  if (t?.color) return rtHex(t.color) || fallback;
  const g = (games || []).find(x => x.teams?.some(tm => tm.name === t?.abbr || (t?.id && String(tm.tid) === String(t.id))));
  const tm = g?.teams?.find(tm => tm.name === t?.abbr || (t?.id && String(tm.tid) === String(t.id)));
  if (tm?.color) return rtHex(tm.color) || fallback;
  return fallback;
}
function muFindSlateGame(hi, lo) {
  if (!hi || !lo) return null;
  const match = (g, t) => g.teams?.some(x => x.name === t.abbr || (t.id && x.tid && String(x.tid) === String(t.id)));
  const pool = (games || []).filter(g => match(g, hi) && match(g, lo));
  if (!pool.length) return null;
  return pool.find(g => g.state === 'in') || pool.find(g => g.state === 'pre') || pool[0];
}
function muLogoHTML(t, col, cls) {
  const abbr = (t?.abbr || 'TBD').slice(0, 4);
  const src = t?.logo ? espnImg(t.logo, 72) : '';
  return '<span class="' + cls + '" style="--mc:' + col + '">'
    + (src ? '<img src="' + esc(src) + '" alt="' + esc(abbr) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'"><span class="mu-mono" style="display:none">' + esc(abbr) + '</span>'
      : '<span class="mu-mono">' + esc(abbr) + '</span>')
    + '</span>';
}
function muRoundBarHTML(steps, active, attr) {
  const a = active || 0;
  return '<div class="pp-round-bar"' + (attr ? ' role="tablist"' : '') + ' aria-label="Playoff rounds">'
    + steps.map((s, i) => (i ? '<span class="pp-r-arr" aria-hidden="true">→</span>' : '')
      + (attr
        ? '<button type="button" role="tab" class="pp-r-pill' + (i === a ? ' active' : '') + '" ' + attr + '="' + i + '" aria-selected="' + (i === a) + '">' + esc(s) + '</button>'
        : '<span class="pp-r-pill' + (i === a ? ' active' : '') + '">' + esc(s) + '</span>')).join('')
    + '</div>';
}
function muByeCardHTML(t, sp, subline, tagLabel) {
  const col = muTeamColor(t, sp, '#f59e0b');
  const fav = isFav(t.abbr);
  return '<div class="pp-bye-card' + (fav ? ' is-fav' : '') + '">'
    + muLogoHTML(t, col, 'mu-badge')
    + '<div class="pp-bye-mid"><div class="pp-bye-top"><span class="pp-bye-seed">#' + (t.seed || 1) + '</span><strong>' + esc(t.abbr) + '</strong>'
    + (fav ? '<span class="mu-star" aria-label="Favorite">★</span>' : '')
    + (t.rec ? '<span class="pp-bye-rec">' + esc(t.rec) + '</span>' : '')
    + '</div><div class="pp-bye-sub">' + esc(subline) + '</div></div>'
    + '<span class="pp-bye-pill">' + esc(tagLabel) + '</span></div>';
}
function muH2HKey(sp, hi, lo) {
  return sp + ':' + (hi?.abbr || '') + ':' + (lo?.abbr || '');
}
function muFooterLine(sp, hi, lo) {
  const c = muH2HCache.get(muH2HKey(sp, hi, lo));
  if (c && c.state === 'ok' && c.last) {
    return '<span class="mu-ft-lbl">LAST MEETING</span><span class="mu-ft-val">' + esc(c.last.short) + '</span><span class="mu-ft-chev" aria-hidden="true">›</span>';
  }
  if (c && c.state === 'none') {
    return '<span class="mu-ft-lbl">FIRST MEETING THIS SEASON</span><span class="mu-ft-chev" aria-hidden="true">›</span>';
  }
  return '<span class="mu-ft-lbl">TALE OF THE TAPE · LAST MEETING</span><span class="mu-ft-chev" aria-hidden="true">›</span>';
}
function muCardHTML(cfg) {
  const { key, sp, hi, lo, roundLabel, nextRoundText, showStreak } = cfg;
  muRegistry.set(key, cfg);
  const cA = muTeamColor(hi, sp, '#2563eb');
  const cB = muTeamColor(lo, sp, '#ea580c');
  const favA = isFav(hi.abbr), favB = isFav(lo.abbr), hasFav = favA || favB;
  const g = muFindSlateGame(hi, lo);
  const isLive = g && g.state === 'in';
  const isPre = g && g.state === 'pre';
  const isPost = g && g.state === 'post';

  let centerTop = '<span class="mu-vs">VS</span>';
  let centerPill = '';
  if (isLive) {
    const tHi = g.teams.find(x => x.name === hi.abbr) || g.teams[1];
    const tLo = g.teams.find(x => x.name === lo.abbr) || g.teams[0];
    centerTop = '<span class="mu-live-sc"><b>' + esc(tHi.score) + '</b><span class="mu-dash">–</span><b>' + esc(tLo.score) + '</b></span>';
    centerPill = '<span class="mu-pill live">● LIVE' + (g.detail ? ' · ' + esc(g.detail) : '') + '</span>';
  } else if (isPost) {
    const tHi = g.teams.find(x => x.name === hi.abbr) || g.teams[1];
    const tLo = g.teams.find(x => x.name === lo.abbr) || g.teams[0];
    centerTop = '<span class="mu-live-sc fin"><b>' + esc(tHi.score) + '</b><span class="mu-dash">–</span><b>' + esc(tLo.score) + '</b></span>';
    centerPill = '<span class="mu-pill fin">FINAL</span>';
  } else if (isPre) {
    const when = g.date ? g.date.toLocaleDateString([], { weekday: 'short' }) + ' ' + g.date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
    const bits = [when, g.net || ''].filter(Boolean).join(' · ');
    if (bits) centerPill = '<span class="mu-pill sched">' + esc(bits) + '</span>';
  }

  const skBadge = (t) => (!showStreak || !t.streak) ? '' : '<span class="mu-sk ' + (/^W/i.test(t.streak) ? 'w' : 'l') + '">' + esc(t.streak) + '</span>';

  return '<button type="button" class="pp-mu-card' + (hasFav ? ' is-fav' : '') + (isLive ? ' is-live' : '') + '" data-mu-open="' + esc(key) + '" style="--ca:' + cA + ';--cb:' + cB + '">'
    + '<div class="pp-mu-main">'
    +   '<div class="pp-mu-side left">'
    +     muLogoHTML(hi, cA, 'mu-badge')
    +     '<div class="pp-mu-txt"><div class="pp-mu-nm"><span class="mu-sd">' + (hi.seed ? '#' + hi.seed : '') + '</span><strong>' + esc(hi.abbr) + '</strong>' + (favA ? '<span class="mu-star">★</span>' : '') + '</div>'
    +     (hi.rec ? '<div class="pp-mu-rec">(' + esc(hi.rec) + ')</div>' : '') + skBadge(hi) + '</div>'
    +   '</div>'
    +   '<div class="pp-mu-mid">' + centerTop + centerPill + '</div>'
    +   '<div class="pp-mu-side right">'
    +     '<div class="pp-mu-txt r"><div class="pp-mu-nm">' + (favB ? '<span class="mu-star">★</span>' : '') + '<strong>' + esc(lo.abbr) + '</strong><span class="mu-sd">' + (lo.seed ? '#' + lo.seed : '') + '</span></div>'
    +     (lo.rec ? '<div class="pp-mu-rec">(' + esc(lo.rec) + ')</div>' : '') + skBadge(lo) + '</div>'
    +     muLogoHTML(lo, cB, 'mu-badge')
    +   '</div>'
    + '</div>'
    + '<div class="pp-mu-foot">' + muFooterLine(sp, hi, lo) + '</div>'
    + '</button>';
}
const CFB_ROUNDS = [
  { label: 'First Round', short: 'FIRST ROUND', re: /playoff first round/i },
  { label: 'Quarterfinals', short: 'QUARTERFINALS', re: /playoff quarterfinal/i },
  { label: 'Semifinals', short: 'SEMIFINALS', re: /playoff semifinal/i },
  { label: 'Natty', short: 'NATIONAL CHAMPIONSHIP', re: /playoff national championship/i },
];
let cfbRoundIdx = null;
function cfbNoteText(g) {
  return (Array.isArray(g?.notes) ? g.notes : []).map(n => (n && (n.headline || n.text)) || (typeof n === 'string' ? n : '')).join(' ');
}
function cfbRoundGames(i) {
  return (games || []).filter(g => sport === 'cfb' && CFB_ROUNDS[i].re.test(cfbNoteText(g))).sort((a, b) => a.date - b.date);
}
function cfbAutoRound() {
  let last = 0;
  for (let i = 0; i < CFB_ROUNDS.length; i++) {
    const gs = cfbRoundGames(i);
    if (!gs.length) continue;
    last = i;
    if (gs.some(g => g.state !== 'post')) return i;
  }
  return last;
}
function cfbTeamFromGame(x, seeds) {
  const tid = String(x?.tid || '');
  const seed = (seeds || []).find(s => (tid && String(s.id) === tid) || s.abbr === x?.name);
  if (seed) return seed;
  const abbr = x?.name || 'TBD';
  return { abbr, name: x?.nick || abbr, logo: /^TBD$/i.test(abbr) ? '' : (x?.logo || ''), rec: x?.record || '', seed: x?.rank && x.rank <= 25 ? x.rank : '', id: tid };
}
function cfbBowlLabel(g) {
  const m = /playoff (?:quarterfinal|semifinal) at the (.+)$/i.exec(cfbNoteText(g));
  return m ? m[1].replace(/ Classic$/i, '') : '';
}
function cfbTbdCardHTML(label, sub) {
  return '<div class="pp-mu-card pp-mu-tbd"><div class="pp-mu-main">'
    + '<div class="pp-mu-side left"><span class="mu-badge"><span class="mu-mono">TBD</span></span><div class="pp-mu-txt"><div class="pp-mu-nm"><strong>TBD</strong></div></div></div>'
    + '<div class="pp-mu-mid"><span class="mu-vs">VS</span>' + (sub ? '<span class="mu-pill sched">' + esc(sub) + '</span>' : '') + '</div>'
    + '<div class="pp-mu-side right"><div class="pp-mu-txt r"><div class="pp-mu-nm"><strong>TBD</strong></div></div><span class="mu-badge"><span class="mu-mono">TBD</span></span></div>'
    + '</div>' + (label ? '<div class="pp-mu-foot"><span class="mu-ft-lbl">' + esc(label) + '</span></div>' : '') + '</div>';
}
function cfbIsTbd(t) { return !t || !t.abbr || /^TBD$/i.test(t.abbr); }
function cfbGameCardHTML(g, st, roundIdx) {
  const seeds = st.seeds || [];
  const [a, b] = g.teams || [];
  if (!a || !b) return '';
  const bowl = cfbBowlLabel(g);
  let hi = cfbTeamFromGame(a, seeds), lo = cfbTeamFromGame(b, seeds);
  if (cfbIsTbd(hi) && cfbIsTbd(lo)) {
    const when = g.date ? g.date.toLocaleDateString([], { weekday: 'short' }) + ' ' + g.date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
    return cfbTbdCardHTML((bowl || CFB_ROUNDS[roundIdx].short).toUpperCase() + ' · TEAMS TBD', when);
  }
  const sv = t => (+t.seed > 0 && +t.seed <= 25 ? +t.seed : 99);
  if (sv(lo) < sv(hi)) { const t = hi; hi = lo; lo = t; }
  const next = roundIdx === 1 ? 'Semifinal · Bracket advances' : roundIdx === 2 ? 'National Championship' : 'CFP National Champion';
  return muCardHTML({
    key: 'cfb:g' + (g.id || g.eventId || (hi.abbr + lo.abbr)),
    sp: 'cfb', hi, lo,
    roundLabel: 'CFP ' + CFB_ROUNDS[roundIdx].short + (bowl ? ' · ' + bowl.toUpperCase() : ''),
    nextRoundText: next,
    showStreak: false,
  });
}
function ppCfbMatchupsHTML(st) {
  if (!st.seeds || st.seeds.length < 2) return '<div class="pp-note">Matchups load with standings.</div>';
  muRegistry.clear();
  const S = n => st.seeds.find(s => +s.seed === n);
  const r = cfbRoundIdx == null ? cfbAutoRound() : Math.max(0, Math.min(CFB_ROUNDS.length - 1, cfbRoundIdx));
  let h = '<div class="pp-conf pp-mu-conf"><div class="pp-mu-chdr"><h4><i class="pp-cbar"></i>CFP · ' + esc(CFB_ROUNDS[r].short) + '</h4><span class="pp-proj-pill">' + (st.kind === 'seeds' ? 'BRACKET' : 'PROJECTED') + '</span></div>'
    + muRoundBarHTML(CFB_ROUNDS.map(x => x.label), r, 'data-cfb-round');
  if (r === 0) {
    for (const n of [1, 2, 3, 4]) {
      const t = S(n);
      if (t) h += muByeCardHTML(t, 'cfb', 'Quarterfinal: awaits First Round winner', 'FIRST-ROUND BYE');
    }
    for (const [hiN, loN] of [[5, 12], [6, 11], [7, 10], [8, 9]]) {
      const hi = S(hiN), lo = S(loN);
      if (!hi || !lo) continue;
      const top = S(9 - hiN);
      const nextTxt = top ? ('Quarterfinal · Winner faces #' + top.seed + ' ' + top.abbr) : 'Quarterfinal · Fixed CFP bracket';
      h += muCardHTML({
        key: 'cfb:' + hiN + 'v' + loN,
        sp: 'cfb', hi, lo,
        roundLabel: 'CFP FIRST ROUND · PROJECTED',
        nextRoundText: nextTxt,
        showStreak: false,
      });
    }
    return h + '</div>';
  }
  // Later rounds: real scheduled/played CFP games from the slate; TBD slots for games not yet posted.
  const gs = cfbRoundGames(r);
  const slots = r === 3 ? 1 : r === 2 ? 2 : 4;
  for (const g of gs.slice(0, slots)) h += cfbGameCardHTML(g, st, r);
  for (let i = gs.length; i < slots; i++) {
    const when = '';
    h += cfbTbdCardHTML(r === 3 ? 'NATIONAL CHAMPIONSHIP' : CFB_ROUNDS[r].short + ' · TEAMS TBD', when);
  }
  return h + '</div>';
}
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-cfb-round]');
  if (!b) return;
  e.preventDefault();
  const i = +b.dataset.cfbRound || 0;
  if (cfbRoundIdx === i) return;
  cfbRoundIdx = i;
  ppRender();
  requestAnimationFrame(() => {
    const on = document.querySelector('#pp-panel [data-cfb-round].active');
    try { on?.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch {}
  });
});
function ppMatchupsHTML(sp) {
  if (typeof ebMatchupsHTML === 'function') return ebMatchupsHTML(sp);
  return ppMatchupsLegacyHTML(sp);
}
function ppMatchupsLegacyHTML(sp) {
  const st = stNow(sp);
  if (sp === 'cfb') return st ? ppCfbMatchupsHTML(st) : '<div class="pp-note">Matchups load with standings.</div>';
  if (!st || !st.confs || !st.confs.length) return '<div class="pp-note">Matchups load with standings.</div>';
  muRegistry.clear();
  const blocks = [];
  const isFootball = sp === 'nfl' || sp === 'cfb';
  for (const c of st.confs) {
    const t = c.teams || [];
    const cShort = confShort(c);
    let roundTitle = 'FIRST ROUND';
    let steps = ['First Round', 'Conf Semis', 'Conf Finals'];
    let nextDesc = 'Conference Semifinals · Bracket advances';
    if (sp === 'nfl') {
      roundTitle = 'WILD CARD';
      steps = ['Wild Card', 'Divisional', cShort + ' Champ'];
      nextDesc = 'Divisional · Re-seeded (highest seeds host)';
    } else if (sp === 'mlb') {
      roundTitle = 'WILD CARD';
      steps = ['Wild Card', 'Division Series', cShort + 'CS'];
      nextDesc = 'Division Series · Best of 5';
    }
    let h = '<div class="pp-conf pp-mu-conf"><div class="pp-mu-chdr"><h4><i class="pp-cbar"></i>' + esc(cShort) + ' · ' + esc(roundTitle) + '</h4><span class="pp-proj-pill">PROJECTED</span></div>'
      + muRoundBarHTML(steps);

    if (sp === 'nfl' && t.length >= 7) {
      h += muByeCardHTML(t[0], sp, 'Divisional: hosts lowest remaining seed', 'FIRST-ROUND BYE');
      [[1,6],[2,5],[3,4]].forEach(([a,b]) => {
        h += muCardHTML({
          key: sp + ':' + cShort + ':' + (a+1) + 'v' + (b+1),
          sp, hi: t[a], lo: t[b],
          roundLabel: cShort + ' WILD CARD · PROJECTED',
          nextRoundText: nextDesc,
          showStreak: false,
        });
      });
    } else if (sp === 'nba' && t.length >= 10) {
      [[0,7],[1,6],[2,5],[3,4]].forEach(([a,b]) => {
        h += muCardHTML({
          key: sp + ':' + cShort + ':' + (a+1) + 'v' + (b+1),
          sp, hi: t[a], lo: t[b],
          roundLabel: cShort + ' FIRST ROUND · PROJECTED',
          nextRoundText: nextDesc,
          showStreak: true,
        });
      });
      h += '<div class="pp-pi-lbl">PLAY-IN TOURNAMENT</div>';
      h += muCardHTML({ key: sp + ':' + cShort + ':7v8', sp, hi: t[6], lo: t[7], roundLabel: cShort + ' PLAY-IN · 7 vs 8', nextRoundText: 'Winner earns #7 seed · Loser faces 9/10 winner', showStreak: true });
      h += muCardHTML({ key: sp + ':' + cShort + ':9v10', sp, hi: t[8], lo: t[9], roundLabel: cShort + ' PLAY-IN · ELIMINATION', nextRoundText: 'Winner faces 7/8 loser for #8 seed', showStreak: true });
    } else if (sp === 'nhl' && t.length >= 8) {
      [[0,7],[1,6],[2,5],[3,4]].forEach(([a,b]) => {
        h += muCardHTML({
          key: sp + ':' + cShort + ':' + (a+1) + 'v' + (b+1),
          sp, hi: t[a], lo: t[b],
          roundLabel: cShort + ' FIRST ROUND · PROJECTED',
          nextRoundText: nextDesc,
          showStreak: true,
        });
      });
    } else if (sp === 'mlb' && t.length >= 6) {
      h += muByeCardHTML(t[0], sp, 'Division Series: awaits Wild Card winner', 'LDS BYE');
      h += muByeCardHTML(t[1], sp, 'Division Series: awaits Wild Card winner', 'LDS BYE');
      [[2,5],[3,4]].forEach(([a,b]) => {
        h += muCardHTML({
          key: sp + ':' + cShort + ':' + (a+1) + 'v' + (b+1),
          sp, hi: t[a], lo: t[b],
          roundLabel: cShort + ' WILD CARD · PROJECTED',
          nextRoundText: nextDesc,
          showStreak: true,
        });
      });
    } else {
      for (let i = 0; i + 1 < Math.min(8, t.length); i += 2) {
        h += muCardHTML({
          key: sp + ':' + cShort + ':' + (i+1) + 'v' + (i+2),
          sp, hi: t[i], lo: t[i+1],
          roundLabel: cShort + ' PLAYOFF MATCHUP',
          nextRoundText: nextDesc,
          showStreak: !isFootball,
        });
      }
    }
    blocks.push(h + '</div>');
  }
  return blocks.join('');
}
async function muLoadH2H(cfg) {
  const { sp, hi, lo } = cfg;
  const k = muH2HKey(sp, hi, lo);
  const existing = muH2HCache.get(k);
  if (existing && (existing.state === 'ok' || existing.state === 'none' || existing.state === 'loading')) return existing;
  muH2HCache.set(k, { state: 'loading', last: null, series: '', lastEvent: null });

  const collectFromGames = (list) => {
    const hits = [];
    for (const g of list || []) {
      if (!g || g.state !== 'post' || !g.teams || g.teams.length < 2) continue;
      const hasHi = g.teams.some(x => x.name === hi.abbr || (hi.id && String(x.tid) === String(hi.id)));
      const hasLo = g.teams.some(x => x.name === lo.abbr || (lo.id && String(x.tid) === String(lo.id)));
      if (hasHi && hasLo) hits.push(g);
    }
    return hits;
  };

  let past = [];
  // 1. Check already-cached pinSched first (0 extra calls)
  if (typeof pinSched !== 'undefined') {
    for (const t of [hi, lo]) {
      const ps = t.id ? pinSched.get(sp + ':' + t.id) : null;
      if (ps?.state === 'ok' && ps.games?.length) past.push(...collectFromGames(ps.games));
    }
  }
  // 2. If not found yet, fetch hi team's schedule once (cached by getJSON / muH2HCache)
  if (!past.length && hi.id && SPORTS[sp]?.path) {
    try {
      const data = await cached(API + SPORTS[sp].path + '/teams/' + encodeURIComponent(hi.id) + '/schedule', 30);
      const evs = (data?.events || []).map(ev => {
        const c = (ev.competitions || [])[0] || {};
        const comps = (c.competitors || []).map(x => ({ ...x, score: (x.score && typeof x.score === 'object') ? (x.score.displayValue ?? x.score.value ?? '') : x.score, team: x.team || {} }));
        return { ...ev, competitions: [{ ...c, competitors: comps, status: c.status || ev.status }] };
      });
      const parsed = parse({ events: evs }, sp);
      past.push(...collectFromGames(parsed));
    } catch {}
  }

  // Deduplicate & sort newest first
  const byId = new Map();
  for (const g of past) byId.set(String(g.id), g);
  const sorted = [...byId.values()].sort((a, b) => (b.date?.getTime?.() || 0) - (a.date?.getTime?.() || 0));

  if (!sorted.length) {
    const res = { state: 'none', last: null, series: '', lastEvent: null };
    muH2HCache.set(k, res);
    if (ppOpen && ppViewMode === 'matchups') ppRender();
    return res;
  }

  // Compute season series
  let hiW = 0, loW = 0;
  for (const g of sorted) {
    const tH = g.teams.find(x => x.name === hi.abbr || (hi.id && String(x.tid) === String(hi.id)));
    const tL = g.teams.find(x => x !== tH);
    const sH = parseFloat(tH?.score) || 0, sL = parseFloat(tL?.score) || 0;
    if (sH > sL) hiW++; else if (sL > sH) loW++;
  }
  const series = hiW > loW ? (hi.abbr + ' leads ' + hiW + '–' + loW) : loW > hiW ? (lo.abbr + ' leads ' + loW + '–' + hiW) : ('Series tied ' + hiW + '–' + loW);

  const g = sorted[0];
  const tH = g.teams.find(x => x.name === hi.abbr || (hi.id && String(x.tid) === String(hi.id))) || g.teams[1];
  const tL = g.teams.find(x => x !== tH) || g.teams[0];
  const sH = parseFloat(tH.score) || 0, sL = parseFloat(tL.score) || 0;
  const winT = sH >= sL ? tH : tL, losT = sH >= sL ? tL : tH;
  const dateStr = g.date && !isNaN(g.date) ? g.date.toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
  const short = winT.name + ' ' + winT.score + '–' + losT.score + (dateStr ? ' (' + dateStr + ')' : '');
  const venue = g.venue || '';
  const leadTxt = (g.leaders || []).flat().slice(0, 2).map(l => l.who + ' ' + l.val + ' ' + l.cat).join(' · ');

  const res = {
    state: 'ok',
    series,
    lastEvent: g,
    last: {
      eventId: String(g.id),
      datePill: dateStr ? (dateStr.toUpperCase() + ' · PREVIOUS GAME') : 'PREVIOUS GAME',
      short,
      hiAbbr: tH.name, hiLogo: tH.logo || hi.logo, hiScore: tH.score, hiWin: sH > sL,
      loAbbr: tL.name, loLogo: tL.logo || lo.logo, loScore: tL.score, loWin: sL > sH,
      venue,
      summary: leadTxt || g.headline || '',
    }
  };
  muH2HCache.set(k, res);
  if (ppOpen && ppViewMode === 'matchups') ppRender();
  return res;
}
function muEnsureDialog() {
  let d = $('mu-sheet');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'mu-sheet';
    d.className = 'mu-sheet';
    d.setAttribute('aria-label', 'Playoff Matchup Details');
    document.body.appendChild(d);
    d.addEventListener('close', () => ScrollLock.syncDialogs());
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-mu-close]')) {
        d.close();
        ScrollLock.syncDialogs();
        return;
      }
      const openCurr = e.target.closest('[data-mu-open-game]');
      if (openCurr) {
        const gid = openCurr.dataset.muOpenGame;
        const g = (games || []).find(x => String(x.id) === String(gid));
        d.close();
        ScrollLock.syncDialogs();
        if (g && typeof details === 'function') {
          setTimeout(() => details(g, null), 20);
        }
        return;
      }
      const openLast = e.target.closest('[data-mu-open-last]');
      if (openLast) {
        const key = openLast.dataset.muOpenLast;
        const cachedH2H = muH2HCache.get(key);
        const pastGame = cachedH2H?.lastEvent;
        d.close();
        ScrollLock.syncDialogs();
        if (pastGame && typeof details === 'function') {
          setTimeout(() => details(pastGame, null), 20);
        }
      }
    });
  }
  return d;
}
function muBarPct(a, b) {
  const x = Number(a), y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return [50, 50];
  const min = Math.min(x, y, 0);
  const ax = x - min + 1, ay = y - min + 1;
  const tot = ax + ay || 1;
  return [Math.max(12, Math.min(88, Math.round(ax / tot * 100))), Math.max(12, Math.min(88, Math.round(ay / tot * 100)))];
}
function muStreakScore(s) {
  const m = String(s || '').match(/^([WL])(\d+)/i);
  if (!m) return 0;
  return (m[1].toUpperCase() === 'W' ? 1 : -1) * (+m[2] || 1);
}
function muRenderH2HSection(cfg, h2h) {
  const k = muH2HKey(cfg.sp, cfg.hi, cfg.lo);
  if (!h2h || h2h.state === 'loading') {
    return '<div class="mu-sec-hdr"><span>LAST MEETING</span><span class="mu-prev-pill">CHECKING…</span></div>'
      + '<div class="mu-arch-card loading">Checking head-to-head schedule…</div>';
  }
  if (h2h.state === 'none' || !h2h.last) {
    return '<div class="mu-sec-hdr"><span>LAST MEETING</span><span class="mu-prev-pill">PREVIOUS GAME</span></div>'
      + '<div class="mu-arch-card empty">First meeting this season</div>';
  }
  const L = h2h.last;
  return '<div class="mu-sec-hdr"><span>LAST MEETING</span><span class="mu-prev-pill">' + esc(L.datePill) + '</span></div>'
    + '<button type="button" class="mu-arch-card tap" data-mu-open-last="' + esc(k) + '">'
    +   '<div class="mu-arch-left">'
    +     '<div class="mu-arch-sc">'
    +       (L.hiLogo ? '<img src="' + esc(espnImg(L.hiLogo, 40)) + '" alt="">' : '<span class="mu-arch-ab">' + esc(L.hiAbbr) + '</span>')
    +       '<strong class="' + (L.hiWin ? 'win' : '') + '">' + esc(L.hiScore) + '</strong>'
    +       '<span class="mu-arch-d">–</span>'
    +       '<strong class="' + (L.loWin ? 'win' : '') + '">' + esc(L.loScore) + '</strong>'
    +       (L.loLogo ? '<img src="' + esc(espnImg(L.loLogo, 40)) + '" alt="">' : '<span class="mu-arch-ab">' + esc(L.loAbbr) + '</span>')
    +     '</div>'
    +     (L.venue ? '<div class="mu-arch-meta">' + esc(L.venue) + '</div>' : '')
    +     (L.summary ? '<div class="mu-arch-sum">' + esc(L.summary) + '</div>' : '')
    +   '</div>'
    +   '<span class="mu-arch-cta">View full<br>game stats ›</span>'
    + '</button>'
    + (h2h.series ? '<div class="mu-series-row"><span>Season series</span><strong>' + esc(h2h.series) + '</strong></div>' : '');
}
function openMatchupSheet(key) {
  const cfg = muRegistry.get(key);
  if (!cfg) return;
  const { sp, hi, lo, roundLabel, nextRoundText } = cfg;
  const d = muEnsureDialog();
  const cA = muTeamColor(hi, sp, '#2563eb');
  const cB = muTeamColor(lo, sp, '#ea580c');
  const favA = isFav(hi.abbr), favB = isFav(lo.abbr);
  const g = muFindSlateGame(hi, lo);

  let statusPill = 'Projected Matchup';
  if (g?.state === 'in') statusPill = '● LIVE · ' + (g.detail || 'In Progress');
  else if (g?.state === 'post') statusPill = 'Final · ' + g.teams[0].name + ' ' + g.teams[0].score + '–' + g.teams[1].score + ' ' + g.teams[1].name;
  else if (g?.state === 'pre') {
    const when = g.date ? g.date.toLocaleDateString([], { weekday: 'short' }) + ' ' + g.date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '';
    statusPill = 'Scheduled' + (when ? ' · ' + when : '') + (g.net ? ' · ' + g.net : '');
  }

  // Tale of the Tape: Record, Home / Road, Streak, Point/Goal/Run Diff (NO Clinch/Seed row!)
  const diffLabel = sp === 'nhl' ? 'GOAL DIFF' : sp === 'mlb' ? 'RUN DIFF' : 'POINT DIFF';
  const [rPa, rPb] = muBarPct(hi.w || 0, lo.w || 0);
  const hiHomeW = parseInt(String(hi.home || '').split('-')[0], 10) || 0;
  const loRoadW = parseInt(String(lo.road || '').split('-')[0], 10) || 0;
  const [hPa, hPb] = muBarPct(hiHomeW, loRoadW);
  const [sPa, sPb] = muBarPct(muStreakScore(hi.streak), muStreakScore(lo.streak));
  const [dPa, dPb] = muBarPct(hi.diffNum ?? 0, lo.diffNum ?? 0);

  const tapeRow = (leftVal, label, rightVal, pA, pB) =>
    '<div class="mu-tape-row">'
    + '<div class="mu-tape-top"><span class="mu-tv l">' + esc(leftVal || '—') + '</span><span class="mu-tl">' + esc(label) + '</span><span class="mu-tv r">' + esc(rightVal || '—') + '</span></div>'
    + '<div class="mu-tape-bars"><span class="mu-tb l"><i style="width:' + pA + '%;background:' + cA + '"></i></span><span class="mu-tb r"><i style="width:' + pB + '%;background:' + cB + '"></i></span></div>'
    + '</div>';

  const h2hKey = muH2HKey(sp, hi, lo);
  const curH2H = muH2HCache.get(h2hKey) || null;

  d.innerHTML =
    '<div class="mu-grab" aria-hidden="true"></div>'
    + '<div class="mu-hdr"><span>MATCHUP</span><button type="button" class="dp-x" data-mu-close aria-label="Close matchup">✕</button></div>'
    + '<div class="mu-body">'
    +   '<div class="mu-hero" style="--ca:' + cA + ';--cb:' + cB + '">'
    +     '<div class="mu-round-pill">' + esc(roundLabel) + '</div>'
    +     '<div class="mu-hero-teams">'
    +       '<div class="mu-ht">' + muLogoHTML(hi, cA, 'mu-badge lg') + '<div class="mu-ht-nm"><span class="mu-sd">' + (hi.seed ? '#' + hi.seed : '') + '</span><strong>' + esc(hi.abbr) + '</strong>' + (favA ? '<span class="mu-star">★</span>' : '') + '</div>' + (hi.rec ? '<div class="mu-ht-rec">(' + esc(hi.rec) + ')</div>' : '') + '</div>'
    +       '<span class="mu-hero-vs">VS</span>'
    +       '<div class="mu-ht">' + muLogoHTML(lo, cB, 'mu-badge lg') + '<div class="mu-ht-nm">' + (favB ? '<span class="mu-star">★</span>' : '') + '<strong>' + esc(lo.abbr) + '</strong><span class="mu-sd">' + (lo.seed ? '#' + lo.seed : '') + '</span></div>' + (lo.rec ? '<div class="mu-ht-rec">(' + esc(lo.rec) + ')</div>' : '') + '</div>'
    +     '</div>'
    +     '<div class="mu-status-pill' + (g?.state === 'in' ? ' live' : '') + '">' + esc(statusPill) + '</div>'
    +   '</div>'
    +   '<div class="mu-sec-hdr"><span>TALE OF THE TAPE</span><small>From standings</small></div>'
    +   '<div class="mu-tape">'
    +     tapeRow(hi.rec || '—', 'RECORD', lo.rec || '—', rPa, rPb)
    +     tapeRow(hi.home ? hi.home + ' Home' : '—', 'HOME / ROAD', lo.road ? lo.road + ' Away' : '—', hPa, hPb)
    +     tapeRow(hi.streak || '—', 'STREAK', lo.streak || '—', sPa, sPb)
    +     tapeRow(hi.diff || '—', diffLabel, lo.diff || '—', dPa, dPb)
    +   '</div>'
    +   '<div id="mu-h2h-slot">' + muRenderH2HSection(cfg, curH2H) + '</div>'
    +   '<div class="mu-next-strip"><span class="mu-next-k">NEXT ROUND</span><span class="mu-next-v">' + esc(nextRoundText || 'Playoff bracket advances') + '</span></div>'
    +   (g ? '<button type="button" class="mu-cta" data-mu-open-game="' + esc(g.id) + '">Open Game Details →</button>'
         : '<div class="mu-cta disabled">Game not scheduled yet</div>')
    + '</div>';

  if (!d.open) d.showModal();
  ScrollLock.syncDialogs();

  if (!curH2H || curH2H.state === 'loading') {
    muLoadH2H(cfg).then(res => {
      const slot = $('mu-h2h-slot');
      if (d.open && slot) slot.innerHTML = muRenderH2HSection(cfg, res);
    });
  }
}
document.addEventListener('click', e => {
  const mu = e.target && e.target.closest && e.target.closest('[data-mu-open]');
  if (!mu) return;
  e.preventDefault();
  e.stopPropagation();
  try { triggerHaptic('tap'); } catch {}
  openMatchupSheet(mu.dataset.muOpen);
});
function ppFavStripHTML(sp) {
  const f = favs[sp] || [];
  if (!f.length) return '';
  const st = stNow(sp);
  if (!st || !st.confs) return '';
  const hits = [];
  for (const c of st.confs) {
    for (const t of c.teams || []) {
      if (f.includes(t.abbr)) {
        const sk = t.streak ? '<span class="pp-streak ' + (/^W/i.test(t.streak) ? 'w' : 'l') + '">' + (/^W[3-9]/i.test(t.streak) ? '🔥 ' : '') + esc(t.streak) + '</span>' : '';
        hits.push('<span>★ #' + (t.seed || '—') + ' ' + esc(t.abbr) + ' (' + esc(t.rec) + ')' + sk + ppLivePillFor(t.abbr) + '</span>');
      }
    }
  }
  return hits.length ? '<div class="pp-fav-strip">' + hits.join(' · ') + '</div>' : '';
}
const PP_WINDOW = { // [startMonth, startDay, endMonth, endDay] (windows may wrap the new year)
  nfl: [11, 10, 2, 20],
  cfb: [10, 15, 1, 31],
  nba: [2, 15, 6, 30],
  nhl: [2, 15, 6, 30],
  mlb: [8, 1, 11, 10],
};
const PP_POST_RE = {
  nfl: /nfl playoffs?|wild card|divisional (round|playoff)|afc championship|nfc championship|super bowl/i,
  cfb: /college football playoff/i,
  nba: /nba playoffs?|play-in tournament|eastern conference (first round|semifinals|finals)|western conference (first round|semifinals|finals)|nba finals/i,
  nhl: /nhl playoffs?|stanley cup playoffs?|stanley cup final/i,
  mlb: /wild card series|division series|league championship|world series/i,
};
function ppInDateWindow(w, d) {
  if (!w) return false;
  const cur = (d.getMonth() + 1) * 100 + d.getDate();
  const a = w[0] * 100 + w[1], b = w[2] * 100 + w[3];
  return a <= b ? (cur >= a && cur <= b) : (cur >= a || cur <= b);
}
function ppHasPostseasonGames(sp) {
  const re = PP_POST_RE[sp];
  if (!re || typeof sport === 'undefined' || sport !== sp) return false; // `games` holds the current sport's slate
  return (games || []).some(g => re.test((Array.isArray(g.notes) ? g.notes : []).map(n => (n && (n.headline || n.text)) || (typeof n === 'string' ? n : '')).join(' ') + ' ' + (g.event || '')));
}
function isInPlayoffWindow(sp, now) {
  if (!PP_WINDOW[sp]) return false;
  return ppInDateWindow(PP_WINDOW[sp], now || new Date()) || ppHasPostseasonGames(sp);
}
function ppBracketAvailable(sp) {
  return !!FEATURES.playoffOverhaul && isInPlayoffWindow(sp);
}
let ppStConfIdx = 0;
let ppStConfSport = '';
function ppStandingsConfSegHTML(sp) {
  const st = stNow(sp);
  const confs = st?.confs || [];
  if (confs.length < 2) return '';
  if (ppStConfSport !== sp) { ppStConfSport = sp; ppStConfIdx = 0; }
  if (ppStConfIdx >= confs.length) ppStConfIdx = 0;
  return '<div class="eb-conf-seg" role="tablist" aria-label="Conference">' + confs.map((x, i) => '<button type="button" role="tab" data-pp-st-conf="' + i + '" class="' + (i === ppStConfIdx ? 'on' : '') + '" aria-selected="' + (i === ppStConfIdx) + '">' + esc(confShort(x)) + '</button>').join('') + '</div>';
}
function ppRender(){
  const el=$('playoff'); if(!el) return;
  const panel=$('pp-panel');
  if(!ST_PATH[sport]&&sport!=='cfb'){el.hidden=true;el.innerHTML='';if(panel){panel.hidden=true;panel.innerHTML='';}ScrollLock.syncDialogs();return;}
  el.hidden=false; document.body.classList.remove('no-ticker');
  const mode=isInPlayoffWindow(sport)?ppMode(sport):'standings';
  const bracketOK=ppBracketAvailable(sport);
  if(!bracketOK && ppViewMode!=='seeds') ppViewMode='seeds';
  const lbl=mode==='playoff'?'🏆 Playoff Picture':'📊 Standings';
  el.dataset.mode=mode;
  el.classList.toggle('pp-standings',mode==='standings');
  el.innerHTML='<button class="pp-bar" data-pp-toggle aria-expanded="'+ppOpen+'" aria-controls="pp-panel"><span class="pp-lbl">'+lbl+'</span><span class="pp-car">▾</span></button>';
  if(panel){
    if(ppOpen){
      const hdr = bracketOK
        ? '<div class="pp-hdr-bar"><div class="pp-mode-seg"><button type="button" data-pp-mode="seeds" class="' + (ppViewMode==='seeds'?'on':'') + '">Seeds</button><button type="button" data-pp-mode="matchups" class="' + (ppViewMode==='matchups'?'on':'') + '">Matchups</button></div></div>' + ppFavStripHTML(sport)
        : (!bracketOK && ppStandingsConfSegHTML(sport) ? '<div class="pp-hdr-bar pp-hdr-standings">' + ppStandingsConfSegHTML(sport) + '</div>' : '');
      const content = (bracketOK && ppViewMode === 'matchups') ? ppMatchupsHTML(sport) : (!isInPlayoffWindow(sport) ? standingsHTML(sport) : ppHTML(sport));
      panel.innerHTML='<div class="pp-body">'+hdr+(mode==='standings'?'<div class="pp-note pp-early">Playoffs not close yet</div>':'')+content+'</div>';
      panel.hidden=false; document.body.classList.remove('no-ticker');
    } else { panel.innerHTML=''; panel.hidden=true; }
  }
  try{ if(typeof window.__onAfterPpRender==='function') window.__onAfterPpRender(); }catch{}
  ScrollLock.syncDialogs();
}
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-pp-mode]');
  if (!b) return;
  e.preventDefault();
  const m = b.dataset.ppMode === 'matchups' ? 'matchups' : 'seeds';
  if (m === 'matchups' && !ppBracketAvailable(sport)) return;
  if (m === ppViewMode) return;
  ppViewMode = m;
  ppRender();
});
function ppToggle(){
  ppOpen=!ppOpen; ppRender();
  if(ppOpen){const sp=sport;ensureStandings(sp).then(()=>{if(sport===sp&&ppOpen)ppRender()});}
}
function nhlPuckLine(odds,list){
  const ps=odds.pointSpread||{};
  const ab=k=>{const x=list.find(c=>c.homeAway===k);return x?.team?.abbreviation||''};
  for(const k of ['home','away']){
    const v=parseFloat(ps[k]?.close?.line);
    if(Number.isFinite(v)&&v<0&&ab(k)) return `${ab(k)} ${v}`;
  }
  const d=String(odds.details||'');
  return /[+-]1\.5\b/.test(d)?d:'';
}
function parse(data,sp=sport){
  return (data.events||[]).flatMap(ev=>(ev.competitions||[]).map((c,ufIdx)=>{
    const list=c.competitors||[];
    if(list.length<2)return null;
    const status=c.status||ev.status||{},odds=c.odds?.[0]||{};
    const side=(x,key)=>{
      const who=x.team||x.athlete||{};
      return {name:who.abbreviation||who.shortName||who.displayName||'TBD',
        nick:who.shortDisplayName||who.displayName||'',loc:who.location||'',logo:who.logo||who.flag?.href||'',
        score:x.score??'',winner:!!x.winner,hits:x.hits!=null?+x.hits:null,
        record:x.records?.[0]?.summary||'',
        periods:(x.linescores||[]).map(l=>l.displayValue??l.value),
        full:who.displayName||who.shortName||'',
        ml:odds.moneyline?.[key]?.close?.odds??odds[key+'TeamOdds']?.moneyLine??odds.moneyline?.[key]?.odds??'',
        color:who.color?('#'+who.color):null,alt:who.alternateColor?('#'+who.alternateColor):null,tid:String(who.id||(x.athlete?x.id:'')||''),rank:x.curatedRank?.current||0,home:recOf(x,'home'),road:recOf(x,'road'),sl:slOf(x,status.type?.state||'pre',sp)};
    };
    // UFC: competitors have no homeAway; ESPN order 1 = red corner (first-billed, e.g. "Rodriguez vs. Garcia"), order 2 = blue corner
    const ordd=sp==='ufc'&&list.every(x=>x.order!=null)?[...list].sort((a,b)=>a.order-b.order):null;
    const away=ordd?ordd[0]:(list.find(x=>x.homeAway==='away')||list[0]);
    const home=ordd?ordd[1]:(list.find(x=>x.homeAway==='home')||list[1]);
    const sit=(()=>{const s=c.situation;if(!s)return null;const p=s.lastPlay?.probability;const aTO=Number.isFinite(+s.awayTimeouts)?+s.awayTimeouts:(Number.isFinite(+away?.timeouts)?+away.timeouts:null);const hTO=Number.isFinite(+s.homeTimeouts)?+s.homeTimeouts:(Number.isFinite(+home?.timeouts)?+home.timeouts:null);return {dd:s.shortDownDistanceText||s.downDistanceText||'',possId:s.possession?String(s.possession):'',rz:!!s.isRedZone,yl:s.yardLine,down:Number.isFinite(+s.down)?+s.down:null,dist:Number.isFinite(+s.distance)?+s.distance:null,posTxt:s.possessionText||'',ddLong:s.downDistanceText||'',wpA:p?.awayWinPercentage,wpH:p?.homeWinPercentage,play:s.lastPlay?.text||'',playType:s.lastPlay?.type?.text||'',scoring:!!s.lastPlay?.scoringPlay,awayTO:aTO,homeTO:hTO,balls:s.balls,strikes:s.strikes,outs:s.outs,on1:!!s.onFirst,on2:!!s.onSecond,on3:!!s.onThird,pp:!!(s.isPowerPlay||s.powerPlay),ppId:s.powerPlayTeam?.id?String(s.powerPlayTeam.id):(s.powerPlayTeamId?String(s.powerPlayTeamId):''),ppClock:s.powerPlayClock||''};})();
    return {id:c.id||ev.id,date:new Date(c.date||ev.date),sit,
      state:status.type?.state||'pre',detail:status.type?.shortDetail||'',
      stName:status.type?.name||'',stDesc:status.type?.description||'',stDetail:status.type?.detail||'',
      teams:[side(away,'away'),side(home,'home')],
      spread:sp==='nhl'?nhlPuckLine(odds,list):odds.details||'',od:{d:odds.details||'',sp:odds.spread,fa:odds.awayTeamOdds?.favorite,fh:odds.homeTeamOdds?.favorite},total:odds.overUnder||'',
      lm:{ao:odds.pointSpread?.away?.open?.line,ac:odds.pointSpread?.away?.close?.line,ho:odds.pointSpread?.home?.open?.line,hc:odds.pointSpread?.home?.close?.line,to:odds.total?.over?.open?.line,tc:odds.total?.over?.close?.line},
      venue:c.venue?.fullName||'',city:c.venue?.address?.city||'',st:c.venue?.address?.state||'',indoor:!!c.venue?.indoor,
      event:ev.name||ev.shortName||'',notes:c.notes||'',weight:c.type?.abbreviation||c.weightClass||c.notes||'',
      tv:tvNames(c),
      tvRaw:tvRawNames(c),
      headline:(c.headlines?.[0]?.shortLinkText||c.headlines?.[0]?.description||'').trim(),
      series:c.series?.summary||'',
      confComp:!!c.conferenceCompetition,
      neutral:!!c.neutralSite,
      attendance:c.attendance?+c.attendance:0,
      probables:[away,home].map(x=>{const p=(x.probables||[])[0];return p?{name:p.athlete?.shortName||p.athlete?.displayName||'',stat:p.statistics?.[0]?.displayValue||p.record||''}:null;}),
      teamStats:[away,home].map(x=>Object.fromEntries((x.statistics||[]).map(st=>[st.name||st.abbreviation,st.displayValue]))),
      timeValid: !(c.timeValid===false || /\bTBD\b/i.test(String(status.type?.detail||'')+' '+String(status.type?.shortDetail||''))),
      leaders:[away,home].map((x,ti)=>(x.leaders||[]).slice(0,3).map(ld=>{const tm=ti===0?(away.team||{}):(home.team||{});const raw=String(tm.color||'').replace(/^#/,'');return {cat:ld.shortDisplayName||ld.name||'',val:ld.leaders?.[0]?.displayValue||'',who:ld.leaders?.[0]?.athlete?.shortName||ld.leaders?.[0]?.athlete?.displayName||'',team:tm.abbreviation||'',logo:tm.logo||'',color:/^[0-9a-f]{6}$/i.test(raw)?('#'+raw):''};}).filter(z=>z.who&&z.val)),
      link:ev.links?.[0]?.href||'',eventId:ev.id||'',ufIdx,cardSeg:String((c.cardSegment&&(c.cardSegment.description||c.cardSegment.name||c.cardSegment.type))||c.segment||''),rounds:c.format?.regulation?.periods||0,period:status.period||0,clock:status.displayClock||'',fightDetails:(c.details||[]).map(d=>d.type?.text||''),links:[...(ev.links||[]),...(c.links||[])].map(l=>({rel:l.rel||[],href:l.href||''})),eventLinks:(ev.links||[]).map(l=>({rel:l.rel||[],href:l.href||''}))};
  }).filter(Boolean));
}
