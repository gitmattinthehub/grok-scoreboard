'use strict';
// LK-SPLIT v2.12.0: js/ui/jellybean.js (tidy-utility, jellybean)

// === tidy-utility ===
(function tidyUtilityBar() {
  function ensureHost(body) {
    let host = body.querySelector('#sm-quick-look');
    if (host) return host;
    host = document.createElement('div');
    host.id = 'sm-quick-look';
    host.className = 'sm-sec';
    host.innerHTML = '<div class="sm-sec-t">Quick Look</div><div class="sm-quick-row">'
      + '<div class="sm-quick-item" data-slot="density"><span>Density</span></div>'
      + '<div class="sm-quick-item" data-slot="theme"><span>Theme</span></div>'
      + '</div>';
    body.insertBefore(host, body.firstChild);
    return host;
  }
  function place() {
    function parkLoose() {
    const tools = document.querySelector('.hdr-tools');
    let park = document.getElementById('r3-tool-park');
    if (!park) {
      park = document.createElement('div');
      park.id = 'r3-tool-park';
      park.hidden = true;
      document.body.appendChild(park);
    }
    for (const id of ['compact-toggle', 'v3-theme-btn']) {
      const el = document.getElementById(id);
      if (el && tools && tools.contains(el)) park.appendChild(el);
    }
  }
  parkLoose();
  const sm = document.getElementById('settings-modal');
    const body = sm && sm.querySelector('.sm-body');
    if (!body) return;
    const host = ensureHost(body);
    const dens = host.querySelector('[data-slot="density"]');
    const th = host.querySelector('[data-slot="theme"]');
    const compact = document.getElementById('compact-toggle');
    const theme = document.getElementById('v3-theme-btn');
    if (compact && dens && compact.parentElement !== dens) dens.appendChild(compact);
    if (theme && th && theme.parentElement !== th) th.appendChild(theme);
  }
  function parkLoose() {
    const tools = document.querySelector('.hdr-tools');
    let park = document.getElementById('r3-tool-park');
    if (!park) {
      park = document.createElement('div');
      park.id = 'r3-tool-park';
      park.hidden = true;
      document.body.appendChild(park);
    }
    for (const id of ['compact-toggle', 'v3-theme-btn']) {
      const el = document.getElementById(id);
      if (el && tools && tools.contains(el)) park.appendChild(el);
    }
  }
  parkLoose();
  const sm = document.getElementById('settings-modal');
  if (sm) new MutationObserver(() => place()).observe(sm, { childList: true, subtree: true });
  const sbtn = document.getElementById('settings-btn');
  if (sbtn) sbtn.addEventListener('click', () => { place(); setTimeout(place, 0); });
  // Theme button is injected after boot; catch late insertion without leaving it in the header.
  const tools = document.querySelector('.hdr-tools');
  if (tools) new MutationObserver(() => {
    const theme = document.getElementById('v3-theme-btn');
    if (theme && tools.contains(theme)) {
      const body = document.querySelector('#settings-modal .sm-body');
      if (body) place();
      else {
        let park = document.getElementById('r3-tool-park');
        if (!park) {
          park = document.createElement('div');
          park.id = 'r3-tool-park';
          park.hidden = true;
          document.body.appendChild(park);
        }
        park.appendChild(theme);
      }
    }
    const compact = document.getElementById('compact-toggle');
    if (compact && tools.contains(compact) && document.querySelector('#settings-modal .sm-body')) place();
  }).observe(tools, { childList: true });
})();

