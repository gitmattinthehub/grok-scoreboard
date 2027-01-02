'use strict';
// LK-SPLIT v2.12.0: js/ui/keylime.js (keylime, keylime-r4)

// === keylime ===
(function initKeyLime() {
  if (!FEATURES || !FEATURES.keyLime) return;

  const VIEW_KEY = 'sb-keylime-view-v1';
  const SORT_KEY = 'sb-keylime-sort-v1';
  const TIME_KEY = 'sb-keylime-time-v1';

  const VALID_SORTS = ['smart', 'closest', 'soonest', 'highscore'];
  const VALID_TIMES = ['any', 'today', 'tonight', 'next48', 'recent'];
  const TIME_LABELS = { any: 'Any', today: 'Today', tonight: 'Tonight', next48: 'Next 48h', recent: 'Last 24h' };
  const SORT_LABELS = { smart: 'Smart', closest: 'Closest', soonest: 'Soonest', highscore: 'High Score' };

  let view = 'cards';
  let sortMode = 'smart';
  let timeWindow = 'any';

  try {
    const sv = localStorage.getItem(VIEW_KEY);
    if (sv === 'board' || sv === 'cards') view = sv;
    const ss = localStorage.getItem(SORT_KEY);
    if (VALID_SORTS.includes(ss)) sortMode = ss;
    const st = localStorage.getItem(TIME_KEY);
    if (VALID_TIMES.includes(st)) timeWindow = st;
  } catch {}

  // Outdoor game progression FX (existing g.weather / g.wxCode / g.indoor / g.date / elapsed clock only)
  function computeGameProg(g, sp, elapsedPct) {
    try {
      if (!g || g.indoor) return null;
      if (typeof indoorSport === 'function' && indoorSport(sp)) return null;
      if (sp === 'nba' || sp === 'nhl' || sp === 'ufc' || sp === 'boxing') return null;

      // Determine normalized progress 0..1 from existing game clock/state
      let p = 0;
      if (g.state === 'post') p = 1;
      else if (g.state === 'in') {
        const el = Number.isFinite(elapsedPct) ? elapsedPct : (typeof rtElapsed === 'function' ? rtElapsed(g, sp) : null);
        p = Number.isFinite(el) ? Math.max(0.15, Math.min(1, el / 100)) : 0.35;
      } else {
        p = 0.08;
      }
      const stageFromP = frac => (frac < 0.30 ? 1 : frac < 0.55 ? 2 : frac < 0.80 ? 3 : 4);

      // Classify snow or rain strictly from already-loaded Open-Meteo code / weather strings
      const code = Number.isFinite(g.wxCode) ? g.wxCode : null;
      const wxStr = String(g.weather || '') + ' ' + String(g.weatherLong || '');
      let wx = '';
      if ((code !== null && ((code >= 71 && code <= 77) || code === 85 || code === 86)) || /❄️|🌨️|snow|flurr|blizzard/i.test(wxStr)) {
        wx = 'snow';
      } else if ((code !== null && ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95)) || /🌧️|🌦️|⛈️|rain|shower|drizzle|storm/i.test(wxStr)) {
        wx = 'rain';
      }
      const wxStage = wx ? stageFromP(p) : 0;

      // Dusk-to-night lighting shift on outdoor late-afternoon games (local start 2:30 PM - 6:45 PM)
      let duskStage = 0;
      if (g.date instanceof Date && !isNaN(g.date)) {
        const mins = g.date.getHours() * 60 + g.date.getMinutes();
        if (mins >= 14 * 60 + 30 && mins <= 18 * 60 + 45) {
          duskStage = g.state === 'pre' ? 1 : stageFromP(p);
        }
      }

      if (!wx && !duskStage) return null;
      let inner = '';
      if (wx === 'snow') {
        inner = '<i class="kl-wx-cap"></i><i class="kl-wx-floor"></i><i class="kl-wx-drift"></i>';
      } else if (wx === 'rain') {
        inner = '<i class="kl-wx-streaks"></i><i class="kl-wx-wetrim"></i>';
      }
      const cls = 'kl-wx-fx' + (wx ? (' kl-wx-' + wx) : '');
      return { wx, wxStage, duskStage, html: '<div class="' + cls + '" aria-hidden="true">' + inner + '</div>' };
    } catch { return null; }
  }
  window.__klGameProg = computeGameProg;

  function formatTodayBadge() {
    try {
      return new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
    } catch {
      return new Date().toDateString().slice(0, 10);
    }
  }

  function syncFilterState() {
    const bar = document.getElementById('kl-media-bar');
    if (!bar) return;
    const searchEl = document.getElementById('search');
    const q = searchEl ? (searchEl.value || '').trim() : '';
    const activeFilter = (typeof filter === 'string' && filter !== 'all') ? filter : '';
    const tags = [];
    if (activeFilter) tags.push(FILTERS[activeFilter] || activeFilter);
    if (timeWindow !== 'any') tags.push(TIME_LABELS[timeWindow] || timeWindow);
    if (sortMode !== 'smart') tags.push('Sort: ' + (SORT_LABELS[sortMode] || sortMode));
    if (q) tags.push('“' + q.slice(0, 14) + '”');

    const isFiltered = tags.length > 0;
    bar.dataset.klFiltered = isFiltered ? '1' : '0';

    const sel = document.getElementById('kl-sort-select');
    if (sel) {
      if (sel.value !== sortMode) sel.value = sortMode;
      sel.classList.toggle('is-active', sortMode !== 'smart');
    }
    const statusEl = document.getElementById('kl-active-status');
    if (statusEl) {
      statusEl.hidden = !isFiltered;
      statusEl.textContent = isFiltered ? (tags.length + ' active · ' + tags.join(' · ')) : '';
    }
    const clearBtn = document.getElementById('kl-clear-filters');
    if (clearBtn) clearBtn.hidden = !isFiltered;

    const dateEl = document.getElementById('kl-date-chip');
    if (dateEl) dateEl.textContent = formatTodayBadge();
  }

  function clearAllFilters() {
    timeWindow = 'any';
    sortMode = 'smart';
    try {
      localStorage.setItem(TIME_KEY, 'any');
      localStorage.setItem(SORT_KEY, 'smart');
    } catch {}
    const grp = document.getElementById('kl-time-pills');
    if (grp) {
      grp.querySelectorAll('button[data-kl-time]').forEach(btn => {
        const on = btn.dataset.klTime === 'any';
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    const sel = document.getElementById('kl-sort-select');
    if (sel) sel.value = 'smart';
    const searchEl = document.getElementById('search');
    if (searchEl && searchEl.value) {
      searchEl.value = '';
      searchEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const sw = document.getElementById('search-wrap');
    if (sw) { sw.hidden = true; sw.classList.remove('open'); }
    const allFilterBtn = document.querySelector('#filters button[data-filters="all"]');
    if (allFilterBtn && typeof filter === 'string' && filter !== 'all') {
      allFilterBtn.click();
    } else {
      try { if (typeof render === 'function') render(true); } catch {}
    }
    syncFilterState();
  }

  function applyView(next, persistFlag) {
    const prev = view;
    view = next === 'board' ? 'board' : 'cards';
    document.documentElement.dataset.klView = view;
    if (persistFlag !== false) { try { localStorage.setItem(VIEW_KEY, view); } catch {} }
    const sw = document.getElementById('kl-view-switch');
    if (sw) {
      sw.querySelectorAll('button[data-kl-view]').forEach(btn => {
        const on = btn.dataset.klView === view;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    if (persistFlag !== false && prev !== view) {
      try { if (typeof render === 'function') render(true); } catch {}
    }
    try { if (window.__klPersonal && window.__klPersonal.rebalanceListRows) window.__klPersonal.rebalanceListRows(); } catch {}
  }

  function applySort(next, persistFlag) {
    sortMode = VALID_SORTS.includes(next) ? next : 'smart';
    if (persistFlag !== false) { try { localStorage.setItem(SORT_KEY, sortMode); } catch {} }
    const sel = document.getElementById('kl-sort-select');
    if (sel && sel.value !== sortMode) sel.value = sortMode;
    try { if (typeof render === 'function') render(true); } catch {}
    syncFilterState();
  }

  function applyTimeWindow(next, persistFlag) {
    timeWindow = VALID_TIMES.includes(next) ? next : 'any';
    if (persistFlag !== false) { try { localStorage.setItem(TIME_KEY, timeWindow); } catch {} }
    const grp = document.getElementById('kl-time-pills');
    if (grp) {
      grp.querySelectorAll('button[data-kl-time]').forEach(btn => {
        const on = btn.dataset.klTime === timeWindow;
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    try { if (typeof render === 'function') render(true); } catch {}
    syncFilterState();
  }

  function mountMediaBar() {
    const list = document.getElementById('list');
    if (!list || document.getElementById('kl-media-bar')) return;

    const bar = document.createElement('section');
    bar.id = 'kl-media-bar';
    bar.setAttribute('aria-label', 'Slate filters, time window, and sorting');
    bar.innerHTML =
      '<div class="kl-mb-row">'
      +   '<div id="kl-filters-host" style="flex:1 1 auto;min-width:0;display:flex;align-items:center"></div>'
      +   '<div class="kl-mb-right">'
      +     '<select id="kl-sort-select" aria-label="Sort games">'
      +       '<option value="smart">Sort: Smart</option>'
      +       '<option value="closest">Sort: Closest</option>'
      +       '<option value="soonest">Sort: Soonest</option>'
      +       '<option value="highscore">Sort: High Score</option>'
      +     '</select>'
      +     '<div id="kl-view-switch" role="group" aria-label="Display layout">'
      +       '<button type="button" data-kl-view="cards" aria-pressed="true">Cards</button>'
      +       '<button type="button" data-kl-view="board" aria-pressed="false">Board</button>'
      +     '</div>'
      +   '</div>'
      + '</div>'
      + '<div class="kl-mb-row kl-mb-sub">'
      +   '<div class="kl-pill-group" id="kl-time-pills" role="group" aria-label="Time window">'
      +     '<span class="kl-grp-lbl">Time</span>'
      +     '<button type="button" class="kl-chip on" data-kl-time="any" aria-pressed="true">Any</button>'
      +     '<button type="button" class="kl-chip" data-kl-time="today" aria-pressed="false">Today</button>'
      +     '<button type="button" class="kl-chip" data-kl-time="tonight" aria-pressed="false">Tonight</button>'
      +     '<button type="button" class="kl-chip" data-kl-time="next48" aria-pressed="false">Next 48h</button>'
      +     '<button type="button" class="kl-chip" data-kl-time="recent" aria-pressed="false">Last 24h</button>'
      +   '</div>'
      +   '<div class="kl-sub-right">'
      +     '<span id="kl-date-chip" title="Current date">' + formatTodayBadge() + '</span>'
      +     '<span id="kl-active-status" hidden aria-live="polite"></span>'
      +     '<button type="button" id="kl-clear-filters" hidden aria-label="Clear active filters">✕ Clear filters</button>'
      +   '</div>'
      + '</div>';

    const pulse = document.getElementById('jb-slate-pulse');
    if (pulse && pulse.parentNode) pulse.parentNode.insertBefore(bar, pulse);
    else if (list.parentNode) list.parentNode.insertBefore(bar, list);

    // Move native #filters out of bottom thumb board into the editorial Media Browse Bar
    const filtersEl = document.getElementById('filters');
    const host = bar.querySelector('#kl-filters-host');
    if (filtersEl && host) {
      host.appendChild(filtersEl);
      filtersEl.addEventListener('click', () => setTimeout(syncFilterState, 0));
    }

    const searchEl = document.getElementById('search');
    if (searchEl) searchEl.addEventListener('input', () => setTimeout(syncFilterState, 0));

    const sel = bar.querySelector('#kl-sort-select');
    if (sel) {
      sel.value = sortMode;
      sel.addEventListener('change', () => applySort(sel.value, true));
    }

    const sw = bar.querySelector('#kl-view-switch');
    sw.addEventListener('click', e => {
      const b = e.target && e.target.closest ? e.target.closest('button[data-kl-view]') : null;
      if (b) applyView(b.dataset.klView, true);
    });

    const tp = bar.querySelector('#kl-time-pills');
    tp.addEventListener('click', e => {
      const b = e.target && e.target.closest ? e.target.closest('button[data-kl-time]') : null;
      if (b) applyTimeWindow(b.dataset.klTime, true);
    });

    const clr = bar.querySelector('#kl-clear-filters');
    if (clr) clr.addEventListener('click', clearAllFilters);

    applyView(view, false);
    applyTimeWindow(timeWindow, false);
    syncFilterState();
  }

  applyView(view, false);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountMediaBar, { once: true });
  } else {
    mountMediaBar();
  }

  const api = {
    getView: () => view,
    setView: v => applyView(v, true),
    getSort: () => sortMode,
    setSort: s => applySort(s, true),
    getTimeWindow: () => timeWindow,
    setTimeWindow: t => applyTimeWindow(t, true),
    clearFilters: clearAllFilters,
    syncFilterState,
    computeGameProg,
  };
  window.__keyLime = api;
  if (typeof registerFeature === 'function') registerFeature('keyLime', api);
})();

// === keylime-r4 ===
(function initKeyLimeR4() {
  if (!FEATURES || !FEATURES.keyLime) return;

  const PERS_KEY = 'sb-kl-personal-v1'; // Card toggles, per-team alerts, sport filters, detail tab, learning master toggle
  const LEARN_KEY = 'sb-kl-learn-v1';   // Strictly learned habits — Reset clears ONLY this, never pins/toggles/alerts!
  const SNAP_KEY = 'sb-kl-snap-v1';     // Lightweight score/state snapshot for 10+ min Catch-up line

  const HALF_LIFE_MS = 14 * 864e5;      // ~2-week exponential decay for all learned habits
  const AWAY_MS = 10 * 60e3;            // ~10 minutes away triggers Catch-up line
  const EVERY_SCORE_COOLDOWN_MS = 90e3; // Anti-flood cap for Every score alerts

  const DEFAULT_PERS = {
    showOdds: true,
    showWeather: true,
    showPbp: true,
    learningEnabled: true,
    teamAlerts: {},    // 'nfl:PIT' -> 'every' | 'big' | 'quiet'
    sportFilters: {},  // 'nfl' -> 'all' | 'live' | ...
    lastDetailTab: '', // 'overview' | 'stats' | 'bets' | 'info'
    quietKinds: {},    // 'crunch' | 'gametime' | 'final' -> true (turned down after user confirmation)
  };
  const DEFAULT_LEARN = {
    teams: {},         // 'nfl:PIT' -> { w: number, ts: number }
    timeSports: {},    // 'morning'|'afternoon'|'evening'|'late' -> { nfl: { w, ts }, ... }
    dismissKinds: {},  // 'crunch' -> { w, ts }
    declinedPins: {},  // 'nfl:KC' -> true (never ask again)
    askedQuiet: {},    // 'crunch' -> true (ask once)
  };

  function loadJson(key, fb) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return JSON.parse(JSON.stringify(fb));
      const p = JSON.parse(raw);
      return (p && typeof p === 'object') ? Object.assign(JSON.parse(JSON.stringify(fb)), p) : JSON.parse(JSON.stringify(fb));
    } catch { return JSON.parse(JSON.stringify(fb)); }
  }

  let pers = loadJson(PERS_KEY, DEFAULT_PERS);
  let learn = loadJson(LEARN_KEY, DEFAULT_LEARN);
  let restoredLiveSports = new Set();
  let catchupItems = [];
  let catchupDismissed = false;
  let activeSuggestion = null; // At most ONE suggestion shown at a time
  let hiddenSince = 0;
  let lastActiveTs = Date.now();
  let pendingCatchupSnap = null;
  let pendingCatchupAwayMs = 0;
  let pendingCatchupUntil = 0;
  const everyScoreCooldown = new Map(); // 'sp:ABBR' -> timestamp
  const momentState = new Map();        // 'sp:gid' -> { sA, sH, state, lead, runTeam, runPts }

  function savePers() { try { localStorage.setItem(PERS_KEY, JSON.stringify(pers)); } catch {} }
  function saveLearn() { try { localStorage.setItem(LEARN_KEY, JSON.stringify(learn)); } catch {} }

  function decayedWeight(entry, now) {
    if (!entry || !entry.w) return 0;
    const age = Math.max(0, (now || Date.now()) - (entry.ts || 0));
    return entry.w * Math.pow(0.5, age / HALF_LIFE_MS);
  }
  function bumpWeight(mapObj, key, amount) {
    if (!pers.learningEnabled || !key) return 0;
    const now = Date.now();
    const cur = decayedWeight(mapObj[key], now);
    const next = Math.min(25, cur + (amount || 1));
    mapObj[key] = { w: Number(next.toFixed(3)), ts: now };
    return next;
  }
  function currentTimeBucket(dateObj) {
    const h = (dateObj || new Date()).getHours();
    if (h >= 6 && h < 12) return 'morning';
    if (h >= 12 && h < 17) return 'afternoon';
    if (h >= 17 && h < 22) return 'evening';
    return 'late';
  }

  // -------------------------------------------------------------------------
  // A. CARD CONTENT TOGGLES (Betting lines, Weather, Play-by-play)
  // -------------------------------------------------------------------------
  function applyCardToggles() {
    const root = document.documentElement;
    root.dataset.klHideOdds = pers.showOdds === false ? '1' : '0';
    root.dataset.klHideWeather = pers.showWeather === false ? '1' : '0';
    root.dataset.klHidePbp = pers.showPbp === false ? '1' : '0';
  }
  applyCardToggles();

  // -------------------------------------------------------------------------
  // B. LEFTOVER-TILE LCM GRID REBALANCER (Zero Dead Space at Any Viewport/Count)
  // -------------------------------------------------------------------------
  function activeGridSpec() {
    const mq = (px) => window.matchMedia ? window.matchMedia('(min-width: ' + px + 'px)').matches : ((window.innerWidth || 1024) >= px);
    const isBoard = document.documentElement.dataset.klView === 'board';
    if (isBoard) {
      if (mq(1920)) return { cols: 5, tracks: 60 };
      if (mq(1160)) return { cols: 4, tracks: 12 };
      if (mq(640)) return { cols: 3, tracks: 6 };
      return { cols: 2, tracks: 2 };
    }
    if (mq(2000)) return { cols: 5, tracks: 60 };
    if (mq(1600)) return { cols: 4, tracks: 12 };
    if (mq(1160)) return { cols: 3, tracks: 6 };
    if (mq(640)) return { cols: 2, tracks: 2 };
    return { cols: 1, tracks: 1 };
  }

  function rebalanceListRows() {
    const list = document.getElementById('list');
    if (!list) return;
    const { cols, tracks } = activeGridSpec();
    const clearSpan = el => { if (el.hasAttribute('data-kl-span')) el.removeAttribute('data-kl-span'); };
    const isVis = el => !el.hidden && el.style.display !== 'none';
    const allCards = list.querySelectorAll('article.game');
    if (cols <= 1) {
      allCards.forEach(clearSpan);
      return;
    }

    // Helper: rebalance contiguous visible article.game runs inside any LCM grid container (#list or .pin-team)
    const rebalanceContainer = (container) => {
      const runs = [];
      let cur = [];
      const flush = () => { if (cur.length) { runs.push(cur); cur = []; } };
      for (const child of container.children) {
        if (child.tagName === 'ARTICLE' && child.classList.contains('game')) {
          if (isVis(child)) cur.push(child);
        } else if (child.classList && child.classList.contains('live-spotlight')) {
          for (const sub of child.children) {
            if (sub.tagName === 'ARTICLE' && sub.classList.contains('game') && isVis(sub)) cur.push(sub);
          }
        } else {
          flush();
          if (child.classList && child.classList.contains('pin-team')) rebalanceContainer(child);
        }
      }
      flush();
      for (const run of runs) {
        run.forEach(clearSpan);
        const rem = run.length % cols;
        if (rem > 0) {
          const spanEach = Math.round(tracks / rem);
          for (let i = run.length - rem; i < run.length; i++) {
            run[i].setAttribute('data-kl-span', String(spanEach));
          }
        }
      }
    };
    rebalanceContainer(list);
  }
  let _rebTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(_rebTimer);
    _rebTimer = setTimeout(rebalanceListRows, 90);
  }, { passive: true });

  // -------------------------------------------------------------------------
  // C. INSTANT REDESIGNED GAME DETAIL SNAPSHOT (Uses Only Loaded Data!)
  // -------------------------------------------------------------------------
  function buildDetailSnapHTML(g, sp) {
    if (!g || !Array.isArray(g.teams) || g.teams.length < 2) return '';
    const lsHTML = (typeof dpLineScore === 'function') ? dpLineScore(g) : '';
    const mpHTML = (typeof marketPulseHTML === 'function') ? marketPulseHTML(g, sp) : '';
    const leadersFlat = [];
    (Array.isArray(g.leaders) ? g.leaders : []).forEach((arr, i) => {
      const tm = (g.teams && g.teams[i]) || {};
      (Array.isArray(arr) ? arr : []).forEach(l => {
        if (l && l.who && leadersFlat.length < 4) leadersFlat.push(Object.assign({}, l, { teamAbbr: l.team || tm.name || '', teamLogo: l.logo || tm.logo || '', teamColor: l.color || tm.color || '' }));
      });
    });

    let out = '<div class="kl-dp-snap">';
    if (lsHTML) {
      out += '<div class="kl-dp-card full"><h5>Linescore</h5>' + lsHTML + '</div>';
    }
    if (mpHTML) {
      out += '<div class="kl-dp-card kl-dp-odds-card' + (!leadersFlat.length ? ' full' : '') + '"><h5>Win Probability &amp; Odds</h5>' + mpHTML + '</div>';
    }
    if (leadersFlat.length) {
      const ldTitle = g.state === 'pre' ? 'Season leaders' : 'Game leaders';
      out += '<div class="kl-dp-card' + (!mpHTML ? ' full' : '') + '"><h5>' + ldTitle + '</h5><div class="kl-dp-leaders">'
        + leadersFlat.map(l => {
            const rawCol = String(l.teamColor || '').replace(/^#/, '');
            const col = /^[0-9a-f]{6}$/i.test(rawCol) ? ('#' + rawCol) : '#64748b';
            const logo = l.teamLogo ? '<img src="' + esc(typeof espnImg === 'function' ? espnImg(l.teamLogo, 32) : l.teamLogo) + '" alt="" onerror="this.style.display=\'none\'">' : '';
            return '<div class="kl-dp-ld-row" style="--ld-c:' + esc(col) + '"><span class="kl-dp-ld-team">' + logo + '<b>' + esc(l.who) + '</b> <small>' + esc((l.teamAbbr ? l.teamAbbr + ' · ' : '') + (l.cat || '')) + '</small></span><strong>' + esc(l.val || '') + '</strong></div>';
          }).join('')
        + '</div></div>';
    }
    out += '</div>';
    return (lsHTML || mpHTML || leadersFlat.length) ? out : '';
  }
  window.__klDetailSnapHTML = buildDetailSnapHTML;

  // -------------------------------------------------------------------------
  // D. SCORE MOMENTS (Team-Color Animations for Scores, Lead Changes & Finals)
  // -------------------------------------------------------------------------
  function safeTeamAccent(t) {
    if (window.__jellybean && typeof window.__jellybean.safeAmbientColor === 'function') {
      return window.__jellybean.safeAmbientColor(t);
    }
    return (typeof rtHex === 'function' && t) ? rtHex(t.color) : '#38bdf8';
  }

  function triggerMomentVisual(gid, label, color) {
    const motion = document.documentElement.dataset.motion || 'full';
    if (motion === 'off') return;
    const targets = [
      document.querySelector('#list article.game[data-gid="' + CSS.escape(gid) + '"]'),
      document.querySelector('#jb-root .jb-tile[data-jb-key="' + CSS.escape(gid) + '"]'),
    ].filter(Boolean);
    for (const el of targets) {
      el.style.setProperty('--km-c', color || '#38bdf8');
      el.classList.remove('kl-moment-active');
      void el.offsetWidth;
      el.classList.add('kl-moment-active');
      const oldR = el.querySelector(':scope > .kl-moment-ribbon');
      if (oldR) oldR.remove();
      const oldT = el.querySelector(':scope > .kl-moment-tag');
      if (oldT) oldT.remove();
      const rib = document.createElement('div');
      rib.className = 'kl-moment-ribbon';
      rib.setAttribute('aria-hidden', 'true');
      const tag = document.createElement('div');
      tag.className = 'kl-moment-tag';
      tag.textContent = label;
      el.appendChild(rib);
      el.appendChild(tag);
      setTimeout(() => { rib.remove(); tag.remove(); el.classList.remove('kl-moment-active'); }, 2300);
    }
  }

  function collectAllKnownGames() {
    const map = new Map();
    const add = (g, sp) => {
      if (!g || !g.id || !Array.isArray(g.teams) || g.teams.length < 2) return;
      const sk = g._laSport || sp || (typeof sport === 'string' ? sport : 'nfl');
      map.set(sk + ':' + g.id, { gid: sk + ':' + g.id, sp: sk, g });
    };
    if (Array.isArray(typeof games !== 'undefined' ? games : null)) for (const g of games) add(g, typeof sport === 'string' ? sport : 'nfl');
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const [sp, mem] of Object.entries(SPORT_MEM)) if (mem && Array.isArray(mem.games)) for (const g of mem.games) add(g, sp);
    }
    if (window.__allLivePool && typeof window.__allLivePool.entries === 'function') {
      for (const [k, g] of window.__allLivePool.entries()) add(g, String(k).split(':')[0]);
    }
    return [...map.values()];
  }

  function detectScoreMoments(allItems) {
    for (const it of allItems) {
      const { gid, sp, g } = it;
      const [A, H] = g.teams;
      const sA = parseFloat(A.score) || 0, sH = parseFloat(H.score) || 0;
      const lead = sA > sH ? 0 : (sH > sA ? 1 : -1);
      const prev = momentState.get(gid);
      const nowMs = Date.now();
      if (!prev || !isSnapshotFresh(prev.at)) {
        momentState.set(gid, { sA, sH, state: g.state, lead, runTeam: -1, runPts: 0, at: nowMs });
        continue;
      }
      const dA = sA - prev.sA, dH = sH - prev.sH;
      let runTeam = prev.runTeam, runPts = prev.runPts;
      if (dA > 0 && dH === 0) { runPts = (runTeam === 0 ? runPts + dA : dA); runTeam = 0; }
      else if (dH > 0 && dA === 0) { runPts = (runTeam === 1 ? runPts + dH : dH); runTeam = 1; }
      else if (dA > 0 && dH > 0) { runTeam = -1; runPts = 0; }

      const isSpoiler = !!(window.__jellybean && window.__jellybean.isSpoilerHidden && window.__jellybean.isSpoilerHidden(sp, g.state, gid));
      if (!isSpoiler) {
        if (prev.state === 'in' && g.state === 'post') {
          const win = sH >= sA ? H : A;
          triggerMomentVisual(gid, '🏁 FINAL · ' + win.name + ' WINS', safeTeamAccent(win));
        } else if (g.state === 'in' && (dA > 0 || dH > 0)) {
          const scT = dA >= dH ? A : H;
          const scD = Math.max(dA, dH);
          const leadChanged = lead >= 0 && prev.lead >= 0 && lead !== prev.lead;
          const lbl = leadChanged ? ('⚡ LEAD CHANGE · ' + scT.name) : (scT.name + ' +' + scD);
          triggerMomentVisual(gid, lbl, safeTeamAccent(scT));
        }
      }
      momentState.set(gid, { sA, sH, state: g.state, lead, runTeam, runPts, at: nowMs });
    }
  }

  // -------------------------------------------------------------------------
  // E. PERSONALIZATION ENGINE (Catch-up, Per-Team Alerts, Learning, Suggestions,
  //    Sport View Memory, Usual Times, Quieter Alerts)
  // -------------------------------------------------------------------------
  function isPinned(ab, sp) {
    try {
      const arr = (typeof favs !== 'undefined' && favs && Array.isArray(favs[sp])) ? favs[sp] : [];
      return arr.includes(String(ab || '').toUpperCase());
    } catch { return false; }
  }
  function getTeamAlertLevel(sp, ab) {
    const k = String(sp || '').toLowerCase() + ':' + String(ab || '').toUpperCase();
    const v = pers.teamAlerts && pers.teamAlerts[k];
    return (v === 'every' || v === 'quiet') ? v : 'big';
  }
  function setTeamAlertLevel(sp, ab, lvl) {
    const k = String(sp || '').toLowerCase() + ':' + String(ab || '').toUpperCase();
    pers.teamAlerts = Object.assign({}, pers.teamAlerts, { [k]: (lvl === 'every' || lvl === 'quiet') ? lvl : 'big' });
    savePers();
  }

  // 1. Per-team alert gate + Quieter Alerts gate (Per-team Every score ALWAYS overrides quietKinds!)
  function allowAlert(item) {
    if (!item) return true;
    const sp = item.sp || (typeof sport === 'string' ? sport : '');
    const teams = Array.isArray(item.teams) ? item.teams : [];
    const levels = teams.filter(ab => isPinned(ab, sp)).map(ab => getTeamAlertLevel(sp, ab));
    if (levels.length && levels.every(l => l === 'quiet')) return false;
    if (levels.includes('every') || item.everyScore) return true; // Per-team Every score wins over Quieter Alerts!
    if (item.kind && pers.quietKinds && pers.quietKinds[item.kind]) return false;
    return true;
  }

  // Handle pinned team score change for Every score (with anti-flood cap & NBA run/lead-change rule) + Quiet
  function handlePinnedScore(it, scoredTeam, delta, tookLead, scInfo) {
    const sp = it.sp, ab = String(scoredTeam.name || '').toUpperCase();
    const lvl = getTeamAlertLevel(sp, ab);
    if (lvl === 'quiet') return { muteToast: true };
    if (lvl !== 'every') return { muteToast: false };

    const cdKey = sp + ':' + ab;
    const now = Date.now();
    const lastAt = everyScoreCooldown.get(cdKey) || 0;
    const ms = momentState.get(it.gid);
    const runPts = ms ? ms.runPts : delta;

    // NBA special rule: alert on runs (>=8 pts) and lead changes instead of every single basket
    if (sp === 'nba' && !tookLead && runPts < 8) {
      return { muteToast: false };
    }
    if (now - lastAt < EVERY_SCORE_COOLDOWN_MS && !tookLead) {
      return { muteToast: false };
    }
    everyScoreCooldown.set(cdKey, now);
    if (typeof window.pushScoreboardAlert === 'function') {
      const [A, H] = it.g.teams;
      const badge = sp === 'nba'
        ? (tookLead ? '⚡ LEAD' : ('🔥 ' + runPts + '-0 RUN'))
        : (tookLead ? '⚡ LEAD' : ('★ +' + delta));
      window.pushScoreboardAlert({
        id: it.g.id,
        sp,
        teams: [A.name, H.name],
        everyScore: true,
        allowRepeat: true,
        tag: it.gid + ':es:' + Math.floor(now / 15000),
        kind: 'score',
        badge,
        title: A.name + ' ' + scInfo.sA + ' – ' + scInfo.sH + ' ' + H.name,
        sub: it.g.detail || (ab + ' scored'),
      });
    }
    return { muteToast: false };
  }

  // 2. Learning helpers (14-day decay, capped boost, never outranks pinned)
  function teamWeight(sp, ab) {
    if (!pers.learningEnabled) return 0;
    const k = String(sp || '').toLowerCase() + ':' + String(ab || '').toUpperCase();
    return decayedWeight(learn.teams[k], Date.now());
  }
  function gameBoost(g, sp) {
    if (!pers.learningEnabled || !g || !Array.isArray(g.teams)) return 0;
    const w = Math.max(teamWeight(sp, g.teams[0]?.name), teamWeight(sp, g.teams[1]?.name));
    return Math.min(1, w / 8); // Gently capped at 1.0
  }
  function topWatchedUnpinnedTeams(limit) {
    if (!pers.learningEnabled) return [];
    const now = Date.now();
    return Object.entries(learn.teams || {})
      .map(([k, v]) => {
        const [sp, ab] = k.split(':');
        return { k, sp, ab, w: decayedWeight(v, now) };
      })
      .filter(x => x.sp && x.ab && x.w >= 1.2 && !isPinned(x.ab, x.sp))
      .sort((a, b) => b.w - a.w)
      .slice(0, limit || 2);
  }

  // 3. Single-Suggestion Slot (#kl-suggest-bar — max ONE suggestion visible at a time!)
  function renderSuggestionBar() {
    let bar = document.getElementById('kl-suggest-bar');
    if (!activeSuggestion || !pers.learningEnabled) {
      if (bar) bar.hidden = true;
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'kl-suggest-bar';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Board suggestion');
      const mb = document.getElementById('kl-media-bar');
      const list = document.getElementById('list');
      if (mb && mb.parentNode) mb.after(bar);
      else if (list && list.parentNode) list.parentNode.insertBefore(bar, list);
      bar.addEventListener('click', e => {
        const yes = e.target.closest && e.target.closest('[data-kl-sug-yes]');
        const no = e.target.closest && e.target.closest('[data-kl-sug-no]');
        if (!yes && !no) return;
        const cur = activeSuggestion;
        activeSuggestion = null;
        bar.hidden = true;
        if (!cur) return;
        if (cur.type === 'pin') {
          if (yes) {
            const set = new Set((typeof favs !== 'undefined' && favs[cur.sp]) || []);
            set.add(cur.ab);
            if (typeof favs !== 'undefined') { favs[cur.sp] = [...set]; try { save('scoreboardFavorites', favs); } catch {} }
            try { if (typeof render === 'function') render(true); } catch {}
          } else {
            learn.declinedPins[cur.key] = true;
            saveLearn();
          }
        } else if (cur.type === 'quiet') {
          learn.askedQuiet[cur.kind] = true;
          saveLearn();
          if (yes) {
            pers.quietKinds = Object.assign({}, pers.quietKinds, { [cur.kind]: true });
            savePers();
          }
        }
      });
    }
    bar.hidden = false;
    bar.innerHTML = '<span>' + esc(activeSuggestion.text) + '</span>'
      + '<span class="kl-sug-acts">'
      + '<button type="button" class="kl-sug-yes" data-kl-sug-yes>' + esc(activeSuggestion.yesLabel) + '</button>'
      + '<button type="button" class="kl-sug-no" data-kl-sug-no>' + esc(activeSuggestion.noLabel) + '</button>'
      + '</span>';
  }

  function maybeQueuePinSuggestion(sp, ab) {
    if (!pers.learningEnabled || activeSuggestion) return;
    if (!sp || !ab || isPinned(ab, sp)) return;
    const key = sp + ':' + ab;
    if (learn.declinedPins && learn.declinedPins[key]) return;
    if (decayedWeight(learn.teams[key], Date.now()) >= 2.75) {
      activeSuggestion = {
        type: 'pin',
        key,
        sp,
        ab,
        text: 'You check ' + ab + ' (' + sp.toUpperCase() + ') often — pin them to your board?',
        yesLabel: '★ Pin ' + ab,
        noLabel: 'No thanks',
      };
      renderSuggestionBar();
    }
  }

  function noteTeamOpen(sp, ab) {
    if (!pers.learningEnabled || !sp || !ab) return;
    const k = String(sp).toLowerCase() + ':' + String(ab).toUpperCase();
    bumpWeight(learn.teams, k, 1);
    saveLearn();
    maybeQueuePinSuggestion(String(sp).toLowerCase(), String(ab).toUpperCase());
  }

  function noteGameOpen(g, sp) {
    if (!pers.learningEnabled || !g || !Array.isArray(g.teams)) return;
    const sk = String(sp || (typeof sport === 'string' ? sport : '')).toLowerCase();
    for (const t of g.teams) {
      if (t && t.name) {
        const ab = String(t.name).toUpperCase();
        bumpWeight(learn.teams, sk + ':' + ab, 0.75);
      }
    }
    saveLearn();
    for (const t of g.teams) {
      if (t && t.name) maybeQueuePinSuggestion(sk, String(t.name).toUpperCase());
    }
  }

  function noteSportOpen(sp) {
    if (!pers.learningEnabled || !sp || !SPORTS[sp]) return;
    const b = currentTimeBucket();
    if (!learn.timeSports[b]) learn.timeSports[b] = {};
    bumpWeight(learn.timeSports[b], sp, 1);
    saveLearn();
  }

  function noteAlertDismiss(kind) {
    if (!pers.learningEnabled || !kind) return;
    const w = bumpWeight(learn.dismissKinds, kind, 1);
    saveLearn();
    if (w >= 2.75 && !activeSuggestion && !(learn.askedQuiet && learn.askedQuiet[kind]) && !(pers.quietKinds && pers.quietKinds[kind])) {
      const labelMap = { crunch: 'Crunch Time', gametime: 'Gametime', final: 'Final Score', score: 'Score' };
      const lbl = labelMap[kind] || kind;
      activeSuggestion = {
        type: 'quiet',
        kind,
        text: 'You’ve dismissed several ' + lbl + ' alerts — turn them down? (Every-score teams stay on)',
        yesLabel: 'Turn down',
        noLabel: 'Keep',
      };
      renderSuggestionBar();
    }
  }

  // 4. Per-Sport Filter Memory & Detail Tab Memory
  function saveSportFilter(sp, flt) {
    if (!sp || !flt) return;
    pers.sportFilters = Object.assign({}, pers.sportFilters, { [sp]: flt });
    savePers();
  }
  function restoreSportFilter(sp) {
    const saved = pers.sportFilters && pers.sportFilters[sp];
    if (!saved || !FILTERS[saved]) return '';
    if (saved === 'live') restoredLiveSports.add(sp);
    else restoredLiveSports.delete(sp);
    return saved;
  }
  function consumeRestoredLiveFallback(sp) {
    if (!restoredLiveSports.has(sp)) return false;
    restoredLiveSports.delete(sp);
    return true;
  }
  function saveDetailTab(tabName) {
    if (!tabName) return;
    pers.lastDetailTab = String(tabName);
    savePers();
  }
  function getDetailTab() { return pers.lastDetailTab || ''; }

  // 5. Learn Usual Times (ONLY when Startup Mode === 'defaultSport')
  function applyUsualTimeSport() {
    if (!pers.learningEnabled) return false;
    const b = currentTimeBucket();
    const map = learn.timeSports && learn.timeSports[b];
    if (!map) return false;
    const now = Date.now();
    const ranked = Object.entries(map)
      .map(([sp, v]) => ({ sp, w: decayedWeight(v, now) }))
      .filter(x => SPORTS[x.sp] && x.w >= 2)
      .sort((a, b2) => b2.w - a.w);
    if (!ranked.length) return false;
    const best = ranked[0].sp;
    if (typeof sport === 'string' && best !== sport) {
      const btn = document.querySelector('#sports button[data-sports="' + CSS.escape(best) + '"]');
      if (btn) { btn.click(); return true; }
    }
    return false;
  }

  // 6. Catch-Up Line (10+ min away, pinned + <=2 watched unpinned teams, Spoiler-Shield safe)
  function saveScoreSnapshot(allItems) {
    try {
      const snap = { ts: Date.now(), games: {} };
      for (const it of allItems) {
        const [A, H] = it.g.teams;
        snap.games[it.gid] = {
          sp: it.sp,
          state: it.g.state,
          a: A.name, h: H.name,
          sA: parseFloat(A.score) || 0,
          sH: parseFloat(H.score) || 0,
        };
      }
      localStorage.setItem(SNAP_KEY, JSON.stringify(snap));
    } catch {}
  }

  function isSportSpoilerProtected(sp) {
    try {
      const jp = window.__jbPrefs && window.__jbPrefs.get ? window.__jbPrefs.get() : null;
      if (!jp) return false;
      return !!(jp.spoilerGlobal || (jp.spoilerSports && jp.spoilerSports[sp]));
    } catch { return false; }
  }

  function buildCatchupFromSnapshot(allItems, awayMsOverride, snapOverride) {
    let snap = snapOverride || null;
    if (!snap) { try { snap = JSON.parse(localStorage.getItem(SNAP_KEY) || 'null'); } catch {} }
    if (!snap || !snap.games) return [];
    const elapsed = awayMsOverride != null ? awayMsOverride : (Date.now() - (snap.ts || 0));
    if (elapsed < AWAY_MS) return [];

    const watchedTop = new Set(topWatchedUnpinnedTeams(2).map(x => x.k));
    const out = [];
    for (const it of allItems) {
      if (isSportSpoilerProtected(it.sp)) continue;
      const prev = snap.games[it.gid];
      if (!prev) continue;
      const [A, H] = it.g.teams;
      const sA = parseFloat(A.score) || 0, sH = parseFloat(H.score) || 0;
      const changed = (sA !== prev.sA || sH !== prev.sH || it.g.state !== prev.state);
      if (!changed) continue;
      const pinA = isPinned(A.name, it.sp), pinH = isPinned(H.name, it.sp);
      const watchA = watchedTop.has(it.sp + ':' + String(A.name).toUpperCase());
      const watchH = watchedTop.has(it.sp + ':' + String(H.name).toUpperCase());
      if (!pinA && !pinH && !watchA && !watchH) continue;

      const prefix = (pinA || pinH) ? '★ ' : '';
      let txt = '';
      if (prev.state !== 'post' && it.g.state === 'post') {
        txt = prefix + A.name + ' ' + sA + '–' + sH + ' ' + H.name + ' Final';
      } else {
        const prevLead = prev.sA > prev.sH ? 0 : (prev.sH > prev.sA ? 1 : -1);
        const curLead = sA > sH ? 0 : (sH > sA ? 1 : -1);
        if (curLead >= 0 && curLead !== prevLead) {
          const ldr = curLead === 0 ? A.name : H.name;
          txt = prefix + ldr + ' took lead ' + sA + '–' + sH;
        } else {
          txt = prefix + A.name + ' ' + sA + '–' + sH + ' ' + H.name;
        }
      }
      out.push({ sp: it.sp, gid: it.gid, text: txt, prio: (pinA || pinH) ? 0 : 1 });
    }
    out.sort((a, b) => a.prio - b.prio);
    return out.slice(0, 4);
  }

  function renderCatchupIntoPulse(allItems) {
    if (catchupDismissed || !catchupItems.length) return false;
    // Filter out any sport that was just put under Spoiler Shield
    const liveItems = catchupItems.filter(x => !isSportSpoilerProtected(x.sp));
    if (!liveItems.length) return false;
    const list = document.getElementById('list');
    if (!list || !list.parentNode) return false;
    let bar = document.getElementById('jb-slate-pulse');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'jb-slate-pulse';
      bar.setAttribute('role', 'region');
      list.parentNode.insertBefore(bar, list);
    }
    bar.hidden = false;
    bar.classList.add('is-catchup');
    const htmlStr = '<span class="jb-sp-kicker"><i></i>CATCH-UP</span>'
      + '<div class="jb-sp-track">'
      + liveItems.map(x => '<button type="button" class="jb-sp-item is-pin" data-kl-cu-sp="' + esc(x.sp) + '" data-kl-cu-gid="' + esc(x.gid) + '">' + esc(x.text) + '</button>').join('')
      + '</div>'
      + '<button type="button" class="jb-sp-x" data-kl-cu-dismiss aria-label="Dismiss Catch-up">✕</button>';
    if (bar.dataset.h !== htmlStr) {
      bar.innerHTML = htmlStr;
      bar.dataset.h = htmlStr;
    }
    return true;
  }

  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    if (t.closest('[data-kl-cu-dismiss]')) {
      e.preventDefault();
      e.stopPropagation();
      catchupDismissed = true;
      catchupItems = [];
      const bar = document.getElementById('jb-slate-pulse');
      if (bar) { bar.classList.remove('is-catchup'); bar.dataset.h = ''; }
      try { if (typeof render === 'function') render(true); } catch {}
      return;
    }
    const jump = t.closest('[data-kl-cu-gid]');
    if (jump) {
      e.preventDefault();
      e.stopPropagation();
      const targetSp = jump.dataset.klCuSp, targetGid = jump.dataset.klCuGid;
      catchupDismissed = true;
      catchupItems = [];
      const bar = document.getElementById('jb-slate-pulse');
      if (bar) { bar.classList.remove('is-catchup'); bar.dataset.h = ''; }
      const scrollCard = () => {
        const el = document.querySelector('#list article.game[data-gid="' + CSS.escape(targetGid) + '"]');
        if (el) {
          el.scrollIntoView({ behavior: document.documentElement.dataset.motion === 'off' ? 'auto' : 'smooth', block: 'center' });
          el.classList.remove('jb-jump-flash'); void el.offsetWidth; el.classList.add('jb-jump-flash');
        }
      };
      if (targetSp && typeof sport === 'string' && targetSp !== sport) {
        document.querySelector('#sports button[data-sports="' + CSS.escape(targetSp) + '"]')?.click();
        setTimeout(scrollCard, 240);
      } else scrollCard();
    }
  }, true);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      hiddenSince = Date.now();
      saveScoreSnapshot(collectAllKnownGames());
      return;
    }
    const away = hiddenSince ? (Date.now() - hiddenSince) : (Date.now() - lastActiveTs);
    hiddenSince = 0;
    lastActiveTs = Date.now();
    if (away >= AWAY_MS) {
      let preSnap = null;
      try { preSnap = JSON.parse(localStorage.getItem(SNAP_KEY) || 'null'); } catch {}
      const items = buildCatchupFromSnapshot(collectAllKnownGames(), away, preSnap);
      if (items.length) {
        catchupItems = items;
        catchupDismissed = false;
        pendingCatchupSnap = null;
        renderCatchupIntoPulse(collectAllKnownGames());
      } else if (preSnap && preSnap.games) {
        // Preserve pre-return snapshot for 15s while the first fresh poll lands after returning
        pendingCatchupSnap = preSnap;
        pendingCatchupAwayMs = away;
        pendingCatchupUntil = Date.now() + 15000;
      }
    }
  });

  // -------------------------------------------------------------------------
  // F. SETTINGS UI INJECTION (Card Content Toggles, Per-Team Alerts, Learning Controls)
  // -------------------------------------------------------------------------
  function resetLearnedData() {
    // Strictly clears ONLY learned data — NEVER touches pinned teams, card toggles, or per-team alert levels!
    learn = JSON.parse(JSON.stringify(DEFAULT_LEARN));
    saveLearn();
    activeSuggestion = null;
    renderSuggestionBar();
    injectKeyLimeSettings();
    try { if (typeof render === 'function') render(true); } catch {}
  }

  function injectKeyLimeSettings() {
    const sm = document.getElementById('settings-modal');
    const body = sm && sm.querySelector('.sm-body');
    if (!body) return;
    let sec = body.querySelector('#kl-personal-sec');
    if (!sec) {
      sec = document.createElement('div');
      sec.id = 'kl-personal-sec';
      sec.className = 'sm-sec';
      const jbSec = body.querySelector('#jb-prefs-sec');
      if (jbSec) jbSec.after(sec);
      else body.appendChild(sec);
    }

    const sw = (k, on) => '<label class="sb-switch"><input type="checkbox" data-kl-pers-bool="' + k + '"' + (on ? ' checked' : '') + '><span class="sb-track"><span class="sb-thumb"></span></span></label>';

    // Per-team alerts rows for every pinned team
    const pinnedTeams = [];
    const teamSports = ['nfl', 'cfb', 'nba', 'nhl', 'mlb'];
    for (const sp of teamSports) {
      const arr = (typeof favs !== 'undefined' && favs && Array.isArray(favs[sp])) ? favs[sp] : [];
      for (const ab of arr) pinnedTeams.push({ sp, ab });
    }
    const taHTML = pinnedTeams.length
      ? '<div class="kl-team-alert-list">' + pinnedTeams.map(({ sp, ab }) => {
          const cur = getTeamAlertLevel(sp, ab);
          const btn = (v, l) => '<button type="button" class="' + (cur === v ? 'on' : '') + '" data-kl-ta-sp="' + sp + '" data-kl-ta-ab="' + esc(ab) + '" data-kl-ta-lvl="' + v + '">' + l + '</button>';
          return '<div class="kl-ta-row"><span class="kl-ta-name">★ ' + esc(sp.toUpperCase() + ' · ' + ab) + '</span>'
            + '<div class="kl-ta-segs">' + btn('every', 'Every score') + btn('big', 'Big moments') + btn('quiet', 'Quiet') + '</div></div>';
        }).join('') + '</div>'
      : '<div style="font-size:.72rem;color:#CBD5E1;margin-top:4px">Pin teams above to choose Every score, Big moments, or Quiet alerts per team.</div>';

    // Transparent summary of what the board has learned (decayed over ~2 weeks)
    const now = Date.now();
    const learnedTeams = Object.entries(learn.teams || {})
      .map(([k, v]) => ({ k, w: decayedWeight(v, now) }))
      .filter(x => x.w >= 0.6)
      .sort((a, b) => b.w - a.w)
      .slice(0, 6);
    const learnedTimes = [];
    for (const [bucket, map] of Object.entries(learn.timeSports || {})) {
      const best = Object.entries(map || {}).map(([sp, v]) => ({ sp, w: decayedWeight(v, now) })).filter(x => x.w >= 1.2).sort((a, b) => b.w - a.w)[0];
      if (best) learnedTimes.push(bucket + ': ' + best.sp.toUpperCase());
    }
    const learnedHTML = (learnedTeams.length || learnedTimes.length)
      ? '<div class="kl-learned-box"><div><b>What the board learned</b> (fades over ~2 weeks):</div><div class="kl-learned-chips">'
        + learnedTeams.map(x => '<span class="kl-learned-chip">' + esc(x.k.toUpperCase().replace(':', ' · ')) + '</span>').join('')
        + learnedTimes.map(t => '<span class="kl-learned-chip">🕒 ' + esc(t) + '</span>').join('')
        + '</div></div>'
      : '<div class="kl-learned-box">Nothing learned yet — open games or switch sports and your habits will appear here.</div>';

    sec.innerHTML = '<div class="sm-sec-t">Card Content, Alerts &amp; Learning</div>'
      + '<div class="sm-row"><div class="sm-lbl">Betting Lines<small>Spread, Total O/U, &amp; Moneyline across board &amp; Jumbotron</small></div>' + sw('showOdds', pers.showOdds !== false) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Weather &amp; Field FX<small>Weather badges &amp; outdoor snow/rain/dusk progression</small></div>' + sw('showWeather', pers.showWeather !== false) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Play-by-Play &amp; Live Trackers<small>Drive bar, last play &amp; live trackers (logos/scores/clock always stay)</small></div>' + sw('showPbp', pers.showPbp !== false) + '</div>'
      + '<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(255,255,255,.10)">'
      +   '<div class="sm-lbl jb-tp-hdr"><span>Per-Team Alerts</span><small>NBA Every score alerts on runs &amp; lead changes · Quiet mutes without unpinning</small></div>'
      +   taHTML
      + '</div>'
      + '<div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.10)">'
      +   '<div class="sm-row"><div class="sm-lbl">Board Learning<small>On-device ordering boost, pin suggestions &amp; usual-time sport</small></div>' + sw('learningEnabled', pers.learningEnabled !== false) + '</div>'
      +   learnedHTML
      +   '<div style="margin-top:7px;display:flex;justify-content:flex-end"><button type="button" class="kl-reset-learn" data-kl-reset-learn>Reset Learned Data</button></div>'
      + '</div>';
  }

  document.addEventListener('change', e => {
    const t = e.target;
    if (t && t.dataset && t.dataset.klPersBool) {
      pers[t.dataset.klPersBool] = !!t.checked;
      savePers();
      applyCardToggles();
      if (t.dataset.klPersBool === 'learningEnabled' && !pers.learningEnabled) {
        activeSuggestion = null;
        renderSuggestionBar();
      }
      injectKeyLimeSettings();
      try { if (typeof render === 'function') render(true); } catch {}
    }
  });

  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const ta = t.closest('[data-kl-ta-lvl]');
    if (ta) {
      e.preventDefault();
      setTeamAlertLevel(ta.dataset.klTaSp, ta.dataset.klTaAb, ta.dataset.klTaLvl);
      injectKeyLimeSettings();
      return;
    }
    if (t.closest('[data-kl-reset-learn]')) {
      e.preventDefault();
      resetLearnedData();
    }
  }, true);

  function observeSettingsForKL() {
    const sm = document.getElementById('settings-modal');
    if (!sm) return;
    new MutationObserver(() => {
      if (sm.querySelector('.sm-body') && !sm.querySelector('#kl-personal-sec')) injectKeyLimeSettings();
    }).observe(sm, { childList: true, subtree: true });
    const sbtn = document.getElementById('settings-btn');
    if (sbtn) sbtn.addEventListener('click', () => setTimeout(injectKeyLimeSettings, 20));
  }

  function onPostRenderR4() {
    rebalanceListRows();
    const all = collectAllKnownGames();
    detectScoreMoments(all);
    if (pendingCatchupSnap) {
      if (Date.now() <= pendingCatchupUntil) {
        const items = buildCatchupFromSnapshot(all, pendingCatchupAwayMs, pendingCatchupSnap);
        if (items.length) {
          catchupItems = items;
          catchupDismissed = false;
          pendingCatchupSnap = null;
          renderCatchupIntoPulse(all);
          return;
        }
        return; // keep waiting for fresh poll without overwriting pre-return snapshot
      }
      pendingCatchupSnap = null;
    }
    if (!document.hidden && !catchupItems.length) {
      saveScoreSnapshot(all);
    }
  }

  if (typeof registerPostRenderHook === 'function') registerPostRenderHook(onPostRenderR4);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { observeSettingsForKL(); onPostRenderR4(); }, { once: true });
  } else {
    observeSettingsForKL();
    onPostRenderR4();
  }

  const personalApi = {
    getPrefs: () => Object.assign({}, pers),
    getLearned: () => JSON.parse(JSON.stringify(learn)),
    setCardToggles: patch => { Object.assign(pers, patch); savePers(); applyCardToggles(); },
    getTeamAlertLevel,
    setTeamAlertLevel,
    allowAlert,
    handlePinnedScore,
    gameBoost,
    noteTeamOpen,
    noteGameOpen,
    noteSportOpen,
    noteAlertDismiss,
    saveSportFilter,
    restoreSportFilter,
    consumeRestoredLiveFallback,
    saveDetailTab,
    getDetailTab,
    applyUsualTimeSport,
    renderCatchupIntoPulse,
    resetLearnedData,
    rebalanceListRows,
    triggerMomentVisual,
    
  };
  window.__klPersonal = personalApi;
  if (typeof registerFeature === 'function') registerFeature('keyLimePersonalization', personalApi);
})();
