'use strict';
// LK-SPLIT v2.12.0: js/sports/pga.js (pga)

// === pga ===
(function pgaModule() {
  const TTL = 5 * 60e3;
  const P = { data: null, loading: null, err: null, expanded: new Set() };
  const j = u => apiFetch(u, { fetchOpts: { cache: 'no-store' }, timeoutMs: 9000 });
  const safe = p => p.then(v => ({ ok: true, v }), e => ({ ok: false, e }));
  const stOf = s => { const t = s?.type?.state; return t === 'in' ? 'in' : t === 'post' ? 'post' : 'pre'; };
  const fmtD = d => (!d || isNaN(d)) ? '' : d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const isFavG = n => (favs.pga || []).includes(n);
  function toggleFavG(n) {
    if (!n) return;
    const set = new Set(favs.pga || []);
    set.has(n) ? set.delete(n) : set.add(n);
    favs.pga = [...set];
    save('scoreboardFavs', favs);
    try { triggerHaptic('fav'); } catch {}
    if (sport === 'pga') renderPga();
    const dlg = $('pga-sheet');
    if (dlg && dlg.open && dlg.dataset.pgaId) openPgaSheet(dlg.dataset.pgaId);
    if (typeof window.__v3RenderPulseBar === 'function') window.__v3RenderPulseBar();
  }

  function parsePga(d) {
    return (d?.events || []).filter(ev => !/^TBD\b/i.test(ev.name || '')).map(ev => {
      const c = (ev.competitions || [])[0] || {};
      const status = c.status || ev.status || {};
      const comps = [...(c.competitors || [])].sort((a, b) => (a.order || 999) - (b.order || 999));
      const rows = comps.map((x, i) => {
        const ls = x.linescores || [];
        const curLs = ls[ls.length - 1] || {};
        const thruRaw = x.status?.thru ?? curLs?.linescores?.length ?? '';
        const thru = thruRaw === 18 ? 'F' : (thruRaw ? String(thruRaw) : (status?.type?.state === 'post' ? 'F' : '—'));
        const stTxt = String(x.status?.type?.shortDetail || x.status?.type?.name || '').toUpperCase();
        const isCut = /CUT|WD|MDF|DQ/.test(stTxt) || /CUT|WD/.test(String(x.score || '').toUpperCase());
        return {
          order: x.order || i + 1,
          name: x.athlete?.displayName || x.athlete?.shortName || '',
          score: x.score != null ? String(x.score) : 'E',
          today: curLs?.displayValue || '—',
          thru,
          isCut,
          cutTag: isCut ? (stTxt.match(/CUT|WD|MDF|DQ/)?.[0] || 'CUT') : '',
        };
      });
      const tv = c.broadcast || (c.broadcasts || []).flatMap(b => b.names || []).join('/');
      const v = c.venue || ev.venue || null;
      const venue = v ? [v.fullName || v.name, [v.address?.city, v.address?.state || v.address?.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ') : '';
      return { id: 'pga-' + ev.id, name: ev.name || 'PGA Tour', date: new Date(c.date || ev.date), state: stOf(status), round: +status.period || 0, tv, venue, rows };
    });
  }

  function hydrate() {
    if (P.data) return;
    const c = load('rp-cache-pga', null);
    if (c && Array.isArray(c.events)) {
      for (const e of c.events) if (e.date && !(e.date instanceof Date)) e.date = new Date(e.date);
      P.data = c;
    }
  }

  async function loadPga(force) {
    hydrate();
    if (!force && P.data && Date.now() - P.data.at < TTL) return;
    if (P.loading) return P.loading;
    P.loading = (async () => {
      try {
        const y = new Date().getFullYear();
        const base = API + 'golf/pga/scoreboard';
        const [cur, yr, nx] = await Promise.all([safe(j(base)), safe(j(base + '?dates=' + y)), safe(j(base + '?dates=' + (y + 1)))]);
        const map = new Map();
        for (const r of [yr, nx, cur]) if (r.ok) for (const e of parsePga(r.v)) map.set(e.id, e);
        P.data = { events: [...map.values()].sort((a, b) => a.date - b.date), at: Date.now() };
        P.err = null;
        save('rp-cache-pga', P.data);
      } catch (e) { P.err = String(e?.message || e); }
      finally { P.loading = null; if (sport === 'pga') renderPga(); }
    })();
    return P.loading;
  }

  function pgaRowHTML(r, full) {
    const fav = isFavG(r.name);
    const scCls = /^-/.test(r.score) ? ' under' : /^\+/.test(r.score) ? ' over' : '';
    return '<div class="pg-row' + (fav ? ' is-fav' : '') + (r.isCut ? ' is-cut' : '') + '">'
      + '<button type="button" class="pg-star' + (fav ? ' on' : '') + '" data-pga-fav="' + esc(r.name) + '" aria-label="Favorite ' + esc(r.name) + '" aria-pressed="' + fav + '">' + (fav ? '★' : '☆') + '</button>'
      + '<span class="pg-pos">' + (r.isCut ? esc(r.cutTag) : r.order) + '</span>'
      + '<span class="pg-nm">' + esc(r.name) + '</span>'
      + (full ? '<span class="pg-thru">' + esc(r.thru || '—') + '</span>' : '')
      + '<span class="pg-sc' + scCls + '">' + esc(r.score) + '</span>'
      + '<span class="pg-td">' + esc(r.today) + '</span>'
      + '</div>';
  }

  function ensurePgaSheet() {
    let d = $('pga-sheet');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 'pga-sheet';
      d.className = 'pga-sheet';
      d.setAttribute('aria-label', 'PGA Leaderboard');
      document.body.appendChild(d);
      d.addEventListener('close', () => ScrollLock.syncDialogs());
      d.addEventListener('click', e => {
        if (e.target === d || e.target.closest('[data-pga-close]')) { d.close(); ScrollLock.syncDialogs(); return; }
        const st = e.target.closest('[data-pga-fav]');
        if (st) { e.stopPropagation(); toggleFavG(st.dataset.pgaFav); }
      });
    }
    return d;
  }

  function openPgaSheet(id) {
    hydrate();
    const ev = (P.data?.events || []).find(x => x.id === id);
    if (!ev) return;
    const d = ensurePgaSheet();
    d.dataset.pgaId = ev.id;
    const live = ev.state === 'in', fin = ev.state === 'post';
    const favRows = ev.rows.filter(r => isFavG(r.name));
    const favBlock = favRows.length
      ? '<div class="pg-fav-box"><div class="pg-fav-lbl">★ YOUR FAVORITE GOLFERS</div>' + favRows.map(r => pgaRowHTML(r, true)).join('') + '</div>'
      : '';

    // Determine cut-line divider index (either first cut player or after #65 in live R1/R2)
    let cutIdx = ev.rows.findIndex(r => r.isCut);
    const showProjCut = cutIdx === -1 && live && ev.round <= 2 && ev.rows.length > 65;
    if (showProjCut) cutIdx = 65;

    const listHTML = ev.rows.length
      ? '<div class="pg-lb full"><div class="pg-row hd"><span></span><span>POS</span><span>PLAYER</span><span style="text-align:right">THRU</span><span style="text-align:right">TOT</span><span style="text-align:right">DAY</span></div>'
        + ev.rows.slice(0, 80).map((r, i) => {
            const cutDiv = (i === cutIdx && cutIdx > 0)
              ? '<div class="pg-cut-line"><span>' + (showProjCut ? 'PROJECTED CUT LINE · TOP 65 &amp; TIES' : 'MISSED CUT') + '</span></div>'
              : '';
            return cutDiv + pgaRowHTML(r, true);
          }).join('')
        + '</div>'
      : '<div class="empty">Leaderboard posts when tee times begin.</div>';

    d.innerHTML =
      '<div class="mu-grab" aria-hidden="true"></div>'
      + '<div class="pga-sh-hdr"><div><div class="pga-sh-k">⛳ PGA TOUR · ' + (live ? '● LIVE' + (ev.round ? ' · R' + ev.round : '') : fin ? 'FINAL' : fmtD(ev.date)) + (ev.tv ? ' · ' + esc(ev.tv) : '') + '</div><h3>' + esc(ev.name) + '</h3>' + (ev.venue ? '<div class="pga-sh-v">' + esc(ev.venue) + '</div>' : '') + '</div><button type="button" class="dp-x" data-pga-close aria-label="Close leaderboard">✕</button></div>'
      + '<div class="pga-sh-body">' + favBlock + listHTML + '</div>';

    if (!d.open) d.showModal();
    ScrollLock.syncDialogs();
  }

  function pgaCard(e) {
    const live = e.state === 'in', fin = e.state === 'post';
    const favRows = e.rows.filter(r => isFavG(r.name));
    const top5 = e.rows.slice(0, 5);
    const extraFavs = favRows.filter(r => !top5.includes(r));
    const shown = [...top5, ...extraFavs];
    const lb = shown.length
      ? '<div class="pg-lb"><div class="pg-row hd"><span></span><span>POS</span><span>PLAYER</span><span style="text-align:right">SCORE</span><span style="text-align:right">TODAY</span></div>'
        + shown.map(r => pgaRowHTML(r, false)).join('') + '</div>'
        + '<button type="button" class="rp-more" data-pga-sheet="' + esc(e.id) + '">Full Leaderboard &amp; Cut Line (' + e.rows.length + ') ›</button>'
      : '';
    return '<article class="rp-card s-pga' + (live ? ' live' : '') + (favRows.length ? ' fav' : '') + '" data-rp-id="' + esc(e.id) + '" data-pga-sheet="' + esc(e.id) + '" style="cursor:pointer">'
      + '<div class="rp-top"><span class="rp-badge">PGA</span><span class="rp-st ' + (live ? 'live' : fin ? 'fin' : 'pre') + '">' + (live ? '● LIVE' + (e.round ? ' · R' + e.round : '') : fin ? 'FINAL' : fmtD(e.date)) + '</span>' + (e.tv ? '<span class="rp-tv">' + esc(e.tv) + '</span>' : '') + '</div>'
      + '<div class="rp-title">' + esc(e.name) + '</div>' + (e.venue ? '<div class="rp-venue">' + esc(e.venue) + '</div>' : '') + lb + '</article>';
  }

  function renderPga() {
    hydrate();
    for (const b of $('sports').querySelectorAll('button[data-sports]')) {
      const on = b.dataset.sports === 'pga';
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    }
    const evs = P.data?.events || [];
    const live = evs.filter(e => e.state === 'in').length;
    $('note-txt').textContent = P.data ? (evs.length + ' tournaments' + (live ? ' · ' + live + ' live' : '')) : 'Loading…';
    const pp = $('playoff'); if (pp) pp.hidden = true;
    const html = !P.data ? '<div class="empty">Loading PGA Tour…</div>'
      : evs.filter(e => filter === 'all' || (filter === 'live' && e.state === 'in') || (filter === 'upcoming' && e.state === 'pre') || (filter === 'final' && e.state === 'post'))
        .slice(-8).map(pgaCard).join('') || '<div class="empty">No PGA tournaments in this view.</div>';
    paintList(html);
    if (!P.data || Date.now() - P.data.at > TTL) loadPga(false);
  }

  document.addEventListener('click', e => {
    const st = e.target.closest && e.target.closest('[data-pga-fav]');
    if (st && !e.target.closest('#pga-sheet')) { e.preventDefault(); e.stopPropagation(); toggleFavG(st.dataset.pgaFav); return; }
    const sh = e.target.closest && e.target.closest('[data-pga-sheet]');
    if (sh) { e.preventDefault(); openPgaSheet(sh.dataset.pgaSheet); }
  });

  window.__pgaPrewarm = () => loadPga(false);
  window.__openPgaSheet = openPgaSheet;
  window.__pgaLiveEvents = () => { hydrate(); return (P.data?.events || []).filter(e => e.state === 'in'); };
  registerSport('pga', {
    render: renderPga,
    refresh: async () => { await loadPga(true); },
    show: () => { games = []; ppOpen = false; hydrate(); renderPga(); loadPga(false); }
  });
})();
