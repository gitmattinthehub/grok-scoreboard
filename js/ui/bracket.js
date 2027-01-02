'use strict';
// LK-SPLIT v2.12.0: js/ui/bracket.js (bracket)

// === bracket ===
let ebConfIdx = 0;
let ebConfSport = '';
function ebShort(c, sp) {
  const n = String(c?.name || '');
  if (/american league/i.test(n)) return 'AL';
  if (/national league/i.test(n)) return 'NL';
  return confShort(c);
}
function ebCol(t, sp, fb) { return muTeamColor(t, sp, fb); }
function ebLogo(t, sp, cls) {
  const col = ebCol(t, sp, '#334155');
  return muLogoHTML(t || { abbr: 'TBD' }, col, 'eb-lg ' + (cls || ''));
}
function ebRgba(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return 'rgba(71,85,105,' + a + ')';
  const n = parseInt(m[1], 16);
  return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
}
function ebLift(hex) { // keep very dark team colors visible as accents
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
  if (!m) return '#64748b';
  const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  if (L >= 0.22) return '#' + m[1];
  const k = 0.45;
  const f = v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0');
  return '#' + f(r) + f(g) + f(b);
}
function ebGameBits(sp, hi, lo) {
  const g = muFindSlateGame(hi, lo);
  const sc = t => { const x = g.teams.find(y => y.name === t.abbr || (t.id && String(y.tid) === String(t.id))); return x ? x.score : ''; };
  if (g && g.state === 'in') return { g, live: true, hiSc: sc(hi), loSc: sc(lo), foot: '● LIVE' + (g.detail ? ' · ' + g.detail : '') };
  if (g && g.state === 'post') return { g, post: true, hiSc: sc(hi), loSc: sc(lo), foot: 'FINAL' };
  if (g && g.state === 'pre') {
    const when = g.date ? g.date.toLocaleDateString([], { weekday: 'short' }) + ' ' + g.date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Scheduled';
    return { g, foot: when };
  }
  return { g: null, foot: 'Projected' };
}
function ebTeamRow(t, sp, o) {
  o = o || {};
  if (!t) return '<div class="eb-tr tbd"><span class="eb-sd"></span><span class="eb-lg empty"></span><span class="eb-ab">TBD</span></div>';
  const col = ebLift(ebCol(t, sp, '#64748b'));
  const fav = isFav(t.abbr);
  const right = o.score != null && o.score !== ''
    ? '<span class="eb-sc' + (o.dim ? ' dim' : '') + '">' + esc(o.score) + '</span>'
    : (o.bye ? '<span class="eb-bye-tag">BYE</span>' : (t.rec ? '<span class="eb-rec">' + esc(t.rec) + '</span>' : ''));
  return '<div class="eb-tr" style="--tc:' + col + '">'
    + '<span class="eb-sd' + (o.gold ? ' gold' : '') + '">' + (t.seed ? '#' + esc(t.seed) : '') + '</span>'
    + ebLogo(t, sp)
    + '<span class="eb-ab">' + esc(t.abbr) + (fav ? '<i class="eb-star">★</i>' : '') + '</span>'
    + right + '</div>';
}
function ebPod(cfg, o) {
  o = o || {};
  const { sp, hi, lo, key } = cfg;
  muRegistry.set(key, cfg);
  const cA = ebLift(ebCol(hi, sp, '#2563eb'));
  const cB = lo ? ebLift(ebCol(lo, sp, '#ea580c')) : cA;
  const bits = lo ? ebGameBits(sp, hi, lo) : { foot: o.foot || '' };
  const fav = isFav(hi?.abbr) || (lo && isFav(lo.abbr));
  let rows;
  if (o.bye) {
    rows = ebTeamRow(hi, sp, { bye: true, gold: true })
      + '<div class="eb-tr tbd"><span class="eb-sd"></span><span class="eb-tbd-lbl">' + esc(o.tbdLabel || 'Lowest Seed') + '</span></div>';
  } else {
    const showSc = bits.live || bits.post;
    const hiDim = showSc && parseFloat(bits.hiSc) < parseFloat(bits.loSc);
    const loDim = showSc && parseFloat(bits.loSc) < parseFloat(bits.hiSc);
    rows = ebTeamRow(hi, sp, showSc ? { score: bits.hiSc, dim: hiDim } : {})
      + ebTeamRow(lo, sp, showSc ? { score: bits.loSc, dim: loDim } : {});
  }
  const foot = o.foot != null ? o.foot : bits.foot;
  return '<button type="button" class="eb-pod' + (bits.live ? ' live' : '') + (o.bye ? ' bye' : '') + (fav ? ' fav' : '') + (o.slot ? ' slot' : '') + '" data-mu-open="' + esc(key) + '"'
    + ' style="--pa:' + ebRgba(cA, o.bye ? .34 : .30) + ';--pb:' + ebRgba(cB, .26) + ';--ba:' + ebRgba(cA, .62) + ';--bb:' + ebRgba(cB, .55) + '">'
    + rows
    + '<span class="eb-foot"><span class="' + (bits.live ? 'lv' : '') + '">' + esc(foot || '') + '</span><span class="ch" aria-hidden="true">›</span></span>'
    + '</button>';
}
function ebSlotPod(label1, label2, foot) {
  return '<div class="eb-pod slot" aria-hidden="false">'
    + '<div class="eb-tr tbd"><span class="eb-tbd-lbl">' + esc(label1) + '</span><span class="eb-tbd-v">TBD</span></div>'
    + '<div class="eb-tr tbd"><span class="eb-tbd-lbl">' + esc(label2) + '</span><span class="eb-tbd-v">TBD</span></div>'
    + '<span class="eb-foot"><span>' + esc(foot) + '</span></span></div>';
}
function ebTreeHTML(leftHTML, rightHTML, nLeft, nRight, links) {
  return '<div class="eb-tree' + (nLeft >= 4 ? ' four' : '') + '" data-nl="' + nLeft + '" data-nr="' + nRight + '" data-links="' + esc(JSON.stringify(links)) + '">'
    + '<div class="eb-col eb-left">' + leftHTML + '</div>'
    + '<svg class="eb-conn" aria-hidden="true"></svg>'
    + '<div class="eb-col eb-right">' + rightHTML + '</div>'
    + '</div>';
}
function ebDrawConnectors() {
  document.querySelectorAll('.eb-tree').forEach(tree => {
    const svg = tree.querySelector('.eb-conn');
    if (!svg) return;
    const tb = tree.getBoundingClientRect();
    if (!tb.width) return;
    const L = [...tree.querySelectorAll('.eb-left > *')].map(e => { const r = e.getBoundingClientRect(); return { y: r.top + r.height / 2 - tb.top, live: e.classList.contains('live') }; });
    const R = [...tree.querySelectorAll('.eb-right > *')].map(e => { const r = e.getBoundingClientRect(); return { y: r.top + r.height / 2 - tb.top, bye: e.classList.contains('bye') }; });
    let links = [];
    try { links = JSON.parse(tree.dataset.links || '[]'); } catch {}
    const w = svg.getBoundingClientRect().width || 18;
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + tb.height);
    svg.setAttribute('width', w); svg.setAttribute('height', tb.height);
    let out = '';
    const groups = new Map();
    for (const [li, ri] of links) { if (!L[li] || !R[ri]) continue; if (!groups.has(ri)) groups.set(ri, []); groups.get(ri).push(li); }
    for (const [ri, lis] of groups) {
      const r = R[ri];
      const col = r.bye ? 'rgba(251,191,36,.62)' : 'rgba(148,163,184,.55)';
      const xm = w * 0.5;
      if (lis.length === 1) {
        const a = L[lis[0]];
        out += '<path d="M0 ' + a.y.toFixed(1) + ' H' + xm.toFixed(1) + ' V' + r.y.toFixed(1) + ' H' + w + '" fill="none" stroke="' + (a.live ? 'rgba(244,63,94,.7)' : col) + '" stroke-width="1.6"/>';
      } else {
        const ys = lis.map(i => L[i].y);
        const y0 = Math.min(...ys), y1 = Math.max(...ys);
        for (const i of lis) out += '<path d="M0 ' + L[i].y.toFixed(1) + ' H' + xm.toFixed(1) + '" fill="none" stroke="' + (L[i].live ? 'rgba(244,63,94,.7)' : col) + '" stroke-width="1.6"/>';
        out += '<path d="M' + xm.toFixed(1) + ' ' + y0.toFixed(1) + ' V' + y1.toFixed(1) + '" fill="none" stroke="' + col + '" stroke-width="1.6"/>';
        out += '<path d="M' + xm.toFixed(1) + ' ' + r.y.toFixed(1) + ' H' + w + '" fill="none" stroke="' + col + '" stroke-width="1.6"/>';
      }
      out += '<circle cx="' + (w - 1.5).toFixed(1) + '" cy="' + r.y.toFixed(1) + '" r="2.2" fill="' + (r.bye ? '#fbbf24' : '#94a3b8') + '"/>';
    }
    svg.innerHTML = out;
  });
}
function ebSecHdr(title, accent, sub) {
  return '<div class="eb-sec-hdr"><div class="eb-sec-title" style="--accent:' + accent + '"><i class="eb-sec-bar"></i>' + esc(title) + '</div>'
    + (sub ? '<span class="eb-sec-sub">' + esc(sub) + '</span>' : '') + '</div>';
}
function ebLastMeetingsHTML(sp, pairs) {
  if (!pairs.length) return '';
  const cards = pairs.map(cfg => {
    const k = muH2HKey(sp, cfg.hi, cfg.lo);
    const c = muH2HCache.get(k);
    const logos = '<span class="eb-lm-lg">' + ebLogo(cfg.hi, sp) + ebLogo(cfg.lo, sp) + '</span>';
    const pair = '#' + (cfg.hi.seed || '') + ' ' + esc(cfg.hi.abbr) + ' vs #' + (cfg.lo.seed || '') + ' ' + esc(cfg.lo.abbr);
    if (c && c.state === 'ok' && c.last) {
      const L = c.last;
      const date = (L.datePill || '').replace(/\s*·\s*PREVIOUS GAME/i, '') || 'PREV';
      const aWin = parseFloat(L.hiScore) > parseFloat(L.loScore), bWin = parseFloat(L.loScore) > parseFloat(L.hiScore);
      const meta = [L.venue || '', c.series || ''].filter(Boolean).join(' · ');
      return '<div class="eb-lm-card" style="--pa:' + ebRgba(ebLift(ebCol(cfg.hi, sp, '#2563eb')), .22) + ';--pb:' + ebRgba(ebLift(ebCol(cfg.lo, sp, '#ea580c')), .18) + '">'
        + logos
        + '<div class="eb-lm-main"><div class="eb-lm-top"><span class="eb-date">' + esc(date) + '</span>'
        + '<span class="eb-lm-sc"><span class="' + (aWin ? '' : 'dim') + '">' + esc(L.hiAbbr) + ' ' + esc(L.hiScore) + '</span> <span class="dim">–</span> <span class="' + (bWin ? '' : 'dim') + '">' + esc(L.loScore) + ' ' + esc(L.loAbbr) + '</span></span></div>'
        + '<div class="eb-lm-meta">' + esc(meta || pair) + '</div></div>'
        + '<button type="button" class="eb-lm-btn" data-eb-box="' + esc(k) + '">Box ›</button></div>';
    }
    const msg = !c || c.state === 'loading' ? 'Checking previous meeting…' : 'First meeting this season';
    return '<div class="eb-lm-card" style="--pa:' + ebRgba(ebLift(ebCol(cfg.hi, sp, '#2563eb')), .22) + ';--pb:' + ebRgba(ebLift(ebCol(cfg.lo, sp, '#ea580c')), .18) + '">'
      + logos + '<div class="eb-lm-main"><div class="eb-lm-top"><span class="eb-date">' + pair + '</span></div><div class="eb-lm-meta">' + msg + '</div></div>'
      + '<button type="button" class="eb-lm-btn alt" data-mu-open="' + esc(cfg.key) + '">Tale ›</button></div>';
  }).join('');
  return '<div class="eb-div"></div><section class="eb-sec">' + ebSecHdr('Last Meetings', '#3b82f6', 'Previous matchups') + '<div class="eb-lm-stack">' + cards + '</div></section>';
}
function ebHuntHTML(sp, c, cShort) {
  const t = c.teams || [];
  let cut, from;
  if (sp === 'nfl') { cut = 7; from = 7; }
  else if (sp === 'nba') { cut = 10; from = 10; }
  else if (sp === 'mlb') { cut = 6; from = 6; }
  else { cut = 8; from = 8; }
  const rows = t.slice(from, from + 3);
  if (!rows.length) return '';
  const cutTeam = t[cut - 1];
  const val = x => sp === 'nhl' ? (x.pts ?? null) : (x.w ?? 0) + ((x.t ?? 0) / 2);
  const html = rows.map((x, i) => {
    const seed = x.seed || (from + i + 1);
    let pill, cls = '';
    if (isElim(x)) { pill = 'ELIM'; cls = ' out'; }
    else {
      let gb = x.gb && x.gb !== '-' ? x.gb : '';
      if (!gb && cutTeam) {
        const d = val(cutTeam) - val(x);
        if (Number.isFinite(d) && d >= 0) gb = (Math.round(d * 2) / 2) + '';
      }
      pill = gb ? gb + (sp === 'nhl' ? ' PTS' : ' GB') : 'IN HUNT';
    }
    return '<div class="eb-bub-row" style="--tc:' + ebLift(ebCol(x, sp, '#64748b')) + '"><span class="eb-bub-sd">#' + esc(seed) + '</span>'
      + '<span class="eb-bub-tm">' + ebLogo(x, sp) + '<b>' + esc(x.name || x.abbr) + '</b>' + (isFav(x.abbr) ? '<i class="eb-star">★</i>' : '') + '</span>'
      + '<span class="eb-bub-rec">' + esc(x.rec || '') + '</span><span class="eb-bub-tag' + cls + '">' + esc(pill) + '</span></div>';
  }).join('');
  const chase = sp === 'nba' ? '#' + cut : '#' + cut;
  return '<div class="eb-div"></div><section class="eb-sec">' + ebSecHdr('In The Hunt', '#2dd4bf', (cutTeam ? 'Chasing ' + chase + ' ' + cutTeam.abbr : cShort)) + '<div class="eb-bub">' + html + '</div></section>';
}
function ebLeadersHTML(sp, c, cShort) {
  const t = (c.teams || []).filter(x => x.diffNum != null);
  if (!t.length) return '';
  const top = [...t].sort((a, b) => b.diffNum - a.diffNum).slice(0, 3);
  const bestStreak = Math.max(...top.map(x => muStreakScore(x.streak)));
  const label = sp === 'nhl' ? 'Goal Diff' : sp === 'mlb' ? 'Run Diff' : 'Point Diff';
  const tiles = top.map((x, i) => {
    const col = ebLift(ebCol(x, sp, '#22c55e'));
    const sk = x.streak || '';
    const hot = sk && muStreakScore(sk) === bestStreak && bestStreak >= 3;
    const sub = (hot ? 'Hottest · ' : (i === 0 ? 'Best ' : (i + 1) + (i === 1 ? 'nd ' : 'rd ')) + (sp === 'nhl' ? 'GD' : sp === 'mlb' ? 'RD' : 'PD') + (sk ? ' · ' : '')) + sk;
    const dv = x.diff || (x.diffNum > 0 ? '+' + x.diffNum : String(x.diffNum));
    return '<div class="eb-edge" style="--tc:' + col + ';--tg:' + ebRgba(col, .30) + '">'
      + '<div class="eb-edge-top">' + ebLogo(x, sp) + '<span>' + (x.seed ? '#' + esc(x.seed) + ' ' : '') + esc(x.abbr) + '</span></div>'
      + '<div class="eb-edge-val' + (x.diffNum < 0 ? ' neg' : '') + '">' + esc(dv) + '</div>'
      + '<div class="eb-edge-sub">' + esc(sub) + '</div></div>';
  }).join('');
  return '<div class="eb-div"></div><section class="eb-sec">' + ebSecHdr(label + ' & Form', '#4ade80', cShort + ' top 3') + '<div class="eb-edge-grid">' + tiles + '</div></section>';
}
function ebConfBracketHTML(sp, c) {
  const t = c.teams || [];
  const cs = ebShort(c, sp);
  const mk = (a, b, rl, nx, stk) => ({ key: sp + ':' + cs + ':' + (a + 1) + 'v' + (b + 1), sp, hi: t[a], lo: t[b], roundLabel: cs + ' ' + rl, nextRoundText: nx, showStreak: !!stk });
  let left = [], right = '', links = [], pairs = [], l1 = '', l2 = '', champ = cs + ' Championship', extra = '';
  if (sp === 'nfl' && t.length >= 7) {
    l1 = 'Wild Card'; l2 = 'Divisional';
    pairs = [[1, 6], [2, 5], [3, 4]].map(([a, b]) => mk(a, b, 'WILD CARD · PROJECTED', 'Divisional · Re-seeded (highest seeds host)'));
    left = pairs.map(p => ebPod(p));
    const byeCfg = { key: sp + ':' + cs + ':bye1', sp, hi: t[0], lo: null, bye: true, roundLabel: cs + ' DIVISIONAL · #1 BYE', nextRoundText: 'Divisional · hosts lowest remaining seed' };
    muRegistry.set(byeCfg.key, byeCfg);
    const col = ebLift(ebCol(t[0], sp, '#f59e0b'));
    right = '<button type="button" class="eb-pod bye' + (isFav(t[0].abbr) ? ' fav' : '') + '" data-eb-bye="' + esc(byeCfg.key) + '" style="--pa:' + ebRgba(col, .34) + ';--pb:rgba(251,191,36,.16);--ba:rgba(251,191,36,.6);--bb:rgba(251,191,36,.45)">'
      + ebTeamRow(t[0], sp, { bye: true, gold: true })
      + '<div class="eb-tr tbd"><span class="eb-tbd-lbl">Lowest Seed</span><span class="eb-tbd-v">TBD</span></div>'
      + '<span class="eb-foot"><span>#1 Bye · Divisional</span><span class="ch">›</span></span></button>'
      + ebSlotPod('Highest Seed', 'Next Highest', 'Divisional');
    links = [[0, 0], [1, 1], [2, 1]];
  } else if ((sp === 'nba' && t.length >= 8) || (sp === 'nhl' && t.length >= 8)) {
    l1 = 'First Round'; l2 = sp === 'nba' ? 'Conf Semis' : 'Round 2';
    pairs = [[0, 7], [3, 4], [1, 6], [2, 5]].map(([a, b]) => mk(a, b, 'FIRST ROUND · PROJECTED', 'Next round · Bracket advances', true));
    left = pairs.map(p => ebPod(p));
    right = ebSlotPod('#1 side winner', '#4/#5 winner', l2) + ebSlotPod('#2 side winner', '#3/#6 winner', l2);
    links = [[0, 0], [1, 0], [2, 1], [3, 1]];
    if (sp === 'nba' && t.length >= 10) {
      extra = '<div class="eb-pi-lbl">PLAY-IN TOURNAMENT</div><div class="eb-pi">'
        + ebPod(mk(6, 7, 'PLAY-IN · 7 vs 8', 'Winner earns #7 seed · Loser faces 9/10 winner', true))
        + ebPod(mk(8, 9, 'PLAY-IN · ELIMINATION', 'Winner faces 7/8 loser for #8 seed', true)) + '</div>';
    }
  } else if (sp === 'mlb' && t.length >= 6) {
    l1 = 'Wild Card'; l2 = 'Division Series'; champ = cs === 'AL' || cs === 'NL' ? cs + 'CS' : cs + ' Championship';
    pairs = [[2, 5], [3, 4]].map(([a, b]) => mk(a, b, 'WILD CARD · PROJECTED', 'Division Series · Best of 5', true));
    left = pairs.map(p => ebPod(p));
    right = [0, 1].map(i => {
      const col = ebLift(ebCol(t[i], sp, '#f59e0b'));
      return '<div class="eb-pod bye" style="--pa:' + ebRgba(col, .32) + ';--pb:rgba(251,191,36,.14);--ba:rgba(251,191,36,.55);--bb:rgba(251,191,36,.4)">'
        + ebTeamRow(t[i], sp, { bye: true, gold: true })
        + '<div class="eb-tr tbd"><span class="eb-tbd-lbl">Wild Card winner</span><span class="eb-tbd-v">TBD</span></div>'
        + '<span class="eb-foot"><span>LDS Bye</span></span></div>';
    }).join('');
    links = [[0, 0], [1, 1]];
  } else {
    return null;
  }
  const tree = ebTreeHTML(left.join(''), right, left.length, 2, links);
  return {
    pairs,
    html: '<section class="eb-sec eb-brk-sec">' + ebSecHdr(cs + ' Bracket', '#ef4444', 'Projected')
      + '<div class="eb-wrap"><div class="eb-rl"><span>' + esc(l1) + '</span><span></span><span>' + esc(l2) + '</span></div>'
      + tree
      + '<div class="eb-champ"><span>🏆 ' + esc(champ) + '</span><small>' + esc(l2) + ' winners advance</small></div>'
      + extra + '</div></section>'
  };
}
let ebRoundIdx = 0;
let ebRoundSport = '';
function ebRoundDefs(sp, cs) {
  if (sp === 'nfl') return [
    { label: 'Wild Card', re: /wild card/i },
    { label: 'Divisional', re: /divisional/i },
    { label: 'Conf. Champ', re: /conference championship|afc championship|nfc championship/i },
    { label: 'Super Bowl', re: /super bowl/i }];
  if (sp === 'nba') return [
    { label: 'First Round', re: /first round/i },
    { label: 'Conf. Semis', re: /conf(erence)?\.? semi/i },
    { label: 'Conf. Finals', re: /conf(erence)?\.? finals?/i },
    { label: 'NBA Finals', re: /nba finals/i }];
  if (sp === 'nhl') return [
    { label: 'First Round', re: /first round/i },
    { label: 'Round 2', re: /second round|round 2/i },
    { label: 'Conf. Finals', re: /conf(erence)?\.? finals?/i },
    { label: 'Stanley Cup', re: /stanley cup/i }];
  if (sp === 'mlb') return [
    { label: 'Wild Card', re: /wild card/i },
    { label: 'Div. Series', re: /division series/i },
    { label: (cs || '') + 'CS', re: /league championship|alcs|nlcs/i },
    { label: 'World Series', re: /world series/i }];
  return null;
}
function ebNoteText(g) {
  return (Array.isArray(g?.notes) ? g.notes : []).map(n => (n && (n.headline || n.text)) || (typeof n === 'string' ? n : '')).join(' ') + ' ' + (g?.event || '');
}
function ebGameTeam(x) {
  const abbr = x?.name || 'TBD';
  return { abbr, name: x?.nick || abbr, logo: /^TBD$/i.test(abbr) ? '' : (x?.logo || ''), rec: x?.record || '', seed: '', id: String(x?.tid || '') };
}
function ebLaterRoundHTML(sp, c, ri) {
  const cs = ebShort(c, sp);
  const defs = ebRoundDefs(sp, cs);
  const d = defs[ri];
  const neutral = ri === defs.length - 1;
  const ids = new Set((c.teams || []).map(t => String(t.id || '')));
  const abbrs = new Set((c.teams || []).map(t => t.abbr));
  const inConf = x => ids.has(String(x?.tid || '')) || abbrs.has(x?.name);
  const gs = (games || []).filter(g => d.re.test(ebNoteText(g)) && (neutral || (g.teams || []).some(inConf)))
    .sort((a, b) => a.date - b.date);
  let body = '';
  let shown = 0;
  for (const g of gs) {
    const [a, b] = g.teams || [];
    if (!a || !b) continue;
    const hi = ebGameTeam(a), lo = ebGameTeam(b);
    const seedOf = t => { const s = (c.teams || []).find(x => (t.id && String(x.id) === t.id) || x.abbr === t.abbr); return s || t; };
    const H = seedOf(hi), L = seedOf(lo);
    if (/^TBD$/i.test(H.abbr) && /^TBD$/i.test(L.abbr)) {
      const when = g.date ? g.date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '';
      body += '<div class="pp-mu-card pp-mu-tbd"><div class="pp-mu-main">'
        + '<div class="pp-mu-side left"><span class="mu-badge"><span class="mu-mono">TBD</span></span><div class="pp-mu-txt"><div class="pp-mu-nm"><strong>TBD</strong></div></div></div>'
        + '<div class="pp-mu-mid"><span class="mu-vs">VS</span>' + (when ? '<span class="mu-pill sched">' + esc(when) + '</span>' : '') + '</div>'
        + '<div class="pp-mu-side right"><div class="pp-mu-txt r"><div class="pp-mu-nm"><strong>TBD</strong></div></div><span class="mu-badge"><span class="mu-mono">TBD</span></span></div>'
        + '</div></div>';
    } else {
      body += muCardHTML({ key: sp + ':r' + ri + ':' + (g.id || g.eventId || shown), sp, hi: H, lo: L,
        roundLabel: (neutral ? '' : cs + ' ') + d.label.toUpperCase(), nextRoundText: ri + 1 < defs.length ? defs[ri + 1].label + ' · Bracket advances' : 'Champion', showStreak: false });
    }
    shown++;
  }
  if (!shown) {
    // Projected slots from current seeds where the format fixes them; otherwise TBD.
    const t = c.teams || [];
    if (sp === 'nfl' && ri === 1 && t.length >= 7) {
      const byeCfg = { key: sp + ':' + cs + ':bye1', sp, hi: t[0], lo: null, bye: true, roundLabel: cs + ' DIVISIONAL · #1 BYE', nextRoundText: 'Divisional · hosts lowest remaining seed' };
      muRegistry.set(byeCfg.key, byeCfg);
      body += muByeCardHTML(t[0], sp, 'Divisional: hosts lowest remaining seed', '#1 BYE')
        + ebSlotPod('Highest remaining seed', 'Next highest seed', 'Divisional');
    } else {
      const n = ri === 1 ? 2 : 1;
      for (let i = 0; i < n; i++) body += ebSlotPod('TBD', 'TBD', d.label);
    }
  }
  const title = (neutral ? '' : cs + ' ') + d.label;
  return '<section class="eb-sec eb-brk-sec">' + ebSecHdr(title, '#ef4444', shown ? 'Schedule' : 'Projected')
    + '<div class="eb-wrap eb-round-list">' + body + '</div></section>';
}
function ebMatchupsHTML(sp) {
  const st = stNow(sp);
  if (sp === 'cfb') return st ? ppCfbMatchupsHTML(st) : '<div class="pp-note">Matchups load with standings.</div>';
  if (!st || !st.confs || !st.confs.length) return '<div class="pp-note">Matchups load with standings.</div>';
  muRegistry.clear();
  if (ebConfSport !== sp) { ebConfSport = sp; ebConfIdx = 0; }
  const confs = st.confs;
  if (ebConfIdx >= confs.length) ebConfIdx = 0;
  const c = confs[ebConfIdx];
  const b = ebConfBracketHTML(sp, c);
  if (!b) return ppMatchupsLegacyHTML(sp);
  const sw = confs.length > 1
    ? '<div class="eb-conf-seg" role="tablist" aria-label="Conference">' + confs.map((x, i) => '<button type="button" role="tab" data-eb-conf="' + i + '" class="' + (i === ebConfIdx ? 'on' : '') + '" aria-selected="' + (i === ebConfIdx) + '">' + esc(ebShort(x, sp)) + '</button>').join('') + '</div>'
    : '';
  for (const p of b.pairs) {
    const k = muH2HKey(sp, p.hi, p.lo);
    if (!muH2HCache.has(k)) muLoadH2H(p).catch(() => {});
  }
  requestAnimationFrame(() => { ebDrawConnectors(); requestAnimationFrame(ebDrawConnectors); });
  requestAnimationFrame(() => {
    const seg = document.querySelector('#pp-panel .eb-root .eb-conf-seg');
    const bar = document.querySelector('#pp-panel .pp-hdr-bar');
    if (seg && bar && ppViewMode === 'matchups') { bar.appendChild(seg); ebDrawConnectors(); }
  });
  if (ebRoundSport !== sp) { ebRoundSport = sp; ebRoundIdx = 0; }
  const rdefs = ebRoundDefs(sp, ebShort(c, sp));
  if (rdefs && ebRoundIdx >= rdefs.length) ebRoundIdx = 0;
  const rbar = rdefs ? muRoundBarHTML(rdefs.map(x => x.label), ebRoundIdx, 'data-eb-round') : '';
  const main = rdefs && ebRoundIdx > 0 ? ebLaterRoundHTML(sp, c, ebRoundIdx) : b.html;
  return '<div class="eb-root" data-eb-sp="' + esc(sp) + '"><div class="eb-ctrl">' + sw + '</div>' + rbar
    + main + (ebRoundIdx > 0 ? '' : ebLastMeetingsHTML(sp, b.pairs)) + ebHuntHTML(sp, c, ebShort(c, sp)) + ebLeadersHTML(sp, c, ebShort(c, sp)) + '</div>';
}
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-eb-conf]');
  if (!b) return;
  e.preventDefault();
  ebConfIdx = +b.dataset.ebConf || 0;
  ppRender();
});
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-eb-bye]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const cfg = muRegistry.get(b.dataset.ebBye);
  if (!cfg) return;
  // Bye pod opens the Matchup Sheet against the projected lowest remaining seed (#7 in Wild Card round)
  const st = stNow(cfg.sp);
  const conf = st?.confs?.find(x => (x.teams || []).includes(cfg.hi));
  const opp = conf?.teams?.[6];
  if (opp) { const k = cfg.key + ':vs'; muRegistry.set(k, { ...cfg, lo: opp }); openMatchupSheet(k); }
});
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-eb-box]');
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  const past = muH2HCache.get(b.dataset.ebBox)?.lastEvent;
  if (past && typeof details === 'function') {
    try { triggerHaptic('tap'); } catch {}
    details(past, null);
  }
});
addEventListener('resize', () => ebDrawConnectors(), { passive: true });
(function () {
  const d = document.getElementById('detail');
  if (!d) return;
  const reset = () => d.classList.remove('dp-collapsed');
  d.addEventListener('scroll', e => {
    const p = e.target;
    if (!p || !p.classList || !p.classList.contains('dp-panels') || !d.classList.contains('dp-mode')) return;
    if (!d.querySelector('.dp-mini')) return;
    const y = p.scrollTop;
    if (d.classList.contains('dp-collapsed')) return; // v2.2: latched until the detail closes or a new detail opens
    if (y > 56) d.classList.add('dp-collapsed');
  }, { capture: true, passive: true });
  new MutationObserver(() => { if (!d.open) reset(); }).observe(d, { attributes: true, attributeFilter: ['open'] });
  // Reset to the full hero whenever a new detail view is opened (innerHTML replaced), but ignore live in-place updates.
  let lastStick = null;
  new MutationObserver(() => { const st = d.querySelector('.dp-stick'); if (st !== lastStick) { lastStick = st; reset(); } }).observe(d, { childList: true, subtree: true });
  d.addEventListener('close', reset);
})();
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-eb-round]');
  if (!b) return;
  e.preventDefault();
  const i = +b.dataset.ebRound || 0;
  if (ebRoundIdx === i) return;
  ebRoundIdx = i;
  ppRender();
});
