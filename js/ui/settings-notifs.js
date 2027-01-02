'use strict';
// LK-SPLIT v2.12.0: js/ui/settings-notifs.js (notifications, settings-ui)

// === notifications ===
(function notificationsAndSentientModule() {
  const NOTIF_KEY = 'sb-notif-prefs-v2';
  const PROMPT_KEY = 'sb-notif-prompted-v2';
  const DEFAULT_PREFS = { gametime: true, crunch: true, finals: true };

  function getNotifPrefs() {
    const p = load(NOTIF_KEY, null);
    return Object.assign({}, DEFAULT_PREFS, p && typeof p === 'object' ? p : {});
  }
  function saveNotifPrefs(patch) {
    const next = Object.assign(getNotifPrefs(), patch || {});
    save(NOTIF_KEY, next);
    return next;
  }
  window.getNotifPrefs = getNotifPrefs;
  window.saveNotifPrefs = saveNotifPrefs;


  const queue = [];
  const perGameCount = new Map();
  const sentTags = new Set();
  let curIdx = 0, cycleTimer = 0;

  function renderTicker() {
    const el = $('notif-ticker');
    if (!el) return;
    if (!queue.length) { el.hidden = true; el.innerHTML = ''; clearInterval(cycleTimer); cycleTimer = 0; return; }
    if (curIdx >= queue.length) curIdx = 0;
    const item = queue[curIdx];
    const pCls = item.kind === 'final' ? 'fin' : item.kind === 'gametime' ? 'gold' : '';
    const cnt = queue.length > 1 ? '<span class="nt-cnt">' + (curIdx + 1) + '/' + queue.length + '</span>' : '';
    el.hidden = false;
    el.innerHTML = '<div class="nt-toast" data-nt-jump="' + esc(item.id || '') + '" data-nt-sp="' + esc(item.sp || '') + '">'
      + '<span class="nt-pill ' + pCls + '">' + esc(item.badge) + '</span>'
      + '<div class="nt-body">' + esc(item.title) + (item.sub ? '<small>' + esc(item.sub) + '</small>' : '') + '</div>'
      + cnt
      + '<button type="button" class="nt-x" data-nt-dismiss aria-label="Dismiss alert">✕</button>'
      + '</div>';
    if (queue.length > 1 && !cycleTimer) {
      cycleTimer = setInterval(() => {
        if (!document.hidden && queue.length > 1) { curIdx = (curIdx + 1) % queue.length; renderTicker(); }
      }, 4500);
    }
  }

  function pushAlert(item) {
    if (!FEATURES.notifications) return;
    if (window.__klPersonal && typeof window.__klPersonal.allowAlert === 'function' && !window.__klPersonal.allowAlert(item)) return;
    if ($('detail')?.open && String(detailGameId) === String(item.id)) return;
    if (item.tag && sentTags.has(item.tag) && !item.allowRepeat) return;
    const gKey = (item.sp || sport) + ':' + String(item.id);
    const sent = perGameCount.get(gKey) || 0;
    const maxCap = item.everyScore ? 8 : 4;
    if (sent >= maxCap && item.kind !== 'final') return;
    if (item.tag) sentTags.add(item.tag);
    perGameCount.set(gKey, sent + 1);

    const existing = queue.findIndex(x => x.tag && x.tag === item.tag);
    if (existing >= 0) queue[existing] = item;
    else queue.push(item);
    renderTicker();

    const st = getSettings();
    if (st.alerts?.browserNotify && 'Notification' in window && Notification.permission === 'granted') {
      try { new Notification(item.title, { body: item.sub || '', tag: item.tag || gKey, silent: true }); } catch {}
    }
  }
  window.pushScoreboardAlert = pushAlert;

  document.addEventListener('click', e => {
    if (e.target.closest && e.target.closest('[data-nt-dismiss]')) {
      e.stopPropagation();
      const dismissedItem = queue[curIdx];
      queue.splice(curIdx, 1);
      renderTicker();
      try { if (dismissedItem && window.__klPersonal && window.__klPersonal.noteAlertDismiss) window.__klPersonal.noteAlertDismiss(dismissedItem.kind || 'general'); } catch {}
      return;
    }
    const jp = e.target.closest && e.target.closest('[data-nt-jump]');
    if (jp) {
      const id = jp.dataset.ntJump, sp = jp.dataset.ntSp;
      queue.splice(curIdx, 1);
      renderTicker();
      if (sp && sp !== sport && SPORTS[sp]) { sport = sp; save('sport', sp); show(); }
      const target = (games || []).find(x => String(x.id) === String(id));
      if (target && typeof details === 'function') details(target, null);
    }
  });

  window.downloadRemindIcs = function (title, startDate, desc) {
    const dt = startDate instanceof Date ? startDate : new Date(startDate);
    if (isNaN(dt)) return;
    const fmt = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const end = new Date(dt.getTime() + 2 * 36e5);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Scoreboard//EN', 'BEGIN:VEVENT',
      'DTSTART:' + fmt(dt), 'DTEND:' + fmt(end), 'SUMMARY:' + String(title || 'Game Time').replace(/[\r\n]/g, ' '),
      'DESCRIPTION:' + String(desc || 'Scoreboard reminder').replace(/[\r\n]/g, ' '),
      'BEGIN:VALARM', 'TRIGGER:-PT15M', 'ACTION:DISPLAY', 'DESCRIPTION:Starting in 15 minutes', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'scoreboard-reminder.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  const seenStates = new Map();
  function checkFavoriteAlerts() {
    if (!FEATURES.notifications || !Array.isArray(games)) return;
    const prefs = getNotifPrefs();
    const myFavs = new Set(favs[sport] || []);
    if (!myFavs.size) return;
    const now = Date.now();
    for (const g of games) {
      if (!g.teams?.some(t => myFavs.has(t.name))) continue;
      const k = sport + ':' + g.id;
      const prevRec = seenStates.get(k);
      const prev = prevRec ? prevRec.state : undefined;
      const freshPrev = !!(prevRec && isSnapshotFresh(prevRec.at));
      seenStates.set(k, { state: g.state, at: now });
      if (!freshPrev && prev === 'in' && g.state === 'post') continue;
      const matchup = g.teams[0].name + ' @ ' + g.teams[1].name;
      const tNames = [g.teams[0].name, g.teams[1].name];
      if (prefs.gametime && g.state === 'pre' && !(typeof klTimeUnknown === 'function' && klTimeUnknown(g))) {
        const diff = g.date.getTime() - now;
        if (diff > 0 && diff <= 15 * 60e3 && !sentTags.has(k + ':pre')) {
          pushAlert({ id: g.id, sp: sport, teams: tNames, tag: k + ':pre', kind: 'gametime', badge: '⏰ 15M', title: matchup, sub: 'Tipoff / Kickoff in ' + Math.max(1, Math.round(diff / 6e4)) + ' min' });
        }
      }
      if (prefs.crunch && g.state === 'in' && typeof window.__isLateCrunchFav === 'function' && window.__isLateCrunchFav(g, sport) && !sentTags.has(k + ':crunch')) {
        const sc = g.teams[0].name + ' ' + g.teams[0].score + ' – ' + g.teams[1].name + ' ' + g.teams[1].score;
        pushAlert({ id: g.id, sp: sport, teams: tNames, tag: k + ':crunch', kind: 'crunch', badge: '🔥 CRUNCH', title: sc, sub: g.detail || 'Close game late' });
      }
      if (prefs.finals && freshPrev && prev === 'in' && g.state === 'post' && !sentTags.has(k + ':fin')) {
        const sc = g.teams[0].name + ' ' + g.teams[0].score + ' – ' + g.teams[1].name + ' ' + g.teams[1].score;
        pushAlert({ id: g.id, sp: sport, teams: tNames, tag: k + ':fin', kind: 'final', badge: '🏁 FINAL', title: sc, sub: g.headline || g.detail || 'Final' });
      }
    }
  }

  function maybeShowOneTimePrompt() {
    if (IS_PREVIEW_BUILD || !FEATURES.notifications || load(PROMPT_KEY, false)) return;
    const dlg = $('notif-prompt');
    if (!dlg || dlg.open) return;
    const p = getNotifPrefs();
    const sw = (k, on) => '<label class="sb-switch"><input type="checkbox" data-np-k="' + k + '"' + (on ? ' checked' : '') + '><span class="sb-track"><span class="sb-thumb"></span></span></label>';
    dlg.innerHTML = '<div class="sm-hdr"><h3>🔔 Favorite Alerts</h3><button type="button" class="dp-x" data-np-dismiss aria-label="Dismiss">✕</button></div>'
      + '<div class="np-body">'
      + '<div style="font-size:.8rem;color:#cbd5e1;line-height:1.4">Get thin top-bar alerts for your starred teams &amp; drivers — zero spam, no extra battery drain.</div>'
      + '<div class="sm-row"><div class="sm-lbl">Gametime (15m before)</div>' + sw('gametime', p.gametime) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Crunch Time &amp; Final Laps</div>' + sw('crunch', p.crunch) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Final Results</div>' + sw('finals', p.finals) + '</div>'
      + '<div class="np-actions"><button type="button" class="np-ghost" data-np-dismiss>Not now</button><button type="button" class="np-primary" data-np-save>Enable Alerts</button></div>'
      + '</div>';
    dlg.showModal();
    ScrollLock.syncDialogs();
  }

  document.addEventListener('click', e => {
    const dlg = $('notif-prompt');
    if (!dlg) return;
    if (e.target.closest && e.target.closest('[data-np-dismiss]')) {
      save(PROMPT_KEY, true);
      if (dlg.open) dlg.close();
      ScrollLock.syncDialogs();
    } else if (e.target.closest && e.target.closest('[data-np-save]')) {
      const patch = {};
      dlg.querySelectorAll('[data-np-k]').forEach(inp => { patch[inp.dataset.npK] = inp.checked; });
      saveNotifPrefs(patch);
      save(PROMPT_KEY, true);
      if ('Notification' in window && Notification.permission === 'default') {
        try { Notification.requestPermission().catch(() => {}); } catch {}
      }
      if (dlg.open) dlg.close();
      ScrollLock.syncDialogs();
    }
  });

  let hiddenAt = 0;

  function updateSentient() {
    if (!FEATURES.sentient) return;
    const live = (games || []).filter(g => g.state === 'in');
    const close = live.find(g => typeof isCloseGame === 'function' && isCloseGame(g));
    document.body.dataset.mood = close ? 'crunch' : live.length ? 'live' : 'calm';

    // Delegate the top Live Pulse whip-around bar to v3 when enabled
    if (FEATURES.livePulse && typeof window.__v3RenderPulseBar === 'function') {
      window.__v3RenderPulseBar();
      return;
    }

    const wb = $('whisper-bar');
    if (!wb) return;
    if ((window.scrollY || 0) > 260) { wb.hidden = true; return; }
    const hr = new Date().getHours();
    const isNight = hr >= 23 || hr < 6;
    if (close) {
      wb.hidden = false;
      wb.dataset.whJump = String(close.id);
      wb.innerHTML = '<span class="wh-dot"></span><span>🔥 ' + esc(close.teams[0].name + ' ' + close.teams[0].score + '–' + close.teams[1].score + ' ' + close.teams[1].name) + ' · ' + esc(close.detail || 'Crunch time') + '</span><span class="wh-chev">›</span>';
    } else if (live.length && !isNight) {
      const g = live[0];
      wb.hidden = false;
      wb.dataset.whJump = String(g.id);
      wb.innerHTML = '<span class="wh-dot"></span><span>' + live.length + ' live right now · ' + esc(g.teams[0].name + ' vs ' + g.teams[1].name) + '</span><span class="wh-chev">›</span>';
    } else {
      wb.hidden = true;
    }
  }

  document.addEventListener('click', e => {
    const wb = e.target.closest && e.target.closest('#whisper-bar');
    if (wb && wb.dataset.whJump) {
      const spJump = wb.dataset.whSp;
      if (spJump && spJump !== sport && SPORTS[spJump]) { sport = spJump; save('sport', spJump); show(); }
      const g = (games || []).find(x => String(x.id) === wb.dataset.whJump)
        || (window.__allLivePool && window.__allLivePool.get((spJump || sport) + ':' + wb.dataset.whJump));
      if (g && typeof details === 'function') details(g, null);
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 180000 && FEATURES.sentient) {
      const liveN = (games || []).filter(g => g.state === 'in').length;
      const finN = (games || []).filter(g => g.state === 'post').length;
      const toast = $('away-toast');
      if (toast) {
        const dCnt = typeof window.__v3DigestCount === 'function' ? window.__v3DigestCount() : 0;
        toast.textContent = dCnt
          ? '✨ Welcome back — ' + dCnt + ' live moments captured (tap to view)'
          : '👋 Welcome back — ' + (liveN ? liveN + ' live now · ' : '') + finN + ' finals on the board';
        toast.dataset.openDigest = dCnt ? '1' : '';
        toast.hidden = false;
        setTimeout(() => { toast.hidden = true; }, 5000);
      }
    }
    hiddenAt = 0;
  });

  registerPostRenderHook(() => {
    try { checkFavoriteAlerts(); updateSentient(); } catch {}
  });

  setTimeout(maybeShowOneTimePrompt, 3500);
})();

// === settings-ui ===
(function groupedSettingsAndBoot() {
  const sm = $('settings-modal'), sbtn = $('settings-btn');
  function hiddenList() { return typeof window.__dockHidden === 'function' ? window.__dockHidden() : load('hiddenSports-v1', []); }

  function renderSettingsModal() {
    if (!sm) return;
    const st = getSettings();
    const np = typeof window.getNotifPrefs === 'function' ? window.getNotifPrefs() : { gametime: true, crunch: true, finals: true };
    const hid = hiddenList();
    const leagueOpts = Object.entries(SPORTS).map(([k, v]) => '<option value="' + k + '"' + (st.defaultLeague === k ? ' selected' : '') + '>' + esc(v.label) + '</option>').join('');
    const seg = (key, cur, opts) => '<div class="sm-seg">' + opts.map(([v, l]) => '<button type="button" data-sm-set="' + key + '" data-sm-val="' + v + '" class="' + (String(cur) === String(v) ? 'on' : '') + '">' + l + '</button>').join('') + '</div>';
    const sw = (attr, id, checked) => '<label class="sb-switch"><input type="checkbox" ' + attr + '="' + id + '"' + (checked ? ' checked' : '') + '><span class="sb-track"><span class="sb-thumb"></span></span></label>';

    const hiddenHTML = hid.length
      ? '<div class="sm-chips">' + hid.map(k => '<button type="button" class="sm-chip" data-sm-restore="' + k + '">+ Restore ' + esc(SPORTS[k]?.label || k) + '</button>').join('') + '<button type="button" class="sm-chip" data-sm-restore="__all__">Restore All</button></div>'
      : '<div style="font-size:.76rem;color:#94a3b8">All sports are visible in your dock.</div>';

    const themeSwatches = [
      ['midnight', 'Midnight', '#22d3ee', '#0b1220'],
      ['broadcast', 'Broadcast', '#fbbf24', '#081a34'],
      ['oled', 'OLED', '#f43f5e', '#000000'],
      ['daylight', 'Daylight', '#0284c7', '#f1f5f9'],
    ].map(([id, label, acc, bg]) =>
      '<button type="button" class="v3-th-btn' + (st.theme === id ? ' on' : '') + '" data-sm-set="theme" data-sm-val="' + id + '">'
      + '<span class="v3-th-dot" style="background:' + bg + ';border-color:' + acc + '"></span>' + label + '</button>'
    ).join('');

    const hasSim = !!(IS_PREVIEW_BUILD && window.__v3Sim);
    sm.innerHTML = '<div class="sm-hdr"><h3>⚙️ Settings' + (IS_PREVIEW_BUILD ? ' <span class="v3-preview-pill">v' + APP_VERSION + ' · ' + APP_CODENAME + '</span>' : '') + '</h3><button type="button" class="dp-x" data-sm-close aria-label="Close settings">✕</button></div>'
      + '<div class="sm-body">'
      + '<div class="sm-sec"><div class="sm-sec-t">Theme &amp; Display</div>'
      + '<div class="sm-row" style="flex-direction:column;align-items:stretch;gap:8px"><div class="sm-lbl">Color Vibe<small>Switch instantly between dark, OLED, and sunlight themes</small></div><div class="v3-th-grid">' + themeSwatches + '</div></div>'
      + '<div class="sm-row"><label for="sm-def-lg">Default league<small>Opened on fresh launch</small></label><select id="sm-def-lg" class="sm-sel" data-sm-select="defaultLeague">' + leagueOpts + '</select></div>'
      + '<div class="sm-row"><div class="sm-lbl">Card density</div>' + seg('density', st.density, [['compact', 'Compact'], ['balanced', 'Balanced'], ['roomy', 'Roomy']]) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Text scale</div>' + seg('textScale', st.textScale, [[90, '90%'], [100, '100%'], [110, '110%']]) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Glow &amp; effects</div>' + seg('effects', st.effects, [['full', 'Full'], ['subtle', 'Subtle'], ['off', 'Off']]) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Reduced motion<small>Disables animations &amp; spring glides</small></div>' + sw('data-sm-bool', 'reducedMotion', st.reducedMotion) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Pinned top finals ticker<small>Locked at top while scrolling</small></div>' + sw('data-sm-bool', 'finalsTicker', st.finalsTicker !== false) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Ticker speed</div>' + seg('tickerSpeed', st.tickerSpeed || 'normal', [['relaxed', 'Relaxed'], ['normal', 'Normal'], ['brisk', 'Brisk']]) + '</div>'
      + '</div>'
      + '<div class="sm-sec"><div class="sm-sec-t">Broadcast &amp; Live Studio</div>'
      + (FEATURES.jumbotron ? '<div class="v3-tool-row single" style="margin-bottom:2px"><button type="button" class="sm-btn v3-acc-btn" data-jb-launch>🏟️ Jumbotron Mode (TV &amp; RedZone)</button></div><small class="jb-settings-note">Available anytime · header button auto-shows during live games</small>' : '')
      + (hasSim ? '<div class="v3-tool-row single"><button type="button" class="sm-btn v3-acc-btn" data-v3-launch="sim">⚡ Test Live Moments</button></div>' : '')
      + '<div class="sm-row" style="margin-top:8px"><div class="sm-lbl">Holiday &amp; Event Decor<small>Clean seasonal borders &amp; garlands on holiday games</small></div>' + sw('data-sm-bool', 'holidayDecor', st.holidayDecor !== false) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Adaptive Polling<small>15s crunch &amp; favorites · 20s live · 30s breaks &amp; blowouts</small></div>' + sw('data-sm-bool', 'adaptivePolling', st.adaptivePolling !== false) + '</div>'
      + (('wakeLock' in navigator) ? '<div class="sm-row"><div class="sm-lbl">Keep Screen Awake<small>Prevents display sleep while watching live games</small></div>' + sw('data-sm-bool', 'wakeLock', st.wakeLock) + '</div>' : '')
      + '</div>'
      + '<div class="sm-sec"><div class="sm-sec-t">Favorites &amp; Notifications</div>'
      + '<div class="sm-row"><div class="sm-lbl">Gametime (15m before)<small>Heads-up for starred teams</small></div>' + sw('data-sm-np', 'gametime', np.gametime) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Crunch Time &amp; Final Laps<small>Close games late &amp; final laps</small></div>' + sw('data-sm-np', 'crunch', np.crunch) + '</div>'
      + '<div class="sm-row"><div class="sm-lbl">Final Results (Style A)<small>1-line final recap alert</small></div>' + sw('data-sm-np', 'finals', np.finals) + '</div>'
      + '</div>'
      + '<div class="sm-sec"><div class="sm-sec-t">Data / Cache</div>'
      + '<div class="sm-row"><div class="sm-lbl">Hidden sports<small>Restore sports removed from dock</small></div></div>' + hiddenHTML
      + '<div class="sm-row" style="margin-top:8px"><div class="sm-lbl">Clear cached slates<small>Clears IndexedDB cache &amp; refreshes live</small></div><button type="button" class="sm-btn" data-sm-clear-cache>🗑️ Clear Cache</button></div>'
      + '</div>'
      + '<div class="sm-sec"><div class="sm-sec-t">About &amp; Legal</div>'
      + '<div class="sm-row"><div class="sm-lbl">Sources, credits &amp; privacy<small>Unofficial fan project · Trademarks, data sources &amp; on-device privacy</small></div><button type="button" class="sm-btn" data-legal-open>About &amp; Legal</button></div>'
      + '</div>'
      + '</div>';
  }

  window.__syncSettingsHidden = function () { if (sm && sm.open) renderSettingsModal(); };

  sbtn?.addEventListener('click', () => {
    renderSettingsModal();
    if (sm && !sm.open) { sm.showModal(); ScrollLock.syncDialogs(); }
  });
  sm?.addEventListener('close', () => ScrollLock.syncDialogs());
  sm?.addEventListener('click', e => {
    if (e.target === sm || e.target.closest('[data-sm-close]')) { sm.close(); ScrollLock.syncDialogs(); return; }
    const launch = e.target.closest('[data-v3-launch]');
    if (launch) {
      const what = launch.dataset.v3Launch;
      sm.close(); ScrollLock.syncDialogs();
      if (typeof window.__v3Launch === 'function') window.__v3Launch(what);
      return;
    }
    const set = e.target.closest('[data-sm-set]');
    if (set) {
      const k = set.dataset.smSet, v = k === 'textScale' ? +set.dataset.smVal : set.dataset.smVal;
      saveSettings({ [k]: v }); renderSettingsModal(); return;
    }
    const rs = e.target.closest('[data-sm-restore]');
    if (rs) {
      const sp = rs.dataset.smRestore;
      if (typeof window.__dockRestore === 'function') window.__dockRestore(sp === '__all__' ? null : sp);
      renderSettingsModal(); return;
    }
    if (e.target.closest('[data-sm-clear-cache]')) {
      sm.close(); ScrollLock.syncDialogs();
      Promise.resolve(window.UnifiedCache ? window.UnifiedCache.clearAll() : null).finally(() => refresh());
      return;
    }
  });
  sm?.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.smSelect) { saveSettings({ [t.dataset.smSelect]: t.value }); return; }
    if (t.dataset.smBool) {
      saveSettings({ [t.dataset.smBool]: t.checked });
      if (t.dataset.smBool === 'wakeLock' && typeof window.__v24SyncWakeLock === 'function') window.__v24SyncWakeLock();
      if (t.dataset.smBool === 'holidayDecor') { try { render(true); if (typeof window.__renderFinalsTicker === 'function') window.__renderFinalsTicker(); } catch {} }
      if (t.dataset.smBool === 'adaptivePolling') { try { clearTimeout(timer); if (!document.hidden && !window.__v3SimActive) { const _pd = typeof nextPollDelay === 'function' ? nextPollDelay(games, sport) : 25000; timer = setTimeout(() => refresh({ silent: true }), _pd); } } catch {} }
      return;
    }
    if (t.dataset.smNp && typeof window.saveNotifPrefs === 'function') {
      window.saveNotifPrefs({ [t.dataset.smNp]: t.checked });
    }
  });

  show();
})();
