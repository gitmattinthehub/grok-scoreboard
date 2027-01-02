'use strict';
// LK-SPLIT v2.12.0: js/ui/livepulse.js (livepulse-v3)

// === livepulse-v3 ===
(function v3LivePulseModule() {
  const AUTO_THEME_KEY = 'sb-auto-theme-v3';
  const THEME_META = [
    { id: 'midnight', name: 'Midnight Glass', sub: 'Signature jewel dark', bg: '#0b1220', acc: '#22d3ee' },
    { id: 'daylight', name: 'Daylight Studio', sub: 'Crisp sunlit light', bg: '#eef3f9', acc: '#0284c7' },
    { id: 'broadcast', name: 'Broadcast Desk', sub: 'Navy & TV gold', bg: '#07152e', acc: '#fbbf24' },
    { id: 'oled', name: 'OLED Pitch', sub: 'True black neon', bg: '#000000', acc: '#f43f5e' },
  ];

  // ---------- 1. Live Haptics (Android vibration pulses; audio removed) ----------
  const HAPTIC_PATTERNS = {
    score: [16], bigplay: [24, 40, 28, 40, 40], horn: [35, 30, 35], buzzer: [40, 35, 40], lead: [18, 32, 26],
    pitradio: [16, 28, 22], f1start: [14, 40, 14, 40, 14, 40, 40], ufc_bell: [22, 30, 22, 30, 32],
    ufc_ko: [32, 40, 40], ufc_clapper: [14, 24, 14, 24, 14], whistle: [22, 36, 30], swish: [14, 24, 20],
  };
  function liveHaptic(kind, force) {
    if (force) return;
    try { if (typeof triggerHaptic === 'function') triggerHaptic(HAPTIC_PATTERNS[kind] || [16]); } catch {}
  }
  window.__liveHaptic = liveHaptic;

  // ---------- 2. Big-Moment Jumbotron Engine + Ambient Stadium Flash ----------
  const jumboMap = new Map(); // sp:id -> { kicker, title, sub, color, at }
  const JUMBO_MS = 2200;
  let jumboCleanupT = 0;

  function fireAmbientFlash(color) {
    if (getSettings().effects === 'off' || reduceMotion()) return;
    let el = $('v3-ambient-flash');
    if (!el) {
      el = document.createElement('div');
      el.id = 'v3-ambient-flash';
      el.setAttribute('aria-hidden', 'true');
      document.body.appendChild(el);
    }
    el.style.setProperty('--flash-c', color || '#ef4444');
    el.classList.remove('fire');
    void el.offsetWidth;
    el.classList.add('fire');
  }

  function makeJumboMarkup(j, elMs) {
    return '<div class="v3-jumbo-fx" aria-hidden="true" style="--jc:' + esc(j.color || '#ef4444') + ';--jd:-' + Math.round(elMs || 0) + 'ms">'
      + '<span class="v3-jumbo-kicker">' + esc(j.kicker || 'BIG PLAY') + '</span>'
      + '<div class="v3-jumbo-title">' + esc(j.title) + '</div>'
      + (j.sub ? '<div class="v3-jumbo-sub">' + esc(j.sub) + '</div>' : '')
      + '</div>';
  }
  function findJumboTiles(key) {
    const kEsc = CSS.escape(key);
    return document.querySelectorAll('#list article.game[data-gid="' + kEsc + '"], #list .d3-tile[data-d3-key="' + kEsc + '"]');
  }
  function cleanupExpiredJumbos() {
    const now = Date.now();
    for (const [k, v] of jumboMap) {
      if (now - v.at >= JUMBO_MS) {
        jumboMap.delete(k);
        try {
          findJumboTiles(k).forEach(card => {
            card.querySelectorAll(':scope > .v3-jumbo-fx').forEach(n => n.remove());
            card.classList.remove('v3-has-jumbo');
          });
        } catch {}
      }
    }
  }
  function triggerJumbo(sp, id, payload) {
    if (typeof reduceMotion === 'function' && reduceMotion()) return;
    const key = (sp || sport) + ':' + String(id);
    const entry = { ...payload, at: Date.now() };
    jumboMap.set(key, entry);
    fireAmbientFlash(payload.color);
    try {
      findJumboTiles(key).forEach(card => {
        if (card.hasAttribute('data-jb-spoiler-reveal')) return;
        card.querySelectorAll(':scope > .v3-jumbo-fx').forEach(n => n.remove());
        card.classList.add('v3-has-jumbo');
        card.insertAdjacentHTML('afterbegin', makeJumboMarkup(entry, 0));
      });
    } catch {}
    clearTimeout(jumboCleanupT);
    jumboCleanupT = setTimeout(cleanupExpiredJumbos, JUMBO_MS + 60);
  }

  window.__v3JumboHTML = function (g, sp) {
    if (!g) return '';
    const key = (sp || g._laSport || sport) + ':' + String(g.id);
    const j = jumboMap.get(key);
    if (!j) return '';
    const el = Date.now() - j.at;
    if (el >= JUMBO_MS) { jumboMap.delete(key); return ''; }
    return makeJumboMarkup(j, el);
  };

  // ---------- 3. Single Bold Colorful Labeled Moment Strip (replaces badge soup!) ----------
  function pickPrimaryMoment(g, sp, ctx) {
    if (!g || g.state !== 'in') return null;
    const sit = liveSitLine(g) || g.sit?.play || '';
    const alert = sentientAlertLine(g, sp);
    const play = String(g.sit?.play || '');
    const cls = ctx?.laD?.cls || '';
    const fbImp = ctx?.fbImp;

    if (/la-pick6/.test(cls) || /pick[- ]?six/i.test(play))
      return { tag: '🚨 PICK-SIX', color: '#e11d48', ink: '#fff', text: play || sit || 'Defensive touchdown return!' };
    if (/la-slam/.test(cls) || /grand slam/i.test(play))
      return { tag: '💥 GRAND SLAM', color: '#eab308', ink: '#1c1000', text: play || sit || 'Bases cleared!' };
    if (fbImp)
      return { tag: fbImp.label, color: fbImp.kind === 'turnover' ? '#e11d48' : '#d97706', ink: '#fff', text: fbImp.detail || play || sit };
    if (/la-hat/.test(cls))
      return { tag: '🎩 HAT TRICK', color: '#06b6d4', ink: '#031521', text: play || sit || '3-goal performance!' };
    if (isRedZoneGame(g) || /la-rz/.test(cls))
      return { tag: '🏈 RED ZONE', color: '#dc2626', ink: '#fff', text: g.sit?.dd ? (g.sit.dd + (play ? ' · ' + play : '')) : (sit || 'Inside the 20') };
    if (sp === 'mlb' && /bases loaded/i.test(sit + ' ' + play))
      return { tag: '⚾ BASES LOADED', color: '#eab308', ink: '#1c1000', text: play || sit };
    if (sp === 'nhl' && (/la-pp/.test(cls) || /power play|\bpp\b/i.test(play + ' ' + sit)))
      return { tag: '⚡ POWER PLAY', color: '#0284c7', ink: '#fff', text: play || sit };
    if (/la-en/.test(cls) || /empty net/i.test(play))
      return { tag: '🥅 EMPTY NET', color: '#0891b2', ink: '#fff', text: play || sit };
    if (/UPSET/i.test(alert) || ctx?.upset)
      return { tag: '🚨 UPSET ALERT', color: '#9333ea', ink: '#fff', text: alert.replace(/^🚨\s*UPSET ALERT:\s*/i, '') || sit || g.detail };
    if (/la-run/.test(cls) || /run/i.test(play))
      return { tag: '🔥 SCORING RUN', color: '#ea580c', ink: '#fff', text: play || sit };
    if (/la-2min/.test(cls))
      return { tag: '⏱ 2-MIN DRILL', color: '#f59e0b', ink: '#1c1000', text: play || sit || g.detail };
    if (/la-ot/.test(cls) || laIsOT(g, sp))
      return { tag: '⚡ OVERTIME', color: '#d97706', ink: '#fff', text: play || sit || g.detail };
    if (isCrunchGame(g) || (ctx?.sw || 0) >= 75)
      return { tag: '🔥 DOWN TO THE WIRE', color: '#ea580c', ink: '#fff', text: play || sit || g.detail };
    if (sit)
      return { tag: '● LIVE PLAY', color: '#0284c7', ink: '#fff', text: sit };
    return null;
  }

  window.__v3MomentStripHTML = function (g, sp, ctx) {
    const m = pickPrimaryMoment(g, sp, ctx);
    if (!m) return '';
    return '<div class="v3-moment-strip" style="--ms-c:' + m.color + ';--ms-ink:' + m.ink + '">'
      + '<span class="v3-ms-badge">' + esc(m.tag) + '</span>'
      + '<span class="v3-ms-txt" title="' + esc(m.text) + '">' + esc(m.text) + '</span>'
      + '</div>';
  };

  // ---------- 4. Sleek Integrated Win-Prob Sparkline ----------
  function sparklineHTML(g, sp) {
    if (!g || g.state !== 'in' || !window.__wpHistory) return '';
    const key = (sp || g._laSport || sport) + ':' + g.id;
    const hist = window.__wpHistory.get(key);
    if (!hist || hist.length < 2) return '';
    const W = 120, H = 20, pad = 2, n = hist.length;
    const pts = hist.map((v, i) => [
      (pad + (i / (n - 1)) * (W - pad * 2)).toFixed(1),
      (pad + ((100 - v) / 100) * (H - pad * 2)).toFixed(1),
    ]);
    const poly = pts.map(p => p.join(',')).join(' ');
    const area = `${pad},${H - pad} ${poly} ${W - pad},${H - pad}`;
    const last = hist[n - 1], first = hist[0], diff = last - first;
    const colA = rtHex(g.teams?.[0]?.color) || '#38bdf8';
    const colH = rtHex(g.teams?.[1]?.color) || '#f97316';
    const leadCol = last >= 50 ? colH : colA;
    const leadName = last >= 50 ? (g.teams?.[1]?.name || 'HOME') : (g.teams?.[0]?.name || 'AWAY');
    const leadPct = last >= 50 ? last : (100 - last);
    const dCls = diff > 3 ? 'up' : diff < -3 ? 'dn' : 'flat';
    const dTxt = diff === 0 ? 'EVEN' : (diff > 0 ? '+' + diff + '% ' + (g.teams?.[1]?.name || '') : '+' + Math.abs(diff) + '% ' + (g.teams?.[0]?.name || ''));
    const lastPt = pts[pts.length - 1];
    return '<div class="v3-spark-row" style="--sp-c:' + leadCol + '" title="Live Win-Probability Momentum">'
      + '<span class="v3-spark-lbl"><i class="v3-spark-dot" aria-hidden="true"></i>' + esc(leadName) + ' ' + leadPct + '%</span>'
      + '<svg class="v3-spark-svg" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">'
      + '<line x1="0" y1="' + (H / 2) + '" x2="' + W + '" y2="' + (H / 2) + '" stroke="rgba(148,163,184,0.28)" stroke-dasharray="2 2" stroke-width="1"/>'
      + '<polygon points="' + area + '" fill="' + leadCol + '" fill-opacity="0.18"/>'
      + '<polyline points="' + poly + '" fill="none" stroke="' + leadCol + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<circle cx="' + lastPt[0] + '" cy="' + lastPt[1] + '" r="3" fill="' + leadCol + '"/>'
      + '</svg>'
      + '<span class="v3-spark-delta ' + dCls + '">' + esc(dTxt) + '</span>'
      + '</div>';
  }
  window.__v3SparklineHTML = sparklineHTML;

  // ---------- 4b. Live Football Mini Turf Visualizer (v2.3: sole field tracker, true ESPN yard-line math + drive trail) ----------
  // SD-99: yard-line marker badge + subtle painted yard numbers; special-teams modes (FG/XP, kickoff, punt).
  // All inputs come from the already-parsed g.sit (situation / lastPlay) — zero new API calls.
  function turfYardMarker(g, pos) {
    const s = g.sit || {};
    const [A, H] = g.teams || [];
    const aN = String(A?.name || 'AWY').toUpperCase(), hN = String(H?.name || 'HME').toUpperCase();
    let txt = String(s.posTxt || '').replace(/\s+/g, ' ').trim();
    if (!txt) { const m2 = /\b(?:at|on)\s+([A-Za-z0-9&.]{2,5}\s+\d{1,2}|50)\s*$/i.exec(String(s.ddLong || s.dd || '')); if (m2) txt = m2[1]; }
    const m = /^([A-Za-z0-9&.]{2,5})\s+(\d{1,2})$/.exec(txt);
    if (m) {
      const ab = m[1].toUpperCase(), n = +m[2];
      if (n === 50) return '50';
      if (n > 0 && n < 50) return ab + ' ' + n;
    } else if (/^50$|^midfield$/i.test(txt)) return '50';
    // Fallback: derive from field position (0 = away goal line, 100 = home goal line).
    const p = Math.round(pos);
    if (!Number.isFinite(p) || p <= 0 || p >= 100) return '';
    if (p === 50) return '50';
    return p < 50 ? aN + ' ' + p : hN + ' ' + (100 - p);
  }
  function turfKickState(g) {
    const s = g.sit || {};
    const dd = String(s.dd || s.ddLong || '').replace(/\s+/g, ' ').trim();
    // A live scrimmage down (1st–4th) always wins: revert to the normal field right away.
    if (/^(1st|2nd|3rd|4th)\b/i.test(dd) && !/kickoff|punt|field goal|extra point/i.test(dd)) return null;
    const pt = String(s.playType || '').toLowerCase();
    const pl = String(s.play || '').toLowerCase();
    const ddl = dd.toLowerCase();
    const now = ddl + ' | ' + pt;
    const all = now + ' | ' + pl;
    if (/two[- ]point|2-pt|2 point/.test(now)) return null;
    const num = re => { const m = re.exec(pl); return m ? m[1] : ''; };
    const koNow = /kickoff|onside/.test(now);
    // Field goal / extra point (checked before the broad kickoff heuristic, which treats "field goal" as a post-score kickoff cue)
    const xp = /extra point|\bpat\b|\bxp\b|point after/.test(all);
    const fg = /field goal|\bfg\b/.test(all);
    if ((xp || fg) && !koNow && !/\bpunt/.test(now)) {
      const isXP = xp && !/field goal/.test(now);
      const tag = isXP ? 'XP' : 'FG';
      if (/blocked/.test(all)) return { mode: 'fg', label: '🚫 ' + tag + ' BLOCKED' };
      if (/no good|missed|misses|wide (left|right)|\bshort\b/.test(all)) return { mode: 'fg', label: '❌ ' + tag + ' NO GOOD' };
      if (/\bgood\b/.test(all)) return { mode: 'fg', label: '✅ ' + tag + ' GOOD' };
      const y = isXP ? '' : (num(/(\d{1,2})\s*(?:yard|yd)\s*field goal/) || num(/field goal(?: attempt)?(?: from)?\s*(\d{1,2})\s*(?:yard|yd)/));
      return { mode: 'fg', label: '🦵 ' + (isXP ? 'EXTRA POINT' : 'FIELD GOAL') + (y ? ' · ' + y + ' YD' : '') };
    }
    // Punt
    if (/\bpunt/.test(now) || (/\bpunts?\b|fair catch|muffed punt/.test(pl) && !/kickoff|kicks off/.test(pl))) {
      if (/blocked/.test(all)) return { mode: 'punt', label: '🚫 BLOCKED PUNT' };
      if (/muffed punt/.test(all)) return { mode: 'punt', label: '🏈 MUFFED PUNT' };
      const y = num(/punts?\s+(\d{1,2})\s+yards/);
      if (y) return { mode: 'punt', label: '🏈 PUNT · ' + y + ' YD' };
      if (/fair catch/.test(all)) return { mode: 'punt', label: '🏈 FAIR CATCH' };
      return { mode: 'punt', label: '🏈 PUNT' };
    }
    // Kickoff
    if (/onside/.test(all)) return { mode: 'ko', label: '⚡ ONSIDE KICK' };
    if (koNow || /kickoff|kicks off|kicks\s+\d+\s+yards\s+from/.test(pl) || (typeof isKickoffState === 'function' && isKickoffState(g))) {
      if (/touchback/.test(all)) return { mode: 'ko', label: '⚡ TOUCHBACK' };
      return { mode: 'ko', label: '⚡ KICKOFF' };
    }
    return null;
  }
  function turfKickArt(mode, kickRight, spotPct) {
    const tgt = kickRight ? 97.2 : 2.8;
    const spot = Math.max(6, Math.min(94, +spotPct));
    let d = '', col = '#fde047';
    if (mode === 'fg') {
      // Low, flat kick arc from the spot of the kick up toward the uprights.
      d = 'M ' + spot.toFixed(1) + ' 78 Q ' + ((spot + tgt) / 2).toFixed(1) + ' 4 ' + tgt.toFixed(1) + ' 30';
      col = '#fde047';
    } else if (mode === 'ko') {
      const from = kickRight ? 28 : 72, to = kickRight ? 86 : 14;
      d = 'M ' + from + ' 76 Q ' + ((from + to) / 2) + ' 2 ' + to + ' 62';
      col = '#67e8f9';
    } else {
      const from = spot, to = kickRight ? Math.min(90, spot + 46) : Math.max(10, spot - 46);
      d = 'M ' + from.toFixed(1) + ' 78 Q ' + ((from + to) / 2).toFixed(1) + ' -22 ' + to.toFixed(1) + ' 66';
      col = '#c4b5fd';
    }
    const end = d.split(' ').slice(-2).map(Number);
    const dir = kickRight ? 1 : -1;
    const ax = end[0], ay = end[1];
    const arrow = 'M ' + (ax - dir * 3.2).toFixed(1) + ' ' + (ay - 16) + ' L ' + ax.toFixed(1) + ' ' + ay.toFixed(1) + ' L ' + (ax - dir * 3.6).toFixed(1) + ' ' + (ay + 4);
    return '<svg class="v3-turf-arc" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'
      + '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-dasharray="5 4" stroke-linecap="round" vector-effect="non-scaling-stroke"/>'
      + '<path d="' + arrow + '" fill="none" stroke="' + col + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'
      + '</svg>'
      + (mode === 'fg' ? '<span class="v3-turf-post ' + (kickRight ? 'r' : 'l') + '" aria-hidden="true"></span>' : '');
  }
  // v2.11.2: Shared true 120-yard F1 Football Field SVG (used by football cards, D3 & J5 Stadium LED)
  window.__f1FieldSVG = function (g, sp, opts) {
    opts = opts || {};
    if (!g || (sp !== 'nfl' && sp !== 'cfb')) return '';
    const sit = g.sit || {};
    const [A, H] = g.teams || [];
    if (!A || !H) return '';
    const dd = String(sit.dd || sit.ddLong || '').trim();
    const possA = !!(sit.possId && String(sit.possId) === String(A.tid));
    const possH = !!(sit.possId && String(sit.possId) === String(H.tid));
    const ctx = typeof fbDriveContext === 'function' ? fbDriveContext(g) : null;
    let rawPos = ctx && ctx.pos != null ? ctx.pos : (typeof hudFieldPos === 'function' ? hudFieldPos(g) : null);
    if (!String(sit.posTxt || '').trim()) {
      const m3 = /\b(?:at|on)\s+([A-Za-z0-9&.]{2,5})\s+(\d{1,2})\s*$/i.exec(String(sit.ddLong || sit.dd || ''));
      const m50 = /\b(?:at|on)\s+50\s*$/i.test(String(sit.ddLong || sit.dd || ''));
      if (m3) {
        const ab = m3[1].toUpperCase(), n = +m3[2];
        if (ab === String(A.name || '').toUpperCase()) rawPos = n;
        else if (ab === String(H.name || '').toUpperCase()) rawPos = 100 - n;
      } else if (m50) rawPos = 50;
    }
    const rawYL = Number(sit.yl ?? sit.yardLine);
    const hasYL = Number.isFinite(rawYL) && rawYL > 0 && rawYL < 100;
    if (rawPos == null && !hasYL && !dd) return '';

    const driveRight = ctx ? ctx.driveRight : (possA || !possH);
    const pos = Math.max(1, Math.min(99, rawPos != null ? rawPos : (hasYL ? (driveRight ? 100 - rawYL : rawYL) : 50)));
    const ddi = typeof hudDDInfo === 'function' ? hudDDInfo(g) : null;
    const dist = (ddi && ddi.dist != null) ? ddi.dist : (Number(sit.dist) || 10);
    const isGoal = !!(ddi && ddi.goal) || /goal/i.test(dd);
    const fdYd = isGoal
      ? (driveRight ? 100 : 0)
      : (driveRight ? Math.min(100, pos + dist) : Math.max(0, pos - dist));
    const yardsToGoal = driveRight ? (100 - pos) : pos;
    const isRZ = !!(isGoal || (yardsToGoal > 0 && yardsToGoal <= 20));

    const awayAbbr = String(A.name || 'AWY').slice(0, 3).toUpperCase();
    const homeAbbr = String(H.name || 'HME').slice(0, 3).toUpperCase();
    const awayCol = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(A) : (typeof rtHex === 'function' ? rtHex(A.color) : '#154734');
    const homeCol = typeof klVibrantTeamHex === 'function' ? klVibrantTeamHex(H) : (typeof rtHex === 'function' ? rtHex(H.color) : '#c8920a');
    const offTeam = driveRight ? A : H;
    const offCol = driveRight ? awayCol : homeCol;
    const offAbbr = driveRight ? awayAbbr : homeAbbr;

    // Drive shading: use drive start if available in payload, else clean trailing wake behind ball
    let driveFrom = driveRight ? Math.max(0, pos - 28) : Math.min(100, pos + 28);
    const dsTxt = String(sit.driveStart || g.drive?.start || '').trim();
    const mDs = /^([A-Za-z0-9&.]{2,5})\s+(\d{1,2})$/.exec(dsTxt);
    if (mDs) {
      const dab = mDs[1].toUpperCase(), dn = +mDs[2];
      if (dab === awayAbbr) driveFrom = dn;
      else if (dab === homeAbbr) driveFrom = 100 - dn;
    }

    // True 120-yard geometry: Left EZ 0..50 (10 yd) + Field 50..550 (100 yd, 5px/yd) + Right EZ 550..600 (10 yd)
    const W = 600;
    const phoneTall = !!opts.phoneTall;
    const H_PX = opts.viewH || (phoneTall ? 210 : (opts.compact ? 78 : 84));
    const bx = 50 + pos * 5;
    const fdX = 50 + fdYd * 5;
    const d0x = 50 + driveFrom * 5;
    const driveX = Math.min(bx, d0x);
    const driveW = Math.abs(bx - d0x);
    const rzX = driveRight ? 450 : 50;

    let stripes = '';
    for (let i = 0; i < 10; i++) {
      stripes += '<rect x="' + (50 + i * 50) + '" y="0" width="50" height="' + H_PX + '" fill="' + (i % 2 === 0 ? '#0f4729' : '#125330') + '"/>';
    }
    let lines = '';
    for (let yd = 5; yd < 100; yd += 5) {
      const lx = 50 + yd * 5;
      if (yd % 10 === 0) {
        lines += '<line x1="' + lx + '" y1="0" x2="' + lx + '" y2="' + H_PX + '" stroke="rgba(255,255,255,.38)" stroke-width="1.2"/>';
      } else {
        lines += '<line x1="' + lx + '" y1="6" x2="' + lx + '" y2="' + (H_PX - 6) + '" stroke="rgba(255,255,255,.13)" stroke-width="0.9" stroke-dasharray="3 3"/>';
      }
    }

    // Audit Fix #2 & Phone Legibility: Center EVERY 10-yd number DEAD-ON its exact yard line (letter-spacing 0, symmetric sans-serif)
    // Colliding number near ball dims to 0.66 with crisp dark stroke halo and seats along bottom edge so it stays readable at 390px
    const lblY = H_PX - (phoneTall ? 12 : 6);
    const tallDraw = phoneTall && H_PX >= 180;
    const lblFs = tallDraw ? 30 : (phoneTall ? 22 : (opts.compact ? 15.5 : 13));
    let yardLabels = '';
    for (let yd = 10; yd < 100; yd += 10) {
      const lx = 50 + yd * 5;
      const num = yd <= 50 ? yd : (100 - yd);
      const nearBall = Math.abs(lx - bx) < 24;
      const op = nearBall ? '0.66' : '0.96';
      yardLabels += '<text x="' + lx + '" y="' + lblY + '" text-anchor="middle" font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif" font-size="' + lblFs + '" font-weight="900" letter-spacing="0" fill="#ffffff" fill-opacity="' + op + '" paint-order="stroke" stroke="rgba(5,12,18,0.86)" stroke-width="2.6" stroke-linejoin="round">' + num + '</text>';
    }

    const midY = +(H_PX * 0.44).toFixed(1);
    const arrowLen = phoneTall ? 28 : 24;
    let ax1, ax2, ah;
    if (!driveRight) {
      ax1 = bx - 11; ax2 = Math.max(56, bx - 11 - arrowLen);
      ah = 'M' + (ax2 + 7) + ',' + (midY - 5) + ' L' + ax2 + ',' + midY + ' L' + (ax2 + 7) + ',' + (midY + 5);
    } else {
      ax1 = bx + 11; ax2 = Math.min(544, bx + 11 + arrowLen);
      ah = 'M' + (ax2 - 7) + ',' + (midY - 5) + ' L' + ax2 + ',' + midY + ' L' + (ax2 - 7) + ',' + (midY + 5);
    }

    const shortDD = (ddi && ddi.txt) ? ddi.txt : (dd.replace(/\s+(?:at|on)\s+.*$/i, '').trim() || 'LIVE');
    const pillFs = tallDraw ? 26 : (phoneTall ? 16 : 10.4);
    const pillH = tallDraw ? 36 : (phoneTall ? 22 : 17);
    const pillW = Math.max(tallDraw ? 88 : (phoneTall ? 68 : 56), shortDD.length * (tallDraw ? 11 : (phoneTall ? 7.4 : 6.4)) + 18);
    let pillX = Math.max(54, Math.min(546 - pillW, fdX - pillW / 2));
    if (Math.abs((pillX + pillW / 2) - bx) < 26) {
      pillX = !driveRight ? Math.max(54, fdX - pillW - 4) : Math.min(546 - pillW, fdX + 4);
    }

    const ezFs = tallDraw ? 22 : (phoneTall ? 16 : 15);
    const ballRx = tallDraw ? 14 : (phoneTall ? 10 : 9.8);
    const ballRy = tallDraw ? 8.5 : (phoneTall ? 6.2 : 6);
    const rzRect = isRZ ? ('<rect x="' + rzX + '" y="0" width="100" height="' + H_PX + '" fill="rgba(239,68,68,.26)"/>') : '';

    let out = '<svg class="f1-svg" viewBox="0 0 ' + W + ' ' + H_PX + '" role="img" aria-label="' + esc(offAbbr + ' ' + shortDD + ' football field') + '">'
      + stripes
      + '<rect x="0" y="0" width="50" height="' + H_PX + '" fill="' + esc(awayCol) + '"/>'
      + '<rect x="550" y="0" width="50" height="' + H_PX + '" fill="' + esc(homeCol) + '"/>'
      + '<rect x="0" y="0" width="50" height="' + H_PX + '" fill="rgba(0,0,0,.18)"/>'
      + '<rect x="550" y="0" width="50" height="' + H_PX + '" fill="rgba(0,0,0,.18)"/>'
      + rzRect
      + '<rect x="' + driveX.toFixed(1) + '" y="0" width="' + driveW.toFixed(1) + '" height="' + H_PX + '" fill="' + esc(offCol) + '" fill-opacity="0.28"/>'
      + lines
      + '<line x1="50" y1="0" x2="50" y2="' + H_PX + '" stroke="#ffffff" stroke-width="2.2"/>'
      + '<line x1="550" y1="0" x2="550" y2="' + H_PX + '" stroke="#ffffff" stroke-width="2.2"/>'
      + '<text x="25" y="' + (H_PX * 0.57).toFixed(1) + '" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="' + ezFs + '" font-weight="900" fill="#ffffff">' + esc(awayAbbr) + '</text>'
      + '<text x="575" y="' + (H_PX * 0.57).toFixed(1) + '" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="' + ezFs + '" font-weight="900" fill="#ffffff">' + esc(homeAbbr) + '</text>'
      + yardLabels
      + '<line x1="' + bx.toFixed(1) + '" y1="0" x2="' + bx.toFixed(1) + '" y2="' + H_PX + '" stroke="#38bdf8" stroke-width="2.2" stroke-opacity="0.95"/>'
      + '<line x1="' + fdX.toFixed(1) + '" y1="0" x2="' + fdX.toFixed(1) + '" y2="' + H_PX + '" stroke="#facc15" stroke-width="3.2"/>'
      + '<line x1="' + ax1.toFixed(1) + '" y1="' + midY + '" x2="' + ax2.toFixed(1) + '" y2="' + midY + '" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>'
      + '<path d="' + ah + '" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<g transform="translate(' + bx.toFixed(1) + ',' + midY + ')">'
      +   '<ellipse cx="0" cy="0" rx="' + ballRx + '" ry="' + ballRy + '" fill="#8b4513" stroke="#ffffff" stroke-width="1.8"/>'
      +   '<line x1="-4.5" y1="0" x2="4.5" y2="0" stroke="#ffffff" stroke-width="1.2"/>'
      +   '<line x1="-2.2" y1="-2.2" x2="-2.2" y2="2.2" stroke="#ffffff" stroke-width="1"/>'
      +   '<line x1="0" y1="-2.4" x2="0" y2="2.4" stroke="#ffffff" stroke-width="1"/>'
      +   '<line x1="2.2" y1="-2.2" x2="2.2" y2="2.2" stroke="#ffffff" stroke-width="1"/>'
      + '</g>'
      + '<rect x="' + pillX.toFixed(1) + '" y="3" width="' + pillW.toFixed(1) + '" height="' + pillH + '" rx="4" fill="#facc15" stroke="#0b1220" stroke-width="1"/>'
      + '<text x="' + (pillX + pillW / 2).toFixed(1) + '" y="' + (3 + pillH * 0.72).toFixed(1) + '" text-anchor="middle" font-family="system-ui,sans-serif" font-size="' + pillFs + '" font-weight="900" fill="#0b1220">' + esc(shortDD) + '</text>'
      + '</svg>';

    if (opts.showLegend) {
      out += '<div class="f1-legend" aria-hidden="true">'
        + '<span><i style="background:' + esc(offCol) + '"></i>' + esc(offAbbr) + ' Drive</span>'
        + '<span><i style="background:rgba(239,68,68,.78)"></i>Red Zone (≤20)</span>'
        + '<span><i style="background:#38bdf8"></i>LOS</span>'
        + '<span><i style="background:#facc15"></i>1st Down (' + esc(shortDD) + ')</span>'
        + '</div>';
    }
    return out;
  };

  window.__v3TurfHTML = function (g, sp) {
    if (!g || g.state !== 'in' || (sp !== 'nfl' && sp !== 'cfb')) return '';
    if (typeof isGameBreak === 'function' && isGameBreak(g)) return '';
    const sit = g.sit;
    if (!sit) return '';
    const dd = String(sit.dd || sit.ddLong || '').trim();
    const [A, H] = g.teams || [];
    const possA = !!(sit.possId && A && String(sit.possId) === String(A.tid));
    const possH = !!(sit.possId && H && String(sit.possId) === String(H.tid));
    const driveRight = possA || !possH;
    const kick = turfKickState(g);
    if (kick) {
      const rawPos = (typeof hudFieldPos === 'function') ? hudFieldPos(g) : 50;
      const fieldFrac = Math.max(0.02, Math.min(0.98, (rawPos != null ? rawPos : 50) / 100));
      const losPct = (9 + fieldFrac * 82).toFixed(1);
      const ezHTML = '<span class="v3-turf-ez l">' + esc((A?.name || 'AWY').slice(0, 3)) + '</span>'
        + '<span class="v3-turf-ez r">' + esc((H?.name || 'HME').slice(0, 3)) + '</span>';
      const numsHTML = '<span class="v3-turf-nums" aria-hidden="true"><i style="left:25.4%">20</i><i style="left:50%">50</i><i style="left:74.6%">20</i></span>';
      const kickRight = kick.mode === 'ko' ? !driveRight : driveRight;
      return '<div class="v3-turf is-kick kick-' + kick.mode + '" title="' + esc(kick.label.replace(/^\S+\s/, '')) + '">'
        + numsHTML + ezHTML
        + turfKickArt(kick.mode, kickRight, losPct)
        + '<span class="v3-turf-lbl v3-turf-klbl">' + esc(kick.label) + '</span>'
        + '</div>';
    }
    const svg = window.__f1FieldSVG(g, sp, { compact: true, showLegend: true, viewH: 96 });
    if (!svg) return '';
    const ddi = typeof hudDDInfo === 'function' ? hudDDInfo(g) : null;
    const shortDD = ddi ? ddi.txt : (dd.replace(/\s+(?:at|on)\s+.*$/i, '').trim() || dd);
    const ctx = typeof fbDriveContext === 'function' ? fbDriveContext(g) : null;
    const pos = ctx && ctx.pos != null ? ctx.pos : (typeof hudFieldPos === 'function' ? hudFieldPos(g) : null);
    const ylMark = pos != null ? turfYardMarker(g, pos) : String(sit.posTxt || '').trim();
    const offAbbr = (ctx && ctx.possTeam ? ctx.possTeam.name : (driveRight ? A?.name : H?.name)) || '';
    const isGoal = !!(ddi && ddi.goal) || /goal/i.test(dd);
    const ytg = ctx && ctx.yardsToGoal != null ? ctx.yardsToGoal : (pos != null ? (driveRight ? 100 - pos : pos) : 99);
    const isRZ = !!(isGoal || (ytg > 0 && ytg <= 20));
    const isClutch = !!ddi && (ddi.down === '4th' || ddi.goal);
    const hdrL = '🏈 ' + (offAbbr ? offAbbr + ' · ' : '') + (shortDD || 'Live') + (ylMark ? ' at ' + ylMark : '');
    const drv = String(sit.drive || g.drive?.desc || '').trim();
    const hdrR = drv || (isRZ ? 'RED ZONE' : '');
    return '<div class="v3-turf f1-card-wrap' + (isClutch ? ' is-clutch' : '') + (isRZ ? ' is-rz' : '') + '" title="' + esc(hdrL) + '">'
      + '<div class="f1-card-hdr"><span class="f1-card-hdr-l">' + esc(hdrL) + '</span>' + (hdrR ? '<span class="f1-card-hdr-r">' + esc(hdrR) + '</span>' : '') + '</div>'
      + svg
      + '</div>';
  };

  // ---------- 4b-2. Live NBA Momentum Tug-of-War Bar (.v3-court) - SD-100b: hardwood/court art replaced per Matt ----------
  // SD-100: slots into the same spot as the .v3-turf football tracker. Uses only already-parsed fields
  // (g.sit.lastPlay text/type, g.sit timeouts, g.period/clock, win prob, laRun score-delta tracker) — zero new API calls.
  const COURT_SPORTS = new Set(['nba', 'cbb', 'ncaab', 'wnba', 'ncaam']);
  function courtSecs(g) {
    const s = (typeof laClockSec === 'function') ? laClockSec(g.clock) : null;
    if (s != null) return s;
    const m = /(\d{1,2}):(\d{2})/.exec(String(g.detail || ''));
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  }
  function courtClockTxt(g) {
    const c = String(g.clock || '').trim();
    if (/^\d{1,2}:\d{2}/.test(c)) return c.replace(/\.\d+$/, '');
    if (/^\d{1,2}(\.\d+)?$/.test(c)) return c; // under a minute ESPN shows "45.2"
    const m = /(\d{1,2}:\d{2}(?:\.\d)?)/.exec(String(g.detail || ''));
    return m ? m[1] : '';
  }
  function courtPeriodTxt(g) {
    const p = +g.period || 0;
    if (!p) return '';
    if (p > 4) return p === 5 ? 'OT' : 'OT' + (p - 4);
    return 'Q' + p;
  }
  function courtNameHit(t, txt) {
    return !!(t && [t.name, t.nick, t.loc, t.full].map(x => String(x || '').trim()).filter(x => x.length >= 2)
      .some(n => new RegExp('\\b' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i').test(txt)));
  }
  // Which team made the last play: possession id, else team name in the play text. -1 = unknown.
  function courtActor(g) {
    const [A, H] = g.teams || [];
    const pid = g.sit?.possId ? String(g.sit.possId) : '';
    if (pid && A && pid === String(A.tid)) return 0;
    if (pid && H && pid === String(H.tid)) return 1;
    const txt = String(g.lp || g.sit?.play || '');
    const a = courtNameHit(A, txt), h = courtNameHit(H, txt);
    return a && !h ? 0 : h && !a ? 1 : -1;
  }
  function courtRun(g, sp) {
    const r = (typeof laRun === 'function') ? laRun(g.id, sp) : null;
    if (r && g.teams[r.team] && r.pts > 0) return { team: r.team, a: r.pts, b: 0 };
    const txt = String(g.lp || g.sit?.play || '') + ' ' + String(g.sit?.dd || '');
    const rm = /\b(\d{1,2})\s*[-–]\s*(\d{1,2})\s+run\b/i.exec(txt);
    if (!rm) return null;
    const around = txt.slice(0, rm.index) + ' ' + txt.slice(rm.index + rm[0].length);
    const [A, H] = g.teams || [];
    const ha = courtNameHit(A, around), hh = courtNameHit(H, around);
    let team = ha && !hh ? 0 : hh && !ha ? 1 : -1;
    let a = +rm[1], b = +rm[2];
    if (team < 0) { const act = courtActor(g); if (act >= 0) team = a >= b ? act : 1 - act; }
    if (team < 0) return null;
    if (b > a) { const t = a; a = b; b = t; }
    return { team, a, b };
  }
  function courtPips(n, max) {
    if (n == null || n === '' || !Number.isFinite(+n) || +n < 0) return '';
    const left = Math.min(max, Math.round(+n));
    let s = '';
    for (let i = 0; i < max; i++) s += '<i' + (i < left ? ' class="on"' : '') + '></i>';
    return s;
  }
  window.__v3CourtHTML = function (g, sp) {
    sp = sp || g?._laSport || sport;
    if (!g || g.state !== 'in' || !COURT_SPORTS.has(sp)) return '';
    if (typeof isGameBreak === 'function' && isGameBreak(g)) return '';
    const [A, H] = g.teams || [];
    if (!A || !H) return '';
    const sit = g.sit || {};
    const pt = String(sit.playType || '').toLowerCase();
    const pl = String(g.lp || sit.play || '').toLowerCase();
    const all = pt + ' | ' + pl;
    const p = +g.period || 0;
    const secs = courtSecs(g);
    const clk = courtClockTxt(g);
    const sa = parseFloat(A.score) || 0, sh = parseFloat(H.score) || 0, margin = Math.abs(sa - sh);
    const late = p >= 4 && secs != null && secs <= 120;
    const clutchClose = late && margin <= 6;
    const run = courtRun(g, sp);
    let mode = '', label = '';
    if (/free ?throw/.test(all)) {
      mode = 'ft';
      label = clutchClose ? '🏀 CLUTCH FTs' : '🏀 FREE THROWS';
    } else if (/alley[- ]?oop/.test(all)) {
      mode = 'dunk'; label = '💥 ALLEY-OOP';
    } else if (/\bdunk/.test(all)) {
      mode = 'dunk'; label = '💥 DUNK';
    } else if (/three[- ]?point|3-?pt|\b3-?pointer/.test(all)) {
      mode = '3pt'; label = late ? '🎯 CLUTCH 3' : '🎯 3-POINTER';
    } else if (run) {
      mode = 'run';
      label = '🔥 ' + run.a + '–' + run.b + ' ' + String(g.teams[run.team].name || '').toUpperCase() + ' RUN';
    } else if (late) {
      label = '⏱️ CLUTCH' + (clk ? ' · ' + clk : '');
    } else {
      const q = courtPeriodTxt(g);
      if (q && clk) label = q + ' · ' + clk;
      else {
        const wp = (typeof rtWP === 'function') ? rtWP(g) : null;
        if (wp && Number.isFinite(+wp[0]) && Math.abs(+wp[0] - 50) >= 5) {
          const ai = +wp[0] >= +wp[1];
          label = '📊 ' + String((ai ? A : H).name || '').toUpperCase() + ' ' + Math.round(ai ? +wp[0] : +wp[1]) + '%';
        } else label = q ? q + ' · LIVE COURT' : '🏀 LIVE COURT';
      }
    }
    const maxTO = 7;
    const aP = courtPips(sit.awayTO, maxTO), hP = courtPips(sit.homeTO, maxTO);
    // SD-100b: Momentum tug-of-war split. Away share from live win probability (rtWP -> sit.wpA/wpH or cached),
    // nudged toward a surging team, clamped 16-84 so both colors stay visible; 50 when unavailable.
    let share = 50;
    const wp = (typeof rtWP === 'function') ? rtWP(g) : null;
    if (wp && Number.isFinite(+wp[0])) share = +wp[0];
    else if (sit.wpA != null && sit.wpA !== '' && Number.isFinite(+sit.wpA)) { const v = +sit.wpA; share = v <= 1 ? v * 100 : v; }
    if (run) share += run.team === 0 ? 8 : -8;
    share = Math.max(16, Math.min(84, share));
    const hx = t => {
      const c = (typeof rtHex === 'function' ? rtHex(t.color) : '') || '#475569';
      // Lift very dark team colors (navy/black) so the split bar stays readable on the dark-glass capsule.
      const r = parseInt(c.slice(1, 3), 16), gg = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
      return (0.2126 * r + 0.7152 * gg + 0.0722 * b) < 60 ? 'color-mix(in srgb, ' + c + ' 62%, #94a3b8)' : c;
    };
    const tug = '<span class="v3-court-tug" aria-hidden="true" style="--ca:' + esc(hx(A)) + ';--ch:' + esc(hx(H)) + '">'
      + '<i class="v3-court-seg a" style="width:' + share.toFixed(1) + '%"></i>'
      + '<i class="v3-court-seg h" style="width:' + (100 - share).toFixed(1) + '%"></i>'
      + '<b class="v3-court-split" style="left:' + share.toFixed(1) + '%"></b>'
      + '</span>';
    const rc = mode === 'run' && run ? hx(g.teams[run.team]) : '';
    return '<div class="v3-court" title="' + esc(label.replace(/^\S+\s/, '')) + '">'
      + tug
      + '<span class="v3-court-ez l">' + esc(String(A.name || 'AWY').slice(0, 4)) + '</span>'
      + '<span class="v3-court-ez r">' + esc(String(H.name || 'HME').slice(0, 4)) + '</span>'
      + (aP ? '<span class="v3-court-to l" title="' + esc(A.name + ' timeouts left: ' + sit.awayTO) + '">' + aP + '</span>' : '')
      + (hP ? '<span class="v3-court-to r" title="' + esc(H.name + ' timeouts left: ' + sit.homeTO) + '">' + hP + '</span>' : '')
      + '<span class="v3-court-lbl' + (mode ? ' m-' + mode : '') + (late && !mode ? ' m-clutch' : '') + '"' + (rc ? ' style="--rc:' + esc(rc) + '"' : '') + '>' + esc(label) + '</span>'
      + '</div>';
  };

  // ---------- 4c. Live "Vegas vs Reality" Line Tracking Engine ----------
  function parseVegasSpread(g) {
    if (!g || !g.spread || !g.teams || g.teams.length < 2) return null;
    const [A, H] = g.teams;
    const raw = String(g.spread).trim();
    if (/^even$|^pk$/i.test(raw)) return { side: 1, team: H.name, line: 0, label: 'PK' };
    const m = /([A-Za-z0-9&.'-]+)\s*([+-]?\d+(?:\.\d+)?)/.exec(raw);
    if (!m) return null;
    const tok = m[1].toUpperCase();
    const num = parseFloat(m[2]);
    if (!Number.isFinite(num)) return null;
    const side = (String(A.name || '').toUpperCase() === tok || String(A.nick || '').toUpperCase() === tok) ? 0 : 1;
    // Normalize so we track the Vegas FAVORITE (negative spread)
    const favSide = num <= 0 ? side : 1 - side;
    const favLine = num <= 0 ? num : -num;
    const favTeam = g.teams[favSide]?.name || tok;
    return { side: favSide, team: favTeam, line: favLine, label: favTeam + ' ' + (favLine > 0 ? '+' + favLine : favLine) };
  }

  function parseVegasFav(g, spInfo) {
    if (!g || !g.teams || g.teams.length < 2) return null;
    const [A, H] = g.teams;
    const mlA = parseFloat(A.ml), mlH = parseFloat(H.ml);
    let favSide = -1, favMl = null, dogMl = null;
    if (Number.isFinite(mlA) && Number.isFinite(mlH) && mlA !== mlH) {
      favSide = mlA < mlH ? 0 : 1;
      favMl = favSide === 0 ? mlA : mlH;
      dogMl = favSide === 0 ? mlH : mlA;
    } else if (spInfo) {
      favSide = spInfo.side;
      favMl = favSide === 0 ? (Number.isFinite(mlA) ? mlA : null) : (Number.isFinite(mlH) ? mlH : null);
      dogMl = favSide === 0 ? (Number.isFinite(mlH) ? mlH : null) : (Number.isFinite(mlA) ? mlA : null);
    } else if (g.poly) {
      const ms = [...String(g.poly).matchAll(/(\d+)%/g)].map(m => +m[1]);
      if (ms.length >= 2 && ms[0] !== ms[1]) favSide = ms[0] > ms[1] ? 0 : 1;
    }
    if (favSide < 0) return null;
    const favTeam = g.teams[favSide];
    const dogTeam = g.teams[1 - favSide];
    const heavy = (favMl != null && favMl <= -190) || (spInfo && spInfo.line <= -5.5);
    const mlLabel = favMl != null ? (favTeam.name + ' ' + (favMl > 0 ? '+' + favMl : favMl)) : (favTeam.name + ' FAV');
    return { side: favSide, team: favTeam.name, dog: dogTeam.name, favMl, dogMl, heavy, label: mlLabel };
  }

  function computeVegasReport(g, sp) {
    if (!g || !g.teams || g.teams.length < 2) return null;
    const cardSp = sp || g._laSport || sport;
    const [A, H] = g.teams;
    const spInfo = parseVegasSpread(g);
    const totLine = parseFloat(g.total);
    const hasTot = Number.isFinite(totLine) && totLine > 0;
    const favInfo = parseVegasFav(g, spInfo);
    if (!spInfo && !hasTot && !favInfo) return null;

    const live = g.state === 'in', fin = g.state === 'post';
    if (!live && !fin) return { state: 'pre', spInfo, totLine: hasTot ? totLine : null, favInfo, verdict: null };

    const a = parseFloat(A.score) || 0, h = parseFloat(H.score) || 0;
    const lowScore = cardSp === 'nhl' || cardSp === 'mlb';
    const elPct = fin ? 100 : Math.max(12, Math.min(100, (typeof rtElapsed === 'function' ? rtElapsed(g) : 50) || 50));

    // 1. Spread Reality
    let spread = null;
    if (spInfo) {
      const favDiff = spInfo.side === 0 ? (a - h) : (h - a);
      const cover = +(favDiff + spInfo.line).toFixed(1); // >0 means fav is covering
      const offThresh = lowScore ? -2 : (cardSp === 'nba' ? -8 : -6.5);
      const tightBand = lowScore ? 1 : (cardSp === 'nba' ? 3.5 : 2.5);
      let cls = 'tight', short = '', detail = '';
      if (fin) {
        if (cover > 0) { cls = 'par'; short = '✓ COVERED'; detail = spInfo.team + ' covered by +' + cover; }
        else if (cover === 0) { cls = 'tight'; short = 'PUSH'; detail = 'Landed right on the Vegas spread'; }
        else { cls = cover <= offThresh ? 'off' : 'miss'; short = '✕ MISSED ' + cover; detail = spInfo.team + ' missed spread by ' + Math.abs(cover); }
      } else {
        if (cover > tightBand) { cls = 'par'; short = 'COVER +' + cover; detail = spInfo.team + ' covering by ' + cover; }
        else if (cover >= -tightBand) { cls = 'tight'; short = 'TIGHT ' + (cover >= 0 ? '+' : '') + cover; detail = 'Hovering right on the ' + spInfo.label + ' line'; }
        else if (cover <= offThresh) { cls = 'off'; short = 'WAY OFF ' + cover; detail = spInfo.team + ' is ' + Math.abs(cover) + ' pts off the spread'; }
        else { cls = 'miss'; short = 'BEHIND ' + cover; detail = spInfo.team + ' trails spread by ' + Math.abs(cover); }
      }
      spread = { label: spInfo.label, cover, favDiff, cls, short, detail };
    }

    // 2. Total O/U Reality
    let total = null;
    if (hasTot) {
      const tot = a + h;
      const pace = fin ? tot : +(tot / (elPct / 100)).toFixed(lowScore ? 1 : 0);
      const delta = +(pace - totLine).toFixed(1);
      const band = lowScore ? 1.2 : (cardSp === 'nba' ? 9 : 4.5);
      const bigBand = lowScore ? 2.5 : (cardSp === 'nba' ? 18 : 10);
      let cls = 'tight', short = '', detail = '';
      if (fin) {
        if (tot > totLine) { cls = delta >= bigBand ? 'over' : 'par'; short = 'OVER (' + tot + ')'; detail = 'Finished ' + tot + ' pts (+' + (tot - totLine).toFixed(1) + ' Over)'; }
        else if (tot < totLine) { cls = -delta >= bigBand ? 'under' : 'tight'; short = 'UNDER (' + tot + ')'; detail = 'Finished ' + tot + ' pts (' + (tot - totLine).toFixed(1) + ' Under)'; }
        else { cls = 'tight'; short = 'PUSH (' + tot + ')'; detail = 'Landed exactly on ' + totLine; }
      } else if (tot > totLine) {
        cls = 'over'; short = 'OVER HIT (' + tot + ')'; detail = 'Already passed O/U ' + totLine + ' (' + tot + ' pts)';
      } else if (delta >= band) {
        cls = delta >= bigBand ? 'over' : 'par'; short = 'PACE ' + pace + ' ↑'; detail = 'Tracking +' + delta + ' over the ' + totLine + ' line';
      } else if (delta <= -band) {
        cls = -delta >= bigBand ? 'under' : 'tight'; short = 'PACE ' + pace + ' ↓'; detail = 'Tracking ' + delta + ' under the ' + totLine + ' line';
      } else {
        cls = 'par'; short = 'ON PAR · ' + pace; detail = 'Scoring right on pace for O/U ' + totLine;
      }
      const pctOfLine = Math.max(0, Math.min(130, (tot / totLine) * 100));
      total = { label: 'O/U ' + totLine, line: totLine, tot, pace, delta, pctOfLine, cls, short, detail };
    }

    // 3. Favorite / Moneyline Reality
    let fav = null;
    if (favInfo) {
      const diff = favInfo.side === 0 ? (a - h) : (h - a);
      let cls = 'tight', short = '', detail = '';
      if (fin) {
        if (diff > 0) { cls = 'par'; short = '✓ FAV WON'; detail = favInfo.team + ' held serve as Vegas favorite'; }
        else { cls = 'off'; short = '💥 UPSET'; detail = favInfo.dog + ' pulled the upset over ' + favInfo.team; }
      } else if (diff > 0) {
        cls = 'par'; short = 'FAV +' + diff; detail = favInfo.team + ' leads by ' + diff;
      } else if (diff === 0) {
        cls = 'tight'; short = 'TIED'; detail = 'All square — Vegas favorite ' + favInfo.team + ' deadlocked';
      } else {
        cls = favInfo.heavy ? 'off' : 'miss';
        short = (favInfo.heavy ? '🚨 UPSET ' : 'DOG +') + Math.abs(diff);
        detail = favInfo.dog + ' leads Vegas favorite ' + favInfo.team + ' by ' + Math.abs(diff);
      }
      fav = { label: favInfo.label, team: favInfo.team, dog: favInfo.dog, diff, heavy: favInfo.heavy, cls, short, detail };
    }

    // 4. Overall Vegas Verdict (At-a-glance: On Par vs Tight vs Way Off)
    let verdict = { cls: 'par', badge: fin ? '🎯 VEGAS ON PAR' : '🎯 ON PAR', headline: 'Game is playing right to Vegas expectations' };
    const isHeavyUpset = fav && fav.diff < 0 && (fav.heavy || (spread && spread.cls === 'off'));
    const isUpset = fav && fav.diff < 0;
    if (isHeavyUpset) {
      verdict = {
        cls: 'off',
        badge: fin ? '💥 VEGAS WAY OFF' : '🚨 VEGAS WAY OFF',
        headline: fav.dog + (favInfo.dogMl ? ' (' + (favInfo.dogMl > 0 ? '+' + favInfo.dogMl : favInfo.dogMl) + ')' : '') + (fin ? ' stunned ' : ' leads ') + 'heavy favorite ' + fav.team + (spread ? ' (' + spread.label + ')' : '')
      };
    } else if (spread && spread.cls === 'off') {
      verdict = {
        cls: 'off',
        badge: '🚨 VEGAS WAY OFF',
        headline: spread.detail
      };
    } else if (isUpset) {
      verdict = {
        cls: 'miss',
        badge: fin ? '💥 UPSET' : '⚡ DOG LEADING',
        headline: fav.detail
      };
    } else if (total && total.cls === 'over' && Math.abs(total.delta) >= (lowScore ? 2.5 : cardSp === 'nba' ? 18 : 10)) {
      verdict = {
        cls: 'over',
        badge: '🔥 WAY OVER PACE',
        headline: total.detail
      };
    } else if (total && total.cls === 'under' && Math.abs(total.delta) >= (lowScore ? 2.5 : cardSp === 'nba' ? 18 : 10)) {
      verdict = {
        cls: 'under',
        badge: '❄️ WAY UNDER PACE',
        headline: total.detail
      };
    } else if (spread && spread.cls === 'tight') {
      verdict = {
        cls: 'tight',
        badge: '⚖️ RIGHT ON LINE',
        headline: spread.detail
      };
    } else if (spread && spread.cls === 'par') {
      verdict = {
        cls: 'par',
        badge: fin ? '🎯 VEGAS ON PAR' : '🎯 ON PAR',
        headline: spread.detail + (total ? ' · ' + total.short : '')
      };
    } else if (fav && fav.cls === 'tight') {
      verdict = { cls: 'tight', badge: '⚖️ DEAD EVEN', headline: fav.detail };
    }

    return { state: g.state, spread, total, fav, verdict };
  }
  window.__v3VegasReport = computeVegasReport;

  function impliedProbFromMl(ml) {
    const n = parseFloat(ml);
    if (!Number.isFinite(n) || n === 0) return null;
    return n < 0 ? (-n) / (-n + 100) : 100 / (n + 100);
  }

  window.__v3OddsTabHTML = function (g, sp) {
    if (!g || !g.teams || g.teams.length < 2) return '';
    const cardSp = sp || g._laSport || sport;
    const [A, H] = g.teams;
    const emptyMarket = typeof klOddsEmpty5050 === 'function' && klOddsEmpty5050(g);
    const hasOdds = !emptyMarket && !!(g.spread || g.total || (A.ml !== '' && A.ml != null) || (H.ml !== '' && H.ml != null) || g.poly);
    const fin = g.state === 'post', live = g.state === 'in', pre = g.state === 'pre';
    const rep = computeVegasReport(g, cardSp);
    const tr = typeof trackerHTML === 'function' ? trackerHTML(g) : '';

    if (!hasOdds && !tr) {
      if (fin) return '';
      return '<div class="v3-od-empty"><strong>No Odds Posted Yet</strong><p>Spread, Over/Under, and live market probabilities will appear here as soon as sportsbooks open the line.</p></div>';
    }
    if (fin && (!rep || !rep.verdict)) return '';

    // 1. Implied Market Probability Bar + Live Swing
    let pA = null, pH = null, mktSrc = 'Implied ML';
    if (g.poly) {
      const ms = [...String(g.poly).matchAll(/(\d+)%/g)].map(m => +m[1]);
      if (ms.length >= 2) { pA = ms[0]; pH = ms[1]; mktSrc = 'Market Odds'; }
    }
    const rawPA = impliedProbFromMl(A.ml), rawPH = impliedProbFromMl(H.ml);
    const mlPA = (rawPA && rawPH) ? Math.round((rawPA / (rawPA + rawPH)) * 100) : null;
    const mlPH = mlPA != null ? (100 - mlPA) : null;
    if (pA == null && mlPA != null) { pA = mlPA; pH = mlPH; }

    const colA = rtHex(A.color) || '#38bdf8', colH = rtHex(H.color) || '#f97316';
    let swingHTML = '';
    if (live && mlPH != null && g.sit?.homeWP != null) {
      const liveH = Math.round(Number(g.sit.homeWP));
      const diff = liveH - mlPH;
      if (Number.isFinite(diff) && Math.abs(diff) >= 10) {
        const upTeam = diff > 0 ? H.name : A.name;
        const nowPct = diff > 0 ? liveH : (100 - liveH);
        const prePct = diff > 0 ? mlPH : mlPA;
        swingHTML = '<div class="v3-od-swing"><span>⚡ Live Market Swing</span><b>' + esc(upTeam) + ' ' + nowPct + '% now</b><small>(was ' + prePct + '% pregame)</small></div>';
      }
    }

    const probHTML = (pA != null && pH != null)
      ? '<div class="v3-od-prob">'
        + '<div class="v3-od-phdr">'
        + '<span class="v3-od-ptm">' + (A.logo ? '<img src="' + esc(espnImg(A.logo, 44)) + '" alt="">' : '') + '<b>' + esc(A.name) + '</b> <em>' + pA + '%</em></span>'
        + '<span class="v3-od-psrc">' + esc(mktSrc) + '</span>'
        + '<span class="v3-od-ptm r"><em>' + pH + '%</em> <b>' + esc(H.name) + '</b>' + (H.logo ? '<img src="' + esc(espnImg(H.logo, 44)) + '" alt="">' : '') + '</span>'
        + '</div>'
        + '<div class="v3-od-pbar"><i style="width:' + pA + '%;background:' + colA + '"></i><i style="width:' + pH + '%;background:' + colH + '"></i></div>'
        + swingHTML
        + '</div>'
      : '';

    // 2. Top Verdict / Consensus Hero
    let heroHTML = '';
    if ((live || fin) && rep && rep.verdict) {
      const v = rep.verdict;
      heroHTML = '<div class="v3-od-hero ' + v.cls + '">'
        + '<div class="v3-od-htop"><span class="v3-od-hmeta">' + esc(fin ? 'FINAL LINE AUDIT' : (g.detail || 'LIVE TRACKING')) + '</span></div>'
        + '<div class="v3-od-hmsg">' + esc(v.headline) + '</div>'
        + '</div>';
    } else if (pre) {
      const bits = [g.spread ? 'Favorite: ' + g.spread : '', g.total ? 'O/U ' + g.total : ''].filter(Boolean).join(' · ');
      heroHTML = '<div class="v3-od-hero pre">'
        + '<div class="v3-od-htop"><span class="v3-od-prebadge">📊 PRE-GAME CONSENSUS</span><span class="v3-od-hmeta">' + esc((typeof klTimeUnknown === 'function' && klTimeUnknown(g)) ? ((typeof dayText === 'function' ? dayText(g.date) : '') + ' · TBD') : whenText(g.date)) + '</span></div>'
        + '<div class="v3-od-hmsg">' + esc(bits || (A.name + ' @ ' + H.name + ' opening market lines')) + '</div>'
        + '</div>';
    }

    // 3. Structured Line Breakdown Cards (Spread · O/U Total · Moneyline)
    const cards = [];

    // Spread Card with Center-Zero Cover Gauge
    if (g.spread || rep?.spread) {
      const spObj = rep?.spread;
      const lineLabel = spObj?.label || g.spread;
      const cls = spObj?.cls || 'pre';
      let gaugeHTML = '';
      if ((live || fin) && spObj) {
        const cap = (cardSp === 'nhl' || cardSp === 'mlb') ? 4 : (cardSp === 'nba' ? 20 : 14);
        const normPct = Math.max(-1, Math.min(1, spObj.cover / cap));
        const halfW = (Math.abs(normPct) * 50).toFixed(1);
        const leftPos = normPct >= 0 ? '50%' : (50 - Math.abs(normPct) * 50).toFixed(1) + '%';
        gaugeHTML = '<div class="v3-od-gauge">'
          + '<div class="v3-od-glabels"><span>Off Spread</span><span>Vegas Line (0)</span><span>Covering</span></div>'
          + '<div class="v3-od-gtrack"><i class="v3-od-gmid"></i><span class="v3-od-gfill ' + cls + '" style="left:' + leftPos + ';width:' + halfW + '%"></span></div>'
          + '</div>';
      }
      cards.push(
        '<div class="v3-od-card ' + cls + '">'
        + '<div class="v3-od-ctop"><div><small>SPREAD</small><strong>' + esc(lineLabel) + '</strong></div>'
        + (spObj ? '<span class="v3-vg-pill ' + cls + '">' + esc(spObj.short) + '</span>' : '<span class="v3-od-pretag">Pre-Game</span>') + '</div>'
        + (spObj ? '<div class="v3-od-cdet">' + esc(spObj.detail) + '</div>' : '<div class="v3-od-cdet">Live cover margin tracks automatically once the game starts.</div>')
        + gaugeHTML
        + '</div>'
      );
    }

    // Total O/U Card with Combined Score & Pace Meter
    if (g.total || rep?.total) {
      const totObj = rep?.total;
      const cls = totObj?.cls || 'pre';
      let meterHTML = '';
      if ((live || fin) && totObj) {
        const curPct = Math.min(100, totObj.pctOfLine).toFixed(1);
        const pacePct = Math.min(100, Math.max(0, (totObj.pace / totObj.line) * 100)).toFixed(1);
        meterHTML = '<div class="v3-od-meter">'
          + '<div class="v3-od-mhdr"><span>Combined: <b>' + totObj.tot + '</b></span>' + (live ? '<span>Proj Pace: <b>' + totObj.pace + '</b></span>' : '') + '<span>Line: <b>' + totObj.line + '</b></span></div>'
          + '<div class="v3-od-mtrack"><i class="v3-od-mfill ' + cls + '" style="width:' + curPct + '%"></i>' + (live ? '<span class="v3-od-mpace" style="left:' + pacePct + '%" title="Projected final pace: ' + totObj.pace + '"></span>' : '') + '</div>'
          + '</div>';
      }
      cards.push(
        '<div class="v3-od-card ' + cls + '">'
        + '<div class="v3-od-ctop"><div><small>OVER / UNDER TOTAL</small><strong>O/U ' + esc(String(g.total || totObj?.line || '')) + '</strong></div>'
        + (totObj ? '<span class="v3-vg-pill ' + cls + '">' + esc(totObj.short) + '</span>' : '<span class="v3-od-pretag">Pre-Game</span>') + '</div>'
        + (totObj ? '<div class="v3-od-cdet">' + esc(totObj.detail) + '</div>' : '<div class="v3-od-cdet">Live scoring pace projection updates automatically with game clock.</div>')
        + meterHTML
        + '</div>'
      );
    }

    // Moneyline Comparison Card
    if ((A.ml !== '' && A.ml != null) || (H.ml !== '' && H.ml != null) || rep?.fav) {
      const favObj = rep?.fav;
      const cls = favObj?.cls || 'pre';
      const mlSide = (t, impP, isFavSide) =>
        '<div class="v3-od-mlbox' + (isFavSide ? ' is-fav' : '') + '">'
        + '<span class="v3-od-mltm">' + esc(t.name) + (isFavSide ? ' <em>FAV</em>' : '') + '</span>'
        + '<b>' + esc(t.ml !== '' && t.ml != null ? mlFmt(t.ml) : '—') + '</b>'
        + (impP != null ? '<small>' + impP + '% implied</small>' : '')
        + '</div>';
      const favIsA = favObj ? (favObj.team === A.name) : (mlPA != null && mlPH != null ? mlPA >= mlPH : false);
      const favIsH = favObj ? (favObj.team === H.name) : (mlPA != null && mlPH != null ? mlPH > mlPA : false);
      cards.push(
        '<div class="v3-od-card ' + cls + '">'
        + '<div class="v3-od-ctop"><div><small>MONEYLINE</small><strong>' + esc(favObj ? favObj.label : (A.name + ' vs ' + H.name)) + '</strong></div>'
        + (favObj ? '<span class="v3-vg-pill ' + cls + '">' + esc(favObj.short) + '</span>' : '<span class="v3-od-pretag">Straight Up</span>') + '</div>'
        + '<div class="v3-od-mlgrid">' + mlSide(A, mlPA, favIsA) + mlSide(H, mlPH, favIsH) + '</div>'
        + (favObj ? '<div class="v3-od-cdet" style="margin-top:6px">' + esc(favObj.detail) + '</div>' : '')
        + '</div>'
      );
    }

    const moveHTML = tr ? '<div class="v3-od-move">' + tr + '</div>' : '';
    const kh = (!fin && typeof kalshiHref === 'function') ? kalshiHref(g) : '';
    const footHTML = kh ? '<a class="v3-od-kalshi" href="' + esc(kh) + '" target="_blank" rel="noopener">Check Live Market on Kalshi ↗</a>' : '';

    return '<div class="v3-od-wrap">' + heroHTML + probHTML + '<div class="v3-od-cards">' + cards.join('') + '</div>' + moveHTML + footHTML + '</div>';
  };
  window.__v3VegasDetailHTML = window.__v3OddsTabHTML;

  // ---------- 5. Live Delta Handler (Triggers Jumbotron + Auto-Focus Spotlight + Live Haptics) ----------
  window.__v3DigestCount = () => 0;
  function isCardVisible(id) {
    try {
      const idEsc = CSS.escape(String(id));
      const el = document.querySelector('#list article.game[data-open="' + idEsc + '"], #list .d3-tile[data-open="' + idEsc + '"]');
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.bottom > 40 && r.top < (window.innerHeight || 844) - 20;
    } catch { return false; }
  }
  window.__v3RecordDelta = function (prevMap, foundList, sp, prevUpdated) {
    if (!prevMap || !Array.isArray(foundList)) return;
    if (typeof isSnapshotFresh === 'function' && !isSnapshotFresh(prevUpdated)) return;
    const isCurrentTab = sp === sport;
    const spFavs = new Set((typeof favs !== 'undefined' && Array.isArray(favs[sp])) ? favs[sp] : []);
    const spIcon = SPORTS[sp]?.icon || '🔔';
    let bestCue = null; // max 1 haptic cue per poll so multi-game slates never spam overlapping buzzes
    const considerCue = (prio, kind, opts) => {
      if (!bestCue || prio > bestCue.prio) bestCue = { prio, kind, opts };
    };
    if (sp === 'ufc' && isCurrentTab) { // v2.2: walkout clapper when a fight goes live
      for (const g of foundList) {
        const o = prevMap.get(g.id);
        if (o && o.state === 'pre' && g.state === 'in') {
          const isFavG = !!(g.teams && g.teams.some(t => spFavs.has(t.name)));
          considerCue(isFavG ? 90 : 30, 'ufc_clapper', { isFav: isFavG, id: g.id, label: '🥊 Fight Live · ' + (g.teams?.[0]?.name || '') + ' vs ' + (g.teams?.[1]?.name || '') });
          break;
        }
      }
    }
    for (const g of foundList) {
      const o = prevMap.get(g.id);
      if (!o) continue;
      const a0 = parseFloat(o.teams?.[0]?.score) || 0, h0 = parseFloat(o.teams?.[1]?.score) || 0;
      const a1 = parseFloat(g.teams?.[0]?.score) || 0, h1 = parseFloat(g.teams?.[1]?.score) || 0;
      const colA = rtHex(g.teams?.[0]?.color) || '#38bdf8';
      const colH = rtHex(g.teams?.[1]?.color) || '#f97316';
      const isFavG = !!(g.teams && g.teams.some(t => spFavs.has(t.name)));
      const vis = isCurrentTab && isCardVisible(g.id);
      if (o.state === 'in' && g.state === 'post') {
        const w = h1 >= a1 ? g.teams[1] : g.teams[0];
        triggerJumbo(sp, g.id, { kicker: 'FINAL WHISTLE', title: (w.nick || w.name) + ' WIN!', sub: g.teams[0].name + ' ' + a1 + ' – ' + h1 + ' ' + g.teams[1].name, color: rtHex(w.color) || '#fbbf24' });
        const ufcK = sp === 'ufc' && typeof ufFinishKind === 'function' ? ufFinishKind(g) : '';
        const ufcKo = ufcK === 'ko' || ufcK === 'sub';
        if (isFavG || vis) {
          considerCue(isFavG ? 100 : 50, sp === 'ufc' ? (ufcKo ? 'ufc_ko' : 'ufc_bell') : 'buzzer', {
            isFav: isFavG, id: g.id,
            label: (isFavG ? '★ ' : spIcon + ' ') + 'FINAL · ' + g.teams[0].name + ' ' + a1 + '–' + h1 + ' ' + g.teams[1].name
          });
        }
        continue;
      }
      if (o.state === 'in' && g.state === 'in') {
        const dA = a1 - a0, dH = h1 - h0;
        if (dA > 0 || dH > 0) {
          const i = dA > 0 ? 0 : 1;
          const d = i === 0 ? dA : dH;
          const team = g.teams[i];
          const play = String(g.sit?.play || '');
          const prevLead = a0 > h0 ? 0 : h0 > a0 ? 1 : -1;
          const curLead = a1 > h1 ? 0 : h1 > a1 ? 1 : -1;
          const leadFlip = prevLead !== -1 && curLead !== -1 && prevLead !== curLead;
          const ptStr = String(g.sit?.playType || '');
          const isFumbleTD = /scoop[- ]?(?:and|&)[- ]?score|fumble.*(?:return.*touchdown|touchdown)|touchdown.*fumble/i.test(play + ' ' + ptStr);
          const isPick6 = !isFumbleTD && /pick[- ]?six|intercept(?:ed|ion).*touchdown|touchdown.*interception/i.test(play + ' ' + ptStr);
          const isSlam = sp === 'mlb' && (d >= 4 || /grand slam|walk[- ]?off/i.test(play));
          const isTD = (sp === 'nfl' || sp === 'cfb') && d >= 6;
          const isLatePeriod = (sp === 'nfl' || sp === 'cfb' || sp === 'nba' || sp === 'wnba') ? (g.period >= 4) : sp === 'nhl' ? (g.period >= 3) : sp === 'mlb' ? (g.period >= 9) : false;
          const isOT = (sp === 'nhl' && g.period >= 4) || ((sp === 'nfl' || sp === 'cfb' || sp === 'nba' || sp === 'wnba') && g.period >= 5);
          const sw = typeof computeSweatIndex === 'function' ? computeSweatIndex(g, sp) : 0;
          const isClutchLeadFlip = leadFlip && (isLatePeriod || isOT || sw >= 74);
          const isBuzzer = /buzzer|game[- ]?winner|walk[- ]?off/i.test(play);
          const isBig = isFumbleTD || isPick6 || isSlam || isTD || isClutchLeadFlip || isBuzzer || (isOT && d > 0);

          if (isBig) {
            let title = team.name + ' +' + d;
            let kicker = (SPORTS[sp]?.label || sp).toUpperCase() + (isClutchLeadFlip ? ' · CLUTCH LEAD CHANGE' : isOT ? ' · OVERTIME' : ' · BIG PLAY');
            if (isFumbleTD) { kicker = '🚨 DEFENSIVE TOUCHDOWN'; title = 'SCOOP & SCORE! ' + team.name; }
            else if (isPick6) { kicker = '🚨 DEFENSIVE TOUCHDOWN'; title = 'PICK-SIX! ' + team.name; }
            else if (isSlam) { kicker = '💥 CLUTCH BLAST'; title = (/walk[- ]?off/i.test(play) ? 'WALK-OFF! ' : 'GRAND SLAM! ') + team.name; }
            else if (isBuzzer) { kicker = '🚨 CLUTCH MOMENT'; title = 'DAGGER! ' + team.name; }
            else if (isTD) { title = 'TOUCHDOWN ' + team.name + '!'; }
            else if (sp === 'nhl') { title = (isOT ? 'OT GOAL! ' : 'CLUTCH GOAL! ') + team.name; }
            triggerJumbo(sp, g.id, { kicker, title, sub: play || (g.teams[0].name + ' ' + a1 + ' – ' + h1 + ' ' + g.teams[1].name), color: i === 0 ? colA : colH });
          }
          // Only fire score buzz for starred favorites OR games actually visible on screen (never off-screen mystery buzzes)
          if (isFavG || vis) {
            const cue = sp === 'nhl' ? 'horn' : isPick6 ? 'whistle' : (sp === 'nba' || sp === 'wnba') ? 'swish' : leadFlip ? 'lead' : (isBig || sp === 'nfl' || sp === 'cfb') ? 'bigplay' : 'score';
            const prio = (isFavG ? 80 : 20) + (isBig ? 15 : 0) + (vis ? 5 : 0);
            considerCue(prio, cue, {
              isFav: isFavG, id: g.id,
              label: (isFavG ? '★ ' : spIcon + ' ') + g.teams[0].name + ' ' + a1 + '–' + h1 + ' ' + g.teams[1].name + ' (' + team.name + ' +' + d + ')'
            });
          }
        }
      }
    }
    if (bestCue) {
      // SD-92: fire after the updated cards paint, so the haptic cue never stalls the score frame
      const cue = bestCue;
      const play = () => { try { liveHaptic(cue.kind, false); } catch {} };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(play)); else setTimeout(play, 32);
    }
  };

  // v2.1.1: Crunch only in genuine late-game crunch time (final regulation period or OT, close score, <=5:00 when a clock exists)
  function isLateCrunchFav(g, sp) {
    if (!g || g.state !== 'in' || !g.teams || g.teams.length < 2) return false;
    const a = parseFloat(g.teams[0].score), h = parseFloat(g.teams[1].score);
    if (!Number.isFinite(a) || !Number.isFinite(h)) return false;
    const margin = Math.abs(a - h);
    const p = +g.period || 0;
    if (sp === 'mlb') {
      const inn = p || +(String(g.detail || '').match(/\d+/) || [0])[0] || 0;
      return inn >= 8 && margin <= 2;
    }
    let secs = null;
    try { secs = clockSecs(g.clock); } catch {}
    if (secs == null) { const m = String(g.detail || '').match(/(\d+):(\d\d)/); if (m) secs = (+m[1]) * 60 + (+m[2]); }
    const clockOk = secs == null || secs <= 300;
    if (sp === 'nhl') return ((p === 3 && clockOk) || p > 3) && margin <= 1;
    return p >= 4 && clockOk && margin <= 8;
  }
  window.__isLateCrunchFav = isLateCrunchFav;

  // ---------- 6. Favorite Live Bar (ONLY shows when a favorited team/driver/golfer is live; dismissible; tap opens detail) ----------
  let pulseItems = [], pulseIdx = 0, pulseTimer = 0;
  const dismissedFavKeys = new Set();

  function collectLivePool() {
    const map = new Map();
    const add = (g, sp) => {
      if (!g || g.state !== 'in') return;
      const k = (sp || g._laSport || sport) + ':' + g.id;
      if (!map.has(k)) map.set(k, { g, sp: sp || g._laSport || sport });
    };
    if (window.__v3Sim?.active && window.__v3Sim.slates) {
      for (const [sp, arr] of Object.entries(window.__v3Sim.slates)) for (const g of arr) add(g, sp);
    }
    for (const g of (games || [])) add(g, g._laSport || sport);
    if (window.__allLivePool) {
      for (const [k, g] of window.__allLivePool.entries()) add(g, g._laSport || k.split(':')[0]);
    }
    return [...map.values()];
  }

  function buildPulseItems() {
    const out = [];
    // 1. Live games with a favorited team
    for (const { g, sp } of collectLivePool()) {
      if (!g.teams || g.teams.length < 2) continue;
      const favTeam = g.teams.find(t => (favs[sp] || []).includes(t.name) || isFav(t.name));
      if (!favTeam) continue;
      const key = sp + ':' + g.id;
      if (dismissedFavKeys.has(key)) continue;
      const sw = computeSweatIndex(g, sp);
      const m = pickPrimaryMoment(g, sp, { sw, upset: upsetLabel(g) });
      const colA = rtHex(g.teams[0].color) || '#fbbf24';
      const colH = rtHex(g.teams[1].color) || '#22d3ee';
      const score = g.teams[0].name + ' ' + g.teams[0].score + '–' + g.teams[1].score + ' ' + g.teams[1].name;
      out.push({
        key, id: g.id, sp, kind: 'game',
        tag: isLateCrunchFav(g, sp) ? '🔥 CRUNCH' : '★ LIVE',
        score,
        sub: m ? m.text : (g.detail || 'Live now'),
        c1: colA, c2: colH,
        prio: sw + 50,
      });
    }
    // 2. Live Racing with a favorited driver
    const rFavs = (favs.racing || []).map(x => String(x).toLowerCase());
    if (rFavs.length && window.__racingBridge?.liveEvent) {
      const rEv = window.__racingBridge.liveEvent();
      if (rEv && rEv.state === 'in') {
        const key = 'racing:' + rEv.id;
        if (!dismissedFavKeys.has(key)) {
          const hit = (rEv.focus?.order || []).find(o => rFavs.some(f => String(o.name || '').toLowerCase().includes(f)));
          if (hit) {
            out.push({
              key, id: rEv.id, sp: 'racing', kind: 'racing',
              tag: '★ RACING LIVE',
              score: 'P' + (hit.pos || '?') + ' ' + hit.name,
              sub: rEv.name || 'Live Race',
              c1: '#ef4444', c2: '#fbbf24',
              prio: 95,
            });
          }
        }
      }
    }
    // 3. Live PGA tournament with a favorited golfer
    const gFavs = favs.pga || [];
    if (gFavs.length && typeof window.__pgaLiveEvents === 'function') {
      for (const ev of window.__pgaLiveEvents()) {
        const key = 'pga:' + ev.id;
        if (dismissedFavKeys.has(key)) continue;
        const hit = (ev.rows || []).find(r => gFavs.includes(r.name));
        if (hit) {
          out.push({
            key, id: ev.id, sp: 'pga', kind: 'pga',
            tag: '★ PGA LIVE',
            score: hit.name + ' (' + hit.score + ')',
            sub: ev.name + (ev.round ? ' · R' + ev.round : ''),
            c1: '#22c55e', c2: '#fbbf24',
            prio: 85,
          });
        }
      }
    }
    out.sort((a, b) => b.prio - a.prio);
    return out.slice(0, 6);
  }

  function paintPulseBar() {
    const wb = $('whisper-bar');
    if (!wb) return;
    if (!pulseItems.length) {
      wb.hidden = true;
      wb.classList.remove('v3-pulse', 'fav-live-bar');
      clearInterval(pulseTimer); pulseTimer = 0;
      return;
    }
    if (pulseIdx >= pulseItems.length) pulseIdx = 0;
    const it = pulseItems[pulseIdx];
    wb.hidden = false;
    wb.classList.add('v3-pulse', 'fav-live-bar');
    wb.dataset.whJump = String(it.id);
    wb.dataset.whSp = it.sp;
    wb.dataset.whKind = it.kind;
    wb.dataset.whKey = it.key;
    wb.style.setProperty('--pulse-c', it.c1);
    wb.style.setProperty('--pulse-c2', it.c2);
    wb.innerHTML = '<span class="v3-p-tag">' + esc(it.tag) + '</span>'
      + '<span class="v3-p-main">' + esc(it.score) + '<small>' + esc(it.sub) + '</small></span>'
      + (pulseItems.length > 1 ? '<span class="v3-p-idx">' + (pulseIdx + 1) + '/' + pulseItems.length + '</span>' : '')
      + '<button type="button" class="fav-bar-x" data-fav-bar-dismiss="' + esc(it.key) + '" aria-label="Dismiss live favorite bar" title="Dismiss">✕</button>';
    if (pulseItems.length > 1 && !pulseTimer) {
      pulseTimer = setInterval(() => {
        if (document.hidden || !pulseItems.length) return;
        pulseIdx = (pulseIdx + 1) % pulseItems.length;
        paintPulseBar();
      }, 6500);
    } else if (pulseItems.length <= 1 && pulseTimer) {
      clearInterval(pulseTimer); pulseTimer = 0;
    }
  }
  window.__v3RenderPulseBar = function () { pulseItems = buildPulseItems(); paintPulseBar(); };

  // ---------- 7. Native Dock Controls (Theme Studio Popover — Focus Spotlight removed in v2.1 Brownie) ----------
  function applyThemeSmooth(id) {
    document.documentElement.classList.add('v3-theme-fade');
    saveSettings({ theme: id });
    setTimeout(() => document.documentElement.classList.remove('v3-theme-fade'), 360);
    syncDockButtons();
  }

  function syncAutoTheme() {
    if (!load(AUTO_THEME_KEY, false)) return;
    const isLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
    const hr = new Date().getHours();
    const want = (isLight || (hr >= 7 && hr < 18)) ? 'daylight' : 'midnight';
    if (getSettings().theme !== want) applyThemeSmooth(want);
  }

  function ensureDockButtons() {
    const tools = document.querySelector('.hdr-tools');
    if (!tools || $('v3-theme-btn')) return;
    const settingsBtn = $('settings-btn');
    const thBtn = document.createElement('button');
    thBtn.type = 'button';
    thBtn.id = 'v3-theme-btn';
    thBtn.className = 'v3-dock-btn';
    thBtn.title = 'Switch Theme / Light Mode (C)';
    thBtn.setAttribute('aria-haspopup', 'true');
    thBtn.setAttribute('aria-expanded', 'false');
    tools.insertBefore(thBtn, settingsBtn || null);
  }

  function syncDockButtons() {
    ensureDockButtons();
    const thBtn = $('v3-theme-btn');
    const cur = getSettings().theme || 'midnight';
    if (thBtn) {
      thBtn.innerHTML = (cur === 'daylight' ? '☀️' : cur === 'oled' ? '⚡' : cur === 'broadcast' ? '🏟️' : '🌙');
      thBtn.classList.toggle('on', !!($('v3-theme-pop') && !$('v3-theme-pop').hidden));
    }
  }

  function toggleThemePopover(forceState) {
    let pop = $('v3-theme-pop');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'v3-theme-pop';
      pop.hidden = true;
      pop.setAttribute('role', 'dialog');
      pop.setAttribute('aria-label', 'Choose theme');
      document.body.appendChild(pop);
    }
    const open = forceState != null ? !!forceState : pop.hidden;
    pop.hidden = !open;
    const thBtn = $('v3-theme-btn');
    if (thBtn) thBtn.setAttribute('aria-expanded', String(open));
    if (!open) { syncDockButtons(); return; }
    const cur = getSettings().theme || 'midnight';
    const autoOn = !!load(AUTO_THEME_KEY, false);
    pop.innerHTML =
      '<div class="v3-tp-hdr"><span>Studio Lighting &amp; Theme</span><button type="button" class="dp-x" data-v3-tp-close aria-label="Close theme picker">✕</button></div>'
      + '<div class="v3-tp-grid">'
      + THEME_META.map(t =>
          '<button type="button" class="v3-tp-card' + (cur === t.id ? ' on' : '') + '" data-v3-pick-theme="' + t.id + '">'
          + '<span class="v3-tp-swatch" style="--sw-bg:' + t.bg + ';--sw-acc:' + t.acc + '"></span>'
          + '<span class="v3-tp-meta"><strong>' + t.name + '</strong><small>' + t.sub + '</small></span>'
          + '</button>'
        ).join('')
      + '</div>'
      + '<div class="v3-tp-foot"><span>Auto Day / Night Lighting</span>'
      + '<label class="sb-switch"><input type="checkbox" data-v3-auto-theme' + (autoOn ? ' checked' : '') + '><span class="sb-track"><span class="sb-thumb"></span></span></label>'
      + '</div>';
    syncDockButtons();
  }

  window.__v3Core = {
    triggerJumbo,
    liveHaptic,
    renderPulseBar: window.__v3RenderPulseBar,
    resetSparkHistory: () => sparkHist.clear(),
  };

  window.__v3Launch = function (what) {
    if (what === 'sim' && window.__v3Sim?.open) window.__v3Sim.open();
  };

  // ---------- 8. Event Wiring ----------
  document.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) return;

    // Dismiss Favorite Live Bar
    const dis = t.closest('[data-fav-bar-dismiss]');
    if (dis) {
      e.preventDefault();
      e.stopPropagation();
      const k = dis.dataset.favBarDismiss;
      if (k) dismissedFavKeys.add(k);
      window.__v3RenderPulseBar();
      return;
    }

    // Tap Favorite Live Bar -> open event detail sheet directly
    const wb = t.closest('#whisper-bar.fav-live-bar');
    if (wb) {
      e.preventDefault();
      const sp = wb.dataset.whSp, id = wb.dataset.whJump, kind = wb.dataset.whKind;
      if (kind === 'racing' && window.__racingBridge?.open) {
        window.__racingBridge.open(id);
        return;
      }
      if (kind === 'pga' && typeof window.__openPgaSheet === 'function') {
        window.__openPgaSheet(id);
        return;
      }
      const simSlates = window.__v3Sim?.active ? window.__v3Sim.slates : null;
      const hit = (simSlates && (simSlates[sp] || []).find(x => String(x.id) === String(id)))
        || (games || []).find(x => String(x.id) === String(id))
        || (window.__allLivePool && window.__allLivePool.get(sp + ':' + id));
      if (hit && typeof details === 'function') details(hit, null);
      return;
    }

    if (t.closest('#v3-theme-btn')) { e.stopPropagation(); toggleThemePopover(); return; }
    if (t.closest('[data-v3-tp-close]')) { toggleThemePopover(false); return; }
    const pick = t.closest('[data-v3-pick-theme]');
    if (pick) {
      save(AUTO_THEME_KEY, false);
      applyThemeSmooth(pick.dataset.v3PickTheme);
      toggleThemePopover(false);
      return;
    }

    // Close theme popover on outside click
    const pop = $('v3-theme-pop');
    if (pop && !pop.hidden && !t.closest('#v3-theme-pop')) toggleThemePopover(false);
  });

  document.addEventListener('change', e => {
    if (e.target && e.target.hasAttribute('data-v3-auto-theme')) {
      save(AUTO_THEME_KEY, e.target.checked);
      if (e.target.checked) syncAutoTheme();
    }
  });

  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      const pop = $('v3-theme-pop');
      if (pop && !pop.hidden) { toggleThemePopover(false); return; }
    }
    if (document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase();
    if (k >= '1' && k <= '8') {
      const order = typeof window.__dockOrder === 'function' ? window.__dockOrder() : Object.keys(SPORTS);
      const target = order[Number(k) - 1];
      if (target && SPORTS[target]) { sport = target; save('sport', sport); show(); }
    } else if (k === 'c') { toggleThemePopover(); }
    else if (k === 'l') { filter = 'live'; liveSub = 'allSports'; if (typeof window.__loadAllLive === 'function') window.__loadAllLive(); render(true); }
    else if (e.key === '/') { e.preventDefault(); const tog = $('search-toggle'); if (tog) tog.click(); }
  });

  registerPostRenderHook(() => {
    try {
      document.body.dataset.sport = sport;
      syncDockButtons();
      window.__v3RenderPulseBar();
    } catch {}
  });

  document.body.dataset.sport = sport;
  syncAutoTheme();
  syncDockButtons();
})();
