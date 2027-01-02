'use strict';
// LK-SPLIT v2.12.0: js/ui/playoffs-refresh.js (playoff-live-refresh)

// === playoff-live-refresh ===
(function initPlayoffLiveRefresh() {
  if (!FEATURES || !FEATURES.playoffLiveRefresh) return;

  const DEBOUNCE_MS = 60000;
  const COALESCE_MS = 1200;
  const DELTA_TTL_MS = 10 * 60 * 1000;
  const STANDINGS_SPORTS = new Set(['nfl', 'cfb', 'nba', 'nhl']);

  const gameStateMem = new Map();    // sp:id -> 'pre'|'in'|'post'
  const lastBustAt = Object.create(null); // sp -> ts
  const pendingTimers = Object.create(null);
  const deltas = Object.create(null); // sp -> Map(abbr -> { dir, diff, at })
  let stats = { busts: [], debounced: 0 };

  function snapshotStandings(sp, data) {
    const snap = new Map();
    if (!data) return snap;
    if (sp === 'cfb') {
      for (const s of (data.seeds || data.ap || [])) {
        if (s && s.abbr) snap.set(String(s.abbr).toUpperCase(), { seed: s.seed ?? null, rec: String(s.rec || '') });
      }
      return snap;
    }
    for (const c of (data.confs || [])) {
      for (const t of (c.teams || [])) {
        if (t && t.abbr) snap.set(String(t.abbr).toUpperCase(), { seed: t.seed ?? null, rec: String(t.rec || ''), pts: t.pts ?? null });
      }
    }
    return snap;
  }

  function recordDiffs(sp, prevSnap, nextData, now) {
    if (!prevSnap || !prevSnap.size || !nextData) return 0;
    const nextSnap = snapshotStandings(sp, nextData);
    const map = deltas[sp] || (deltas[sp] = new Map());
    let changed = 0;
    for (const [abbr, cur] of nextSnap.entries()) {
      const old = prevSnap.get(abbr);
      if (!old) continue;
      if (old.seed != null && cur.seed != null && cur.seed !== old.seed) {
        const diff = old.seed - cur.seed; // positive = moved UP in seed (e.g. 4 -> 2 => +2)
        map.set(abbr, { dir: diff > 0 ? 'up' : 'down', diff: Math.abs(diff), at: now });
        changed++;
      } else if ((old.rec && cur.rec && old.rec !== cur.rec) || (old.pts != null && cur.pts != null && old.pts !== cur.pts)) {
        map.set(abbr, { dir: 'rec', diff: 0, at: now });
        changed++;
      }
    }
    return changed;
  }

  async function runRefreshForSport(sp, now) {
    now = now || Date.now();
    if (!STANDINGS_SPORTS.has(sp)) return false;
    const last = lastBustAt[sp] || 0;
    if (last && now - last < DEBOUNCE_MS) {
      stats.debounced++;
      return false;
    }
    lastBustAt[sp] = now;
    stats.busts.push({ sp, at: now });
    const prevSnap = snapshotStandings(sp, typeof stNow === 'function' ? stNow(sp) : null);
    try {
      if (typeof ensureStandings === 'function') {
        const nextData = await ensureStandings(sp, true);
        if (nextData) {
          recordDiffs(sp, prevSnap, nextData, Date.now());
          if (typeof sport === 'string' && sport === sp && typeof ppRender === 'function') {
            ppRender();
          }
        }
      }
    } catch {}
    return true;
  }

  function scheduleSportRefresh(sp, now, immediate) {
    if (!STANDINGS_SPORTS.has(sp)) return;
    now = now || Date.now();
    const last = lastBustAt[sp] || 0;
    if (last && now - last < DEBOUNCE_MS) {
      stats.debounced++;
      return;
    }
    if (immediate) {
      if (pendingTimers[sp]) { clearTimeout(pendingTimers[sp]); delete pendingTimers[sp]; }
      runRefreshForSport(sp, now);
      return;
    }
    if (pendingTimers[sp]) return;
    pendingTimers[sp] = setTimeout(() => {
      delete pendingTimers[sp];
      runRefreshForSport(sp, Date.now());
    }, COALESCE_MS);
  }

  function scanGamesForFinals(list, fallbackSp, now, immediate) {
    now = now || Date.now();
    const triggered = new Set();
    for (const g of (list || [])) {
      if (!g || !g.id) continue;
      const sp = g._laSport || fallbackSp || '';
      if (!STANDINGS_SPORTS.has(sp)) continue;
      const key = sp + ':' + String(g.id);
      const prev = gameStateMem.get(key);
      gameStateMem.set(key, g.state);
      if (prev === 'in' && g.state === 'post') triggered.add(sp);
    }
    for (const sp of triggered) scheduleSportRefresh(sp, now, immediate);
    return [...triggered];
  }

  function onPostRender() {
    const curSp = typeof sport === 'string' ? sport : '';
    if (Array.isArray(typeof games !== 'undefined' ? games : null)) {
      scanGamesForFinals(games, curSp, Date.now(), false);
    }
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const [sp, mem] of Object.entries(SPORT_MEM)) {
        if (STANDINGS_SPORTS.has(sp) && mem && Array.isArray(mem.games)) {
          scanGamesForFinals(mem.games, sp, Date.now(), false);
        }
      }
    }
  }

  function badgeHTML(sp, abbr) {
    const map = deltas[sp];
    if (!map || !abbr) return '';
    const d = map.get(String(abbr).toUpperCase());
    if (!d) return '';
    if (Date.now() - d.at > DELTA_TTL_MS) {
      map.delete(String(abbr).toUpperCase());
      return '';
    }
    if (d.dir === 'up') return '<span class="pp-chg up" title="Seed moved up after FINAL">▲' + d.diff + '</span>';
    if (d.dir === 'down') return '<span class="pp-chg dn" title="Seed moved down after FINAL">▼' + d.diff + '</span>';
    return '<span class="pp-chg upd" title="Updated after FINAL">UPDATED</span>';
  }

  if (typeof registerPostRenderHook === 'function') {
    registerPostRenderHook(onPostRender);
  }

  const api = {
    badgeHTML,
    scan: (list, sp, now, immediate) => scanGamesForFinals(list, sp, now, immediate),
    recordDiffs,
    snapshot: snapshotStandings,
    stats: () => ({ busts: stats.busts.slice(), debounced: stats.debounced }),
    reset: () => {
      gameStateMem.clear();
      for (const k of Object.keys(lastBustAt)) delete lastBustAt[k];
      for (const k of Object.keys(pendingTimers)) { clearTimeout(pendingTimers[k]); delete pendingTimers[k]; }
      for (const k of Object.keys(deltas)) delete deltas[k];
      stats = { busts: [], debounced: 0 };
    },
  };
  window.__ppLiveRefresh = api;
  if (typeof registerFeature === 'function') registerFeature('playoffLiveRefresh', api);
})();
