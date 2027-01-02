'use strict';
// LK-SPLIT v2.12.0: js/sports/racing.js (racing)

// === racing ===
(function racingV3Module() {
  const TSDB = 'https://www.thesportsdb.com/api/v1/json/123/';
  const JOL = 'https://api.jolpi.ca/ergast/f1/';
  const OPENF1 = 'https://api.openf1.org/v1/';
  const TTL = 5 * 60e3;
  const LIVE_POLL_MS = 28000;

  const SERIES = {
    f1: 'F1',
    nascar: 'NASCAR Cup',
    'nascar-oreilly': "O'Reilly",
    'nascar-truck': 'Trucks',
    indycar: 'IndyCar',
    motogp: 'MotoGP',
    nhra: 'NHRA',
    wrc: 'WRC'
  };

  const SERIES_THEME = {
    f1: { grad: 'linear-gradient(135deg,#e11d48,#9f1239)', stripe: 'linear-gradient(90deg,#ef4444,#ff8000,#fde047)', bd: 'rgba(251,113,133,.55)', tint: 'rgba(225,29,72,.22)', glow: 'rgba(225,29,72,.35)' },
    nascar: { grad: 'linear-gradient(135deg,#f59e0b,#d97706)', stripe: 'linear-gradient(90deg,#fde047,#f59e0b,#ef4444)', bd: 'rgba(251,191,36,.55)', tint: 'rgba(245,158,11,.20)', glow: 'rgba(245,158,11,.32)' },
    'nascar-oreilly': { grad: 'linear-gradient(135deg,#22c55e,#15803d)', stripe: 'linear-gradient(90deg,#4ade80,#22c55e,#facc15)', bd: 'rgba(74,222,128,.5)', tint: 'rgba(34,197,94,.18)', glow: 'rgba(34,197,94,.3)' },
    'nascar-truck': { grad: 'linear-gradient(135deg,#f97316,#c2410c)', stripe: 'linear-gradient(90deg,#fb923c,#f97316,#fde047)', bd: 'rgba(251,146,60,.55)', tint: 'rgba(249,115,22,.20)', glow: 'rgba(249,115,22,.3)' },
    indycar: { grad: 'linear-gradient(135deg,#0ea5e9,#2563eb)', stripe: 'linear-gradient(90deg,#38bdf8,#0ea5e9,#818cf8)', bd: 'rgba(56,189,248,.55)', tint: 'rgba(14,165,233,.20)', glow: 'rgba(14,165,233,.32)' },
    motogp: { grad: 'linear-gradient(135deg,#84cc16,#4d7c0f)', stripe: 'linear-gradient(90deg,#bef264,#84cc16,#22c55e)', bd: 'rgba(163,230,53,.5)', tint: 'rgba(132,204,22,.16)', glow: 'rgba(132,204,22,.28)' },
    nhra: { grad: 'linear-gradient(135deg,#eab308,#a16207)', stripe: 'linear-gradient(90deg,#fef08a,#eab308,#f97316)', bd: 'rgba(250,204,21,.5)', tint: 'rgba(234,179,8,.18)', glow: 'rgba(234,179,8,.28)' },
    wrc: { grad: 'linear-gradient(135deg,#10b981,#047857)', stripe: 'linear-gradient(90deg,#34d399,#10b981,#38bdf8)', bd: 'rgba(52,211,153,.5)', tint: 'rgba(16,185,129,.18)', glow: 'rgba(16,185,129,.28)' }
  };

  const TEAM_COLORS = [
    [/red bull/i,'#3671C6'],[/racing bulls|\brb\b|alphatauri/i,'#6692FF'],[/mclaren/i,'#FF8000'],
    [/ferrari/i,'#E8002D'],[/mercedes/i,'#27F4D2'],[/aston/i,'#229971'],[/alpine/i,'#0093CC'],
    [/williams/i,'#64C4FF'],[/haas/i,'#B6BABD'],[/audi|sauber|kick/i,'#52E252'],[/cadillac/i,'#AAAAAD'],
    [/ducati/i,'#CC0000'],[/yamaha/i,'#0A2F8F'],[/ktm/i,'#FF6600'],[/aprilia|trackhouse/i,'#6E2C91'],[/honda/i,'#E40521'],
    [/penske/i,'#facc15'],[/ganassi/i,'#ef4444'],[/andretti/i,'#38bdf8'],[/hendrick/i,'#2563eb'],[/gibbs/i,'#f97316']
  ];
  const teamColor = t => { for (const [re, c] of TEAM_COLORS) if (re.test(t || '')) return c; return '#64748b'; };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  const lastName = s => { const p = norm(s).split(/\s+/); return p[p.length - 1] || ''; };
  const j = u => apiFetch(u, { fetchOpts: { cache: 'no-store' }, timeoutMs: 9000 });
  const safe = p => p.then(v => ({ ok: true, v }), e => ({ ok: false, e }));
  const stOf = s => { const t = s?.type?.state; return t === 'in' ? 'in' : t === 'post' ? 'post' : 'pre'; };
  const fmtDT = d => (!d || isNaN(d)) ? '' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ' · ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const fmtD = d => (!d || isNaN(d)) ? '' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const cdSpan = d => (!d || isNaN(d) || d.getTime() <= Date.now()) ? '' : '<span class="rp-count" data-cd="' + d.getTime() + '">' + esc(countdown(d)) + '</span>';

  function countdown(d) {
    const ms = d.getTime() - Date.now();
    if (!(ms > 0)) return '';
    const days = Math.floor(ms / 864e5);
    if (days >= 1) return 'in ' + days + 'd';
    const h = Math.floor(ms / 36e5);
    if (h >= 1) return 'in ' + h + 'h';
    return 'in ' + Math.max(1, Math.round(ms / 6e4)) + 'm';
  }

  const STATE = {
    data: null,
    loading: null,
    err: null,
    series: load('racingSeries', 'all'),
    nascarSub: load('racingNascarSub', 'all'),
    view: 'cards',
    sched30: false,
    standOpen: false,
    standTab: 'f1-drivers',
    stands: Object.create(null),
    standLoading: Object.create(null),
    expanded: new Set(),
    modalId: null,
    modalSessionIdx: -1,
    prevPos: new Map(),
    prevLeader: new Map(),
    lastSig: '',
    pollTimer: 0,
    wx: Object.create(null),
    stints: Object.create(null),
  };
  if (!['all', 'f1', 'nascar', 'indycar', 'motogp', 'nhra', 'wrc'].includes(STATE.series)) STATE.series = 'all';

  const isFavR = n => (favs.racing || []).includes(n);
  const toggleFavR = name => {
    const set = new Set(favs.racing || []);
    set.has(name) ? set.delete(name) : set.add(name);
    favs.racing = [...set];
    save('scoreboardFavs', favs);
    try { triggerHaptic('fav'); } catch {}
    if (sport === 'racing') renderRacing();
    if (STATE.modalId && $('detail').open) paintRaceModal();
  };
  const starBtn = n => '<button type="button" class="rd-star' + (isFavR(n) ? ' on' : '') + '" data-rv-fav="' + esc(n) + '" aria-pressed="' + isFavR(n) + '" aria-label="Favorite ' + esc(n) + '">' + (isFavR(n) ? '★' : '☆') + '</button>';

  // ---- Parsers ----
  function parseEspnRacing(d, seriesKey, hasSessions) {
    return (d?.events || []).map(ev => {
      const comps = ev.competitions || [];
      if (hasSessions) {
        const sessions = comps.map(c => {
          const det = c.status?.type?.shortDetail || c.status?.type?.detail || '';
          const lm = /lap\s+(\d+)\s*(?:\/|of)\s*(\d+)/i.exec(det);
          const curLap = +c.status?.period || (lm ? +lm[1] : 0);
          const totLaps = +c.format?.regulation?.periods || +c.laps || (lm ? +lm[2] : 0);
          const order = sortCompetitors(c.competitors || []);
          return {
            name: c.type?.abbreviation || c.type?.text || '',
            date: new Date(c.date || c.startDate),
            state: stOf(c.status),
            period: curLap,
            totalLaps: totLaps,
            detail: det,
            flag: parseFlag(det, c.status),
            stage: parseStage(det),
            tv: c.broadcast || (c.broadcasts || []).flatMap(b => b.names || []).join('/'),
            order
          };
        });
        const race = sessions.find(s => /^race$/i.test(s.name)) || sessions[sessions.length - 1];
        const liveS = sessions.find(s => s.state === 'in');
        const state = stOf(ev.status) === 'post' ? 'post' : liveS ? 'in' : 'pre';
        const focus = liveS || (state === 'post' ? race : [...sessions].reverse().find(s => s.state === 'post')) || null;
        const cir = ev.circuit || {};
        return {
          id: seriesKey + '-' + ev.id, eid: String(ev.id || ''), series: seriesKey,
          name: ev.name || ev.shortName || SERIES[seriesKey],
          date: new Date(ev.date), end: ev.endDate ? new Date(ev.endDate) : null, state,
          venue: [cir.fullName, [cir.address?.city, cir.address?.country].filter(Boolean).join(', ')].filter(Boolean).join(' · '),
          city: cir.address?.city || '', country: cir.address?.country || '', circuit: cir.fullName || '',
          sessions, focus, tv: (race && race.tv) || sessions[0]?.tv || '', raceDate: race?.date || new Date(ev.date),
          src: 'ESPN', fetchedAt: Date.now()
        };
      }
      const c = comps[0] || {};
      const status = c.status || ev.status || {};
      const det = status.type?.shortDetail || status.type?.detail || '';
      const lm = /lap\s+(\d+)\s*(?:\/|of)\s*(\d+)/i.exec(det);
      const curLap = +status.period || (lm ? +lm[1] : 0);
      const totLaps = +c.format?.regulation?.periods || +c.laps || (lm ? +lm[2] : 0);
      const order = sortCompetitors(c.competitors || []);
      const st = stOf(status);
      const tv = c.broadcast || (c.broadcasts || []).flatMap(b => b.names || []).join('/');
      const date = new Date(c.date || ev.date);
      const trackM = /\bat\s+(.+)$/i.exec(ev.name || '');
      const track = c.venue?.fullName || (trackM ? trackM[1].trim() : '');
      return {
        id: seriesKey + '-' + ev.id, eid: String(ev.id || ''), series: seriesKey,
        name: ev.name || ev.shortName || SERIES[seriesKey],
        date, end: ev.endDate ? new Date(ev.endDate) : null, state: st,
        venue: track, city: c.venue?.address?.city || track, country: c.venue?.address?.country || '', circuit: track,
        sessions: [],
        focus: order.length ? { name: 'Race', order, state: st, period: curLap, totalLaps: totLaps, detail: det, flag: parseFlag(det, status), stage: parseStage(det) } : null,
        tv: tv || '', raceDate: date, src: 'ESPN', timeKnown: c.timeValid !== false, fetchedAt: Date.now()
      };
    });
  }

  // Handles NASCAR O'Reilly missing order on 1st entry cleanly (never puts unranked driver at P1 ahead of order:1)
  function sortCompetitors(raw) {
    const hasExplicit = raw.some(x => Number.isFinite(+x.order) && +x.order > 0);
    const sorted = [...raw].sort((a, b) => {
      const oa = (Number.isFinite(+a.order) && +a.order > 0) ? +a.order : (hasExplicit ? 999 : 0);
      const ob = (Number.isFinite(+b.order) && +b.order > 0) ? +b.order : (hasExplicit ? 999 : 0);
      return oa - ob;
    });
    return sorted.map((x, i) => ({
      pos: (Number.isFinite(+x.order) && +x.order > 0) ? +x.order : (i + 1),
      name: x.athlete?.displayName || x.athlete?.shortName || '',
      flag: x.athlete?.flag?.href || '',
      team: x.team?.displayName || x.team?.name || x.vehicle?.manufacturer || '',
      color: x.team?.color ? ('#' + x.team.color) : '',
      num: x.vehicle?.number || '',
      grid: x.startOrder != null ? +x.startOrder : (x.startingPosition != null ? +x.startingPosition : null),
      gap: x.gap || x.behind || '',
      status: x.status || '',
      lapsDown: x.lapsDown || 0,
      tyre: x.tyre || '',
      fl: !!x.fl
    })).filter(x => x.name);
  }

  function parseFlag(det, st) {
    const t = String(det || st?.type?.description || '').toLowerCase();
    if (/red\s*flag|suspended|stopped/.test(t)) return { kind: 'red', label: '🔴 RED FLAG' };
    if (/caution|yellow|safety\s*car|vsc/.test(t)) return { kind: 'caution', label: '🟡 CAUTION' };
    if (st?.type?.state === 'in') return { kind: 'green', label: '🟢 GREEN' };
    return null;
  }
  function parseStage(det) {
    const m = /stage\s*([123])/i.exec(String(det || ''));
    return m ? 'Stage ' + m[1] : '';
  }

  async function loadEspnSeries(path, key, hasSessions) {
    const y = new Date().getFullYear();
    const base = API + 'racing/' + path + '/scoreboard';
    const [cur, yr, nx] = await Promise.all([safe(j(base)), safe(j(base + '?dates=' + y)), safe(j(base + '?dates=' + (y + 1)))]);
    if (!cur.ok && !yr.ok && !nx.ok) throw cur.e;
    const map = new Map();
    for (const r of [yr, nx, cur]) if (r.ok) for (const e of parseEspnRacing(r.v, key, hasSessions)) map.set(e.id, e);
    return [...map.values()];
  }

  const tsdbWait = ms => new Promise(r => setTimeout(r, ms));
  const TSDB_STAGGER_MS = 450;   // r4 diet: space TheSportsDB calls instead of bursting
  function tsdbEventTs(e) {
    return e.strTimestamp ? new Date(/Z$/.test(e.strTimestamp) ? e.strTimestamp : e.strTimestamp + 'Z') : new Date(e.dateEvent + 'T00:00:00');
  }
  async function loadTsdb(series, id) {
    const y = new Date().getFullYear();
    // r4 diet: eventsseason already carries the whole season (past + upcoming), so the old
    // eventsnextleague / eventspastleague calls were redundant (9 burst calls -> 3 staggered).
    const rs = [await safe(j(TSDB + 'eventsseason.php?id=' + id + '&s=' + y))];
    const seasonEvs = rs[0].ok ? (rs[0].v?.events || []) : [];
    const hasUpcoming = seasonEvs.some(e => String(e.strStatus || '').toUpperCase() !== 'FT' && String(e.strStatus || '').toUpperCase() !== 'CANC' && tsdbEventTs(e).getTime() >= Date.now() - 6 * 36e5);
    if (rs[0].ok && !hasUpcoming) {
      // Off-season / late December: look at next season once (only when this season is done).
      await tsdbWait(TSDB_STAGGER_MS);
      rs.push(await safe(j(TSDB + 'eventsseason.php?id=' + id + '&s=' + (y + 1))));
    }
    if (rs.every(r => !r.ok)) throw rs[0].e;
    const map = new Map();
    for (const r of rs) if (r.ok) for (const e of (r.v?.events || [])) {
      if (series === 'motogp' && /\btest\b/i.test(e.strEvent || '')) continue;
      if (series === 'wrc' && /\bSS\d+\b/i.test(e.strEvent || '')) continue; // WRC season lists every special stage (SS1, SS2…) — keep only the rally itself
      const ts = tsdbEventTs(e);
      const st = String(e.strStatus || '').toUpperCase();
      const state = st === 'CANC' ? 'canc' : (st === 'FT' || ts.getTime() < Date.now() - 6 * 36e5 ? 'post' : 'pre');
      const lines = String(e.strResult || '').split(/\r?\n/).map(l => l.split('\t').map(x => x.trim()).filter(Boolean));
      const order = series === 'motogp'
        ? lines.filter(p => p.length >= 2 && /^\d+$/.test(p[0])).map(p => ({ pos: +p[0], name: p[1], team: p[2] || '', gap: p[3] || '' }))
        : lines.filter(p => p.length >= 2).map((p, i) => ({ pos: i + 1, name: p[0], team: p[1], gap: '' }));
      map.set(series + '-' + e.idEvent, {
        id: series + '-' + e.idEvent, series, name: e.strEvent || SERIES[series], date: ts, state,
        venue: [e.strVenue, e.strCountry].filter(Boolean).join(' · '), city: e.strCity || '', country: e.strCountry || '',
        sessions: [], focus: order.length ? { name: 'Race', order, state: 'post' } : null,
        tv: '', raceDate: ts, src: 'TheSportsDB', timeKnown: !!(e.strTime && e.strTime !== '00:00:00'), fetchedAt: Date.now()
      });
    }
    return [...map.values()];
  }

  async function loadAllRacing(opts) {
    const skipTsdb = !!(opts && opts.skipTsdb);
    const jobs = [
      ['f1', loadEspnSeries('f1', 'f1', true)],
      ['nascar', loadEspnSeries('nascar-premier', 'nascar', false)],
      ['nascar-oreilly', loadEspnSeries('nascar-secondary', 'nascar-oreilly', false)],
      ['nascar-truck', loadEspnSeries('nascar-truck', 'nascar-truck', false)],
      ['indycar', loadEspnSeries('irl', 'indycar', false)],
    ];
    const res = await Promise.all(jobs.map(([k, p]) => safe(p).then(r => [k, r])));
    // TheSportsDB series load one at a time, 450ms apart, and only when Racing is actually open.
    if (!skipTsdb) {
      const tsdbSeries = [['motogp', 4407], ['nhra', 5309], ['wrc', 4409]];
      for (let i = 0; i < tsdbSeries.length; i++) {
        if (i) await tsdbWait(TSDB_STAGGER_MS);
        const [k, id] = tsdbSeries[i];
        res.push([k, await safe(loadTsdb(k, id))]);
      }
    }
    const events = [], errors = {};
    for (const [k, r] of res) {
      if (r.ok) events.push(...r.v);
      else errors[k] = true;
    }
    if (skipTsdb && STATE.data) {
      // Keep any previously cached MotoGP/NHRA/WRC events rather than dropping them.
      for (const e of STATE.data.events || []) if (e && e.src === 'TheSportsDB') events.push(e);
    }
    events.sort((a, b) => a.date - b.date);
    trackMovements(events);
    racingCueTransitions(events);
    return { events, errors, at: Date.now(), tsdbPending: skipTsdb };
  }

  async function pollLiveOnly() {
    const cur = STATE.data;
    if (!cur || !cur.events) return;
    const liveSeries = [...new Set(cur.events.filter(e => e.state === 'in').map(e => e.series))];
    if (!liveSeries.length) return;
    const mapPath = { f1: ['f1', true], nascar: ['nascar-premier', false], 'nascar-oreilly': ['nascar-secondary', false], 'nascar-truck': ['nascar-truck', false], indycar: ['irl', false] };
    const updates = await Promise.all(liveSeries.filter(s => mapPath[s]).map(async s => {
      const [path, hasSes] = mapPath[s];
      try {
        const d = await j(API + 'racing/' + path + '/scoreboard');
        return [s, parseEspnRacing(d, s, hasSes)];
      } catch { return [s, null]; }
    }));
    let merged = [...cur.events];
    for (const [s, evs] of updates) {
      if (!evs) continue;
      const byId = new Map(evs.map(e => [e.id, e]));
      merged = merged.map(e => byId.get(e.id) || e);
    }
    trackMovements(merged);
    racingCueTransitions(merged);
    const sig = racingSig(merged);
    STATE.data = { ...cur, events: merged, at: Date.now() };
    save('rp-cache-racing', STATE.data);
    if (sig !== STATE.lastSig) {
      STATE.lastSig = sig;
      if (sport === 'racing') renderRacing();
      if (STATE.modalId && $('detail').open) paintRaceModal();
    }
  }

  // v2.2: flag mood accent class for live racing (existing focus.flag data only)
  function flagMoodClass(ev) {
    if (!ev || ev.state !== 'in' || !ev.focus?.flag) return '';
    const k = String(ev.focus.flag.kind || '').toLowerCase();
    if (k === 'red') return ' flag-red';
    if (k === 'caution' || k === 'yellow') return ' flag-caution';
    if (k === 'green') return ' flag-green';
    return '';
  }
  // v2.2: racing live haptic cues from real polling transitions (no new calls; diff of successive racing payloads)
  const rcPrev = new Map(); // event id -> { state, flag, leader }
  function racingCueTransitions(events) {
    const seen = new Set();
    let cue = '';
    for (const e of events || []) {
      const id = String(e.id); seen.add(id);
      const cur = { state: e.state, flag: e.state === 'in' ? String(e.focus?.flag?.kind || '') : '', leader: e.focus?.order?.[0]?.name || '' };
      const o = rcPrev.get(id);
      rcPrev.set(id, cur);
      if (!o) continue;
      const started = o.state === 'pre' && cur.state === 'in';
      const toGreen = cur.state === 'in' && (o.flag === 'caution' || o.flag === 'red') && cur.flag === 'green';
      if (started || toGreen) { cue = 'f1start'; continue; }
      if (cue === 'f1start' || cur.state !== 'in' || o.state !== 'in') continue;
      const leaderChanged = o.leader && cur.leader && o.leader !== cur.leader;
      const flagged = o.flag && cur.flag && o.flag !== cur.flag && (cur.flag === 'caution' || cur.flag === 'red');
      if (leaderChanged || flagged) cue = 'pitradio';
    }
    for (const id of [...rcPrev.keys()]) if (!seen.has(id)) rcPrev.delete(id);
    if (cue && typeof window.__liveHaptic === 'function') { try { window.__liveHaptic(cue); } catch {} }
  }

  function trackMovements(events) {
    for (const e of events) {
      if (e.state !== 'in' || !e.focus || !e.focus.order || !e.focus.order.length) continue;
      const prev = STATE.prevPos.get(e.id);
      const nextMap = new Map();
      e.focus.order.forEach((o, i) => {
        const p = o.pos || (i + 1);
        nextMap.set(o.name, p);
        if (prev && prev.has(o.name)) o.delta = prev.get(o.name) - p;
        else if (o.grid && o.grid > 0) o.delta = o.grid - p;
      });
      const lead = e.focus.order[0].name;
      const pl = STATE.prevLeader.get(e.id);
      if (pl && pl.name && pl.name !== lead) STATE.prevLeader.set(e.id, { name: lead, prev: pl.name, changedAt: Date.now() });
      else if (!pl) STATE.prevLeader.set(e.id, { name: lead, prev: '', changedAt: 0 });
      STATE.prevPos.set(e.id, nextMap);
    }
  }

  function racingSig(evs) {
    return (evs || []).map(e => e.id + ':' + e.state + ':' + (e.focus?.period || 0) + ':' + (e.focus?.order || []).slice(0, 10).map(o => o.pos + o.name + (o.gap || '')).join(',')).join('|');
  }

  function hydrateCache() {
    if (STATE.data) return;
    const c = load('rp-cache-racing', null);
    if (c && Array.isArray(c.events)) {
      for (const e of c.events) {
        for (const k of ['date', 'end', 'raceDate']) if (e[k] && !(e[k] instanceof Date)) e[k] = new Date(e[k]);
        for (const s of e.sessions || []) if (s.date && !(s.date instanceof Date)) s.date = new Date(s.date);
      }
      STATE.data = c;
      STATE.lastSig = racingSig(c.events);
    }
  }

  async function loadRacing(force, opts) {
    const skipTsdb = !!(opts && opts.skipTsdb) && sport !== 'racing';
    hydrateCache();
    const tsdbMissing = !skipTsdb && !!(STATE.data && STATE.data.tsdbPending);
    if (!force && STATE.data && Date.now() - STATE.data.at < TTL && !tsdbMissing) return;
    if (STATE.loading) {
      const inflight = STATE.loading;
      // A background (ESPN-only) load is running and Racing now wants TheSportsDB: run after it.
      return (!skipTsdb && STATE.loadingSkipTsdb) ? inflight.then(() => loadRacing(false)) : inflight;
    }
    STATE.loadingSkipTsdb = skipTsdb;
    STATE.loading = (async () => {
      try {
        STATE.data = await loadAllRacing({ skipTsdb });
        STATE.err = null;
        STATE.lastSig = racingSig(STATE.data.events);
        save('rp-cache-racing', STATE.data);
        enrichF1FromJolpica();
        fetchUpcomingWeather();
      } catch (e) { STATE.err = String(e?.message || e); }
      finally {
        STATE.loading = null;
        STATE.loadingSkipTsdb = false;
        if (sport === 'racing') renderRacing();
        scheduleRacingPoll();
      }
    })();
    return STATE.loading;
  }

  function scheduleRacingPoll() {
    clearTimeout(STATE.pollTimer);
    if (document.hidden || sport !== 'racing') return;
    const liveEvs = (STATE.data?.events || []).filter(e => e.state === 'in');
    const hasLive = liveEvs.length > 0;
    const adaptOn = typeof getSettings !== 'function' || getSettings().adaptivePolling !== false;
    let delay = TTL;
    if (hasLive) {
      if (!adaptOn) delay = LIVE_POLL_MS;
      else {
        const finalLaps = liveEvs.some(e => {
          const f = e.focus;
          return f && f.period > 0 && f.totalLaps > 0 && (f.totalLaps - f.period) <= 10;
        });
        const allStopped = liveEvs.every(e => e.focus?.flag?.kind === 'red');
        delay = finalLaps ? 12000 : allStopped ? 30000 : 20000;
      }
    }
    window.__pollCadenceMs = delay;
    STATE.pollTimer = setTimeout(() => {
      if (document.hidden || sport !== 'racing') return;
      if (hasLive) pollLiveOnly().finally(scheduleRacingPoll);
      else loadRacing(true);
    }, delay);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && sport === 'racing') scheduleRacingPoll(); else clearTimeout(STATE.pollTimer); });

  async function enrichF1FromJolpica() {
    const evs = (STATE.data?.events || []).filter(e => e.series === 'f1' && e.state === 'post');
    if (!evs.length) return;
    let rounds = load('rp-cache-jol-res', null);
    if (!rounds || Date.now() - rounds.at > 6 * 36e5) {
      try {
        const d = await j(JOL + 'current/results.json?limit=100');
        const map = {};
        for (const r of d?.MRData?.RaceTable?.Races || []) map[r.date] = r;
        rounds = { at: Date.now(), map };
        save('rp-cache-jol-res', rounds);
      } catch { return; }
    }
    let changed = false;
    for (const e of evs) {
      const rd = e.raceDate || e.date;
      const keys = [0, -1, 1].map(d => new Date(rd.getTime() + d * 864e5).toISOString().slice(0, 10));
      const r = keys.map(k => rounds.map[k]).find(Boolean);
      if (!r || !e.focus) continue;
      e.jolRound = +r.round;
      const byLast = {};
      for (const x of r.Results || []) {
        const nm = ((x.Driver?.givenName || '') + ' ' + (x.Driver?.familyName || '')).trim();
        byLast[lastName(nm)] = {
          team: x.Constructor?.name || '',
          gap: x.Time?.time || x.status || '',
          grid: x.grid != null ? +x.grid : null,
          fl: String(x.FastestLap?.rank) === '1',
          dnf: !/^finished$/i.test(x.status || '') && !/lap/i.test(x.status || '')
        };
      }
      e.focus.order = e.focus.order.map(o => {
        const x = byLast[lastName(o.name)];
        return x ? { ...o, team: x.team || o.team, gap: x.gap || o.gap, grid: x.grid ?? o.grid, fl: x.fl, dnf: x.dnf, delta: x.grid > 0 ? x.grid - o.pos : o.delta } : o;
      });
      changed = true;
    }
    if (changed && sport === 'racing') renderRacing();
  }

  async function loadOpenF1Stints(e) {
    if (!e || e.series !== 'f1' || e.state !== 'post') return null;
    const key = 'rp-cache-of1-stints-' + e.id;
    const hit = STATE.stints[e.id] || load(key, null);
    if (hit) { STATE.stints[e.id] = hit; return hit; }
    try {
      const y = (e.raceDate || e.date).getUTCFullYear();
      const ses = await j(OPENF1 + 'sessions?year=' + y + '&session_type=Race');
      const rd = (e.raceDate || e.date).getTime();
      const match = (ses || []).find(s => Math.abs(new Date(s.date_start).getTime() - rd) < 2 * 864e5);
      if (!match) return null;
      const stints = await j(OPENF1 + 'stints?session_key=' + match.session_key);
      const byNum = {};
      for (const st of stints || []) {
        const n = String(st.driver_number);
        (byNum[n] || (byNum[n] = [])).push({ c: (st.compound || '')[0] || '', laps: (st.lap_end || 0) - (st.lap_start || 0) + 1 });
      }
      STATE.stints[e.id] = byNum;
      save(key, byNum);
      return byNum;
    } catch { return null; }
  }

  async function fetchUpcomingWeather() {
    const now = Date.now();
    const soon = (STATE.data?.events || []).filter(e => e.state === 'pre' && e.city && e.date.getTime() > now && e.date.getTime() - now <= 5 * 864e5).slice(0, 2);
    for (const e of soon) {
      if (STATE.wx[e.id]) continue;
      const ck = 'om-cache-race-' + e.id;
      const hit = load(ck, null);
      if (hit && Date.now() - hit.at < 3 * 36e5) { STATE.wx[e.id] = hit.val; continue; }
      try {
        const g = await j('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(e.city.split(',')[0]) + '&count=1');
        const pt = g?.results?.[0]; if (!pt) continue;
        const day = (e.raceDate || e.date).toISOString().slice(0, 10);
        const w = await j('https://api.open-meteo.com/v1/forecast?latitude=' + pt.latitude + '&longitude=' + pt.longitude + '&daily=temperature_2m_max,precipitation_probability_max,weather_code&temperature_unit=fahrenheit&timezone=UTC&start_date=' + day + '&end_date=' + day);
        const hi = w?.daily?.temperature_2m_max?.[0], rain = w?.daily?.precipitation_probability_max?.[0];
        if (hi != null) {
          const val = Math.round(hi) + '°F' + (rain != null ? ' · 💧' + Math.round(rain) + '%' : '');
          STATE.wx[e.id] = val;
          save(ck, { at: Date.now(), val });
          if (sport === 'racing') renderRacing();
        }
      } catch {}
    }
  }

  async function loadStandingsTab(tab) {
    if (STATE.stands[tab] || STATE.standLoading[tab]) return;
    STATE.standLoading[tab] = true;
    try {
      if (tab === 'f1-drivers' || tab === 'f1-constructors') {
        const [dj, cj] = await Promise.all([safe(j(JOL + 'current/driverStandings.json')), safe(j(JOL + 'current/constructorStandings.json'))]);
        if (dj.ok) {
          const list = dj.v?.MRData?.StandingsTable?.StandingsLists?.[0]?.DriverStandings || [];
          STATE.stands['f1-drivers'] = list.map(x => ({ pos: +x.position, name: ((x.Driver?.givenName || '') + ' ' + (x.Driver?.familyName || '')).trim(), team: x.Constructors?.[0]?.name || '', pts: +x.points || 0, wins: +x.wins || 0 }));
        }
        if (cj.ok) {
          const list = cj.v?.MRData?.StandingsTable?.StandingsLists?.[0]?.ConstructorStandings || [];
          STATE.stands['f1-constructors'] = list.map(x => ({ pos: +x.position, name: x.Constructor?.name || '', team: x.Constructor?.name || '', pts: +x.points || 0, wins: +x.wins || 0 }));
        }
      } else {
        const pathMap = { 'nascar': 'nascar-premier', 'nascar-oreilly': 'nascar-secondary', 'nascar-truck': 'nascar-truck', 'indycar': 'irl' };
        const d = await j('https://site.api.espn.com/apis/v2/sports/racing/' + pathMap[tab] + '/standings');
        const entries = d?.children?.[0]?.standings?.entries || [];
        STATE.stands[tab] = entries.map((en, i) => {
          const g = nm => (en.stats || []).find(x => x.name === nm)?.displayValue || '';
          return { pos: +(g('rank') || (i + 1)), name: en.athlete?.displayName || '', team: '', pts: parseFloat(g('championshipPts')) || 0, wins: +(g('wins') || 0) };
        }).sort((a, b) => a.pos - b.pos);
      }
    } catch {}
    STATE.standLoading[tab] = false;
    if (sport === 'racing') renderRacing();
  }

  

  function themeStyle(series) {
    const t = SERIES_THEME[series] || SERIES_THEME.f1;
    return '--sr-grad:' + t.grad + ';--sr-stripe:' + t.stripe + ';--sr-bd:' + t.bd + ';--sr-tint:' + t.tint + ';--sr-glow:' + t.glow;
  }
  function isGapUnder1s(gap) {
    const m = /^\+?0?\.\d+\s*s?$/i.exec(String(gap || '').trim());
    return !!(m && parseFloat(m[0]) > 0 && parseFloat(m[0]) < 1.0);
  }
  function deltaBadge(d) {
    if (!Number.isFinite(d) || d === 0) return '';
    return d > 0 ? '<span class="rv3-delta up">▲' + d + '</span>' : '<span class="rv3-delta dn">▼' + Math.abs(d) + '</span>';
  }
  function tyrePill(c) {
    const k = String(c || '').toUpperCase()[0];
    if (!['S', 'M', 'H', 'I', 'W'].includes(k)) return '';
    return '<span class="rv3-tyre ' + k + '" title="Tyre: ' + k + '">' + k + '</span>';
  }

  function driverRowHTML(o, e, isF1) {
    const p = o.pos;
    const pStr = p < 10 ? '0' + p : String(p);
    const shCls = p === 1 ? 'p1' : p === 2 ? 'p2' : p === 3 ? 'p3' : '';
    const ovt = isF1 && p > 1 && isGapUnder1s(o.gap) ? '<span class="rv3-ovt">⚡ OVERTAKE</span>' : '';
    const fl = o.fl ? '<span class="rv3-fl">FL</span>' : '';
    const tc = (o.color && /^#[0-9a-f]{6}$/i.test(o.color)) ? o.color : teamColor(o.team);
    return '<div class="rp-row' + (isFavR(o.name) ? ' rd-fav' : '') + (o.fl ? ' rv3-fl-row' : '') + '" style="--tc:' + tc + '">'
      + '<span class="rv3-shield ' + shCls + '">' + pStr + '</span>'
      + starBtn(o.name)
      + '<span class="rp-name"><span>' + esc(o.name) + deltaBadge(o.delta) + ((fl || ovt) ? '<span class="rv3-chips rv3-chips-inline">' + fl + ovt + '</span>' : '') + '</span>' + ((o.team || fl || ovt) ? '<small class="rd-team">' + (o.team ? esc(o.team) + (o.grid ? '<span class="rd-grid"> · Grid P' + o.grid + '</span>' : '') : '') + ((fl || ovt) ? '<span class="rv3-chips rv3-chips-sub">' + fl + ovt + '</span>' : '') + '</small>' : '') + '</span>'
      + '<span class="rp-gap" style="display:inline-flex;align-items:center;gap:5px">' + tyrePill(o.tyre) + esc(o.gap || '') + '</span>'
      + '</div>';
  }

  function podiumHTML(order) {
    if (!order || order.length < 3) return '';
    const [p1, p2, p3] = [order[0], order[1], order[2]];
    const step = (o, cls, medal) => '<div class="rv3-step ' + cls + '">'
      + '<span class="rv3-shield ' + (cls === 's1' ? 'p1' : cls === 's2' ? 'p2' : 'p3') + '">' + medal + '</span>'
      + '<b>' + esc(o.name) + '</b>'
      + '<small>' + esc(o.gap || o.team || '') + (o.fl ? ' · FL' : '') + '</small>'
      + '</div>';
    return '<div class="rv3-podium">' + step(p2, 's2', '02') + step(p1, 's1', '01') + step(p3, 's3', '03') + '</div>';
  }

  function raceFinalStyleAHTML(e) {
    if (!FEATURES.styleASummaries || e.state !== 'post' || !e.focus?.order?.length) return '';
    const p1 = e.focus.order[0], p2 = e.focus.order[1];
    const close = p2 && isGapUnder1s(p2.gap);
    const mover = [...e.focus.order].filter(o => Number.isFinite(o.delta) && o.delta >= 3).sort((a, b) => b.delta - a.delta)[0];
    const badge = close ? '🏁 CLOSE FINISH' : '🏆 WINNER';
    const stat = p1.name + (p2 && p2.gap ? ' (' + p2.gap + ')' : '') + (mover ? ' · ' + lastName(mover.name).toUpperCase().slice(0, 3) + ' ▲+' + mover.delta : '');
    return '<div class="fs-line"><span class="fs-badge ' + (close ? 'hot' : '') + '">' + badge + '</span><span class="fs-stat">' + esc(stat) + '</span></div>';
  }

  function raceCardHTML(e, isHero) {
    const live = e.state === 'in', fin = e.state === 'post', pre = e.state === 'pre';
    const isDesktop = window.innerWidth >= 960;
    const isF1 = e.series === 'f1';
    const f = e.focus;
    const open = STATE.expanded.has(e.id);
    const isRaceWeek = pre && e.date.getTime() > Date.now() && (e.date.getTime() - Date.now()) <= 6 * 864e5;
    const agoS = e.fetchedAt ? Math.max(0, Math.round((Date.now() - e.fetchedAt) / 1000)) : 0;

    let topBadges = '<span class="rv3-sbadge">' + esc(SERIES[e.series] || e.series) + '</span>';
    if (live) {
      topBadges += '<span class="rp-st live">● LIVE' + (f?.period && f?.totalLaps ? ' · Lap ' + f.period + '/' + f.totalLaps : '') + '</span>';
      if (f?.flag) topBadges += '<span class="rv3-flag ' + f.flag.kind + '">' + f.flag.label + '</span>';
      if (f?.stage) topBadges += '<span class="enr-pill ser">' + esc(f.stage) + '</span>';
      topBadges += '<span class="rv3-fresh"><span class="rv3-fresh-lbl">Live · </span>' + agoS + 's ago</span>';
    } else if (fin) {
      topBadges += '<span class="rp-st fin">FINAL</span>';
    } else {
      topBadges += '<span class="rp-st pre">' + esc(fmtDT(e.raceDate || e.date)) + '</span>' + cdSpan(e.raceDate || e.date);
      if (isRaceWeek) topBadges += '<span class="enr-pill ser">🔥 RACE WEEK</span>';
    }
    if (e.tv) topBadges += '<span class="rp-tv">' + esc(e.tv) + '</span>';

    let newLeadHTML = '';
    const pl = STATE.prevLeader.get(e.id);
    if (live && ((pl && pl.changedAt && Date.now() - pl.changedAt < 60000) || (window.__racingPreview?.getEvent?.()?.id === e.id))) {
      const leadName = f?.order?.[0]?.name || '';
      if (leadName) newLeadHTML = '<div class="rv3-newlead"><span>⚡ NEW LEADER · ' + esc(leadName) + '</span><span>P1</span></div>';
    }

    // v2.3 Racing Pit Wall 2.0: Full-field Live Battle Radar (scans top 10, prefers P1 duel, catches DRS/pack battles)
    let battleHTML = '';
    let topBattle = null;
    if (live && f?.order?.length >= 2) {
      const lim = Math.min(10, f.order.length);
      const maxGap = isF1 ? 1.4 : (e.series === 'indycar' ? 1.2 : 0.45);
      const parseGapSec = str => {
        const s = String(str || '').trim();
        if (!s || /lap|out|dnf/i.test(s)) return null;
        const m = s.match(/([0-9]+(?:\.[0-9]+)?)/);
        return m ? parseFloat(m[1]) : null;
      };
      for (let idx = 1; idx < lim; idx++) {
        const ahead = f.order[idx - 1], behind = f.order[idx];
        const gBehind = parseGapSec(behind.gap);
        const gAhead = idx === 1 ? 0 : parseGapSec(ahead.gap);
        if (gBehind == null || gAhead == null) continue;
        const diff = +(gBehind - gAhead).toFixed(3);
        if (diff > 0 && diff <= maxGap) {
          const score = (idx === 1 ? 0 : 0.35) + diff;
          if (!topBattle || score < topBattle.score) {
            topBattle = { pos: idx, ahead, behind, diff, drs: isF1 && diff < 1.0, score };
          }
        }
      }
      if (topBattle) {
        const gapFmt = '+' + topBattle.diff.toFixed(topBattle.diff < 1 ? 3 : 2) + 's';
        battleHTML = '<div class="rv3-battle v24-battle-radar' + (topBattle.drs ? ' is-drs' : '') + '">'
          + '<span class="rv3-bat-tag">' + (topBattle.drs ? '⚡ DRS · P' + topBattle.pos : '⚔️ BATTLE · P' + topBattle.pos) + '</span>'
          + '<span class="rv3-bat-txt"><b>' + esc(lastName(topBattle.ahead.name).toUpperCase()) + '</b> vs <b>' + esc(lastName(topBattle.behind.name).toUpperCase()) + '</b> · ' + esc(gapFmt) + '</span>'
          + '</div>';
      }
    }

    // v2.3 Racing Pit Wall 2.0: Grid-to-Now Hard Charger & 3-Second Race Story Bar
    let chargerHTML = '';
    if ((live || fin) && f?.order?.length >= 3) {
      const bestMover = f.order.filter(o => Number.isFinite(o.delta) && o.delta >= 2).sort((a, b) => b.delta - a.delta)[0];
      if (bestMover) {
        chargerHTML = '<span class="v24-hc-chip" title="Biggest position gain from starting grid">🔥 HARD CHARGER · <b>' + esc(lastName(bestMover.name).toUpperCase()) + '</b> <em>▲+' + bestMover.delta + '</em></span>';
      }
    }

    let progHTML = '';
    let storyBarHTML = '';
    if (live && f?.period > 0 && f?.totalLaps > 0) {
      const pct = Math.max(3, Math.min(98, (f.period / f.totalLaps) * 100)).toFixed(1);
      progHTML = '<div class="rv3-prog"><div class="rv3-track"><div class="rv3-fill" style="width:' + pct + '%"></div><span class="rv3-marker" style="left:' + pct + '%"></span></div><span class="rv3-lap-lbl">🏁 LAP ' + f.period + '/' + f.totalLaps + '</span></div>';
    }
    if (live || fin) {
      const steps = [];
      steps.push('<span class="v24-rs-node done">🚦 Start</span>');
      if (live && f?.flag) {
        const flCls = f.flag.kind === 'red' ? 'hot' : f.flag.kind === 'caution' ? 'warn' : 'ok';
        steps.push('<span class="v24-rs-node ' + flCls + '">' + esc(f.flag.label) + '</span>');
      }
      if (topBattle) {
        const abA = lastName(topBattle.ahead.name).toUpperCase().slice(0, 3);
        const abB = lastName(topBattle.behind.name).toUpperCase().slice(0, 3);
        steps.push('<span class="v24-rs-node hot">⚔️ P' + topBattle.pos + ' ' + esc(abA) + '/' + esc(abB) + '</span>');
      } else if (f?.order?.[0]) {
        steps.push('<span class="v24-rs-node ok">' + (fin ? '🏆 ' : '⚡ P1 ') + esc(lastName(f.order[0].name).toUpperCase()) + '</span>');
      }
      if (live && f?.period > 0 && f?.totalLaps > 0) {
        const rem = Math.max(0, f.totalLaps - f.period);
        steps.push('<span class="v24-rs-node' + (rem <= 10 ? ' hot' : '') + '">' + (rem <= 10 ? '🔥 ' + rem + ' to go' : 'Lap ' + f.period + '/' + f.totalLaps) + '</span>');
      } else if (fin) {
        steps.push('<span class="v24-rs-node done">🏁 Checkered</span>');
      }
      storyBarHTML = '<div class="v24-race-story" aria-label="Race story timeline">' + steps.join('<i class="v24-rs-sep" aria-hidden="true">›</i>') + '</div>';
    }

    let nextSesHTML = '';
    if (!fin && !live && e.sessions?.length > 1) {
      const sesPills = e.sessions.slice(0, 5).map(s => {
        const cls = s.state === 'in' ? 'live' : s.state === 'post' ? 'done' : 'up';
        return '<span class="rv3-ses-pip ' + cls + '">' + (s.state === 'post' ? '✓ ' : s.state === 'in' ? '● ' : '') + esc(s.name) + '</span>';
      }).join('');
      const nx = e.sessions.find(s => s.state !== 'post');
      nextSesHTML = '<div class="rv3-ses-strip"><div class="rv3-ses-pips">' + sesPills + '</div>'
        + (nx ? '<div class="rv3-ses-nx">Next: <b>' + esc(nx.name) + '</b> · ' + esc(fmtDT(nx.date)) + (nx.tv ? ' · ' + esc(nx.tv) : '') + '</div>' : '')
        + '</div>';
    } else if (!fin && !live && isF1 && e.sessions?.length) {
      const nx = e.sessions.find(s => s.state !== 'post');
      if (nx) nextSesHTML = '<div class="rv3-next-ses"><span>Next: <b>' + esc(nx.name) + '</b> · ' + esc(fmtDT(nx.date)) + (nx.tv ? ' · ' + esc(nx.tv) : '') + '</span></div>';
    }
    const wxPill = pre && STATE.wx[e.id] ? '<div class="rv3-meta-bar"><span>🌤️ Track Forecast: ' + esc(STATE.wx[e.id]) + '</span></div>' : '';

    let bodyHTML = '';
    if (fin && f?.order?.length >= 3 && !open) {
      bodyHTML = podiumHTML(f.order) + raceFinalStyleAHTML(e)
        + '<button type="button" class="rp-more" data-rp-expand="' + esc(e.id) + '">View all ' + f.order.length + ' drivers ▾</button>';
    } else if (f?.order?.length) {
      const baseCut = isHero && isDesktop ? 10 : (isDesktop ? 5 : 4);
      const shown = open ? f.order : f.order.slice(0, baseCut);
      const rows = shown.map(o => driverRowHTML(o, e, isF1)).join('');
      const shownNames = new Set(shown.map(x => x.name));
      const extraFavs = f.order.filter(o => !shownNames.has(o.name) && isFavR(o.name));
      const favBox = extraFavs.length
        ? '<div class="rv3-pinned-drv"><div class="rv3-pinned-lbl">★ YOUR STARRED DRIVER</div>' + extraFavs.map(o => driverRowHTML(o, e, isF1)).join('') + '</div>'
        : '';
      const outCnt = f.order.filter(o => o.dnf).length;
      const previewCardActs = window.__racingPreview?.cardMetaActionsHTML ? window.__racingPreview.cardMetaActionsHTML(e) : '';
      const runMeta = live || outCnt ? '<div class="rv3-meta-bar"><span>' + (f.order.length - outCnt) + ' running' + (outCnt ? ' · ' + outCnt + ' DNF' : '') + '</span>' + previewCardActs + '</div>' : '';
      const expBtn = f.order.length > baseCut
        ? '<button type="button" class="rp-more" data-rp-expand="' + esc(e.id) + '">' + (open ? 'Show fewer ▴' : 'View all ' + f.order.length + ' drivers ▾') + '</button>'
        : '';
      bodyHTML = '<div class="rp-lead">' + rows + '</div>' + favBox + runMeta + expBtn;
    }

    return '<article class="rp-card rv3 s-' + e.series + (live ? ' live' : '') + (isHero ? ' rv3-hero' : '') + (isRaceWeek ? ' race-week' : '') + (open ? ' is-expanded' : '') + flagMoodClass(e) + '" style="' + themeStyle(e.series) + '" data-rp-id="' + esc(e.id) + '" data-rd-open="' + esc(e.id) + '">'
      + '<div class="rv3-stripe"></div>'
      + '<div class="rp-top">' + topBadges + '</div>'
      + '<div class="rp-title">' + esc(e.name) + '</div>'
      + ((e.venue || e.tv) ? '<div class="rp-venue"><span class="rp-venue-txt">' + esc(e.venue || '') + '</span>' + (e.tv ? '<span class="rp-venue-tv">' + (e.venue ? ' · ' : '') + '📺 ' + esc(e.tv) + '</span>' : '') + '</div>' : '')
      + newLeadHTML + (chargerHTML ? '<div class="v24-hc-row">' + chargerHTML + '</div>' : '') + battleHTML + progHTML + storyBarHTML + nextSesHTML + wxPill + bodyHTML
      + '</article>';
  }

  function pitWallHeroHTML(allEvs) {
    const liveEv = allEvs.find(e => e.state === 'in');
    const nextEv = allEvs.filter(e => e.state === 'pre' && e.date.getTime() >= Date.now() - 36e5).sort((a, b) => a.date - b.date)[0];
    const ser = liveEv?.series || (STATE.series !== 'all' ? STATE.series : (nextEv?.series || 'f1'));
    const t = SERIES_THEME[ser] || SERIES_THEME.f1;
    const activeSeriesCnt = new Set(allEvs.map(e => e.series.startsWith('nascar') ? 'nascar' : e.series)).size;
    let kicker = '🏁 APEX PIT-WALL TELEMETRY';
    let headline = 'All Motorsport Series';
    let sub = activeSeriesCnt + ' active series · Live timing, stints & championship standings';
    if (liveEv) {
      const f = liveEv.focus;
      kicker = '🟢 TRACK LIVE · ' + (SERIES[liveEv.series] || liveEv.series).toUpperCase();
      headline = liveEv.name;
      sub = (f?.period && f?.totalLaps ? 'Lap ' + f.period + '/' + f.totalLaps + ' · ' : '') + (f?.order?.[0] ? 'P1 ' + f.order[0].name : liveEv.venue || 'In progress');
    } else if (nextEv) {
      kicker = '🚦 NEXT LIGHTS OUT · ' + (SERIES[nextEv.series] || nextEv.series).toUpperCase();
      headline = nextEv.name;
      sub = fmtDT(nextEv.raceDate || nextEv.date) + (nextEv.venue ? ' · ' + nextEv.venue : '');
    }
    const cdPill = (!liveEv && nextEv) ? '<span class="rv3-pw-cd">' + esc(countdown(nextEv.raceDate || nextEv.date) || 'SOON') + '</span>' : '';
    const previewBtn = window.__racingPreview?.pitWallBtnHTML ? window.__racingPreview.pitWallBtnHTML() : '';
    return '<div class="rv3-pitwall' + flagMoodClass(liveEv) + '" style="--sr-grad:' + t.grad + ';--sr-stripe:' + t.stripe + ';--sr-glow:' + t.glow + '">'
      + '<div class="rv3-pw-left">'
      + '<span class="rv3-pw-kicker">' + esc(kicker) + '</span>'
      + '<strong class="rv3-pw-title">' + esc(headline) + '</strong>'
      + '<span class="rv3-pw-sub">' + esc(sub) + '</span>'
      + '</div>'
      + ((cdPill || previewBtn) ? '<div class="rv3-pw-right">' + cdPill + previewBtn + '</div>' : '')
      + '</div>';
  }

  function standingsPanelHTML() {
    let body = '';
    if (STATE.standOpen) {
      const tabs = [
        ['f1-drivers', 'F1 Drivers'],
        ['f1-constructors', 'F1 Teams'],
        ['nascar', 'NASCAR Cup'],
        ['nascar-oreilly', "O'Reilly"],
        ['nascar-truck', 'Trucks'],
        ['indycar', 'IndyCar']
      ];
      const tabBar = '<div class="rd-tabs">' + tabs.map(([k, l]) => '<button type="button" data-rv-stab="' + k + '" class="' + (STATE.standTab === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
      const rows = STATE.stands[STATE.standTab];
      if (!rows) {
        body = '<div class="rd-stand-body">' + tabBar + '<div class="rp-note">Loading standings…</div></div>';
      } else {
        const p1Pts = rows[0]?.pts || 0;
        body = '<div class="rd-stand-body">' + tabBar
          + '<div class="rd-st-row hd drv"><span>#</span><span></span><span>DRIVER / TEAM</span><span class="pts">PTS</span><span class="w">GAP</span></div>'
          + rows.slice(0, 12).map(r => {
            const gap = r.pos === 1 ? '—' : ('-' + Math.max(0, Math.round(p1Pts - r.pts)));
            return '<div class="rd-st-row drv' + (isFavR(r.name) ? ' rd-fav' : '') + '">'
              + (STATE.standTab === 'f1-constructors' ? '<span></span>' : starBtn(r.name))
              + '<span class="p">' + r.pos + '</span>'
              + '<span class="n"><i class="rd-bar" style="--tc:' + teamColor(r.team || r.name) + '"></i>' + esc(r.name) + '</span>'
              + '<span class="pts">' + r.pts + '</span>'
              + '<span class="w" style="color:#94a3b8">' + gap + '</span>'
              + '</div>';
          }).join('')
          + '</div>';
      }
    }
    return '<div class="rd-stand"><button type="button" class="rd-bar-btn" data-rv-stand-toggle aria-expanded="' + STATE.standOpen + '"><span class="rd-ico">🏆</span><span class="rd-lbl">Championship Standings · F1, NASCAR &amp; IndyCar</span><span class="rd-car">' + (STATE.standOpen ? '▴' : '▾') + '</span></button>' + body + '</div>';
  }

  function scheduleViewHTML(evs) {
    const now = Date.now();
    const list = (STATE.sched30 ? evs.filter(e => e.date.getTime() >= now - 864e5 && e.date.getTime() <= now + 30 * 864e5) : evs).slice().sort((a, b) => a.date - b.date);
    let h = '<div class="rp-sec" style="display:flex;align-items:center;justify-content:space-between"><span>Season Schedule (' + list.length + ')</span><button type="button" class="sm-chip" data-rv-s30>' + (STATE.sched30 ? 'Showing Next 30 Days ✓' : 'Next 30 Days') + '</button></div><div class="rp-cal">';
    let lastMo = '';
    for (const e of list) {
      const mo = e.date.toLocaleDateString([], { month: 'long', year: 'numeric' });
      if (mo !== lastMo) { h += '<div class="rp-cal-mo">' + esc(mo) + '</div>'; lastMo = mo; }
      const w = e.state === 'post' && e.focus?.order?.[0]?.name;
      h += '<div role="button" tabindex="0" class="rp-cal-row s-' + e.series + '" data-rd-open="' + esc(e.id) + '" data-rp-id="' + esc(e.id) + '">'
        + '<span class="d"><b>' + esc(fmtD(e.raceDate || e.date)) + '</b></span>'
        + '<span class="n"><b><span class="sb">' + esc(SERIES[e.series] || e.series) + '</span> ' + esc(e.name) + '</b>' + (e.venue ? '<small>' + esc(e.venue) + '</small>' : '') + '</span>'
        + '<span class="r">' + (e.state === 'in' ? '● LIVE' : w ? '🏆 ' + esc(w) : esc(countdown(e.raceDate || e.date) || fmtD(e.date))) + '</span>'
        + '</div>';
    }
    return h + '</div>';
  }

  function myDriversViewHTML(evs) {
    const list = [...new Set(favs.racing || [])];
    if (!list.length) return '<div class="rp-sec">★ My Drivers</div><div class="rp-note">Tap ☆ on any driver row to pin them to your Racing cards and track them here.</div>';
    return '<div class="rp-sec">★ My Drivers (' + list.length + ')</div><div class="rp-md">' + list.map(name => {
      const liveEv = evs.find(e => e.state === 'in' && e.focus?.order?.some(o => norm(o.name) === norm(name)));
      const liveRow = liveEv?.focus?.order?.find(o => norm(o.name) === norm(name));
      const lastEv = [...evs].filter(e => e.state === 'post' && e.focus?.order?.some(o => norm(o.name) === norm(name))).sort((a, b) => b.date - a.date)[0];
      const lastRow = lastEv?.focus?.order?.find(o => norm(o.name) === norm(name));
      return '<div class="rp-md-card"><div class="rp-md-top">' + starBtn(name) + '<b>' + esc(name) + '</b></div>'
        + '<div class="rp-md-grid"><div><small>Live</small><span>' + (liveRow ? '● P' + liveRow.pos + ' · ' + esc(liveEv.name) : '—') + '</span></div>'
        + '<div><small>Last Finish</small><span>' + (lastRow ? 'P' + lastRow.pos + ' · ' + esc(lastEv.name) : '—') + '</span></div></div></div>';
    }).join('') + '</div>';
  }

  function getAllRacingEvents() {
    const evs = [...(STATE.data?.events || [])];
    const pEv = window.__racingPreview?.getEvent ? window.__racingPreview.getEvent() : null;
    if (pEv) evs.unshift(pEv);
    return evs;
  }

  function getFilteredEvents() {
    let evs = getAllRacingEvents();
    const q = ($('search')?.value || '').toLowerCase().trim();
    const favSet = new Set((favs.racing || []).map(norm));
    return evs.filter(e => {
      if (STATE.series === 'nascar') {
        if (!e.series.startsWith('nascar')) return false;
        if (STATE.nascarSub !== 'all' && e.series !== STATE.nascarSub) return false;
      } else if (STATE.series !== 'all' && e.series !== STATE.series) {
        return false;
      }
      if (filter === 'live' && e.state !== 'in') return false;
      if (filter === 'upcoming' && e.state !== 'pre') return false;
      if (filter === 'final' && e.state !== 'post') return false;
      if (filter === 'favs' && favSet.size) {
        const hit = (e.focus?.order || []).some(o => favSet.has(norm(o.name)));
        if (!hit) return false;
      }
      if (q) {
        const hay = (e.name + ' ' + e.venue + ' ' + (SERIES[e.series] || '') + ' ' + (e.focus?.order || []).map(o => o.name + ' ' + o.team).join(' ')).toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function racingHTML() {
    const allEvs = getAllRacingEvents();

    const basePills = [
      ['all', 'All'], ['f1', 'F1'], ['wrc', 'WRC'], ['motogp', 'MotoGP'], ['nascar', 'NASCAR'], ['nhra', 'NHRA'], ['indycar', 'IndyCar']
    ];
    const hasLiveIn = k => allEvs.some(e => e.state === 'in' && (k === 'all' || e.series === k || (k === 'nascar' && e.series.startsWith('nascar'))));
    const orderedPills = [basePills[0], ...basePills.slice(1).sort((a, b) => (hasLiveIn(b[0]) ? 1 : 0) - (hasLiveIn(a[0]) ? 1 : 0))];

    const pillsHTML = '<div class="rp-series" role="tablist" aria-label="Racing series">' + orderedPills.map(([k, l]) => {
      const lv = k !== 'all' && hasLiveIn(k);
      const t = SERIES_THEME[k] || SERIES_THEME.f1;
      return '<button type="button" role="tab" data-rp-series="' + k + '" class="' + (STATE.series === k ? 'on' : '') + '" style="--sr-grad:' + t.grad + ';--sr-bd:' + t.bd + ';--sr-glow:' + t.glow + '">' + (lv ? '<span class="rp-gdot"></span>' : '') + l + '</button>';
    }).join('') + '</div>';

    const nasSubHTML = STATE.series === 'nascar'
      ? '<div class="rp-nas-sub">' + [['all', 'All NASCAR'], ['nascar', 'Cup'], ['nascar-oreilly', "O'Reilly"], ['nascar-truck', 'Trucks']].map(([k, l]) => '<button type="button" data-rv-nas="' + k + '" class="' + (STATE.nascarSub === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div>'
      : '';

    const favN = (favs.racing || []).length;
    const tools = '<div class="rp-tools">'
      + '<button type="button" data-rp-view="cards" class="' + (STATE.view === 'cards' ? 'on' : '') + '">▦ Pit Wall</button>'
      + '<button type="button" data-rp-view="schedule" class="' + (STATE.view === 'schedule' ? 'on' : '') + '">📅 Schedule</button>'
      + '<button type="button" data-rp-view="mydrivers" class="star' + (STATE.view === 'mydrivers' ? ' on' : '') + '">★' + (favN ? ' ' + favN : '') + ' My Drivers</button>'
      + '</div>';

    let h = pitWallHeroHTML(allEvs) + standingsPanelHTML() + '<div class="rp-controls">' + pillsHTML + tools + '</div>' + nasSubHTML;
    if (!STATE.data && !(window.__racingPreview?.isLive?.())) return h + '<div class="empty">' + (STATE.err ? 'Could not load racing data. Pull to refresh.' : 'Loading racing…') + '</div>';

    const evs = getFilteredEvents();
    if (STATE.view === 'mydrivers') return h + myDriversViewHTML(allEvs);
    if (STATE.view === 'schedule') return h + scheduleViewHTML(evs);

    const live = evs.filter(e => e.state === 'in');
    const up = evs.filter(e => e.state === 'pre' && e.date.getTime() >= Date.now() - 864e5).slice(0, 8);
    const done = evs.filter(e => e.state === 'post').sort((a, b) => b.date - a.date).slice(0, 6);

    if (live.length) {
      h += '<div class="rp-sec">🟢 Live on Track</div>' + live.map((e, i) => raceCardHTML(e, i === 0)).join('');
    }
    if (up.length) {
      h += '<div class="rp-sec">' + (live.length ? 'Upcoming' : '🚦 Next Up on Grid') + '</div>' + up.map((e, i) => raceCardHTML(e, !live.length && i === 0)).join('');
    }
    if (done.length) {
      h += '<div class="rp-sec">🏁 Latest Checkered Flags</div>' + done.map(e => raceCardHTML(e, false)).join('');
    }
    if (!live.length && !up.length && !done.length) {
      h += '<div class="empty">No matching racing events right now.</div>';
    }
    return h;
  }

  function renderRacing() {
    hydrateCache();
    document.body.dataset.sport = 'racing';
    for (const [id, items, current] of [['filters', Object.entries(FILTERS), filter]]) {
      const html = items.map(([k, v]) => '<button data-' + id + '="' + k + '" class="' + (k === current ? 'on' : '') + '" aria-pressed="' + (k === current) + '">' + v + '</button>').join('');
      if ($(id).dataset.html !== html) { $(id).innerHTML = html; $(id).dataset.html = html; }
    }
    for (const b of $('sports').querySelectorAll('button[data-sports]')) {
      const on = b.dataset.sports === 'racing';
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    }
    const allEvs = getAllRacingEvents();
    const live = allEvs.filter(e => e.state === 'in').length;
    $('note-txt').textContent = (STATE.data || window.__racingPreview?.isLive?.()) ? (allEvs.length + ' racing events' + (live ? ' · ' + live + ' live' : '')) : 'Loading…';
    const pp = $('playoff'); if (pp) pp.hidden = true;
    const panel = $('pp-panel'); if (panel) { panel.hidden = true; panel.innerHTML = ''; }

    if (filter === 'live' && liveSub === 'allSports' && typeof window.__renderAllLiveHTML === 'function') {
      const q = ($('search')?.value || '').toLowerCase().trim();
      paintList(window.__renderAllLiveHTML(q));
    } else {
      paintList(racingHTML());
    }
    queueMicrotask(() => { try { paintSportBadges(); moveSegIndicator(); paintMini(); } catch {} });
    if (!STATE.data || Date.now() - STATE.data.at > TTL) loadRacing(false);
  }

  function findEvent(id) {
    const pEv = window.__racingPreview?.getEvent ? window.__racingPreview.getEvent() : null;
    if (pEv && pEv.id === id) return pEv;
    return (STATE.data?.events || []).find(e => e.id === id) || null;
  }

  function resolveModalSession(e) {
    const sess = Array.isArray(e.sessions) && e.sessions.length ? e.sessions : null;
    if (!sess) return { ses: e.focus || null, idx: -1 };
    let idx = STATE.modalSessionIdx;
    if (idx < 0 || idx >= sess.length) {
      idx = sess.findIndex(s => s === e.focus);
      if (idx < 0) idx = sess.findIndex(s => s.state === 'in');
      if (idx < 0) idx = [...sess].map((s, i) => [s, i]).reverse().find(([s]) => s.order?.length)?.[1] ?? (sess.length - 1);
      STATE.modalSessionIdx = idx;
    }
    return { ses: sess[idx] || e.focus || null, idx };
  }

  function raceModalHTML(e) {
    const isF1 = e.series === 'f1';
    const live = e.state === 'in', fin = e.state === 'post', pre = e.state === 'pre';
    const stints = STATE.stints[e.id];
    const { ses, idx: sesIdx } = resolveModalSession(e);
    const order = ses?.order || e.focus?.order || [];
    const sesLive = ses?.state === 'in' || (live && (!ses || ses === e.focus));
    const sesDone = ses?.state === 'post' || (fin && (!ses || ses === e.focus));
    const isRaceSes = !ses || /race/i.test(ses.name || '') || !e.sessions?.length;

    // 1. Status & Flag Pills
    let stPill = '';
    if (live) {
      stPill = '<span class="rp-st live">● LIVE' + (e.focus?.period && e.focus?.totalLaps ? ' · Lap ' + e.focus.period + '/' + e.focus.totalLaps : '') + '</span>';
    } else if (fin) {
      stPill = '<span class="rp-st fin">🏁 CHECKERED FLAG</span>';
    } else {
      stPill = '<span class="rp-st pre">' + esc(fmtDT(e.raceDate || e.date)) + '</span>' + cdSpan(e.raceDate || e.date);
    }
    const flagPill = live && e.focus?.flag ? '<span class="rv3-flag ' + esc(e.focus.flag.kind) + '">' + esc(e.focus.flag.label) + '</span>' : '';
    const stagePill = live && e.focus?.stage ? '<span class="enr-pill ser">' + esc(e.focus.stage) + '</span>' : '';

    // 2. Meta strip (circuit, TV, weather)
    const metaBits = [];
    if (e.venue) metaBits.push('<span class="rv3-m-chip">📍 ' + esc(e.venue) + '</span>');
    if (e.tv) metaBits.push('<span class="rv3-m-chip tv">📺 ' + esc(e.tv) + '</span>');
    if (pre && STATE.wx[e.id]) metaBits.push('<span class="rv3-m-chip wx">🌤️ ' + esc(STATE.wx[e.id]) + '</span>');
    if (!pre && e.raceDate) metaBits.push('<span class="rv3-m-chip">📅 ' + esc(fmtD(e.raceDate)) + '</span>');

    // 3. Live Lap Progress & DRS Battle inside hero
    let liveHeroExtra = '';
    if (sesLive && ses?.period > 0 && ses?.totalLaps > 0) {
      const pct = Math.max(3, Math.min(98, (ses.period / ses.totalLaps) * 100)).toFixed(1);
      liveHeroExtra += '<div class="rv3-prog" style="margin:10px 0 4px"><div class="rv3-track"><div class="rv3-fill" style="width:' + pct + '%"></div><span class="rv3-marker" style="left:' + pct + '%"></span></div><span class="rv3-lap-lbl">🏁 LAP ' + ses.period + '/' + ses.totalLaps + '</span></div>';
    }
    if (sesLive && order.length >= 2) {
      const p1 = order[0], p2 = order[1];
      const gapStr = String(p2.gap || '');
      const gapNum = parseFloat(gapStr.replace(/[^0-9.]/g, ''));
      if (Number.isFinite(gapNum) && gapNum > 0 && gapNum <= 1.6) {
        const drs = isF1 && gapNum < 1.0;
        liveHeroExtra += '<div class="rv3-battle' + (drs ? ' is-drs' : '') + '">'
          + '<span class="rv3-bat-tag">' + (drs ? '⚡ DRS BATTLE · P1' : '⚔️ BATTLE FOR P1') + '</span>'
          + '<span class="rv3-bat-txt"><b>' + esc(lastName(p1.name).toUpperCase()) + '</b> vs <b>' + esc(lastName(p2.name).toUpperCase()) + '</b> · ' + esc(gapStr) + '</span>'
          + '</div>';
      }
    }
    if (window.__racingPreview?.modalHeroActionsHTML) {
      liveHeroExtra += window.__racingPreview.modalHeroActionsHTML(e, sesLive);
    }

    // 4. Interactive Session Tabs (F1 Practice / Quali / Sprint / Race)
    let tabBarHTML = '';
    if (e.sessions && e.sessions.length > 1) {
      tabBarHTML = '<div class="rv3-m-tabs" role="tablist" aria-label="Weekend sessions">'
        + e.sessions.map((s, i) => {
          const on = i === sesIdx;
          const dot = s.state === 'in' ? '<i class="rv3-mt-dot live"></i>' : s.state === 'post' ? '<i class="rv3-mt-dot done"></i>' : '';
          return '<button type="button" role="tab" class="rv3-m-tab' + (on ? ' on' : '') + (s.order?.length ? '' : ' empty-ses') + '" data-rv-mses="' + i + '" aria-selected="' + on + '">' + dot + esc(s.name) + '</button>';
        }).join('')
        + '</div>';
    }

    // 5. Telemetry KPI Strip (3 sleek tiles)
    let kpisHTML = '';
    if (order.length) {
      const p1 = order[0], p2 = order[1];
      const flDrv = order.find(o => o.fl);
      const mover = [...order].filter(o => Number.isFinite(o.delta) && o.delta > 0).sort((a, b) => b.delta - a.delta)[0];
      const p1Col = (p1.color && /^#[0-9a-f]{6}$/i.test(p1.color)) ? p1.color : teamColor(p1.team);
      const kpi1 = '<div class="rv3-kpi" style="--kc:' + p1Col + '"><small>' + (sesDone ? (isRaceSes ? '🏆 WINNER' : '🥇 P1 FASTEST') : '⚡ P1 LEADER') + '</small><strong>' + esc(p1.name) + '</strong><span>' + esc(p1.team || (p1.gap || 'P1')) + '</span></div>';
      const kpi2 = flDrv
        ? '<div class="rv3-kpi fl"><small>🟣 FASTEST LAP</small><strong>' + esc(flDrv.name) + '</strong><span>P' + flDrv.pos + (flDrv.team ? ' · ' + esc(flDrv.team) : '') + '</span></div>'
        : (p2 && p2.gap
          ? '<div class="rv3-kpi"><small>⏱️ P2 MARGIN</small><strong>' + esc(p2.gap) + '</strong><span>' + esc(p2.name) + '</span></div>'
          : '<div class="rv3-kpi"><small>🥈 RUNNER-UP</small><strong>' + esc(p2 ? p2.name : '—') + '</strong><span>' + esc(p2?.team || (p2 ? 'P2 Finish' : 'Running order')) + '</span></div>');
      const kpi3 = mover
        ? '<div class="rv3-kpi up"><small>📈 BIGGEST MOVER</small><strong>' + esc(mover.name) + '</strong><span>▲+' + mover.delta + (mover.grid ? ' (Grid P' + mover.grid + ' → P' + mover.pos + ')' : '') + '</span></div>'
        : '<div class="rv3-kpi"><small>🏁 FIELD</small><strong>' + order.length + ' Drivers</strong><span>' + (order.filter(o => o.dnf).length ? order.filter(o => o.dnf).length + ' DNF' : 'All classified') + '</span></div>';
      kpisHTML = '<div class="rv3-m-kpis">' + kpi1 + kpi2 + kpi3 + '</div>';
    } else {
      const nextSes = (e.sessions || []).find(s => s.state !== 'post');
      const kpi1 = '<div class="rv3-kpi"><small>🚦 LIGHTS OUT</small><strong>' + esc(countdown(e.raceDate || e.date) || fmtD(e.raceDate || e.date)) + '</strong><span>' + esc(fmtDT(e.raceDate || e.date)) + '</span></div>';
      const kpi2 = '<div class="rv3-kpi"><small>📺 BROADCAST</small><strong>' + esc(e.tv || nextSes?.tv || 'TBA') + '</strong><span>' + esc(SERIES[e.series] || e.series) + '</span></div>';
      const kpi3 = STATE.wx[e.id]
        ? '<div class="rv3-kpi up"><small>🌤️ TRACK WEATHER</small><strong>' + esc(STATE.wx[e.id]) + '</strong><span>Race-day forecast</span></div>'
        : '<div class="rv3-kpi"><small>📋 WEEKEND</small><strong>' + (e.sessions?.length ? e.sessions.length + ' Sessions' : 'Main Event') + '</strong><span>' + esc(nextSes ? 'Next: ' + nextSes.name : (e.city || 'Circuit info')) + '</span></div>';
      kpisHTML = '<div class="rv3-m-kpis">' + kpi1 + kpi2 + kpi3 + '</div>';
    }

    // 6. Podium Showcase for completed sessions with >= 3 drivers
    let podHTML = '';
    if (sesDone && order.length >= 3) {
      const [p1, p2, p3] = [order[0], order[1], order[2]];
      const pStep = (o, cls, medal) => {
        const tc = (o.color && /^#[0-9a-f]{6}$/i.test(o.color)) ? o.color : teamColor(o.team);
        return '<div class="rv3-m-step ' + cls + '" style="--tc:' + tc + '">'
          + '<span class="rv3-shield ' + (cls === 's1' ? 'p1' : cls === 's2' ? 'p2' : 'p3') + '">' + medal + '</span>'
          + '<b>' + esc(o.name) + '</b>'
          + (o.team ? '<span class="rv3-m-st-tm">' + esc(o.team) + '</span>' : '')
          + '<small>' + esc(o.gap || (cls === 's1' ? 'WINNER' : 'P' + o.pos)) + (o.fl ? ' · FL' : '') + '</small>'
          + '</div>';
      };
      podHTML = '<div class="rv3-m-podium">' + pStep(p2, 's2', '02') + pStep(p1, 's1', '01') + pStep(p3, 's3', '03') + '</div>';
    }

    // 7. Timing Tower Leaderboard
    let towerHTML = '';
    if (order.length) {
      const hasGrid = order.some(o => o.grid > 0);
      const rows = order.map(o => {
        const tc = (o.color && /^#[0-9a-f]{6}$/i.test(o.color)) ? o.color : teamColor(o.team);
        const stList = (isRaceSes && stints && o.num && stints[String(o.num)]) ? stints[String(o.num)] : null;
        const stPills = stList
          ? stList.map(s => '<span class="rv3-tyre ' + esc(s.c) + '" title="' + esc(s.c) + ' · ' + s.laps + ' laps">' + esc(s.c) + '</span>').join('')
          : tyrePill(o.tyre);
        const fl = o.fl ? '<span class="rv3-fl">FL</span>' : '';
        const ovt = isF1 && sesLive && o.pos > 1 && isGapUnder1s(o.gap) ? '<span class="rv3-ovt">⚡ DRS</span>' : '';
        const dnfTag = o.dnf ? '<span class="rv3-dnf">DNF</span>' : '';
        const subMeta = [o.team || '', (hasGrid && o.grid) ? ('Started P' + o.grid) : ''].filter(Boolean).join(' · ');
        return '<div class="rv3-m-row' + (o.pos === 1 ? ' is-p1' : '') + (isFavR(o.name) ? ' rd-fav' : '') + (o.fl ? ' rv3-fl-row' : '') + '" style="--tc:' + tc + '">'
          + '<span class="rv3-shield ' + (o.pos === 1 ? 'p1' : o.pos === 2 ? 'p2' : o.pos === 3 ? 'p3' : '') + '">' + (o.pos < 10 ? '0' + o.pos : o.pos) + '</span>'
          + starBtn(o.name)
          + '<div class="rv3-m-drv">'
          + '<div class="rv3-m-dtop"><b>' + esc(o.name) + '</b>' + deltaBadge(o.delta) + fl + ovt + dnfTag + '</div>'
          + (subMeta ? '<small>' + esc(subMeta) + '</small>' : '')
          + '</div>'
          + '<div class="rv3-m-right">'
          + (stPills ? '<span class="rv3-m-tyres">' + stPills + '</span>' : '')
          + '<span class="rv3-m-gap">' + esc(o.gap || (o.pos === 1 ? (sesDone ? 'WIN' : 'LEADER') : 'P' + o.pos)) + '</span>'
          + '</div>'
          + '</div>';
      }).join('');
      const stNote = (isRaceSes && stints) ? '<span class="rv3-m-sec-pill">OpenF1 Tyre Stints</span>' : (sesLive ? '<span class="rv3-m-sec-pill live">Live Timing</span>' : '');
      towerHTML = '<section class="rv3-m-sec">'
        + '<div class="rv3-m-sech"><h4>' + esc((ses?.name || 'Race') + ' Timing Tower') + '</h4>' + stNote + '</div>'
        + '<div class="rv3-m-tower">'
        + '<div class="rv3-m-thd"><span>POS</span><span></span><span>DRIVER / CONSTRUCTOR</span><span style="text-align:right">TYRE / GAP</span></div>'
        + rows
        + '</div></section>';
    } else {
      towerHTML = '<section class="rv3-m-sec"><div class="rv3-m-empty">'
        + '<strong>🚦 ' + esc(ses?.name || 'Session') + ' hasn’t started yet</strong>'
        + '<p>Live running order, gaps, tyre stints, and fastest laps will stream here automatically once cars roll out onto the track.</p>'
        + '</div></section>';
    }

    // 8. Weekend Schedule Timeline
    let sesHTML = '';
    if (e.sessions && e.sessions.length) {
      sesHTML = '<section class="rv3-m-sec"><div class="rv3-m-sech"><h4>Weekend Schedule</h4><span class="rv3-m-sec-pill">' + e.sessions.length + ' Sessions</span></div>'
        + '<div class="rv3-m-sched">'
        + e.sessions.map((s, i) => {
          const stCls = s.state === 'in' ? 'live' : s.state === 'post' ? 'done' : 'up';
          const stTxt = s.state === 'in' ? '● LIVE' : s.state === 'post' ? '✓ FINAL' : (countdown(s.date) || 'UPCOMING');
          const clickable = s.order?.length ? ' data-rv-mses="' + i + '" role="button" tabindex="0"' : '';
          return '<div class="rv3-m-srow ' + stCls + (i === sesIdx ? ' active' : '') + '"' + clickable + '>'
            + '<span class="rv3-m-sdot"></span>'
            + '<div class="rv3-m-sinfo"><b>' + esc(s.name) + '</b><small>' + esc(fmtDT(s.date)) + (s.tv ? ' · 📺 ' + esc(s.tv) : '') + '</small></div>'
            + '<span class="rv3-m-sst ' + stCls + '">' + esc(stTxt) + '</span>'
            + '</div>';
        }).join('')
        + '</div></section>';
    }

    return '<div class="dp-stick rv3-m-stick" style="' + themeStyle(e.series) + '">'
      + '<div class="rv3-m-head' + flagMoodClass(e) + '">'
      + '<div class="rv3-stripe"></div>'
      + '<div class="dp-top">'
      + '<div class="rv3-m-badges"><span class="rv3-sbadge">' + esc(SERIES[e.series] || e.series) + '</span>' + stPill + flagPill + stagePill + '</div>'
      + '<button type="button" class="dp-x" data-dp-close aria-label="Close"><svg class="dx-ic" viewBox="0 0 14 14" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M2.5 2.5l9 9M11.5 2.5l-9 9"/></svg></button>'
      + '</div>'
      + '<h3 class="rv3-m-title">' + esc(e.name) + '</h3>'
      + (metaBits.length ? '<div class="rv3-m-meta">' + metaBits.join('') + '</div>' : '')
      + liveHeroExtra
      + '</div>'
      + tabBarHTML
      + '</div>'
      + '<div class="dp-panels rv3-m-body">'
      + kpisHTML
      + podHTML
      + towerHTML
      + sesHTML
      + '<div class="rv3-m-foot">Telemetry source: ' + esc(e.src || 'ESPN') + (stints ? ' + OpenF1 Tyre Stints' : '') + ' · Tap ☆ on any driver to pin them</div>'
      + '</div>';
  }

  function applyRaceModalChrome(d, e) {
    const t = SERIES_THEME[e.series] || SERIES_THEME.f1;
    d.style.boxShadow = '0 0 46px ' + t.glow + ', 0 24px 68px rgba(0,0,0,.78)';
    d.style.border = '1.5px solid ' + t.bd;
    d.classList.add('dp-mode', 'rv3-modal');
  }

  function paintRaceModal(cardEl, resetScroll) {
    const e = findEvent(STATE.modalId);
    const d = $('detail');
    if (!e || !d) return;
    const prevScr = d.querySelector('.rv3-m-body');
    const savedTop = (!resetScroll && prevScr) ? prevScr.scrollTop : 0;
    const html = raceModalHTML(e);
    applyRaceModalChrome(d, e);
    if (!d.open && typeof openFromCard === 'function') {
      openFromCard(cardEl || null, html);
      applyRaceModalChrome(d, e);
    } else {
      if (!d.open) { d.showModal(); ScrollLock.syncDialogs(); }
      const body = d.querySelector('.detail-body');
      if (body) body.innerHTML = html;
      else d.innerHTML = '<div class="sheet-grab" aria-hidden="true"><i></i></div><div class="detail-body">' + html + '</div>';
      const nextScr = d.querySelector('.rv3-m-body');
      if (nextScr) nextScr.scrollTop = savedTop;
    }
  }

  document.addEventListener('click', e => {
    const fv = e.target.closest && e.target.closest('[data-rv-fav]');
    if (fv) { e.stopPropagation(); toggleFavR(fv.dataset.rvFav); return; }
    const mses = e.target.closest && e.target.closest('[data-rv-mses]');
    if (mses && STATE.modalId && $('detail')?.open) {
      e.stopPropagation();
      STATE.modalSessionIdx = Number(mses.dataset.rvMses);
      try { triggerHaptic('tab'); } catch {}
      paintRaceModal(null, true);
      return;
    }
    const s = e.target.closest && e.target.closest('[data-rp-series]');
    if (s) { STATE.series = s.dataset.rpSeries; save('racingSeries', STATE.series); renderRacing(); return; }
    const ns = e.target.closest && e.target.closest('[data-rv-nas]');
    if (ns) { STATE.nascarSub = ns.dataset.rvNas; save('racingNascarSub', STATE.nascarSub); renderRacing(); return; }
    const vw = e.target.closest && e.target.closest('[data-rp-view]');
    if (vw) { STATE.view = vw.dataset.rpView; renderRacing(); return; }
    const ex = e.target.closest && e.target.closest('[data-rp-expand]');
    if (ex) { e.stopPropagation(); const id = ex.dataset.rpExpand; STATE.expanded.has(id) ? STATE.expanded.delete(id) : STATE.expanded.add(id); renderRacing(); return; }
    if (e.target.closest && e.target.closest('[data-rv-stand-toggle]')) { STATE.standOpen = !STATE.standOpen; if (STATE.standOpen) loadStandingsTab(STATE.standTab); renderRacing(); return; }
    const st = e.target.closest && e.target.closest('[data-rv-stab]');
    if (st) { STATE.standTab = st.dataset.rvStab; loadStandingsTab(STATE.standTab); renderRacing(); return; }
    if (e.target.closest && e.target.closest('[data-rv-s30]')) { STATE.sched30 = !STATE.sched30; renderRacing(); return; }
    
    const op = e.target.closest && e.target.closest('[data-rd-open]');
    if (op && sport === 'racing') {
      STATE.modalId = op.dataset.rdOpen;
      STATE.modalSessionIdx = -1;
      paintRaceModal(op, true);
      const ev = findEvent(STATE.modalId);
      const d = $('detail');
      if (ev && ev.series === 'f1' && ev.state === 'post') loadOpenF1Stints(ev).then(r => { if (r && STATE.modalId === ev.id && d?.open) paintRaceModal(); });
    }
  });

  window.__rpPrewarm = sp => sp === 'racing' ? loadRacing(false, { skipTsdb: true }) : (window.__pgaPrewarm ? window.__pgaPrewarm() : Promise.resolve());
  window.__racingBridge = {
    modal: () => STATE.modalId,
    events: () => getAllRacingEvents(),
    loaded: () => !!STATE.data || !!(window.__racingPreview?.isLive?.()),
    refresh: () => loadRacing(true),
    render: () => renderRacing(),
    paintModal: () => paintRaceModal(),
    preparePreviewView: () => { STATE.series = 'all'; STATE.view = 'cards'; },
    markLeader: (id, name) => { STATE.prevLeader.set(id, { name, changedAt: Date.now() }); },
    series: s => SERIES[s] || s,
    theme: s => SERIES_THEME[s] || SERIES_THEME.f1,
    openEvent: id => {
      STATE.modalId = id;
      STATE.modalSessionIdx = -1;
      paintRaceModal(null, true);
    },
    lap: f => (f && f.period && f.totalLaps) ? ('Lap ' + f.period + '/' + f.totalLaps) : ''
  };
  window.__rpSwipeSeries = null;

  registerSport('racing', {
    render: renderRacing,
    refresh: async () => { await loadRacing(true); },
    show: () => { games = []; ppOpen = false; hydrateCache(); renderRacing(); loadRacing(false); scheduleRacingPoll(); }
  });
})();
