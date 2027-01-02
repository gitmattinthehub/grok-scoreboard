'use strict';
// LK-SPLIT v2.12.0: js/sports/boxing.js (boxing)

// === boxing ===
(function boxingModule() {
  const BOXERBOOK_API_BASE = 'https://boxerbook.com/v1';
  // Optional: drop in a free personal Boxerbook API key here for higher daily limits.
  // Empty string works with Boxerbook's public keyless list routes (50 req/IP/day; 60 req/min).
  const BOXERBOOK_API_KEY = '';
  

  const SCHEDULE_TTL = 6 * 3600 * 1000;   // 6h localStorage cache (quota-safe via ttlGet/ttlSet)
  const RESULTS_TTL  = 12 * 3600 * 1000;  // 12h localStorage cache
  const RANK_TTL     = 24 * 3600 * 1000;  // 24h per-division lazy cache
  const SCHED_KEY    = 'bxk-schedule-v1';
  const RES_KEY      = 'bxk-results-v1';
  const EXP_KEY      = 'boxingExpanded';

  // Real Boxerbook division codes verified against live /v1/schedule, /v1/results, and /v1/openapi.json.
  // Note: p4p and w_p4p ONLY accept publisher=boxerbook (handled automatically in loadRankingsDiv).
  const DIV_CODES = [
    ['p4p', 'P4P'],
    ['hea', 'Heavyweight'],
    ['cru', 'Cruiserweight'],
    ['lhea', 'Light Heavy'],
    ['smid', 'Super Middle'],
    ['mid', 'Middleweight'],
    ['swel', 'Super Welter'],
    ['wel', 'Welterweight'],
    ['slig', 'Super Light'],
    ['lig', 'Lightweight'],
    ['sfea', 'Super Feather'],
    ['fea', 'Featherweight'],
    ['sban', 'Super Bantam'],
    ['ban', 'Bantamweight'],
    ['sfly', 'Super Fly'],
    ['fly', 'Flyweight'],
    ['lfly', 'Light Fly'],
    ['min', 'Minimumweight'],
    ['w_p4p', 'Women P4P'],
    ['w_fea', "Women's Feather"],
  ];
  const DIV_MAP = Object.fromEntries(DIV_CODES);
  DIV_MAP.w_atom = "Women's Atom";
  DIV_MAP.w_min = "Women's Straw";
  DIV_MAP.w_lfly = "Women's Light Fly";
  DIV_MAP.w_fly = "Women's Fly";
  DIV_MAP.w_sfly = "Women's Super Fly";
  DIV_MAP.w_ban = "Women's Bantam";
  DIV_MAP.w_sban = "Women's Super Bantam";
  DIV_MAP.w_sfea = "Women's Super Feather";
  DIV_MAP.w_lig = "Women's Light";
  DIV_MAP.w_slig = "Women's Super Light";
  DIV_MAP.w_wel = "Women's Welter";
  DIV_MAP.w_swel = "Women's Super Welter";
  DIV_MAP.w_mid = "Women's Middle";
  DIV_MAP.bri = 'Bridgerweight';
  DIV_MAP.other = 'Bout';

  const S = {
    schedule: [],      // normalized upcoming bouts
    results: [],       // normalized recent results
    schedAt: 0,
    resAt: 0,
    loading: null,
    err: null,         // { code, msg }
    snapshotUsed: false,
    expanded: !!load(EXP_KEY, false),
    openCards: new Set(),
    rankOpen: false,
    rankDiv: '',       // empty until user taps a division (strictly lazy, 1 division at a time)
    rankCache: new Map(), // divCode -> { at, rows, listDate, name, err, loading }
    hydrated: false,
    resultsLimit: 10,  // Results pagination: show latest 10 cards, +15 per "Show more"
  };

  function safeUrl(u) {
    const s = String(u || '').trim();
    return /^https:\/\//i.test(s) ? s : '';
  }

  function divLabel(code) {
    const k = String(code || '').trim().toLowerCase();
    if (!k) return '';
    if (DIV_MAP[k]) return DIV_MAP[k];
    return k.replace(/^w_/, "Women's ").replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }

  // r6: no-photo fallbacks are plain initials (hero: dark-glass circle; avatars: corner-tinted circle).
  function bxkHeroFallbackHTML(ini) {
    return '<span class="bxk-ini">' + esc(ini || '?') + '</span>';
  }
  function bxkAvatarFallbackHTML(ini) {
    return esc(ini || '?');
  }
  function bxkHeroHasPhoto(f) {
    const p = photoFor(f && f.name);
    return !!(p && (p.cutout || p.thumb));
  }
  // Collapsed compact banner only while NEITHER main-event fighter has a photo.
  function syncHeroPhotoState(hero) {
    if (!hero) return;
    const slots = hero.querySelectorAll('[data-bxk-slot="hero"]');
    if (slots.length < 2) return;
    const any = [...slots].some(el => !!el.querySelector('img'));
    hero.classList.toggle('is-no-photos', !any);
  }
  function initials(name) {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function ageLabel(ts) {
    if (!ts) return '';
    const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (mins < 2) return 'just now';
    if (mins < 60) return mins + 'm ago';
    const hrs = Math.round(mins / 60);
    return hrs + 'h ago';
  }

  function formatLocalWhen(dateStr, startUtc) {
    try {
      if (startUtc) {
        const d = new Date(startUtc);
        if (!isNaN(d)) {
          const day = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
          const tm = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
          return day + ' · ' + tm;
        }
      }
      if (dateStr) {
        const raw = /^\d{4}-\d{2}-\d{2}$/.test(String(dateStr)) ? dateStr + 'T12:00:00' : dateStr;
        const d = new Date(raw);
        if (!isNaN(d)) {
          return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) + ' · Time TBA';
        }
      }
    } catch {}
    return String(dateStr || 'Date TBA');
  }

  function formatBroadcasters(b) {
    if (!b) return [];
    const raw = Array.isArray(b)
      ? b.map(x => (typeof x === 'string' ? x : (x?.platform || x?.name || x?.network || x?.label || '')))
      : String(b).split(/[,/]/);
    const seen = new Set(), out = [];
    for (const s of raw) {
      const t = String(s || '').trim();
      const k = t.toLowerCase();
      if (!t || seen.has(k)) continue;
      seen.add(k);
      out.push(t);
    }
    return out;
  }

  function extractRows(json, keys) {
    if (Array.isArray(json)) return json;
    if (!json || typeof json !== 'object') return [];
    for (const k of keys) {
      if (Array.isArray(json[k])) return json[k];
    }
    if (json.data && typeof json.data === 'object') {
      for (const k of keys) if (Array.isArray(json.data[k])) return json.data[k];
    }
    return [];
  }

  function normFighter(row, side) {
    const up = side.toUpperCase();
    const obj = row[side] || row['boxer_' + side] || row['side_' + side] || row['fighter_' + side] || null;
    const g = k => row[side + '_' + k] ?? row[up + '_' + k] ?? obj?.[k];
    const name = String(g('name') || obj?.full_name || '').trim() || 'TBA';
    return {
      id: String(g('id') || ''),
      slug: String(g('slug') || ''),
      name,
      country: String(g('country') || '').trim().toUpperCase(),
      record: String(g('record') || '').trim(),
    };
  }

  function normBout(raw, parent, kind) {
    const r = Object.assign({}, parent || {}, raw || {});
    const a = normFighter(r, 'a');
    const b = normFighter(r, 'b');
    const date = String(r.date || r.bout_date || r.event_date || '').trim();
    const startUtc = r.start_utc || r.start_time || r.event_start || null;
    const venue = String(r.venue || '').trim();
    const city = String(r.city || '').trim();
    const country = String(r.country || '').trim().toUpperCase();
    // Preserve parent event id (real /v1/schedule nests bouts[] inside event { id, bouts: [...] }).
    const rawEvId = raw?.event_id ?? raw?.card_id ?? parent?.id ?? parent?.event_id;
    const eventId = String(rawEvId != null && rawEvId !== '' ? rawEvId : (date + '|' + venue + '|' + city));
    const eventName = String(r.event_name || r.card_name || r.title || '').trim();
    const division = String((typeof r.division === 'object' ? r.division?.code : r.division) || r.weight_class || '').trim().toLowerCase();
    const titleText = String(r.title_text || r.titles || r.belt || '').trim();
    const rounds = Number(r.scheduled_rounds || r.rounds || 0) || 0;
    const broadcasters = formatBroadcasters(r.broadcasts || r.broadcasters || r.tv || r.where_to_watch);
    const promoter = String(r.promoter || '').trim();
    const winnerRaw = String(r.winner || '').trim().toLowerCase();
    const winner = (winnerRaw === 'a' || winnerRaw === 'b' || winnerRaw === 'draw' || winnerRaw === 'nc') ? winnerRaw : '';
    const method = String(r.method || '').trim().toUpperCase();
    const finishRound = Number(r.round || r.finish_round || 0) || 0;
    const finishTime = String(r.time || r.finish_time || '').trim();
    const confirmation = String(r.confirmation || '').trim();
    const fProb = (typeof r.forecast?.p_a === 'number') ? r.forecast.p_a
      : ((typeof r.forecast_a_win_probability === 'number') ? r.forecast_a_win_probability : null);
    const mProb = (typeof r.market?.p_a === 'number') ? r.market.p_a
      : ((typeof r.market_a_win_probability === 'number') ? r.market_a_win_probability : null);
    return {
      kind,
      id: String(raw?.bout_id ?? raw?.id ?? (eventId + ':' + a.name + ':' + b.name)),
      eventId,
      eventName,
      date,
      startUtc,
      sortTs: (() => {
        const d = startUtc ? new Date(startUtc) : (date ? new Date((/^\d{4}-\d{2}-\d{2}$/.test(date) ? date + 'T12:00:00Z' : date)) : null);
        return d && !isNaN(d) ? d.getTime() : 0;
      })(),
      venue,
      city,
      country,
      promoter,
      broadcasters,
      division,
      divLabel: divLabel(division),
      rounds,
      titleText,
      isTitle: !!titleText,
      isMain: !!(raw?.is_main_event || raw?.main_event),
      a, b,
      winner,
      method,
      finishRound,
      finishTime,
      confirmation,
      forecastA: fProb,
      marketA: mProb,
      marketBooks: Number(r.market?.books || r.market_books || 0) || 0,
      url: safeUrl(raw?.url || raw?.bout_url || raw?.page_url || r.url),
    };
  }

  function normList(json, kind) {
    const out = [];
    const top = extractRows(json, kind === 'schedule' ? ['bouts', 'events', 'cards', 'schedule', 'items', 'data'] : ['bouts', 'results', 'events', 'items', 'data']);
    for (const item of top) {
      if (!item || typeof item !== 'object') continue;
      if (Array.isArray(item.bouts)) {
        const parent = Object.assign({}, item);
        delete parent.bouts;
        if (!parent.event_name && item.name) parent.event_name = item.name;
        for (const b of item.bouts) out.push(normBout(b, parent, kind));
      } else {
        out.push(normBout(item, null, kind));
      }
    }
    return out;
  }

  function normRankings(json, divCode) {
    const rows = extractRows(json, ['items', 'rankings', 'entries', 'rows', 'data']);
    const listDate = String(json?.list_date || json?.date || rows[0]?.list_date || '').trim();
    const divName = (typeof json?.division === 'object' ? json.division?.name : '') || json?.division_name || rows[0]?.division_name || divLabel(divCode);
    const normalized = rows.map((r, i) => {
      const flag = String(r.champion_flag || '').toLowerCase();
      const isPos0 = r.position === 0 || String(r.position || '').toUpperCase() === 'C' || r.is_champion || flag === 'champion';
      return {
        pos: isPos0 ? 0 : (Number(r.position || r.rank || (i + 1)) || (i + 1)),
        flag,
        name: String(r.name || r.boxer_name || '').trim() || 'Unknown',
        record: String(r.record || '').trim(),
        country: String(r.country || '').trim().toUpperCase(),
        url: safeUrl(r.url || r.boxer_url),
      };
    });
    // Sort champion first, silver second, then #1..#15
    normalized.sort((x, y) => {
      if (x.pos !== y.pos) return x.pos - y.pos;
      const rankFlag = f => f === 'champion' ? 0 : f === 'silver' ? 1 : 2;
      return rankFlag(x.flag) - rankFlag(y.flag);
    });
    return { rows: normalized.slice(0, 18), listDate, name: String(divName).trim() };
  }

  function finishKind(method) {
    const m = String(method || '').toUpperCase();
    if (/(KO|TKO|RTD|STOP)/.test(m)) return 'ko';
    if (/(UD|MD|SD|TD|DEC|PTS)/.test(m)) return 'dec';
    return 'draw';
  }

  function finishText(b) {
    if (!b.method && !b.finishRound && !b.finishTime) {
      return b.winner === 'draw' ? 'DRAW' : b.winner === 'nc' ? 'NC' : 'FINAL';
    }
    const parts = [];
    if (b.method) parts.push(b.method);
    else if (b.winner === 'draw') parts.push('DRAW');
    else if (b.winner === 'nc') parts.push('NC');
    if (b.finishRound) parts.push('R' + b.finishRound + (b.finishTime ? ' ' + b.finishTime : ''));
    return parts.join(' · ') || 'FINAL';
  }

  function groupCards(bouts, isResults) {
    const map = new Map();
    for (const b of bouts) {
      if (!map.has(b.eventId)) map.set(b.eventId, []);
      map.get(b.eventId).push(b);
    }
    const cards = [...map.values()].map(list => {
      list.sort((x, y) => {
        if (x.isMain !== y.isMain) return x.isMain ? -1 : 1;
        if (x.isTitle !== y.isTitle) return x.isTitle ? -1 : 1;
        if (x.rounds !== y.rounds) return (y.rounds || 0) - (x.rounds || 0);
        return 0;
      });
      const main = list[0];
      const name = main.eventName || (main.a.name + ' vs ' + main.b.name);
      return {
        key: (isResults ? 'res:' : 'sch:') + main.eventId,
        name,
        isResults,
        sortTs: main.sortTs,
        date: main.date,
        startUtc: main.startUtc,
        venue: main.venue,
        city: main.city,
        country: main.country,
        promoter: main.promoter,
        broadcasters: main.broadcasters,
        hasTitle: list.some(x => x.isTitle),
        bouts: list,
      };
    });
    cards.sort((a, b) => isResults ? (b.sortTs - a.sortTs) : (a.sortTs - b.sortTs));
    return cards;
  }

  function isFavSafe(nm) {
    try { return typeof isFav === 'function' ? !!isFav(nm) : false; } catch { return false; }
  }

  function hydrate() {
    if (S.hydrated) return;
    // Only lock hydration once IndexedDB has been mirrored into memory; otherwise a
    // pre-boot miss would stick and every reload would refetch. Re-reads until then are cheap.
    if (typeof idbBootDone === 'undefined' || idbBootDone) S.hydrated = true;
    const sc = ttlGet(SCHED_KEY);
    if (sc && Array.isArray(sc.bouts)) { S.schedule = sc.bouts; S.schedAt = Number(sc.at) || 0; }
    const rs = ttlGet(RES_KEY);
    if (rs && Array.isArray(rs.bouts)) { S.results = rs.bouts; S.resAt = Number(rs.at) || 0; }
  }

  async function bxFetch(path) {
    const headers = { 'Accept': 'application/json' };
    if (BOXERBOOK_API_KEY) headers['X-Api-Key'] = BOXERBOOK_API_KEY;
    const ctl = new AbortController();
    const to = setTimeout(() => ctl.abort(), 11000);
    try {
      const res = await fetch(BOXERBOOK_API_BASE + path, { method: 'GET', headers, signal: ctl.signal });
      if (!res.ok) {
        let detail = '';
        if (res.status === 429) {
          const ra = res.headers.get('Retry-After');
          let limitKind = '', msg = '';
          try {
            const prob = await res.json();
            limitKind = String(prob?.limit || '');
            if (limitKind === 'origin') msg = 'Shared browser-origin limit reached (file:// / sandbox sends Origin: null, 100/day global pool)';
            else if (limitKind === 'day') msg = 'Daily IP limit reached (50/day keyless)';
            else if (limitKind === 'min') msg = 'Per-minute limit reached (60/min)';
            else msg = String(prob?.title || 'Rate limit reached');
          } catch {
            msg = 'Rate limit reached';
          }
          detail = msg + (ra ? ' · resets in ~' + Math.max(1, Math.round(Number(ra) / 60)) + 'm' : '');
        } else if (res.status === 401 || res.status === 403) {
          detail = 'API key rejected or restricted (' + res.status + ')';
        } else if (res.status === 404) {
          detail = 'Not found (404)';
        } else {
          detail = 'Boxerbook returned HTTP ' + res.status;
        }
        const err = new Error(detail);
        err.status = res.status;
        throw err;
      }
      return await res.json();
    } finally {
      clearTimeout(to);
    }
  }

  async function loadBoxing(force) {
    if (typeof idbBootP !== 'undefined' && typeof idbBootDone !== 'undefined' && !idbBootDone) {
      try { await idbBootP; } catch {}
    }
    const hadData = S.schedule.length || S.results.length;
    hydrate();
    const now = Date.now();
    const needSched = force || !S.schedAt || (now - S.schedAt >= SCHEDULE_TTL);
    const needRes   = force || !S.resAt   || (now - S.resAt   >= RESULTS_TTL);
    if (!needSched && !needRes) {
      // Cache arrived from IndexedDB after the first paint rendered empty — repaint from cache.
      if (!hadData && (S.schedule.length || S.results.length) && sport === 'boxing') renderBoxing();
      return;
    }
    if (S.loading) return S.loading;
    S.err = null;
    S.loading = (async () => {
      if (sport === 'boxing') renderBoxing();
      const tasks = [];
      if (needSched) {
        tasks.push(bxFetch('/schedule?when=30d').then(json => {
          S.schedule = normList(json, 'schedule');
          S.schedAt = Date.now();
          ttlSet(SCHED_KEY, { at: S.schedAt, bouts: S.schedule }, SCHEDULE_TTL);
        }));
      }
      if (needRes) {
        tasks.push(bxFetch('/results?days=14').then(json => {
          S.results = normList(json, 'result');
          S.resAt = Date.now();
          ttlSet(RES_KEY, { at: S.resAt, bouts: S.results }, RESULTS_TTL);
        }));
      }
      const settled = await Promise.allSettled(tasks);
      const firstErr = settled.find(x => x.status === 'rejected');
      if (firstErr) {
        const e = firstErr.reason || {};
        S.err = { code: e.status || 0, msg: String(e.message || 'Unable to reach Boxerbook right now.') };
        
      } else {
        S.snapshotUsed = false;
      }
      S.loading = null;
      if (sport === 'boxing') renderBoxing();
    })();
    return S.loading;
  }

  async function loadRankingsDiv(divCode, force) {
    if (!divCode) return;
    const cKey = 'bxk-rank-v1-' + divCode;
    if (!force) {
      const mem = S.rankCache.get(divCode);
      if (mem && mem.rows && Date.now() - mem.at < RANK_TTL) return;
      const disk = ttlGet(cKey);
      if (disk && Array.isArray(disk.rows)) {
        S.rankCache.set(divCode, Object.assign({ loading: false, err: null }, disk));
        if (sport === 'boxing') renderBoxing();
        return;
      }
    }
    S.rankCache.set(divCode, { loading: true, err: null, rows: null, at: 0, listDate: '', name: divLabel(divCode) });
    if (sport === 'boxing') renderBoxing();
    try {
      // p4p / w_p4p are Boxerbook-only lists per /v1/openapi.json; weight classes use WBC.
      const pub = (divCode === 'p4p' || divCode === 'w_p4p') ? 'boxerbook' : 'wbc';
      const json = await bxFetch('/rankings/' + encodeURIComponent(divCode) + '?publisher=' + pub);
      const parsed = normRankings(json, divCode);
      const rec = { loading: false, err: null, at: Date.now(), rows: parsed.rows, listDate: parsed.listDate, name: parsed.name, pub };
      S.rankCache.set(divCode, rec);
      ttlSet(cKey, { at: rec.at, rows: rec.rows, listDate: rec.listDate, name: rec.name, pub }, RANK_TTL);
    } catch (e) {
      
      S.rankCache.set(divCode, {
        loading: false,
        err: e.status === 404 ? 'Division code "' + divCode + '" returned 404 from Boxerbook.' : String(e.message || 'Could not load rankings.'),
        rows: null, at: 0, listDate: '', name: divLabel(divCode),
      });
    }
    if (sport === 'boxing') renderBoxing();
  }

  function findBout(id) {
    return S.schedule.find(b => b.id === id) || S.results.find(b => b.id === id) || null;
  }

  function matchesQuery(b, q) {
    if (!q) return true;
    const hay = [b.a.name, b.b.name, b.eventName, b.venue, b.city, b.divLabel, b.titleText, b.broadcasters.join(' ')].join(' ').toLowerCase();
    return hay.includes(q);
  }

  function boutMeta(b) {
    const bits = [];
    if (b.divLabel) bits.push(b.divLabel);
    if (b.rounds) bits.push(b.rounds + ' rds');
    return bits.join(' · ');
  }


  // ---- v2.5 Eclair: lean fighter photo resolver ----
  // r4 diet: circular avatars (co-mains, undercard, bout sheets, Rankings) are Wikipedia-first and only
  // touch TheSportsDB when Wikipedia has nothing and it is not cooling down. TheSportsDB-first is reserved
  // for Main Event hero face-offs (2 fighters per card) so transparent cutouts get the TheSportsDB budget.
  const IMG_TTL = 30 * 864e5;
  const photoMem = new Map();      // norm -> { cutout, thumb }
  const photoPending = new Set();  // norm queued or in flight
  const photoQueue = [];           // [{ name, norm }]
  let photoActive = 0;
  const PHOTO_MAX_CONCURRENT = 1;  // strictly sequential: one fighter lookup at a time
  const PHOTO_GAP_MS = 1200;       // gentle pacing: TheSportsDB drops CORS headers (10ms 'Failed to fetch') when hit in bursts
  let photoLastStart = 0;
  let tsdbCooldownUntil = 0;
  const TSDB_BACKOFF_MS = 125000;   // TheSportsDB 429 sends retry-after: 120
  const PHOTO_MAX_TSDB_RETRIES = 2;
  const photoRetry = new Map();     // norm -> failed TheSportsDB attempts
  const photoProv = new Map();      // norm -> wiki-only record shown while TheSportsDB cools down (never persisted)
  const photoLater = [];            // jobs waiting for a TheSportsDB cutout retry after the cooldown
  let photoLaterTimer = 0;

  function normPhotoName(name) {
    return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function safePhotoUrl(u) {
    const s = String(u || '').trim();
    return /^https:\/\/(r2\.thesportsdb\.com|www\.thesportsdb\.com|upload\.wikimedia\.org)\//i.test(s) ? s : '';
  }
  function photoFor(name) {
    const n = normPhotoName(name);
    if (!n) return null;
    if (photoMem.has(n)) return photoMem.get(n);
    if (photoProv.has(n)) return photoProv.get(n);
    try {
      const d = ttlGet('bxk-img-v2:' + n);
      if (d && typeof d === 'object') { const rec = { cutout: safePhotoUrl(d.cutout), thumb: safePhotoUrl(d.thumb) }; if (d.wikiOnly) rec.wikiOnly = true; photoMem.set(n, rec); return rec; }
    } catch {}
    return null;
  }
  async function tsdbSearchOnce(query, norm) {
    const res = await fetch('https://www.thesportsdb.com/api/v1/json/123/searchplayers.php?p=' + encodeURIComponent(query), { method: 'GET' });
    if (!res.ok) throw new Error('tsdb ' + res.status);
    const j = await res.json();
    const list = Array.isArray(j && j.player) ? j.player : [];
    const hit = list.find(p => p && String(p.strSport || '') === 'Fighting'
      && (/boxing/i.test(String(p.strTeam || '')) || normPhotoName(p.strPlayer) === norm));
    if (!hit) return null;
    return { cutout: safePhotoUrl(hit.strCutout), thumb: safePhotoUrl(hit.strThumb) };
  }
  async function tsdbLookup(name, norm) {
    const first = await tsdbSearchOnce(name, norm);
    if (first && (first.cutout || first.thumb)) return first;
    // Accented names often miss TheSportsDB's exact search. Retry once with the accent-stripped name.
    // A 429/network failure throws above, so this retry never runs while TheSportsDB is rejecting us.
    const raw = String(name || '').trim().toLowerCase();
    if (raw && raw !== norm) {
      const second = await tsdbSearchOnce(norm, norm);
      if (second) return second;
    }
    return first || { cutout: '', thumb: '' };
  }
  function wikiTitle(name) {
    return String(name || '').trim().replace(/\s+/g, '_');
  }
  function wikiAccentless(name) {
    return String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  // Returns { photo, failed }. 404 / disambiguation / no usable image are clean misses.
  async function wikiSummaryPhoto(title, requireBoxer) {
    const res = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title), { method: 'GET', headers: { 'Accept': 'application/json' } });
    if (res.status === 404) return { photo: '', failed: false };
    if (!res.ok) return { photo: '', failed: true };
    let j;
    try { j = await res.json(); } catch { return { photo: '', failed: true }; }
    if (!j || j.type === 'disambiguation') return { photo: '', failed: false };
    const src = safePhotoUrl(j.originalimage && j.originalimage.source);
    if (!src) return { photo: '', failed: false };
    const blob = String(j.title || '') + ' ' + String(j.description || '') + ' ' + String(j.extract || '').slice(0, 280);
    if (requireBoxer && !/boxer|boxing|fighter|kickboxer|pugilist|mixed martial/i.test(blob)) return { photo: '', failed: false };
    return { photo: src, failed: false };
  }
  function wikiTitleMatchesFighter(title, norm) {
    const parts = String(norm || '').split(' ').filter(Boolean);
    if (!parts.length) return false;
    const first = parts[0];
    const last = parts[parts.length - 1];
    const tokens = normPhotoName(title).split(' ').filter(Boolean);
    if (!tokens.includes(last)) return false;
    const boxing = /boxer|boxing|fighter|kickboxer|pugilist/i.test(String(title || ''));
    return tokens.includes(first) || boxing;
  }
  async function wikiSearchPhoto(name, norm) {
    const searchName = String(name || '').trim();
    if (!searchName) return { photo: '', failed: false };
    const url = 'https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch='
      + encodeURIComponent('"' + searchName + '" boxer')
      + '&gsrlimit=2&prop=pageimages&piprop=original&format=json&origin=*';
    const res = await fetch(url, { method: 'GET', headers: { 'Accept': 'application/json' } });
    if (!res.ok) return { photo: '', failed: true };
    let j;
    try { j = await res.json(); } catch { return { photo: '', failed: true }; }
    const pages = j && j.query && j.query.pages ? Object.values(j.query.pages) : [];
    pages.sort((a, b) => (a.index || 99) - (b.index || 99));
    for (const pg of pages) {
      if (!pg || pg.missing != null) continue;
      const title = String(pg.title || '');
      if (!wikiTitleMatchesFighter(title, norm)) continue;
      const src = safePhotoUrl(pg.original && pg.original.source);
      if (src) return { photo: src, failed: false };
    }
    return { photo: '', failed: false };
  }
  async function wikiLookup(name) {
    const norm = normPhotoName(name);
    const titles = [];
    const exact = wikiTitle(name);
    const plain = wikiTitle(wikiAccentless(name));
    titles.push({ title: exact, boxer: true });
    if (plain && plain !== exact) titles.push({ title: plain, boxer: true });
    titles.push({ title: exact + '_(boxer)', boxer: false });
    if (plain && plain !== exact) titles.push({ title: plain + '_(boxer)', boxer: false });
    let failed = false;
    const seen = new Set();
    for (const step of titles) {
      if (!step.title || seen.has(step.title)) continue;
      seen.add(step.title);
      const got = await wikiSummaryPhoto(step.title, step.boxer);
      if (got.photo) return got.photo;
      if (got.failed) failed = true;
    }
    const found = await wikiSearchPhoto(name, norm);
    if (found.photo) return found.photo;
    if (found.failed) failed = true;
    if (failed) throw new Error('wiki lookup failed');
    return '';
  }
  function isHeroFighter(norm) {
    try { return !!document.querySelector('[data-bxk-slot="hero"][data-bxk-fighter="' + norm.replace(/"/g, '') + '"]'); } catch { return false; }
  }
  // A cached record is final unless it is a provisional cooldown record, or a Wikipedia-only
  // circular record for a fighter who is now shown in a Main Event hero slot (cutout still wanted).
  function photoSettled(c, hero) {
    return !!c && !c.partial && !(hero && c.wikiOnly && !c.cutout);
  }
  function savePhoto(norm, rec) {
    photoMem.set(norm, rec);
    photoProv.delete(norm);
    try { ttlSet('bxk-img-v2:' + norm, rec, IMG_TTL); } catch {}
  }
  async function wikiThumbCached(name, norm) {
    const prov = photoProv.get(norm);
    if (prov && prov.wikiDone) return { thumb: prov.thumb || '', failed: false };
    const mem = photoMem.get(norm);
    if (mem && mem.wikiOnly) return { thumb: mem.thumb || '', failed: false };
    try { return { thumb: await wikiLookup(name), failed: false }; }
    catch { return { thumb: '', failed: true }; }
  }
  async function resolveFighterPhoto(name, heroHint) {
    const norm = normPhotoName(name);
    if (!norm) return null;
    const hero = !!heroHint || isHeroFighter(norm);
    const cached = photoFor(name);
    if (photoSettled(cached, hero)) return cached;
    if (typeof idbBootP !== 'undefined' && typeof idbBootDone !== 'undefined' && !idbBootDone) {
      try { await idbBootP; } catch {}
      const again = photoFor(name);
      if (photoSettled(again, hero)) { applyPhoto(norm, again); return again; }
    }
    let rec = { cutout: '', thumb: '' };
    let failed = false;
    let tsdbOk = false;
    const cooling = Date.now() < tsdbCooldownUntil;

    if (!hero) {
      // Circular avatar: Wikipedia first.
      const w = await wikiThumbCached(name, norm);
      if (w.thumb) {
        rec = { cutout: '', thumb: w.thumb, wikiOnly: true };
        if (!w.failed) savePhoto(norm, rec);
        applyPhoto(norm, rec);
        return { rec, retryTsdb: false };
      }
      if (w.failed) return { rec, retryTsdb: false };   // never cache a network failure as a miss
      if (cooling) {
        // Wikipedia has nothing and TheSportsDB is cooling: leave initials, retry once it resets.
        photoProv.set(norm, { cutout: '', thumb: '', partial: true, wikiDone: true });
        return { rec, retryTsdb: true };
      }
      try { rec = await tsdbLookup(name, norm); tsdbOk = true; }
      catch { failed = true; tsdbCooldownUntil = Date.now() + TSDB_BACKOFF_MS; }
      if (tsdbOk) savePhoto(norm, rec);
      else photoProv.set(norm, { cutout: '', thumb: '', partial: true, wikiDone: true });
      applyPhoto(norm, rec);
      return { rec, retryTsdb: !tsdbOk };
    }

    // Main Event hero: TheSportsDB first (transparent cutout), unless it is cooling down.
    if (!cooling) {
      try { rec = await tsdbLookup(name, norm); tsdbOk = true; }
      catch { failed = true; tsdbCooldownUntil = Date.now() + TSDB_BACKOFF_MS; }
    }
    if (!rec.cutout && !rec.thumb) {
      const w = await wikiThumbCached(name, norm);
      rec.thumb = w.thumb;
      if (w.failed) failed = true;
      if (!tsdbOk) photoProv.set(norm, { cutout: '', thumb: rec.thumb, partial: true, wikiDone: !w.failed });
    }
    // Cache hits and confirmed misses for 30 days; never cache a network failure as a miss.
    if (tsdbOk && (!failed || rec.cutout || rec.thumb)) {
      savePhoto(norm, rec);
    } else if (!tsdbOk && rec.thumb) {
      photoProv.set(norm, { cutout: '', thumb: rec.thumb, partial: true, wikiDone: true });
    }
    applyPhoto(norm, rec);
    return { rec, retryTsdb: !tsdbOk };
  }
  function scheduleTsdbLater() {
    if (photoLaterTimer || !photoLater.length) return;
    const wait = Math.max(1000, tsdbCooldownUntil - Date.now() + 100);
    photoLaterTimer = setTimeout(() => {
      photoLaterTimer = 0;
      if (Date.now() < tsdbCooldownUntil) { scheduleTsdbLater(); return; }
      // Heroes first, then the original order.
      photoLater.sort((a, b) => (b.hero ? 1 : 0) - (a.hero ? 1 : 0));
      while (photoLater.length) {
        const job = photoLater.shift();
        if (!photoPending.has(job.norm)) { photoPending.add(job.norm); photoQueue.push(job); }
      }
      pumpPhotoQueue();
    }, wait);
  }
  function pumpPhotoQueue() {
    while (photoActive < PHOTO_MAX_CONCURRENT && photoQueue.length) {
      const gap = photoLastStart + PHOTO_GAP_MS - Date.now();
      if (gap > 0) { setTimeout(pumpPhotoQueue, gap); return; }
      const job = photoQueue.shift();
      photoLastStart = Date.now();
      photoActive++;
      resolveFighterPhoto(job.name, job.hero).catch(() => null).then((out) => {
        photoLastStart = Date.now(); // space the next lookup from when this one finished
        photoActive--;
        photoPending.delete(job.norm);
        if (out && out.retryTsdb) {
          const n = (photoRetry.get(job.norm) || 0) + 1;
          photoRetry.set(job.norm, n);
          if (n <= PHOTO_MAX_TSDB_RETRIES) photoLater.push(job); // retry cutout after cooldown, without blocking others
        }
        pumpPhotoQueue();
      });
    }
    if (!photoQueue.length) scheduleTsdbLater();
  }
  function queuePhoto(name, hero) {
    const norm = normPhotoName(name);
    if (!norm) return;
    hero = !!hero || isHeroFighter(norm);
    const c = photoFor(name);
    if (photoSettled(c, hero)) { applyPhoto(norm, c); return; }
    if (c) applyPhoto(norm, c);
    if (photoPending.has(norm)) {
      // Already queued as a circular avatar but now needed for a hero slot: upgrade + move up.
      if (hero) {
        const qi = photoQueue.findIndex(q => q.norm === norm);
        if (qi >= 0 && !photoQueue[qi].hero) { const [q] = photoQueue.splice(qi, 1); q.hero = true; photoQueue.unshift(q); }
        const li = photoLater.findIndex(q => q.norm === norm);
        if (li >= 0) photoLater[li].hero = true;
      }
      return;
    }
    photoPending.add(norm);
    const job = { name: String(name), norm, hero };
    if (hero) {
      // Main Event heroes go ahead of any queued circular avatars.
      const firstCircle = photoQueue.findIndex(q => !q.hero);
      if (firstCircle < 0) photoQueue.push(job); else photoQueue.splice(firstCircle, 0, job);
    } else photoQueue.push(job);
    pumpPhotoQueue();
  }
  // In-place DOM swap: never re-renders the list, so no scroll jumps.
  function applyPhoto(norm, rec) {
    if (!rec || (!rec.cutout && !rec.thumb)) return;
    let slots;
    try { slots = document.querySelectorAll('[data-bxk-fighter="' + norm.replace(/"/g, '') + '"]'); } catch { return; }
    for (const el of slots) {
      const existing = el.querySelector('img');
      const ini = el.dataset.bxkIni || '?';
      if (el.dataset.bxkSlot === 'hero') {
        if (existing && existing.dataset.kind === 'cutout') continue;
        if (rec.cutout) {
          const img = document.createElement('img');
          img.src = rec.cutout; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          img.dataset.ini = ini; img.dataset.kind = 'cutout';
          img.onerror = () => { const slot = img.parentNode; const wrap = document.createElement('span'); wrap.innerHTML = bxkHeroFallbackHTML(ini); img.replaceWith(wrap.firstChild); if (slot && slot.closest) syncHeroPhotoState(slot.closest('.bxk-hero')); };
          el.replaceChildren(img);
          syncHeroPhotoState(el.closest('.bxk-hero'));
        } else if (rec.thumb && !existing) {
          // No cutout (yet): circular portrait instead of bare initials.
          const img = document.createElement('img');
          img.src = rec.thumb; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          img.className = 'bxk-ph-av'; img.dataset.kind = 'thumb';
          img.onerror = () => { const slot = img.parentNode; const wrap = document.createElement('span'); wrap.innerHTML = bxkHeroFallbackHTML(ini); img.replaceWith(wrap.firstChild); if (slot && slot.closest) syncHeroPhotoState(slot.closest('.bxk-hero')); };
          el.replaceChildren(img);
          syncHeroPhotoState(el.closest('.bxk-hero'));
        }
      } else {
        const src = rec.cutout || rec.thumb;
        if (!src) continue;
        if (existing && (existing.dataset.kind === 'cutout' || !rec.cutout)) continue;
        const img = document.createElement('img');
        img.src = src; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
        img.className = 'bxk-av-img'; img.dataset.kind = rec.cutout ? 'cutout' : 'thumb';
        img.onerror = () => { el.classList.remove('bxk-has-img'); el.innerHTML = bxkAvatarFallbackHTML(ini); };
        el.classList.add('bxk-has-img');
        el.replaceChildren(img);
      }
    }
  }
  function heroFaceHTML(f, side, lost) {
    const ini = initials(f.name);
    const p = photoFor(f.name);
    const inner = (p && p.cutout)
      ? '<img src="' + esc(p.cutout) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-kind="cutout" data-ini="' + esc(ini) + '" onerror="var h=this.closest(String.fromCharCode(46)+\'bxk-hero\');this.outerHTML=\'<span class=&quot;bxk-ini&quot;>\'+(this.dataset.ini||\'?\')+\'</span>\';if(h&&window.__bxkSyncHero)window.__bxkSyncHero(h)">'
      : (p && p.thumb)
        ? '<img class="bxk-ph-av" src="' + esc(p.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-kind="thumb" data-ini="' + esc(ini) + '" onerror="var h=this.closest(String.fromCharCode(46)+\'bxk-hero\');this.outerHTML=\'<span class=&quot;bxk-ini&quot;>\'+(this.dataset.ini||\'?\')+\'</span>\';if(h&&window.__bxkSyncHero)window.__bxkSyncHero(h)">'
      : bxkHeroFallbackHTML(ini);
    return '<div class="bxk-ph ' + side + (lost ? ' lost' : '') + '" data-bxk-fighter="' + esc(normPhotoName(f.name)) + '" data-bxk-slot="hero" data-bxk-ini="' + esc(ini) + '">' + inner + '</div>';
  }
  function avatarHTML(name, corner, size) {
    const ini = initials(name);
    const p = photoFor(name);
    const src = p ? (p.cutout || p.thumb) : '';
    const base = 'bxk-mono bxk-ini-sm ' + (size ? size + ' ' : '') + corner;
    const attrs = ' data-bxk-fighter="' + esc(normPhotoName(name)) + '" data-bxk-slot="avatar" data-bxk-ini="' + esc(ini) + '"';
    if (src) return '<span class="' + base + ' bxk-has-img"' + attrs + ' aria-hidden="true"><img class="bxk-av-img" src="' + esc(src) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove(\'bxk-has-img\');this.parentNode.textContent=this.parentNode.dataset.bxkIni||\'?\'"></span>';
    return '<span class="' + base + '"' + attrs + ' aria-hidden="true">' + bxkAvatarFallbackHTML(ini) + '</span>';
  }
  // Scope cap: main event + co-main of the first ~6 visible cards only (never the full undercard).
  function queueVisibleCardPhotos(upCards, resCards) {
    const vis = upCards.concat(resCards).slice(0, 6);
    for (const c of vis) { const b = c.bouts[0]; if (b) { queuePhoto(b.a.name, true); queuePhoto(b.b.name, true); } }
    for (const c of vis) { const b = c.bouts[1]; if (b) { queuePhoto(b.a.name); queuePhoto(b.b.name); } }
  }

  function heroBoutHTML(b) {
    const done = b.kind === 'result';
    const aWon = done && b.winner === 'a', bWon = done && b.winner === 'b';
    const aLost = done && b.winner === 'b', bLost = done && b.winner === 'a';
    const resLine = done
      ? '<div class="bxk-res-line"><span class="bxk-fin ' + finishKind(b.method) + '">' + esc(finishText(b)) + '</span>'
        + (b.confirmation === 'official' ? '<span style="font-size:.6rem;color:#86efac;font-weight:800">Official</span>' : '') + '</div>'
      : '';
    const tvHTML = (b.broadcasters || []).slice(0, 3).map(n => '<span class="bxk-tv">' + esc(n) + '</span>').join('');
    const tagHTML = b.isTitle
      ? '<span class="bxk-hero-tag title">🏆 TITLE FIGHT · MAIN EVENT</span>'
      : '<span class="bxk-hero-tag">🔥 MAIN EVENT</span>';
    const noPhotos = !bxkHeroHasPhoto(b.a) && !bxkHeroHasPhoto(b.b);
    return '<button type="button" class="bxk-hero bxk-hero-uf' + (b.isTitle ? ' is-title' : '') + (done ? ' is-results-hero' : '') + (noPhotos ? ' is-no-photos' : '') + '" data-bxk-open="' + esc(b.id) + '">'
      + (b.isTitle ? '<i class="bxk-belt-stripe" aria-hidden="true"></i>' : '')
      + '<div class="bxk-hero-tags">' + tagHTML
      +   (b.isTitle && b.titleText ? '<span class="bxk-belt">🏆 ' + esc(b.titleText.slice(0, 42)) + (b.titleText.length > 42 ? '…' : '') + '</span>' : '')
      +   '<span class="bxk-divpill">' + esc(boutMeta(b) || '') + '</span>'
      + '</div>'
      + '<div class="bxk-face">' + heroFaceHTML(b.a, 'l', aLost) + heroFaceHTML(b.b, 'r', bLost) + '<span class="bxk-vs">VS</span></div>'
      + '<div class="bxk-hero-names">'
      +   '<div class="bxk-hn l' + (aWon ? ' won' : '') + (aLost ? ' lost' : '') + '"><span class="bxk-fnm">' + esc(b.a.name) + (aWon ? ' ✓' : '') + '</span>' + (b.a.record ? '<span class="bxk-frec">' + esc(b.a.record) + '</span>' : '') + '</div>'
      +   '<span class="bxk-cm-vs" aria-hidden="true">VS</span>'
      +   '<div class="bxk-hn r' + (bWon ? ' won' : '') + (bLost ? ' lost' : '') + '"><span class="bxk-fnm">' + esc(b.b.name) + (bWon ? ' ✓' : '') + '</span>' + (b.b.record ? '<span class="bxk-frec">' + esc(b.b.record) + '</span>' : '') + '</div>'
      + '</div>'
      + ((b.rounds || tvHTML) ? '<div class="bxk-hero-mid">' + (b.rounds ? '<span>' + b.rounds + ' rounds</span>' : '') + tvHTML + '</div>' : '')
      + resLine
      + '</button>';
  }

  function undercardRowHTML(b) {
    const done = b.kind === 'result';
    const aWon = done && b.winner === 'a', bWon = done && b.winner === 'b';
    const aLost = done && b.winner === 'b', bLost = done && b.winner === 'a';
    const right = done
      ? '<span class="bxk-fin ' + finishKind(b.method) + '">' + esc(finishText(b)) + '</span>'
      : '<span class="ufc-st pre">' + esc(b.rounds ? b.rounds + ' rds' : 'TBA') + '</span>';
    return '<button type="button" class="bxk-row' + (b.isTitle ? ' is-title' : '') + '" data-bxk-open="' + esc(b.id) + '">'
      + '<span style="display:inline-flex;gap:3px;flex:none" aria-hidden="true">' + avatarHTML(b.a.name, 'r', 'sm') + avatarHTML(b.b.name, 'b', 'sm') + '</span>'
      + '<span class="bxk-row-mid">'
      +   '<span class="bxk-row-nms">'
      +     '<span class="' + (aWon ? 'won' : aLost ? 'lost' : '') + '">' + esc(b.a.name) + (aWon ? ' ✓' : '') + (b.a.record ? ' <small style="opacity:.7">(' + esc(b.a.record) + ')</small>' : '') + '</span>'
      +     '<span class="' + (bWon ? 'won' : bLost ? 'lost' : '') + '">' + esc(b.b.name) + (bWon ? ' ✓' : '') + (b.b.record ? ' <small style="opacity:.7">(' + esc(b.b.record) + ')</small>' : '') + '</span>'
      +   '</span>'
      +   '<span class="bxk-row-sub">' + esc(b.divLabel || 'Bout') + (b.isTitle ? ' · <span style="color:#fbbf24">🏆 Title</span>' : '') + '</span>'
      + '</span>'
      + '<span class="bxk-row-r">' + right + '</span>'
      + '</button>';
  }

  function cardHTML(c) {
    const [main, ...rest] = c.bouts;
    const isOpen = S.expanded || S.openCards.has(c.key);
    const place = [c.venue, c.city, c.country].filter(Boolean).join(', ');
    const tvHTML = c.broadcasters.slice(0, 3).map(n => '<span class="bxk-tv">' + esc(n) + '</span>').join('');
    const ucHTML = rest.length
      ? (isOpen ? '<div class="bxk-uc-list">' + rest.map(undercardRowHTML).join('') + '</div>' : '')
        + (!S.expanded ? '<button type="button" class="bxk-more" data-bxk-card="' + esc(c.key) + '" aria-expanded="' + isOpen + '">' + (isOpen ? 'Hide undercard ▴' : 'Show ' + rest.length + ' undercard bout' + (rest.length === 1 ? '' : 's') + ' ▾') + '</button>' : '')
      : '';
    return '<article class="bxk-evcard' + (c.hasTitle ? ' has-title' : '') + (c.isResults ? ' is-results' : '') + '">'
      + '<div class="bxk-evhd">'
      +   '<div class="bxk-ev-top"><div class="bxk-ev-name">🥊 ' + esc(c.name) + '</div><span class="bxk-ev-st ' + (c.isResults ? 'fin' : 'pre') + '">' + (c.isResults ? 'FINAL' : 'UPCOMING') + '</span></div>'
      +   '<div class="bxk-ev-meta">'
      +     '<span>' + esc(formatLocalWhen(c.date, c.startUtc)) + '</span>'
      +     (place ? '<span>· ' + esc(place) + '</span>' : '')
      +     tvHTML
      +     (c.promoter ? '<span class="bxk-prom">' + esc(c.promoter) + '</span>' : '')
      +   '</div>'
      + '</div>'
      + heroBoutHTML(main)
      + ucHTML
      + '</article>';
  }

  function rankingsPanelHTML() {
    if (!S.rankOpen) return '';
    const pills = DIV_CODES.map(([code, lbl]) =>
      '<button type="button" class="bxk-rk-pill' + (S.rankDiv === code ? ' on' : '') + '" data-bxk-div="' + esc(code) + '">' + esc(lbl) + '</button>'
    ).join('');
    let body = '';
    if (!S.rankDiv) {
      body = '<div class="uf-rk-msg">Tap a weight class above to load WBC rankings.<br><small>Loads 1 division at a time · Cached 24h</small></div>';
    } else {
      const rec = S.rankCache.get(S.rankDiv);
      if (!rec || rec.loading) {
        body = '<div class="uf-rk-msg">Loading WBC ' + esc(divLabel(S.rankDiv)) + ' rankings…</div>';
      } else if (rec.err || !rec.rows || !rec.rows.length) {
        body = '<div class="uf-rk-msg">' + esc(rec.err || 'No rankings returned for this division.') + '<br><button type="button" class="uf-rk-retry" data-bxk-rk-retry="' + esc(S.rankDiv) + '">Retry</button></div>';
      } else {
        body = '<div class="uf-rk-scroll"><div class="uf-rk-rows" style="border-top:0;padding-top:6px">'
          + (rec.listDate ? '<div style="font-size:.66rem;color:#94a3b8;padding:0 4px 4px;font-weight:700">' + esc((rec.pub || 'wbc').toUpperCase()) + ' · ' + esc(rec.name) + ' · Updated ' + esc(rec.listDate) + '</div>' : '')
          + rec.rows.map((f, i) => {
              const isChamp = f.pos === 0 && f.flag !== 'silver';
              const isSilver = f.flag === 'silver' && f.pos === 0;
              const fav = isFavSafe(f.name);
              const badge = isChamp ? '<span class="uf-rk-badge champ">C</span>' : isSilver ? '<span class="uf-rk-badge" style="background:rgba(203,213,225,.22);color:#e2e8f0">S</span>' : '<span class="uf-rk-badge">#' + (f.pos || i) + '</span>';
              const star = '<button type="button" class="star' + (fav ? ' on' : '') + '" data-fav="' + esc(f.name) + '" aria-pressed="' + fav + '" aria-label="Favorite ' + esc(f.name) + '">' + (fav ? ICONS.star : ICONS.starOff) + '</button>';
              return '<div class="uf-rk-row' + (isChamp ? ' is-champ' : '') + (fav ? ' is-fav' : '') + '">'
                + badge
                + avatarHTML(f.name, isChamp ? 'r' : 'b', 'sm')
                + '<span class="uf-rk-nm">' + esc(f.name) + '</span>'
                + (f.record ? '<span class="uf-rk-rec">' + esc(f.record) + '</span>' : '')
                + star
                + '</div>';
            }).join('')
          + '</div></div>';
      }
    }
    return '<section class="uf-rk-panel" aria-label="WBC Boxing Rankings">'
      + '<div class="uf-rk-head"><h3>🏆 WBC Rankings</h3><div style="display:inline-flex;align-items:center;gap:8px"><small>Lazy · 24h cache</small><button type="button" class="bxk-rk-x" data-bxk-rk-close aria-label="Close rankings">✕</button></div></div>'
      + '<div class="bxk-rk-pills">' + pills + '</div>'
      + body
      + '</section>';
  }

  function ensureSheet() {
    let d = $('bxk-sheet');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 'bxk-sheet';
      d.className = 'bxk-sheet';
      d.setAttribute('aria-label', 'Boxing Bout Details');
      document.body.appendChild(d);
      d.addEventListener('close', () => ScrollLock.syncDialogs());
      d.addEventListener('click', e => {
        if (e.target === d || e.target.closest('[data-bxk-close]')) { d.close(); ScrollLock.syncDialogs(); return; }
        if (e.target.closest('[data-fav]')) {
          setTimeout(() => {
            for (const b of d.querySelectorAll('.star[data-fav]')) {
              const on = isFavSafe(b.dataset.fav);
              b.classList.toggle('on', on);
              b.setAttribute('aria-pressed', String(on));
              b.textContent = on ? ICONS.star : ICONS.starOff;
            }
          }, 0);
        }
      });
    }
    return d;
  }

  function openSheet(id) {
    const b = findBout(id);
    if (!b) return;
    const d = ensureSheet();
    const done = b.kind === 'result';
    const aWon = done && b.winner === 'a', bWon = done && b.winner === 'b';
    const aLost = done && b.winner === 'b', bLost = done && b.winner === 'a';
    const favA = isFavSafe(b.a.name), favB = isFavSafe(b.b.name);
    const place = [b.venue, b.city, b.country].filter(Boolean).join(', ');
    const probA = (typeof b.marketA === 'number') ? b.marketA : (typeof b.forecastA === 'number' ? b.forecastA : null);
    const probHTML = probA != null ? (() => {
      const ap = Math.round(probA * 100), bp = 100 - ap;
      const lbl = typeof b.marketA === 'number' ? ('Market consensus' + (b.marketBooks ? ' (' + b.marketBooks + ' books)' : '')) : 'Boxerbook pre-fight forecast';
      return '<div class="bxk-prob"><div style="font-size:.58rem;color:#94a3b8;font-weight:850;letter-spacing:.07em;text-transform:uppercase;margin-bottom:4px">' + esc(lbl) + '</div>'
        + '<div class="bxk-prob-row"><span style="color:#fca5a5">' + esc(b.a.name) + ' ' + ap + '%</span><span style="color:#93c5fd">' + esc(b.b.name) + ' ' + bp + '%</span></div>'
        + '<div class="bxk-prob-bar"><i style="width:' + ap + '%;background:#ef4444"></i><i style="width:' + bp + '%;background:#3b82f6"></i></div></div>';
    })() : '';
    const kv = (k, v) => v ? '<div class="bxk-kv"><small>' + esc(k) + '</small><b>' + esc(v) + '</b></div>' : '';
    const starBtn = (nm, on) => '<button type="button" class="star' + (on ? ' on' : '') + '" data-fav="' + esc(nm) + '" aria-pressed="' + on + '" aria-label="Favorite ' + esc(nm) + '" style="margin-top:2px">' + (on ? ICONS.star : ICONS.starOff) + '</button>';
    d.innerHTML =
      '<div class="mu-grab" aria-hidden="true"></div>'
      + '<div class="bxk-sh-hd"><div><div class="bxk-sh-k">🥊 BOXING · ' + (done ? 'FINAL RESULT' : 'SCHEDULED BOUT') + '</div><h3>' + esc(b.eventName || (b.a.name + ' vs ' + b.b.name)) + '</h3></div><button type="button" class="dp-x" data-bxk-close aria-label="Close bout details">✕</button></div>'
      + '<div class="bxk-sh-body">'
      +   (b.isTitle ? '<div style="text-align:center"><span class="bxk-belt" style="font-size:.66rem;padding:4px 10px">🏆 ' + esc(b.titleText) + '</span></div>' : '')
      +   '<div class="bxk-sh-match">'
      +     '<div class="bxk-f' + (aWon ? ' won' : '') + (aLost ? ' lost' : '') + '">' + avatarHTML(b.a.name, 'r', 'lg') + '<span class="bxk-fnm" style="font-size:.86rem">' + esc(b.a.name) + (aWon ? ' ✓' : '') + '</span><span class="bxk-frec">' + esc(b.a.record || 'Record TBA') + (b.a.country ? ' · ' + esc(b.a.country) : '') + '</span>' + starBtn(b.a.name, favA) + '</div>'
      +     '<div class="bxk-ctr"><span class="bxk-vs">VS</span>' + (b.rounds ? '<span class="bxk-rds">' + b.rounds + ' Rds</span>' : '') + '</div>'
      +     '<div class="bxk-f' + (bWon ? ' won' : '') + (bLost ? ' lost' : '') + '">' + avatarHTML(b.b.name, 'b', 'lg') + '<span class="bxk-fnm" style="font-size:.86rem">' + esc(b.b.name) + (bWon ? ' ✓' : '') + '</span><span class="bxk-frec">' + esc(b.b.record || 'Record TBA') + (b.b.country ? ' · ' + esc(b.b.country) : '') + '</span>' + starBtn(b.b.name, favB) + '</div>'
      +   '</div>'
      +   (done ? '<div class="bxk-res-line" style="border-top:0;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08)"><span class="bxk-fin ' + finishKind(b.method) + '">' + esc(finishText(b)) + '</span>' + (b.confirmation ? '<span style="font-size:.66rem;color:#cbd5e1;font-weight:700">' + esc(b.confirmation === 'official' ? 'Official result' : 'Single source') + '</span>' : '') + '</div>' : '')
      +   '<div class="bxk-sh-kv">'
      +     kv('Division', b.divLabel || 'TBA')
      +     kv('Scheduled', b.rounds ? b.rounds + ' rounds' : 'TBA')
      +     kv('Date / Start', formatLocalWhen(b.date, b.startUtc))
      +     kv('Venue', place || 'TBA')
      +     kv('Watch On', b.broadcasters.length ? b.broadcasters.join(', ') : 'TBA')
      +     kv('Promoter', b.promoter || '—')
      +   '</div>'
      +   probHTML
      +   (b.url ? '<a class="bxk-ext" href="' + esc(b.url) + '" target="_blank" rel="noopener noreferrer">View full bout on Boxerbook ↗</a>' : '')
      +   '<div class="bxk-attrib" style="margin:2px 0 0"><a href="https://boxerbook.com" target="_blank" rel="noopener noreferrer">Data from Boxerbook</a></div>'
      + '</div>';
    if (!d.open) d.showModal();
    ScrollLock.syncDialogs();
    queuePhoto(b.a.name);
    queuePhoto(b.b.name);
  }

  let bxkVisUp = [], bxkVisRes = [];
  function renderBoxing() {
    hydrate();
    bxkVisUp = []; bxkVisRes = [];
    for (const b of $('sports').querySelectorAll('button[data-sports]')) {
      const on = b.dataset.sports === 'boxing';
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    }
    const pp = $('playoff'); if (pp) pp.hidden = true;
    const q = String($('search')?.value || '').trim().toLowerCase();
    const sched = S.schedule.filter(b => matchesQuery(b, q));
    const res = S.results.filter(b => matchesQuery(b, q));
    const oldest = Math.min(S.schedAt || Infinity, S.resAt || Infinity);
    const note = S.loading ? 'Loading Boxerbook…'
      : (S.schedule.length || S.results.length)
        ? (S.schedule.length + ' upcoming · ' + S.results.length + ' results' + (oldest < Infinity ? ' · Cached ' + ageLabel(oldest) : ''))
        : (S.err ? 'Boxerbook unavailable' : 'Schedule & results');
    $('note-txt').textContent = note;

    const bar =
      '<div class="bxk-bar">'
      + '<div class="bxk-bar-l">'
      +   '<label class="uf-exp-toggle' + (S.expanded ? ' on' : '') + '"><input type="checkbox" id="bxk-expanded-toggle"' + (S.expanded ? ' checked' : '') + '><span>Expanded view</span></label>'
      +   ''
      + '</div>'
      + '<div class="bxk-bar-r">'
      +   '<button type="button" class="bxk-ref-btn" data-bxk-refresh' + (S.loading ? ' disabled' : '') + '>↻ ' + (S.loading ? 'Syncing' : 'Refresh') + '</button>'
      +   '<button type="button" class="uf-rk-btn' + (S.rankOpen ? ' on' : '') + '" data-bxk-rank-toggle aria-expanded="' + S.rankOpen + '">🏆 Rankings</button>'
      + '</div>'
      + '</div>';

    const banner = S.err
      ? '<div class="bxk-banner"><span>⚠️ ' + esc(S.err.msg) + (S.snapshotUsed ? ' — showing real Boxerbook snapshot (Dec 24). Host on https:// or add BOXERBOOK_API_KEY for live fetches.' : ((S.schedule.length || S.results.length) ? ' — showing cached data.' : '')) + '</span><button type="button" class="bxk-ref-btn" data-bxk-refresh>Retry</button></div>'
      : '';

    let body = '';
    if (filter === 'live') {
      body = '<div class="empty">No live round-by-round feed.<br><small style="color:#94a3b8">Boxerbook provides upcoming schedules (30d) &amp; final results (14d) — zero background polling.</small></div>';
    } else {
      const showSched = (filter === 'all' || filter === 'upcoming' || filter === 'favs');
      const showRes   = (filter === 'all' || filter === 'final' || filter === 'favs');
      const filtFav = list => filter === 'favs' ? list.filter(b => isFavSafe(b.a.name) || isFavSafe(b.b.name)) : list;
      const upCards  = showSched ? groupCards(filtFav(sched), false) : [];
      const resCards = showRes   ? groupCards(filtFav(res), true)   : [];
      bxkVisUp = upCards;
      bxkVisRes = resCards.slice(0, S.resultsLimit);
      if (S.loading && !S.schedule.length && !S.results.length) {
        body = '<div class="empty">Loading upcoming cards &amp; recent results from Boxerbook…</div>';
      } else {
        if (upCards.length) {
          body += '<div class="bxk-sec-hd"><span>Upcoming Fight Cards · Next 30 Days</span><b>' + upCards.length + '</b></div>'
            + upCards.map(cardHTML).join('');
        }
        if (resCards.length) {
          const shownRes = resCards.slice(0, S.resultsLimit);
          const moreRes = resCards.length - shownRes.length;
          body += '<div class="bxk-sec-hd"><span>Recent Results · Last 14 Days</span><b>' + resCards.length + '</b></div>'
            + shownRes.map(cardHTML).join('')
            + (moreRes > 0 ? '<button type="button" class="bxk-more bxk-more-res" data-bxk-more-results>Show more results (' + moreRes + ' more) ▾</button>' : '');
        }
        if (!body) {
          body = filter === 'favs'
            ? '<div class="empty">No bouts match your starred fighters yet.<br><small style="color:#94a3b8">Tap ★ in Rankings or inside any bout sheet to follow a boxer.</small></div>'
            : '<div class="empty">' + (q ? 'No boxing bouts match "' + esc(q) + '".' : 'No boxing cards loaded yet — tap Refresh to fetch from Boxerbook.') + '</div>';
        }
      }
    }

    const attrib = '<footer class="bxk-attrib"><a href="https://boxerbook.com" target="_blank" rel="noopener noreferrer">Data from Boxerbook</a> · Schedule (6h cache) · Results (12h cache) · Rankings lazy-loaded per division</footer>';
    paintList(bar + rankingsPanelHTML() + banner + body + attrib);
    try {
      if (filter !== 'live') queueVisibleCardPhotos(typeof bxkVisUp !== 'undefined' && bxkVisUp || [], typeof bxkVisRes !== 'undefined' && bxkVisRes || []);
      if (S.rankOpen && S.rankDiv) { const rr = S.rankCache.get(S.rankDiv); if (rr && Array.isArray(rr.rows)) for (const f of rr.rows) queuePhoto(f.name); }
    } catch {}
  }

  document.addEventListener('change', e => {
    const t = e.target;
    if (!t || t.id !== 'bxk-expanded-toggle') return;
    S.expanded = !!t.checked;
    save(EXP_KEY, S.expanded);
    if (sport === 'boxing') renderBoxing();
  });

  document.addEventListener('click', e => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-bxk-refresh]')) { e.preventDefault(); loadBoxing(true); return; }
    if (t.closest('[data-bxk-more-results]')) { e.preventDefault(); S.resultsLimit += 15; if (sport === 'boxing') renderBoxing(); return; }
    if (t.closest('[data-bxk-rank-toggle]')) { e.preventDefault(); S.rankOpen = !S.rankOpen; if (sport === 'boxing') renderBoxing(); return; }
    if (t.closest('[data-bxk-rk-close]')) { e.preventDefault(); S.rankOpen = false; if (sport === 'boxing') renderBoxing(); return; }
    const dv = t.closest('[data-bxk-div]');
    if (dv) {
      e.preventDefault();
      S.rankDiv = dv.dataset.bxkDiv;
      renderBoxing();
      loadRankingsDiv(S.rankDiv, false);
      return;
    }
    const rty = t.closest('[data-bxk-rk-retry]');
    if (rty) { e.preventDefault(); loadRankingsDiv(rty.dataset.bxkRkRetry, true); return; }
    const mc = t.closest('[data-bxk-card]');
    if (mc) {
      e.preventDefault();
      const k = mc.dataset.bxkCard;
      if (S.openCards.has(k)) S.openCards.delete(k); else S.openCards.add(k);
      renderBoxing();
      return;
    }
    const op = t.closest('[data-bxk-open]');
    if (op) { e.preventDefault(); openSheet(op.dataset.bxkOpen); }
  });

  // Expose tiny inspection handle for preview debugging/QA (no mutation of other sports)
  window.__boxingState = () => ({
    scheduleCount: S.schedule.length,
    resultsCount: S.results.length,
    schedAt: S.schedAt,
    resAt: S.resAt,
    rankDiv: S.rankDiv,
    rankCached: [...S.rankCache.keys()],
  });

  try { window.__bxkSyncHero = syncHeroPhotoState; } catch {}
  registerSport('boxing', {
    render: renderBoxing,
    // CRITICAL: ignore silent background/visibilitychange polls — ONLY manual refresh calls Boxerbook!
    // Active-pill tap / note-pill refresh: respect the 6h / 12h cache. Forced fetch stays on the in-view ↻ Refresh button.
    refresh: async opts => { if (opts && opts.silent) return; await loadBoxing(false); },
    // Fetch ONLY when the user explicitly opens the Boxing tab (and respects 6h / 12h localStorage cache).
    show: () => {
      try { clearTimeout(timer); timer = 0; } catch {}
      games = [];
      ppOpen = false;
      hydrate();
      renderBoxing();
      loadBoxing(false);
    },
  });
})();
