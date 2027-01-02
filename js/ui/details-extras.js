'use strict';
// LK-SPLIT v2.12.0: js/ui/details-extras.js (brownie-v22, cheesecake, donut-scrubber)

// === brownie-v22 ===
(function brownieV22() {
  const d = document.getElementById('detail');
  if (!d) return;
  const SKIP = new Set(['ufc', 'racing', 'pga', 'boxing']);
  const ui = { gid: null, team: 0, cat: null };
  const sumCache = new Map(); // sp:id -> summary data (resolved)

  const E = s => (typeof esc === 'function' ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])));
  function curGame() {
    if (typeof detailGameId === 'undefined' || detailGameId == null) return null;
    const id = String(detailGameId);
    const g = (typeof games !== 'undefined' && Array.isArray(games)) ? games.find(x => String(x.id) === id) : null;
    if (g) return g;
    const ref = window.__detailGameRef;
    return ref && String(ref.id) === id ? ref : null;
  }
  function rgba(hex, a) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return 'rgba(71,85,105,' + a + ')';
    const n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function lift(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return '#94a3b8';
    const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const L = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    if (L >= 0.3) return '#' + m[1];
    const k = 0.5, f = v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0');
    return '#' + f(r) + f(g) + f(b);
  }
  const teamCol = t => lift(typeof rtHex === 'function' ? rtHex(t && t.color) : (t && t.color));
  function logoHTML(t, cls) {
    const src = t && t.logo ? (typeof espnImg === 'function' ? espnImg(t.logo, 48) : t.logo) : '';
    return src ? '<img class="' + cls + '" src="' + E(src) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : '';
  }
  function summaryFor(g, sp) {
    const k = sp + ':' + g.id;
    if (sumCache.has(k)) return Promise.resolve(sumCache.get(k));
    const memo = (typeof summaryMemo !== 'undefined') ? summaryMemo.get(k) : null;
    if (memo && memo.data) { sumCache.set(k, memo.data); return Promise.resolve(memo.data); }
    if (typeof getSummary !== 'function') return Promise.resolve(null);
    return getSummary(g).then(data => { if (data) sumCache.set(k, data); return data; }).catch(() => null);
  }
  function orderTeams(g, arr) {
    try { if (typeof byTeams === 'function') { const o = byTeams(g, arr || []); if (o && o.length === g.teams.length) return o; } } catch {}
    return g.teams.map((_, i) => (arr || [])[i]);
  }

  // ---------------- Player Box Score ----------------
  const shortName = a => {
    const x = a && a.athlete || {};
    if (x.shortName) return x.shortName;
    const dn = String(x.displayName || x.fullName || '').trim();
    const p = dn.split(/\s+/);
    return p.length > 1 ? p[0][0] + '. ' + p.slice(1).join(' ') : dn;
  };
  const posOf = a => { const p = a && a.athlete && a.athlete.position; return (p && typeof p === 'object' && p.abbreviation) || ''; };
  const labIdx = (grp, labels) => { const L = (grp.labels || []).map(s => String(s).toUpperCase().trim()); for (const l of labels) { const i = L.indexOf(l.toUpperCase()); if (i >= 0) return i; } return -1; };
  const num = v => { const n = parseFloat(String(v == null ? '' : v).replace('+', '')); return Number.isFinite(n) ? n : 0; };
  const grpByName = (tb, names) => (tb && tb.statistics || []).find(s => names.includes(String(s.name || s.type || '').toLowerCase()));
  const hasAth = s => !!(s && Array.isArray(s.athletes) && s.athletes.length);

  // Build a list of sections for one team: [{ key, label, groups:[{ sub, cols:[{label, idx|fn}], rows:[{a, stats, starter}], totals, hiCol }] }]
  function bxModel(tb, sp) {
    const stats = (tb && tb.statistics) || [];
    const out = [];
    const basket = /^(nba|wnba|ncaam|ncaaw|mens-college-basketball|womens-college-basketball)$/.test(sp) || (!stats.some(s => s.name) && stats.length === 1 && (stats[0].labels || []).includes('MIN') && (stats[0].labels || []).includes('PTS'));
    if (basket) {
      const grp = stats.find(hasAth); if (!grp) return out;
      const want = [['MIN'], ['PTS'], ['REB'], ['AST'], ['FG'], ['3PT'], ['+/-'], ['STL'], ['BLK'], ['TO'], ['PF'], ['FT']];
      const cols = want.map(w => ({ label: w[0], idx: labIdx(grp, w) })).filter(c => c.idx >= 0);
      const rows = grp.athletes.map(a => ({ a, stats: a.stats || [], starter: !!a.starter, dnp: !!a.didNotPlay || !(a.stats || []).length, reason: a.reason || '' }));
      out.push({ key: 'basket', label: '', cols, starters: rows.filter(r => r.starter && !r.dnp), bench: rows.filter(r => !r.starter && !r.dnp), dnp: rows.filter(r => r.dnp), totals: grp.totals, hiLabel: 'PTS' });
      return out;
    }
    if (sp === 'nfl' || sp === 'cfb') {
      const cats = [
        ['passing', 'Passing', ['C/ATT', 'YDS', 'TD', 'INT', 'AVG', 'SACKS', 'RTG', 'QBR'], 'YDS'],
        ['rushing', 'Rushing', ['CAR', 'YDS', 'TD', 'AVG', 'LONG'], 'YDS'],
        ['receiving', 'Receiving', ['REC', 'YDS', 'TD', 'TGTS', 'AVG', 'LONG'], 'YDS'],
        ['defensive', 'Defense', ['TOT', 'SOLO', 'SACKS', 'INT', 'TFL', 'PD', 'QB HTS', 'QB HUR', 'TD'], 'TOT'],
      ];
      const ints = grpByName(tb, ['interceptions']);
      for (const [name, label, want, hi] of cats) {
        const grp = grpByName(tb, [name]); if (!hasAth(grp)) continue;
        const cols = want.map(w => ({ label: w, idx: labIdx(grp, [w]) })).filter(c => c.idx >= 0);
        // Defense: pull INT from the separate interceptions group when the defensive group has no INT column.
        let intMap = null;
        if (name === 'defensive' && !cols.some(c => c.label === 'INT')) {
          const ii = hasAth(ints) ? labIdx(ints, ['INT']) : -1;
          { intMap = new Map((hasAth(ints) && ii >= 0 ? ints.athletes : []).map(a => [String(a.athlete && a.athlete.id), (a.stats || [])[ii]])); const at = cols.findIndex(c => c.label === 'SACKS'); cols.splice(at >= 0 ? at + 1 : cols.length, 0, { label: 'INT', fn: r => { const v = intMap.get(String(r.a.athlete && r.a.athlete.id)); return v == null ? '0' : v; } }); }
        }
        if (!cols.length) continue;
        const rows = grp.athletes.map(a => ({ a, stats: a.stats || [] }));
        out.push({ key: name, label, cols, rows, totals: grp.totals, hiLabel: hi, posPill: { passing: 'QB', kicking: 'K' }[name] || '' });
      }
      return out;
    }
    if (sp === 'nhl') {
      let sk = ['forwards', 'defenses', 'skaters'].map(n => grpByName(tb, [n])).filter(hasAth);
      const cols = [];
      if (sk.length) {
        const g0 = sk[0];
        const gi = labIdx(g0, ['G']), ai = labIdx(g0, ['A']);
        const ptsI = labIdx(g0, ['PTS', 'P']);
        for (const [lab, names] of [['G', ['G']], ['A', ['A']], ['PTS', ['PTS', 'P']], ['+/-', ['+/-']], ['SOG', ['SOG', 'S']], ['TOI', ['TOI']], ['HT', ['HT']], ['BS', ['BS']], ['PIM', ['PIM']]]) {
          if (lab === 'PTS' && ptsI < 0) { if (gi >= 0 && ai >= 0) cols.push({ label: 'PTS', fn: r => String(num(r.stats[gi]) + num(r.stats[ai])) }); continue; }
          const i = labIdx(g0, names); if (i >= 0) cols.push({ label: lab, idx: i });
        }
        const rows = [];
        for (const grp of sk) for (const a of grp.athletes) rows.push({ a, stats: a.stats || [] });
        out.push({ key: 'skaters', label: 'Skaters', stacked: true, cols, rows, hiLabel: 'PTS' });
      }
      const gl = grpByName(tb, ['goalies']);
      if (hasAth(gl)) {
        const cols2 = [['SV', ['SV']], ['SA', ['SA']], ['SV%', ['SV%']], ['GA', ['GA']], ['TOI', ['TOI']]].map(([l, n]) => ({ label: l, idx: labIdx(gl, n) })).filter(c => c.idx >= 0);
        out.push({ key: 'goalies', label: 'Goalies', stacked: true, cols: cols2, rows: gl.athletes.map(a => ({ a, stats: a.stats || [] })), hiLabel: '' });
      }
      return out;
    }
    if (sp === 'mlb') {
      const bat = grpByName(tb, ['batting']);
      if (hasAth(bat)) {
        const cols = [['AB', ['AB']], ['R', ['R']], ['H', ['H']], ['RBI', ['RBI']], ['HR', ['HR']], ['BB', ['BB']], ['K', ['K', 'SO']], ['AVG', ['AVG']], ['OBP', ['OBP']], ['OPS', ['OPS']]].map(([l, n]) => ({ label: l, idx: labIdx(bat, n) })).filter(c => c.idx >= 0);
        out.push({ key: 'batting', label: 'Batting', stacked: true, cols, rows: bat.athletes.map(a => ({ a, stats: a.stats || [], starter: !!a.starter })), totals: bat.totals, hiLabel: 'H' });
      }
      const pit = grpByName(tb, ['pitching']);
      if (hasAth(pit)) {
        const cols = [['IP', ['IP']], ['H', ['H']], ['R', ['R']], ['ER', ['ER']], ['BB', ['BB']], ['K', ['K', 'SO']], ['HR', ['HR']], ['ERA', ['ERA']], ['PC', ['PC', 'NP', 'PC-ST']], ['P-S', ['PC-ST', 'P-S']]].map(([l, n]) => ({ label: l, idx: labIdx(pit, n) })).filter(c => c.idx >= 0 && !(l === 'P-S' && cols0Has(pit, 'PC')));
        out.push({ key: 'pitching', label: 'Pitching', stacked: true, cols, rows: pit.athletes.map(a => ({ a, stats: a.stats || [] })), totals: pit.totals, hiLabel: 'K' });
      }
      return out;
    }
    // Fallback: every non-empty ESPN group with its own labels.
    for (const grp of stats) {
      if (!hasAth(grp)) continue;
      const cols = (grp.labels || []).map((l, i) => ({ label: String(l), idx: i }));
      if (!cols.length) continue;
      out.push({ key: String(grp.name || grp.type || out.length), label: String(grp.text || grp.name || '').replace(/^\S+\s+/, '') || 'Players', stacked: true, cols, rows: grp.athletes.map(a => ({ a, stats: a.stats || [], starter: !!a.starter })), totals: grp.totals, hiLabel: '' });
    }
    return out;
  }
  function cols0Has(grp, lab) { return labIdx(grp, [lab]) >= 0; }

  const cellVal = (c, r) => { const v = c.fn ? c.fn(r) : r.stats[c.idx]; return v == null || v === '' ? '–' : String(v); };

  function tableHTML(sec, rows, o) {
    o = o || {};
    const hi = sec.hiLabel ? sec.cols.findIndex(c => c.label === sec.hiLabel) : -1;
    let hiVal = -Infinity;
    if (hi >= 0 && !o.noHi) for (const r of rows) hiVal = Math.max(hiVal, num(cellVal(sec.cols[hi], r)));
    const head = '<thead><tr><th class="bx-pc">' + E(o.pcLabel || 'Player') + '</th>' + sec.cols.map((c, i) => '<th' + (i === hi ? ' class="bx-hic"' : '') + '>' + E(c.label) + '</th>').join('') + '</tr></thead>';
    const body = rows.map(r => {
      const pos = posOf(r.a) || o.posPill || '';
      return '<tr' + (r.dnp ? ' class="bx-dnp"' : '') + '><td class="bx-pc"><span class="bx-pn">' + (r.starter ? '<i class="bx-st" title="Starter" aria-label="Starter"></i>' : '') + '<b>' + E(shortName(r.a)) + '</b>' + (pos ? '<em class="bx-pos">' + E(pos) + '</em>' : '') + '</span></td>'
        + (r.dnp ? '<td class="bx-dnpc" colspan="' + sec.cols.length + '">DNP' + (r.reason ? ' · ' + E(String(r.reason).toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase())) : '') + '</td>'
          : sec.cols.map((c, i) => { const v = cellVal(c, r); const isHi = i === hi && !o.noHi && hiVal > 0 && num(v) === hiVal; return '<td' + (isHi ? ' class="bx-hi"' : (i === hi ? ' class="bx-hic"' : '')) + '>' + E(v) + '</td>'; }).join(''))
        + '</tr>';
    }).join('');
    let foot = '';
    if (o.totals && Array.isArray(sec.totals) && sec.totals.length && !o.noHi) {
      foot = '<tfoot><tr><td class="bx-pc">Team</td>' + sec.cols.map(c => '<td>' + E(c.fn ? '' : (sec.totals[c.idx] == null || sec.totals[c.idx] === '' ? '' : sec.totals[c.idx])) + '</td>').join('') + '</tr></tfoot>';
    }
    return '<div class="bx-scroll"><table class="bx-tbl">' + head + '<tbody>' + body + '</tbody>' + foot + '</table></div>';
  }
  function subHdr(txt, n) { return '<div class="bx-sub"><span>' + E(txt) + '</span>' + (n != null ? '<small>' + n + '</small>' : '') + '</div>'; }

  function bxSectionHTML(model, sp) {
    if (!model.length) return '';
    if (model[0].key === 'basket') {
      const m = model[0];
      let h = '';
      if (m.starters.length) h += subHdr('Starters', m.starters.length) + tableHTML(m, m.starters, { totals: false });
      if (m.bench.length) h += subHdr('Bench', m.bench.length) + tableHTML(m, m.bench, {});
      if (!m.starters.length && !m.bench.length && !m.dnp.length) return '';
      if (m.totals && (m.starters.length || m.bench.length)) {
        h += '<div class="bx-scroll bx-totwrap"><table class="bx-tbl bx-tot"><tbody><tr><td class="bx-pc">Team totals</td>' + m.cols.map(c => '<td>' + E(m.totals[c.idx] == null ? '' : m.totals[c.idx]) + '</td>').join('') + '</tr></tbody></table></div>';
      }
      if (m.dnp.length) h += '<details class="bx-dnplist"><summary>DNP · ' + m.dnp.length + '</summary>' + m.dnp.map(r => '<div class="bx-dnprow"><b>' + E(shortName(r.a)) + '</b>' + (posOf(r.a) ? '<em class="bx-pos">' + E(posOf(r.a)) + '</em>' : '') + '<span>' + E(String(r.reason || '').toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase())) + '</span></div>').join('') + '</details>';
      return h;
    }
    if (sp === 'nfl' || sp === 'cfb') {
      const keys = model.map(s => s.key);
      if (!ui.cat || !keys.includes(ui.cat)) ui.cat = keys[0];
      const sec = model.find(s => s.key === ui.cat) || model[0];
      const tabs = '<div class="bx-cats" role="tablist">' + model.map(s => '<button type="button" class="bx-cat' + (s.key === sec.key ? ' on' : '') + '" data-bx-cat="' + E(s.key) + '" role="tab" aria-selected="' + (s.key === sec.key) + '">' + E(s.label) + '</button>').join('') + '</div>';
      return tabs + tableHTML(sec, sec.rows, { totals: true, posPill: sec.posPill });
    }
    return model.map(s => subHdr(s.label, s.rows.length) + tableHTML(s, s.rows, { totals: true })).join('');
  }

  function bxRender(el, g, sp, data) {
    const bp = data && data.boxscore && data.boxscore.players;
    if (!Array.isArray(bp) || !bp.length || !g.teams || g.teams.length < 2) { none.add('bx:' + el.dataset.gid); el.remove(); return; }
    const T = orderTeams(g, bp);
    const models = g.teams.map((t, i) => bxModel(T[i], sp));
    if (!models.some(m => m.length)) { none.add('bx:' + el.dataset.gid); el.remove(); return; }
    if (ui.team > 1 || !models[ui.team].length) ui.team = models.findIndex(m => m.length);
    const pills = '<div class="bx-teams" role="tablist">' + g.teams.map((t, i) => {
      const on = i === ui.team, col = teamCol(t);
      return '<button type="button" class="bx-team' + (on ? ' on' : '') + '" data-bx-team="' + i + '" role="tab" aria-selected="' + on + '" style="--tc:' + col + ';--tcbg:' + rgba(col, on ? 0.26 : 0.08) + ';--tcbd:' + rgba(col, on ? 0.75 : 0.22) + '"' + (models[i].length ? '' : ' disabled') + '>' + logoHTML(t, 'bx-tlg') + '<span>' + E(t.name || t.nick || '') + '</span></button>';
    }).join('') + '</div>';
    const html = '<div class="bx-hdr"><h4 class="dp-h">Player Box Score</h4><small>Swipe stats ›</small></div>' + pills + '<div class="bx-body">' + bxSectionHTML(models[ui.team], sp) + '</div>';
    if (el.__sig !== html) { el.__sig = html; el.innerHTML = html; }
    el.hidden = false;
  }

  // ---------------- ATS & Betting Trends ----------------
  function parseRec(s) {
    const m = /^\s*(\d+)\s*-\s*(\d+)(?:\s*-\s*(\d+))?/.exec(String(s || ''));
    if (!m) return null;
    const w = +m[1], l = +m[2], p = +(m[3] || 0);
    return { w, l, p, txt: w + '-' + l + (p ? '-' + p : ''), pct: (w + l + p) ? w / (w + l + p) : null };
  }
  function recSummary(r) {
    if (!r) return '';
    if (r.summary) return String(r.summary);
    if (r.displayValue) return String(r.displayValue);
    if (r.wins != null && r.losses != null) return r.wins + '-' + r.losses + (r.pushes ? '-' + r.pushes : '');
    return '';
  }
  function recTag(r) { return [typeof r.type === 'object' ? (r.type && (r.type.name || r.type.description)) : r.type, r.name, r.abbreviation, r.description, r.displayName, r.shortDisplayName].filter(Boolean).join(' ').toLowerCase(); }
  function flattenRecs(recs) {
    const out = [];
    for (const r of recs || []) { if (!r) continue; out.push(r); if (Array.isArray(r.items)) for (const it of r.items) out.push(it); if (Array.isArray(r.records)) for (const it of r.records) out.push(it); }
    return out;
  }
  function atsFromRecords(recs) {
    const list = flattenRecs(recs).map(r => ({ tag: recTag(r), sum: recSummary(r) })).filter(x => x.sum && parseRec(x.sum));
    if (!list.length) return null;
    const isOU = x => /over\s*\/?\s*under|\bo\/u\b|\bou|totals?\b|overunder/.test(x.tag) && !/ats|spread/.test(x.tag);
    const isHome = x => /home/.test(x.tag);
    const isAway = x => /away|road/.test(x.tag);
    const isFav = x => /favou?rite/.test(x.tag) && !/underdog/.test(x.tag);
    const isDog = x => /underdog/.test(x.tag);
    const atsList = list.filter(x => !isOU(x));
    const overall = atsList.find(x => /overall|season/.test(x.tag) && !isHome(x) && !isAway(x) && !isFav(x) && !isDog(x))
      || atsList.find(x => !isHome(x) && !isAway(x) && !isFav(x) && !isDog(x)) || null;
    const ou = list.find(x => isOU(x) && !isHome(x) && !isAway(x)) || list.find(isOU) || null;
    return {
      ats: overall ? parseRec(overall.sum) : null,
      ou: ou ? parseRec(ou.sum) : null,
      home: (atsList.find(isHome) || {}).sum ? parseRec(atsList.find(isHome).sum) : null,
      away: (atsList.find(isAway) || {}).sum ? parseRec(atsList.find(isAway).sum) : null,
      fav: (atsList.find(isFav) || {}).sum ? parseRec(atsList.find(isFav).sum) : null,
      dog: (atsList.find(isDog) || {}).sum ? parseRec(atsList.find(isDog).sum) : null,
    };
  }
  function atsFromPickcenter(data, g, i) {
    const pcs = [].concat(Array.isArray(data.pickcenter) ? data.pickcenter : [], Array.isArray(data.odds) ? data.odds : []);
    const tid = g.teams[i] && g.teams[i].tid;
    for (const pc of pcs) {
      if (!pc) continue;
      let side = null;
      for (const k of ['awayTeamOdds', 'homeTeamOdds']) { const o = pc[k]; if (o && tid && String(o.teamId || (o.team && o.team.id) || '') === String(tid)) side = o; }
      if (!side) side = pc[i === 0 ? 'awayTeamOdds' : 'homeTeamOdds'];
      const sr = side && (side.spreadRecord || side.atsRecord);
      if (!sr) continue;
      const sum = typeof sr === 'string' ? sr : (sr.summary || (sr.wins != null ? sr.wins + '-' + sr.losses + (sr.pushes ? '-' + sr.pushes : '') : ''));
      const rec = parseRec(sum);
      if (rec) return { ats: rec, ou: null, home: null, away: null, fav: null, dog: null };
    }
    return null;
  }
  function atsRender(el, g, sp, data) {
    if (!data || !g.teams || g.teams.length < 2) { none.add('ats:' + el.dataset.gid); el.remove(); return; }
    const arr = Array.isArray(data.againstTheSpread) ? data.againstTheSpread : [];
    const ordered = arr.length ? orderTeams(g, arr) : [];
    const sides = g.teams.map((t, i) => {
      let r = ordered[i] ? atsFromRecords(ordered[i].records) : null;
      if (!r || !r.ats) { const alt = atsFromPickcenter(data, g, i); if (alt) r = r ? Object.assign({}, alt, r, { ats: alt.ats }) : alt; }
      return r;
    });
    if (!sides.some(s => s && (s.ats || s.ou))) { none.add('ats:' + el.dataset.gid); el.remove(); return; }
    const pcts = sides.map(s => s && s.ats ? s.ats.pct : null);
    const edge = (pcts[0] != null && pcts[1] != null && Math.abs(pcts[0] - pcts[1]) >= 0.001) ? (pcts[0] > pcts[1] ? 0 : 1) : -1;
    const line = (lab, rec, suffix) => rec ? '<div class="ats-ln"><span>' + lab + '</span><b>' + E(rec.txt) + (suffix ? '<small> ' + suffix + '</small>' : '') + '</b></div>' : '';
    const cols = g.teams.map((t, i) => {
      const s = sides[i] || {}, col = teamCol(t), isEdge = i === edge;
      const splits = [s.home ? '<span>Home <b>' + E(s.home.txt) + '</b></span>' : '', s.away ? '<span>Road <b>' + E(s.away.txt) + '</b></span>' : '', s.fav ? '<span>as Fav <b>' + E(s.fav.txt) + '</b></span>' : '', s.dog ? '<span>as Dog <b>' + E(s.dog.txt) + '</b></span>' : ''].filter(Boolean).join('');
      return '<div class="ats-team' + (isEdge ? ' edge' : '') + '" style="--tc:' + col + ';--tcbg:' + rgba(col, 0.16) + ';--tcbd:' + rgba(col, isEdge ? 0.8 : 0.3) + '">'
        + '<div class="ats-top">' + logoHTML(t, 'ats-lg') + '<b>' + E(t.name || '') + '</b>' + (isEdge ? '<em class="ats-edge">EDGE</em>' : '') + '</div>'
        + '<div class="ats-main">' + (s.ats ? E(s.ats.txt) : '—') + '<small>ATS</small></div>'
        + (s.ats && s.ats.pct != null ? '<div class="ats-bar"><i style="width:' + Math.round(s.ats.pct * 100) + '%"></i></div><div class="ats-pct">' + Math.round(s.ats.pct * 100) + '% cover</div>' : '')
        + line('O/U', s.ou, '')
        + (splits ? '<div class="ats-splits">' + splits + '</div>' : '')
        + '</div>';
    }).join('<div class="ats-vs">vs</div>');
    const html = '<div class="ats-hdr"><h4 class="dp-h">ATS &amp; Betting Trends</h4><small>Season records</small></div><div class="ats-grid">' + cols + '</div>';
    if (el.__sig !== html) { el.__sig = html; el.innerHTML = html; }
    el.hidden = false;
  }

  // ---------------- Mount ----------------
  let busy = false;
  const none = new Set(); // gid keys whose summary had no box score / ATS data (prevents re-insert loops)
  function mount() {
    if (busy) { schedule(); return; }
    if ( !d.open || !d.classList.contains('dp-mode')) return;
    const g = curGame(); if (!g || !g.teams || g.teams.length < 2) return;
    const sp = g._laSport || sport;
    if (SKIP.has(sp)) return;
    const gid = sp + ':' + g.id;
    if (ui.gid !== gid) { ui.gid = gid; ui.team = 0; ui.cat = null; }
    const statsP = d.querySelector('.dp-panel[data-panel="stats"]');
    const betsP = d.querySelector('.dp-panel[data-panel="bets"]');
    const liveOrDone = g.state === 'in' || g.state === 'post';
    let bx = null, ats = null;
    busy = true;
    try {
      if (statsP && liveOrDone && !statsP.querySelector('#bx-players') && !none.has('bx:' + gid)) {
        bx = document.createElement('section'); bx.className = 'dp-sec bx-card'; bx.id = 'bx-players'; bx.hidden = true;
        const box = statsP.querySelector('#dn-scorebox'), tst = statsP.querySelector('#dp-tstats'), lead = statsP.querySelector('#leaders');
        if (box) box.appendChild(bx); else if (tst) tst.after(bx); else if (lead) lead.after(bx); else statsP.appendChild(bx);
      }
      if (betsP && !betsP.querySelector('#ats-card') && !none.has('ats:' + gid)) {
        ats = document.createElement('section'); ats.className = 'dp-sec ats-card'; ats.id = 'ats-card'; ats.hidden = true;
        betsP.appendChild(ats);
      }
    } finally { busy = false; }
    const needBx = statsP && statsP.querySelector('#bx-players');
    const needAts = betsP && betsP.querySelector('#ats-card');
    if (!needBx && !needAts) return;
    if ((needBx && needBx.dataset.gid === gid && needBx.__loaded) && (needAts && needAts.dataset.gid === gid && needAts.__loaded)) return;
    summaryFor(g, sp).then(data => {
      if (String(detailGameId) !== String(g.id)) return;
      busy = true;
      try {
        const b = statsP && statsP.querySelector('#bx-players');
        if (b) { b.dataset.gid = gid; b.__loaded = !!data; b.__data = data; b.__g = g; b.__sp = sp; if (data) bxRender(b, g, sp, data); }
        const a = betsP && betsP.querySelector('#ats-card');
        if (a) { a.dataset.gid = gid; a.__loaded = !!data; a.__data = data; if (data) atsRender(a, g, sp, data); else a.remove(); }
      } catch (e) { /* never break the detail view */ }
      finally { busy = false; }
      try { dpSync(); } catch {}
    });
  }
  function rerenderBox() {
    const b = d.querySelector('#bx-players');
    if (!b || !b.__data) return;
    busy = true;
    try { b.__sig = null; bxRender(b, b.__g, b.__sp, b.__data); } finally { busy = false; }
  }
  d.addEventListener('click', e => {
    const t = e.target && e.target.closest && e.target.closest('[data-bx-team],[data-bx-cat]');
    if (!t || !d.contains(t)) return;
    e.preventDefault();
    if (t.hasAttribute('data-bx-team')) { const i = +t.dataset.bxTeam; if (i !== ui.team) { ui.team = i; rerenderBox(); } }
    else { const k = t.dataset.bxCat; if (k !== ui.cat) { ui.cat = k; rerenderBox(); } }
    try { triggerHaptic('tap'); } catch {}
  });

  let queued = false;
  const schedule = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; mount(); }); };
  new MutationObserver(schedule).observe(d, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  d.addEventListener('toggle', schedule);
})();
document.addEventListener('click', e => {
  const b = e.target && e.target.closest && e.target.closest('[data-dp-plays-more]');
  if (!b) return;
  e.preventDefault();
  dpPlaysExpanded = !dpPlaysExpanded;
  try { triggerHaptic('tap'); } catch {}
  renderDpPlaysList(document.getElementById('dp-plays'));
});
(function brownieV22RC() {
  const SKIP = new Set(['racing', 'pga', 'ufc', 'boxing']);
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const isPhoneC2 = () => (window.innerWidth || 999) < 640;

  // Scroll/touch interaction guard: never reshuffle C2 while user is actively scrolling or touching
  let touching = false, scrollUntil = 0, deferTimer = 0, lastOrderKey = '', lastSportKey = '';
  const isBusy = () => touching || Date.now() < scrollUntil;
  window.addEventListener('pointerdown', () => { touching = true; }, { passive: true });
  window.addEventListener('pointerup', () => { touching = false; }, { passive: true });
  window.addEventListener('pointercancel', () => { touching = false; }, { passive: true });
  window.addEventListener('scroll', () => { scrollUntil = Date.now() + 900; }, { passive: true });

  function upWhen(d, g) {
    try {
      if (g && typeof klTimeUnknown === 'function' && klTimeUnknown(g)) return dayText(g.date).replace(/,/g, '') + ' · TBD';
      const t = clockText(d);
      return sameDay(d, new Date()) ? t : dayText(d).replace(/,/g, '') + ' · ' + t;
    } catch { return whenText(d); }
  }
  function c2TimeShort(d, g) {
    try {
      if (g && typeof klTimeUnknown === 'function' && klTimeUnknown(g)) return 'TBD';
      const s = clockText(d).replace(/\s*[AP]M$/i, '');
      return s || 'TBD';
    } catch { return 'TBD'; }
  }
  function c2Countdown(d, g) {
    if (g && typeof klTimeUnknown === 'function' && klTimeUnknown(g)) return (typeof klDaysOnlyLabel === 'function' ? klDaysOnlyLabel(g) : 'TBD');
    if (!(d instanceof Date) || isNaN(d)) return 'Soon';
    const diffMs = d.getTime() - Date.now();
    if (diffMs <= 60e3) return 'Starting';
    const mins = Math.round(diffMs / 60e3);
    if (mins < 60) return 'In ' + mins + 'm';
    const hrs = Math.floor(mins / 60), remM = mins % 60;
    if (hrs < 12) return 'In ' + hrs + 'h' + (remM >= 5 ? ' ' + remM + 'm' : '');
    const now = new Date();
    const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    if (sameDay(d, now)) return 'In ' + hrs + 'h';
    if (sameDay(d, tom)) return 'Tomorrow';
    try { return d.toLocaleDateString(undefined, { weekday: 'short' }); } catch { return 'Soon'; }
  }
  function c2Story(g, sp, info, compact) {
    const po = typeof klPostseasonInfo === 'function' ? klPostseasonInfo(g, sp) : { kind: '', chip: '', blob: '' };
    const [A, H] = g.teams || [];
    const rk = t => t && t.rank && t.rank <= 25 ? ('#' + t.rank + ' ') : '';
    let reason = info && info.reason || '';
    let proof = info && info.proof || '';
    if (po.kind === 'cfp' || po.kind === 'bowl' || po.kind === 'fcs') {
      const bowl = typeof klShortBowlName === 'function' ? klShortBowlName(po.blob || reason) : '';
      const label = t => compact ? (t.name || t.nick) : (t.nick || t.name);
      const ranks = (rk(A) + label(A) + ' vs ' + rk(H) + label(H)).trim();
      reason = bowl || (po.kind === 'fcs' ? (compact ? 'FCS Title' : 'FCS Championship') : (po.kind === 'cfp' ? 'CFP Playoff' : reason));
      if (ranks) reason += (reason ? ' · ' : '') + ranks;
      proof = '';
    } else if (proof && reason && proof.toLowerCase().indexOf(String(reason).slice(0, 16).toLowerCase()) >= 0) {
      proof = '';
    } else if (compact) {
      proof = '';
    }
    return { reason, proof, chip: po.chip, kind: po.kind };
  }
  function c2ChipHTML(kind, chip) {
    if (!chip) return '';
    const cls = kind === 'cfp' || kind === 'nflpo' || kind === 'po' ? 'c2-playoff-chip' : (kind === 'fcs' ? 'c2-fcs-chip' : 'c2-bowl-chip');
    return '<span class="' + cls + '">' + esc(chip) + '</span>';
  }
  function c2NextLabel(sp) {
    if (sp === 'nfl' || sp === 'cfb') return 'NEXT KICKOFF';
    if (sp === 'nba') return 'NEXT TIPOFF';
    if (sp === 'nhl') return 'NEXT PUCK DROP';
    if (sp === 'mlb') return 'NEXT FIRST PITCH';
    return 'UP NEXT';
  }
  const upTv = g => Array.isArray(g.tv) ? (g.tv[0] || '') : String(g.tv || g.net || '').split(', ')[0].trim();
  const upTvFull = g => String(g.tvRaw || g.tv || g.net || '').trim();
  const teamCol = t => {
    // SD v2.11.2: near-black / near-white primaries fall back to the alternate color so the C2 wash stays visible
    const lumOf = c => { const hx = rtHex(c).replace('#', ''); if (hx.length !== 6) return null; const ch = i => { const v = parseInt(hx.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4); };
    const pl = t ? lumOf(t.color) : null;
    if (t && t.alt && pl !== null && (pl < 0.03 || pl > 0.8)) { const al = lumOf(t.alt); if (al !== null && al >= 0.05 && al <= 0.86) return rtHex(t.alt); }
    return (typeof klVibrantTeamHex === 'function') ? klVibrantTeamHex(t) : rtHex(t?.color);
  };

  function upLogo(t, g) {
    return t.logo
      ? '<img class="v4-un-logo" src="' + esc(espnImg(t.logo, 60)) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">'
      : '<span class="v4-un-ab" style="background:' + teamCol(t) + '">' + esc(t.name) + '</span>';
  }
  function c2Logo(t, size) {
    const col = teamCol(t);
    const sz = size || 80;
    if (t.logo) {
      return '<span class="c2-logo" style="--c:' + col + '"><img src="' + esc(espnImg(t.logo, sz * 2)) + '" alt="' + esc(t.nick || t.name) + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'inline\'"><i style="display:none">' + esc(t.name) + '</i></span>';
    }
    return '<span class="c2-logo" style="--c:' + col + '"><i>' + esc(t.name) + '</i></span>';
  }
  function c2WinChance(g) {
    try {
      const [A, H] = g.teams;
      const imp = ml => {
        const v = parseFloat(String(ml || '').replace(/[^\d.+-]/g, ''));
        if (!Number.isFinite(v) || v === 0) return null;
        return v < 0 ? (-v) / (-v + 100) : 100 / (v + 100);
      };
      let pA = imp(A.ml), pH = imp(H.ml);
      if (pA !== null && pH !== null && (pA + pH) > 0) {
        const pctA = Math.max(5, Math.min(95, Math.round((pA / (pA + pH)) * 100)));
        return { pctA, pctH: 100 - pctA };
      }
      const spRaw = String(g.spread || g.od?.d || '');
      const m = spRaw.match(/([A-Za-z]+)\s*([+-]?\d+(?:\.\d+)?)/);
      if (m) {
        const favAb = m[1].toUpperCase(), pts = Math.abs(parseFloat(m[2]));
        const favPct = Math.max(51, Math.min(92, Math.round(50 + pts * 2.8)));
        const aIsFav = favAb === String(A.name).toUpperCase();
        return aIsFav ? { pctA: favPct, pctH: 100 - favPct } : { pctA: 100 - favPct, pctH: favPct };
      }
    } catch {}
    return null;
  }

  function upTile(g, sp, opts) {
    const [A, H] = g.teams;
    const ca = teamCol(A), ch = teamCol(H);
    const fav = t => { try { return typeof isFavSafe === 'function' ? isFavSafe(t.name, sp) : isFav(t.name); } catch { return false; } };

    // Desktop / TV (>=640px): preserve existing compact UP NEXT tile (D3 is next task)
    if (!opts || !opts.c2) {
      const bg = 'linear-gradient(115deg,' + rtA(ca, .42) + ' 0%,' + rtA(ca, .12) + ' 42%,rgba(20,30,46,.80) 50%,' + rtA(ch, .12) + ' 58%,' + rtA(ch, .42) + ' 100%),linear-gradient(160deg,rgba(34,48,70,.92),rgba(18,28,44,.94))';
      const row = (t) => '<div class="v4-un-row">' + upLogo(t, g)
        + '<span class="v4-un-name">' + esc(t.name) + (fav(t) ? ' <i class="v4-un-star" aria-label="Favorite">★</i>' : '') + '</span>'
        + '</div>';
      const label = esc(A.name) + ' at ' + esc(H.name) + ', ' + esc(upWhen(g.date));
      return '<div role="button" tabindex="0" class="v4-un-tile" data-open="' + esc(g.id) + '" aria-label="' + label + '" style="--unbg:' + bg + ';--a:' + ca + ';--b:' + ch + '">'
        + '<div class="v4-un-top"><span class="v4-un-lg">' + esc(SPORTS[sp]?.label || sp) + (upTv(g) ? ' · 📺 ' + esc(upTv(g)) : '') + '</span>'
        + '<span class="rt-badge pre v4-un-when">' + esc(upWhen(g.date)) + '</span></div>'
        + row(A) + row(H)
        + '</div>';
    }

    // Phone C2 Tile (Hero or Small Grid)
    const info = upcomingImportanceInfo(g, sp);
    const tv1 = upTv(g), tvFull = upTvFull(g);
    const timeStr = c2TimeShort(g.date, g);
    const cdStr = c2Countdown(g.date, g);
    const longTime = String(timeStr).replace(/\s/g, '').length >= 5;
    const story = c2Story(g, sp, info, !opts.hero);
    const poChip = c2ChipHTML(story.kind, story.chip);
    const aNick = A.nick || A.name, hNick = H.nick || H.name;
    const aRecStr = A.record || A.rec || '', hRecStr = H.record || H.rec || '';
    const aSub = (aRecStr ? aRecStr + ' · ' : '') + 'Away';
    const hSub = (hRecStr ? hRecStr + ' · ' : '') + 'Home';
    const spLine = String(g.spread || g.od?.d || '').trim();
    const ouLine = g.total ? ('O/U ' + g.total) : '';
    const oddsLine = [spLine, ouLine].filter(Boolean).join(' · ');
    const aria = esc(aNick + ' at ' + hNick + ', ' + upWhen(g.date) + '. ' + info.reason);
    const klSt = (typeof klColorState === 'function') ? klColorState(g, sp) : { state: '' };
    const klStAttr = klSt && klSt.state ? (' data-kl-st="' + klSt.state + '"') : '';

    if (opts.hero) {
      const topLeftTxt = opts.isTrulyNext
        ? (c2NextLabel(sp) + (tv1 ? ' · ' + tv1 : ''))
        : ((info.isFav ? '★ FEATURED' : (SPORTS[sp]?.label || sp).toUpperCase() + ' TOP GAME') + (tv1 ? ' · ' + tv1 : ''));
      const topLeftCls = opts.isTrulyNext ? 'c2-chip c2-next' : 'c2-chip c2-feat';
      const topRightTxt = g.venue || dayText(g.date).replace(/,/g, '');
      const wc = (typeof klOddsEmpty5050 === 'function' && klOddsEmpty5050(g)) ? null : c2WinChance(g);
      const statsHTML = wc
        ? '<div class="c2-stats"><div class="c2-chance"><span>' + esc(A.name) + ' ' + wc.pctA + '%</span><div class="c2-bar"><i style="width:' + wc.pctA + '%"></i></div><span>' + wc.pctH + '% ' + esc(H.name) + '</span></div></div>'
        : '';
      const wxChip = g.weather ? '<span class="c2-chip c2-wx">' + esc(g.weather) + '</span>' : '';
      const odChip = oddsLine ? '<span class="c2-chip c2-odds">' + esc(oddsLine) + '</span>' : '';
      const botHTML = (odChip || wxChip)
        ? '<div class="c2-line c2-bottom">' + (odChip || '<span></span>') + (wxChip || '') + '</div>'
        : '';

      return '<article role="button" tabindex="0" class="v4-un-tile c2-tile c2-hero" data-open="' + esc(g.id) + '"' + klStAttr + ' aria-label="' + aria + '" style="--a:' + ca + ';--h:' + ch + '">'
        + '<div class="c2-line c2-meta"><span class="' + topLeftCls + '" title="' + esc(tvFull || topLeftTxt) + '">' + esc(topLeftTxt) + '</span>' + (poChip || '<span class="c2-chip c2-venue">' + esc(topRightTxt) + '</span>') + '</div>'
        + '<div class="c2-face">'
        +   '<div class="c2-ft">' + c2Logo(A, 76) + '<div class="c2-tplate"><b>' + esc(aNick) + (fav(A) ? ' <i class="v4-un-star">★</i>' : '') + '</b><small>' + esc(aSub) + '</small></div></div>'
        +   '<div class="c2-mid' + (longTime ? ' is-long' : '') + '"><strong>' + esc(timeStr) + '</strong><span>' + esc(cdStr) + '</span></div>'
        +   '<div class="c2-ft">' + c2Logo(H, 76) + '<div class="c2-tplate"><b>' + esc(hNick) + (fav(H) ? ' <i class="v4-un-star">★</i>' : '') + '</b><small>' + esc(hSub) + '</small></div></div>'
        + '</div>'
        + statsHTML
        + '<div class="c2-reason"><span class="c2-rl">' + esc(story.reason) + '</span>' + (story.proof ? '<span class="c2-rp">' + esc(story.proof) + '</span>' : '') + '</div>'
        + botHTML
        + '</article>';
    }

    // Small 2-col grid face-off tile (or full-width .c2-span2 if odd last tile)
    const leftChip = tv1 || dayText(g.date).replace(/,/g, '');
    const rightChip = spLine || (g.total ? 'O/U ' + g.total : '');
    return '<article role="button" tabindex="0" class="v4-un-tile c2-tile c2-small' + (opts.span2 ? ' c2-span2' : '') + '" data-open="' + esc(g.id) + '"' + klStAttr + ' aria-label="' + aria + '" style="--a:' + ca + ';--h:' + ch + '">'
      + '<div class="c2-line c2-meta">' + (poChip || '<span class="c2-chip" title="' + esc(tvFull || leftChip) + '">' + esc(leftChip) + '</span>') + (rightChip && !(typeof klOddsEmpty5050 === 'function' && klOddsEmpty5050(g)) ? '<span class="c2-chip c2-odds">' + esc(rightChip) + '</span>' : '') + '</div>'
      + '<div class="c2-smallteams">'
      +   c2Logo(A, longTime ? 40 : 46)
      +   '<div class="c2-mid' + (longTime ? ' is-long' : '') + '"><strong>' + esc(timeStr) + '</strong><span>' + esc(cdStr) + '</span></div>'
      +   c2Logo(H, longTime ? 40 : 46)
      + '</div>'
      + '<div class="c2-snrow">'
      +   '<div class="c2-snc"><b>' + esc(aNick) + (fav(A) ? '<i class="v4-un-star">★</i>' : '') + '</b><small>' + esc(aRecStr || 'Away') + '</small></div>'
      +   '<div class="c2-snc"><b>' + esc(hNick) + (fav(H) ? '<i class="v4-un-star">★</i>' : '') + '</b><small>' + esc(hRecStr || 'Home') + '</small></div>'
      + '</div>'
      + '<div class="c2-reason"><span class="c2-rl">' + esc(story.reason) + '</span></div>'
      + '</article>';
  }

  function pickUpNextGames(list, sp) {
    if (!Array.isArray(list) || !list.length || SKIP.has(sp)) return [];
    if (list.some(g => g.state === 'in')) return [];
    const nowMs = Date.now();
    const pre = list.filter(g => g.state === 'pre' && g.teams && g.teams.length >= 2 && g.date instanceof Date && !isNaN(g.date) && g.date.getTime() >= nowMs - 4 * 36e5 && !/postpon|delay|suspend|cancel/i.test(String(g.detail || '')));
    if (pre.length < 1) return [];
    const limit = isPhoneC2() ? 5 : 3;
    const cmp = typeof compareFeaturedUpcoming === 'function' ? compareFeaturedUpcoming : compareUpcomingGames;
    let pool = pre.slice().sort((a, b) => cmp(a, b, sp));
    if (isPhoneC2()) {
      const near = pool.filter(g => typeof klDayBucket === 'function' ? klDayBucket(g) <= 2 : true);
      // Phone default range is today + tomorrow. Later games stay in "Later this week",
      // except one featured fallback when nothing sooner is on the slate.
      pool = near.length ? near : pool.slice(0, 1);
    }
    const picked = [];
    const usedTeams = new Set();
    for (const g of pool) {
      if (picked.length >= limit) break;
      const keys = typeof klTeamKeys === 'function' ? klTeamKeys(g) : [];
      if (keys.some(k => usedTeams.has(k))) continue;
      picked.push(g);
      keys.forEach(k => usedTeams.add(k));
    }
    if (picked.length > 1 && typeof compareUpcomingChronoThenImportance === 'function') {
      const hero = picked[0];
      const restPicked = picked.slice(1).sort((a, b) => compareUpcomingChronoThenImportance(a, b, sp));
      return [hero].concat(restPicked);
    }
    return picked;
  }
  window.__v4UpNextIds = (list, sp) => new Set(pickUpNextGames(list, sp).map(g => String(g.id)));

  function marqueeHTML(list, sp, onlyIds) {
    if (!Array.isArray(list) || !list.length || SKIP.has(sp)) return '';
    if (list.some(g => g.state === 'in')) return '';
    let next = onlyIds && onlyIds.size
      ? list.filter(g => onlyIds.has(String(g.id))).sort((a, b) => (typeof compareFeaturedUpcoming === 'function' ? compareFeaturedUpcoming : compareUpcomingGames)(a, b, sp))
      : pickUpNextGames(list, sp);
    if (next.length > 1 && typeof compareUpcomingChronoThenImportance === 'function') {
      const heroGame = next[0];
      next = [heroGame].concat(next.slice(1).sort((a, b) => compareUpcomingChronoThenImportance(a, b, sp)));
    }
    if (!next.length) return '';
    const label = (SPORTS[sp]?.label || sp).toUpperCase();

    if (!isPhoneC2()) {
      return '<section class="v4-marquee v4-upnext" data-gid="upnext:' + esc(sp) + '" aria-label="Up Next · ' + esc(label) + '">'
        + '<h2 class="sec-h v4-un-hdr">UP NEXT · ' + esc(label) + '</h2>'
        + '<div class="v4-un-list">' + next.map(g => upTile(g, sp, { c2: false })).join('') + '</div>'
        + '</section>';
    }

    // Check if Hero (next[0]) truly starts earliest among all fresh upcoming games in the slate
    const nowMs = Date.now();
    const allFreshPre = list.filter(g => g.state === 'pre' && g.date instanceof Date && !isNaN(g.date) && g.date.getTime() >= nowMs - 4 * 36e5);
    const earliestTs = allFreshPre.length ? Math.min(...allFreshPre.map(g => g.date.getTime())) : next[0].date.getTime();
    const heroIsTrulyNext = next[0].date.getTime() <= earliestTs + 60e3;

    const heroHTML = upTile(next[0], sp, { c2: true, hero: true, isTrulyNext: heroIsTrulyNext });
    const restGrid = next.slice(1);
    const gridHTML = restGrid.length
      ? '<div class="c2-grid">' + restGrid.map((g, idx) => upTile(g, sp, { c2: true, hero: false, span2: (restGrid.length % 2 === 1 && idx === restGrid.length - 1) })).join('') + '</div>'
      : '';

    return '<section class="v4-marquee v4-upnext kl-c2" data-gid="upnext:' + esc(sp) + '" aria-label="Upcoming · ' + esc(label) + '">'
      + heroHTML
      + gridHTML
      + '</section>';
  }

  function paintMarquee(fromDefer) {
    try {
      const list = document.getElementById('list');
      if (!list) return;
      const old = list.querySelector(':scope > .v4-marquee');
      let q = ''; try { q = (document.getElementById('search')?.value || '').trim(); } catch {}
      const tw = (window.__keyLime && window.__keyLime.getTimeWindow) ? window.__keyLime.getTimeWindow() : 'any';
      const sm = (window.__keyLime && window.__keyLime.getSort) ? window.__keyLime.getSort() : 'smart';
      const viewNow = document.documentElement.dataset.klView || 'cards';
      if (filter !== 'all' || q || tw !== 'any' || sm !== 'smart' || viewNow === 'board') {
        if (old) old.remove();
        lastOrderKey = '';
        return;
      }
      const ids = window.__v4ActiveUpNextIds;
      if ((window.__klActiveD3Ids && window.__klActiveD3Ids.size) || !ids || !ids.size) {
        if (old) old.remove();
        lastOrderKey = '';
        return;
      }
      const nextOrder = [...ids].join(',');
      // Never reshuffle existing C2 block for the same sport while user is scrolling or touching!
      if (old && old.dataset.gid === ('upnext:' + sport) && isBusy()) {
        clearTimeout(deferTimer);
        deferTimer = setTimeout(() => paintMarquee(true), 950);
        return;
      }
      const orderChanged = !!old && lastSportKey === sport && lastOrderKey && lastOrderKey !== nextOrder;
      if (old) old.remove();
      const h = marqueeHTML(games, sport, ids);
      if (h) {
        list.insertAdjacentHTML('afterbegin', h);
        const added = list.querySelector(':scope > .v4-marquee');
        if (added && (orderChanged || fromDefer)) {
          added.classList.add('c2-glide');
          setTimeout(() => added.classList.remove('c2-glide'), 340);
        }
      }
      lastSportKey = sport;
      lastOrderKey = nextOrder;
    } catch {}
  }

  registerPostRenderHook(() => paintMarquee(false));

  // Re-evaluate C2 <-> Desktop strip cleanly if crossing the 640px breakpoint
  let wasPhone = isPhoneC2(), rsT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rsT);
    rsT = setTimeout(() => {
      const nowPhone = isPhoneC2();
      if (nowPhone !== wasPhone) {
        wasPhone = nowPhone;
        try { if (typeof render === 'function') render(true); } catch {}
      }
    }, 140);
  }, { passive: true });

  // Keyboard: Enter/Space on an UP NEXT / C2 tile opens the same detail box as a tap.
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.v4-un-tile')) { e.preventDefault(); e.target.click(); }
  });
})();

