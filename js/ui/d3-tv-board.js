'use strict';
// LK-SPLIT v2.12.0: js/ui/d3-tv-board.js (d3-tv-board)

// === d3-tv-board ===
(function initKlD3TvBoard() {
  const SUPPORTED = ['nfl', 'cfb', 'nba', 'nhl', 'mlb'];
  const SKIP = new Set(['ufc', 'racing', 'pga', 'boxing']);
  const SPORT_ACCENT = { nfl: '#38bdf8', cfb: '#facc15', nba: '#fb923c', nhl: '#c4b5fd', mlb: '#4ade80' };

  const isWideD3 = () => window.matchMedia ? window.matchMedia('(min-width: 768px) and (min-height: 600px)').matches : ((window.innerWidth || 1024) >= 768 && (window.innerHeight || 768) >= 600);

  let lastInteractAt = 0;
  let lastOrderSig = '';
  let lastSportSig = '';
  let deferTimer = 0;
  let latestPlan = null;

  const markInteract = () => { lastInteractAt = Date.now(); };
  window.addEventListener('scroll', markInteract, { passive: true });
  window.addEventListener('wheel', markInteract, { passive: true });
  window.addEventListener('touchstart', markInteract, { passive: true });
  window.addEventListener('touchmove', markInteract, { passive: true });
  window.addEventListener('pointerdown', markInteract, { passive: true });
  window.addEventListener('keydown', markInteract, { passive: true });
  const isBusy = () => (Date.now() - lastInteractAt) < 900;

  function isFavTeam(t, sp) {
    if (!t || !t.name) return false;
    try { return Array.isArray(favs[sp]) && favs[sp].includes(t.name); } catch { return false; }
  }

  function logoHTML(t) {
    const col = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(t) : (typeof rtHex === 'function' ? rtHex(t?.color) : '#334155');
    const ab = esc(t?.name || '?');
    const srcUrl = (t && t.logo) ? (typeof espnImg === 'function' ? espnImg(t.logo, 128) : t.logo) : '';
    const img = srcUrl ? '<img src="' + esc(srcUrl) + '" alt="" loading="lazy" onerror="this.remove()">' : '';
    return '<span class="d3-logo" style="--c:' + col + '">' + img + '<i>' + ab + '</i></span>';
  }

  function teamColor(t) {
    return typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(t) : (typeof rtHex === 'function' ? rtHex(t?.color) : '#1d4ed8');
  }

  function isSpoiler(sp, state, id) {
    return !!(window.__jellybean && typeof window.__jellybean.isSpoilerHidden === 'function' && window.__jellybean.isSpoilerHidden(sp, state, sp + ':' + String(id)));
  }

  function collectCrossSportPool(activeList, activeSp) {
    const map = new Map();
    const add = (g, sp) => {
      if (!g || !g.id || !Array.isArray(g.teams) || g.teams.length < 2) return;
      const sk = String(g._laSport || sp || activeSp || '').toLowerCase();
      if (!SUPPORTED.includes(sk)) return;
      if (activeSp !== 'all' && sk !== activeSp) return;
      const key = sk + ':' + String(g.id);
      if (!map.has(key)) map.set(key, { g, sp: sk, key });
    };
    if (Array.isArray(activeList)) {
      for (const g of activeList) add(g, activeSp);
    }
    // All Live supplies only the games matching its search and enabled sports.
    if (activeSp === 'all') return [...map.values()];
    if (window.__allLivePool && typeof window.__allLivePool.entries === 'function') {
      for (const [k, g] of window.__allLivePool.entries()) add(g, String(k).split(':')[0]);
    }
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const sp of SUPPORTED) {
        const mem = SPORT_MEM[sp];
        if (mem && Array.isArray(mem.games)) {
          for (const g of mem.games) add(g, sp);
        }
      }
    }
    return [...map.values()];
  }

  function compareLiveItems(a, b, bestId) {
    // Reuse exact KL-UP-B / board compareLiveGames ranking (zero second ranking system!)
    const ga = a.g._laSport === a.sp ? a.g : { ...a.g, _laSport: a.sp };
    const gb = b.g._laSport === b.sp ? b.g : { ...b.g, _laSport: b.sp };
    if (typeof compareLiveGames === 'function') {
      const c = compareLiveGames(ga, gb, a.sp, bestId);
      if (c !== 0) return c;
    }
    return (a.g.date?.getTime?.() || 0) - (b.g.date?.getTime?.() || 0);
  }

  function compareUpcomingItems(a, b) {
    const ga = a.g._laSport === a.sp ? a.g : { ...a.g, _laSport: a.sp };
    const gb = b.g._laSport === b.sp ? b.g : { ...b.g, _laSport: b.sp };
    if (typeof compareFeaturedUpcoming === 'function') {
      const c = compareFeaturedUpcoming(ga, gb, a.sp);
      if (c !== 0) return c;
    } else if (typeof compareUpcomingGames === 'function') {
      const c = compareUpcomingGames(ga, gb, a.sp);
      if (c !== 0) return c;
    }
    return (a.g.date?.getTime?.() || 0) - (b.g.date?.getTime?.() || 0);
  }

  function compareFinalItems(a, b, activeSp) {
    const favA = a.g.teams.some(t => isFavTeam(t, a.sp)) ? 0 : 1;
    const favB = b.g.teams.some(t => isFavTeam(t, b.sp)) ? 0 : 1;
    if (favA !== favB) return favA - favB;
    const ta = a.g.date instanceof Date ? a.g.date.getTime() : 0;
    const tb = b.g.date instanceof Date ? b.g.date.getTime() : 0;
    if (Math.abs(tb - ta) > 6 * 36e5) return tb - ta;
    const actA = a.sp === activeSp ? 0 : 1;
    const actB = b.sp === activeSp ? 0 : 1;
    if (actA !== actB) return actA - actB;
    return tb - ta;
  }

  function buildD3Plan(activeList, activeSp) {
    if (!isWideD3() || SKIP.has(activeSp) || !Array.isArray(activeList) || !activeList.length) return null;
    const all = collectCrossSportPool(activeList, activeSp);
    if (!all.length) return null;

    const nowMs = Date.now();
    const live = [];
    const upcoming = [];
    const finals = [];

    for (const item of all) {
      const g = item.g;
      if (typeof laIsLive === 'function' ? laIsLive(g) : g.state === 'in') {
        live.push(item);
      } else if (g.state === 'pre') {
        const ts = g.date instanceof Date && !isNaN(g.date) ? g.date.getTime() : 0;
        if (ts >= nowMs - 4 * 36e5 && !/postpon|delay|suspend|cancel/i.test(String(g.detail || ''))) {
          upcoming.push(item);
        }
      } else if (g.state === 'post') {
        const ts = g.date instanceof Date && !isNaN(g.date) ? g.date.getTime() : 0;
        if (!ts || nowMs - ts <= 72 * 36e5) finals.push(item);
      }
    }

    // Best live game ID from active sport (reuses existing pickBestGame if available)
    let bestId = null;
    try {
      const activeLive = live.filter(x => x.sp === activeSp).map(x => x.g);
      if (typeof pickBestGame === 'function' && activeLive.length) {
        bestId = pickBestGame(activeLive, activeSp)?.id || null;
      }
    } catch {}

    live.sort((a, b) => compareLiveItems(a, b, bestId));
    upcoming.sort(compareUpcomingItems);
    finals.sort((a, b) => compareFinalItems(a, b, activeSp));
    const upcomingChrono = upcoming.slice().sort((a, b) => {
      if (typeof compareUpcomingChronoThenImportance === 'function') return compareUpcomingChronoThenImportance(a.g, b.g, a.sp);
      return (a.g.date?.getTime?.() || 0) - (b.g.date?.getTime?.() || 0);
    });

    const wideScreen = window.matchMedia ? window.matchMedia('(min-width: 1400px)').matches : ((window.innerWidth || 1024) >= 1400);
    const maxRight = wideScreen ? 4 : 3;
    const maxRail = wideScreen ? 4 : 2;
    const usedKeys = new Set();

    let featured = null;
    let rightItems = [];
    let railItems = [];
    let mode = 'live';

    if (live.length > 0) {
      mode = 'live';
      featured = live[0];
      usedKeys.add(featured.key);
      const featTeams = new Set(typeof klTeamKeys === 'function' ? klTeamKeys(featured.g).map(k => featured.sp + ":" + k) : []);

      // Right side: remaining live games grouped by sport (up to maxRight)
      for (const it of live.slice(1)) {
        if (rightItems.length >= maxRight) break;
        const keys = typeof klTeamKeys === 'function' ? klTeamKeys(it.g).map(k => it.sp + ":" + k) : [];
        if (keys.some(k => featTeams.has(k))) continue;
        rightItems.push(it);
        usedKeys.add(it.key);
        keys.forEach(k => featTeams.add(k));
      }
      // If only 1 live game exists total, fill Right with top upcoming/finals so there's zero dead space!
      if (!rightItems.length && activeSp !== 'all') {
        const fillers = [...upcomingChrono, ...finals];
        for (const it of fillers) {
          if (rightItems.length >= Math.min(2, maxRight)) break;
          if (usedKeys.has(it.key)) continue;
          rightItems.push(it);
          usedKeys.add(it.key);
        }
      }
      // Bottom rail: mix recent finals & top upcoming (balanced 1:1 where available, filling up to maxRail)
      const remFinals = finals.filter(it => !usedKeys.has(it.key));
      const remUp = upcomingChrono.filter(it => !usedKeys.has(it.key));
      let fi = 0, ui = 0;
      while (railItems.length < maxRail && (fi < remFinals.length || ui < remUp.length)) {
        if (fi < remFinals.length) { railItems.push(remFinals[fi++]); usedKeys.add(railItems[railItems.length - 1].key); }
        if (railItems.length < maxRail && ui < remUp.length) { railItems.push(remUp[ui++]); usedKeys.add(railItems[railItems.length - 1].key); }
      }
    } else {
      // NO LIVE GAMES: Upcoming & Finals fill the entire D3 layout with zero dead space!
      mode = 'nolive';
      const primary = upcoming.length ? upcoming : finals;
      if (!primary.length) return null;
      featured = primary[0];
      usedKeys.add(featured.key);
      const featTeamsUp = new Set(typeof klTeamKeys === 'function' ? klTeamKeys(featured.g).map(k => featured.sp + ":" + k) : []);

      // Right side: next top upcoming games (or finals if upcoming ran out)
      const rightPool = [...upcomingChrono.filter(it => !usedKeys.has(it.key)), ...finals.filter(it => !usedKeys.has(it.key))];
      for (const it of rightPool) {
        if (rightItems.length >= maxRight) break;
        const keys = typeof klTeamKeys === 'function' ? klTeamKeys(it.g).map(k => it.sp + ":" + k) : [];
        if (it.g.state === 'pre' && keys.some(k => featTeamsUp.has(k))) continue;
        rightItems.push(it);
        usedKeys.add(it.key);
        keys.forEach(k => featTeamsUp.add(k));
      }
      // Bottom rail: prefer finals first so both finals & upcoming shine, then remaining upcoming
      const remFinals = finals.filter(it => !usedKeys.has(it.key));
      const remUp = upcomingChrono.filter(it => !usedKeys.has(it.key));
      let fi = 0, ui = 0;
      while (railItems.length < maxRail && (fi < remFinals.length || ui < remUp.length)) {
        if (fi < remFinals.length) { railItems.push(remFinals[fi++]); usedKeys.add(railItems[railItems.length - 1].key); }
        if (railItems.length < maxRail && ui < remUp.length) { railItems.push(remUp[ui++]); usedKeys.add(railItems[railItems.length - 1].key); }
      }
    }

    // Group rightItems by sport while preserving rank order:
    // Sports with 2+ games keep a sport group section; single-game sports merge into a shared card grid (v2.11.1).
    const groupMap = new Map();
    for (const it of rightItems) {
      if (!groupMap.has(it.sp)) groupMap.set(it.sp, []);
      groupMap.get(it.sp).push(it);
    }
    const groups = [...groupMap.entries()].map(([sp, items]) => ({ sp, items }));
    const multiGroups = groups.filter(grp => grp.items.length >= 2);
    const singleSports = new Set(groups.filter(grp => grp.items.length === 1).map(grp => grp.sp));
    const singleItems = rightItems.filter(it => singleSports.has(it.sp));

    // Active-sport IDs & cross-sport keys shown inside D3 (zero duplicates across main board, bottom rail, and Recent Results)
    const activeIdSet = new Set(activeList.map(g => String(g.id)));
    const activeIds = new Set();
    const allKeys = new Set();
    const recordActive = (it) => {
      if (!it || !it.g) return;
      if (it.key) allKeys.add(it.key);
      const gid = String(it.g.id);
      if (it.sp === activeSp || activeIdSet.has(gid)) activeIds.add(gid);
    };
    recordActive(featured);
    rightItems.forEach(recordActive);
    railItems.forEach(recordActive);

    // Earliest upcoming timestamp across pool for accurate "Next kickoff/tipoff/puck drop" check
    const earliestUpTs = upcoming.length
      ? Math.min(...upcoming.map(it => it.g.date instanceof Date ? it.g.date.getTime() : Infinity))
      : Infinity;

    const sig = [wideScreen ? 'w' : 'm', mode, featured.key, ...rightItems.map(x => x.key), ...railItems.map(x => x.key)].join('|');
    return { scope: activeSp, mode, wideScreen, featured, groups, multiGroups, singleItems, rightItems, railItems, activeIds, allKeys, earliestUpTs, sig };
  }

  function periodLabels(g, sp) {
    const [A, H] = g.teams;
    const pA = Array.isArray(A.periods) ? A.periods : [];
    const pH = Array.isArray(H.periods) ? H.periods : [];
    const have = Math.max(pA.length, pH.length, 0);
    const reg = sp === 'nhl' ? 3 : (sp === 'mlb' ? 9 : 4);
    const curP = Math.max(1, +g.period || have || 1);
    let count = sp === 'mlb' ? Math.max(have, Math.min(9, curP)) : Math.max(reg, have);
    if (sp === 'mlb' && count > 9) count = have;
    const cols = [];
    for (let i = 0; i < count; i++) {
      let lbl;
      if (sp === 'nhl') lbl = i < 3 ? 'P' + (i + 1) : (i === 3 ? 'OT' : 'SO');
      else if (sp === 'mlb') lbl = String(i + 1);
      else lbl = i < 4 ? 'Q' + (i + 1) : (i === 4 ? 'OT' : (i - 3) + 'OT');
      cols.push({
        lbl,
        cur: g.state === 'in' && (i + 1) === curP,
        va: pA[i] !== undefined && pA[i] !== '' ? String(pA[i]) : (i + 1 <= curP && g.state !== 'pre' ? '0' : '–'),
        vh: pH[i] !== undefined && pH[i] !== '' ? String(pH[i]) : (i + 1 <= curP && g.state !== 'pre' ? '0' : '–'),
      });
    }
    // For MLB with many innings, show last 5 innings on tight tiles
    return { cols, showPeriods: g.state !== 'pre' && (have > 0 || sp !== 'mlb') };
  }

  function livePeriodClock(g, sp) {
    const p = +g.period || 0;
    const clk = String(g.clock || '').trim();
    if (g.state === 'post') return 'FINAL';
    if (g.state === 'pre') return (typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? 'TBD' : (typeof clockText === 'function' ? clockText(g.date) : (g.detail || 'UPCOMING'));
    if (sp === 'mlb') return g.detail || ('Inn ' + (p || 1));
    const pTag = sp === 'nhl'
      ? (p > 3 ? (p === 4 ? 'OT' : 'SO') : 'P' + Math.max(1, p))
      : (p > 4 ? (p === 5 ? 'OT' : (p - 4) + 'OT') : 'Q' + Math.max(1, p));
    if (clk && clk !== '0:00') return pTag + ' · ' + clk;
    return g.detail || pTag;
  }

  function tvShort(g) {
    const raw = String(g.tv || '').trim();
    if (!raw) return '';
    return typeof shortTv === 'function' ? shortTv(raw.split(',')[0].trim()) : raw.split(',')[0].trim();
  }

  function oddsText(g) {
    const parts = [];
    if (g.spread) parts.push(String(g.spread).replace(/-/g, '−'));
    if (g.total) parts.push('O/U ' + g.total);
    return parts.join(' · ');
  }

  function d3PostseasonChip(g, sp) {
    const po = typeof klPostseasonInfo === 'function' ? klPostseasonInfo(g, sp) : null;
    if (!po || !po.chip) return '';
    const cls = po.kind === 'fcs' ? 'c2-fcs-chip' : (po.kind === 'bowl' ? 'c2-bowl-chip' : 'c2-playoff-chip');
    return '<span class="' + cls + '">' + esc(po.chip) + '</span>';
  }

  function countdownLabel(d) {
    if (!(d instanceof Date) || isNaN(d)) return '';
    const diffMin = Math.round((d.getTime() - Date.now()) / 60000);
    if (diffMin <= 0) return 'Starting soon';
    if (diffMin < 60) return 'Starts in ' + diffMin + ' min';
    const hrs = Math.floor(diffMin / 60), mins = diffMin % 60;
    if (hrs < 24) return 'Starts in ' + hrs + 'h' + (mins ? ' ' + mins + 'm' : '');
    const days = Math.floor(hrs / 24);
    return days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
  }

  function winChances(g) {
    const [A, H] = g.teams;
    if (g.sit && typeof g.sit.wpA === 'number' && typeof g.sit.wpH === 'number') {
      const a = Math.max(1, Math.min(99, Math.round(g.sit.wpA)));
      return { a, h: 100 - a };
    }
    // Derive honest implied win chance from loaded spread string (respecting which team is favored!)
    const spText = String(g.spread || g.od?.d || '').trim();
    const m = /^([A-Z]{2,5})\s*([+-]?\d+(?:\.\d+)?)/i.exec(spText);
    if (m) {
      const favCode = m[1].toUpperCase();
      const mag = Math.abs(parseFloat(m[2]));
      const shift = Math.max(0, Math.min(34, Math.round(mag * 3.1)));
      if (favCode === String(A.name || '').toUpperCase()) {
        const a = Math.max(50, Math.min(84, 50 + shift));
        return { a, h: 100 - a };
      }
      if (favCode === String(H.name || '').toUpperCase()) {
        const h = Math.max(50, Math.min(84, 50 + shift));
        return { a: 100 - h, h };
      }
    }
    const spNum = g.od && typeof g.od.sp === 'number' && !isNaN(g.od.sp) ? g.od.sp : null;
    if (spNum !== null) {
      const shift = Math.max(-34, Math.min(34, Math.round(-spNum * 3.1)));
      const h = Math.max(16, Math.min(84, 50 + shift));
      return { a: 100 - h, h };
    }
    // Fallback to record win% if both teams have records
    if (typeof klParseRecPct === 'function') {
      const pa = klParseRecPct(A.record || A.rec);
      const ph = klParseRecPct(H.record || H.rec);
      if (pa !== null && ph !== null && (pa + ph) > 0) {
        const a = Math.max(20, Math.min(80, Math.round((pa / (pa + ph)) * 100)));
        return { a, h: 100 - a };
      }
    }
    return null;
  }

  function situationInfo(g, sp) {
    const [A, H] = g.teams;
    const isFb = sp === 'nfl' || sp === 'cfb';
    const wx = g.indoor ? 'Indoor' : (g.weather || '');
    if (g.state === 'in' && g.sit) {
      const s = g.sit;
      if (isFb) {
        const possT = s.poss ? (String(s.poss) === String(A.id) || String(s.poss).toUpperCase() === String(A.name).toUpperCase() ? A.name : (String(s.poss) === String(H.id) || String(s.poss).toUpperCase() === String(H.name).toUpperCase() ? H.name : s.poss)) : '';
        const dd = s.dd || (s.down && s.dist ? (['1st','2nd','3rd','4th'][s.down - 1] || (s.down + 'th')) + ' & ' + s.dist : '');
        const spot = s.spot || s.ylText || (typeof s.yl === 'number' ? 'at ' + s.yl + ' yd' : '');
        const txt = [possT ? possT + ' ball' : '', dd, spot].filter(Boolean).join(' · ') || s.last || g.detail || '';
        // Compute marker % (0..100)
        let pct = 50;
        if (typeof s.yl === 'number' && s.yl >= 0 && s.yl <= 100) {
          const isHomePoss = possT && String(possT).toUpperCase() === String(H.name).toUpperCase();
          pct = isHomePoss ? Math.max(6, Math.min(94, 100 - s.yl)) : Math.max(6, Math.min(94, s.yl));
        }
        return { isFb: true, text: txt, right: wx, pct };
      }
      const playTxt = s.last || s.text || (s.lastPlay && s.lastPlay.text) || g.headline || '';
      if (playTxt) return { isFb: false, text: playTxt, right: wx, pct: 50 };
      if (sp === 'mlb' && (s.outs !== undefined || s.balls !== undefined)) {
        return { isFb: false, text: (s.balls ?? 0) + '-' + (s.strikes ?? 0) + ' · ' + (s.outs ?? 0) + ' out', right: wx, pct: 50 };
      }
    }
    if (g.state === 'pre') {
      if (typeof klTimeUnknown === 'function' && klTimeUnknown(g)) {
        return { isFb: false, text: (typeof klDaysOnlyLabel === 'function' ? ('Time TBD · ' + klDaysOnlyLabel(g)) : 'Time TBD'), right: wx || (g.venue ? '' : ''), pct: 50 };
      }
      const cd = countdownLabel(g.date);
      return { isFb: false, text: cd || (g.venue || 'Upcoming'), right: wx || (g.venue ? '' : ''), pct: 50 };
    }
    return { isFb: false, text: g.venue || (g.state === 'post' ? 'Final' : ''), right: wx, pct: 50 };
  }

  function liveReasonInfo(g, sp, earliestUpTs) {
    const [A, H] = g.teams;
    const favA = isFavTeam(A, sp), favH = isFavTeam(H, sp);
    if (g.state === 'pre') {
      const info = typeof upcomingImportanceInfo === 'function' ? upcomingImportanceInfo(g, sp) : { reason: 'Upcoming matchup', proof: '' };
      let reason = info.reason || 'Upcoming matchup';
      const ts = g.date instanceof Date ? g.date.getTime() : Infinity;
      if (ts <= earliestUpTs + 60e3 && !info.isFav && !info.isPlayoff && !info.isRivalry) {
        const noun = sp === 'nba' ? 'Next tipoff' : (sp === 'nhl' ? 'Next puck drop' : (sp === 'mlb' ? 'Next first pitch' : 'Next kickoff'));
        reason = noun;
      }
      return { headline: reason, proof: info.proof || (g.venue || '') };
    }
    if (g.state === 'post') {
      if (isSpoiler(sp, 'post', g.id)) {
        return { headline: 'Final score hidden', proof: 'Tap to reveal' };
      }
      const sa = +A.score || 0, sh = +H.score || 0;
      const win = sa >= sh ? A : H, lose = sa >= sh ? H : A;
      const diff = Math.abs(sa - sh);
      const unit = sp === 'nhl' ? (diff === 1 ? 'goal' : 'goals') : (sp === 'mlb' ? (diff === 1 ? 'run' : 'runs') : (diff === 1 ? 'point' : 'points'));
      const headline = (favA || favH)
        ? '★ ' + (win.name) + ' beat ' + lose.name + ' by ' + diff
        : win.name + ' beat ' + lose.name + ' by ' + diff + ' ' + unit;
      const proof = A.name + ' ' + sa + ' · ' + H.name + ' ' + sh + (g.venue ? ' at ' + g.venue : '');
      return { headline, proof };
    }
    // Live honest reason from loaded data only
    const sa = +A.score || 0, sh = +H.score || 0;
    const diff = Math.abs(sa - sh);
    const leader = sa > sh ? A : (sh > sa ? H : null);
    const trailer = sa > sh ? H : (sh > sa ? A : null);
    const isRz = typeof isRedZoneGame === 'function' && isRedZoneGame(g);
    const isRival = typeof klIsRivalryPair === 'function' && klIsRivalryPair(sp, A.name, H.name);
    const unit = sp === 'nhl' ? (diff === 1 ? 'goal' : 'goals') : (sp === 'mlb' ? (diff === 1 ? 'run' : 'runs') : (diff === 1 ? 'pt' : 'pts'));

    if (favA || favH) {
      const favT = favA ? A : H;
      if (!leader) return { headline: '★ Your ' + (favT.nick || favT.name) + ' tied in ' + livePeriodClock(g, sp).split(' · ')[0], proof: 'Deadlocked at ' + sa };
      if (leader === favT) return { headline: '★ Your ' + (favT.nick || favT.name) + ' lead by ' + diff, proof: favT.name + ' ahead ' + Math.max(sa, sh) + '–' + Math.min(sa, sh) };
      return { headline: '★ Your ' + (favT.nick || favT.name) + ' trail by ' + diff, proof: leader.name + ' ahead ' + Math.max(sa, sh) + '–' + Math.min(sa, sh) };
    }
    if (isRz) {
      const rzLine = (diff <= 3 && trailer) ? (trailer.name + ' can tie or take the lead') : 'Red zone drive underway';
      return { headline: 'Red Zone · ' + rzLine, proof: leader ? (leader.name + ' leads by ' + diff + ' ' + unit) : 'Tied ' + sa + '–' + sh };
    }
    if (!leader) {
      return { headline: (isRival ? 'Rivals tied' : 'Tied game') + ' in ' + livePeriodClock(g, sp).split(' · ')[0], proof: 'Even at ' + sa + '–' + sh };
    }
    if (isRival && diff <= (sp === 'nba' ? 8 : (sp === 'nhl' ? 2 : 8))) {
      return { headline: 'Rivals separated by ' + diff + ' ' + unit, proof: leader.name + ' leads ' + Math.max(sa, sh) + '–' + Math.min(sa, sh) };
    }
    if ((sp === 'nfl' || sp === 'cfb') && diff <= 3 && (+g.period || 0) >= 4) {
      return { headline: trailer.name + ' can tie with a field goal', proof: leader.name + ' leads by ' + diff + ' ' + unit };
    }
    if ((sp === 'nfl' || sp === 'cfb') && diff <= 8) {
      return { headline: 'One-possession game', proof: leader.name + ' leads by ' + diff + ' ' + unit };
    }
    if (sp === 'nba' && diff <= 6 && (+g.period || 0) >= 4) {
      return { headline: 'Close 4th-quarter finish', proof: leader.name + ' leads by ' + diff };
    }
    return { headline: leader.name + ' leads ' + trailer.name + ' by ' + diff, proof: livePeriodClock(g, sp) };
  }

  function topLeadersChips(g, maxCount) {
    const out = [];
    const [A, H] = g.teams;
    const raw = Array.isArray(g.leaders) ? g.leaders : [];
    const pairs = [
      { tm: A.name, list: Array.isArray(raw[0]) ? raw[0] : [] },
      { tm: H.name, list: Array.isArray(raw[1]) ? raw[1] : [] },
    ];
    for (const p of pairs) {
      if (out.length >= maxCount) break;
      const ld = p.list[0];
      if (ld && ld.who && ld.val) {
        out.push(p.tm + ': ' + ld.who + ' · ' + ld.val + (ld.cat ? ' ' + ld.cat : ''));
      }
    }
    return out;
  }

  function d3WpBarHTML(A, H, wpA, wpH, midLabel, isCard) {
    return '<div class="d3-wpbar' + (isCard ? ' is-card' : '') + '">'
      + '<div class="d3-wpbar-lbl"><span>' + esc(A.name) + ' ' + wpA + '%</span>'
      + '<span class="d3-wpm">' + esc(midLabel || 'WIN PROBABILITY') + '</span>'
      + '<span>' + esc(H.name) + ' ' + wpH + '%</span></div>'
      + '<div class="d3-wpbar-track"><div class="d3-wpbar-a" style="width:' + wpA + '%"></div><div class="d3-wpbar-h" style="width:' + wpH + '%"></div></div>'
      + '</div>';
  }

  function renderFeaturedHTML(item, earliestUpTs) {
    const { g, sp } = item;
    const [A, H] = g.teams;
    const colA = teamColor(A), colH = teamColor(H);
    const spLbl = (SPORTS[sp]?.label || sp).toUpperCase();
    const tv = tvShort(g);
    const tvTitle = g.tvRaw || g.tv || '';
    const wx = g.indoor ? 'Indoor' : (g.weather || '');
    const favA = isFavTeam(A, sp), favH = isFavTeam(H, sp);
    const isLive = g.state === 'in';
    const isPre = g.state === 'pre';
    const spHidden = isSpoiler(sp, g.state, g.id);
    const klSt = (!spHidden && typeof klColorState === 'function') ? klColorState(g, sp) : { state: '', hasOdds: false, wpA: null, wpH: null };
    const sa = isPre ? '' : (spHidden ? '••' : String(A.score ?? '0'));
    const sh = isPre ? '' : (spHidden ? '••' : String(H.score ?? '0'));
    const nA = +A.score || 0, nH = +H.score || 0;
    const aLead = !isPre && !spHidden && nA > nH;
    const hLead = !isPre && !spHidden && nH > nA;
    const sit = situationInfo(g, sp);
    const rsn = liveReasonInfo(g, sp, earliestUpTs);
    const od = oddsText(g);
    const leaders = topLeadersChips(g, 2);

    const statusBadge = isLive
      ? '<span class="d3-live"><i class="d3-live-dot" aria-hidden="true"></i>' + esc(spLbl + ' · ' + livePeriodClock(g, sp)) + '</span>'
      : '<span class="d3-live ' + (isPre ? 'is-up' : 'is-final') + '">' + esc(spLbl + ' · ' + (isPre ? ((typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? 'TBD' : (typeof clockText === 'function' ? clockText(g.date) : 'UPCOMING')) : 'FINAL')) + '</span>';

    const metaChips = [
      tv ? '<span class="d3-chip" title="' + esc(tvTitle) + '">' + esc(tv) + '</span>' : '',
      wx ? '<span class="d3-chip d3-wx">' + esc(wx) + '</span>' : '',
    ].filter(Boolean).join('');

    // Center score or start time
    const centerMain = isPre
      ? '<div class="d3-b2score is-time">' + esc((typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? 'TBD' : (typeof clockText === 'function' ? clockText(g.date) : (g.detail || 'TBD'))) + '</div>'
        + '<div class="d3-b2clock">' + esc(((typeof klTimeUnknown === 'function' && klTimeUnknown(g) && typeof klDaysOnlyLabel === 'function') ? klDaysOnlyLabel(g) : countdownLabel(g.date)) || (typeof dayName === 'function' ? dayName(g.date) : 'Upcoming')) + '</div>'
      : '<div class="d3-b2score' + (spHidden ? ' jb-spoiler-blur' : '') + '">'
        + '<span class="d3-sc-num' + (hLead ? ' dim' : (aLead ? ' lead' : '')) + '">' + esc(sa) + '</span>'
        + '<i>–</i>'
        + '<span class="d3-sc-num' + (aLead ? ' dim' : (hLead ? ' lead' : '')) + '">' + esc(sh) + '</span>'
        + '</div>'
        + '<div class="d3-b2clock">' + esc(isLive ? livePeriodClock(g, sp) : 'FINAL') + '</div>';

    // Mix B Win-Chance bar (when real odds/WP are loaded) + Period linescore (for live/final)
    let wpCluster = '';
    if (!spHidden && klSt.hasOdds) {
      wpCluster = d3WpBarHTML(A, H, klSt.wpA, klSt.wpH, isPre ? 'WIN CHANCE' : 'WIN PROBABILITY', false);
    } else if (isPre) {
      const wc = winChances(g);
      if (wc) wpCluster = d3WpBarHTML(A, H, wc.a, wc.h, 'WIN CHANCE', false);
    }
    let linesCluster = '';
    if (!isPre && !spHidden) {
      const pl = periodLabels(g, sp);
      if (pl.showPeriods && pl.cols.length) {
        const cols = pl.cols.length > 6 ? pl.cols.slice(-5) : pl.cols;
        const gridCols = 'minmax(52px, max-content) repeat(' + cols.length + ', minmax(0, 1fr)) minmax(42px, auto)';
        linesCluster = '<div class="d3-lines" style="grid-template-columns:' + gridCols + '">'
          + '<div class="d3-lh"></div>'
          + cols.map(c => '<div class="d3-lh' + (c.cur ? ' d3-cur' : '') + '">' + esc(c.lbl) + '</div>').join('')
          + '<div class="d3-lh">T</div>'
          + '<div class="d3-lt">' + esc(A.name) + '</div>'
          + cols.map(c => '<div class="d3-lv' + (c.cur ? ' d3-cur' : '') + '">' + esc(c.va) + '</div>').join('')
          + '<div class="d3-ls">' + esc(sa) + '</div>'
          + '<div class="d3-lt">' + esc(H.name) + '</div>'
          + cols.map(c => '<div class="d3-lv' + (c.cur ? ' d3-cur' : '') + '">' + esc(c.vh) + '</div>').join('')
          + '<div class="d3-ls">' + esc(sh) + '</div>'
          + '</div>';
      }
    }
    const subCluster = wpCluster + linesCluster;

    // Field bar (football live: F1 true 120-yd drive bar) or situation bar
    let sitHTML = '';
    const f1Feat = (sit.isFb && isLive && typeof window.__v3TurfHTML === 'function') ? window.__v3TurfHTML(g, sp) : '';
    if (f1Feat) {
      sitHTML = f1Feat;
    } else if (sit.isFb && isLive) {
      sitHTML = '<div class="d3-field"><i style="left:' + sit.pct + '%"></i><span>' + esc(sit.text) + '</span></div>';
    } else if (sit.text) {
      sitHTML = '<div class="d3-sit"><span>' + esc(sit.text) + '</span>' + (sit.right ? '<span class="d3-wx">' + esc(sit.right) + '</span>' : '') + '</div>';
    }

    const leadersHTML = (!spHidden && leaders.length)
      ? '<div class="d3-feat-leaders">' + leaders.map(s => '<span class="d3-chip">' + esc(s) + '</span>').join('') + '</div>'
      : (g.venue ? '<div class="d3-feat-leaders"><span class="d3-chip">' + esc(g.venue) + '</span></div>' : '');
    const jumboHTML = (!spHidden && typeof window.__v3JumboHTML === 'function') ? window.__v3JumboHTML(g, sp) : '';

    return '<article class="d3-tile d3-feature' + (isPre ? ' is-up' : '') + (jumboHTML ? ' v3-has-jumbo' : '') + '" tabindex="0" role="button"'
      + ' data-open="' + esc(g.id) + '" data-card-sport="' + esc(sp) + '" data-d3-key="' + esc(item.key) + '"'
      + (!spHidden && klSt.state ? ' data-kl-st="' + klSt.state + '"' : '')
      + (spHidden ? ' data-jb-spoiler-reveal="' + esc(item.key) + '"' : '')
      + ' style="--a:' + colA + ';--h:' + colH + '" aria-label="' + esc((A.nick || A.name) + ' at ' + (H.nick || H.name)) + '">'
      + jumboHTML
      + '<div class="d3-tmeta">' + statusBadge + '<div class="d3-meta-r">' + d3PostseasonChip(g, sp) + metaChips + '</div></div>'
      + '<div class="d3-fcluster">'
      +   '<div class="d3-b2cluster">'
      +     '<div class="d3-b2team">' + logoHTML(A) + '<b>' + esc(A.nick || A.name) + (favA ? '<span class="d3-star">★</span>' : '') + '</b><small>' + esc([A.name, A.record || A.rec].filter(Boolean).join(' · ')) + '</small></div>'
      +     '<div class="d3-b2center">' + centerMain + '</div>'
      +     '<div class="d3-b2team">' + logoHTML(H) + '<b>' + esc(H.nick || H.name) + (favH ? '<span class="d3-star">★</span>' : '') + '</b><small>' + esc([H.name, H.record || H.rec].filter(Boolean).join(' · ')) + '</small></div>'
      +   '</div>'
      +   subCluster
      + '</div>'
      + sitHTML
      + ((sit.isFb && isLive && g.sit && g.sit.play) ? '<div class="d3-f1-play">' + esc(g.sit.play) + '</div>' : '')
      + '<div class="d3-reason"><b>' + esc(rsn.headline) + '</b><div class="d3-rr"><span>' + esc(rsn.proof) + '</span>' + (od ? '<span class="d3-odds">' + esc(od) + '</span>' : '') + '</div></div>'
      + leadersHTML
      + '</article>';
  }

  function renderGroupCardHTML(item, earliestUpTs, span2) {
    const { g, sp } = item;
    const [A, H] = g.teams;
    const colA = teamColor(A), colH = teamColor(H);
    const spLbl = (SPORTS[sp]?.label || sp).toUpperCase();
    const tv = tvShort(g);
    const tvTitle = g.tvRaw || g.tv || '';
    const favA = isFavTeam(A, sp), favH = isFavTeam(H, sp);
    const isLive = g.state === 'in';
    const isPre = g.state === 'pre';
    const spHidden = isSpoiler(sp, g.state, g.id);
    const klSt = (!spHidden && typeof klColorState === 'function') ? klColorState(g, sp) : { state: '', hasOdds: false, wpA: null, wpH: null };
    const sa = isPre ? '' : (spHidden ? '••' : String(A.score ?? '0'));
    const sh = isPre ? '' : (spHidden ? '••' : String(H.score ?? '0'));
    const nA = +A.score || 0, nH = +H.score || 0;
    const aLead = !isPre && !spHidden && nA > nH;
    const hLead = !isPre && !spHidden && nH > nA;
    const sit = situationInfo(g, sp);
    const rsn = liveReasonInfo(g, sp, earliestUpTs);
    const od = oddsText(g);
    const leaders = topLeadersChips(g, 1);

    const statusBadge = isLive
      ? '<span class="d3-live"><i class="d3-live-dot" aria-hidden="true"></i>' + esc(spLbl + ' · ' + livePeriodClock(g, sp)) + '</span>'
      : '<span class="d3-live ' + (isPre ? 'is-up' : 'is-final') + '">' + esc(spLbl + ' · ' + (isPre ? ((typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? 'TBD' : (typeof clockText === 'function' ? clockText(g.date) : 'UPCOMING')) : 'FINAL')) + '</span>';

    // Integrated Score + Period Panel (Mockup fix: headers 100% inside, 2nd team & total NEVER cut off!)
    let qtableHTML = '';
    if (!isPre && !spHidden) {
      const pl = periodLabels(g, sp);
      const cols = pl.showPeriods ? (pl.cols.length > 5 ? pl.cols.slice(-4) : pl.cols) : [];
      const colW = cols.length <= 3 ? 'minmax(30px, 40px)' : 'minmax(28px, 36px)';
      const gridCols = cols.length
        ? 'minmax(0, 1fr) repeat(' + cols.length + ', ' + colW + ') minmax(54px, auto)'
        : 'minmax(0, 1fr) minmax(60px, auto)';
      qtableHTML = '<div class="d3-qtable" style="grid-template-columns:' + gridCols + '">'
        + '<div></div>'
        + cols.map(c => '<div class="d3-hd' + (c.cur ? ' cur' : '') + '">' + esc(c.lbl) + '</div>').join('')
        + '<div class="d3-hd">TOTAL</div>'
        + '<div class="d3-qteam">' + logoHTML(A) + '<div class="d3-names"><b>' + esc(A.nick || A.name) + (favA ? '<span class="d3-star">★</span>' : '') + '</b><small>' + esc([A.name, A.record || A.rec].filter(Boolean).join(' · ')) + '</small></div></div>'
        + cols.map(c => '<div class="d3-qv' + (c.cur ? ' cur' : '') + '">' + esc(c.va) + '</div>').join('')
        + '<div class="d3-total' + (hLead ? ' dim' : '') + '">' + esc(sa) + '</div>'
        + '<div class="d3-divider"></div>'
        + '<div class="d3-qteam">' + logoHTML(H) + '<div class="d3-names"><b>' + esc(H.nick || H.name) + (favH ? '<span class="d3-star">★</span>' : '') + '</b><small>' + esc([H.name, H.record || H.rec].filter(Boolean).join(' · ')) + '</small></div></div>'
        + cols.map(c => '<div class="d3-qv' + (c.cur ? ' cur' : '') + '">' + esc(c.vh) + '</div>').join('')
        + '<div class="d3-total' + (aLead ? ' dim' : '') + '">' + esc(sh) + '</div>'
        + '</div>';
    } else {
      const wc = isPre ? winChances(g) : null;
      const rA = isPre ? (wc ? wc.a + '%' : 'AWAY') : '••';
      const rH = isPre ? (wc ? wc.h + '%' : 'HOME') : '••';
      const hdLbl = isPre ? (wc ? 'WIN %' : 'SIDE') : 'FINAL';
      qtableHTML = '<div class="d3-qtable" style="grid-template-columns:minmax(0, 1fr) minmax(64px, auto)">'
        + '<div></div><div class="d3-hd">' + hdLbl + '</div>'
        + '<div class="d3-qteam">' + logoHTML(A) + '<div class="d3-names"><b>' + esc(A.nick || A.name) + (favA ? '<span class="d3-star">★</span>' : '') + '</b><small>' + esc([A.name, A.record || A.rec].filter(Boolean).join(' · ')) + '</small></div></div>'
        + '<div class="d3-total is-pct' + (spHidden ? ' jb-spoiler-blur' : '') + '">' + esc(rA) + '</div>'
        + '<div class="d3-divider"></div>'
        + '<div class="d3-qteam">' + logoHTML(H) + '<div class="d3-names"><b>' + esc(H.nick || H.name) + (favH ? '<span class="d3-star">★</span>' : '') + '</b><small>' + esc([H.name, H.record || H.rec].filter(Boolean).join(' · ')) + '</small></div></div>'
        + '<div class="d3-total is-pct' + (spHidden ? ' jb-spoiler-blur' : '') + '">' + esc(rH) + '</div>'
        + '</div>';
    }

    const wpCardHTML = (!spHidden && klSt.hasOdds)
      ? d3WpBarHTML(A, H, klSt.wpA, klSt.wpH, od || 'WIN CHANCE', true)
      : '';

    const f1Grp = (sit.isFb && isLive && typeof window.__v3TurfHTML === 'function') ? window.__v3TurfHTML(g, sp) : '';
    const sitHTML = f1Grp
      ? f1Grp
      : (sit.text
        ? '<div class="d3-sit' + (sit.isFb && isLive ? ' football' : '') + '"><span>' + esc(sit.text) + '</span>' + (sit.right ? '<span class="d3-wx">' + esc(sit.right) + '</span>' : '') + '</div>'
        : '');

    const showVenueChip = g.venue && sit.text !== g.venue;
    const subMetaHTML = (!spHidden && leaders[0])
      ? '<div class="d3-submeta">'
        + '<span class="d3-chip">' + esc(leaders[0]) + '</span>'
        + (showVenueChip ? '<span class="d3-chip">' + esc(g.venue) + '</span>' : '')
        + '</div>'
      : '';
    const jumboHTML = (!spHidden && typeof window.__v3JumboHTML === 'function') ? window.__v3JumboHTML(g, sp) : '';

    return '<article class="d3-tile d3-card' + (span2 ? ' d3-span2' : '') + (jumboHTML ? ' v3-has-jumbo' : '') + '" tabindex="0" role="button"'
      + ' data-open="' + esc(g.id) + '" data-card-sport="' + esc(sp) + '" data-d3-key="' + esc(item.key) + '"'
      + (!spHidden && klSt.state ? ' data-kl-st="' + klSt.state + '"' : '')
      + (spHidden ? ' data-jb-spoiler-reveal="' + esc(item.key) + '"' : '')
      + ' style="--a:' + colA + ';--h:' + colH + '" aria-label="' + esc((A.nick || A.name) + ' at ' + (H.nick || H.name)) + '">'
      + jumboHTML
      + '<div class="d3-tmeta">' + statusBadge + d3PostseasonChip(g, sp) + (tv ? '<span class="d3-chip" title="' + esc(tvTitle) + '">' + esc(tv) + '</span>' : '') + '</div>'
      + qtableHTML
      + wpCardHTML
      + sitHTML
      + ((sit.isFb && isLive && g.sit && g.sit.play) ? '<div class="d3-f1-play">' + esc(g.sit.play) + '</div>' : '')
      + subMetaHTML
      + '<div class="d3-reason"><b>' + esc(rsn.headline) + '</b>' + (od ? '<span class="d3-odds">' + esc(od) + '</span>' : '') + '</div>'
      + '</article>';
  }

  function renderRailTileHTML(item, earliestUpTs) {
    const { g, sp } = item;
    const [A, H] = g.teams;
    const colA = teamColor(A), colH = teamColor(H);
    const spLbl = (SPORTS[sp]?.label || sp).toUpperCase();
    const tv = tvShort(g);
    const wx = g.indoor ? 'Indoor' : (g.weather || '');
    const isPre = g.state === 'pre';
    const spHidden = isSpoiler(sp, g.state, g.id);
    const klSt = (!spHidden && typeof klColorState === 'function') ? klColorState(g, sp) : { state: '', hasOdds: false };
    const wc = isPre ? winChances(g) : null;
    const vA = isPre ? (wc ? wc.a + '%' : '—') : (spHidden ? '••' : String(A.score ?? '0'));
    const vH = isPre ? (wc ? wc.h + '%' : '—') : (spHidden ? '••' : String(H.score ?? '0'));
    const nA = +A.score || 0, nH = +H.score || 0;
    const aDim = !isPre && !spHidden && nH > nA;
    const hDim = !isPre && !spHidden && nA > nH;
    const rsn = liveReasonInfo(g, sp, earliestUpTs);
    const od = oddsText(g);
    const leaders = topLeadersChips(g, 1);

    const matchupTxt = (A.nick || A.name) + ' at ' + (H.nick || H.name);
    const topL = spLbl + ' · ' + (isPre ? ((typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? 'TBD' : (typeof clockText === 'function' ? clockText(g.date) : 'Upcoming')) : 'Final');
    const topR = [tv, wx].filter(Boolean).join(' · ');
    const preBot = [((typeof klTimeUnknown === 'function' && klTimeUnknown(g) && typeof klDaysOnlyLabel === 'function') ? klDaysOnlyLabel(g) : countdownLabel(g.date)), wc ? 'Win chances' : ''].filter(Boolean).join(' · ');
    const botL = isPre
      ? (preBot || g.venue || matchupTxt)
      : (spHidden
        ? (g.venue ? matchupTxt + ' · ' + g.venue : matchupTxt)
        : (leaders[0] || g.venue || matchupTxt));
    const proofTxt = rsn.proof || matchupTxt;
    const jumboHTML = (!spHidden && typeof window.__v3JumboHTML === 'function') ? window.__v3JumboHTML(g, sp) : '';

    return '<article class="d3-tile d3-rt' + (jumboHTML ? ' v3-has-jumbo' : '') + '" tabindex="0" role="button"'
      + ' data-open="' + esc(g.id) + '" data-card-sport="' + esc(sp) + '" data-d3-key="' + esc(item.key) + '"'
      + (!spHidden && klSt.state ? ' data-kl-st="' + klSt.state + '"' : '')
      + (spHidden ? ' data-jb-spoiler-reveal="' + esc(item.key) + '"' : '')
      + ' style="--a:' + colA + ';--h:' + colH + '" aria-label="' + esc(matchupTxt) + '">'
      + jumboHTML
      + '<div class="d3-railscore">'
      +   '<div class="d3-rsrow">' + logoHTML(A) + '<b>' + esc(A.name) + '</b><small>' + esc(A.record || A.rec || '') + '</small><strong class="' + (aDim ? 'dim' : '') + (spHidden ? ' jb-spoiler-blur' : '') + '">' + esc(vA) + '</strong></div>'
      +   '<div class="d3-rsrow">' + logoHTML(H) + '<b>' + esc(H.name) + '</b><small>' + esc(H.record || H.rec || '') + '</small><strong class="' + (hDim ? 'dim' : '') + (spHidden ? ' jb-spoiler-blur' : '') + '">' + esc(vH) + '</strong></div>'
      + '</div>'
      + '<div class="d3-railinfo">'
      +   '<div class="d3-bottommeta"><span>' + esc(topL) + '</span>' + d3PostseasonChip(g, sp) + (topR ? '<span title="' + esc(g.tvRaw || g.tv || '') + '">' + esc(topR) + '</span>' : '') + '</div>'
      +   '<div class="d3-reason"><b>' + esc(rsn.headline) + '</b><span>' + esc(proofTxt) + '</span></div>'
      +   '<div class="d3-bottommeta"><span>' + esc(botL) + '</span>' + (od ? '<span class="d3-odds">' + esc(od) + '</span>' : '') + '</div>'
      + '</div>'
      + '</article>';
  }

  function renderD3HTML(plan) {
    if (!plan || !plan.featured) return { mainHTML: '', railHTML: '' };
    const featHTML = renderFeaturedHTML(plan.featured, plan.earliestUpTs);
    // Every sport, including the featured game's sport, is one intact labeled group.
    const bySport = new Map();
    for (const it of [plan.featured, ...(plan.rightItems || [])]) {
      if (!bySport.has(it.sp)) bySport.set(it.sp, []);
      bySport.get(it.sp).push(it);
    }
    const groups = [...bySport.entries()].map(([sp, items]) => ({ sp, items }));

    let cols;
    if (groups.length === 1) {
      cols = [[groups[0]]];
    } else {
      let colCount = 2;
      if (plan.wideScreen && groups.length >= 3 && !groups.some(g => g.items.length >= 3)) colCount = 3;
      // Pick the most balanced distribution without splitting any sport.
      let best = null, bestScore = Infinity;
      const rest = groups.slice(1);
      const combinations = Math.pow(colCount, rest.length);
      for (let mask = 0; mask < combinations; mask++) {
        const candidate = Array.from({ length: colCount }, () => []);
        candidate[0].push(groups[0]);
        let m = mask;
        for (const g of rest) {
          candidate[m % colCount].push(g);
          m = Math.floor(m / colCount);
        }
        if (candidate.some(c => !c.length)) continue;
        const weights = candidate.map(c => c.reduce((sum, g) => {
          const n = g.items.length;
          const gridRows = plan.wideScreen && c.length === 1 && n >= 3
            ? (g.items[0] === plan.featured ? Math.max(1, Math.ceil((n - 1) / 2)) : Math.ceil(n / 2))
            : n;
          return sum + gridRows + 0.25;
        }, 0));
        const score = Math.max(...weights) * 10 + weights.reduce((sum, w) => sum + w * w, 0);
        if (score < bestScore) { best = candidate; bestScore = score; }
      }
      cols = best;
    }

    const gridColumn = c => plan.wideScreen && groups.length > 1 && c.length === 1 && c[0].items.length >= 3;

    const renderSportGroup = (grp, c) => {
      const items = grp.items, n = items.length;
      const hasFeatured = items[0] === plan.featured;
      const spLbl = (SPORTS[grp.sp]?.label || grp.sp).toUpperCase();
      const gc = SPORT_ACCENT[grp.sp] || '#38bdf8';
      const liveN = items.filter(x => x.g.state === 'in').length;
      const count = liveN
        ? liveN + (liveN === 1 ? ' live game' : ' live games')
        : n + (n === 1 ? ' matchup' : ' matchups');
      const split = hasFeatured && n > 1 && (groups.length === 1 || gridColumn(c));
      const renderCards = (list, grid) => list.map((it, i) =>
        it === plan.featured ? featHTML : renderGroupCardHTML(it, plan.earliestUpTs, grid && list.length % 2 === 1 && i === list.length - 1)
      ).join('');
      let body, layout = '';
      if (groups.length === 1 && !plan.wideScreen && n === 4) {
        layout = ' d3-sg-two';
        body = items.map(it => it === plan.featured ? featHTML : renderGroupCardHTML(it, plan.earliestUpTs, false)).join('');
      } else if (split) {
        const rest = items.slice(1);
        const grid = plan.wideScreen && rest.length >= 3;
        layout = ' d3-sg-split';
        body = featHTML + '<div class="d3-sg-rest' + (grid ? ' d3-sg-two' : '') + '">' + renderCards(rest, grid) + '</div>';
      } else if (gridColumn(c)) {
        layout = ' d3-sg-two';
        body = renderCards(items, true);
      } else {
        body = renderCards(items, false);
      }
      return '<div class="d3-group d3-sg" data-d3-sport="' + esc(grp.sp) + '" style="flex-grow:' + n + '">'
        + '<div class="d3-gh" style="--gc:' + gc + '"><div class="d3-gt"><i class="d3-gd"></i>' + esc(spLbl) + '</div><small>' + esc(count) + '</small></div>'
        + '<div class="d3-group-cards d3-sg-body' + layout + '">' + body + '</div>'
        + '</div>';
    };

    const mainCls = 'd3-main d3-sports';
    const tracks = cols.map(c => 'minmax(0,' + (gridColumn(c) ? '1.6' : '1') + 'fr)').join(' ');
    const mainInner = cols.map(c => '<div class="d3-gcol d3-sg-col">' + c.map(g => renderSportGroup(g, c)).join('') + '</div>').join('');
    const mainStyle = ' style="--d3-tracks:' + tracks + '"';
    const mainHTML = '<section class="d3-board" data-gid="d3:' + esc(plan.scope || sport) + '" data-d3-mode="' + esc(plan.mode) + '" aria-label="TV Stadium Board">'
      + '<div class="' + mainCls + '"' + mainStyle + '>' + mainInner + '</div>'
      + '</section>';

    const railHTML = plan.railItems.length
      ? '<section class="d3-rail-wrap" data-d3-rail="1" aria-label="Finals and Upcoming Strip">'
        + '<div class="d3-rail">' + plan.railItems.map(it => renderRailTileHTML(it, plan.earliestUpTs)).join('') + '</div>'
        + '</section>'
      : '';

    return { mainHTML, railHTML };
  }

  // Expose synchronous pre-render ID helper (reuses KL-FIX1 pattern, zero monkey-patching!)
  window.__klD3ActiveIds = (activeList, activeSp) => {
    latestPlan = buildD3Plan(activeList, activeSp);
    return latestPlan ? latestPlan.activeIds : new Set();
  };

  function pruneDuplicateCardsAndEmptyHeaders(list, plan) {
    if (!list || !plan) return;
    const keys = plan.allKeys || new Set();
    const ids = plan.activeIds || new Set();
    for (const card of [...list.querySelectorAll(':scope > article.game, :scope > .live-spotlight > article.game')]) {
      const gid = card.dataset.gid || '';
      const openId = card.dataset.open || '';
      const csp = card.dataset.cardSport || sport;
      if ((gid && keys.has(gid)) || (openId && (keys.has(csp + ':' + openId) || (csp === sport && ids.has(openId))))) {
        card.remove();
      }
    }
    for (const sec of [...list.querySelectorAll(':scope > .al-sweat-sec')]) {
      const container = sec.querySelector('.al-cards');
      if (!container) continue;
      // Idempotent across repeated post-render paints: rebuild from the stored original cards.
      if (!sec.__d3OriginalCards) sec.__d3OriginalCards = [...container.children];
      const remaining = sec.__d3OriginalCards.filter(c => !keys.has(c.dataset.gid));
      container.replaceChildren(...remaining);
      sec.hidden = remaining.length === 0;
      const cnt = sec.querySelector('.al-cnt');
      if (cnt) cnt.textContent = String(remaining.length);
      const title = sec.querySelector('.al-title');
      if (title && title.firstChild && title.firstChild.nodeType === Node.TEXT_NODE) title.firstChild.nodeValue = 'More live games';
    }
    for (const spot of [...list.querySelectorAll(':scope > .live-spotlight')]) {
      if (!spot.querySelector('article.game')) spot.remove();
    }
    // Remove any orphaned section headers left with zero cards below them
    let changed = true;
    while (changed) {
      changed = false;
      const kids = [...list.children].filter(el => !el.classList.contains('d3-board') && !el.classList.contains('d3-rail-wrap'));
      for (let i = 0; i < kids.length; i++) {
        const el = kids[i];
        if (!el.matches('h2.sec-h, .time-window')) continue;
        const nxt = kids[i + 1];
        const isRecHdr = el.classList.contains('sec-rec');
        const keep = nxt && (
          nxt.matches('article.game, .live-spotlight, .show-more-wrap') ||
          (isRecHdr && nxt.matches('h2.sec-day')) ||
          (el.matches('h2.sec-h:not(.sec-rec)') && nxt.matches('.time-window'))
        );
        if (!keep) { el.remove(); changed = true; break; }
      }
    }
  }

  function paintD3Board(fromDefer) {
    try {
      const list = document.getElementById('list');
      if (!list) return;
      const old = list.querySelector(':scope > .d3-board');
      const oldRail = list.querySelector(':scope > .d3-rail-wrap');
      let q = ''; try { q = (document.getElementById('search')?.value || '').trim(); } catch {}
      const tw = (window.__keyLime && window.__keyLime.getTimeWindow) ? window.__keyLime.getTimeWindow() : 'any';
      const sm = (window.__keyLime && window.__keyLime.getSort) ? window.__keyLime.getSort() : 'smart';
      const vw = document.documentElement.dataset.klView || 'cards';

      const isAllLive = filter === 'live' && liveSub === 'allSports' && !q;
      const scope = isAllLive ? 'all' : sport;
      const eligible = isAllLive || (!q && filter === 'all' && !SKIP.has(sport));
      if (!isWideD3() || !eligible || tw !== 'any' || sm !== 'smart' || vw === 'board' || !latestPlan || latestPlan.scope !== scope || !window.__klActiveD3Ids || !window.__klActiveD3Ids.size) {
        if (old) old.remove();
        if (oldRail) oldRail.remove();
        for (const sec of list.querySelectorAll(':scope > .al-sweat-sec')) {
          if (!sec.__d3OriginalCards) continue;
          const container = sec.querySelector('.al-cards');
          if (container) container.replaceChildren(...sec.__d3OriginalCards);
          sec.hidden = false;
          delete sec.__d3OriginalCards;
        }
        lastOrderSig = '';
        return;
      }

      // Never reshuffle existing D3 board while user is scrolling, touching, or interacting!
      if (old && old.dataset.gid === ('d3:' + scope) && lastOrderSig && lastOrderSig !== latestPlan.sig && isBusy()) {
        clearTimeout(deferTimer);
        deferTimer = setTimeout(() => paintD3Board(true), 950);
        return;
      }

      const orderChanged = !!old && lastSportSig === sport && lastOrderSig && lastOrderSig !== latestPlan.sig;
      const { mainHTML, railHTML } = renderD3HTML(latestPlan);
      if (old) old.remove();
      if (oldRail) oldRail.remove();
      if (mainHTML) {
        const allLiveBar = isAllLive ? list.querySelector(':scope > .lv-sort') : null;
        if (allLiveBar) allLiveBar.insertAdjacentHTML('afterend', mainHTML);
        else list.insertAdjacentHTML('afterbegin', mainHTML);
        const added = list.querySelector(':scope > .d3-board');
        if (added && (orderChanged || fromDefer)) {
          added.classList.add('d3-glide');
          setTimeout(() => added.classList.remove('d3-glide'), 340);
        }
        // Ensure zero duplicate finals/upcoming in #list & prune any emptied headers
        pruneDuplicateCardsAndEmptyHeaders(list, latestPlan);
        // Place slim finals/upcoming strip at the bottom of #list (never wedged in the middle!)
        if (railHTML) {
          list.insertAdjacentHTML('beforeend', railHTML);
          const addedRail = list.querySelector(':scope > .d3-rail-wrap');
          if (addedRail && (orderChanged || fromDefer)) {
            addedRail.classList.add('d3-glide');
            setTimeout(() => addedRail.classList.remove('d3-glide'), 340);
          }
        }
        // Remove empty "No games" placeholder & orphaned empty-next box if D3 displayed all active games
        const emptyEl = list.querySelector(':scope > .empty');
        if (emptyEl && added) emptyEl.remove();
        const emptyNextEl = list.querySelector(':scope > .jb-empty-next');
        if (emptyNextEl && added) emptyNextEl.remove();
      }
      lastSportSig = sport;
      lastOrderSig = latestPlan.sig;
    } catch {}
  }

  // Click & Keyboard activation on D3 tiles (opens Game Detail modal, including cross-sport SPORT_MEM games)
  document.addEventListener('click', (e) => {
    const tile = e.target && e.target.closest ? e.target.closest('#list .d3-tile[data-open]') : null;
    if (!tile) return;
    if (tile.hasAttribute('data-jb-spoiler-reveal')) return; // let Spoiler Shield reveal on first tap
    const id = tile.dataset.open;
    const csp = tile.dataset.cardSport || sport;
    let target = (!csp || csp === sport) ? games.find(g => String(g.id) === String(id)) : null;
    if (!target && csp && window.__allLivePool) target = window.__allLivePool.get(csp + ':' + id);
    if (!target && csp && typeof SPORT_MEM !== 'undefined' && SPORT_MEM[csp] && Array.isArray(SPORT_MEM[csp].games)) {
      target = SPORT_MEM[csp].games.find(g => String(g.id) === String(id));
    }
    if (!target) target = games.find(g => String(g.id) === String(id));
    if (target && typeof details === 'function') {
      if (csp && csp !== sport) {
        const prevSp = sport;
        sport = csp;
        try { details(target, tile); } finally { sport = prevSp; }
      } else {
        details(target, tile);
      }
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const tile = e.target && e.target.closest ? e.target.closest('.d3-tile[data-open]') : null;
    if (!tile) return;
    e.preventDefault();
    tile.click();
  });

  if (typeof registerPostRenderHook === 'function') registerPostRenderHook(() => paintD3Board(false));

  // Re-evaluate D3 cleanly when crossing the 768px or 1400px breakpoints
  let wasWide = isWideD3(), rsT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(rsT);
    rsT = setTimeout(() => {
      const nowWide = isWideD3();
      if (nowWide !== wasWide) {
        wasWide = nowWide;
        try { if (typeof render === 'function') render(true); } catch {}
      } else if (nowWide && document.querySelector('#list > .d3-board')) {
        try { if (typeof render === 'function') render(true); } catch {}
      }
    }, 150);
  }, { passive: true });

  const d3Api = {
    isActive: () => !!document.querySelector('#list > .d3-board'),
    plan: () => latestPlan,
    refresh: () => paintD3Board(false),
  };
  window.__klD3 = d3Api;
  if (typeof registerFeature === 'function') registerFeature('d3TvBoard', d3Api);
})();