// === jellybean ===
(function initJellybean() {
  if (!FEATURES || !FEATURES.jellybean) return;

  const PREFS_KEY = 'sb-jellybean-prefs-v1';
  const PULSE_DISMISS_KEY = 'sb-pulse-dismissed-v1';
  const TEAM_SPORTS = ['nfl', 'nba', 'nhl', 'mlb', 'cfb'];
  const SPOILER_SPORTS = ['nfl', 'cfb', 'nba', 'nhl', 'mlb', 'ufc', 'boxing'];

  const DEFAULT_PREFS = {
    startupMode: 'defaultSport', // 'defaultSport' | 'myNight' | 'jumbotron'
    autoFloat: true,
    motionDial: 'full',          // 'full' | 'subtle' | 'off'
    spoilerGlobal: false,
    spoilerSports: {},           // { nfl: true, nba: false, ... }
  };

  // Curated popular teams per sport for Quick Team Picker (augmented live with any teams in loaded slates)
  const POPULAR_TEAMS = {
    nfl: ['KC','BUF','PHI','DET','BAL','SF','DAL','GB','CIN','MIN','PIT','LV','NYJ','NYG','MIA','CAR','LAR','SEA','HOU','DEN','WAS','CHI'],
    nba: ['BOS','OKC','CLE','NYK','LAL','GSW','DEN','DAL','MIL','PHI','MIA','MIN','PHX','HOU','MEM','BKN','WAS','SAS','IND','ORL','LAC','ATL'],
    nhl: ['WPG','WSH','CAR','FLA','EDM','DAL','TOR','VGK','NYR','NJD','COL','MIN','TBL','BOS','LAK','VAN','DET','PIT','CHI','MTL','PHI','NYI'],
    mlb: ['LAD','NYY','PHI','BAL','SD','HOU','ATL','NYM','CLE','MIL','KC','DET','TEX','BOS','CHC','SEA','SF','ARI','MIN','TOR'],
    cfb: ['ORE','UGA','TEX','OSU','PSU','ND','TENN','ALA','IND','BOIS','SMU','ASU','CLEM','MIAMI','SC','OM','LSU','MICH','USC'],
  };

  // Safe luminous accents for dark/black primary team colors (PIT, LV, BKN, etc.)
  const DARK_TEAM_ACCENTS = {
    PIT: '#FFB612', LV: '#C0C6CC', BKN: '#E2E8F0', JAX: '#D7A22A',
    NO: '#D3BC8D', BAL: '#9E7C0C', CAR: '#0085CA', CIN: '#FB4F14',
    PHI: '#00A896', NYJ: '#12A860', CHI: '#C83803', ATL: '#E03A3E',
    SAS: '#C4CED4', LAK: '#FDB927', MIA: '#F9A01B', BOS: '#22C55E',
    LAK_NHL: '#A2AAAD', ANA: '#F47A38', SJS: '#008EA0',
  };

  let prefs = loadPrefs();
  let pulseDismissed = false;
  try { pulseDismissed = sessionStorage.getItem(PULSE_DISMISS_KEY) === '1'; } catch {}

  let myNightActive = false;
  let pickerSport = (typeof sport === 'string' && POPULAR_TEAMS[sport]) ? sport : 'nfl';
  const revealedFinals = new Set(); // gid -> revealed for current session
  const deficitMem = new Map();     // gid -> { maxDefA, maxDefH }
  const pinScoreMem = new Map();    // gid -> { a, h, lead }
  let pinToastTimer = 0;
  let breakCdTimer = 0;
  let startupDone = false;

  function loadPrefs() {
    try {
      const raw = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return Object.assign({}, DEFAULT_PREFS, raw && typeof raw === 'object' ? raw : {}, {
        spoilerSports: Object.assign({}, raw && raw.spoilerSports && typeof raw.spoilerSports === 'object' ? raw.spoilerSports : {}),
      });
    } catch { return Object.assign({}, DEFAULT_PREFS, { spoilerSports: {} }); }
  }

  function savePrefs(patch) {
    prefs = Object.assign({}, prefs, patch || {});
    if (patch && patch.spoilerSports) {
      prefs.spoilerSports = Object.assign({}, prefs.spoilerSports, patch.spoilerSports);
    }
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch {}
    applyMotionDial();
    return prefs;
  }

  function applyMotionDial() {
    const d = prefs.motionDial || 'full';
    document.documentElement.dataset.motion = d;
    if (d === 'off') {
      document.documentElement.dataset.rm = '1';
      document.documentElement.dataset.effects = 'off';
    } else if (d === 'subtle') {
      const st = typeof getSettings === 'function' ? getSettings() : {};
      if (!st.reducedMotion) delete document.documentElement.dataset.rm;
      document.documentElement.dataset.effects = 'subtle';
    } else {
      const st = typeof getSettings === 'function' ? getSettings() : {};
      if (!st.reducedMotion) delete document.documentElement.dataset.rm;
      document.documentElement.dataset.effects = st.effects || 'full';
    }
  }

  function safeHex(c, fb) {
    const s = String(c || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{6}$/i.test(s)) return '#' + s;
    if (/^[0-9a-f]{3}$/i.test(s)) return '#' + s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    return fb || '#38bdf8';
  }

  function relLum(hex) {
    const h = safeHex(hex, '#000000').slice(1);
    const ch = v => {
      const c = parseInt(v, 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(h.slice(0, 2)) + 0.7152 * ch(h.slice(2, 4)) + 0.0722 * ch(h.slice(4, 6));
  }

  function lightenHex(hex, amt) {
    const h = safeHex(hex, '#38bdf8').slice(1);
    const mix = i => Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) + (255 - parseInt(h.slice(i, i + 2), 16)) * amt));
    return '#' + [0, 2, 4].map(i => mix(i).toString(16).padStart(2, '0')).join('');
  }

  // Safe luminous team color (automatically lifts dark teams like PIT / LV / BKN for 75" TV readability)
  function safeAmbientColor(team) {
    if (!team) return '#38bdf8';
    const abbr = String(team.name || team.abbr || '').toUpperCase();
    const raw = safeHex(team.color, '');
    if (raw && relLum(raw) >= 0.14) return raw;
    if (DARK_TEAM_ACCENTS[abbr]) return DARK_TEAM_ACCENTS[abbr];
    const alt = safeHex(team.alt || team.altColor, '');
    if (alt && relLum(alt) >= 0.16) return alt;
    return raw ? lightenHex(raw, 0.48) : '#38bdf8';
  }

  // Sport-aware favorite check (zero CAR NFL vs NHL collision!)
  function isTeamPinned(abbr, sp) {
    try {
      const s = sp || (typeof sport === 'string' ? sport : '');
      const list = (typeof favs !== 'undefined' && favs && Array.isArray(favs[s])) ? favs[s] : [];
      return list.includes(abbr);
    } catch { return false; }
  }

  function togglePinnedTeam(abbr, sp) {
    if (!abbr || !sp || typeof favs === 'undefined') return false;
    if (!Array.isArray(favs[sp])) favs[sp] = [];
    const idx = favs[sp].indexOf(abbr);
    if (idx >= 0) favs[sp].splice(idx, 1);
    else favs[sp].push(abbr);
    try { save('scoreboardFavorites', favs); } catch {}
    try { render(true); } catch {}
    return idx < 0;
  }

  // Collect all games across active sport + SPORT_MEM + __allLivePool (ZERO API calls)
  function collectAllGames() {
    const map = new Map();
    const curSp = typeof sport === 'string' ? sport : 'nfl';
    const add = (g, sp) => {
      if (!g || !g.id || !Array.isArray(g.teams) || g.teams.length < 2) return;
      const s = g._laSport || sp || curSp;
      const gid = s + ':' + String(g.id);
      if (!map.has(gid)) map.set(gid, { g, sp: s, gid });
    };
    if (Array.isArray(typeof games !== 'undefined' ? games : null)) {
      for (const g of games) add(g, curSp);
    }
    if (window.__allLivePool && typeof window.__allLivePool.entries === 'function') {
      for (const [k, g] of window.__allLivePool.entries()) add(g, String(k).split(':')[0]);
    }
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const [sp, mem] of Object.entries(SPORT_MEM)) {
        if (mem && Array.isArray(mem.games)) for (const g of mem.games) add(g, sp);
      }
    }
    return [...map.values()];
  }

  function parseWinPct(recStr) {
    const m = /^(\d+)-(\d+)/.exec(String(recStr || '').trim());
    if (!m) return null;
    const w = +m[1], l = +m[2];
    if (w + l < 4) return null;
    return w / (w + l);
  }

  // Upset & Comeback Radar (cross-sport, period-linescore + poll-deficit aware)
  function computeRadar(g, sp) {
    if (!g || g.state !== 'in' || !Array.isArray(g.teams) || g.teams.length < 2) return null;
    sp = sp || g._laSport || (typeof sport === 'string' ? sport : '');
    if (sp === 'ufc' || sp === 'boxing') return null;
    const [A, H] = g.teams;
    const sA = parseFloat(A.score), sH = parseFloat(H.score);
    if (!Number.isFinite(sA) || !Number.isFinite(sH)) return null;

    const gid = sp + ':' + String(g.id);
    const p = +g.period || 0;
    const latePeriod = sp === 'nhl' ? p >= 2 : (sp === 'mlb' ? p >= 6 : p >= 3);

    // 1. Track peak deficit from live polls AND period-by-period cumulative linescores
    let dm = deficitMem.get(gid) || { maxDefA: 0, maxDefH: 0 };
    if (sH > sA) dm.maxDefA = Math.max(dm.maxDefA, sH - sA);
    if (sA > sH) dm.maxDefH = Math.max(dm.maxDefH, sA - sH);
    const pA = Array.isArray(A.periods) ? A.periods : [];
    const pH = Array.isArray(H.periods) ? H.periods : [];
    const nP = Math.min(pA.length, pH.length);
    if (nP >= 2) {
      let cA = 0, cH = 0;
      for (let i = 0; i < nP - 1; i++) {
        cA += parseFloat(pA[i]) || 0;
        cH += parseFloat(pH[i]) || 0;
        if (cH > cA) dm.maxDefA = Math.max(dm.maxDefA, cH - cA);
        if (cA > cH) dm.maxDefH = Math.max(dm.maxDefH, cA - cH);
      }
    }
    deficitMem.set(gid, dm);

    // 2. Underdog detection (existing pregame odds/ranks OR record gap >= .200; strictly cross-sport aware)
    let dog = -1;
    try {
      if (typeof upsetDogIndex === 'function') {
        const tagged = g._laSport === sp ? g : Object.assign({}, g, { _laSport: sp });
        dog = upsetDogIndex(tagged, sp);
      }
    } catch {}
    if (dog < 0) {
      const wpA = parseWinPct(A.record), wpH = parseWinPct(H.record);
      if (wpA != null && wpH != null && Math.abs(wpA - wpH) >= 0.20) {
        dog = wpA < wpH ? 0 : 1;
      }
    }
    const leadIdx = sA > sH ? 0 : (sH > sA ? 1 : -1);
    const upset = latePeriod && dog >= 0 && leadIdx === dog;

    // 3. Comeback detection (erased big deficit to tie or take the lead!)
    const cbNeed = sp === 'nba' ? 12 : ((sp === 'nfl' || sp === 'cfb') ? 10 : 3);
    const aCameBack = dm.maxDefA >= cbNeed && sA >= sH;
    const hCameBack = dm.maxDefH >= cbNeed && sH >= sA;
    const comeback = aCameBack || hCameBack;
    const cbTeam = aCameBack ? A : (hCameBack ? H : null);
    const cbDef = aCameBack ? dm.maxDefA : (hCameBack ? dm.maxDefH : 0);

    if (upset) {
      const uTm = g.teams[dog];
      return { upset: true, comeback, team: uTm, label: '🚨 UPSET BREWING', short: 'UPSET · ' + uTm.name };
    }
    if (comeback && cbTeam) {
      return { upset: false, comeback: true, team: cbTeam, deficit: cbDef, label: '📈 ' + cbTeam.name + ' +' + cbDef + ' COMEBACK', short: 'COMEBACK · ' + cbTeam.name };
    }
    return null;
  }

  function isGameHot(g, sp) {
    if (!g || g.state !== 'in') return false;
    try {
      const tagged = g._laSport === sp ? g : Object.assign({}, g, { _laSport: sp });
      if (typeof isRedZoneGame === 'function' && isRedZoneGame(tagged)) return true;
      if (typeof isCrunchGame === 'function' && isCrunchGame(tagged, sp)) return true;
    } catch {}
    const a = parseFloat(g.teams?.[0]?.score), h = parseFloat(g.teams?.[1]?.score);
    if (!Number.isFinite(a) || !Number.isFinite(h)) return false;
    const m = Math.abs(a - h), p = +g.period || 0;
    if (sp === 'nfl' || sp === 'cfb') return (p >= 4 && m <= 8);
    if (sp === 'nba') return (p >= 4 && m <= 8);
    if (sp === 'nhl') return (p >= 3 && m <= 2);
    if (sp === 'mlb') return (p >= 8 && m <= 2);
    return false;
  }

  // 1-Line Dismissible Slate Pulse
  function renderSlatePulse(allItems) {
    let bar = document.getElementById('jb-slate-pulse');
    if (window.__klPersonal && typeof window.__klPersonal.renderCatchupIntoPulse === 'function') {
      if (window.__klPersonal.renderCatchupIntoPulse(allItems)) return;
    }
    if (pulseDismissed) {
      if (bar) bar.hidden = true;
      return;
    }
    const items = [];
    const seen = new Set();

    // Quick "My Night" toggle pill when user has pinned teams or live crunch games
    const hasPinned = Object.values(typeof favs !== 'undefined' ? favs : {}).some(arr => Array.isArray(arr) && arr.length > 0);
    if (hasPinned || allItems.some(it => it.g.state === 'in')) {
      items.push({
        cls: 'is-mynight',
        text: myNightActive ? '✓ My Night' : '✨ My Night',
        action: 'mynight',
      });
    }

    for (const it of allItems) {
      if (it.g.state !== 'in' || seen.has(it.gid)) continue;
      const [A, H] = it.g.teams;
      const pinA = isTeamPinned(A.name, it.sp), pinH = isTeamPinned(H.name, it.sp);
      const radar = computeRadar(it.g, it.sp);
      const hot = isGameHot(it.g, it.sp);
      const scStr = A.name + ' ' + (A.score ?? 0) + '–' + (H.score ?? 0) + ' ' + H.name;
      if (pinA || pinH) {
        seen.add(it.gid);
        items.push({ cls: 'is-pin', text: '★ ' + scStr + ' · ' + (it.g.detail || 'LIVE'), sp: it.sp, gid: it.gid, id: it.g.id });
      } else if (radar) {
        seen.add(it.gid);
        items.push({ cls: 'is-upset', text: (radar.upset ? '🚨 ' : '📈 ') + radar.short + ' (' + (A.score ?? 0) + '–' + (H.score ?? 0) + ')', sp: it.sp, gid: it.gid, id: it.g.id });
      } else if (hot) {
        seen.add(it.gid);
        items.push({ cls: 'is-hot', text: '🔥 ' + it.sp.toUpperCase() + ' · ' + scStr, sp: it.sp, gid: it.gid, id: it.g.id });
      }
      if (items.length >= 7) break;
    }

    if (items.length <= 1 && !allItems.some(it => it.g.state === 'in')) {
      if (bar) bar.hidden = true;
      return;
    }

    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'jb-slate-pulse';
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', 'Slate Pulse');
      const list = document.getElementById('list');
      if (list && list.parentNode) list.parentNode.insertBefore(bar, list);
      else return;
      bar.addEventListener('click', e => {
        const t = e.target && e.target.closest ? e.target : null;
        if (!t) return;
        if (t.closest('[data-jb-pulse-dismiss]')) {
          pulseDismissed = true;
          try { sessionStorage.setItem(PULSE_DISMISS_KEY, '1'); } catch {}
          bar.hidden = true;
          return;
        }
        const btn = t.closest('[data-jb-pulse-act]');
        if (!btn) return;
        const act = btn.dataset.jbPulseAct;
        if (act === 'mynight') {
          toggleMyNight(!myNightActive);
          return;
        }
        const targetSp = btn.dataset.jbSp;
        const targetGid = btn.dataset.jbGid;
        jumpToGame(targetSp, targetGid);
      });
    }

    bar.hidden = false;
    const htmlStr = '<span class="jb-sp-kicker"><i></i>PULSE</span>'
      + '<div class="jb-sp-track">'
      + items.map(x => '<button type="button" class="jb-sp-item ' + x.cls + '" data-jb-pulse-act="' + (x.action || 'jump') + '"'
          + (x.sp ? ' data-jb-sp="' + esc(x.sp) + '"' : '')
          + (x.gid ? ' data-jb-gid="' + esc(x.gid) + '"' : '') + '>' + esc(x.text) + '</button>').join('')
      + '</div>'
      + '<button type="button" class="jb-sp-x" data-jb-pulse-dismiss aria-label="Dismiss Slate Pulse" title="Dismiss for this session">✕</button>';
    if (bar.dataset.h !== htmlStr) {
      bar.innerHTML = htmlStr;
      bar.dataset.h = htmlStr;
    }
  }

  function jumpToGame(targetSp, targetGid) {
    myNightActive = false;
    const highlight = () => {
      const cardEl = document.querySelector('#list article.game[data-gid="' + CSS.escape(targetGid) + '"]');
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: prefs.motionDial === 'off' ? 'auto' : 'smooth', block: 'center' });
        cardEl.classList.remove('jb-jump-flash');
        void cardEl.offsetWidth;
        cardEl.classList.add('jb-jump-flash');
        setTimeout(() => cardEl.classList.remove('jb-jump-flash'), 1250);
      }
    };
    if (targetSp && typeof sport === 'string' && targetSp !== sport) {
      const spBtn = document.querySelector('#sports button[data-sports="' + CSS.escape(targetSp) + '"]');
      if (spBtn) spBtn.click();
      setTimeout(highlight, 220);
    } else {
      highlight();
    }
  }

  // My Night cross-sport view (★ pinned + crunch-time across all loaded sports)
  function toggleMyNight(on) {
    myNightActive = !!on;
    if (!myNightActive) {
      try { render(true); } catch {}
      return;
    }
    paintMyNight();
  }

  function paintMyNight() {
    const list = document.getElementById('list');
    if (!list || typeof card !== 'function') return;
    const all = collectAllGames();
    const picked = all.filter(it => {
      const [A, H] = it.g.teams;
      const pinned = isTeamPinned(A.name, it.sp) || isTeamPinned(H.name, it.sp);
      const hot = it.g.state === 'in' && (isGameHot(it.g, it.sp) || !!computeRadar(it.g, it.sp));
      return pinned || hot;
    });
    picked.sort((a, b) => {
      const la = a.g.state === 'in' ? 0 : (a.g.state === 'pre' ? 1 : 2);
      const lb = b.g.state === 'in' ? 0 : (b.g.state === 'pre' ? 1 : 2);
      if (la !== lb) return la - lb;
      return (a.g.date instanceof Date ? a.g.date.getTime() : 0) - (b.g.date instanceof Date ? b.g.date.getTime() : 0);
    });
    const hdr = '<div id="jb-mynight-bar"><div><strong>✨ My Night</strong><small>Your ★ pinned teams &amp; crunch-time games across every sport</small></div><button type="button" class="jb-mn-exit" data-jb-mn-exit>← Back to ' + esc(SPORTS[sport]?.label || 'Board') + '</button></div>';
    const body = picked.length
      ? picked.map(it => card(Object.assign({}, it.g, { _laSport: it.sp }))).join('')
      : '<div class="empty">No ★ pinned or crunch-time games right now. Pin teams in ⚙️ Settings → Quick Team Picker!</div>';
    list.innerHTML = hdr + body;
    decorateCards(all);
    if (window.__livingMotion && typeof window.__livingMotion.syncNow === 'function') {
      try { window.__livingMotion.syncNow(); } catch {}
    }
  }

  // Pinned Score-Change Pop + Auto-Dismissing Callout Toast
  function showPinnedToast(text, color) {
    let el = document.getElementById('jb-pin-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'jb-pin-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.style.setProperty('--jb-tc', color || '#fde047');
    el.innerHTML = '<i class="jb-pt-dot"></i><span>' + esc(text) + '</span>';
    el.classList.add('show');
    clearTimeout(pinToastTimer);
    pinToastTimer = setTimeout(() => { el.classList.remove('show'); }, 4200);
  }

  function detectPinnedScorePops(allItems) {
    for (const it of allItems) {
      if (it.g.state !== 'in') { pinScoreMem.delete(it.gid); continue; }
      const [A, H] = it.g.teams;
      const pinA = isTeamPinned(A.name, it.sp), pinH = isTeamPinned(H.name, it.sp);
      if (!pinA && !pinH) continue;
      const sA = parseFloat(A.score) || 0, sH = parseFloat(H.score) || 0;
      const lead = sA > sH ? 0 : (sH > sA ? 1 : -1);
      const prev = pinScoreMem.get(it.gid);
      const nowMs = Date.now();
      if (!prev || !isSnapshotFresh(prev.at)) {
        pinScoreMem.set(it.gid, { a: sA, h: sH, lead, at: nowMs });
        continue;
      }
      prev.at = nowMs;
      const dA = sA - prev.a, dH = sH - prev.h;
      let msg = '', col = '';
      let scoredTeam = null, scoredDelta = 0, tookLead = false;
      if (pinA && dA > 0) {
        scoredTeam = A; scoredDelta = dA; tookLead = lead === 0 && prev.lead !== 0;
        msg = '★ ' + A.name + (tookLead ? ' TOOK THE LEAD!' : ' +' + dA + '!') + ' · ' + A.name + ' ' + sA + '–' + sH + ' ' + H.name;
        col = safeAmbientColor(A);
      } else if (pinH && dH > 0) {
        scoredTeam = H; scoredDelta = dH; tookLead = lead === 1 && prev.lead !== 1;
        msg = '★ ' + H.name + (tookLead ? ' TOOK THE LEAD!' : ' +' + dH + '!') + ' · ' + A.name + ' ' + sA + '–' + sH + ' ' + H.name;
        col = safeAmbientColor(H);
      }
      if (scoredTeam && window.__klPersonal && typeof window.__klPersonal.handlePinnedScore === 'function') {
        const verdict = window.__klPersonal.handlePinnedScore(it, scoredTeam, scoredDelta, tookLead, { sA, sH, lead, prev });
        if (verdict && verdict.muteToast) msg = '';
      }
      prev.a = sA; prev.h = sH; prev.lead = lead;
      if (msg) {
        showPinnedToast(msg, col);
        const cEl = document.querySelector('#list article.game[data-gid="' + CSS.escape(it.gid) + '"]');
        if (cEl) {
          cEl.style.setProperty('--jb-amb', col);
          cEl.classList.remove('jb-pin-pop');
          void cEl.offsetWidth;
          cEl.classList.add('jb-pin-pop');
          setTimeout(() => cEl.classList.remove('jb-pin-pop'), 1300);
        }
      }
    }
  }

  // Sport-aware next-up wording for Halftime / Intermission strips
  function nextStartPhrase(sp) {
    if (sp === 'nfl' || sp === 'cfb') return 'Next kickoff';
    if (sp === 'nba') return 'Next tipoff';
    if (sp === 'nhl') return 'Next puck drop';
    if (sp === 'mlb') return 'Next first pitch';
    return 'Next up';
  }

  // Find next upcoming game (prefer active/card sport when one exists, else earliest across slates)
  function findNextUpcoming(allItems, preferSp) {
    const now = Date.now();
    let bestSame = null;
    let bestAny = null;
    for (const it of allItems) {
      if (it.g.state !== 'pre') continue;
      const ts = it.g.date instanceof Date ? it.g.date.getTime() : Date.parse(it.g.date);
      if (!Number.isFinite(ts) || ts <= now) continue;
      const cand = Object.assign({}, it, { ts });
      if (preferSp && it.sp === preferSp) {
        if (!bestSame || ts < bestSame.ts) bestSame = cand;
      }
      if (!bestAny || ts < bestAny.ts) bestAny = cand;
    }
    return bestSame || bestAny;
  }

  function fmtHMS(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    const pad = n => String(n).padStart(2, '0');
    return (h > 0 ? pad(h) + ':' : '') + pad(m) + ':' + pad(r);
  }

  function tickBreakCountdowns() {
    const nodes = document.querySelectorAll('[data-jb-cd-ts]');
    if (!nodes.length) {
      if (breakCdTimer) { clearInterval(breakCdTimer); breakCdTimer = 0; }
      return;
    }
    const now = Date.now();
    for (const n of nodes) {
      const ts = Number(n.dataset.jbCdTs || 0);
      if (!ts) continue;
      n.textContent = ts > now ? fmtHMS(ts - now) : 'Starting soon';
    }
  }

  function ensureBreakTimer() {
    if (document.querySelector('[data-jb-cd-ts]')) {
      if (!breakCdTimer) breakCdTimer = setInterval(tickBreakCountdowns, 1000);
    } else if (breakCdTimer) {
      clearInterval(breakCdTimer); breakCdTimer = 0;
    }
  }

  function isSpoilerBlocked(sp, gid) {
    if (revealedFinals.has(gid)) return false;
    if (prefs.spoilerGlobal) return true;
    return !!(prefs.spoilerSports && prefs.spoilerSports[sp]);
  }

  function syncExtraSpoilerSurfaces(allItems) {
    const byId = new Map();
    for (const it of allItems) {
      byId.set(it.gid, it);
      byId.set(String(it.g.id), it);
    }

    // 1. #finals-ticker tiles
    const ft = document.getElementById('finals-ticker');
    if (ft) {
      const tiles = ft.querySelectorAll('.ft-tile[data-ft-key]');
      let needTickerRebuild = false;
      for (const tile of tiles) {
        const key = tile.dataset.ftKey || '';
        const sp = tile.dataset.ftSport || key.split(':')[0] || '';
        const blocked = isSpoilerBlocked(sp, key);
        const was = tile.classList.contains('jb-spoiler-hidden');
        if (blocked !== was) needTickerRebuild = true;
        tile.classList.toggle('jb-spoiler-hidden', blocked);
      }
      if (needTickerRebuild && typeof window.__renderFinalsTicker === 'function') {
        try { window.__renderFinalsTicker(); } catch {}
      }
    }

    // 2. #my-teams (.mt-hub) final chips
    const mtChips = document.querySelectorAll('#my-teams .mt-chip, .mt-hub .mt-chip');
    for (const chip of mtChips) {
      const openId = chip.dataset.open || '';
      const rawGid = chip.dataset.mtGid || '';
      const item = (rawGid && byId.get(rawGid)) || (openId && byId.get(openId)) || null;
      const isFinal = chip.dataset.mtState === 'post' || chip.classList.contains('is-final') || (item && item.g && item.g.state === 'post');
      if (!isFinal) {
        chip.classList.remove('jb-spoiler-hidden');
        continue;
      }
      const sp = chip.dataset.mtSport || (item && item.sp) || (typeof sport === 'string' ? sport : '');
      const gid = rawGid || (item ? item.gid : (sp + ':' + openId));
      if (gid && !chip.dataset.mtGid) chip.dataset.mtGid = gid;
      if (sp && !chip.dataset.mtSport) chip.dataset.mtSport = sp;
      chip.dataset.mtState = 'post';
      chip.classList.toggle('jb-spoiler-hidden', isSpoilerBlocked(sp, gid));
    }

    // 3. Jumbotron FINAL tiles & ticker chips (when Jumbotron is open)
    const jbRoot = document.getElementById('jb-root');
    if (jbRoot && !jbRoot.hidden) {
      for (const tile of jbRoot.querySelectorAll('.jb-tile[data-jb-key], .jb-tk-chip[data-jb-key]')) {
        const key = tile.dataset.jbKey || '';
        const item = byId.get(key);
        const isFinal = tile.dataset.jbState === 'post' || (item && item.g && item.g.state === 'post');
        if (!isFinal) continue;
        const sp = tile.dataset.jbSport || (item && item.sp) || key.split(':')[0] || '';
        const blocked = isSpoilerBlocked(sp, key);
        tile.classList.toggle('jb-spoiler-hidden', blocked);
        if (tile.classList.contains('jb-tile')) {
          const r = tile.querySelector(':scope > .jb-thdr > .jb-thdr-r');
          let btn = r && r.querySelector(':scope > .jb-spoiler-pill');
          if (blocked && r && !btn) {
            btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'jb-spoiler-pill';
            btn.dataset.jbReveal = key;
            btn.textContent = '👁 Reveal';
            r.prepend(btn);
          } else if (!blocked && btn) {
            btn.remove();
          }
        }
      }
    }
  }

  function revealFinal(gid) {
    if (!gid) return;
    revealedFinals.add(gid);
    const bare = gid.includes(':') ? gid.split(':').slice(1).join(':') : '';
    if (bare) revealedFinals.add(bare);
    const all = collectAllGames();
    decorateCards(all);
    if (typeof window.__renderFinalsTicker === 'function') {
      try { window.__renderFinalsTicker(); } catch {}
    }
    if (window.__jumbotron && typeof window.__jumbotron.render === 'function') {
      try {
        const jr = document.getElementById('jb-root');
        if (jr && !jr.hidden) window.__jumbotron.render();
      } catch {}
    }
    if (window.__klD3 && typeof window.__klD3.isActive === 'function' && window.__klD3.isActive() && typeof render === 'function') {
      try { render(true); } catch {}
    }
  }

  // Decorate visible cards with: Team-Color Ambient Glow, deduped Upset/Comeback Radar pill,
  // Spoiler Shield blur + tap-to-reveal (across cards, #finals-ticker, #my-teams, Jumbotron),
  // and sport-aware Smart Halftime / Next-Up Countdown
  function decorateCards(allItems) {
    const byGid = new Map(allItems.map(it => [it.gid, it]));
    const activeSp = typeof sport === 'string' ? sport : '';
    const list = document.getElementById('list');
    syncExtraSpoilerSurfaces(allItems);
    if (!list) return;

    const cards = list.querySelectorAll('article.game.rt');
    for (const el of cards) {
      const gid = el.dataset.gid || '';
      const sp = el.dataset.cardSport || (gid.split(':')[0]) || (typeof sport === 'string' ? sport : '');
      const item = byGid.get(gid);
      const g = item ? item.g : null;

      // 1. Spoiler Shield on FINAL cards
      const isFinal = el.classList.contains('final') || (g && g.state === 'post');
      const top = el.querySelector(':scope > .rt-top');
      let spBtn = top && top.querySelector(':scope > .jb-spoiler-pill');
      if (isFinal && isSpoilerBlocked(sp, gid)) {
        el.classList.add('jb-spoiler-hidden');
        if (top && !spBtn) {
          spBtn = document.createElement('button');
          spBtn.type = 'button';
          spBtn.className = 'jb-spoiler-pill';
          spBtn.dataset.jbReveal = gid;
          spBtn.textContent = '👁 Reveal';
          const tr = top.querySelector(':scope > .rt-tr');
          if (tr) tr.before(spBtn);
          else top.appendChild(spBtn);
        }
      } else {
        el.classList.remove('jb-spoiler-hidden');
        if (spBtn) spBtn.remove();
      }

      if (!g || g.state !== 'in') {
        el.removeAttribute('data-jb-ambient');
        const oldR = top && top.querySelector(':scope > .jb-radar-pill');
        if (oldR) oldR.remove();
        const oldB = el.querySelector(':scope > .jb-break-cd');
        if (oldB) oldB.remove();
        continue;
      }

      // 2. Team-Color Ambient Glow on Crunch Time / Red Zone / Upset cards
      const hot = isGameHot(g, sp);
      const radar = computeRadar(g, sp);
      if (hot || (radar && (radar.upset || radar.comeback))) {
        const [A, H] = g.teams;
        const possId = g.sit && g.sit.possId ? String(g.sit.possId) : '';
        const sA = parseFloat(A.score) || 0, sH = parseFloat(H.score) || 0;
        const focusTeam = (possId && String(A.tid) === possId) ? A
          : ((possId && String(H.tid) === possId) ? H
          : (sA >= sH ? A : H));
        el.style.setProperty('--jb-amb', safeAmbientColor(focusTeam));
        el.setAttribute('data-jb-ambient', '1');
      } else {
        el.removeAttribute('data-jb-ambient');
      }

      // 3. Upset & Comeback Radar pill — strictly deduped to ONE upset indicator per card
      const smartTab = el.querySelector(':scope > .smart-tab-row');
      const earHasUpset = !!(smartTab && /UPSET/i.test(smartTab.textContent || ''));
      const momentStrip = el.querySelector(':scope > .v3-moment-strip');
      const momentHasUpset = !!(momentStrip && /UPSET/i.test(momentStrip.textContent || ''));
      const storyAlert = el.querySelector(':scope > .story-line.is-alert');
      const storyHasUpset = !!(storyAlert && /UPSET/i.test(storyAlert.textContent || ''));
      const legacyUpsetPill = top && top.querySelector('.upset-pill');
      const hasAnyUpset = !!(earHasUpset || momentHasUpset || storyHasUpset || legacyUpsetPill || (radar && radar.upset));

      if (top) {
        let rp = top.querySelector(':scope > .jb-radar-pill');
        // Show .jb-radar-pill for comebacks, or for upsets ONLY when neither ear tab nor Moment Strip already displays UPSET
        const showRadarPill = !!(radar && (!radar.upset || (!momentHasUpset && !earHasUpset)));
        if (showRadarPill) {
          if (!rp) {
            rp = document.createElement('span');
            const lg = top.querySelector(':scope > .rt-lg');
            if (lg) lg.after(rp);
            else top.prepend(rp);
          }
          rp.className = 'jb-radar-pill ' + (radar.upset ? 'is-upset' : 'is-comeback');
          rp.textContent = radar.label;
        } else if (rp) {
          rp.remove();
        }
        // Hide redundant legacy .upset-pill if Ear Tab, Moment Strip, or Radar Pill is already showing UPSET
        if (legacyUpsetPill && (earHasUpset || momentHasUpset || (showRadarPill && radar && radar.upset))) {
          legacyUpsetPill.hidden = true;
        }
      }
      // Dedupe bottom UPSET ALERT footer when ear tab / top / moment banner already communicates the upset
      if (storyHasUpset && hasAnyUpset && (earHasUpset || momentHasUpset || (radar && radar.upset) || (legacyUpsetPill && !legacyUpsetPill.hidden))) {
        storyAlert.hidden = true;
      }

      // 4. Smart Halftime / Intermission Countdown Strip (sport-aware wording, prefers active/card sport)
      const atBreak = typeof isGameBreak === 'function' && isGameBreak(g);
      const cardNextUp = atBreak ? findNextUpcoming(allItems, sp || activeSp) : null;
      let bEl = el.querySelector(':scope > .jb-break-cd');
      if (atBreak && cardNextUp) {
        const [nA, nH] = cardNextUp.g.teams;
        const phrase = nextStartPhrase(cardNextUp.sp);
        const txt = '<span>⏱ ' + esc(g.detail || 'Break') + ' · ' + esc(phrase) + ': <b>' + esc(nA.name + ' @ ' + nH.name) + '</b></span><b data-jb-cd-ts="' + cardNextUp.ts + '">' + fmtHMS(cardNextUp.ts - Date.now()) + '</b>';
        if (!bEl) {
          bEl = document.createElement('div');
          bEl.className = 'jb-break-cd';
          el.appendChild(bEl);
        }
        if (bEl.dataset.k !== String(cardNextUp.gid + ':' + (g.detail || ''))) {
          bEl.innerHTML = txt;
          bEl.dataset.k = String(cardNextUp.gid + ':' + (g.detail || ''));
        }
      } else if (bEl) {
        bEl.remove();
      }
    }

    // Empty-slate Smart Next-Up Countdown (prefer active sport)
    const nextUp = findNextUpcoming(allItems, activeSp);
    const emptyEl = list.querySelector(':scope > .empty');
    let en = list.querySelector(':scope > .jb-empty-next');
    if (emptyEl && nextUp) {
      const [nA, nH] = nextUp.g.teams;
      if (!en) {
        en = document.createElement('div');
        en.className = 'jb-empty-next';
        emptyEl.after(en);
      }
      const key = nextUp.gid + ':' + nextUp.ts;
      if (en.dataset.k !== key) {
        en.dataset.k = key;
        en.innerHTML = '<small>⏱ NEXT UP · ' + esc(nextUp.sp.toUpperCase()) + '</small>'
          + '<strong>' + esc((nA.full || nA.name) + ' @ ' + (nH.full || nH.name)) + '</strong>'
          + '<span class="jb-cd-val" data-jb-cd-ts="' + nextUp.ts + '">' + fmtHMS(nextUp.ts - Date.now()) + '</span>';
      }
    } else if (en) {
      en.remove();
    }

    ensureBreakTimer();
  }

  // Inject clean Personalization & Quick Team Picker section inside Settings modal (⚙️)
  function injectSettingsSection() {
    const sm = document.getElementById('settings-modal');
    const body = sm && sm.querySelector('.sm-body');
    if (!body) return;
    let sec = body.querySelector('#jb-prefs-sec');
    if (!sec) {
      sec = document.createElement('div');
      sec.id = 'jb-prefs-sec';
      sec.className = 'sm-sec';
      const ql = body.querySelector('#sm-quick-look');
      if (ql) ql.after(sec);
      else body.insertBefore(sec, body.firstChild);
    }

    const seg = (key, cur, opts) => '<div class="sm-seg">' + opts.map(([v, l]) =>
      '<button type="button" data-jb-pref="' + key + '" data-jb-val="' + v + '" class="' + (String(cur) === String(v) ? 'on' : '') + '">' + l + '</button>'
    ).join('') + '</div>';

    // Gather available teams for selected picker sport (popular + any currently loaded teams)
    const teamSet = new Set(POPULAR_TEAMS[pickerSport] || []);
    for (const it of collectAllGames()) {
      if (it.sp === pickerSport) {
        for (const t of it.g.teams) if (t && t.name) teamSet.add(String(t.name).toUpperCase());
      }
    }
    const sortedTeams = [...teamSet].sort();

    // Pinned summary chips (explicitly labeled by sport so NFL · CAR vs NHL · CAR is crystal clear!)
    const pinnedSummary = [];
    for (const sp of TEAM_SPORTS) {
      const arr = (typeof favs !== 'undefined' && favs && Array.isArray(favs[sp])) ? favs[sp] : [];
      for (const ab of arr) pinnedSummary.push({ sp, ab });
    }

    const spoilerSpChips = SPOILER_SPORTS.map(sp => {
      const on = !!(prefs.spoilerSports && prefs.spoilerSports[sp]);
      return '<button type="button" class="jb-sp-chip' + (on ? ' shield-on' : '') + '" data-jb-spoiler-sp="' + sp + '">' + sp.toUpperCase() + (on ? ' ✓' : '') + '</button>';
    }).join('');

    sec.innerHTML = '<div class="sm-sec-t">Personalization &amp; Smart Board</div>'
      + '<div class="sm-row"><div class="sm-lbl">Startup Mode<small>Choose how the board opens</small></div>'
      +   seg('startupMode', prefs.startupMode, [['defaultSport', 'Sport'], ['myNight', 'My Night'], ['jumbotron', 'TV']]) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Motion Dial<small>Scales living animations for TV or older devices</small></div>'
      +   seg('motionDial', prefs.motionDial, [['full', 'Full'], ['subtle', 'Subtle'], ['off', 'Off']]) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Smart Auto-Float<small>Float ★ pinned &amp; crunch-time games to top</small></div>'
      +   '<label class="sb-switch"><input type="checkbox" data-jb-bool="autoFloat"' + (prefs.autoFloat !== false ? ' checked' : '') + '><span class="sb-track"><span class="sb-thumb"></span></span></label></div>'
      + '<div class="sm-row"><div class="sm-lbl">Spoiler Shield (All FINALs)<small>Blur final scores with tap-to-reveal</small></div>'
      +   '<label class="sb-switch"><input type="checkbox" data-jb-bool="spoilerGlobal"' + (prefs.spoilerGlobal ? ' checked' : '') + '><span class="sb-track"><span class="sb-thumb"></span></span></label></div>'
      + '<div style="margin-top:2px"><div class="sm-lbl"><small>Or blur FINALs per sport:</small></div><div class="jb-sp-chips">' + spoilerSpChips + '</div></div>'
      + '<div style="margin-top:10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.08)">'
      +   '<div class="sm-lbl jb-tp-hdr"><span>Quick Team Picker (★ Pinned)</span><small>Sport-aware — e.g. NFL CAR and NHL CAR stay separate</small></div>'
      +   '<div class="jb-sp-chips">' + TEAM_SPORTS.map(sp => '<button type="button" class="jb-sp-chip' + (pickerSport === sp ? ' on' : '') + '" data-jb-tp-sp="' + sp + '">' + sp.toUpperCase() + '</button>').join('') + '</div>'
      +   '<div class="jb-tp-grid">' + sortedTeams.map(ab => '<button type="button" class="jb-tp-btn' + (isTeamPinned(ab, pickerSport) ? ' on' : '') + '" data-jb-tp-tm="' + esc(ab) + '">' + (isTeamPinned(ab, pickerSport) ? '★ ' : '') + esc(ab) + '</button>').join('') + '</div>'
      +   (pinnedSummary.length
          ? '<div class="jb-tp-summary">' + pinnedSummary.map(x => '<button type="button" class="jb-tp-tag" data-jb-tp-rm="' + esc(x.sp + ':' + x.ab) + '" title="Tap to unpin">★ ' + esc(x.sp.toUpperCase() + ' · ' + x.ab) + ' ×</button>').join('') + '</div>'
          : '<div style="font-size:.70rem;color:#94a3b8;margin-top:5px">No pinned teams yet — tap any team above.</div>')
      + '</div>';
  }

  // Capture-phase click handler for Spoiler Shield tap-to-reveal across ALL surfaces
  // (cards, #finals-ticker, #my-teams/.mt-hub, and #jb-root Jumbotron tiles/chips)
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    const rev = t.closest('[data-jb-reveal]');
    if (rev) {
      e.preventDefault();
      e.stopPropagation();
      revealFinal(rev.dataset.jbReveal);
      return;
    }
    const hiddenFt = t.closest('#finals-ticker .ft-tile.jb-spoiler-hidden');
    if (hiddenFt) {
      e.preventDefault();
      e.stopPropagation();
      revealFinal(hiddenFt.dataset.ftKey || '');
      return;
    }
    const hiddenMt = t.closest('#my-teams .mt-chip.jb-spoiler-hidden, .mt-hub .mt-chip.jb-spoiler-hidden');
    if (hiddenMt) {
      e.preventDefault();
      e.stopPropagation();
      revealFinal(hiddenMt.dataset.mtGid || hiddenMt.dataset.open || '');
      return;
    }
    const hiddenJb = t.closest('#jb-root .jb-tile.jb-spoiler-hidden, #jb-root .jb-tk-chip.jb-spoiler-hidden');
    if (hiddenJb) {
      e.preventDefault();
      e.stopPropagation();
      revealFinal(hiddenJb.dataset.jbKey || '');
      return;
    }
    const hiddenD3 = t.closest('#list .d3-tile[data-jb-spoiler-reveal]');
    if (hiddenD3) {
      e.preventDefault();
      e.stopPropagation();
      revealFinal(hiddenD3.dataset.jbSpoilerReveal || '');
      return;
    }
    const hiddenCard = t.closest('#list article.game.rt.jb-spoiler-hidden');
    if (hiddenCard && !t.closest('button')) {
      e.preventDefault();
      e.stopPropagation();
      revealFinal(hiddenCard.dataset.gid || '');
    }
  }, true);

  // Global click handlers for My Night exit and Settings personalization controls
  document.addEventListener('click', e => {
    const t = e.target && e.target.closest ? e.target : null;
    if (!t) return;

    if (myNightActive && t.closest('#sports button, #filters button')) {
      myNightActive = false;
    }

    if (t.closest('[data-jb-mn-exit]')) {
      e.preventDefault();
      toggleMyNight(false);
      return;
    }

    // Settings controls inside #jb-prefs-sec
    const pBtn = t.closest('[data-jb-pref]');
    if (pBtn) {
      e.preventDefault();
      const k = pBtn.dataset.jbPref, v = pBtn.dataset.jbVal;
      savePrefs({ [k]: v });
      injectSettingsSection();
      if (k === 'startupMode' && v === 'myNight') toggleMyNight(true);
      return;
    }

    const spShield = t.closest('[data-jb-spoiler-sp]');
    if (spShield) {
      e.preventDefault();
      const sp = spShield.dataset.jbSpoilerSp;
      const next = Object.assign({}, prefs.spoilerSports);
      next[sp] = !next[sp];
      savePrefs({ spoilerSports: next });
      injectSettingsSection();
      decorateCards(collectAllGames());
      if (typeof window.__renderFinalsTicker === 'function') { try { window.__renderFinalsTicker(); } catch {} }
      return;
    }

    const tpSp = t.closest('[data-jb-tp-sp]');
    if (tpSp) {
      e.preventDefault();
      pickerSport = tpSp.dataset.jbTpSp;
      injectSettingsSection();
      return;
    }

    const tpTm = t.closest('[data-jb-tp-tm]');
    if (tpTm) {
      e.preventDefault();
      togglePinnedTeam(tpTm.dataset.jbTpTm, pickerSport);
      injectSettingsSection();
      return;
    }

    const tpRm = t.closest('[data-jb-tp-rm]');
    if (tpRm) {
      e.preventDefault();
      const [sp, ab] = String(tpRm.dataset.jbTpRm || '').split(':');
      if (sp && ab) togglePinnedTeam(ab, sp);
      injectSettingsSection();
      return;
    }
  }, true);

  document.addEventListener('change', e => {
    const t = e.target;
    if (t && t.dataset && t.dataset.jbBool) {
      savePrefs({ [t.dataset.jbBool]: !!t.checked });
      if (t.dataset.jbBool === 'autoFloat') { try { render(true); } catch {} }
      else {
        decorateCards(collectAllGames());
        if (typeof window.__renderFinalsTicker === 'function') { try { window.__renderFinalsTicker(); } catch {} }
      }
    }
  });

  function observeSettings() {
    const sm = document.getElementById('settings-modal');
    if (!sm) return;
    new MutationObserver(() => {
      if (sm.querySelector('.sm-body') && !sm.querySelector('#jb-prefs-sec')) injectSettingsSection();
    }).observe(sm, { childList: true, subtree: true });
    const sbtn = document.getElementById('settings-btn');
    if (sbtn) sbtn.addEventListener('click', () => setTimeout(injectSettingsSection, 0));
  }

  function applyStartupModeOnce() {
    if (startupDone) return;
    startupDone = true;
    applyMotionDial();
    if (prefs.startupMode === 'jumbotron') {
      setTimeout(() => {
        if (window.__jumbotron && typeof window.__jumbotron.open === 'function') window.__jumbotron.open();
      }, 350);
    } else if (prefs.startupMode === 'myNight') {
      myNightActive = true;
      setTimeout(() => { if (myNightActive) paintMyNight(); }, 180);
    } else if (prefs.startupMode === 'defaultSport') {
      try {
        if (window.__klPersonal && typeof window.__klPersonal.applyUsualTimeSport === 'function') {
          window.__klPersonal.applyUsualTimeSport();
        }
      } catch {}
    }
  }

  function onPostRender() {
    const allItems = collectAllGames();
    detectPinnedScorePops(allItems);
    renderSlatePulse(allItems);
    if (myNightActive) {
      paintMyNight();
      return;
    }
    decorateCards(allItems);
  }

  if (typeof registerPostRenderHook === 'function') {
    registerPostRenderHook(onPostRender);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { observeSettings(); applyStartupModeOnce(); onPostRender(); }, { once: true });
  } else {
    observeSettings();
    applyStartupModeOnce();
    onPostRender();
  }

  const prefsApi = {
    get: () => Object.assign({}, prefs, { spoilerSports: Object.assign({}, prefs.spoilerSports) }),
    set: savePrefs,
    key: PREFS_KEY,
    reset: () => {
      prefs = Object.assign({}, DEFAULT_PREFS, { spoilerSports: {} });
      try { localStorage.removeItem(PREFS_KEY); } catch {}
      applyMotionDial();
      return prefs;
    },
  };
  window.__jbPrefs = prefsApi;

  const api = {
    prefs: prefsApi,
    radarFor: computeRadar,
    safeAmbientColor,
    isTeamPinned,
    togglePinnedTeam,
    toggleMyNight,
    showPinnedToast,
    isSpoilerBlocked,
    isSpoilerHidden: (sp, state, gid) => state === 'post' && isSpoilerBlocked(sp, gid),
    revealFinal,
    nextStartPhrase,
    syncNow: onPostRender,
    injectSettings: injectSettingsSection,
    resetSession: () => {
      pulseDismissed = false;
      myNightActive = false;
      revealedFinals.clear();
      deficitMem.clear();
      pinScoreMem.clear();
      try { sessionStorage.removeItem(PULSE_DISMISS_KEY); } catch {}
    },
  };
  window.__jellybean = api;
  if (typeof registerFeature === 'function') registerFeature('jellybean', api);
})();