// === cheesecake ===
(function cheesecakeV23Module() {
  // --- 1. "How They Scored" score-context pill removed (SD-100c): it repeated the live-play strip text on scoring plays. ---

  // --- 2. Document Picture-in-Picture Mini Pill (strictly gated on 'documentPictureInPicture' in window) ---
  let pipWin = null;
  function pickPiPTarget(explicitPin) {
    if (explicitPin && explicitPin.snapshot) return explicitPin;
    const pinned = typeof window.__v24GetPinned === 'function' ? window.__v24GetPinned() : null;
    if (pinned && pinned.snapshot) return pinned;
    const liveG = (games || []).find(g => g && g.state === 'in' && g.teams?.length >= 2) || (games || []).find(g => g && g.teams?.length >= 2);
    if (!liveG) return null;
    return { id: String(liveG.id), sport, snapshot: liveG };
  }

  function renderPiPWindow(target) {
    if (!pipWin || pipWin.closed) return;
    const doc = pipWin.document;
    const s = target?.snapshot;
    if (!s) {
      doc.body.innerHTML = '<div class="p-empty">Pin any game or race to track it live here.</div>';
      return;
    }
    if (s.kind === 'race') {
      const L = s.leaders || [];
      const row = (o, i) => '<div class="p-row"><span class="p-tm">P' + esc(o.pos || i + 1) + ' · ' + esc(o.name) + '</span></div>';
      doc.body.innerHTML = '<div class="p-card"><div class="p-top"><span class="p-lg">🏁 ' + esc(String(s.series || 'RACING').toUpperCase()) + '</span><span class="p-st ' + (s.state === 'in' ? 'live' : '') + '">' + esc(s.lap ? 'LAP ' + s.lap + (s.totalLaps ? '/' + s.totalLaps : '') : (s.state === 'in' ? 'LIVE' : 'RACE')) + '</span></div>'
        + (L.length ? L.map(row).join('') : '<div class="p-row"><span class="p-tm">' + esc(s.name) + '</span></div>')
        + '</div>';
      return;
    }
    const [A, H] = s.teams || [];
    if (!A || !H) return;
    const live = s.state === 'in';
    const sa = parseFloat(A.score) || 0, sh = parseFloat(H.score) || 0;
    const colA = (typeof rtHex === 'function' ? rtHex(A.color) : '') || '#38bdf8';
    const colH = (typeof rtHex === 'function' ? rtHex(H.color) : '') || '#f97316';
    doc.body.innerHTML = '<div class="p-card" style="--ca:' + esc(colA) + ';--ch:' + esc(colH) + '">'
      + '<div class="p-top"><span class="p-lg">' + esc((SPORTS[target.sport]?.label || target.sport || 'LIVE').toUpperCase()) + '</span><span class="p-st ' + (live ? 'live' : '') + '">' + esc(s.detail || (live ? 'LIVE' : 'GAME')) + '</span></div>'
      + '<div class="p-row' + (sh > sa ? ' dim' : '') + '"><span class="p-dot" style="background:' + esc(colA) + '"></span><span class="p-tm">' + esc(A.name) + '</span><span class="p-sc">' + esc(A.score ?? '—') + '</span></div>'
      + '<div class="p-row' + (sa > sh ? ' dim' : '') + '"><span class="p-dot" style="background:' + esc(colH) + '"></span><span class="p-tm">' + esc(H.name) + '</span><span class="p-sc">' + esc(H.score ?? '—') + '</span></div>'
      + '</div>';
  }

  window.__v24SyncPiP = function (pinObj) {
    if (pipWin && !pipWin.closed) renderPiPWindow(pinObj || pickPiPTarget());
  };

  window.__v24OpenPiP = async function (pinObj) {
    if (!('documentPictureInPicture' in window) || typeof window.documentPictureInPicture.requestWindow !== 'function') return;
    const target = pickPiPTarget(pinObj);
    if (!target) { if (typeof showToast === 'function') showToast('Open a league or pin a game first to pop out.'); return; }
    try {
      if (pipWin && !pipWin.closed) { renderPiPWindow(target); pipWin.focus(); return; }
      pipWin = await window.documentPictureInPicture.requestWindow({ width: 344, height: 126 });
      const st = pipWin.document.createElement('style');
      st.textContent = '*{box-sizing:border-box;margin:0}body{font:600 13px/1.3 system-ui,-apple-system,sans-serif;background:#08101e;color:#f8fafc;padding:8px;overflow:hidden;user-select:none}.p-card{background:linear-gradient(155deg,rgba(30,45,70,.9),rgba(10,16,30,.96));border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:8px 11px;box-shadow:inset 0 1px 0 rgba(255,255,255,.2);cursor:pointer}.p-top{display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:800;letter-spacing:.06em;color:#94a3b8;padding-bottom:5px;margin-bottom:5px;border-bottom:1px solid rgba(255,255,255,.08)}.p-st.live{color:#fecaca;background:rgba(239,68,68,.24);border:1px solid rgba(248,113,113,.5);padding:1px 7px;border-radius:999px}.p-row{display:flex;align-items:center;gap:8px;margin:3px 0}.p-row.dim{opacity:.5}.p-dot{width:8px;height:8px;border-radius:50%;flex:none}.p-tm{flex:1;font-weight:800;font-size:14px}.p-sc{font-size:20px;font-weight:900;font-variant-numeric:tabular-nums}.p-empty{color:#94a3b8;text-align:center;padding:34px 12px}';
      pipWin.document.head.appendChild(st);
      pipWin.document.body.addEventListener('click', () => { try { window.focus(); } catch {} });
      pipWin.addEventListener('pagehide', () => { pipWin = null; });
      renderPiPWindow(target);
      if (typeof triggerHaptic === 'function') triggerHaptic('pin');
    } catch {
      if (typeof showToast === 'function') showToast('Could not open Pop-Out window.');
    }
  };

  // --- 3. Game-Day Screen Wake Lock (gracefully hidden if browser lacks navigator.wakeLock) ---
  let wakeSentinel = null;
  function updateWakeDockBtn(active) {
    const btn = $('v24-wake-btn');
    if (!btn) return;
    btn.classList.toggle('on', !!active);
    btn.setAttribute('aria-pressed', String(!!active));
    btn.title = active ? 'Screen Wake Lock ON — display stays awake (tap to turn off)' : 'Keep Screen Awake';
  }
  async function syncWakeLock() {
    const pref = !!getSettings().wakeLock;
    const want = pref || !!window.__jbWakeActive;
    updateWakeDockBtn(pref);
    if (!want) {
      if (wakeSentinel) { try { await wakeSentinel.release(); } catch {} wakeSentinel = null; }
      return;
    }
    if (!navigator.wakeLock || typeof navigator.wakeLock.request !== 'function') return;
    if (document.hidden || wakeSentinel) return;
    try {
      wakeSentinel = await navigator.wakeLock.request('screen');
      wakeSentinel.addEventListener('release', () => { wakeSentinel = null; });
    } catch {}
  }
  window.__v24SyncWakeLock = syncWakeLock;
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (getSettings().wakeLock || window.__jbWakeActive)) syncWakeLock(); });

  function mountWakeDockBtn() {
    if (!('wakeLock' in navigator)) return;
    const tools = document.querySelector('.hdr-tools');
    if (!tools || $('v24-wake-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'v24-wake-btn';
    btn.className = 'v3-dock-btn v24-wake-btn';
    btn.innerHTML = '☀️<span class="v3-dlbl">Awake</span>';
    btn.addEventListener('click', () => {
      const next = !getSettings().wakeLock;
      saveSettings({ wakeLock: next });
      syncWakeLock();
      if (typeof triggerHaptic === 'function') triggerHaptic('toggle');
      if (typeof showToast === 'function') {
        showToast(next ? '☀️ Screen Wake Lock ON — display will stay awake' : 'Screen Wake Lock turned off');
      }
    });
    tools.insertBefore(btn, tools.firstChild);
    updateWakeDockBtn(getSettings().wakeLock);
  }
  mountWakeDockBtn();
  syncWakeLock();

  // --- 4. Android Home-Screen Shortcuts Boot URL Sync & Clean URL ---
  try {
    if (typeof _urlLaunch !== 'undefined' && _urlLaunch && (_urlLaunch.sport || _urlLaunch.filter)) {
      if (_urlLaunch.filter) {
        const fb = document.querySelector('#filters [data-filters="' + _urlLaunch.filter + '"]');
        if (fb) {
          document.querySelectorAll('#filters button').forEach(b => b.classList.toggle('on', b === fb));
          try { moveSegIndicator(); } catch {}
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => { try { moveSegIndicator(); } catch {} });
        }
        if (_urlLaunch.filter === 'live') {
          liveSub = 'allSports';
          setTimeout(() => { try { if (typeof window.__loadAllLive === 'function') window.__loadAllLive(); render(true); } catch {} }, 120);
        }
      }
      if (window.history && history.replaceState) {
        const cleanUrl = location.pathname + (location.hash || '');
        history.replaceState(null, '', cleanUrl);
      }
    }
  } catch {}

  // Keep PiP window synced on every slate render if popped out
  if (typeof registerPostRenderHook === 'function') {
    registerPostRenderHook(() => {
      try { if (pipWin && !pipWin.closed) window.__v24SyncPiP(); } catch {}
    });
  }
})();

