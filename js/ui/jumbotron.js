'use strict';
// LK-SPLIT v2.12.0: js/ui/jumbotron.js (jumbotron, living-motion)

// === jumbotron ===
(function jumbotronModule() {
  if (typeof FEATURES === 'undefined' || !FEATURES.jumbotron) return;

  const PREF_KEY = 'jb-prefs-v1';
  const IDLE_MS = 4000;
  const DWELL_MS = 50000;
  const HYSTERESIS = 28;
  const PULSE_MS = 12000;
  const SHIFT_MS = 240000; // 4-minute subtle anti-burn-in pixel shift
  const SHIFT_STEPS = [[0,0],[2,1],[3,-1],[1,-2],[-2,-2],[-3,1],[-1,2],[2,2]];
  const FB_SPORTS = new Set(['nfl', 'cfb']);
  const TEAM_SPORTS = new Set(['nfl', 'cfb', 'nba', 'nhl', 'mlb']);

  const saved = load(PREF_KEY, null) || {};
  const S = {
    open: false,
    mode: saved.mode === 'isolate' ? 'isolate' : 'redzone', // 'isolate' | 'redzone'
    isoLayout: [1, 2, 4, 6, 8].includes(saved.isoLayout) ? saved.isoLayout : 2,
    isoKeys: Array.isArray(saved.isoKeys) ? saved.isoKeys.slice(0, 8) : [],
    isoManual: !!saved.isoManual,
    rzScope: saved.rzScope === 'all' ? 'all' : 'football',  // 'football' | 'all'
    sportFilter: (saved.sportFilter && TEAM_SPORTS.has(saved.sportFilter)) ? saved.sportFilter : 'all',
    stateFilter: ['live', 'hot', 'pinned'].includes(saved.stateFilter) ? saved.stateFilter : 'live',
    autoSwitch: saved.autoSwitch !== false,
    showTicker: saved.showTicker !== false,
    barClean: !!saved.barClean,
    pinnedKey: null,
    heroKey: null,
    heroSince: 0,
    pickerOpen: false,
    simActive: false,
    shiftIdx: 0,
  };

  // Internal change/pulse tracking (visual only — zero audio)
  const scoreMemo = new Map(); // key -> { a, h, rz, imp, scorePulseUntil, rzPulseUntil, impPulseUntil }
  let root = null, idleTimer = 0, uiTimer = 0, shiftTimer = 0;
  let lastShownKeys = new Set();

  function persist() {
    save(PREF_KEY, {
      mode: S.mode,
      isoLayout: S.isoLayout,
      isoKeys: S.isoKeys,
      isoManual: !!S.isoManual,
      rzScope: S.rzScope,
      sportFilter: S.sportFilter,
      stateFilter: S.stateFilter,
      autoSwitch: S.autoSwitch,
      showTicker: S.showTicker,
      barClean: S.barClean,
    });
  }

  

  // Collect live games strictly from existing pools (ZERO new API calls)
  let jbBoardScope = null;
  function syncJumbotronScope() {
    const scope = (filter === 'live' && liveSub === 'allSports') ? 'all' : sport;
    if (scope === jbBoardScope) return;
    jbBoardScope = scope;
    S.sportFilter = scope;
    S.pinnedKey = null;
    S.heroKey = null;
    if (scope !== 'all') {
      S.isoKeys = [];
      S.isoManual = false;
    }
  }

  function collectLiveGames() {
    const map = new Map();
    const add = (g, sp) => {
      if (!g || g.state !== 'in' || !Array.isArray(g.teams) || g.teams.length < 2) return;
      const s = sp || g._laSport || (typeof sport === 'string' ? sport : '');
      if (!TEAM_SPORTS.has(s)) return;
      const key = s + ':' + String(g.id);
      if (!map.has(key)) map.set(key, { key, sp: s, g });
    };
    
    if (window.__allLivePool && typeof window.__allLivePool.entries === 'function') {
      for (const [k, g] of window.__allLivePool.entries()) {
        const sp = g?._laSport || String(k).split(':')[0];
        add(g, sp);
      }
    }
    if (Array.isArray(games)) {
      for (const g of games) add(g, g._laSport || sport);
    }
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const [sp, mem] of Object.entries(SPORT_MEM)) {
        if (!TEAM_SPORTS.has(sp) || !mem || !Array.isArray(mem.games)) continue;
        for (const g of mem.games) add(g, sp);
      }
    }
    return [...map.values()];
  }

  // Collect upcoming marquee games strictly from existing caches for Off-Hours Jumbotron (ZERO new API calls)
  function collectUpcomingGames() {
    const map = new Map();
    const now = Date.now();
    const add = (g, sp) => {
      if (!g || g.state !== 'pre' || !Array.isArray(g.teams) || g.teams.length < 2) return;
      const s = sp || g._laSport || sport;
      if (!TEAM_SPORTS.has(s)) return;
      const ts = g.date instanceof Date ? g.date.getTime() : Date.parse(g.date);
      if (!Number.isFinite(ts) || ts < now - 15 * 60000) return;
      const key = s + ':' + String(g.id);
      if (!map.has(key)) map.set(key, { key, sp: s, g, ts });
    };
    if (Array.isArray(games)) for (const g of games) add(g, g._laSport || sport);
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const [sp, mem] of Object.entries(SPORT_MEM)) {
        if (!TEAM_SPORTS.has(sp) || !mem || !Array.isArray(mem.games)) continue;
        for (const g of mem.games) add(g, sp);
      }
    }
    const list = [...map.values()];
    list.sort((a, b) => {
      // Earliest upcoming first, prioritizing Football & favorites within the same 3-hour window.
      // Unknown kickoff times stay after the timed games on that same day.
      const dayA = a.g.date instanceof Date ? a.g.date.toDateString() : '';
      const dayB = b.g.date instanceof Date ? b.g.date.toDateString() : '';
      const aTbd = typeof klTimeUnknown === 'function' && klTimeUnknown(a.g);
      const bTbd = typeof klTimeUnknown === 'function' && klTimeUnknown(b.g);
      if (dayA && dayA === dayB && aTbd !== bTbd) return aTbd ? 1 : -1;
      const bucketA = Math.floor((a.ts - now) / (3 * 3600000));
      const bucketB = Math.floor((b.ts - now) / (3 * 3600000));
      if (bucketA !== bucketB) return bucketA - bucketB;
      const favA = a.g.teams.some(t => isFavSafe(t.name, a.sp)) ? 1 : 0;
      const favB = b.g.teams.some(t => isFavSafe(t.name, b.sp)) ? 1 : 0;
      if (favA !== favB) return favB - favA;
      const fbA = FB_SPORTS.has(a.sp) ? 1 : 0, fbB = FB_SPORTS.has(b.sp) ? 1 : 0;
      if (fbA !== fbB) return fbB - fbA;
      return a.ts - b.ts;
    });
    return list;
  }

  // Collect recent finals strictly from existing in-memory caches for Q4 Quad Wall auto-fill (ZERO new API calls)
  function collectRecentFinals() {
    const map = new Map();
    const now = Date.now();
    const add = (g, sp) => {
      if (!g || g.state !== 'post' || !Array.isArray(g.teams) || g.teams.length < 2) return;
      const s = sp || g._laSport || sport;
      if (!TEAM_SPORTS.has(s)) return;
      const ts = g.date instanceof Date ? g.date.getTime() : Date.parse(g.date);
      if (Number.isFinite(ts) && now - ts > 36 * 3600000) return;
      const key = s + ':' + String(g.id);
      if (!map.has(key)) map.set(key, { key, sp: s, g, ts: Number.isFinite(ts) ? ts : 0 });
    };
    if (Array.isArray(games)) for (const g of games) add(g, g._laSport || sport);
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const [sp, mem] of Object.entries(SPORT_MEM)) {
        if (!TEAM_SPORTS.has(sp) || !mem || !Array.isArray(mem.games)) continue;
        for (const g of mem.games) add(g, sp);
      }
    }
    const list = [...map.values()];
    list.sort((a, b) => {
      const favA = a.g.teams.some(t => isFavSafe(t.name, a.sp)) ? 1 : 0;
      const favB = b.g.teams.some(t => isFavSafe(t.name, b.sp)) ? 1 : 0;
      if (favA !== favB) return favB - favA;
      return (b.ts || 0) - (a.ts || 0);
    });
    return list;
  }

  function isFavSafe(nm, sp) {
    try {
      const key = sp || (typeof sport === 'string' ? sport : '');
      const list = (typeof favs !== 'undefined' && favs) ? favs[key] : null;
      return Array.isArray(list) && list.includes(nm);
    } catch { return false; }
  }

  function safeRedZone(g, sp) {
    if (!FB_SPORTS.has(sp)) return false;
    try {
      const tagged = g._laSport === sp ? g : Object.assign({}, g, { _laSport: sp });
      if (typeof isRedZoneGame === 'function' && isRedZoneGame(tagged)) return true;
    } catch {}
    return false;
  }

  function safeImpact(g, sp) {
    if (!FB_SPORTS.has(sp)) return null;
    try {
      const tagged = g._laSport === sp ? g : Object.assign({}, g, { _laSport: sp });
      return typeof fbImpactState === 'function' ? fbImpactState(tagged) : null;
    } catch { return null; }
  }

  // Reuses cross-sport isCrunchGame(g, sp) directly
  function safeCrunch(g, sp) {
    try {
      if (typeof isCrunchGame === 'function') return !!isCrunchGame(g, sp);
    } catch {}
    return false;
  }

  function updatePulses(items) {
    const now = Date.now();
    for (const it of items) {
      const a = parseFloat(it.g.teams?.[0]?.score) || 0;
      const h = parseFloat(it.g.teams?.[1]?.score) || 0;
      const rz = safeRedZone(it.g, it.sp);
      const imp = safeImpact(it.g, it.sp);
      const impKey = imp ? (imp.kind + ':' + imp.detail) : '';
      const prev = scoreMemo.get(it.key);
      if (!prev) {
        scoreMemo.set(it.key, { a, h, rz, impKey, scorePulseUntil: 0, rzPulseUntil: 0, impPulseUntil: imp ? now + PULSE_MS : 0 });
      } else {
        if (a !== prev.a || h !== prev.h) prev.scorePulseUntil = now + PULSE_MS;
        if (rz && !prev.rz) prev.rzPulseUntil = now + PULSE_MS;
        if (impKey && impKey !== prev.impKey) prev.impPulseUntil = now + PULSE_MS;
        prev.a = a; prev.h = h; prev.rz = rz; prev.impKey = impKey;
      }
    }
  }

  function computeHeat(it) {
    const now = Date.now();
    const { g, sp, key } = it;
    const rz = safeRedZone(g, sp);
    const crunch = safeCrunch(g, sp);
    const imp = safeImpact(g, sp);
    const memo = scoreMemo.get(key) || {};
    const scoreHot = memo.scorePulseUntil > now;
    const rzFresh = memo.rzPulseUntil > now;
    const impHot = !!imp || memo.impPulseUntil > now;

    let heat = 10;
    if (scoreHot) heat += 140;
    if (rz) {
      const yl = Number(g.sit?.yl);
      heat += 120 + (Number.isFinite(yl) && yl > 0 && yl <= 20 ? (21 - yl) * 2.4 : 18);
      if (Number(g.sit?.down) >= 3) heat += 24;
    }
    if (rzFresh) heat += 30;
    if (impHot) heat += 95;
    if (crunch) heat += 105;
    if (sp === 'nhl' && g.sit?.pp) heat += 42;
    if (sp === 'mlb' && g.sit?.on1 && g.sit?.on2 && g.sit?.on3) heat += 65;

    const a = parseFloat(g.teams?.[0]?.score), h = parseFloat(g.teams?.[1]?.score);
    if (Number.isFinite(a) && Number.isFinite(h)) {
      const margin = Math.abs(a - h);
      if (FB_SPORTS.has(sp)) heat += Math.max(0, 28 - margin * 2);
      else if (sp === 'nba') heat += Math.max(0, 22 - margin);
      else heat += Math.max(0, 24 - margin * 6);
    }
    if ((+g.period || 0) >= 4) heat += 14;
    // v2.10 Smarter Auto-Director: weight ★ pinned teams, late upsets/comebacks & momentum swings
    const isPinnedTm = g.teams.some(t => isFavSafe(t.name, sp));
    if (isPinnedTm) heat += 48;
    let radar = null;
    try { radar = window.__jellybean && window.__jellybean.radarFor ? window.__jellybean.radarFor(g, sp) : null; } catch {}
    if (radar && (radar.upset || radar.comeback)) heat += 55;
    try {
      const lmRec = window.__livingMotion && window.__livingMotion.stateFor ? window.__livingMotion.stateFor(key) : null;
      if (lmRec && lmRec.runVerified && lmRec.runPts >= (sp === 'nba' ? 8 : (FB_SPORTS.has(sp) ? 10 : 3))) heat += 35;
      if (lmRec && lmRec.leadChanges >= 2) heat += 24;
    } catch {}
    return { heat, rz, crunch, imp, scoreHot, rzFresh, impHot, isPinnedTm, radar };
  }

  function selectRedZoneOrder(items) {
    const now = Date.now();
    const scored = items.map(it => Object.assign({}, it, computeHeat(it)));
    scored.sort((a, b) => b.heat - a.heat);
    if (!scored.length) {
      S.heroKey = null; S.pinnedKey = null;
      return { layout: 'empty', hero: null, dual: null, rail: [], all: [] };
    }

    // Validate pinned key
    if (S.pinnedKey && !scored.some(x => x.key === S.pinnedKey)) {
      S.pinnedKey = null;
      S.autoSwitch = true;
    }

    // J5 Hero + Rail keeps one stadium hero and puts every other live game on the rail,
    // including a second red-zone game. The approved J5 mockups use that layout.

    // Determine Hero Spotlight with 50s minimum dwell lock + hysteresis
    let hero = scored.find(x => x.key === S.pinnedKey) || null;
    if (!hero) {
      const cur = scored.find(x => x.key === S.heroKey) || null;
      const top = scored[0];
      if (!cur) {
        hero = top;
        S.heroKey = hero.key;
        S.heroSince = now;
      } else if (!S.autoSwitch) {
        hero = cur;
      } else {
        const elapsed = now - (S.heroSince || 0);
        const curHot = cur.rz || cur.crunch || cur.scoreHot || cur.impHot;
        const topHot = top.rz || top.crunch || top.scoreHot || top.impHot;
        const canSwitch = elapsed >= DWELL_MS && (
          top.heat >= cur.heat + HYSTERESIS || (!curHot && topHot)
        );
        if (top.key !== cur.key && canSwitch) {
          hero = top;
          S.heroKey = hero.key;
          S.heroSince = now;
        } else {
          hero = cur;
        }
      }
    }

    const rail = scored.filter(x => x.key !== hero.key);
    return { layout: rail.length ? 'rz-hero' : 'iso-1', hero, dual: null, rail, all: scored };
  }

  function hexRgba(col, alpha) {
    const hx = typeof rtHex === 'function' ? rtHex(col) : (/#[0-9a-f]{6}/i.test(col || '') ? col : '#334155');
    const n = parseInt(hx.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
  }

  function teamLogoHTML(t, size) {
    const src = t?.logo ? (typeof espnImg === 'function' ? espnImg(t.logo, size || 160) : t.logo) : '';
    const ini = String(t?.name || '?').slice(0, 3).toUpperCase();
    const bg = typeof rtHex === 'function' ? rtHex(t?.color) : '#334155';
    if (src) {
      return '<img class="jb-logo" src="' + esc(src) + '" alt="' + esc(t.name) + '" loading="eager" onerror="this.style.display=\'none\'">';
    }
    return '<span class="jb-mono" style="background:' + esc(bg) + '">' + esc(ini) + '</span>';
  }

  function tvBadge(g) {
    const tv = Array.isArray(g.tv) ? (g.tv[0] || '') : String(g.tv || g.net || '').split(',')[0].trim();
    return tv ? '<span class="jb-tv">' + esc(tv) + '</span>' : '';
  }

  function timeoutsHTML(g, sp, idx) {
    if (!FB_SPORTS.has(sp) || !g.sit) return '';
    const n = idx === 0 ? g.sit.awayTO : g.sit.homeTO;
    if (n == null || !Number.isFinite(n) || n < 0 || n > 3) return '';
    let dots = '';
    for (let k = 0; k < 3; k++) dots += '<i class="' + (k < n ? 'on' : '') + '"></i>';
    return '<span class="jb-tos" aria-label="' + n + ' timeouts remaining">' + dots + '</span>';
  }

  function mlbBasesSVG(s) {
    const b1 = s?.on1 ? '#fde047' : 'rgba(148,163,184,.28)';
    const b2 = s?.on2 ? '#fde047' : 'rgba(148,163,184,.28)';
    const b3 = s?.on3 ? '#fde047' : 'rgba(148,163,184,.28)';
    return '<svg class="jb-bases" viewBox="0 0 36 28" aria-hidden="true">'
      + '<rect x="14" y="2" width="8" height="8" transform="rotate(45 18 6)" fill="' + b2 + '"/>'
      + '<rect x="23" y="11" width="8" height="8" transform="rotate(45 27 15)" fill="' + b1 + '"/>'
      + '<rect x="5" y="11" width="8" height="8" transform="rotate(45 9 15)" fill="' + b3 + '"/>'
      + '</svg>';
  }

  function hudHTML(it, compact) {
    const { g, sp, rz, imp } = it;
    const s = g.sit || {};
    const playTxt = s.play ? String(s.play).replace(/\s+/g, ' ').trim() : '';

    if (FB_SPORTS.has(sp)) {
      const [A, H] = g.teams;
      const dd = s.dd || s.ddLong || '';
      const spot = s.posTxt || '';
      const ctx = typeof fbDriveContext === 'function' ? fbDriveContext(g) : null;
      const pos = ctx && ctx.pos != null ? ctx.pos : (typeof hudFieldPos === 'function' ? hudFieldPos(g) : null);
      const possTm = ctx ? ctx.possTeam : g.teams.find(t => s.possId && String(t.tid) === String(s.possId));
      const driveRight = ctx ? ctx.driveRight : !!(possTm && String(possTm.tid) === String(A.tid));
      const caCol = typeof rtHex === 'function' ? rtHex(A.color) : '#38bdf8';
      const chCol = typeof rtHex === 'function' ? rtHex(H.color) : '#ef4444';
      const possCol = possTm ? (typeof rtHex === 'function' ? rtHex(possTm.color) : '#fbbf24') : '#fde047';
      const ballPill = possTm
        ? '<span class="jb-poss-pill" style="--pc:' + esc(possCol) + '">🏈 ' + esc(possTm.name) + ' BALL</span>'
        : '';
      const headL = '<span class="jb-hud-l">' + ballPill + '<span class="jb-dd' + (rz ? ' rz' : '') + '">' + esc(dd || g.detail || 'Live') + '</span></span>';
      const headR = spot ? '<span class="jb-spot' + (rz ? ' rz' : '') + '">' + (rz ? '🔴 ' : '') + esc(spot) + '</span>' : '';
      let bar = '';
      if (pos != null && Number.isFinite(pos)) {
        const fieldFrac = Math.max(0.02, Math.min(0.98, pos / 100));
        const leftPct = (9 + fieldFrac * 82).toFixed(1);
        const rzEl = rz ? ('<span class="jb-field-rz ' + (driveRight ? 'r' : 'l') + '"></span>') : '';
        const ezL = '<span class="jb-fez l" style="--ezc:' + esc(caCol) + '">' + esc(String(A.name || 'AWY').slice(0, 3)) + '</span>';
        const ezR = '<span class="jb-fez r" style="--ezc:' + esc(chCol) + '">' + esc(String(H.name || 'HME').slice(0, 3)) + '</span>';
        const nums = compact ? '' : '<span class="jb-fnums"><i style="left:25.4%">20</i><i style="left:50%">50</i><i style="left:74.6%">20</i></span>';
        const ticks = compact ? '' : '<span class="jb-field-ticks" aria-hidden="true"></span>';
        const arr = possTm ? ('<span class="jb-farr ' + (driveRight ? 'dr' : 'dl') + '" style="left:' + leftPct + '%;--bc:' + esc(possCol) + '"></span>') : '';
        bar = '<div class="jb-field' + (compact ? ' is-sm' : '') + (rz ? ' is-rz' : '') + '" aria-hidden="true">'
          + ezL + ezR + rzEl + ticks + nums + arr
          + '<span class="jb-field-ball" style="left:' + leftPct + '%;--bc:' + esc(possCol) + '"></span></div>';
      }
      const line = playTxt ? '<div class="jb-play">' + esc(playTxt) + '</div>' : '';
      if (!dd && !spot && !playTxt && !possTm) return '';
      return '<div class="jb-hud"><div class="jb-hud-top">' + headL + headR + '</div>' + bar + line + '</div>';
    }

    if (sp === 'mlb') {
      const cnt = (s.balls != null && s.strikes != null) ? (s.balls + '-' + s.strikes) : '';
      const outs = Number(s.outs);
      let outDots = '';
      if (Number.isFinite(outs) && outs >= 0) {
        outDots = '<span class="jb-outs" aria-label="' + outs + ' outs">' + [0,1,2].map(k => '<i class="' + (k < outs ? 'on' : '') + '"></i>').join('') + '</span>';
      }
      const line = playTxt ? '<div class="jb-play">' + esc(playTxt) + '</div>' : '';
      return '<div class="jb-hud"><div class="jb-hud-top"><div class="jb-mlb-hud">' + mlbBasesSVG(s)
        + (cnt ? '<span class="jb-dd">' + esc(cnt) + '</span>' : '')
        + outDots + '</div><span class="jb-spot">' + esc(g.detail || g.clock || '') + '</span></div>' + line + '</div>';
    }

    if (sp === 'nhl') {
      const ppTm = s.ppId ? g.teams.find(t => String(t.tid) === String(s.ppId)) : null;
      const ppPill = s.pp ? '<span class="jb-alert pp">⚡ ' + (ppTm ? esc(ppTm.name) + ' ' : '') + 'PP' + (s.ppClock ? ' ' + esc(s.ppClock) : '') + '</span>' : '';
      const line = playTxt ? '<div class="jb-play">' + esc(playTxt) + '</div>' : '';
      if (!ppPill && !line) return '';
      return '<div class="jb-hud">' + (ppPill ? '<div class="jb-hud-top">' + ppPill + '</div>' : '') + line + '</div>';
    }

    if (!playTxt && !imp) return '';
    return '<div class="jb-hud">' + (playTxt ? '<div class="jb-play">' + esc(playTxt) + '</div>' : '') + '</div>';
  }

  function alertPillHTML(it) {
    const { sp, rz, crunch, imp, scoreHot, g } = it;
    if (scoreHot) return '<span class="jb-alert score">🔥 SCORE!</span>';
    if (imp) return '<span class="jb-alert imp">' + esc(imp.label) + '</span>';
    if (rz) return '<span class="jb-alert rz">🔴 RED ZONE</span>';
    if (crunch) return '<span class="jb-alert crunch">⚡ CRUNCH TIME</span>';
    if (sp === 'nhl' && g.sit?.pp) return '<span class="jb-alert pp">⚡ POWER PLAY</span>';
    if (sp === 'mlb' && g.sit?.on1 && g.sit?.on2 && g.sit?.on3) return '<span class="jb-alert rz">⚾ BASES LOADED</span>';
    return '';
  }

  function oddsPillHTML(g) {
    const bits = [];
    const spread = String(g.spread || '').trim();
    if (spread) bits.push(spread);
    if (g.total !== '' && g.total != null && String(g.total).trim() !== '') bits.push('O/U ' + String(g.total).trim());
    if (!bits.length) return '';
    return '<span class="jb-odds">' + esc(bits.join(' · ')) + '</span>';
  }

  function venueHTML(g) {
    const v = String(g.venue || '').trim();
    if (!v) return '';
    return '<span class="jb-venue">' + esc(v) + '</span>';
  }

  function rankHTML(t) {
    const r = +t?.rank || 0;
    if (!(r >= 1 && r <= 25)) return '';
    return '<span class="jb-rank">#' + r + '</span>';
  }

  function periodLabel(sp, i, regCount) {
    if (i >= regCount) {
      if (sp === 'nhl') return i === regCount ? 'OT' : 'SO';
      return i === regCount ? 'OT' : ((i - regCount + 1) + 'OT');
    }
    if (sp === 'nhl') return 'P' + (i + 1);
    if (sp === 'mlb') return String(i + 1);
    return 'Q' + (i + 1);
  }

  function linescoreHTML(g, sp) {
    const teams = g.teams || [];
    const maxP = Math.max(0, ...teams.map(t => (t.periods || []).length));
    if (!maxP || g.state === 'pre') return '';
    const reg = sp === 'nhl' ? 3 : (sp === 'mlb' ? 9 : 4);
    const cur = +g.period || 0;
    const showHits = sp === 'mlb' && teams.some(t => t.hits != null && Number.isFinite(+t.hits));
    let head = '<tr><th>TEAM</th>';
    for (let i = 0; i < maxP; i++) {
      const on = cur === i + 1 || (sp === 'mlb' && cur === i + 1);
      head += '<th class="' + (on ? 'on' : '') + '">' + periodLabel(sp, i, reg) + '</th>';
    }
    if (showHits) head += '<th>H</th>';
    head += '<th>T</th></tr>';
    const rows = teams.map(t => {
      let row = '<tr><td class="tm">' + esc(t.name || '') + '</td>';
      for (let i = 0; i < maxP; i++) {
        const on = cur === i + 1;
        const val = (t.periods || [])[i];
        row += '<td class="' + (on ? 'on' : '') + '">' + esc(val == null || val === '' ? '–' : val) + '</td>';
      }
      if (showHits) row += '<td>' + esc(t.hits == null ? '–' : t.hits) + '</td>';
      row += '<td class="tot">' + esc(t.score ?? '') + '</td></tr>';
      return row;
    }).join('');
    return '<div class="jb-ls"><table>' + head + rows + '</table></div>';
  }

  function wpPairLocal(g) {
    const src = g.winProb && typeof g.winProb === 'object' ? g.winProb : null;
    let a = g.sit?.wpA, h = g.sit?.wpH;
    if ((a == null || h == null) && src) { a = src.away ?? src.a; h = src.home ?? src.h; }
    a = a == null || a === '' ? null : +a;
    h = h == null || h === '' ? null : +h;
    if (!Number.isFinite(a) || !Number.isFinite(h)) return null;
    if (a > 1 || h > 1) { a /= 100; h /= 100; }
    if (a < 0 || h < 0 || a + h <= 0) return null;
    const sum = a + h;
    const pa = Math.max(0, Math.min(100, Math.round(a / sum * 100)));
    return [pa, 100 - pa];
  }

  function winProbHTML(it) {
    const pair = wpPairLocal(it.g);
    if (!pair) return '';
    const [A, H] = it.g.teams;
    const ca = typeof rtHex === 'function' ? rtHex(A.color) : '#38bdf8';
    const ch = typeof rtHex === 'function' ? rtHex(H.color) : '#f87171';
    return '<div class="jb-wp" aria-label="Win probability">'
      + '<span class="jb-wp-l">' + esc(A.name) + ' ' + pair[0] + '%</span>'
      + '<span class="jb-wp-track"><i style="width:' + pair[0] + '%;background:' + esc(ca) + '"></i><i style="width:' + pair[1] + '%;background:' + esc(ch) + '"></i></span>'
      + '<span class="jb-wp-r">' + esc(H.name) + ' ' + pair[1] + '%</span>'
      + '</div>';
  }

  function shortLeaderVal(v) {
    return String(v || '')
      .split('YDS').join('y')
      .split('CAR').join('car')
      .split('REC').join('rec')
      .split(',').join(' ')
      .split('  ').join(' ')
      .trim();
  }

  function leaderPills(g, limit) {
    const groups = Array.isArray(g.leaders) ? g.leaders : [];
    const pills = [];
    const seen = new Set();
    for (let pass = 0; pass < 3 && pills.length < limit; pass++) {
      for (let i = 0; i < groups.length && pills.length < limit; i++) {
        const L = (groups[i] || [])[pass];
        if (!L || !L.who || !L.val) continue;
        const key = i + ':' + (L.cat || '') + ':' + L.who;
        if (seen.has(key)) continue;
        seen.add(key);
        const cat = String(L.cat || '').toUpperCase();
        pills.push('<span class="jb-lead"><b>' + esc(cat || 'STAT') + '</b> ' + esc(L.who) + ' ' + esc(shortLeaderVal(L.val)) + '</span>');
      }
    }
    return pills;
  }

  function leadersHTML(g) {
    const pills = leaderPills(g, 3);
    if (!pills.length) return '';
    return '<div class="jb-leads">' + pills.join('') + '</div>';
  }

  function railExtraHTML(g) {
    const pills = leaderPills(g, 1);
    if (pills.length) return '<div class="jb-rail-extra">' + pills[0] + '</div>';
    const odds = oddsPillHTML(g);
    return odds ? '<div class="jb-rail-extra">' + odds + '</div>' : '';
  }

  // --- v2.11.2: J5 Stadium LED & Q4 Bold Split helpers ---
  const JB_LED_SEGS = {
    '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc',
    '5': 'afgcd', '6': 'afgecd', '7': 'abc', '8': 'abcdefg', '9': 'abfgcd'
  };
  const JB_LED_POLYS = {
    a: '12,6 50,6 44,15 18,15',
    b: '52,8 57,14 55,47 48,50 45,44 47,16',
    c: '48,54 55,57 53,90 48,96 43,88 45,60',
    d: '12,98 46,98 41,89 17,89',
    e: '8,57 15,54 17,60 15,88 10,96 6,90',
    f: '10,8 16,16 14,44 11,50 5,47 7,14',
    g: '14,52 19,47 43,47 48,52 43,57 19,57'
  };

  function jbLedDigitsSVG(numStr, color) {
    const s = String(numStr ?? '0').replace(/[^0-9]/g, '') || '0';
    const dw = 64, gap = 6;
    const totalW = s.length * dw + Math.max(0, s.length - 1) * gap;
    let parts = '';
    for (let i = 0; i < s.length; i++) {
      const active = JB_LED_SEGS[s[i]] || '';
      let segs = '';
      for (const k in JB_LED_POLYS) {
        if (active.indexOf(k) >= 0) {
          segs += '<polygon points="' + JB_LED_POLYS[k] + '" fill="' + esc(color) + '" stroke="#ffffff" stroke-opacity="0.22" stroke-width="0.6"/>';
        } else {
          segs += '<polygon points="' + JB_LED_POLYS[k] + '" fill="rgba(255,255,255,0.055)"/>';
        }
      }
      parts += '<g transform="translate(' + (i * (dw + gap)) + ',0)">' + segs + '</g>';
    }
    return '<svg viewBox="0 0 ' + totalW + ' 104" aria-hidden="true">' + parts + '</svg>';
  }

  function jbLedColonSVG() {
    return '<svg viewBox="0 0 20 104" aria-hidden="true"><circle cx="10" cy="34" r="5.2" fill="#facc15"/><circle cx="10" cy="70" r="5.2" fill="#facc15"/></svg>';
  }

  function jbLightAccent(hex, fallback) {
    const hx = (typeof rtHex === 'function' ? rtHex(hex) : hex) || fallback || '#fde047';
    if (!/^#[0-9a-f]{6}$/i.test(hx)) return fallback || '#fde047';
    const n = parseInt(hx.slice(1), 16);
    const r = Math.min(255, Math.round(((n >> 16) & 255) * 0.45 + 145));
    const g = Math.min(255, Math.round(((n >> 8) & 255) * 0.45 + 145));
    const b = Math.min(255, Math.round((n & 255) * 0.45 + 145));
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  }

  function jbBulbFrameHTML(innerHTML, caHex, chHex, isRz, attrs) {
    const nH = window.innerWidth <= 450 ? 14 : (window.innerWidth >= 1600 ? 32 : 24);
    const nV = window.innerHeight <= 480 ? 8 : 14;
    let topB = '', botB = '', leftB = '', rightB = '';
    for (let i = 0; i < nH; i++) {
      const c = i % 2 === 0 ? '#fde047' : (i < nH / 2 ? caHex : chHex);
      const b = '<i class="jb-bulb' + (i % 2 ? ' b-odd' : '') + '" style="--bc:' + esc(c) + '"></i>';
      topB += b; botB += b;
    }
    for (let i = 0; i < nV; i++) {
      const cl = i % 2 === 0 ? '#fde047' : caHex;
      const cr = i % 2 === 0 ? '#fde047' : chHex;
      leftB += '<i class="jb-bulb' + (i % 2 ? ' b-odd' : '') + '" style="--bc:' + esc(cl) + '"></i>';
      rightB += '<i class="jb-bulb' + (i % 2 ? ' b-odd' : '') + '" style="--bc:' + esc(cr) + '"></i>';
    }
    return '<article ' + attrs + '>'
      + '<div class="jb-bulb-row" aria-hidden="true">' + topB + '</div>'
      + '<div class="jb-j5-mid">'
      +   '<div class="jb-bulb-col" aria-hidden="true">' + leftB + '</div>'
      +   '<div class="jb-j5-screen">' + innerHTML + '</div>'
      +   '<div class="jb-bulb-col" aria-hidden="true">' + rightB + '</div>'
      + '</div>'
      + '<div class="jb-bulb-row" aria-hidden="true">' + botB + '</div>'
      + '</article>';
  }

  function jbSportStripHTML(it, phoneTall, compactPhone) {
    const { g, sp } = it;
    const [A, H] = g.teams || [];
    if (!A || !H) return '';
    const caHex = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(A) : (typeof rtHex === 'function' ? rtHex(A.color) : '#38bdf8');
    const chHex = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(H) : (typeof rtHex === 'function' ? rtHex(H.color) : '#ef4444');
    const aAb = String(A.name || 'AWY').slice(0, 3).toUpperCase();
    const hAb = String(H.name || 'HME').slice(0, 3).toUpperCase();

    if (FB_SPORTS.has(sp) && typeof window.__f1FieldSVG === 'function') {
      const f1 = window.__f1FieldSVG(g, sp, {
        phoneTall: !!phoneTall,
        compact: !!phoneTall,
        showLegend: !phoneTall && window.innerHeight > 500,
        viewH: phoneTall ? (compactPhone ? 96 : 204) : (window.innerHeight <= 480 ? 78 : 70)
      });
      if (f1) return '<div class="jb-j5-graphic">' + f1 + '</div>';
    }

    if (sp === 'nba' || sp === 'cbb' || sp === 'wnba' || sp === 'ncaab' || sp === 'ncaam') {
      const pair = wpPairLocal(g);
      const pctH = pair ? pair[1] : 50;
      const courtH = phoneTall ? 400 : 62;
      const midY = Math.round(courtH / 2);
      const paintY = phoneTall ? 48 : 12;
      const paintH = phoneTall ? 304 : 38;
      const barW = Math.round(Math.abs(pctH - 50) * 3.8);
      const barX = pctH >= 50 ? 300 : (300 - barW);
      const barC = pctH >= 50 ? chHex : caHex;
      const ballX = Math.max(96, Math.min(504, Math.round(300 + (pctH - 50) * 3.2)));
      return '<div class="jb-j5-graphic"><svg class="f1-svg" viewBox="0 0 600 ' + courtH + '" preserveAspectRatio="' + (phoneTall ? 'none' : 'xMidYMid meet') + '" role="img" aria-label="Live basketball court">'
        + '<rect x="0" y="0" width="600" height="' + courtH + '" fill="#231b14"/>'
        + '<rect x="0" y="' + paintY + '" width="80" height="' + paintH + '" fill="' + esc(caHex) + '" fill-opacity="0.65" stroke="rgba(255,255,255,.48)" stroke-width="1.4"/>'
        + '<rect x="520" y="' + paintY + '" width="80" height="' + paintH + '" fill="' + esc(chHex) + '" fill-opacity="0.65" stroke="rgba(255,255,255,.48)" stroke-width="1.4"/>'
        + '<line x1="300" y1="0" x2="300" y2="' + courtH + '" stroke="rgba(255,255,255,.38)" stroke-width="1.6"/>'
        + '<circle cx="300" cy="' + midY + '" r="' + (phoneTall ? 52 : 18) + '" fill="none" stroke="rgba(255,255,255,.38)" stroke-width="1.6"/>'
        + '<path d="M0,4 Q128,' + midY + ' 0,' + (courtH - 4) + '" fill="none" stroke="rgba(255,255,255,.30)" stroke-width="1.4"/>'
        + '<path d="M600,4 Q472,' + midY + ' 600,' + (courtH - 4) + '" fill="none" stroke="rgba(255,255,255,.30)" stroke-width="1.4"/>'
        + (barW > 4 ? '<rect x="' + barX + '" y="' + (courtH - 11) + '" width="' + barW + '" height="6" rx="3" fill="' + esc(barC) + '"/>' : '')
        + '<circle cx="' + ballX + '" cy="' + midY + '" r="8" fill="#fb923c" stroke="#ffffff" stroke-width="1.8"/>'
        + '<text x="40" y="' + (midY + 5) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="15" font-weight="900" fill="#ffffff">' + esc(aAb) + '</text>'
        + '<text x="560" y="' + (midY + 5) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="15" font-weight="900" fill="#ffffff">' + esc(hAb) + '</text>'
        + '</svg></div>';
    }

    if (sp === 'nhl') {
      const s = g.sit || {};
      const ppTm = s.ppId ? g.teams.find(t => String(t.tid) === String(s.ppId)) : null;
      const ppHome = ppTm && String(ppTm.tid) === String(H.tid);
      const ppBadge = s.pp
        ? '<rect x="' + (ppHome ? '404' : '82') + '" y="4" width="114" height="16" rx="4" fill="#facc15"/><text x="' + (ppHome ? '461' : '139') + '" y="15" text-anchor="middle" font-family="system-ui,sans-serif" font-size="10" font-weight="900" fill="#0b1220">' + esc((ppTm ? ppTm.name + ' ' : '') + 'PP' + (s.ppClock ? ' ' + s.ppClock : '')) + '</text>'
        : '';
      const rinkH = phoneTall ? 280 : 60;
      const rinkMid = Math.round(rinkH / 2);
      const ppBadgeTall = s.pp
        ? '<rect x="' + (ppHome ? '404' : '82') + '" y="' + (phoneTall ? 10 : 4) + '" width="114" height="' + (phoneTall ? 22 : 16) + '" rx="4" fill="#facc15"/><text x="' + (ppHome ? '461' : '139') + '" y="' + (phoneTall ? 26 : 15) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="' + (phoneTall ? 13 : 10) + '" font-weight="900" fill="#0b1220">' + esc((ppTm ? ppTm.name + ' ' : '') + 'PP' + (s.ppClock ? ' ' + s.ppClock : '')) + '</text>'
        : '';
      return '<div class="jb-j5-graphic"><svg class="f1-svg" viewBox="0 0 600 ' + rinkH + '" preserveAspectRatio="' + (phoneTall ? 'none' : 'xMidYMid meet') + '" style="border-radius:14px;background:#0f2036" role="img" aria-label="Live hockey rink">'
        + '<rect x="0" y="0" width="600" height="' + rinkH + '" rx="14" fill="#10253f"/>'
        + (s.pp ? '<rect x="' + (ppHome ? '400' : '0') + '" y="0" width="200" height="' + rinkH + '" fill="' + esc(ppHome ? chHex : caHex) + '" fill-opacity="0.32"/>' : '')
        + '<line x1="54" y1="0" x2="54" y2="' + rinkH + '" stroke="#ef4444" stroke-width="1.8" stroke-opacity="0.72"/>'
        + '<line x1="546" y1="0" x2="546" y2="' + rinkH + '" stroke="#ef4444" stroke-width="1.8" stroke-opacity="0.72"/>'
        + '<line x1="205" y1="0" x2="205" y2="' + rinkH + '" stroke="#3b82f6" stroke-width="2.6"/>'
        + '<line x1="395" y1="0" x2="395" y2="' + rinkH + '" stroke="#3b82f6" stroke-width="2.6"/>'
        + '<line x1="300" y1="0" x2="300" y2="' + rinkH + '" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 3"/>'
        + '<circle cx="300" cy="' + rinkMid + '" r="' + (phoneTall ? 28 : 14) + '" fill="none" stroke="#3b82f6" stroke-width="1.6"/>'
        + '<circle cx="' + (s.pp ? (ppHome ? '468' : '132') : '300') + '" cy="' + (rinkMid + 4) + '" r="6.5" fill="#111827" stroke="#facc15" stroke-width="2.2"/>'
        + '<text x="27" y="' + (rinkMid + 5) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="' + (phoneTall ? 22 : 14) + '" font-weight="900" fill="#ffffff">' + esc(aAb) + '</text>'
        + '<text x="573" y="' + (rinkMid + 5) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="' + (phoneTall ? 22 : 14) + '" font-weight="900" fill="#ffffff">' + esc(hAb) + '</text>'
        + ppBadgeTall
        + '</svg></div>';
    }

    const h = hudHTML(it, false);
    return h ? '<div class="jb-j5-graphic">' + h + '</div>' : '';
  }

  function jbCrawlHTML(it, allLive) {
    const { g, sp, key } = it;
    const s = g.sit || {};
    const bits = [];
    const dd = String(s.dd || s.ddLong || '').trim();
    const spot = String(s.posTxt || '').trim();
    const play = String(s.play || g.lp || '').replace(/\s+/g, ' ').trim();
    if (dd) bits.push(dd + (spot && dd.indexOf(spot) < 0 ? ' at ' + spot : ''));
    if (play) bits.push(play);
    const others = (Array.isArray(allLive) ? allLive : []).filter(x => x && x.key !== key).slice(0, 6);
    for (const o of others) {
      const [oa, oh] = o.g.teams || [];
      if (!oa || !oh) continue;
      bits.push(o.sp.toUpperCase() + ': ' + oa.name + ' ' + (oa.score ?? '0') + '–' + (oh.score ?? '0') + ' ' + oh.name + ' (' + (o.g.detail || o.g.clock || 'LIVE') + ')');
    }
    if (!bits.length) bits.push(sp.toUpperCase() + ' LIVE · ' + (g.teams[0].full || g.teams[0].name) + ' vs ' + (g.teams[1].full || g.teams[1].name));
    const txt = bits.join('  •  ');
    return '<div class="jb-crawl" tabindex="0" data-jb-crawl="1" aria-label="Play-by-play ticker (hover or focus to pause)">'
      + '<span class="jb-crawl-badge">PLAY-BY-PLAY</span>'
      + '<div class="jb-crawl-viewport"><div class="jb-crawl-track"><span>' + esc(txt) + '</span><span aria-hidden="true">' + esc(txt) + '</span></div></div>'
      + '</div>';
  }

  function jbPostseasonChipHTML(g, sp) {
    const po = typeof klPostseasonInfo === 'function' ? klPostseasonInfo(g, sp) : null;
    if (!po || !po.chip) return '';
    const cls = po.kind === 'fcs' ? 'c2-fcs-chip' : (po.kind === 'bowl' ? 'c2-bowl-chip' : 'c2-playoff-chip');
    return '<span class="' + cls + '">' + esc(po.chip) + '</span>';
  }

  function q4WatermarkHTML(t) {
    const src = t?.logo ? (typeof espnImg === 'function' ? espnImg(t.logo, 320) : t.logo) : '';
    const ab = String(t?.name || '?').slice(0, 3).toUpperCase();
    if (src) {
      return '<img class="jb-q4-wm-img" src="' + esc(src) + '" alt="" aria-hidden="true" loading="eager" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.hidden=false">'
        + '<span class="jb-q4-wm-fb" aria-hidden="true" hidden>' + esc(ab) + '</span>';
    }
    return '<span class="jb-q4-wm-fb" aria-hidden="true">' + esc(ab) + '</span>';
  }

  function fmtShortCountdown(ms) {
    const mins = Math.max(1, Math.round(ms / 60000));
    if (mins < 60) return mins + 'm';
    const h = Math.floor(mins / 60), m = mins % 60;
    return h + 'h' + (m ? ' ' + m + 'm' : '');
  }

  function quadTileHTML(it) {
    const { g, sp, key } = it;
    const [A, H] = g.teams;
    const caHex = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(A) : (typeof rtHex === 'function' ? rtHex(A.color) : '#154734');
    const chHex = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(H) : (typeof rtHex === 'function' ? rtHex(H.color) : '#c48b06');
    const isPre = g.state === 'pre';
    const isPost = g.state === 'post';
    const rz = !isPre && !isPost && (it.rz || safeRedZone(g, sp));
    const sA = parseFloat(A.score), sH = parseFloat(H.score);
    const aLead = !isPre && Number.isFinite(sA) && Number.isFinite(sH) && sA > sH;
    const hLead = !isPre && Number.isFinite(sA) && Number.isFinite(sH) && sH > sA;
    const tied = !isPre && Number.isFinite(sA) && Number.isFinite(sH) && sA === sH;
    const possA = !isPre && !isPost && FB_SPORTS.has(sp) && g.sit?.possId && String(g.sit.possId) === String(A.tid);
    const possH = !isPre && !isPost && FB_SPORTS.has(sp) && g.sit?.possId && String(g.sit.possId) === String(H.tid);
    const jbFinalBlocked = isPost && !!(window.__jellybean && window.__jellybean.isSpoilerBlocked && window.__jellybean.isSpoilerBlocked(sp, key));

    let topL = '', centerHTML = '', story = '';
    if (isPre) {
      const ts = it.ts || (g.date instanceof Date ? g.date.getTime() : Date.parse(g.date));
      const tbd = typeof klTimeUnknown === 'function' && klTimeUnknown(g);
      const diff = Number.isFinite(ts) ? (ts - Date.now()) : 0;
      const cdStr = tbd
        ? ((typeof klDaysOnlyLabel === 'function' && klDaysOnlyLabel(g)) || 'TBD')
        : (diff > 60000 ? fmtShortCountdown(diff) : 'SOON');
      const when = tbd
        ? ((typeof dayText === 'function' && g.date instanceof Date ? dayText(g.date).replace(/,/g, '') + ' · TBD' : 'TBD'))
        : (Number.isFinite(ts) ? new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : (g.detail || 'Upcoming'));
      const od = [g.spread, g.total ? ('O/U ' + g.total) : ''].filter(Boolean).join(' · ');
      topL = '<span class="jb-tv" style="background:rgba(14,165,233,.32);border-color:#38bdf8;color:#e0f2fe">🕒 ' + esc(sp.toUpperCase()) + ' · ' + esc(tbd ? 'TBD' : (diff > 60000 ? ('IN ' + cdStr) : 'SOON')) + '</span>';
      centerHTML = '<div class="jb-q4-upnext">'
        + '<span class="u-k">UP NEXT · ' + esc(tbd ? 'TIME TBD' : (FB_SPORTS.has(sp) ? 'KICKOFF' : (sp === 'nhl' ? 'PUCK DROP' : (sp === 'mlb' ? 'FIRST PITCH' : 'TIPOFF')))) + '</span>'
        + '<span class="u-t">' + esc(tbd ? 'TBD' : cdStr) + '</span>'
        + '<span class="u-m">' + esc(when + (g.spread ? ' · ' + g.spread : '')) + '</span>'
        + '</div>';
      story = '🕒 UP NEXT · ' + when + (od ? ' · ' + od : '') + (g.venue ? ' · ' + g.venue : '');
    } else if (isPost) {
      const det = g.detail || 'FINAL';
      topL = '<span class="jb-tv" style="background:rgba(15,23,42,.88);border-color:#facc15;color:#fef08a">🏁 ' + esc(sp.toUpperCase() + ' · ' + det) + '</span>';
      centerHTML = '<div class="jb-q4-score" style="border-color:rgba(250,204,21,.55)">'
        + '<span class="q4n ' + (aLead ? 'lead' : tied ? 'tie' : '') + '">' + esc(A.score ?? '0') + '</span>'
        + '<span class="q4d">–</span>'
        + '<span class="q4n ' + (hLead ? 'lead' : tied ? 'tie' : '') + '">' + esc(H.score ?? '0') + '</span>'
        + '</div>'
        + '<span class="jb-q4-badge">' + (jbFinalBlocked ? '👁 TAP TO REVEAL FINAL' : 'RECENT FINAL · AUTO-FILL') + '</span>';
      story = jbFinalBlocked
        ? '🏁 FINAL · Score hidden by Spoiler Shield — tap to reveal'
        : ('🏁 FINAL · ' + (g.headline || g.sit?.play || ((A.full || A.name) + ' ' + (A.score ?? '0') + ' – ' + (H.score ?? '0') + ' ' + (H.full || H.name))));
    } else {
      const clk = g.detail || (g.period ? ('P' + g.period + (g.clock ? ' · ' + g.clock : '')) : (g.clock || 'LIVE'));
      topL = '<span class="jb-j5-live" style="font-size:11.5px;padding:3px 9px">● ' + esc(sp.toUpperCase() + ' · ' + clk) + '</span>';
      centerHTML = '<div class="jb-q4-score">'
        + '<span class="q4n ' + (aLead ? 'lead' : tied ? 'tie' : '') + '">' + esc(A.score ?? '0') + '</span>'
        + '<span class="q4d">–</span>'
        + '<span class="q4n ' + (hLead ? 'lead' : tied ? 'tie' : '') + '">' + esc(H.score ?? '0') + '</span>'
        + '</div>';
      const pTxt = String(g.sit?.play || g.lp || '').replace(/\s+/g, ' ').trim();
      const ddTxt = String(g.sit?.dd || '').trim();
      story = (rz ? '🔥 RED ZONE · ' : (it.crunch ? '⚡ CRUNCH · ' : ''))
        + (ddTxt ? ddTxt + (pTxt ? ' — ' : '') : '')
        + (pTxt || (sp.toUpperCase() + ' Live'));
    }

    const spRevealBtn = jbFinalBlocked ? '<button type="button" class="jb-spoiler-pill" data-jb-reveal="' + esc(key) + '">👁 Reveal</button>' : '';
    const tileCls = ['jb-tile', 'jb-q4-tile', rz ? 'is-rz' : '', jbFinalBlocked ? 'jb-spoiler-hidden' : ''].filter(Boolean).join(' ');
    const actAttr = isPre ? '' : (jbFinalBlocked ? '' : (' data-jb-focus="' + esc(key) + '"'));
    return '<article class="' + tileCls + '" style="--ca-hex:' + esc(caHex) + ';--ch-hex:' + esc(chHex) + '" data-jb-key="' + esc(key) + '" data-jb-sport="' + esc(sp) + '" data-jb-state="' + esc(g.state || 'in') + '"' + actAttr + ' role="button" tabindex="0" aria-label="' + esc((A.full || A.name) + ' vs ' + (H.full || H.name)) + '">'
      + '<div class="jb-q4-split">'
      +   '<div class="jb-q4-half l">'
      +     q4WatermarkHTML(A)
      +     '<div class="jb-q4-top">' + topL + jbPostseasonChipHTML(g, sp) + '</div>'
      +     '<div class="jb-q4-tm"><b>' + esc((A.nick || A.full || A.name || '').toUpperCase()) + (possA ? ' ●' : '') + '</b>' + (A.record ? '<small>' + esc(A.record) + '</small>' : '') + '</div>'
      +   '</div>'
      +   '<div class="jb-q4-half r">'
      +     q4WatermarkHTML(H)
      +     '<div class="jb-q4-top">' + spRevealBtn + (rz ? '<span class="jb-alert rz">🔥 RED ZONE</span>' : '') + tvBadge(g) + '</div>'
      +     '<div class="jb-q4-tm"><b>' + esc((H.nick || H.full || H.name || '').toUpperCase()) + (possH ? ' ●' : '') + '</b>' + (H.record ? '<small>' + esc(H.record) + '</small>' : '') + '</div>'
      +   '</div>'
      +   '<div class="jb-q4-center">' + centerHTML + '</div>'
      + '</div>'
      + '<div class="jb-q4-story">' + esc(story) + '</div>'
      + '</article>';
  }

  function tileHTML(it, opts) {
    opts = opts || {};
    const { g, sp, key, rz, crunch, scoreHot, rzFresh } = it;
    const [A, H] = g.teams;
    const sA = parseFloat(A.score), sH = parseFloat(H.score);
    const aLead = Number.isFinite(sA) && Number.isFinite(sH) && sA > sH;
    const hLead = Number.isFinite(sA) && Number.isFinite(sH) && sH > sA;
    const possA = FB_SPORTS.has(sp) && g.sit?.possId && String(g.sit.possId) === String(A.tid);
    const possH = FB_SPORTS.has(sp) && g.sit?.possId && String(g.sit.possId) === String(H.tid);
    const caHex = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(A) : (typeof rtHex === 'function' ? rtHex(A.color) : '#154734');
    const chHex = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(H) : (typeof rtHex === 'function' ? rtHex(H.color) : '#c8920a');
    const caBg = hexRgba(caHex, opts.isRail ? 0.28 : 0.42);
    const chBg = hexRgba(chHex, opts.isRail ? 0.28 : 0.42);
    const clk = g.state === 'pre'
      ? ((typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? 'TBD' : (g.date instanceof Date ? g.date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : (g.detail || 'Upcoming')))
      : (g.detail || (g.period ? ('P' + g.period + (g.clock ? ' · ' + g.clock : '')) : (g.clock || 'LIVE')));
    const hasFbPoss = possA || possH;
    const jbFinalBlocked = g.state === 'post' && !!(window.__jellybean && window.__jellybean.isSpoilerBlocked && window.__jellybean.isSpoilerBlocked(sp, key));
    const spRevealBtn = jbFinalBlocked ? '<button type="button" class="jb-spoiler-pill" data-jb-reveal="' + esc(key) + '">👁 Reveal</button>' : '';
    const radarPill = (it.radar && it.radar.label) ? '<span class="jb-alert jb-radar-jb">' + esc(it.radar.label) + '</span>' : '';

    // Right-rail vivid compact card (fixed height — zero tall empty body!)
    if (opts.isRail) {
      const cls = ['jb-tile', 'is-rail', rz ? 'is-rz' : (crunch ? 'is-crunch' : ''), scoreHot ? 'jb-pulse-score' : (rzFresh ? 'jb-pulse-rz' : ''), jbFinalBlocked ? 'jb-spoiler-hidden' : ''].filter(Boolean).join(' ');
      return '<article class="' + cls + '" style="--ca-bg:' + caBg + ';--ch-bg:' + chBg + ';--ca-hex:' + esc(caHex) + ';--ch-hex:' + esc(chHex) + '" data-jb-key="' + esc(key) + '" data-jb-sport="' + esc(sp) + '" data-jb-state="' + esc(g.state || 'in') + '" data-jb-pin="' + esc(key) + '" role="button" tabindex="0" aria-label="Pin ' + esc(A.name + ' vs ' + H.name) + ' to Hero">'
        + '<div class="jb-thdr"><div class="jb-thdr-l"><span class="jb-lg">' + esc(sp.toUpperCase()) + '</span><span class="jb-clk live-dot">' + esc(clk) + '</span>' + tvBadge(g) + '</div><div class="jb-thdr-r">' + spRevealBtn + radarPill + alertPillHTML(it) + '</div></div>'
        + '<div class="jb-rail-rows">'
        +   '<div class="jb-rail-row' + (possA ? ' has-poss' : (hasFbPoss ? ' no-poss' : '')) + '" style="--pc:' + esc(caHex) + '">' + teamLogoHTML(A, 72) + '<span class="jb-tnm">' + rankHTML(A) + (possA ? '<i class="jb-poss-dot"></i>' : '') + esc(A.nick || A.full || A.name) + '</span><span class="jb-sc ' + (jbFinalBlocked ? '' : (aLead ? 'lead' : hLead ? 'trail' : '')) + '">' + esc(A.score ?? '0') + '</span></div>'
        +   '<div class="jb-rail-row' + (possH ? ' has-poss' : (hasFbPoss ? ' no-poss' : '')) + '" style="--pc:' + esc(chHex) + '">' + teamLogoHTML(H, 72) + '<span class="jb-tnm">' + rankHTML(H) + (possH ? '<i class="jb-poss-dot"></i>' : '') + esc(H.nick || H.full || H.name) + '</span><span class="jb-sc ' + (jbFinalBlocked ? '' : (hLead ? 'lead' : aLead ? 'trail' : '')) + '">' + esc(H.score ?? '0') + '</span></div>'
        + '</div>'
        + hudHTML(it, true)
        + railExtraHTML(g)
        + '</article>';
    }

    // J5 Stadium LED Hero Jumbotron (all sports — desktop, TV, phone portrait & phone landscape)
    const pinChip = opts.isPinned
      ? '<button type="button" class="jb-pin-tag" data-jb-unpin>📌 Pinned · Resume Auto</button>'
      : (opts.isDual ? '<span class="jb-alert rz">DOUBLE RED ZONE</span>' : '');
    const heroLeadTm = possA ? A : (possH ? H : (aLead ? A : (hLead ? H : A)));
    const heroAmb = (window.__jellybean && window.__jellybean.safeAmbientColor) ? window.__jellybean.safeAmbientColor(heroLeadTm) : (aLead ? caHex : chHex);
    const aLedCol = aLead ? '#fde047' : jbLightAccent(caHex, '#a7f3d0');
    const hLedCol = hLead ? '#fde047' : jbLightAccent(chHex, '#fde047');

    let statusBadge = '';
    if (rz) {
      const pNm = possA ? A.name : (possH ? H.name : '');
      statusBadge = '<span class="jb-j5-status"><span class="jb-j5-st-full">★ RED ZONE' + (pNm ? ' · ' + esc(pNm) + ' BALL' : '') + ' ★</span><span class="jb-j5-st-short">★ RED ZONE ★</span></span>';
    } else if (crunch) {
      statusBadge = '<span class="jb-j5-status crunch">⚡ CRUNCH TIME</span>';
    } else if (it.imp && it.imp.label) {
      statusBadge = '<span class="jb-j5-status">' + esc(it.imp.label) + '</span>';
    } else if (sp === 'nhl' && g.sit?.pp) {
      statusBadge = '<span class="jb-j5-status crunch">⚡ POWER PLAY</span>';
    } else if (radarPill) {
      statusBadge = radarPill;
    } else {
      statusBadge = '<span class="jb-j5-status calm">' + esc(oddsPillHTML(g) ? (g.spread || (sp.toUpperCase() + ' LIVE')) : (sp.toUpperCase() + ' LIVE')) + '</span>';
    }

    const ddTxt = FB_SPORTS.has(sp) ? String(g.sit?.dd || g.sit?.ddLong || '').trim() : '';
    const spotTxt = FB_SPORTS.has(sp) ? String(g.sit?.posTxt || '').trim() : '';
    const possNm = possA ? A.name : (possH ? H.name : '');
    const ddPill = FB_SPORTS.has(sp) && (ddTxt || spotTxt)
      ? '<span class="jb-j5-dd">🏈 ' + esc((possNm ? possNm + ' · ' : '') + (ddTxt || 'LIVE') + (spotTxt && ddTxt.indexOf(spotTxt) < 0 ? ' at ' + spotTxt : '')) + '</span>'
      : '';
    const phoneTall = window.innerWidth <= 500 && window.innerHeight > window.innerWidth;
    const centerSub = (phoneTall && ddPill)
      ? ''
      : (ddPill || (leaderPills(g, 2).length ? '<div class="jb-j5-chips">' + leaderPills(g, 2).join('') + '</div>' : ''));
    const stripHTML = jbSportStripHTML(it, phoneTall, !!(opts && opts.isDual));
    const lsHTML = linescoreHTML(g, sp);
    const wpHTML = winProbHTML(it);
    const statsHTML = (lsHTML || wpHTML) ? ('<div class="jb-j5-stats">' + lsHTML + wpHTML + '</div>') : '';

    const inner = '<div class="jb-j5-hdr">'
      +   '<div class="jb-j5-hdr-l"><span class="jb-j5-live">● ' + esc(sp.toUpperCase() + ' · ' + clk) + '</span>' + jbPostseasonChipHTML(g, sp) + '</div>'
      +   statusBadge
      +   '<div class="jb-j5-hdr-r">' + spRevealBtn + pinChip + tvBadge(g) + '</div>'
      + '</div>'
      + '<div class="jb-j5-match">'
      +   '<div class="jb-j5-tm' + (possA ? ' has-poss' : '') + '">'
      +     teamLogoHTML(A, 220)
      +     '<div class="jb-tnm">' + rankHTML(A) + esc((A.nick || A.full || A.name || '').toUpperCase()) + (possA ? ' ●' : '') + '</div>'
      +     (A.record ? '<div class="jb-trec">' + esc(A.name + ' · ' + A.record) + '</div>' : '')
      +     timeoutsHTML(g, sp, 0)
      +   '</div>'
      +   '<div class="jb-j5-center">'
      +     '<div class="jb-led-box" aria-label="Score ' + esc(A.name + ' ' + (A.score ?? '0') + ', ' + H.name + ' ' + (H.score ?? '0')) + '">'
      +       '<span class="jb-led-svg">' + jbLedDigitsSVG(A.score ?? '0', aLedCol) + jbLedColonSVG() + jbLedDigitsSVG(H.score ?? '0', hLedCol) + '</span>'
      +       '<span class="jb-led-solid"><span class="jb-ls-n" style="color:' + esc(aLedCol) + '">' + esc(A.score ?? '0') + '</span><span class="jb-ls-c">:</span><span class="jb-ls-n" style="color:' + esc(hLedCol) + '">' + esc(H.score ?? '0') + '</span></span>'
      +     '</div>'
      +     centerSub
      +   '</div>'
      +   '<div class="jb-j5-tm' + (possH ? ' has-poss' : '') + '">'
      +     teamLogoHTML(H, 220)
      +     '<div class="jb-tnm">' + rankHTML(H) + esc((H.nick || H.full || H.name || '').toUpperCase()) + (possH ? ' ●' : '') + '</div>'
      +     (H.record ? '<div class="jb-trec">' + esc(H.name + ' · ' + H.record) + '</div>' : '')
      +     timeoutsHTML(g, sp, 1)
      +   '</div>'
      + '</div>'
      + (phoneTall && ddPill ? '<div class="jb-j5-ddrow">' + ddPill + '</div>' : '')
      + stripHTML
      + statsHTML
      + jbCrawlHTML(it, opts.allLive);

    const shellCls = [
      'jb-tile', 'jb-j5-shell',
      rz ? 'is-rz' : (crunch ? 'is-crunch' : ''),
      scoreHot ? 'jb-pulse-score' : (rzFresh ? 'jb-pulse-rz' : ''),
      jbFinalBlocked ? 'jb-spoiler-hidden' : ''
    ].filter(Boolean).join(' ');
    const attrs = 'class="' + shellCls + '" style="--ca-bg:' + caBg + ';--ch-bg:' + chBg + ';--ca-hex:' + esc(caHex) + ';--ch-hex:' + esc(chHex) + ';--jb-hero-amb:' + esc(heroAmb) + '" data-jb-key="' + esc(key) + '" data-jb-sport="' + esc(sp) + '" data-jb-state="' + esc(g.state || 'in') + '"' + (rz || crunch || (it.radar && (it.radar.upset || it.radar.comeback)) ? ' data-jb-ambient="1"' : '');
    return jbBulbFrameHTML(inner, caHex, chHex, rz, attrs);
  }

  function fmtCountdown(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400);
    const h = Math.floor((s % 86400) / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    const pad = n => String(n).padStart(2, '0');
    return (d > 0 ? d + 'd ' : '') + pad(h) + ':' + pad(m) + ':' + pad(r);
  }

  function upNextHTML(scopeLabel) {
    const now = new Date();
    const wall = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const dayStr = now.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
    const upcoming = collectUpcomingGames().filter(x => S.sportFilter === 'all' || x.sp === S.sportFilter);
    const feat = upcoming[0] || null;
    const rest = upcoming.slice(1, 5);
    const simCta = '';

    let center = '';
    if (feat) {
      const [A, H] = feat.g.teams;
      const tbd = typeof klTimeUnknown === 'function' && klTimeUnknown(feat.g);
      const diff = feat.ts - now.getTime();
      const when = tbd
        ? ((typeof dayText === 'function' ? dayText(feat.g.date).replace(/,/g, '') : '') + ' · TBD')
        : new Date(feat.ts).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
      const cd = tbd
        ? ((typeof klDaysOnlyLabel === 'function' && klDaysOnlyLabel(feat.g)) || 'TBD')
        : (diff > 0 ? fmtCountdown(diff) : 'STARTING SOON');
      center = '<div class="jb-un-feat">'
        + '<div class="jb-un-k">UP NEXT · ' + esc(feat.sp.toUpperCase()) + ' MARQUEE</div>'
        + jbPostseasonChipHTML(feat.g, feat.sp)
        + '<div class="jb-un-match">'
        +   '<span class="jb-un-side">' + teamLogoHTML(A, 120) + esc(A.full || A.name) + '</span>'
        +   '<span style="color:#64748b;font-weight:900;font-size:clamp(16px,2vw,30px)">@</span>'
        +   '<span class="jb-un-side">' + teamLogoHTML(H, 120) + esc(H.full || H.name) + '</span>'
        + '</div>'
        + '<div class="jb-un-cd">' + esc(cd) + '</div>'
        + '<div class="jb-un-meta"><span>' + esc(when) + '</span>' + tvBadge(feat.g) + '</div>'
        + simCta
        + '</div>';
    } else {
      center = '<div class="jb-un-feat">'
        + '<div class="jb-un-k">JUMBOTRON STANDBY</div>'
        + '<div style="font-size:clamp(22px,3.2vw,48px);font-weight:950">No Live ' + esc(scopeLabel) + ' Games Right Now</div>'
        + '<div class="jb-un-meta"><span>Upcoming games appear automatically as your slates load — zero extra API polling.</span></div>'
        + simCta
        + '</div>';
    }

    const row = rest.length
      ? '<div class="jb-un-row">' + rest.map(u => {
          const [A, H] = u.g.teams;
          const tbd = typeof klTimeUnknown === 'function' && klTimeUnknown(u.g);
          const cd = tbd
            ? ('Time TBD · ' + ((typeof klDaysOnlyLabel === 'function' && klDaysOnlyLabel(u.g)) || 'TBD'))
            : fmtCountdown(u.ts - now.getTime());
          return '<div class="jb-un-card"><b>' + esc(u.sp.toUpperCase() + ' · ' + (A.name || '') + ' @ ' + (H.name || '')) + '</b>'
            + '<span><span>' + esc(cd) + '</span>' + tvBadge(u.g) + '</span></div>';
        }).join('') + '</div>'
      : '';

    return '<section class="jb-upnext" aria-label="Up Next Countdown Jumbotron">'
      + '<div class="jb-un-top"><span class="jb-un-clock">' + esc(wall) + '</span><span class="jb-un-date">' + esc(dayStr) + '</span></div>'
      + center + row + '</section>';
  }

  function tickerHTML(allLive, shownKeys) {
    if (!S.showTicker) return '<div class="jb-ticker" hidden></div>';
    const others = allLive.filter(it => !shownKeys.has(it.key));
    if (!others.length) return '<div class="jb-ticker" hidden></div>';
    const chips = others.map(it => {
      const [A, H] = it.g.teams;
      const rz = safeRedZone(it.g, it.sp);
      const act = S.mode === 'redzone' ? ('data-jb-pin="' + esc(it.key) + '"') : ('data-jb-pick-toggle="' + esc(it.key) + '"');
      const tkBlocked = it.g.state === 'post' && !!(window.__jellybean && window.__jellybean.isSpoilerBlocked && window.__jellybean.isSpoilerBlocked(it.sp, it.key));
      return '<button type="button" class="jb-tk-chip' + (rz ? ' rz' : '') + (tkBlocked ? ' jb-spoiler-hidden' : '') + '" data-jb-key="' + esc(it.key) + '" data-jb-sport="' + esc(it.sp) + '" data-jb-state="' + esc(it.g.state || 'in') + '" ' + act + '>'
        + '<small>' + esc(it.sp.toUpperCase()) + '</small>'
        + '<span class="jb-tk-sc">' + esc(A.name) + ' ' + esc(A.score ?? '0') + '–' + esc(H.score ?? '0') + ' ' + esc(H.name) + '</span>'
        + '<small>' + (rz ? '🔴 RZ · ' : '') + esc(it.g.detail || it.g.clock || '') + '</small>'
        + '</button>';
    }).join('');
    return '<div class="jb-ticker" aria-label="Other live games"><span class="jb-tk-lbl">AROUND THE LEAGUE</span><div class="jb-tk-items">' + chips + '</div></div>';
  }

  function pickerHTML(allLive) {
    if (!S.pickerOpen) return '<div class="jb-picker" hidden></div>';
    const picked = new Set(S.isoKeys);
    const items = allLive.length
      ? allLive.map(it => {
          const [A, H] = it.g.teams;
          const on = picked.has(it.key);
          const rz = safeRedZone(it.g, it.sp);
          return '<button type="button" class="jb-pk-item' + (on ? ' on' : '') + '" data-jb-pick-toggle="' + esc(it.key) + '">'
            + '<div><div>' + esc(A.name + ' ' + (A.score ?? '0') + ' – ' + (H.score ?? '0') + ' ' + H.name) + '</div>'
            + '<small>' + esc(it.sp.toUpperCase()) + ' · ' + esc(it.g.detail || 'Live') + (rz ? ' · 🔴 RED ZONE' : '') + '</small></div>'
            + '<span>' + (on ? '✓' : '+') + '</span></button>';
        }).join('')
      : '<div style="grid-column:1/-1;text-align:center;color:#94a3b8;padding:18px;font-size:13px">No live games available to pick right now.</div>';
    const cap = S.isoLayout === 8 ? 8 : 6;
    return '<div class="jb-picker" role="dialog" aria-label="Pick live games">'
      + '<div class="jb-pk-hd"><h4>Pick Live Games (' + Math.min(S.isoKeys.length, cap) + '/' + cap + ' selected)</h4><button type="button" class="jb-btn" data-jb-picker-close>Done</button></div>'
      + '<div class="jb-pk-list">' + items + '</div></div>';
  }

  function compactRank(it) {
    const live = it.g && it.g.state === 'in';
    if (it.rz) return 0;
    if (it.crunch) return 1;
    if (live) return 2;
    return 3;
  }

  function compactPool() {
    const live = collectLiveGames().map(it => Object.assign({}, it, computeHeat(it)));
    const seen = new Set(live.map(it => it.key));
    const up = collectUpcomingGames().filter(it => !seen.has(it.key)).map(it => Object.assign({}, it, { rz: false, crunch: false, heat: 0 }));
    const all = live.concat(up);
    all.sort((a, b) => {
      const ra = compactRank(a), rb = compactRank(b);
      if (ra !== rb) return ra - rb;
      if (b.heat !== a.heat) return (b.heat || 0) - (a.heat || 0);
      return (a.ts || 0) - (b.ts || 0);
    });
    return all;
  }

  function fillCompactKeys() {
    const pool = compactPool();
    const valid = new Set(pool.map(it => it.key));
    S.isoKeys = S.isoKeys.filter(k => valid.has(k)).slice(0, 8);
    for (const it of pool) {
      if (S.isoKeys.length >= 8) break;
      if (!S.isoKeys.includes(it.key)) S.isoKeys.push(it.key);
    }
  }

  function compactGridClass(n) {
    if (n >= 7) return 'compact c8';
    if (n >= 5) return 'compact c6';
    if (n >= 3) return 'compact c4';
    if (n === 2) return 'compact c2';
    return 'compact c1';
  }

  function compactRowHTML(t, sp, g, lead, trail, poss, idx, anyPoss) {
    const rec = t.record ? ' <small class="jb-crec">(' + esc(t.record) + ')</small>' : '';
    const pCol = typeof rtHex === 'function' ? rtHex(t.color) : '#fbbf24';
    return '<div class="jb-crow' + (trail ? ' trail' : '') + (lead ? ' lead' : '') + (poss ? ' has-poss' : (anyPoss ? ' no-poss' : '')) + '" style="--pc:' + pCol + '">'
      + '<div class="jb-crow-l">' + teamLogoHTML(t, 72)
      + '<span class="jb-tnm">' + rankHTML(t) + (poss ? '<i class="jb-poss-dot"></i>' : '') + esc(t.full || t.name) + rec + '</span>'
      + timeoutsHTML(g, sp, idx)
      + '</div>'
      + '<span class="jb-sc ' + (lead ? 'lead' : trail ? 'trail' : '') + '">' + esc(t.score ?? (g.state === 'pre' ? '' : '0')) + '</span>'
      + '</div>';
  }

  function compactTileHTML(it) {
    const { g, sp, key } = it;
    const [A, H] = g.teams;
    const sA = parseFloat(A.score), sH = parseFloat(H.score);
    const aLead = Number.isFinite(sA) && Number.isFinite(sH) && sA > sH;
    const hLead = Number.isFinite(sA) && Number.isFinite(sH) && sH > sA;
    const possA = FB_SPORTS.has(sp) && g.sit?.possId && String(g.sit.possId) === String(A.tid);
    const possH = FB_SPORTS.has(sp) && g.sit?.possId && String(g.sit.possId) === String(H.tid);
    const caHexC = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(A) : (typeof rtHex === 'function' ? rtHex(A.color) : '#38bdf8');
    const chHexC = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(H) : (typeof rtHex === 'function' ? rtHex(H.color) : '#ef4444');
    const caBg = hexRgba(caHexC, 0.30);
    const chBg = hexRgba(chHexC, 0.30);
    const clk = g.state === 'pre'
      ? ((typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? 'TBD' : (g.date instanceof Date ? g.date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : (g.detail || 'Upcoming')))
      : (g.detail || g.clock || 'LIVE');
    const rz = !!it.rz;
    const crunch = !!it.crunch;
    const jbFinalBlocked = g.state === 'post' && !!(window.__jellybean && window.__jellybean.isSpoilerBlocked && window.__jellybean.isSpoilerBlocked(sp, key));
    const spRevealBtn = jbFinalBlocked ? '<button type="button" class="jb-spoiler-pill" data-jb-reveal="' + esc(key) + '">👁 Reveal</button>' : '';
    const radarPill = (it.radar && it.radar.label) ? '<span class="jb-alert jb-radar-jb">' + esc(it.radar.label) + '</span>' : '';
    const cls = ['jb-tile', 'is-compact', rz ? 'is-rz' : (crunch ? 'is-crunch' : ''), jbFinalBlocked ? 'jb-spoiler-hidden' : ''].filter(Boolean).join(' ');
    const leaders = leaderPills(g, 1);
    const miniLs = g.state === 'in' ? linescoreHTML(g, sp) : '';
    return '<article class="' + cls + '" style="--ca-bg:' + caBg + ';--ch-bg:' + chBg + ';--ca-hex:' + caHexC + ';--ch-hex:' + chHexC + '" data-jb-key="' + esc(key) + '" data-jb-sport="' + esc(sp) + '" data-jb-state="' + esc(g.state || 'in') + '" data-jb-focus="' + esc(key) + '" role="button" tabindex="0" aria-label="Open ' + esc((A.full || A.name) + ' vs ' + (H.full || H.name)) + '">'
      + '<div class="jb-thdr"><div class="jb-thdr-l"><span class="jb-lg">' + esc(sp.toUpperCase()) + '</span><span class="jb-clk live-dot">' + esc(clk) + '</span>' + tvBadge(g) + oddsPillHTML(g) + '</div>'
      + '<div class="jb-thdr-r">' + spRevealBtn + radarPill + alertPillHTML(it) + '</div></div>'
      + '<div class="jb-crows">'
      + compactRowHTML(A, sp, g, aLead, hLead, possA, 0, possA || possH)
      + compactRowHTML(H, sp, g, hLead, aLead, possH, 1, possA || possH)
      + '</div>'
      + miniLs
      + hudHTML(it, true)
      + (leaders.length ? '<div class="jb-clead">' + leaders[0] + '</div>' : '')
      + '</article>';
  }

  function jbAvailableSports(allLive) {
    const seen = new Set();
    for (const it of allLive) seen.add(it.sp);
    const now = Date.now();
    const isToday = g => {
      const ts = g && g.date instanceof Date ? g.date.getTime() : Date.parse(g && g.date);
      return Number.isFinite(ts) && Math.abs(ts - now) <= 20 * 3600 * 1000;
    };
    if (Array.isArray(games)) {
      for (const g of games) {
        const s = g && (g._laSport || sport);
        if (TEAM_SPORTS.has(s) && (g.state === 'in' || isToday(g))) seen.add(s);
      }
    }
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const [sp, mem] of Object.entries(SPORT_MEM)) {
        if (!TEAM_SPORTS.has(sp) || !mem || !Array.isArray(mem.games)) continue;
        if (mem.games.some(g => g && (g.state === 'in' || isToday(g)))) seen.add(sp);
      }
    }
    const order = ['nfl', 'cfb', 'nba', 'nhl', 'mlb'];
    return order.filter(sp => seen.has(sp));
  }

  function applyJbFilters(items, opts) {
    opts = opts || {};
    let out = items;
    if (S.sportFilter && S.sportFilter !== 'all') {
      out = out.filter(it => it.sp === S.sportFilter);
    } else if (opts.applyRzScope && S.rzScope === 'football' && S.stateFilter !== 'pinned') {
      out = out.filter(it => FB_SPORTS.has(it.sp));
    }
    if (S.stateFilter === 'hot') {
      out = out.filter(it => {
        if (it.g.state !== 'in') return false;
        if (it.rz || it.crunch || safeRedZone(it.g, it.sp) || safeCrunch(it.g, it.sp)) return true;
        const a = parseFloat(it.g.teams?.[0]?.score), h = parseFloat(it.g.teams?.[1]?.score);
        if (!Number.isFinite(a) || !Number.isFinite(h)) return false;
        const m = Math.abs(a - h);
        return FB_SPORTS.has(it.sp) ? m <= 8 : (it.sp === 'nba' ? m <= 8 : m <= 2);
      });
    } else if (S.stateFilter === 'pinned') {
      out = out.filter(it => it.g.teams.some(t => isFavSafe(t.name, it.sp || it.g._laSport)));
    }
    return out;
  }

  let jbCrawlSavedTime = 0;
  let jbCrawlHold = false;
  function jbCrawlHeld(crawl) {
    if (!crawl) return false;
    return crawl.matches(':hover') || crawl === document.activeElement || crawl.contains(document.activeElement);
  }
  function jbCaptureCrawl() {
    if (!root) return;
    const crawl = root.querySelector('.jb-crawl');
    const track = crawl && crawl.querySelector('.jb-crawl-track');
    if (!track) return;
    const anim = (typeof track.getAnimations === 'function') ? track.getAnimations()[0] : null;
    if (anim && anim.currentTime != null && Number.isFinite(Number(anim.currentTime))) {
      jbCrawlSavedTime = Number(anim.currentTime);
    } else {
      const delay = parseFloat(track.style.animationDelay);
      if (Number.isFinite(delay)) jbCrawlSavedTime = Math.abs(delay);
    }
    jbCrawlHold = jbCrawlHeld(crawl) || !!(anim && anim.playState === 'paused');
  }
  function jbApplyCrawlTime(track) {
    if (!track) return;
    const anim = (typeof track.getAnimations === 'function') ? track.getAnimations()[0] : null;
    if (anim && jbCrawlSavedTime != null) {
      try { anim.currentTime = jbCrawlSavedTime; } catch {}
    } else if (jbCrawlSavedTime != null) {
      track.style.animationDelay = '-' + Math.max(0, jbCrawlSavedTime) + 'ms';
    }
    track.style.animationPlayState = jbCrawlHold ? 'paused' : '';
  }
  function jbRestoreCrawl() {
    if (!root) return;
    const track = root.querySelector('.jb-crawl-track');
    if (!track) return;
    jbApplyCrawlTime(track);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => jbApplyCrawlTime(track));
  }

  function renderJumbotron() {
    if (!S.open || !root) return;
    syncJumbotronScope();
    jbCaptureCrawl();
    const _activeBefore = document.activeElement;
    const _focusSel = (_activeBefore && root.contains(_activeBefore) && _activeBefore !== root)
      ? (jbFocusSel(_activeBefore) || jbLastFocusSel)
      : jbLastFocusSel;
    const allLive = collectLiveGames();
    updatePulses(allLive);
    const availSports = jbAvailableSports(allLive);
    if (S.sportFilter !== 'all' && !availSports.includes(S.sportFilter)) availSports.unshift(S.sportFilter);
    const scopedLive = S.sportFilter === 'all' ? allLive : allLive.filter(it => it.sp === S.sportFilter);
    const filteredLive = applyJbFilters(allLive, { applyRzScope: false });
    if (S.mode === 'isolate' && S.isoLayout === 4 && !S.isoManual) {
      const liveNow = filteredLive.filter(it => it.g && it.g.state === 'in').map(it => Object.assign({}, it, computeHeat(it))).sort((a, b) => (b.heat || 0) - (a.heat || 0));
      if (liveNow.length) S.isoKeys = liveNow.slice(0, 4).map(x => x.key);
    }

    const isFs = !!(document.fullscreenElement || document.webkitFullscreenElement);
    const modeControls = S.mode === 'isolate'
      ? '<div class="jb-seg" role="group" aria-label="Isolate grid layout">'
        + [1, 2, 4, 6].map(n => '<button type="button" class="' + (S.isoLayout === n ? 'on' : '') + '" data-jb-iso-n="' + n + '" aria-label="' + n + '-Up">' + n + '</button>').join('')
        + '<button type="button" class="' + (S.isoLayout === 8 ? 'on' : '') + '" data-jb-iso-n="8">8 · Compact</button>'
        + '</div>'
        + '<button type="button" class="jb-btn ghost' + (S.pickerOpen ? ' on' : '') + '" data-jb-picker-toggle>Games (' + Math.min(S.isoKeys.length, S.isoLayout) + '/' + S.isoLayout + ')</button>'
      : '<div class="jb-seg" role="group" aria-label="RedZone sport scope">'
        + '<button type="button" class="' + (S.rzScope === 'football' ? 'on' : '') + '" data-jb-scope="football">Football</button>'
        + '<button type="button" class="' + (S.rzScope === 'all' ? 'on' : '') + '" data-jb-scope="all">All Sports</button>'
        + '</div>'
        + '<button type="button" class="jb-btn ghost' + (S.autoSwitch && !S.pinnedKey ? ' on' : '') + '" data-jb-autoswitch>'
        + (S.pinnedKey ? 'Resume Auto' : ((S.autoSwitch ? '<span class="jb-auto-dot" aria-hidden="true"></span>' : '') + 'Auto'))
        + '</button>';

    const simBtn = '';
    const prevPill = '';
    const tvIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 20h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const tickerIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const fsIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4H4v4M16 4h4v4M8 20H4v-4M16 20h4v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const exitIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

    const canFs = !!(document.documentElement && (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen));
    const spPills = '<div class="jb-fgrp" role="group" aria-label="Filter by sport">'
      + '<button type="button" class="jb-fpill' + (S.sportFilter === 'all' ? ' on' : '') + '" data-jb-spfilter="all">All</button>'
      + availSports.map(sp => '<button type="button" class="jb-fpill' + (S.sportFilter === sp ? ' on' : '') + '" data-jb-spfilter="' + esc(sp) + '">' + esc(sp.toUpperCase()) + '</button>').join('')
      + '</div>';
    const stPills = '<div class="jb-fgrp" role="group" aria-label="Filter by game state">'
      + '<button type="button" class="jb-fpill' + (S.stateFilter === 'live' ? ' on' : '') + '" data-jb-stfilter="live">Live Only</button>'
      + '<button type="button" class="jb-fpill' + (S.stateFilter === 'hot' ? ' on' : '') + '" data-jb-stfilter="hot">🔥 Close / Crunch</button>'
      + '<button type="button" class="jb-fpill' + (S.stateFilter === 'pinned' ? ' on' : '') + '" data-jb-stfilter="pinned">★ Pinned</button>'
      + '</div>';
    const fbar = '<div class="jb-fbar" role="toolbar" aria-label="Jumbotron filters">' + spPills + stPills + '</div>';
    const isHeroRail = S.mode === 'redzone';
    const isQuadWall = S.mode === 'isolate' && S.isoLayout === 4;
    const wallPills = '<div class="jb-seg jb-wall-seg" role="group" aria-label="Wall layout">'
      + '<button type="button" class="' + (isHeroRail ? 'on' : '') + '" data-jb-wall="hero-rail" title="Featured Hero spotlight + live rail"><span class="jb-rz-dot" aria-hidden="true"></span>Hero + Rail</button>'
      + '<button type="button" class="' + (isQuadWall ? 'on' : '') + '" data-jb-wall="quad" title="4 live games in equal 2×2 broadcast tiles">Quad Wall</button>'
      + '<button type="button" class="' + (S.mode === 'isolate' && S.isoLayout !== 4 ? 'on' : '') + '" data-jb-mode="isolate" title="Custom 1/2/4/6/8 Isolate wall">Isolate</button>'
      + '</div>';
    const bar = '<div class="jb-bar-wrap"><div class="jb-bar" role="toolbar" aria-label="Jumbotron wall controls">'
      + '<div class="jb-bar-g jb-bar-l">'
      +   '<span class="jb-brand">' + tvIco + '<span class="jb-brand-txt">Jumbotron</span>' + prevPill + '</span>'
      +   wallPills
      + '</div>'
      + '<div class="jb-bar-g jb-bar-c">' + modeControls + '</div>'
      + '<div class="jb-bar-g jb-bar-r">'
      +   simBtn
      +   '<button type="button" class="jb-btn ghost jb-barclean-btn' + (S.barClean ? ' on' : '') + '" data-jb-bar-clean aria-pressed="' + (S.barClean ? 'true' : 'false') + '" title="Pure wall-display look: hides extra chrome after idle">Bar Clean</button>'
      +   '<button type="button" class="jb-btn jb-ico' + (S.showTicker ? ' on' : '') + '" data-jb-ticker aria-label="Ticker" title="Ticker">' + tickerIco + '</button>'
      +   (canFs ? '<button type="button" class="jb-btn jb-ico" data-jb-fs aria-label="' + (isFs ? 'Exit fullscreen' : 'Fullscreen') + '" title="' + (isFs ? 'Exit fullscreen' : 'Fullscreen') + '">' + fsIco + '</button>' : '')
      +   '<span class="jb-exit-split" aria-hidden="true"></span>'
      +   '<button type="button" class="jb-btn jb-close-easy exit" data-jb-exit aria-label="Close Jumbotron" title="Close Jumbotron (Esc)">✕ Close <kbd>Esc</kbd></button>'
      + '</div>'
      + '</div>' + fbar + '</div>';

    let stageHTML = '';
    const shownKeys = new Set();

    if (S.mode === 'isolate') {
      const compact = S.isoLayout === 8;
      const basePool = compact ? compactPool() : filteredLive.map(it => Object.assign({}, it, computeHeat(it)));
      const poolItems = compact ? applyJbFilters(basePool, { applyRzScope: false }) : basePool;
      const byKey = new Map(poolItems.map(it => [it.key, it]));
      const activeKeys = S.isoKeys.filter(k => byKey.has(k));
      let chosenKeys = activeKeys;
      if (!S.isoManual && S.sportFilter !== 'all' && activeKeys.length < S.isoLayout) {
        const ranked = [...byKey.values()].sort((a, b) => (b.heat || 0) - (a.heat || 0));
        chosenKeys = activeKeys.slice();
        for (const it of ranked) {
          if (chosenKeys.length >= S.isoLayout) break;
          if (!chosenKeys.includes(it.key)) chosenKeys.push(it.key);
        }
        S.isoKeys = chosenKeys.slice();
      }
      if (!chosenKeys.length && poolItems.length) {
        const ranked = [...byKey.values()].sort((a, b) => (b.heat || 0) - (a.heat || 0));
        chosenKeys = ranked.slice(0, S.isoLayout).map(x => x.key);
        if (S.sportFilter === 'all' && S.stateFilter === 'live') S.isoKeys = chosenKeys.slice();
      }
      const chosen = chosenKeys.slice(0, S.isoLayout).map(k => byKey.get(k)).filter(Boolean);
      if (isQuadWall) {
        // Q4 Bold Split Quad Wall: never leave an empty quadrant — auto-fill with Up Next / Recent Final from existing caches
        const quadSlots = chosen.slice(0, 4);
        const usedKeys = new Set(quadSlots.map(x => x.key));
        if (quadSlots.length < 4) {
          const ups = collectUpcomingGames().filter(x => !usedKeys.has(x.key) && (S.sportFilter === 'all' || x.sp === S.sportFilter));
          const fins = collectRecentFinals().filter(x => !usedKeys.has(x.key) && (S.sportFilter === 'all' || x.sp === S.sportFilter));
          const need = 4 - quadSlots.length;
          let ui = 0, fi = 0;
          // For 3 live (need=1): prefer Up Next; for <=2 live (need>=2): alternate Recent Final & Up Next cleanly
          if (need === 1) {
            if (ups[ui]) { quadSlots.push(ups[ui++]); }
            else if (fins[fi]) { quadSlots.push(fins[fi++]); }
          } else {
            while (quadSlots.length < 4 && (fi < fins.length || ui < ups.length)) {
              if (fi < fins.length && quadSlots.length < 4) quadSlots.push(fins[fi++]);
              if (ui < ups.length && quadSlots.length < 4) quadSlots.push(ups[ui++]);
            }
          }
        }
        if (!quadSlots.length) {
          const lbl = S.stateFilter === 'pinned' ? 'Pinned' : (S.stateFilter === 'hot' ? 'Close / Crunch' : (S.sportFilter !== 'all' ? S.sportFilter.toUpperCase() : 'Live'));
          stageHTML = upNextHTML(lbl);
        } else {
          quadSlots.forEach(x => shownKeys.add(x.key));
          let slots = quadSlots.map(x => quadTileHTML(x)).join('');
          for (let k = quadSlots.length; k < 4; k++) {
            slots += '<button type="button" class="jb-empty-slot" data-jb-picker-toggle><span>+ Pick Game</span><small style="font-size:12px;opacity:.75">' + filteredLive.length + ' live matching</small></button>';
          }
          stageHTML = '<div class="jb-grid iso-4 jb-q4-grid">' + slots + '</div>';
        }
      } else if (!chosen.length) {
        const lbl = S.stateFilter === 'pinned' ? 'Pinned' : (S.stateFilter === 'hot' ? 'Close / Crunch' : (S.sportFilter !== 'all' ? S.sportFilter.toUpperCase() : 'Live'));
        stageHTML = upNextHTML(lbl);
      } else if (compact) {
        chosen.forEach(x => shownKeys.add(x.key));
        stageHTML = '<div class="jb-grid ' + compactGridClass(chosen.length) + '">' + chosen.map(x => compactTileHTML(x)).join('') + '</div>';
      } else {
        chosen.forEach(x => shownKeys.add(x.key));
        const gridCls = S.isoLayout === 6 ? 'iso-6' : (chosen.length === 1 && S.isoLayout === 1 ? 'iso-1' : (S.isoLayout === 2 ? 'iso-2' : 'iso-1'));
        let slots = chosen.map(x => tileHTML(x, { allLive: scopedLive })).join('');
        for (let k = chosen.length; k < S.isoLayout; k++) {
          slots += '<button type="button" class="jb-empty-slot" data-jb-picker-toggle><span>+ Pick Game</span><small style="font-size:12px;opacity:.75">' + filteredLive.length + ' live matching</small></button>';
        }
        stageHTML = '<div class="jb-grid ' + gridCls + '">' + slots + '</div>';
      }
    } else {
      // RedZone Whip-Around Mode (J5 Stadium LED Hero + fixed vivid right rail)
      const scoped = applyJbFilters(allLive, { applyRzScope: true });
      const plan = selectRedZoneOrder(scoped);
      if (plan.layout === 'empty') {
        const lbl = S.stateFilter === 'pinned' ? 'Pinned' : (S.stateFilter === 'hot' ? 'Close / Crunch' : (S.sportFilter !== 'all' ? S.sportFilter.toUpperCase() : (S.rzScope === 'football' ? 'Football' : 'Live')));
        stageHTML = upNextHTML(lbl);
      } else if (plan.layout === 'rz-dual') {
        plan.dual.forEach(x => shownKeys.add(x.key));
        stageHTML = '<div class="jb-grid rz-dual">' + plan.dual.map(x => tileHTML(x, { isDual: true, allLive: scopedLive })).join('') + '</div>';
      } else {
        // Football scope picks the hero from football, but the rail still shows every other live game already in cache.
        const railPool = applyJbFilters(allLive, { applyRzScope: false })
          .filter(it => it.key !== plan.hero.key)
          .map(it => Object.assign({}, it, computeHeat(it)))
          .sort((a, b) => (b.heat || 0) - (a.heat || 0));
        if (!railPool.length) {
          shownKeys.add(plan.hero.key);
          stageHTML = '<div class="jb-grid iso-1">' + tileHTML(plan.hero, { isPinned: S.pinnedKey === plan.hero.key, allLive: scopedLive }) + '</div>';
        } else {
          const wideRz = window.innerWidth >= 1360 && window.innerWidth > window.innerHeight;
          const railSlice = railPool.slice(0, wideRz && railPool.length >= 4 ? 5 : 3);
          shownKeys.add(plan.hero.key);
          railSlice.forEach(x => shownKeys.add(x.key));
          stageHTML = '<div class="jb-grid rz-hero">'
            + tileHTML(plan.hero, { isPinned: S.pinnedKey === plan.hero.key, allLive: scopedLive })
            + '<div class="jb-rail r-' + railSlice.length + '">' + railSlice.map(x => tileHTML(x, { isRail: true })).join('') + '</div>'
            + '</div>';
        }
      }
    }

    lastShownKeys = new Set(shownKeys);
    root.classList.toggle('jb-bar-clean', !!S.barClean);
    root.classList.toggle('jb-quad-wall', isQuadWall);
    const [dx, dy] = SHIFT_STEPS[S.shiftIdx % SHIFT_STEPS.length];
    const floatClose = '<button type="button" class="jb-btn jb-close-easy jb-close-float exit" data-jb-exit aria-label="Close Jumbotron" title="Close Jumbotron (Esc)">✕ Close <kbd>Esc</kbd></button>';
    root.innerHTML = '<div class="jb-wake" aria-hidden="true"></div>' + floatClose + bar
      + '<div class="jb-stage" style="transform:translate3d(' + dx + 'px,' + dy + 'px,0)">' + stageHTML + '</div>'
      + tickerHTML(scopedLive, shownKeys)
      + pickerHTML(filteredLive);
    // v2.9: sync Living Motion chips & FX synchronously so 4s timer re-renders never flicker
    try { if (window.__livingMotion && typeof window.__livingMotion.syncJumbotron === 'function') window.__livingMotion.syncJumbotron(Date.now()); } catch {}
    jbRestoreCrawl();
    jbRestoreFocus(_focusSel);
  }

  function wakeControls() {
    if (!root || !S.open) return;
    root.classList.remove('jb-idle', 'is-idle');
    clearTimeout(idleTimer);
    if (S.pickerOpen) return;
    const delay = S.barClean ? 2400 : IDLE_MS;
    idleTimer = setTimeout(() => {
      if (S.open && !S.pickerOpen && root) root.classList.add('jb-idle', 'is-idle');
    }, delay);
  }

  function ensureRoot() {
    if (root) return root;
    root = document.createElement('div');
    root.id = 'jb-root';
    root.className = 'jb-overlay';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Jumbotron Mode');
    root.hidden = true;
    document.body.appendChild(root);

    ['pointermove', 'pointerdown', 'touchstart'].forEach(ev => {
      root.addEventListener(ev, wakeControls, { passive: true });
    });
    const syncCrawlHold = () => {
      const crawl = root.querySelector('.jb-crawl');
      const track = crawl && crawl.querySelector('.jb-crawl-track');
      jbCrawlHold = jbCrawlHeld(crawl);
      if (track) track.style.animationPlayState = jbCrawlHold ? 'paused' : '';
    };
    root.addEventListener('focusin', syncCrawlHold);
    root.addEventListener('focusout', () => setTimeout(syncCrawlHold, 0));
    root.addEventListener('mouseover', syncCrawlHold);
    root.addEventListener('mouseout', () => setTimeout(syncCrawlHold, 0));

    root.addEventListener('click', e => {
      const t = e.target;
      if (!t || !t.closest) return;
      wakeControls();

      if (t.closest('[data-jb-exit]')) { closeJumbotron(); return; }
      if (t.closest('[data-jb-fs]')) { toggleFullscreen(); return; }
      if (t.closest('[data-jb-ticker]')) { S.showTicker = !S.showTicker; persist(); renderJumbotron(); return; }
      if (t.closest('[data-jb-picker-toggle]')) { S.pickerOpen = !S.pickerOpen; renderJumbotron(); wakeControls(); return; }
      if (t.closest('[data-jb-picker-close]')) { S.pickerOpen = false; renderJumbotron(); wakeControls(); return; }

      const wall = t.closest('[data-jb-wall]');
      if (wall) {
        const w = wall.dataset.jbWall;
        S.pickerOpen = false;
        if (w === 'hero-rail') {
          S.mode = 'redzone';
        } else if (w === 'quad') {
          S.mode = 'isolate';
          S.isoLayout = 4;
          S.isoManual = false;
          const pool = collectLiveGames().map(it => Object.assign({}, it, computeHeat(it))).sort((a, b) => b.heat - a.heat);
          S.isoKeys = pool.slice(0, 4).map(it => it.key);
        }
        persist(); renderJumbotron(); return;
      }

      if (t.closest('[data-jb-bar-clean]')) {
        S.barClean = !S.barClean;
        persist();
        renderJumbotron();
        wakeControls();
        return;
      }

      const md = t.closest('[data-jb-mode]');
      if (md) { S.mode = md.dataset.jbMode; S.pickerOpen = false; persist(); renderJumbotron(); return; }

      const isoN = t.closest('[data-jb-iso-n]');
      if (isoN) {
        S.isoLayout = +isoN.dataset.jbIsoN || 2;
        if (S.isoLayout === 8) fillCompactKeys();
        else if (S.isoKeys.length < S.isoLayout) {
          const pool = collectLiveGames().map(it => Object.assign({}, it, computeHeat(it))).sort((a, b) => b.heat - a.heat);
          for (const it of pool) if (S.isoKeys.length < S.isoLayout && !S.isoKeys.includes(it.key)) S.isoKeys.push(it.key);
        }
        persist(); renderJumbotron(); return;
      }

      const focus = t.closest('[data-jb-focus]');
      if (focus && S.mode === 'isolate') {
        const k = focus.getAttribute('data-jb-focus');
        if (k) {
          S.isoKeys = [k].concat(S.isoKeys.filter(x => x !== k));
          S.isoLayout = 1;
          S.pickerOpen = false;
          persist(); renderJumbotron();
        }
        return;
      }

      const sc = t.closest('[data-jb-scope]');
      if (sc) { S.rzScope = sc.dataset.jbScope; S.sportFilter = 'all'; S.pinnedKey = null; S.heroKey = null; persist(); renderJumbotron(); return; }

      const spf = t.closest('[data-jb-spfilter]');
      if (spf) {
        const v = spf.dataset.jbSpfilter || 'all';
        S.sportFilter = v;
        if (v !== 'all' && !FB_SPORTS.has(v)) S.rzScope = 'all';
        S.pinnedKey = null; S.heroKey = null;
        persist(); renderJumbotron(); return;
      }

      const stf = t.closest('[data-jb-stfilter]');
      if (stf) {
        S.stateFilter = stf.dataset.jbStfilter || 'live';
        S.pinnedKey = null; S.heroKey = null;
        persist(); renderJumbotron(); return;
      }

      if (t.closest('[data-jb-autoswitch]') || t.closest('[data-jb-unpin]')) {
        if (S.pinnedKey) { S.pinnedKey = null; S.autoSwitch = true; S.heroSince = 0; }
        else { S.autoSwitch = !S.autoSwitch; }
        persist(); renderJumbotron(); return;
      }

      const pin = t.closest('[data-jb-pin]');
      if (pin) {
        S.pinnedKey = pin.dataset.jbPin;
        S.heroKey = S.pinnedKey;
        S.autoSwitch = false;
        S.heroSince = Date.now();
        persist(); renderJumbotron(); return;
      }

      const pk = t.closest('[data-jb-pick-toggle]');
      if (pk) {
        const k = pk.dataset.jbPickToggle;
        const cap = S.isoLayout === 8 ? 8 : 6;
        S.isoManual = true;
        if (S.isoKeys.includes(k)) S.isoKeys = S.isoKeys.filter(x => x !== k);
        else {
          if (S.isoKeys.length >= cap) S.isoKeys.shift();
          S.isoKeys.push(k);
          if (S.isoLayout !== 8 && S.isoKeys.length > S.isoLayout) S.isoLayout = S.isoKeys.length <= 2 ? 2 : (S.isoKeys.length <= 4 ? 4 : 6);
        }
        persist(); renderJumbotron(); return;
      }

      // Click outside Jumbotron content (backdrop/gutter) closes cleanly & returns focus to opener
      if (!t.closest('.jb-bar-wrap, .jb-tile, .jb-j5-shell, .jb-q4-tile, .jb-ticker, .jb-picker, .jb-upnext, .jb-empty-slot, .jb-close-float')) {
        if (S.pickerOpen) { S.pickerOpen = false; renderJumbotron(); }
        else closeJumbotron();
      }
    });
    return root;
  }

  function toggleFullscreen() {
    try {
      if (document.fullscreenElement || document.webkitFullscreenElement) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      } else if (root) {
        (root.requestFullscreen || root.webkitRequestFullscreen)?.call(root);
      }
    } catch {}
  }


  // v2.6.1 Smart on-screen Jumbotron polling. Reuses fetchSportIsolated(sp). No new endpoints.
  const lastJbFetchAt = Object.create(null);
  const jbPollStats = { calls: [], skippedActive: 0, ticks: 0, running: false };
  let jbPollTimer = 0;
  let jbPollBusy = false;
  let jbLastSlotAt = 0;
  const JB_SLOT_MS = 1500;
  const JB_SKIP = new Set(['racing', 'pga', 'boxing']);

  function jbGameTime(g) {
    if (!g) return NaN;
    if (g.date instanceof Date) return g.date.getTime();
    return Date.parse(g.date);
  }

  function jbSportGames(sp) {
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM[sp] && Array.isArray(SPORT_MEM[sp].games)) return SPORT_MEM[sp].games;
    return [];
  }

  function jbHasLive(sp) {
    return jbSportGames(sp).some(g => g && g.state === 'in');
  }

  function jbStartingSoon(sp) {
    const now = Date.now();
    return jbSportGames(sp).some(g => {
      if (!g || g.state !== 'pre') return false;
      const ts = jbGameTime(g);
      return Number.isFinite(ts) && ts - now <= 15 * 60 * 1000 && ts > now - 4 * 3600 * 1000;
    });
  }

  function syncAllLivePoolFromMem(sp) {
    const pool = window.__allLivePool;
    if (!pool || typeof pool.keys !== 'function') return;
    const list = jbSportGames(sp);
    for (const k of [...pool.keys()]) {
      const g = pool.get(k);
      const owner = (g && g._laSport) || String(k).split(':')[0];
      if (owner === sp) pool.delete(k);
    }
    for (const g of list) {
      if (!g || g.state !== 'in' || !Array.isArray(g.teams) || g.teams.length < 2) continue;
      const tagged = g._laSport === sp ? g : Object.assign({}, g, { _laSport: sp });
      pool.set(sp + ':' + String(g.id), tagged);
    }
  }

  function jbOnScreenSports() {
    const set = new Set();
    for (const key of lastShownKeys) {
      const sp = String(key).split(':')[0];
      if (sp) set.add(sp);
    }
    return set;
  }

  function jbSportHot(sp) {
    const onScreen = [...lastShownKeys].filter(k => String(k).split(':')[0] === sp);
    const gamesById = new Map(jbSportGames(sp).map(g => [String(g.id), g]));
    for (const key of onScreen) {
      const id = String(key).split(':').slice(1).join(':');
      const g = gamesById.get(id);
      if (!g || g.state !== 'in') continue;
      try { if (safeRedZone(g, sp) || safeCrunch(g, sp)) return true; } catch {}
    }
    return false;
  }

  function jbCandidates() {
    const now = Date.now();
    const active = typeof sport === 'string' ? sport : '';
    const onScreen = jbOnScreenSports();
    const out = [];
    const sports = typeof SPORTS === 'object' && SPORTS ? Object.keys(SPORTS) : [];
    for (const sp of sports) {
      if (JB_SKIP.has(sp) || !TEAM_SPORTS.has(sp)) continue;
      if (sp === active) { jbPollStats.skippedActive++; continue; }
      const live = jbHasLive(sp);
      const soon = jbStartingSoon(sp);
      let tier = 0;
      let interval = 0;
      if (onScreen.has(sp) && live) {
        tier = 1;
        interval = jbSportHot(sp) ? 15000 : 25000;
      } else if (S.mode === 'redzone' && S.rzScope === 'football' && FB_SPORTS.has(sp)) {
        if (live) { tier = 2; interval = 30000; }
        else if (soon) { tier = 2; interval = 90000; }
      } else if (S.mode === 'redzone' && S.rzScope === 'football') {
        // Same existing poller. Discover a sport once if prewarm has not cached it, then refresh live games for the rail.
        const known = typeof SPORT_MEM !== 'undefined' && SPORT_MEM[sp] && SPORT_MEM[sp].updatedAt;
        if (!known) { tier = 2; interval = 0; }
        else if (live || soon) { tier = 2; interval = 60000; }
      } else if ((S.mode === 'redzone' && S.rzScope === 'all') || S.showTicker) {
        if (live || soon) { tier = 2; interval = 60000; }
      }
      // Quad Wall / Isolate can open before other sports finish loading. Discover each
      // uncached team sport once through this same poller, then refresh live games.
      if (!tier && S.open) {
        const known = typeof SPORT_MEM !== 'undefined' && SPORT_MEM[sp] && SPORT_MEM[sp].updatedAt;
        if (!known) { tier = 2; interval = 0; }
        else if (S.mode === 'isolate' && (live || soon)) { tier = 2; interval = 60000; }
      }
      if (!tier) continue;
      const last = lastJbFetchAt[sp] || 0;
      const overdue = now - last - interval;
      if (overdue < 0) continue;
      if (typeof sportFetchInflight !== 'undefined' && sportFetchInflight.has(sp)) continue;
      out.push({ sp, tier, overdue });
    }
    out.sort((a, b) => (a.tier - b.tier) || (b.overdue - a.overdue));
    return out;
  }

  async function jbPollSlot() {
    if (!S.open || document.hidden || jbPollBusy) return;
    const now = Date.now();
    if (jbLastSlotAt && now - jbLastSlotAt < JB_SLOT_MS) return;
    jbPollStats.ticks++;
    const due = jbCandidates();
    if (!due.length) return;
    const pick = due[0];
    if (typeof fetchSportIsolated !== 'function') return;
    jbPollBusy = true;
    jbLastSlotAt = Date.now();
    lastJbFetchAt[pick.sp] = jbLastSlotAt;
    jbPollStats.calls.push({ sp: pick.sp, tier: pick.tier, at: jbLastSlotAt });
    try {
      await fetchSportIsolated(pick.sp);
      syncAllLivePoolFromMem(pick.sp);
      if (S.open) renderJumbotron();
    } catch {}
    finally { jbPollBusy = false; }
  }

  function stopJbPoller() {
    if (jbPollTimer) clearInterval(jbPollTimer);
    jbPollTimer = 0;
    jbPollStats.running = false;
  }

  function startJbPoller() {
    stopJbPoller();
    if (!S.open || document.hidden) return;
    jbPollStats.running = true;
    jbPollTimer = setInterval(() => { jbPollSlot(); }, JB_SLOT_MS);
    jbPollSlot();
  }

  document.addEventListener('visibilitychange', () => {
    if (!S.open) return;
    if (document.hidden) stopJbPoller();
    else startJbPoller();
  });

  let jbOpenerEl = null;
  let jbLastFocusSel = '';
  const JB_FOCUS_ATTRS = [
    'data-jb-wall', 'data-jb-mode', 'data-jb-iso-n', 'data-jb-scope',
    'data-jb-spfilter', 'data-jb-stfilter', 'data-jb-pin', 'data-jb-focus',
    'data-jb-pick-toggle', 'data-jb-key', 'data-jb-reveal',
    'data-jb-bar-clean', 'data-jb-ticker', 'data-jb-fs', 'data-jb-exit',
    'data-jb-autoswitch', 'data-jb-unpin', 'data-jb-picker-toggle', 'data-jb-picker-close',
    'data-jb-crawl'
  ];
  function jbFocusSel(el) {
    if (!el || !el.getAttribute) return '';
    for (const attr of JB_FOCUS_ATTRS) {
      if (el.hasAttribute(attr)) {
        const val = el.getAttribute(attr);
        if (val) {
          const escVal = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
            ? CSS.escape(val)
            : String(val).replace(/["\\]/g, '\\$&');
          return '[' + attr + '="' + escVal + '"]';
        }
        return '[' + attr + ']';
      }
    }
    return '';
  }
  function jbFocusable() {
    if (!root) return [];
    const nodes = root.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    const out = [];
    for (const el of nodes) {
      if (el.hidden || el.closest('[hidden]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) out.push(el);
    }
    return out;
  }
  function jbFocusFirst() {
    if (!root || !S.open || root.hidden) return;
    const list = jbFocusable();
    const target = list[0] || root;
    try { target.focus({ preventScroll: true }); } catch { try { target.focus(); } catch {} }
    const sel = jbFocusSel(target);
    if (sel) jbLastFocusSel = sel;
  }
  function jbRestoreFocus(sel) {
    if (!S.open || !root || root.hidden) return;
    const cur = document.activeElement;
    if (cur && cur !== document.body && cur !== root && root.contains(cur)) {
      const s = jbFocusSel(cur);
      if (s) jbLastFocusSel = s;
      return;
    }
    const want = sel || jbLastFocusSel;
    if (want) {
      try {
        const match = root.querySelector(want);
        if (match && !match.disabled && !match.hidden && !match.closest('[hidden]')) {
          const r = match.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            try { match.focus({ preventScroll: true }); } catch { try { match.focus(); } catch {} }
            if (document.activeElement === match) {
              jbLastFocusSel = want;
              return;
            }
          }
        }
      } catch {}
    }
    jbFocusFirst();
  }

  function openJumbotron(opener) {
    ensureRoot();
    root.tabIndex = -1;
    jbLastFocusSel = '';
    jbOpenerEl = (opener && typeof opener.focus === 'function')
      ? opener
      : ((document.activeElement && document.activeElement !== document.body && typeof document.activeElement.focus === 'function')
        ? document.activeElement
        : ($('jb-dock-btn') || null));
    S.open = true;
    jbBoardScope = null;
    syncJumbotronScope();
    S.pickerOpen = false;
    jbCrawlSavedTime = 0;
    jbCrawlHold = false;
    root.hidden = false;
    root.classList.add('open');
    window.__jbWakeActive = true;
    if (typeof window.__v24SyncWakeLock === 'function') window.__v24SyncWakeLock();
    if (typeof ScrollLock !== 'undefined' && ScrollLock.syncDialogs) ScrollLock.syncDialogs();
    renderJumbotron();
    wakeControls();
    jbFocusFirst();

    clearInterval(uiTimer);
    uiTimer = setInterval(() => {
      if (!S.open || document.hidden) return;
      
      const live = collectLiveGames();
      // Re-render every 1s on off-hours countdown, or every 4s when live to clear expired pulses/dwell cleanly
      if (!live.length || (Math.floor(Date.now() / 1000) % 4 === 0)) {
        renderJumbotron();
      }
    }, 1000);

    startJbPoller();

    clearInterval(shiftTimer);
    shiftTimer = setInterval(() => {
      if (!S.open || document.hidden) return;
      const rm = (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) || document.documentElement.dataset.rm === '1';
      if (rm) return;
      S.shiftIdx = (S.shiftIdx + 1) % SHIFT_STEPS.length;
      const st = root && root.querySelector('.jb-stage');
      if (st) {
        const [dx, dy] = SHIFT_STEPS[S.shiftIdx];
        st.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)';
      }
    }, SHIFT_MS);
  }

  function closeJumbotron() {
    if (!S.open) return;
    S.open = false;
    S.pickerOpen = false;
    S.simActive = false;
    jbLastFocusSel = '';
    clearTimeout(idleTimer); idleTimer = 0;
    clearInterval(uiTimer); uiTimer = 0;
    clearInterval(shiftTimer); shiftTimer = 0;
    stopJbPoller();
    if (root) { root.classList.remove('open', 'jb-idle', 'is-idle'); root.hidden = true; }
    window.__jbWakeActive = false;
    if (typeof window.__v24SyncWakeLock === 'function') window.__v24SyncWakeLock();
    try {
      if (document.fullscreenElement === root || document.webkitFullscreenElement === root) {
        (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      }
    } catch {}
    if (typeof ScrollLock !== 'undefined' && ScrollLock.syncDialogs) ScrollLock.syncDialogs();
    const ret = jbOpenerEl;
    jbOpenerEl = null;
    if (ret && document.contains(ret) && typeof ret.focus === 'function') {
      try { ret.focus({ preventScroll: true }); } catch { try { ret.focus(); } catch {} }
    }
  }

  // Mount tablet/desktop (>=768px) dock button inside .hdr-tools (CSS keeps it hidden on mobile <768px)
  function mountDockBtn() {
    const tools = document.querySelector('.hdr-tools');
    if (!tools || $('jb-dock-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'jb-dock-btn';
    btn.className = 'jb-no-live';
    btn.title = 'Open Jumbotron Mode (TV & RedZone)';
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 20h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span class="v3-dlbl">Jumbotron</span>';
    btn.addEventListener('click', () => openJumbotron(btn));
    const sbtn = $('settings-btn');
    tools.insertBefore(btn, sbtn || null);
    syncJumbotronButtonVisibility();
  }

  function countHeaderLiveGames() {
    const seen = new Set();
    const consider = (g, sp) => {
      if (!g || g.state !== 'in') return;
      const s = sp || g._laSport || '';
      const id = s + ':' + String(g.id || '');
      seen.add(id);
    };
    if (window.__allLivePool && typeof window.__allLivePool.entries === 'function') {
      for (const [k, g] of window.__allLivePool.entries()) consider(g, g && g._laSport || String(k).split(':')[0]);
    }
    if (Array.isArray(games)) {
      for (const g of games) consider(g, g && (g._laSport || (typeof sport === 'string' ? sport : '')));
    }
    return seen.size;
  }

  function syncJumbotronButtonVisibility() {
    const btn = $('jb-dock-btn');
    if (!btn) return;
    const liveCount = countHeaderLiveGames();
    btn.classList.toggle('jb-no-live', liveCount === 0);
    btn.hidden = liveCount === 0;
    btn.setAttribute('aria-hidden', liveCount === 0 ? 'true' : 'false');
  }
  window.__syncJumbotronButtonVisibility = syncJumbotronButtonVisibility;
  mountDockBtn();
  syncJumbotronButtonVisibility();

  // Global launcher click (Settings menu button) + Escape / Tab focus trap handling
  document.addEventListener('click', e => {
    const ln = e.target && e.target.closest && e.target.closest('[data-jb-launch]');
    if (!ln) return;
    e.preventDefault();
    const sm = $('settings-modal');
    if (sm && sm.open) sm.close();
    openJumbotron(ln);
  });

  document.addEventListener('keydown', e => {
    if (!S.open) return;
    wakeControls();
    if (e.key === 'Tab') {
      const list = jbFocusable();
      if (!list.length) {
        e.preventDefault();
        if (root) root.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const cur = document.activeElement;
      if (!root || !root.contains(cur) || cur === root) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && cur === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && cur === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      const list = jbFocusable();
      if (!list.length) {
        e.preventDefault();
        if (root) root.focus();
        return;
      }
      e.preventDefault();
      const cur = document.activeElement;
      const idx = list.indexOf(cur);
      const step = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : -1;
      const next = idx === -1
        ? (step > 0 ? list[0] : list[list.length - 1])
        : list[(idx + step + list.length) % list.length];
      try { next.focus({ preventScroll: true }); } catch { try { next.focus(); } catch {} }
      const sel = jbFocusSel(next);
      if (sel) jbLastFocusSel = sel;
      return;
    }
    const tagNm = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
    const isTyping = tagNm === 'INPUT' || tagNm === 'TEXTAREA' || tagNm === 'SELECT' || !!(e.target && e.target.isContentEditable);
    const isBackKey = e.key === 'Escape' || e.key === 'BrowserBack' || e.key === 'GoBack' || e.key === 'XF86Back'
      || e.keyCode === 461 || e.keyCode === 10009 || (e.key === 'Backspace' && !isTyping);
    if (isBackKey) {
      e.preventDefault();
      if (S.pickerOpen) { S.pickerOpen = false; jbLastFocusSel = ''; renderJumbotron(); jbFocusFirst(); }
      else closeJumbotron();
    }
  });

  document.addEventListener('focusin', e => {
    if (!S.open || !root || root.hidden) return;
    if (!root.contains(e.target)) {
      jbRestoreFocus(jbLastFocusSel);
      return;
    }
    if (e.target !== root) {
      const sel = jbFocusSel(e.target);
      if (sel) jbLastFocusSel = sel;
    }
  });

  document.addEventListener('fullscreenchange', () => { if (S.open) renderJumbotron(); });

  // Sync Jumbotron immediately whenever existing app polling renders fresh data (ZERO extra API calls)
  if (typeof registerPostRenderHook === 'function') {
    registerPostRenderHook(() => {
      syncJumbotronButtonVisibility();
      if (S.open && !S.simActive) renderJumbotron();
    });
  }

  // Clean public handle for QA / inspection
  window.__jumbotron = {
    open: openJumbotron,
    close: closeJumbotron,
    state: () => Object.assign({}, S, { wakeActive: !!window.__jbWakeActive }),
    _selectRedZone: selectRedZoneOrder,
    _computeHeat: computeHeat,
    _collectLive: collectLiveGames,
    _pollStats: () => ({ running: jbPollStats.running, calls: jbPollStats.calls.slice(), last: Object.assign({}, lastJbFetchAt), shown: [...lastShownKeys], busy: jbPollBusy }),
    _smartPollTick: () => jbPollSlot(),
    _setState: patch => { Object.assign(S, patch || {}); if (S.open) renderJumbotron(); },
  };
})();

// === living-motion ===
(function initLivingMotion() {
  if (!FEATURES || !FEATURES.livingMotion) return;

  const HIST_MAX = 140;
  const SWEEP_MS = 950;
  const FLIP_MS = 1350;
  const FB_SPORTS = new Set(['nfl', 'cfb']);

  const RUN_STORE_KEY = 'hz-runs-v29';
  // Per-game poll delta history (gid -> state)
  const hist = new Map();
  // Previous marker percentage positions for batched FLIP glide across innerHTML re-renders
  const posMem = new Map();
  // Last rendered chip key per card/tile (only animate hzChipIn when chip actually changes!)
  const chipKeyMem = new Map();
  // Track last poll timestamp for #note-pill Live Heartbeat shimmer
  let lastPollTs = 0;
  let shimmerTimer = 0;
  let jbObserver = null;
  let jbRaf = 0;
  let jbSyncing = false;

  function loadRunAnchors() {
    try {
      const raw = sessionStorage.getItem(RUN_STORE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch { return {}; }
  }
  function saveRunAnchors() {
    try {
      const out = {};
      const now = Date.now();
      for (const [gid, r] of hist.entries()) {
        if (!r || now - (r.seenAt || 0) > 6 * 3600 * 1000) continue;
        out[gid] = {
          sA: r.sA, sH: r.sH, runTeam: r.runTeam, runPts: r.runPts,
          runVerified: !!r.runVerified, leadChanges: r.leadChanges,
          lastNonZeroLead: r.lastNonZeroLead, seenAt: r.seenAt,
        };
      }
      sessionStorage.setItem(RUN_STORE_KEY, JSON.stringify(out));
    } catch {}
  }
  let storedAnchors = loadRunAnchors();

  function isMotionReduced() {
    try {
      if (document.documentElement.dataset.rm === '1') return true;
      if (document.documentElement.dataset.effects === 'off') return true;
      if (typeof reduceMotion === 'function' && reduceMotion()) return true;
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch { return false; }
  }

  function safeHex(c, fallback) {
    const s = String(c || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{6}$/i.test(s)) return '#' + s;
    if (/^[0-9a-f]{3}$/i.test(s)) return '#' + s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return fallback || '#38bdf8';
  }

  function ordinal(n) {
    const v = n % 100;
    if (v >= 11 && v <= 13) return n + 'TH';
    const r = n % 10;
    return n + (r === 1 ? 'ST' : r === 2 ? 'ND' : r === 3 ? 'RD' : 'TH');
  }

  function runThreshold(sp) {
    if (sp === 'nba') return 8;
    if (sp === 'nfl' || sp === 'cfb') return 10;
    if (sp === 'nhl' || sp === 'mlb') return 3;
    return 99;
  }

  function safeIsRedZone(g, sp) {
    if (!g || g.state !== 'in') return false;
    try {
      if (typeof isRedZoneGame === 'function' && isRedZoneGame(g)) return true;
    } catch {}
    if (FB_SPORTS.has(sp) && g.sit && g.sit.isRedZone) return true;
    return false;
  }

  function safeIsCrunch(g, sp) {
    if (!g || g.state !== 'in') return false;
    try {
      if (typeof isCrunchGame === 'function' && isCrunchGame(g)) return true;
    } catch {}
    const p = Number(g.period || 0);
    if ((sp === 'nfl' || sp === 'cfb' || sp === 'nba') && p >= 5) return true;
    if (sp === 'nhl' && p >= 4) return true;
    if (sp === 'mlb' && p >= 10) return true;
    return false;
  }

  function computeTension(g, sp) {
    if (!g || g.state !== 'in') return '';
    if (safeIsRedZone(g, sp)) return 'hot';
    try {
      if (typeof fbImpactState === 'function') {
        const imp = fbImpactState(g);
        if (imp && (imp.kind === 'rz' || imp.kind === 'goal' || imp.kind === 'td')) return 'hot';
      }
    } catch {}
    if (safeIsCrunch(g, sp)) return 'warm';
    // Match Jumbotron safeCrunch: NFL/CFB 4th quarter with <= 4:00 left, or OT, and margin <= 8.
    if (FB_SPORTS.has(sp)) {
      let broken = false;
      try { broken = typeof isGameBreak === 'function' && isGameBreak(g); } catch {}
      if (!broken) {
        const a = parseFloat(g.teams?.[0]?.score), h = parseFloat(g.teams?.[1]?.score);
        const p = +g.period || 0;
        const secs = typeof clockSecs === 'function' ? clockSecs(g.clock) : null;
        if (Number.isFinite(a) && Number.isFinite(h) && secs != null && secs > 0 && ((p === 4 && secs <= 240) || p > 4) && Math.abs(a - h) <= 8) return 'warm';
      }
    }
    const d = String(g.detail || '').toUpperCase();
    if (/\bOT\b|OVERTIME|SO\b|SHOOTOUT|POWER PLAY|BASES LOADED/.test(d)) return 'warm';
    return 'calm';
  }

  // Gather live games from already-fetched pools (ZERO network requests)
  function collectLiveMap() {
    const out = new Map();
    const curSp = (typeof sport === 'string' && sport) ? sport : 'nfl';
    if (Array.isArray(typeof games !== 'undefined' ? games : null)) {
      for (const g of games) {
        if (!g || !g.id || !Array.isArray(g.teams) || g.teams.length < 2) continue;
        const sp = g._laSport || curSp;
        out.set(sp + ':' + String(g.id), { g, sp, gid: sp + ':' + String(g.id) });
      }
    }
    if (window.__allLivePool && typeof window.__allLivePool.entries === 'function') {
      for (const [k, g] of window.__allLivePool.entries()) {
        if (!g || !g.id || !Array.isArray(g.teams) || g.teams.length < 2) continue;
        const sp = g._laSport || String(k).split(':')[0] || curSp;
        const gid = sp + ':' + String(g.id);
        if (!out.has(gid)) out.set(gid, { g, sp, gid });
      }
    }
    return out;
  }

  // Update per-game delta history (scoring runs, lead changes, score deltas, Red Zone)
  function ingestPoll(liveMap, now) {
    now = now || Date.now();
    const activeIds = new Set();

    for (const [gid, item] of liveMap.entries()) {
      const { g, sp } = item;
      if (g.state !== 'in') {
        hist.delete(gid);
        continue;
      }
      activeIds.add(gid);
      const sA = parseFloat(g.teams[0]?.score);
      const sH = parseFloat(g.teams[1]?.score);
      const nA = Number.isFinite(sA) ? sA : 0;
      const nH = Number.isFinite(sH) ? sH : 0;
      const curLead = nA > nH ? 'a' : (nH > nA ? 'h' : 't');
      const rz = safeIsRedZone(g, sp);
      const tension = computeTension(g, sp);

      let rec = hist.get(gid);
      let dirty = false;
      if (!rec) {
        const savedRec = storedAnchors && storedAnchors[gid];
        const canResume = !!(savedRec && nA >= (savedRec.sA || 0) && nH >= (savedRec.sH || 0));
        let initTeam = -1, initPts = 0, initVerified = false;
        if (nA > 0 && nH === 0) {
          initTeam = 0; initPts = nA; initVerified = true;
        } else if (nH > 0 && nA === 0) {
          initTeam = 1; initPts = nH; initVerified = true;
        } else if (nA === 0 && nH === 0) {
          initVerified = true;
        } else if (canResume) {
          initTeam = savedRec.runTeam;
          initPts = savedRec.runPts || 0;
          initVerified = !!savedRec.runVerified;
          const rDA = nA - (savedRec.sA || 0), rDH = nH - (savedRec.sH || 0);
          if (rDA > 0 && rDH === 0) {
            if (initTeam === 0 && initVerified) initPts += rDA;
            else if (initTeam !== 0) { initTeam = 0; initPts = rDA; initVerified = true; }
          } else if (rDH > 0 && rDA === 0) {
            if (initTeam === 1 && initVerified) initPts += rDH;
            else if (initTeam !== 1) { initTeam = 1; initPts = rDH; initVerified = true; }
          } else if (rDA > 0 && rDH > 0) {
            initTeam = -1; initPts = 0; initVerified = false;
          }
        }
        rec = {
          gid, sp,
          sA: nA, sH: nH,
          prevA: nA, prevH: nH,
          lead: curLead,
          lastNonZeroLead: (canResume && savedRec.lastNonZeroLead) ? savedRec.lastNonZeroLead : (curLead === 't' ? '' : curLead),
          leadChanges: canResume ? (savedRec.leadChanges || 0) : 0,
          leadSweepAt: 0,
          leadColor: '',
          scoreFlipAt: [0, 0],
          scoreFlipFrom: [nA, nH],
          scoreFlipColor: ['', ''],
          runTeam: initTeam,
          runPts: initPts,
          runVerified: initVerified,
          rz,
          tension,
          seenAt: now,
        };
        hist.set(gid, rec);
        dirty = true;
        continue;
      }

      if (!isSnapshotFresh(rec.seenAt)) {
        rec.sA = nA; rec.sH = nH; rec.prevA = nA; rec.prevH = nH;
        rec.lead = curLead;
        if (curLead !== 't') rec.lastNonZeroLead = curLead;
        rec.rz = rz; rec.tension = tension; rec.seenAt = now;
        continue;
      }
      const dA = nA - rec.sA;
      const dH = nH - rec.sH;
      if (dA !== 0 || dH !== 0) dirty = true;

      // Score flip tracking (for Jumbotron tiles & telemetry)
      if (dA > 0) {
        rec.scoreFlipFrom[0] = rec.sA;
        rec.scoreFlipAt[0] = now;
        rec.scoreFlipColor[0] = safeHex(g.teams[0]?.color, '#38bdf8');
      }
      if (dH > 0) {
        rec.scoreFlipFrom[1] = rec.sH;
        rec.scoreFlipAt[1] = now;
        rec.scoreFlipColor[1] = safeHex(g.teams[1]?.color, '#38bdf8');
      }

      // Accurate scoring-run tracking:
      // 1) Shutout: opponent has 0 -> full leader score IS the exact run (e.g. 31-0 => 31-0 RUN)
      // 2) Both scored pre-open: stay unverified until opponent scores (so we never show a partial run)
      if (nA > 0 && nH === 0) {
        rec.runTeam = 0;
        rec.runPts = nA;
        rec.runVerified = true;
      } else if (nH > 0 && nA === 0) {
        rec.runTeam = 1;
        rec.runPts = nH;
        rec.runVerified = true;
      } else if (dA > 0 && dH === 0) {
        if (rec.runTeam === 0 && rec.runVerified) {
          rec.runPts += dA;
        } else if (rec.runTeam === 1 || rec.runVerified) {
          rec.runTeam = 0; rec.runPts = dA; rec.runVerified = true;
        } else {
          // Unverified mid-game open: team 0 scored, we know team 1 did NOT score last -> mark team 0 as active candidate,
          // but keep runVerified false until we see the opponent score or a shutout!
          rec.runTeam = 0; rec.runPts = (rec.runPts || 0) + dA;
        }
      } else if (dH > 0 && dA === 0) {
        if (rec.runTeam === 1 && rec.runVerified) {
          rec.runPts += dH;
        } else if (rec.runTeam === 0 || rec.runVerified) {
          rec.runTeam = 1; rec.runPts = dH; rec.runVerified = true;
        } else {
          rec.runTeam = 1; rec.runPts = (rec.runPts || 0) + dH;
        }
      } else if (dA > 0 && dH > 0) {
        rec.runTeam = -1;
        rec.runPts = 0;
        rec.runVerified = false;
      }

      // Lead-change detection (including flips across a tie)
      if (curLead !== 't') {
        if (rec.lastNonZeroLead && rec.lastNonZeroLead !== curLead) {
          rec.leadChanges += 1;
          rec.leadSweepAt = now;
          const leadTeam = curLead === 'a' ? g.teams[0] : g.teams[1];
          rec.leadColor = safeHex(leadTeam?.color, '#38bdf8');
        }
        rec.lastNonZeroLead = curLead;
      }

      rec.prevA = rec.sA;
      rec.prevH = rec.sH;
      rec.sA = nA;
      rec.sH = nH;
      rec.lead = curLead;
      rec.rz = rz;
      rec.tension = tension;
      rec.seenAt = now;
    }

    // Keep in-memory history strictly bounded
    if (hist.size > HIST_MAX) {
      for (const [k, v] of hist.entries()) {
        if (!activeIds.has(k) && (now - (v.seenAt || 0) > 120000)) hist.delete(k);
        if (hist.size <= HIST_MAX) break;
      }
    }
    saveRunAnchors();
  }

  // Compute the single highest-priority earned momentum chip for a live game
  function computeMomentumChip(rec, g) {
    if (!rec || !g || g.state !== 'in') return null;
    const sp = rec.sp;
    const need = runThreshold(sp);

    if (rec.runVerified && rec.runTeam >= 0 && rec.runPts >= need) {
      const t = g.teams[rec.runTeam];
      const ab = (t && t.name) ? String(t.name).slice(0, 5) : '';
      return {
        tone: 'run',
        text: '⚡ ' + (ab ? ab + ' ' : '') + rec.runPts + '-0 RUN',
        color: safeHex(t && t.color, '#38bdf8'),
        key: 'run:' + rec.runTeam + ':' + rec.runPts,
      };
    }
    if (rec.leadChanges >= 2) {
      return {
        tone: 'lead',
        text: '⇄ ' + ordinal(rec.leadChanges) + ' LEAD CHG',
        color: '#f59e0b',
        key: 'lead:' + rec.leadChanges,
      };
    }
    if (rec.rz && FB_SPORTS.has(sp)) {
      return {
        tone: 'rz',
        text: '🔴 RZ THREAT',
        color: '#ef4444',
        key: 'rz:1',
      };
    }
    return null;
  }

  // Ensure the dedicated .hz-fx overlay exists inside a card or Jumbotron tile
  function ensureFxLayer(el) {
    let fx = el.querySelector(':scope > .hz-fx');
    if (!fx) {
      fx = document.createElement('span');
      fx.className = 'hz-fx';
      fx.setAttribute('aria-hidden', 'true');
      fx.innerHTML = '<i class="hz-breath"></i><i class="hz-sweep"></i><i class="hz-sheen"></i>';
      el.prepend(fx);
    }
    return fx;
  }

  // Fire a 1-shot lead-change team-color light sweep cleanly
  function triggerSweep(el, color, sweepAt) {
    if (!el || isMotionReduced()) return;
    if (sweepAt && el.dataset.hzSweepAt === String(sweepAt)) return;
    const fx = ensureFxLayer(el);
    const sw = fx.querySelector('.hz-sweep');
    if (!sw) return;
    if (sweepAt) el.dataset.hzSweepAt = String(sweepAt);
    sw.style.setProperty('--hz-sweep-col', safeHex(color, '#38bdf8'));
    sw.classList.remove('hz-sweeping');
    void sw.offsetWidth;
    sw.classList.add('hz-sweeping');
    clearTimeout(sw._hzT);
    sw._hzT = setTimeout(() => { sw.classList.remove('hz-sweeping'); }, SWEEP_MS);
  }

  // Trigger 1-shot Live Heartbeat shimmer on #note-pill
  function triggerPollShimmer() {
    if (isMotionReduced()) return;
    const pill = document.getElementById('note-pill');
    if (!pill) return;
    pill.classList.remove('hz-shimmer');
    void pill.offsetWidth;
    pill.classList.add('hz-shimmer');
    clearTimeout(shimmerTimer);
    shimmerTimer = setTimeout(() => {
      pill.classList.remove('hz-shimmer');
    }, 920);
  }

  // Parse a percentage CSS inline value (e.g., "64.2%")
  function parsePct(val) {
    if (!val || typeof val !== 'string') return null;
    const m = /(-?\d+(?:\.\d+)?)%/.exec(val);
    return m ? parseFloat(m[1]) : null;
  }

  // Batched FLIP glide so markers glide smoothly even when innerHTML recreates DOM nodes
  function collectAndGlideMarkers(containers) {
    if (isMotionReduced() || !containers || !containers.length) return;
    const pending = [];

    const trackEl = (memKey, el, prop, curPct) => {
      if (!el || !Number.isFinite(curPct)) return;
      const prev = posMem.get(memKey);
      posMem.set(memKey, curPct);
      if (prev != null && Math.abs(curPct - prev) >= 0.45 && Math.abs(curPct - prev) <= 95) {
        pending.push({ el, prop, prev, cur: curPct });
      }
    };

    for (const { el, keyPrefix } of containers) {
      const fmkr = el.querySelector('.hudt .fmkr');
      if (fmkr) trackEl(keyPrefix + ':fmkr', fmkr, 'left', parsePct(fmkr.style.left));

      const puck = el.querySelector('.hudt .tug-puck');
      if (puck) trackEl(keyPrefix + ':puck', puck, 'left', parsePct(puck.style.left));

      const tugBars = el.querySelectorAll('.hudt .tug > i');
      if (tugBars.length >= 2) {
        trackEl(keyPrefix + ':tug0', tugBars[0], 'width', parsePct(tugBars[0].style.width));
        trackEl(keyPrefix + ':tug1', tugBars[1], 'width', parsePct(tugBars[1].style.width));
      }

      const turfBall = el.querySelector('.v3-turf-ball');
      if (turfBall) trackEl(keyPrefix + ':tball', turfBall, 'left', parsePct(turfBall.style.left));
      const turfLos = el.querySelector('.v3-turf-los');
      if (turfLos) trackEl(keyPrefix + ':tlos', turfLos, 'left', parsePct(turfLos.style.left));
      const turfFd = el.querySelector('.v3-turf-fd');
      if (turfFd) trackEl(keyPrefix + ':tfd', turfFd, 'left', parsePct(turfFd.style.left));

      const wpBars = el.querySelectorAll('.rt-wpb > i');
      if (wpBars.length >= 2) {
        trackEl(keyPrefix + ':wp0', wpBars[0], 'width', parsePct(wpBars[0].style.width));
        trackEl(keyPrefix + ':wp1', wpBars[1], 'width', parsePct(wpBars[1].style.width));
      }

      const mpSegs = el.querySelectorAll('.mp-bar .mp-seg');
      if (mpSegs.length >= 2) {
        trackEl(keyPrefix + ':mp0', mpSegs[0], 'width', parsePct(mpSegs[0].style.width));
        trackEl(keyPrefix + ':mp1', mpSegs[1], 'width', parsePct(mpSegs[1].style.width));
      }
      const mpBar = el.querySelector('.mp-bar');
      const mpTick = el.querySelector('.mp-bar .mp-tick');
      if (mpBar && mpTick) {
        const spv = parsePct(mpBar.style.getPropertyValue('--split'));
        if (spv != null) trackEl(keyPrefix + ':mptick', mpTick, 'left', spv);
      }

      const jbBall = el.querySelector('.jb-field-ball');
      if (jbBall) trackEl(keyPrefix + ':jball', jbBall, 'left', parsePct(jbBall.style.left));
      const jbWp = el.querySelectorAll('.jb-wp-track > i');
      if (jbWp.length >= 2) {
        trackEl(keyPrefix + ':jwp0', jbWp[0], 'width', parsePct(jbWp[0].style.width));
        trackEl(keyPrefix + ':jwp1', jbWp[1], 'width', parsePct(jbWp[1].style.width));
      }
    }

    if (!pending.length) return;
    // Phase 1: snap to previous positions with transitions suppressed
    for (const p of pending) {
      p.el.style.transition = 'none';
      p.el.style[p.prop] = p.prev + '%';
    }
    // Single batched layout commit, then glide to target positions on next frame
    requestAnimationFrame(() => {
      for (const p of pending) {
        p.el.style.transition = '';
        p.el.style[p.prop] = p.cur + '%';
      }
    });
  }

  // Upsert or remove compact momentum chip on a main card
  function syncCardMomentumChip(cardEl, chip) {
    const top = cardEl.querySelector(':scope > .rt-top');
    if (!top) return;
    let cur = top.querySelector(':scope > .hz-mom-chip');

    // Suppress duplicate labels already shown in card badges / smart tabs
    if (chip) {
      const existingTxt = (
        (cardEl.querySelector(':scope > .smart-tab-row')?.textContent || '') + ' ' +
        (top.querySelector(':scope > .rt-tr')?.textContent || '') + ' ' +
        (cardEl.querySelector(':scope > .v3-moment-strip')?.textContent || '')
      ).toUpperCase();
      if (chip.tone === 'rz' && /RED ZONE/.test(existingTxt)) chip = null;
      else if (chip.tone === 'run' && /\bRUN\b/.test(existingTxt)) chip = null;
    }

    const memKey = 'c:' + (cardEl.dataset.gid || '');
    if (!chip) {
      chipKeyMem.delete(memKey);
      if (cur) cur.remove();
      return;
    }
    const changed = chipKeyMem.get(memKey) !== chip.key;
    chipKeyMem.set(memKey, chip.key);
    if (!cur) {
      cur = document.createElement('span');
      const lg = top.querySelector(':scope > .rt-lg');
      if (lg) lg.after(cur);
      else top.prepend(cur);
    }
    const cls = 'hz-mom-chip hz-mom-' + chip.tone + (changed ? ' hz-chip-enter' : '');
    if (cur.className !== cls) cur.className = cls;
    if (cur.textContent !== chip.text) cur.textContent = chip.text;
    cur.title = chip.text;
    cur.style.setProperty('--hz-chip-accent', chip.color);
  }

  // Apply Living Motion to all cards in #list
  function syncMainCards(liveMap, now) {
    const list = document.getElementById('list');
    if (!list) return;
    const cards = list.querySelectorAll('article.game.rt');
    const glideTargets = [];

    for (const el of cards) {
      // Every raised game card gets the restrained tactile hover/tap sheen layer
      ensureFxLayer(el);

      const gid = el.dataset.gid;
      const item = gid ? liveMap.get(gid) : null;
      const isLive = el.classList.contains('live') && item && item.g.state === 'in';

      if (!isLive) {
        if (el.hasAttribute('data-hz-tension')) el.removeAttribute('data-hz-tension');
        syncCardMomentumChip(el, null);
        continue;
      }

      const rec = hist.get(gid);
      const tension = (rec && rec.tension) || computeTension(item.g, item.sp) || 'calm';
      if (el.getAttribute('data-hz-tension') !== tension) {
        el.setAttribute('data-hz-tension', tension);
      }

      if (rec && rec.leadSweepAt && (now - rec.leadSweepAt <= SWEEP_MS)) {
        triggerSweep(el, rec.leadColor, rec.leadSweepAt);
      }

      const chip = computeMomentumChip(rec, item.g);
      syncCardMomentumChip(el, chip);

      glideTargets.push({ el, keyPrefix: 'c:' + gid });
    }

    collectAndGlideMarkers(glideTargets);
  }

  // Apply Living Motion to open Jumbotron tiles (called synchronously after renderJumbotron -> 0 flicker!)
  function syncJumbotronTiles(now) {
    now = now || Date.now();
    const jbRoot = document.getElementById('jb-root');
    if (!jbRoot || jbRoot.hidden) return;
    jbSyncing = true;
    try {
    const liveMap = collectLiveMap();
    ingestPoll(liveMap, now);
    const tiles = jbRoot.querySelectorAll('article.jb-tile');
    const glideTargets = [];

    for (const tile of tiles) {
      ensureFxLayer(tile);
      const key = tile.dataset.jbKey || tile.dataset.jbPin || tile.dataset.jbFocus || '';
      const item = key ? liveMap.get(key) : null;
      const rec = key ? hist.get(key) : null;

      // Tension breathing (live tiles only; compact upcoming tiles stay calm/off)
      if (item && item.g.state === 'in') {
        const tension = tile.classList.contains('is-rz')
          ? 'hot'
          : (tile.classList.contains('is-crunch') ? 'warm' : ((rec && rec.tension) || 'calm'));
        if (tile.getAttribute('data-hz-tension') !== tension) {
          tile.setAttribute('data-hz-tension', tension);
        }
      } else if (tile.classList.contains('is-rz')) {
        tile.setAttribute('data-hz-tension', 'hot');
      } else if (tile.classList.contains('is-crunch')) {
        tile.setAttribute('data-hz-tension', 'warm');
      } else {
        tile.removeAttribute('data-hz-tension');
      }

      // Lead-change team-color sweep on Jumbotron tiles
      if (rec && rec.leadSweepAt && (now - rec.leadSweepAt <= SWEEP_MS)) {
        triggerSweep(tile, rec.leadColor, rec.leadSweepAt);
      }

      // Mechanical score flip on Jumbotron tiles when a score increased recently
      if (rec && !isMotionReduced()) {
        const scNodes = tile.querySelectorAll('.jb-sc');
        if (scNodes.length >= 2) {
          for (let i = 0; i < 2; i++) {
            const at = rec.scoreFlipAt[i];
            if (at && (now - at <= FLIP_MS) && scNodes[i].dataset.hzFlipAt !== String(at)) {
              const curTxt = scNodes[i].textContent.trim();
              const oldVal = rec.scoreFlipFrom[i];
              if (String(oldVal) !== curTxt) {
                scNodes[i].dataset.hzFlipAt = String(at);
                scNodes[i].style.setProperty('--popc', rec.scoreFlipColor[i] || '#38bdf8');
                scNodes[i].classList.add('hz-jb-flip');
                scNodes[i].innerHTML = '<i class="hz-jb-old">' + oldVal + '</i><i class="hz-jb-new">' + curTxt + '</i>';
              }
            }
          }
        }
      }

      // Compact momentum chip on non-compact Jumbotron tiles
      if (!tile.classList.contains('is-compact') && item && rec) {
        const hdrR = tile.querySelector('.jb-thdr-r');
        if (hdrR) {
          let chip = computeMomentumChip(rec, item.g);
          if (chip && chip.tone === 'rz' && /RED ZONE/i.test(hdrR.textContent || '')) chip = null;
          let cur = hdrR.querySelector(':scope > .hz-mom-chip');
          const jbMemKey = 'jb:' + key;
          if (!chip) {
            chipKeyMem.delete(jbMemKey);
            if (cur) cur.remove();
          } else {
            const changed = chipKeyMem.get(jbMemKey) !== chip.key;
            chipKeyMem.set(jbMemKey, chip.key);
            if (!cur) {
              cur = document.createElement('span');
              hdrR.prepend(cur);
            }
            cur.className = 'hz-mom-chip hz-mom-' + chip.tone + (changed ? ' hz-chip-enter' : '');
            cur.textContent = chip.text;
            cur.style.setProperty('--hz-chip-accent', chip.color);
          }
        }
      }

      if (key) glideTargets.push({ el: tile, keyPrefix: 'jb:' + key });
    }

    collectAndGlideMarkers(glideTargets);
    } finally {
      jbSyncing = false;
    }
  }

  let bodyObserver = null;
  function observeJumbotron() {
    const jbRoot = document.getElementById('jb-root');
    if (jbRoot && !jbObserver) {
      jbObserver = new MutationObserver(() => {
        if (jbSyncing || jbRaf) return;
        jbRaf = requestAnimationFrame(() => {
          jbRaf = 0;
          const root = document.getElementById('jb-root');
          if (root && !root.hidden) syncJumbotronTiles(Date.now());
        });
      });
      jbObserver.observe(jbRoot, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
      if (!jbRoot.hidden) syncJumbotronTiles(Date.now());
    }
    // #jb-root is created lazily on first open, after startup. Watch body so the first open attaches immediately.
    if (!bodyObserver && document.body) {
      bodyObserver = new MutationObserver((muts) => {
        if (jbObserver) return;
        for (const m of muts) {
          for (const n of m.addedNodes) {
            if (n.nodeType !== 1) continue;
            if (n.id === 'jb-root' || (n.querySelector && n.querySelector('#jb-root'))) {
              observeJumbotron();
              return;
            }
          }
        }
      });
      bodyObserver.observe(document.body, { childList: true });
    }
  }

  function onPostRender() {
    const now = Date.now();
    const liveMap = collectLiveMap();
    ingestPoll(liveMap, now);
    syncMainCards(liveMap, now);
    observeJumbotron();
    syncJumbotronTiles(now);

    // Trigger 1-shot "Live Heartbeat" shimmer on #note-pill whenever fresh live poll data lands
    try {
      const u = (typeof updated !== 'undefined' && updated instanceof Date) ? updated.getTime() : 0;
      let hasLive = false;
      for (const it of liveMap.values()) { if (it.g && it.g.state === 'in') { hasLive = true; break; } }
      if (u && u !== lastPollTs) {
        const hadPrev = lastPollTs > 0;
        lastPollTs = u;
        if (hadPrev && hasLive) triggerPollShimmer();
      }
    } catch {}
  }

  if (typeof registerPostRenderHook === 'function') {
    registerPostRenderHook(onPostRender);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { observeJumbotron(); onPostRender(); }, { once: true });
  } else {
    observeJumbotron();
    onPostRender();
  }

  

  // Clean public handle for QA / unit verification
  window.__livingMotion = {
    ingest: (liveList, now) => {
      const m = new Map();
      for (const it of (liveList || [])) {
        if (it && it.g && it.sp) m.set(it.sp + ':' + String(it.g.id), { g: it.g, sp: it.sp, gid: it.sp + ':' + String(it.g.id) });
      }
      ingestPoll(m, now || Date.now());
      return hist;
    },
    chipFor: (gid, g) => computeMomentumChip(hist.get(gid), g),
    stateFor: gid => hist.get(gid) || null,
    historySize: () => hist.size,
    triggerShimmer: triggerPollShimmer,
    triggerSweep,
    syncNow: onPostRender,
    syncJumbotron: syncJumbotronTiles,
    reset: () => { hist.clear(); posMem.clear(); chipKeyMem.clear(); lastPollTs = 0; storedAnchors = {}; try { sessionStorage.removeItem(RUN_STORE_KEY); } catch {} },
  };
})();
