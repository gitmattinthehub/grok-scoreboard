'use strict';
// LK-SPLIT v2.12.0: games/clutch-kick.js (clutch-kick)

// === clutch-kick ===
(function initClutchKick() {
  if (!FEATURES || !FEATURES.clutchKick) return;

  const STORAGE_KEY = 'sb-clutch-kick-v1';
  const HISTORY_MAX = 12;
  const TARGET_LOW = 0.51;
  const TARGET_HIGH = 0.75;
  const TARGET_MID = 0.63;
  const MAX_STRIKES = 3;
  const PHASE_LOCKOUT_MS = 300;

  // Built-in NFL fallback palette (used ONLY if a user's favorite NFL team isn't in today's loaded slate)
  const NFL_FALLBACK = {
    ARI: { nick: 'Cardinals', color: '#97233f', alt: '#ffb612' },
    ATL: { nick: 'Falcons',   color: '#a71930', alt: '#a5acaf' },
    BAL: { nick: 'Ravens',    color: '#241773', alt: '#9e7c0c' },
    BUF: { nick: 'Bills',     color: '#00338d', alt: '#c60c30' },
    CAR: { nick: 'Panthers',  color: '#0085ca', alt: '#bfc0bf' },
    CHI: { nick: 'Bears',     color: '#0b162a', alt: '#c83803' },
    CIN: { nick: 'Bengals',   color: '#fb4f14', alt: '#000000' },
    CLE: { nick: 'Browns',    color: '#ff3c00', alt: '#311d00' },
    DAL: { nick: 'Cowboys',   color: '#003594', alt: '#869397' },
    DEN: { nick: 'Broncos',   color: '#fb4f14', alt: '#002244' },
    DET: { nick: 'Lions',     color: '#0076b6', alt: '#b0b7bc' },
    GB:  { nick: 'Packers',   color: '#203731', alt: '#ffb612' },
    HOU: { nick: 'Texans',    color: '#03202f', alt: '#a71930' },
    IND: { nick: 'Colts',     color: '#002c5f', alt: '#a2aaad' },
    JAX: { nick: 'Jaguars',   color: '#006778', alt: '#d7a22a' },
    KC:  { nick: 'Chiefs',    color: '#e31837', alt: '#ffb81c' },
    LAC: { nick: 'Chargers',  color: '#0080c6', alt: '#ffc20e' },
    LAR: { nick: 'Rams',      color: '#003594', alt: '#ffd100' },
    LV:  { nick: 'Raiders',   color: '#000000', alt: '#a5acaf' },
    MIA: { nick: 'Dolphins',  color: '#008e97', alt: '#fc4c02' },
    MIN: { nick: 'Vikings',   color: '#4f2683', alt: '#ffc62f' },
    NE:  { nick: 'Patriots',  color: '#002244', alt: '#c60c30' },
    NO:  { nick: 'Saints',    color: '#101820', alt: '#d3bc8d' },
    NYG: { nick: 'Giants',    color: '#0b2265', alt: '#a71930' },
    NYJ: { nick: 'Jets',      color: '#125740', alt: '#ffffff' },
    PHI: { nick: 'Eagles',    color: '#004c54', alt: '#a5acaf' },
    PIT: { nick: 'Steelers',  color: '#101820', alt: '#ffb612' },
    SEA: { nick: 'Seahawks',  color: '#002244', alt: '#69be28' },
    SF:  { nick: '49ers',     color: '#aa0000', alt: '#b3995d' },
    TB:  { nick: 'Buccaneers',color: '#d50a0a', alt: '#ff7900' },
    TEN: { nick: 'Titans',    color: '#0c2340', alt: '#4b92db' },
    WSH: { nick: 'Commanders',color: '#5a1414', alt: '#ffb612' },
    WAS: { nick: 'Commanders',color: '#5a1414', alt: '#ffb612' },
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function lerp(a, b, t) { return a + (b - a) * clamp(t, 0, 1); }

  function gaussRand() {
    // Box-Muller normal(0, 1) for realistic stadium gust variance
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }

  function isReducedMotion() {
    try {
      const dm = document.documentElement.getAttribute('data-motion');
      if (dm === 'off') return true;
      if (typeof getSettings === 'function' && getSettings().reducedMotion) return true;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch {}
    return false;
  }

  function motionScale() {
    if (isReducedMotion()) return 0.56;
    try {
      if (document.documentElement.getAttribute('data-motion') === 'subtle') return 0.78;
    } catch {}
    return 1.0;
  }

  function liftTeamColor(teamObj) {
    if (typeof klVibrantTeamHex === 'function') return klVibrantTeamHex(teamObj);
    if (typeof rtHex === 'function' && teamObj && teamObj.color) return rtHex(teamObj.color);
    return '#2563eb';
  }

  function gatherLoadedGames() {
    const out = [];
    const seen = new Set();
    const push = (g, sp) => {
      if (!g || !g.id || !Array.isArray(g.teams) || g.teams.length < 2) return;
      const sk = String(g._laSport || sp || '').toLowerCase();
      const k = sk + ':' + String(g.id);
      if (seen.has(k)) return;
      seen.add(k);
      out.push({ g, sp: sk });
    };
    if (Array.isArray(games)) {
      const curSp = typeof sport === 'string' ? sport : '';
      for (const g of games) push(g, curSp);
    }
    if (window.__allLivePool && typeof window.__allLivePool.entries === 'function') {
      for (const [k, g] of window.__allLivePool.entries()) push(g, String(k).split(':')[0]);
    }
    if (typeof SPORT_MEM !== 'undefined' && SPORT_MEM) {
      for (const sp of ['nfl', 'cfb', 'nba', 'nhl', 'mlb']) {
        const list = SPORT_MEM[sp] && Array.isArray(SPORT_MEM[sp].games) ? SPORT_MEM[sp].games : null;
        if (list) for (const g of list) push(g, sp);
      }
    }
    return out;
  }

  // ---------------------------------------------------------------------------
  // 1. SPORT-AGNOSTIC TIMING ENGINE (reusable for future sport skins)
  //    Manages 1-button Aim -> Power -> Flight -> Result -> GameOver (3 strikes),
  //    300ms phase lockout, 3x combo scoring, on-device saves, and 51-75% adaptive
  //    difficulty for early run (0-15 makes) + endless ramp past 15 makes.
  // ---------------------------------------------------------------------------
  function createTimingEngine(skin) {
    const defaultSave = () => ({ bestScore: 0, bestMakes: 0, bestDist: 0, skill: 0.50, pre15Kicks: 0, history: [] });

    function loadSave() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (!raw || typeof raw !== 'object') return defaultSave();
        const hist = Array.isArray(raw.history) ? raw.history.filter(x => x === 0 || x === 1).slice(-HISTORY_MAX) : [];
        return {
          bestScore: Number.isFinite(raw.bestScore) ? Math.max(0, Math.round(raw.bestScore)) : 0,
          bestMakes: Number.isFinite(raw.bestMakes) ? Math.max(0, Math.round(raw.bestMakes)) : 0,
          bestDist: Number.isFinite(raw.bestDist) ? Math.max(0, Math.round(raw.bestDist)) : 0,
          skill: Number.isFinite(raw.skill) ? clamp(raw.skill, 0.02, 0.98) : 0.50,
          // Old saves without pre15Kicks are treated as settled (40) so they use gentle steps
          pre15Kicks: Number.isFinite(raw.pre15Kicks) ? Math.max(0, Math.round(raw.pre15Kicks)) : 40,
          history: hist,
        };
      } catch {
        return defaultSave();
      }
    }

    let persisted = loadSave();
    function persist() {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(persisted)); } catch {}
    }

    const st = {
      phase: 'aim',        // 'aim' | 'power' | 'flight' | 'result' | 'gameover'
      score: 0,
      combo: 1,            // x1, x2, x3... uncapped; resets to 1 on miss
      comboEvt: '',        // '' | 'up' | 'reset'
      streak: 0,
      runMakes: 0,         // total makes in current run (drives 15/40/60+ curve)
      runLongest: 0,
      strikes: 0,          // 0..MAX_STRIKES (3 misses ends run)
      isNewBestRun: false,
      currentDist: 33,     // never drops during a streak; eases -3 yds on miss
      attemptNum: 0,
      aimPos: 0.5,         // [0..1]
      aimDir: 1,
      powerPos: 0.12,      // [0..1]
      powerDir: 1,
      flightT: 0,
      clock: 0,
      lastPhaseAt: 0,
      spotBag: [],
      context: null,
      params: null,
      lastShot: null,
    };

    function stampPhase() {
      st.lastPhaseAt = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    }

    function isLockedOut() {
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      return (now - st.lastPhaseAt) < PHASE_LOCKOUT_MS;
    }

    function nextSpot() {
      if (st.attemptNum === 0) return 'middle';
      if (!st.spotBag.length) {
        const bag = ['left', 'middle', 'right', 'left', 'right', 'middle'];
        for (let i = bag.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = bag[i]; bag[i] = bag[j]; bag[j] = tmp;
        }
        st.spotBag = bag;
      }
      return st.spotBag.pop();
    }

    function adaptDifficulty(made) {
      // Adaptive skill tunes ONLY during the early adaptive band (first 15 makes of a run),
      // so post-15 difficulty ramp stays pure and fair for every player.
      if (st.runMakes > 15) {
        persist();
        return;
      }
      persisted.pre15Kicks = (persisted.pre15Kicks || 0) + 1;
      persisted.history.push(made ? 1 : 0);
      if (persisted.history.length > HISTORY_MAX) persisted.history.shift();
      const n = persisted.history.length;
      // Fast early convergence over first ~10-15 lifetime pre-15 kicks, smoothly decaying
      // to gentle settled steps by ~36 lifetime kicks so hot/cold streaks never overshoot.
      const kLife = persisted.pre15Kicks;
      const calFast = clamp(1 - (kLife - 2) / 14, 0, 1);
      const calMed = clamp(1 - (kLife - 6) / 30, 0, 1);
      const minN = kLife <= 14 ? 2 : 5;
      if (n >= minN) {
        const win = kLife <= 14 ? persisted.history.slice(-5) : persisted.history;
        const rate = win.reduce((a, b) => a + b, 0) / win.length;
        const err = rate - TARGET_MID;
        const maxUp = lerp(0.010, 0.085, calMed) + 0.09 * calFast;
        const maxDown = lerp(0.018, 0.085, calMed) + 0.09 * calFast;
        const maxIn = lerp(0.005, 0.020, calMed);
        let step = 0;
        if (rate > TARGET_HIGH) {
          step = clamp(err * (lerp(0.038, 0.30, calMed) + 0.30 * calFast), 0, maxUp);
        } else if (rate < TARGET_LOW) {
          step = clamp(err * (lerp(0.072, 0.30, calMed) + 0.30 * calFast), -maxDown, 0);
        } else {
          step = clamp(err * lerp(0.022, 0.08, calMed), -maxIn, maxIn);
        }
        persisted.skill = clamp(persisted.skill + step, 0.02, 0.98);
      }
      persist();
    }

    function prepareAttempt() {
      const spot = nextSpot();
      st.attemptNum += 1;
      st.phase = 'aim';
      st.aimPos = 0.18 + Math.random() * 0.64;
      st.aimDir = Math.random() < 0.5 ? 1 : -1;
      st.powerPos = 0.10;
      st.powerDir = 1;
      st.flightT = 0;
      st.lastShot = null;
      st.comboEvt = '';
      st.params = skin.getAttemptParams({
        skill: persisted.skill,
        runMakes: st.runMakes,
        streak: st.streak,
        currentDist: st.currentDist,
        spot,
        context: st.context,
        reducedMotion: isReducedMotion(),
      });
      stampPhase();
    }

    function startSession() {
      persisted = loadSave();
      st.score = 0;
      st.combo = 1;
      st.comboEvt = '';
      st.streak = 0;
      st.runMakes = 0;
      st.runLongest = 0;
      st.strikes = 0;
      st.isNewBestRun = false;
      st.attemptNum = 0;
      st.clock = 0;
      st.spotBag = [];
      st.context = skin.resolveContext();
      // Adaptive starting distance at start of each new run (shorter for struggling players, longer for skilled)
      st.currentDist = Math.round(lerp(27, 37, persisted.skill));
      prepareAttempt();
    }

    function step(dt) {
      const clampedDt = Math.min(0.05, Math.max(0, dt));
      st.clock += clampedDt;
      const mScale = motionScale();
      if (st.phase === 'aim') {
        st.aimPos += st.aimDir * st.params.aimSpeed * mScale * clampedDt;
        if (st.aimPos >= 1) { st.aimPos = 1; st.aimDir = -1; }
        else if (st.aimPos <= 0) { st.aimPos = 0; st.aimDir = 1; }
      } else if (st.phase === 'power') {
        st.powerPos += st.powerDir * st.params.powerSpeed * mScale * clampedDt;
        if (st.powerPos >= 1) { st.powerPos = 1; st.powerDir = -1; }
        else if (st.powerPos <= 0.05) { st.powerPos = 0.05; st.powerDir = 1; }
      } else if (st.phase === 'flight') {
        const dur = isReducedMotion() ? 0.22 : 1.02;
        st.flightT = Math.min(1, st.flightT + clampedDt / dur);
        if (st.flightT >= 1) {
          finishShot();
        }
      }
    }

    function finishShot() {
      const shot = st.lastShot;
      if (!shot) { st.phase = 'result'; stampPhase(); return; }
      if (shot.made) {
        const earned = 3 * st.combo;
        shot.points = earned;
        shot.comboUsed = st.combo;
        st.score += earned;
        st.combo += 1;
        st.comboEvt = 'up';
        st.streak += 1;
        st.runMakes += 1;
        if (shot.distance > st.runLongest) st.runLongest = shot.distance;
        // Distance NEVER drops during a streak: climbs smoothly up to 68 yd cap
        const stepUp = st.currentDist < 42 ? 3 : (st.currentDist < 54 ? 2 : 1);
        st.currentDist = Math.min(68, st.currentDist + stepUp);

        if (st.score > persisted.bestScore) { persisted.bestScore = st.score; st.isNewBestRun = true; }
        if (st.runMakes > persisted.bestMakes) persisted.bestMakes = st.runMakes;
        if (shot.distance > persisted.bestDist) persisted.bestDist = shot.distance;
        st.phase = 'result';
      } else {
        shot.points = 0;
        shot.comboUsed = st.combo;
        st.combo = 1;
        st.comboEvt = 'reset';
        st.streak = 0;
        st.strikes += 1;
        // Ease distance down gently on a miss (never crash from 65 -> 37!)
        st.currentDist = Math.max(26, st.currentDist - 3);
        st.phase = st.strikes >= MAX_STRIKES ? 'gameover' : 'result';
      }
      adaptDifficulty(shot.made);
      shot.nextDistance = st.currentDist;
      stampPhase();
    }

    function trigger(force) {
      if (!force && isLockedOut()) return null;
      if (st.phase === 'aim') {
        st.phase = 'power';
        st.powerPos = 0.08;
        st.powerDir = 1;
        stampPhase();
        return 'power';
      }
      if (st.phase === 'power') {
        st.lastShot = skin.evaluateShot({
          aimPos: st.aimPos,
          powerPos: st.powerPos,
          params: st.params,
        });
        st.flightT = 0;
        st.phase = 'flight';
        stampPhase();
        if (isReducedMotion()) {
          st.flightT = 1;
          finishShot();
        }
        return 'flight';
      }
      if (st.phase === 'flight') {
        // Ignore rapid taps mid-flight during lockout; allow skip after 300ms
        st.flightT = 1;
        finishShot();
        return st.phase;
      }
      if (st.phase === 'result') {
        st.context = skin.resolveContext();
        prepareAttempt();
        return 'aim';
      }
      if (st.phase === 'gameover') {
        startSession();
        return 'aim';
      }
      return st.phase;
    }

    return {
      skin,
      get state() { return st; },
      get saved() { return persisted; },
      startSession,
      step,
      trigger,
      prepareAttempt,
      isLockedOut,
      
    };
  }

  // ---------------------------------------------------------------------------
  // 2. FOOTBALL SKIN ("Clutch Kick" — Look C Broadcast + Look A Team Accent)
  // ---------------------------------------------------------------------------
  const SPOT_META = {
    left:   { label: 'LEFT HASH',  short: 'L HASH', xOff: -0.22, angleTight: 0.91 },
    middle: { label: 'MIDDLE',     short: 'MID',    xOff:  0.00, angleTight: 1.00 },
    right:  { label: 'RIGHT HASH', short: 'R HASH', xOff:  0.22, angleTight: 0.91 },
  };

  const footballSkin = {
    id: 'football',
    name: 'Clutch Kick',
    subtitle: 'Broadcast Kick Replay · 3-Strike Endless Run',

    resolveContext() {
      const pool = gatherLoadedGames();
      // A. Team-Color Accent Priority:
      //    1) user's first favorite NFL/CFB team (or other favorite if set)
      //    2) featured/slate football game's home team (NEVER hockey/basketball!)
      //    3) neutral broadcast blue
      let teamInfo = null;
      let favAbbr = '';
      let favSp = '';
      try {
        if (typeof favs !== 'undefined' && favs && typeof favs === 'object') {
          for (const sp of ['nfl', 'cfb', 'nba', 'nhl', 'mlb']) {
            if (Array.isArray(favs[sp]) && favs[sp].length) {
              favAbbr = String(favs[sp][0]).toUpperCase();
              favSp = sp;
              break;
            }
          }
        }
      } catch {}

      if (favAbbr) {
        for (const it of pool) {
          if (favSp && it.sp && it.sp !== favSp) continue;
          const found = it.g.teams.find(t => String(t.name || '').toUpperCase() === favAbbr);
          if (found) {
            teamInfo = {
              abbr: found.name,
              nick: (found.nick || found.name).toUpperCase(),
              hex: liftTeamColor(found),
              source: 'fav',
            };
            break;
          }
        }
        if (!teamInfo && (!favSp || favSp === 'nfl') && NFL_FALLBACK[favAbbr]) {
          const fb = NFL_FALLBACK[favAbbr];
          teamInfo = { abbr: favAbbr, nick: fb.nick.toUpperCase(), hex: liftTeamColor(fb), source: 'fav' };
        }
      }

      if (!teamInfo && pool.length) {
        // Football-only fallback: live NFL -> live CFB -> any NFL on slate -> any CFB on slate -> neutral
        const feat = pool.find(it => it.g.state === 'in' && it.sp === 'nfl')
          || pool.find(it => it.g.state === 'in' && it.sp === 'cfb')
          || pool.find(it => it.sp === 'nfl')
          || pool.find(it => it.sp === 'cfb');
        const home = feat && feat.g && feat.g.teams[1];
        if (home) {
          teamInfo = {
            abbr: home.name || 'HOME',
            nick: (home.nick || home.name || 'STADIUM').toUpperCase(),
            hex: liftTeamColor(home),
            source: 'featured',
          };
        }
      }

      if (!teamInfo) {
        teamInfo = { abbr: 'LIVE', nick: 'STADIUM', hex: '#2563eb', source: 'neutral' };
      }

      // B. Honest Wind from already-loaded board weather (label EST when estimated from conditions; calm when none; ZERO API calls)
      let wind = { mph: 0, dir: 0, arrow: '•', label: 'CALM · NO WX', shortLabel: 'CALM', tag: 'CALM', source: 'calm' };
      const wxCandidates = pool
        .filter(it => it.sp === 'nfl' || it.sp === 'cfb')
        .sort((a, b) => {
          const rank = x => (x.g.state === 'in' ? 4 : x.g.state === 'pre' ? 2 : 0) + (x.sp === 'nfl' ? 2 : 1);
          return rank(b) - rank(a);
        });

      for (const it of wxCandidates) {
        const g = it.g;
        if (g.indoor) continue;
        const wxStr = String(g.weatherLong || g.weather || '');
        const explicitMph = typeof g.wind === 'number' && Number.isFinite(g.wind)
          ? g.wind
          : (() => {
              const m = wxStr.match(/(\d+(?:\.\d+)?)\s*mph/i);
              return m ? parseFloat(m[1]) : null;
            })();
        const idHash = String(g.id || '0').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
        let dirSign = (idHash % 2 === 0) ? 1 : -1;
        if (/\b(W|NW|SW)\b|↖|←|↙/.test(wxStr)) dirSign = -1;
        else if (/\b(E|NE|SE)\b|↗|→|↘/.test(wxStr)) dirSign = 1;

        if (explicitMph != null) {
          const mph = Math.round(clamp(explicitMph, 0, 28));
          wind = mph <= 1
            ? { mph: 0, dir: 0, arrow: '•', label: 'CALM · WX', shortLabel: 'CALM', tag: 'WX', source: 'wx' }
            : { mph, dir: dirSign, arrow: dirSign > 0 ? '↗' : '↖', label: mph + ' MPH ' + (dirSign > 0 ? '↗' : '↖') + ' · WX', shortLabel: mph + ' MPH ' + (dirSign > 0 ? '↗' : '↖') + ' · WX', tag: 'WX', source: 'wx' };
          break;
        }
        // Estimated from loaded outdoor weather conditions (honestly labeled EST!)
        if (wxStr || g.wxCode != null) {
          const code = typeof g.wxCode === 'number' ? g.wxCode : -1;
          let est = 0;
          if (code >= 95 || /storm|thunder|wind/i.test(wxStr)) est = 13;
          else if ((code >= 71 && code <= 86) || /snow|flurr|blizz/i.test(wxStr)) est = 10;
          else if ((code >= 51 && code <= 67) || /rain|shower/i.test(wxStr)) est = 8;
          else if (code >= 2 || /cloud|overcast|fog/i.test(wxStr)) est = 5;
          else if (code === 0 || code === 1 || /clear|sun|fair|\d+°/i.test(wxStr)) est = 4;
          if (est > 0) {
            wind = {
              mph: est,
              dir: dirSign,
              arrow: dirSign > 0 ? '↗' : '↖',
              label: est + ' MPH ' + (dirSign > 0 ? '↗' : '↖') + ' · EST',
              shortLabel: est + ' MPH ' + (dirSign > 0 ? '↗' : '↖') + ' · EST',
              tag: 'EST',
              source: 'est',
            };
            break;
          }
        }
      }

      return { team: teamInfo, wind };
    },

    getAttemptParams({ skill, runMakes, currentDist, spot, context }) {
      const s = clamp(skill, 0.02, 0.98);
      const m = Math.max(0, runMakes || 0);
      const spInfo = SPOT_META[spot] || SPOT_META.middle;

      // Segment 1 (0-15 makes): wider skill gap across 51-75% (floor 0.02 -> ~52-55% sloppy; cap 0.98 -> ~73-74.5% skilled)
      let aimWindow = lerp(0.370, 0.149, s);
      let aimSpeed = lerp(0.80, 1.81, s);
      let powerWindow = lerp(0.346, 0.169, s);
      let powerSpeed = lerp(0.82, 1.91, s);
      let windScale = lerp(0.34, 1.16, s);
      let gustSigma = lerp(0.155, 0.568, Math.pow(clamp((s - 0.15) / 0.83, 0, 1), 1.15));
      let angleFactor = spInfo.angleTight;

      // Hard ramp endpoints: make 40 (<50% skilled) -> make 60 (~10% skilled, never 0%)
      const t40 = { aimW: 0.084, aimS: 2.16, powW: 0.098, powS: 2.26, wind: 1.56, gust: 0.82, ang: 0.85 };
      const t60 = { aimW: 0.052, aimS: 2.76, powW: 0.062, powS: 2.86, wind: 1.96, gust: 1.22, ang: 0.80 };

      // Segment 2 (16-40 makes): ramp smoothly FROM this player's own make-15 params (zero cliff!)
      if (m > 15 && m <= 40) {
        const r1 = (m - 15) / 25;
        aimWindow = lerp(aimWindow, t40.aimW, r1);
        aimSpeed = lerp(aimSpeed, t40.aimS, r1);
        powerWindow = lerp(powerWindow, t40.powW, r1);
        powerSpeed = lerp(powerSpeed, t40.powS, r1);
        windScale = lerp(windScale, t40.wind, r1);
        gustSigma = lerp(gustSigma, t40.gust, r1);
        angleFactor = spot === 'middle' ? 1.0 : lerp(spInfo.angleTight, t40.ang, r1);
      } else if (m > 40) {
        // Segment 3 (41-60) -> smooth taper to ~10% at 60; Segment 4 (60+) -> plateau ~10% (never 0%)
        const r2 = clamp((m - 40) / 20, 0, 1);
        aimWindow = lerp(t40.aimW, t60.aimW, r2);
        aimSpeed = lerp(t40.aimS, t60.aimS, r2);
        powerWindow = lerp(t40.powW, t60.powW, r2);
        powerSpeed = lerp(t40.powS, t60.powS, r2);
        windScale = lerp(t40.wind, t60.wind, r2);
        gustSigma = lerp(t40.gust, t60.gust, r2);
        angleFactor = spot === 'middle' ? 1.0 : lerp(t40.ang, t60.ang, r2);
      }

      // Side hash angles slightly tighten the effective upright window
      aimWindow = clamp(aimWindow * angleFactor, 0.036, 0.62);

      const distance = clamp(Math.round(currentDist || 34), 26, 68);
      const minPower = clamp(0.36 + (distance - 26) * 0.0115, 0.36, 0.84);
      const sweetPowerLo = minPower;
      const sweetPowerHi = clamp(minPower + powerWindow, minPower + 0.044, 0.985);

      const rawMph = context && context.wind ? context.wind.mph : 0;
      const windDir = context && context.wind ? context.wind.dir : 0;
      const windTag = context && context.wind ? context.wind.tag : 'CALM';
      const windSource = context && context.wind ? context.wind.source : 'calm';
      const effMph = rawMph > 0 ? Math.round(clamp(rawMph * windScale, 1, 26)) : 0;

      // Crosswind drift in upright-half-width units (1.0 = edge of upright)
      // At high skill/late run, wind genuinely requires aiming into the breeze!
      const windDriftNorm = effMph > 0 ? windDir * (effMph / 13.5) * (distance / 42) * 0.76 : 0;
      const windDriftFt = +(windDriftNorm * 9.25).toFixed(1);

      // Ideal wind-compensated aim meter position (clamped inside playable track)
      const halfWin = Math.max(0.018, aimWindow / 2);
      const aimTarget = clamp(0.5 - windDriftNorm * halfWin, 0.14, 0.86);

      return {
        distance,
        spot,
        spotLabel: spInfo.label,
        spotShort: spInfo.short,
        spotXOff: spInfo.xOff,
        aimWindow,
        aimSpeed,
        aimTarget,
        powerWindow,
        powerSpeed,
        minPower,
        sweetPowerLo,
        sweetPowerHi,
        effMph,
        windDir,
        windTag,
        windSource,
        windDriftNorm,
        windDriftFt,
        gustSigma,
      };
    },

    evaluateShot({ aimPos, powerPos, params }) {
      const aimOffset = aimPos - 0.5;
      const halfWin = Math.max(0.018, params.aimWindow / 2);
      const aimNorm = aimOffset / halfWin;

      // Overpowering past sweetPowerHi adds realistic hook/slice spray
      const overAmt = Math.max(0, powerPos - params.sweetPowerHi);
      const overSpray = overAmt > 0 ? (aimOffset >= 0 ? 1 : -1) * (overAmt * 18.0) : 0;

      // Authentic stadium gust turbulence (near 0 at low skill, scales smoothly at high skill & 40-60+ makes)
      const gustX = params.gustSigma > 0 ? gaussRand() * params.gustSigma : 0;
      const finalXNorm = aimNorm + params.windDriftNorm + overSpray + gustX;

      // Clearance in yards relative to required power
      const gustLeg = params.gustSigma > 0 ? gaussRand() * (params.gustSigma * 1.1) : 0;
      const clearanceYds = +((powerPos - params.minPower) * 26 - Math.max(0, gustLeg)).toFixed(1);
      const apexFt = Math.round(30 + powerPos * 22 + (params.distance - 26) * 0.20);

      const goodLine = Math.abs(finalXNorm) <= 1.0;
      const goodDist = clearanceYds >= 0;
      const made = goodLine && goodDist;

      let reason = 'SPLIT UPRIGHTS';
      if (!goodDist) {
        reason = 'SHORT BY ' + Math.max(1, Math.round(Math.abs(clearanceYds))) + ' YDS';
      } else if (!goodLine) {
        reason = finalXNorm < 0 ? 'WIDE LEFT' : 'WIDE RIGHT';
      } else if (Math.abs(finalXNorm) <= 0.25) {
        reason = 'SPLIT CENTER';
      } else if (Math.abs(finalXNorm) >= 0.82) {
        reason = 'DOINKED IN!';
      }

      return {
        made,
        reason,
        points: 0, // filled by engine using 3 * combo
        distance: params.distance,
        spot: params.spot,
        spotLabel: params.spotLabel,
        aimPos,
        powerPos,
        aimNorm,
        finalXNorm,
        clearanceYds,
        apexFt,
        windDriftFt: params.windDriftFt,
        effMph: params.effMph,
        windDir: params.windDir,
        windTag: params.windTag,
        windSource: params.windSource,
      };
    },

    drawStage(ctx, w, h, st) {
      const ctxInfo = st.context || { team: { nick: 'STADIUM', hex: '#2563eb' }, wind: { mph: 0, dir: 0 } };
      const teamHex = ctxInfo.team.hex || '#2563eb';
      const teamNick = ctxInfo.team.nick || 'STADIUM';
      const p = st.params || { distance: 35, spot: 'middle', spotLabel: 'MIDDLE', spotXOff: 0, effMph: 0, windDir: 0, aimWindow: 0.24 };
      const horizonY = Math.round(h * 0.45);
      const ezH = Math.round(h * 0.095);
      const ribH = Math.max(12, Math.round(h * 0.038));

      // 1. Broadcast Night Sky + subtle team-colored stadium wash at horizon
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, '#050a16');
      skyGrad.addColorStop(0.68, '#0c172c');
      skyGrad.addColorStop(1, '#14233f');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, horizonY);

      ctx.save();
      ctx.globalAlpha = 0.22;
      const glow = ctx.createRadialGradient(w * 0.5, horizonY * 0.88, 12, w * 0.5, horizonY * 0.88, w * 0.48);
      glow.addColorStop(0, teamHex);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, horizonY);
      ctx.restore();

      // Stadium deck arcs
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, horizonY * 0.66);
      ctx.quadraticCurveTo(w * 0.5, horizonY * 0.52, w, horizonY * 0.66);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.beginPath();
      ctx.moveTo(0, horizonY * 0.82);
      ctx.quadraticCurveTo(w * 0.5, horizonY * 0.73, w, horizonY * 0.82);
      ctx.stroke();

      // Team-accented stadium LED ribbon background
      ctx.fillStyle = teamHex;
      ctx.fillRect(0, horizonY - ribH, w, ribH);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(0, horizonY - ribH, w, ribH);

      // 2. Emerald Field Turf + Look A Team-Colored Painted End Zone
      const turfGrad = ctx.createLinearGradient(0, horizonY, 0, h);
      turfGrad.addColorStop(0, '#0f6a37');
      turfGrad.addColorStop(0.5, '#0b522a');
      turfGrad.addColorStop(1, '#073b1d');
      ctx.fillStyle = turfGrad;
      ctx.fillRect(0, horizonY, w, h - horizonY);

      // Painted end zone in team color
      ctx.save();
      ctx.fillStyle = teamHex;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, horizonY, w, ezH);
      ctx.globalAlpha = 0.26;
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, horizonY, w, ezH);
      ctx.restore();

      // Goal line, yard lines, hash marks & perspective sidelines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.90)';
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, horizonY); ctx.lineTo(w, horizonY); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, horizonY + ezH); ctx.lineTo(w, horizonY + ezH); ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i <= 4; i++) {
        const y = horizonY + ezH + (h - horizonY - ezH) * (i / 4.4);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        // Hash tick pairs on left & right hash lanes
        const spread = 0.14 + (i / 4.4) * 0.09;
        ctx.beginPath();
        ctx.moveTo(w * (0.5 - spread), y - 4); ctx.lineTo(w * (0.5 - spread), y + 4);
        ctx.moveTo(w * (0.5 + spread), y - 4); ctx.lineTo(w * (0.5 + spread), y + 4);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
      ctx.beginPath(); ctx.moveTo(w * 0.14, horizonY); ctx.lineTo(w * 0.01, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w * 0.86, horizonY); ctx.lineTo(w * 0.99, h); ctx.stroke();

      // 3. Virtual Cyan Attempt Line (pill drawn in Step 7 above tracer & ball so zero text overlap!)
      const kickY = Math.round(h * 0.77);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(w * 0.07, kickY); ctx.lineTo(w * 0.93, kickY); ctx.stroke();

      // Geometry for goalposts & ball start (varied by Left / Middle / Right hash!)
      const distScale = clamp(1.06 - (p.distance - 26) * 0.0085, 0.72, 1.06);
      const postHalfW = Math.round(Math.min(w * 0.14, 92) * distScale);
      const postTopY = Math.round(horizonY - h * 0.30 * distScale);
      const crossbarY = Math.round(horizonY - h * 0.105 * distScale);
      const postBaseY = Math.round(horizonY + 2);
      const postCX = w * 0.5;
      const barW = Math.max(6, Math.round(8.5 * distScale));
      const ballStartX = Math.round(postCX + p.spotXOff * w);
      const ballStartY = kickY;

      // 4. Draw Aim Guide / Dashed Flight Tracer UNDER Ribbon, End-Zone & Attempt Labels (zero text overlap!)
      let ballDraw = null;
      if (st.phase === 'aim' || st.phase === 'power') {
        const halfWin = Math.max(0.018, p.aimWindow / 2);
        const aimNorm = (st.aimPos - 0.5) / halfWin;
        const targetX = postCX + clamp(aimNorm, -1.9, 1.9) * postHalfW;
        const targetY = crossbarY - (crossbarY - postTopY) * 0.48;

        ctx.save();
        ctx.setLineDash([7, 7]);
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = st.phase === 'power' ? 'rgba(74, 222, 128, 0.85)' : 'rgba(125, 211, 252, 0.72)';
        ctx.beginPath();
        ctx.moveTo(ballStartX, ballStartY);
        ctx.quadraticCurveTo((ballStartX + targetX) * 0.5, horizonY + 12, targetX, targetY);
        ctx.stroke();
        ctx.restore();
        ballDraw = { x: ballStartX, y: ballStartY, scale: 1.02, rot: 0 };
      } else if ((st.phase === 'flight' || st.phase === 'result' || st.phase === 'gameover') && st.lastShot) {
        const shot = st.lastShot;
        const tMax = st.phase === 'flight' ? st.flightT : 1;
        const endX = postCX + clamp(shot.finalXNorm, -2.1, 2.1) * postHalfW;
        const endY = shot.clearanceYds >= 0
          ? clamp(crossbarY - (crossbarY - postTopY) * clamp(0.28 + shot.clearanceYds * 0.055, 0.16, 0.86), postTopY + 8, crossbarY - 8)
          : clamp(crossbarY + Math.min(34, Math.abs(shot.clearanceYds) * 4.5), crossbarY + 6, postBaseY + 12);
        const ctrlX = (ballStartX + endX) * 0.5 - (shot.windDriftFt / 9.25) * postHalfW * 0.45;
        const ctrlY = Math.min(ballStartY, endY) - Math.round(h * 0.18);

        const steps = 28;
        const maxStep = Math.max(1, Math.round(steps * tMax));
        ctx.save();
        ctx.lineCap = 'round';
        const traceGrad = ctx.createLinearGradient(ballStartX, ballStartY, endX, endY);
        traceGrad.addColorStop(0, '#38bdf8');
        traceGrad.addColorStop(0.5, '#fde047');
        traceGrad.addColorStop(1, shot.made ? '#4ade80' : '#fb923c');
        ctx.strokeStyle = traceGrad;
        ctx.lineWidth = 4.6;
        ctx.setLineDash([9, 6]);
        ctx.beginPath();
        for (let i = 0; i <= maxStep; i++) {
          const u = i / steps;
          const inv = 1 - u;
          const px = inv * inv * ballStartX + 2 * inv * u * ctrlX + u * u * endX;
          const py = inv * inv * ballStartY + 2 * inv * u * ctrlY + u * u * endY;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();

        // Kick-spot marker ring on attempt line
        ctx.fillStyle = '#070d19';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(ballStartX, ballStartY, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

        const inv = 1 - tMax;
        const bx = inv * inv * ballStartX + 2 * inv * tMax * ctrlX + tMax * tMax * endX;
        const by = inv * inv * ballStartY + 2 * inv * tMax * ctrlY + tMax * tMax * endY;
        const bScale = 1.02 - tMax * 0.44;
        const spin = isReducedMotion() ? 0.12 : (tMax * 7.5);
        ballDraw = { x: bx, y: by, scale: bScale, rot: Math.sin(spin) * 0.25 };
      }

      // 5. Golden Goalposts + Team Base Pad + Wind Ribbons
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = barW + 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(postCX, postBaseY); ctx.lineTo(postCX, crossbarY);
      ctx.moveTo(postCX - postHalfW, postTopY); ctx.lineTo(postCX - postHalfW, crossbarY);
      ctx.lineTo(postCX + postHalfW, crossbarY); ctx.lineTo(postCX + postHalfW, postTopY);
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = barW;
      ctx.beginPath();
      ctx.moveTo(postCX, postBaseY); ctx.lineTo(postCX, crossbarY);
      ctx.moveTo(postCX - postHalfW, postTopY); ctx.lineTo(postCX - postHalfW, crossbarY);
      ctx.lineTo(postCX + postHalfW, crossbarY); ctx.lineTo(postCX + postHalfW, postTopY);
      ctx.stroke();

      ctx.fillStyle = teamHex;
      ctx.beginPath();
      ctx.roundRect(postCX - barW * 0.9, postBaseY - Math.round(h * 0.052), barW * 1.8, Math.round(h * 0.052), 4);
      ctx.fill();

      const flutter = isReducedMotion() || p.effMph <= 0 ? 0 : Math.sin(st.clock * (4 + p.effMph * 0.35)) * 4;
      const ribLen = p.effMph > 0 ? clamp(15 + p.effMph * 1.4, 15, 40) : 11;
      const ribDir = p.effMph > 0 ? (p.windDir || 1) : 0;
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3.2;
      for (const sx of [postCX - postHalfW, postCX + postHalfW]) {
        ctx.beginPath();
        ctx.moveTo(sx, postTopY);
        if (ribDir === 0) ctx.lineTo(sx, postTopY + ribLen);
        else ctx.quadraticCurveTo(sx + ribDir * ribLen * 0.55, postTopY - 4 + flutter * 0.5, sx + ribDir * ribLen, postTopY + 3 + flutter);
        ctx.stroke();
      }

      // 6. Football (drawn before all lettering/stencils so ball & tracer never cover any text in flight!)
      if (ballDraw) drawFootball(ctx, ballDraw.x, ballDraw.y, ballDraw.scale, ballDraw.rot);

      // 7. All Stage Lettering Drawn LAST (above ball & tracer: 100% readable mid-flight!)
      const ribFont = Math.max(9, Math.round(ribH * 0.56));
      ctx.font = '850 ' + ribFont + 'px system-ui, -apple-system, sans-serif';
      ctx.textBaseline = 'middle';
      const drawBackedLabel = (txt, cx, cy, padX, bgAlpha) => {
        const lw = ctx.measureText(txt).width + padX * 2;
        const lh = Math.max(ribH - 2, ribFont + 6);
        ctx.fillStyle = 'rgba(7, 13, 25, ' + bgAlpha + ')';
        ctx.beginPath();
        ctx.roundRect(cx - lw / 2, cy - lh / 2, lw, lh, 5);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        ctx.textAlign = 'center';
        ctx.fillText(txt, cx, cy + 0.5);
      };
      // Wing-aligned ribbon labels stay completely clear of the center flight corridor
      drawBackedLabel('★ ' + teamNick, Math.round(w * 0.19), horizonY - ribH * 0.5, 8, 0.80);
      drawBackedLabel(p.distance + ' YD · ' + p.spotShort, Math.round(w * 0.81), horizonY - ribH * 0.5, 8, 0.80);

      // End-zone team nameplate with opaque team-tinted backing drawn above ball & tracer
      const ezFont = Math.max(12, Math.round(ezH * 0.52));
      ctx.font = '900 ' + ezFont + 'px system-ui, -apple-system, sans-serif';
      const ezTxt = teamNick.split('').join(' ');
      const ezW = ctx.measureText(ezTxt).width + 24;
      const ezCy = horizonY + ezH * 0.52;
      ctx.save();
      ctx.fillStyle = teamHex;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.roundRect(postCX - ezW / 2, ezCy - ezFont * 0.62, ezW, ezFont * 1.24, 6);
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ezTxt, postCX, ezCy);
      ctx.restore();

      // Virtual attempt-line yardage/hash pill drawn above tracer & ball
      const tagTxt = p.distance + ' YD · ' + (w < 430 ? p.spotShort : p.spotLabel);
      ctx.font = '850 ' + Math.max(9.5, Math.round(w < 460 ? 10 : 12)) + 'px system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(tagTxt).width + 16;
      const th = 21;
      const tx = p.spot === 'left' ? Math.round(w * 0.92 - tw) : Math.round(w * 0.08);
      const ty = kickY - th / 2;
      ctx.fillStyle = 'rgba(7, 13, 25, 0.92)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(tx, ty, tw, th, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagTxt, tx + tw / 2, kickY + 0.5);
    },
  };

  function drawFootball(ctx, x, y, scale, rot) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#7c2d12';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -7); ctx.lineTo(0, 7);
    for (const ly of [-4, 0, 4]) { ctx.moveTo(-3.5, ly); ctx.lineTo(3.5, ly); }
    ctx.stroke();
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 3. MODAL UI SHELL, EVENT LOOP & TV-REMOTE / KEYBOARD CONTROLS
  // ---------------------------------------------------------------------------
  const engine = createTimingEngine(footballSkin);
  let modal = null;
  let canvas = null;
  let ctx2d = null;
  let isOpen = false;
  let rafId = 0;
  let lastTs = 0;
  let lastComboStamp = -1;
  let els = {};

  function buildModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'ck-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Clutch Kick');
    modal.hidden = true;
    modal.innerHTML = ''
      + '<div class="ck-shell">'
      +   '<div class="ck-hdr">'
      +     '<div class="ck-brand">'
      +       '<span class="ck-dot" aria-hidden="true"></span>'
      +       '<span class="ck-title">Clutch Kick</span>'
      +       '<span class="ck-sub" id="ck-sub">Broadcast Kick Replay · 3-Strike Endless Run</span>'
      +     '</div>'
      +     '<div class="ck-hdr-right">'
      +       '<span class="ck-strikes" id="ck-strikes" aria-label="Strikes"><span>Misses</span><i class="ck-spip"></i><i class="ck-spip"></i><i class="ck-spip"></i></span>'
      +       '<span class="ck-badge" id="ck-badge">BROADCAST REPLAY</span>'
      +       '<button type="button" class="ck-close" id="ck-close-btn" aria-label="Close Clutch Kick">✕ Close</button>'
      +     '</div>'
      +   '</div>'
      +   '<div class="ck-stage" id="ck-stage">'
      +     '<canvas id="ck-canvas"></canvas>'
      +     '<div class="ck-hud-top">'
      +       '<span class="ck-pill" id="ck-hud-dist">● 35 YD · MIDDLE</span>'
      +       '<span class="ck-pill ck-pill-wind" id="ck-hud-wind">💨 CALM · NO WX</span>'
      +     '</div>'
      +     '<div class="ck-callouts" id="ck-callouts" hidden>'
      +       '<div class="ck-callout is-clear"><b id="ck-c-clear">CLEARANCE +0.0 YDS</b><small id="ck-c-apex">APEX 40 FT · SPLIT CENTER</small></div>'
      +       '<div class="ck-callout"><b id="ck-c-drift">WIND DRIFT 0.0 FT</b><small id="ck-c-wsrc">CALM · NO WX</small></div>'
      +     '</div>'
      +     '<div class="ck-banner is-good" id="ck-banner" hidden>✓ IT\'S GOOD!</div>'
      +     '<div class="ck-summary" id="ck-summary" hidden>'
      +       '<div class="ck-sum-card">'
      +         '<div class="ck-sum-kicker" id="ck-sum-kicker">RUN COMPLETE · 3 STRIKES</div>'
      +         '<div class="ck-sum-title" id="ck-sum-title">Final Broadcast Summary</div>'
      +         '<div class="ck-sum-grid">'
      +           '<div class="ck-sum-box is-pts"><small>Points</small><b id="ck-sum-pts">0</b></div>'
      +           '<div class="ck-sum-box"><small>Makes</small><b id="ck-sum-makes">0</b></div>'
      +           '<div class="ck-sum-box"><small>Longest Kick</small><b id="ck-sum-long">—</b></div>'
      +           '<div class="ck-sum-box is-best"><small>Best Run</small><b id="ck-sum-best">0</b></div>'
      +         '</div>'
      +         '<div class="ck-sum-note">Saved on device only · Press Tap, Space or OK to kick again</div>'
      +       '</div>'
      +     '</div>'
      +   '</div>'
      +   '<div class="ck-bug">'
      +     '<div class="ck-stats">'
      +       '<div class="ck-stat is-score"><small>Score</small><b id="ck-s-score">0</b><em id="ck-s-makes">0 MADE</em></div>'
      +       '<div class="ck-stat is-combo" id="ck-combo-box"><small>Combo</small><b id="ck-s-combo">x1</b><em id="ck-s-combo-sub">COMBO</em></div>'
      +       '<div class="ck-stat"><small>Kick</small><b id="ck-s-dist">35 YD</b><em id="ck-s-spot">MIDDLE</em></div>'
      +       '<div class="ck-stat is-best"><small>Best</small><b id="ck-s-best">0</b><em id="ck-s-long">LONG —</em></div>'
      +     '</div>'
      +     '<div class="ck-meters">'
      +       '<div class="ck-mrow">'
      +         '<div class="ck-mlbl"><span>1 · Aim</span><em id="ck-aim-lbl">TAP / OK TO LOCK</em></div>'
      +         '<div class="ck-track is-aim"><span class="ck-sweet" id="ck-aim-sweet"></span><span class="ck-wind-hint" id="ck-aim-hint" hidden></span><span class="ck-needle" id="ck-aim-needle"></span></div>'
      +       '</div>'
      +       '<div class="ck-mrow">'
      +         '<div class="ck-mlbl"><span>2 · Power</span><em id="ck-pwr-lbl" class="is-dim">NEXT: POWER</em></div>'
      +         '<div class="ck-track is-pwr"><span class="ck-sweet" id="ck-pwr-sweet"></span><span class="ck-needle" id="ck-pwr-needle"></span></div>'
      +       '</div>'
      +     '</div>'
      +     '<div class="ck-cta-col">'
      +       '<button type="button" class="ck-action" id="ck-action-btn">⚡ Lock Aim</button>'
      +       '<div class="ck-foot-note">Tap, Space or TV OK · Saved on device only</div>'
      +     '</div>'
      +   '</div>'
      + '</div>';

    document.body.appendChild(modal);
    canvas = modal.querySelector('#ck-canvas');
    ctx2d = canvas.getContext('2d');
    els = {
      stage: modal.querySelector('#ck-stage'),
      badge: modal.querySelector('#ck-badge'),
      strikes: modal.querySelector('#ck-strikes'),
      closeBtn: modal.querySelector('#ck-close-btn'),
      hudDist: modal.querySelector('#ck-hud-dist'),
      hudWind: modal.querySelector('#ck-hud-wind'),
      callouts: modal.querySelector('#ck-callouts'),
      cClear: modal.querySelector('#ck-c-clear'),
      cApex: modal.querySelector('#ck-c-apex'),
      cDrift: modal.querySelector('#ck-c-drift'),
      cWsrc: modal.querySelector('#ck-c-wsrc'),
      banner: modal.querySelector('#ck-banner'),
      summary: modal.querySelector('#ck-summary'),
      sumKicker: modal.querySelector('#ck-sum-kicker'),
      sumTitle: modal.querySelector('#ck-sum-title'),
      sumPts: modal.querySelector('#ck-sum-pts'),
      sumMakes: modal.querySelector('#ck-sum-makes'),
      sumLong: modal.querySelector('#ck-sum-long'),
      sumBest: modal.querySelector('#ck-sum-best'),
      sScore: modal.querySelector('#ck-s-score'),
      sMakes: modal.querySelector('#ck-s-makes'),
      comboBox: modal.querySelector('#ck-combo-box'),
      sCombo: modal.querySelector('#ck-s-combo'),
      sComboSub: modal.querySelector('#ck-s-combo-sub'),
      sDist: modal.querySelector('#ck-s-dist'),
      sSpot: modal.querySelector('#ck-s-spot'),
      sBest: modal.querySelector('#ck-s-best'),
      sLong: modal.querySelector('#ck-s-long'),
      aimLbl: modal.querySelector('#ck-aim-lbl'),
      pwrLbl: modal.querySelector('#ck-pwr-lbl'),
      aimSweet: modal.querySelector('#ck-aim-sweet'),
      aimHint: modal.querySelector('#ck-aim-hint'),
      pwrSweet: modal.querySelector('#ck-pwr-sweet'),
      aimNeedle: modal.querySelector('#ck-aim-needle'),
      pwrNeedle: modal.querySelector('#ck-pwr-needle'),
      actionBtn: modal.querySelector('#ck-action-btn'),
    };

    els.closeBtn.addEventListener('click', close);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) close();
    });
    els.stage.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      e.preventDefault();
      handleTrigger();
    });
    els.actionBtn.addEventListener('click', (e) => {
      e.preventDefault();
      handleTrigger();
    });

    return modal;
  }

  function resizeCanvas() {
    if (!canvas || !els.stage) return { w: 640, h: 360 };
    const rect = els.stage.getBoundingClientRect();
    const cssW = Math.max(220, Math.round(rect.width || 640));
    const cssH = Math.max(150, Math.round(rect.height || 360));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: cssW, h: cssH };
  }

  function syncUI() {
    if (!modal || !isOpen) return;
    const st = engine.state;
    const sv = engine.saved;
    const p = st.params;
    const team = st.context && st.context.team ? st.context.team : { abbr: 'LIVE', nick: 'STADIUM', hex: '#2563eb', source: 'neutral' };
    const wind = st.context && st.context.wind ? st.context.wind : { mph: 0, arrow: '•', label: 'CALM · NO WX', tag: 'CALM', source: 'calm' };
    const compactHud = (window.innerWidth || 999) < 520 || (window.innerHeight || 999) <= 500;

    modal.style.setProperty('--ck-team', team.hex);
    els.badge.textContent = team.source === 'fav'
      ? ('★ ' + team.abbr + ' · REPLAY')
      : team.source === 'featured'
        ? (team.abbr + ' · REPLAY')
        : 'BROADCAST REPLAY';

    // 3-strike pips
    const pips = els.strikes.querySelectorAll('.ck-spip');
    pips.forEach((pip, idx) => pip.classList.toggle('is-hit', idx < st.strikes));

    els.hudDist.textContent = compactHud
      ? ('● ' + p.distance + ' YD · ' + p.spotShort)
      : ('● ' + p.distance + ' YD · ' + p.spotLabel);
    const wTag = p.windTag === 'WX' ? 'WX' : 'EST';
    els.hudWind.textContent = p.effMph > 0
      ? ('💨 ' + p.effMph + ' MPH ' + (p.windDir > 0 ? '↗' : '↖') + ' · ' + wTag)
      : ('💨 ' + (compactHud ? 'CALM' : wind.label));

    // Score, Combo (xN COMBO), Kick Distance/Spot, Best Points + Longest Kick subline
    els.sScore.textContent = st.score.toLocaleString();
    els.sMakes.textContent = st.runMakes + ' MADE';
    els.sCombo.textContent = 'x' + st.combo;
    els.sComboSub.textContent = st.comboEvt === 'reset' ? 'RESET' : 'COMBO';
    if (st.lastPhaseAt !== lastComboStamp) {
      lastComboStamp = st.lastPhaseAt;
      els.comboBox.classList.remove('ck-combo-pop', 'ck-combo-reset');
      if (st.comboEvt === 'up' && !isReducedMotion()) {
        void els.comboBox.offsetWidth;
        els.comboBox.classList.add('ck-combo-pop');
      } else if (st.comboEvt === 'reset') {
        els.comboBox.classList.add('ck-combo-reset');
      }
    }

    const dispDist = (st.phase === 'result' && st.lastShot && st.lastShot.nextDistance ? st.lastShot.nextDistance : p.distance);
    els.sDist.textContent = dispDist + ' YD';
    els.sSpot.textContent = p.spotShort;
    els.sBest.textContent = sv.bestScore > 0 ? sv.bestScore.toLocaleString() : '0';
    els.sLong.textContent = sv.bestDist > 0 ? ('LONG ' + sv.bestDist + ' YD') : 'LONG —';

    // Sweet-spot highlight bands + light wind-compensation hint on Aim track
    const aimW = clamp(p.aimWindow * 100, 4, 62);
    els.aimSweet.style.left = (50 - aimW / 2) + '%';
    els.aimSweet.style.width = aimW + '%';
    if (p.effMph >= 3) {
      els.aimHint.hidden = false;
      els.aimHint.style.left = (clamp(p.aimTarget, 0.08, 0.92) * 100) + '%';
    } else {
      els.aimHint.hidden = true;
    }

    const pwrLo = clamp(p.sweetPowerLo * 100, 30, 88);
    const pwrHi = clamp(p.sweetPowerHi * 100, pwrLo + 4, 99);
    els.pwrSweet.style.left = pwrLo + '%';
    els.pwrSweet.style.width = (pwrHi - pwrLo) + '%';

    els.aimNeedle.style.left = (clamp(st.aimPos, 0, 1) * 100) + '%';
    els.pwrNeedle.style.left = (clamp(st.powerPos, 0, 1) * 100) + '%';

    const windHintCue = p.effMph >= 3 ? (p.windDir > 0 ? 'AIM LEFT ↖' : 'AIM RIGHT ↗') : 'TAP / OK TO LOCK';

    // Phase-specific UI
    if (st.phase === 'aim') {
      els.aimLbl.textContent = windHintCue;
      els.aimLbl.className = 'is-warn';
      els.pwrLbl.textContent = 'NEXT: POWER';
      els.pwrLbl.className = 'is-dim';
      els.actionBtn.textContent = '⚡ Lock Aim (' + p.distance + ' YD)';
      els.callouts.hidden = true;
      els.banner.hidden = true;
      els.summary.hidden = true;
    } else if (st.phase === 'power') {
      els.aimLbl.textContent = 'AIM LOCKED ✓';
      els.aimLbl.className = '';
      els.pwrLbl.textContent = Math.round(st.powerPos * 100) + '% · TAP TO KICK!';
      els.pwrLbl.className = 'is-warn';
      els.actionBtn.textContent = '⚡ Kick Now!';
      els.callouts.hidden = true;
      els.banner.hidden = true;
      els.summary.hidden = true;
    } else if (st.phase === 'flight') {
      els.aimLbl.textContent = 'AIM LOCKED ✓';
      els.aimLbl.className = '';
      els.pwrLbl.textContent = Math.round(st.powerPos * 100) + '% · IN FLIGHT';
      els.pwrLbl.className = '';
      els.actionBtn.textContent = 'Kicking…';
      els.callouts.hidden = true;
      els.banner.hidden = true;
      els.summary.hidden = true;
    } else if (st.phase === 'result' && st.lastShot) {
      const sh = st.lastShot;
      els.aimLbl.textContent = sh.reason;
      els.aimLbl.className = sh.made ? '' : 'is-warn';
      els.pwrLbl.textContent = Math.round(sh.powerPos * 100) + '% · ' + (sh.clearanceYds >= 0 ? ('+' + sh.clearanceYds.toFixed(1) + ' YD') : ('SHORT ' + Math.abs(sh.clearanceYds).toFixed(1) + ' YD'));
      els.pwrLbl.className = sh.made ? '' : 'is-warn';
      const nextYd = sh.nextDistance || p.distance;
      els.actionBtn.textContent = '⚡ Next Kick (' + nextYd + ' YD)';

      els.cClear.textContent = sh.clearanceYds >= 0
        ? ('CLEARANCE +' + sh.clearanceYds.toFixed(1) + ' YDS')
        : ('SHORT BY ' + Math.abs(sh.clearanceYds).toFixed(1) + ' YDS');
      els.cApex.textContent = 'APEX ' + sh.apexFt + ' FT · ' + sh.reason;
      const sign = sh.windDriftFt > 0 ? '+' : '';
      els.cDrift.textContent = sh.effMph > 0
        ? ('WIND DRIFT ' + sign + sh.windDriftFt.toFixed(1) + ' FT ' + (sh.windDir > 0 ? '↗' : '↖'))
        : 'WIND DRIFT 0.0 FT';
      els.cWsrc.textContent = sh.effMph > 0
        ? (sh.effMph + ' MPH · ' + (sh.windTag === 'WX' ? 'WX' : 'EST FROM WX'))
        : 'CALM · NO WX';
      els.callouts.hidden = false;

      els.banner.className = 'ck-banner ' + (sh.made ? 'is-good' : 'is-miss');
      els.banner.textContent = sh.made
        ? (compactHud
            ? ('✓ GOOD! · ' + sh.distance + ' YDS · +' + sh.points + ' (x' + sh.comboUsed + ')')
            : ('✓ IT\'S GOOD! · ' + sh.distance + ' YDS · +' + sh.points + ' PTS (x' + sh.comboUsed + ' COMBO)'))
        : (compactHud
            ? ('✕ ' + sh.reason + ' · STRIKE ' + st.strikes + '/3')
            : ('✕ ' + sh.reason + ' · ' + sh.distance + ' YDS · STRIKE ' + st.strikes + '/3 · COMBO RESET'));
      els.banner.hidden = false;
      els.summary.hidden = true;
    } else if (st.phase === 'gameover') {
      els.aimLbl.textContent = st.lastShot ? st.lastShot.reason : 'RUN COMPLETE';
      els.aimLbl.className = 'is-warn';
      els.pwrLbl.textContent = '3 STRIKES';
      els.pwrLbl.className = 'is-warn';
      els.actionBtn.textContent = '⚡ Kick Again';
      els.callouts.hidden = true;
      els.banner.hidden = true;
      els.sumKicker.textContent = st.isNewBestRun ? '🏆 NEW BEST RUN · 3 STRIKES' : 'RUN COMPLETE · 3 STRIKES';
      els.sumTitle.textContent = st.runMakes + ' Made · ' + st.score.toLocaleString() + ' Points';
      els.sumPts.textContent = st.score.toLocaleString();
      els.sumMakes.textContent = String(st.runMakes);
      els.sumLong.textContent = st.runLongest > 0 ? (st.runLongest + ' YD') : '—';
      els.sumBest.textContent = sv.bestScore.toLocaleString();
      els.summary.hidden = false;
    }
  }

  function handleTrigger(force) {
    if (!isOpen) return null;
    const res = engine.trigger(force);
    if (res !== null) {
      syncUI();
      drawFrame();
    }
    return res;
  }

  function drawFrame() {
    if (!ctx2d || !isOpen) return;
    const { w, h } = resizeCanvas();
    engine.skin.drawStage(ctx2d, w, h, engine.state);
  }

  function tick(ts) {
    if (!isOpen) { rafId = 0; return; }
    const dt = lastTs ? (ts - lastTs) / 1000 : 0.016;
    lastTs = ts;
    engine.step(dt);
    syncUI();
    drawFrame();
    rafId = requestAnimationFrame(tick);
  }

  function onKeyDown(e) {
    if (!isOpen) return;
    if (e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    const k = e.key || '';
    const c = e.code || '';
    if (k === 'Escape' || k === 'BrowserBack' || (k === 'Backspace' && document.activeElement !== els.closeBtn)) {
      e.preventDefault();
      e.stopPropagation();
      close();
      return;
    }
    // TV remote OK / Select (Enter) & Desktop Space / K / ArrowUp
    if (k === ' ' || c === 'Space' || k === 'Enter' || c === 'NumpadEnter' || k === 'Select' || k === 'ArrowUp' || k === 'k' || k === 'K') {
      if (document.activeElement === els.closeBtn && (k === 'Enter' || c === 'NumpadEnter')) {
        e.preventDefault();
        close();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      handleTrigger(false);
    }
  }

  function onResize() {
    if (!isOpen) return;
    syncUI();
    drawFrame();
  }

  function open() {
    buildModal();
    if (isOpen) return;
    isOpen = true;
    modal.hidden = false;
    engine.startSession();
    syncUI();
    drawFrame();
    lastTs = 0;
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize, { passive: true });
    rafId = requestAnimationFrame(tick);
    try { els.actionBtn.focus({ preventScroll: true }); } catch {}
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    document.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('resize', onResize);
    if (modal) modal.hidden = true;
    const dockBtn = document.getElementById('ck-dock-btn');
    if (dockBtn) { try { dockBtn.focus({ preventScroll: true }); } catch {} }
  }

  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest && e.target.closest('#ck-dock-btn');
    if (!btn) return;
    e.preventDefault();
    open();
  });

  const api = {
    open,
    close,
    isOpen: () => isOpen,
    trigger: (force) => handleTrigger(!!force),
    getState: () => ({
      phase: engine.state.phase,
      score: engine.state.score,
      combo: engine.state.combo,
      streak: engine.state.streak,
      runMakes: engine.state.runMakes,
      runLongest: engine.state.runLongest,
      strikes: engine.state.strikes,
      distance: engine.state.params ? engine.state.params.distance : 0,
      spot: engine.state.params ? engine.state.params.spot : 'middle',
      params: engine.state.params ? Object.assign({}, engine.state.params) : null,
      team: engine.state.context ? engine.state.context.team : null,
      wind: engine.state.context ? engine.state.context.wind : null,
      saved: Object.assign({}, engine.saved, { history: engine.saved.history.slice() }),
      rafActive: !!rafId,
    }),
    
  };
  window.__clutchKick = api;
  if (typeof registerFeature === 'function') registerFeature('clutchKick', api);
})();