// === donut-scrubber ===
(function donutScrubberModule() {
  const REG = new Map();
  const MAX_REG = 8;
  const DRAG_THRESH = 8;

  window.__donutRegisterScrub = function (uid, payload) {
    if (!uid || !payload) return;
    REG.set(uid, payload);
    if (REG.size > MAX_REG) {
      const oldest = REG.keys().next().value;
      if (oldest && oldest !== uid) REG.delete(oldest);
    }
  };

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  function renderAt(card, idx, isReset) {
    if (!card || !card.isConnected) return;
    const uid = card.dataset.donutUid;
    const d = uid ? REG.get(uid) : null;
    if (!d || !d.pts.length) return;
    const clamped = clamp(Math.round(idx), 0, d.pts.length - 1);
    const p = d.pts[clamped];
    const stage = card.querySelector('.donut-ch-stage');
    if (!stage) return;

    const fx = d.pts.length > 1 ? (clamped / (d.pts.length - 1)) : 0;
    const xPct = ((d.padX + fx * d.innerW) / d.W) * 100;
    const yPct = ((d.padY + (1 - p.h) * d.innerH) / d.Ht) * 100;

    const needle = stage.querySelector('.donut-needle');
    const dot = stage.querySelector('.donut-needle-dot');
    const callout = stage.querySelector('.donut-callout');
    if (needle) needle.style.left = xPct.toFixed(3) + '%';
    if (dot) {
      dot.style.left = xPct.toFixed(3) + '%';
      dot.style.top = yPct.toFixed(3) + '%';
    }

    const hPct = Math.round(p.h * 100);
    const aPct = 100 - hPct;
    const isDefault = !!isReset || clamped === d.defaultIdx;

    if (callout) {
      callout.classList.toggle('is-tp', !!p.tp);
      callout.classList.toggle('is-flip', !p.tp && !!p.flip);
      const tmA = callout.querySelector('[data-co-a]');
      const tmH = callout.querySelector('[data-co-h]');
      const metaL = callout.querySelector('[data-co-when]');
      const metaR = callout.querySelector('[data-co-score]');
      if (tmA) {
        tmA.textContent = d.away + ' ' + aPct + '%';
        tmA.classList.toggle('lead', aPct >= hPct);
      }
      if (tmH) {
        tmH.textContent = d.home + ' ' + hPct + '%';
        tmH.classList.toggle('lead', hPct >= aPct);
      }
      if (metaL) metaL.textContent = p.when || ('Play ' + (clamped + 1) + '/' + d.pts.length);
      if (metaR) metaR.textContent = p.score || (p.tp ? '⚡ Turning Pt' : p.flip ? '◆ Lead Flip' : '');

      // Edge-clamp callout horizontally inside stage bounds
      const sw = stage.clientWidth;
      const cw = callout.offsetWidth;
      if (sw > 0 && cw > 0) {
        const px = (xPct / 100) * sw;
        const half = cw / 2;
        const clampedPx = clamp(px, half + 4, Math.max(half + 4, sw - half - 4));
        callout.style.left = clampedPx.toFixed(1) + 'px';
      } else {
        callout.style.left = clamp(xPct, 22, 78).toFixed(2) + '%';
      }
    }

    // Update play caption in place (no innerHTML rebuild)
    const bar = card.querySelector('.donut-play-bar');
    if (bar) {
      bar.classList.toggle('is-tp', !!p.tp);
      bar.classList.toggle('is-flip', !p.tp && !!p.flip);
      const tagEl = bar.querySelector('[data-play-tag]');
      const idxEl = bar.querySelector('[data-play-idx]');
      const txtEl = bar.querySelector('[data-play-txt]');
      if (tagEl) tagEl.textContent = p.tp ? '⚡ Turning Point' : p.flip ? '◆ Lead Flip' : (isDefault ? 'Momentum' : 'Play Readout');
      if (idxEl) idxEl.textContent = 'Play ' + (clamped + 1) + '/' + d.pts.length;
      if (txtEl) txtEl.textContent = p.t || (p.when ? (p.when + (p.score ? ' · ' + p.score : '')) : (d.away + ' ' + aPct + '% vs ' + d.home + ' ' + hPct + '%'));
    }

    const resetBtn = card.querySelector('[data-donut-scrub-reset]');
    if (resetBtn) resetBtn.hidden = isDefault;
    card.dataset.donutCur = String(clamped);
  }

  function idxFromClientX(stage, card, clientX) {
    const uid = card.dataset.donutUid;
    const d = uid ? REG.get(uid) : null;
    if (!d || d.pts.length < 2) return 0;
    const rect = stage.getBoundingClientRect();
    if (!rect.width) return 0;
    // Account for SVG horizontal padding edge-to-edge
    const padFrac = d.padX / d.W;
    const usableLeft = rect.left + rect.width * padFrac;
    const usableW = rect.width * (1 - 2 * padFrac);
    if (usableW <= 0) return 0;
    const fx = clamp((clientX - usableLeft) / usableW, 0, 1);
    return Math.round(fx * (d.pts.length - 1));
  }

  let drag = null;

  function endDrag(e, isTap) {
    if (!drag) return;
    if (e && drag.pid != null && e.pointerId != null && e.pointerId !== drag.pid) return;
    const cur = drag;
    drag = null;
    cur.stage.classList.remove('is-scrubbing');
    try {
      if (cur.captured && cur.stage.hasPointerCapture && cur.stage.hasPointerCapture(cur.pid)) {
        cur.stage.releasePointerCapture(cur.pid);
      }
    } catch {}
    if (isTap && !cur.intent && cur.card.isConnected) {
      renderAt(cur.card, idxFromClientX(cur.stage, cur.card, cur.startX), false);
    }
  }

  // Only capture on .donut-ch-stage (excludes .wp-ch-axis labels!)
  document.addEventListener('pointerdown', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    const stage = t.closest('.donut-ch-stage');
    if (!stage) return;
    const card = stage.closest('[data-donut-uid]');
    if (!card) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const isMouse = e.pointerType === 'mouse';
    drag = {
      stage,
      card,
      pid: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      intent: isMouse ? 'h' : null,
      captured: false,
    };
    if (isMouse) {
      e.preventDefault();
      e.stopPropagation();
      stage.classList.add('is-scrubbing');
      try { stage.setPointerCapture(e.pointerId); drag.captured = true; } catch {}
      renderAt(card, idxFromClientX(stage, card, e.clientX), false);
    }
  }, true);

  // Prevent sheet/tab swipe handlers on dialog#detail from stealing horizontal chart drags
  document.addEventListener('touchstart', e => {
    if (e.target && e.target.closest && e.target.closest('.donut-ch-stage')) e.stopPropagation();
  }, { passive: true, capture: true });

  document.addEventListener('pointermove', e => {
    if (!drag) return;
    if (!drag.stage.isConnected || !drag.card.isConnected) { drag = null; return; }
    if (drag.pid != null && e.pointerId !== drag.pid) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { endDrag(e, false); return; }

    if (!drag.intent) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (Math.hypot(dx, dy) < DRAG_THRESH) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        drag.intent = 'h';
        drag.stage.classList.add('is-scrubbing');
        try { drag.stage.setPointerCapture(drag.pid); drag.captured = true; } catch {}
      } else {
        // Vertical scroll intent: release immediately so sheet scrolls natively
        drag = null;
        return;
      }
    }
    if (drag.intent === 'h') {
      if (e.cancelable) e.preventDefault();
      renderAt(drag.card, idxFromClientX(drag.stage, drag.card, e.clientX), false);
    }
  }, true);

  document.addEventListener('pointerup', e => endDrag(e, true), true);
  document.addEventListener('pointercancel', e => endDrag(e, false), true);
  document.addEventListener('lostpointercapture', e => endDrag(e, false), true);

  document.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    const jump = t.closest('[data-donut-jump]');
    if (jump) {
      e.preventDefault(); e.stopPropagation();
      const card = jump.closest('[data-donut-uid]');
      renderAt(card, +jump.dataset.donutJump || 0, false);
      return;
    }
    const rst = t.closest('[data-donut-scrub-reset]');
    if (rst) {
      e.preventDefault(); e.stopPropagation();
      const card = rst.closest('[data-donut-uid]');
      const d = card && REG.get(card.dataset.donutUid);
      renderAt(card, d ? d.defaultIdx : 0, true);
    }
  }, true);

  document.addEventListener('dblclick', e => {
    const stage = e.target && e.target.closest && e.target.closest('.donut-ch-stage');
    if (!stage) return;
    const card = stage.closest('[data-donut-uid]');
    const d = card && REG.get(card.dataset.donutUid);
    renderAt(card, d ? d.defaultIdx : 0, true);
  });

  // Expose initializer so newly inserted charts clamp their callout after layout
  window.__donutInitScrubCard = function (root) {
    const card = root && (root.matches?.('[data-donut-uid]') ? root : root.querySelector?.('[data-donut-uid]'));
    if (!card) return;
    const d = REG.get(card.dataset.donutUid);
    if (!d) return;
    requestAnimationFrame(() => renderAt(card, d.defaultIdx, true));
  };
})();
