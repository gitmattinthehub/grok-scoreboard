'use strict';
// LK-SPLIT v2.12.0: legal/about-legal.js (legal)

// === legal ===
(function initKlAboutLegal() {
  const dlg = document.getElementById('legal-modal');
  if (!dlg) return;

  function renderLegalModal() {
    dlg.innerHTML =
      '<div class="sm-hdr">'
      + '<h3>About &amp; Legal</h3>'
      + '<button type="button" class="dp-x" data-legal-close aria-label="Close About &amp; Legal">✕</button>'
      + '</div>'
      + '<div class="sm-body">'
      +   '<div class="sm-sec">'
      +     '<div class="sm-sec-t">About &amp; Non-Affiliation</div>'
      +     '<p>This scoreboard is an independent, non-commercial personal project shared with friends. It is not affiliated with, endorsed by, or sponsored by the NFL, NBA, NHL, MLB, NCAA, UFC, PGA Tour, Formula 1, NASCAR, IndyCar, MLS, any other league, team, or governing body, or any data, odds, or media provider.</p>'
      +   '</div>'
      +   '<div class="sm-sec">'
      +     '<div class="sm-sec-t">Trademarks</div>'
      +     '<p>All team names, logos, league marks, and other trademarks shown belong to their respective owners and are used only to identify teams and events (nominative use). No ownership or endorsement is claimed.</p>'
      +   '</div>'
      +   '<div class="sm-sec">'
      +     '<div class="sm-sec-t">Data</div>'
      +     '<p>Scores, schedules, stats, odds, market prices, and weather are pulled from publicly available third-party sources and shown as-is, with no guarantee of accuracy, completeness, or timeliness. Data may be delayed or wrong. Don&rsquo;t rely on it for any decision that matters. This site does not store, resell, or redistribute third-party data beyond displaying and caching it locally in your browser.</p>'
      +   '</div>'
      +   '<div class="sm-sec">'
      +     '<div class="sm-sec-t">Sources &amp; Credits</div>'
      +     '<p>Each source belongs to its owner and is credited here. Being listed does not mean the source endorses this site.</p>'
      +     '<ul>'
      +       '<li><strong>Scores, schedules, stats, team logos:</strong> ESPN (espn.com, ESPN public endpoints, espncdn.com images). ESPN is a trademark of ESPN, Inc.</li>'
      +       '<li><strong>Team, fighter &amp; league artwork:</strong> TheSportsDB (thesportsdb.com, r2.thesportsdb.com images), used under its free-tier terms.</li>'
      +       '<li><strong>Weather &amp; stadium geocoding:</strong> <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (open-meteo.com), weather data licensed under CC BY 4.0.</li>'
      +       '<li><strong>Prediction market prices:</strong> Polymarket (gamma-api.polymarket.com) public market data. Market links go to Kalshi (kalshi.com). Neither is affiliated with this site.</li>'
      +       '<li><strong>Formula 1 data:</strong> OpenF1 (api.openf1.org) and Jolpica F1 (api.jolpi.ca, the Ergast-compatible API). Unofficial and not associated with Formula 1 or the FIA. F1 and FORMULA 1 are trademarks of Formula One Licensing B.V.</li>'
      +       '<li><strong>Boxing schedules &amp; results:</strong> BoxerBook (boxerbook.com), loaded on demand when opening the Boxing tab.</li>'
      +       '<li><strong>Reference text &amp; images:</strong> Wikipedia (en.wikipedia.org) and Wikimedia Commons (upload.wikimedia.org), under CC BY-SA and the licenses listed on each file.</li>'
      +       '<li><strong>Video links:</strong> YouTube (youtube.com). Videos belong to their uploaders.</li>'
      +     '</ul>'
      +   '</div>'
      +   '<div class="sm-sec">'
      +     '<div class="sm-sec-t">Odds &amp; Predictions</div>'
      +     '<p>Odds, market prices, win chances, picks, and any lean or confidence indicators are for entertainment and informational purposes only. They are not betting, financial, or investment advice, and this site does not accept wagers or facilitate gambling. If you choose to bet, follow the laws where you live and the age limits that apply (21+ in most US states). If gambling stops being fun, call or text <strong>1-800-GAMBLER</strong>.</p>'
      +   '</div>'
      +   '<div class="sm-sec">'
      +     '<div class="sm-sec-t">Privacy</div>'
      +     '<p>Your favorites, watched games, settings, temporary schedule caches, and learned preferences (which sports you open by time of day, which teams, games, filters, and detail tabs you open, and which alert types you dismiss) are stored only on your own device in browser storage and are used to start you where you&rsquo;re likely to look. They are not sent to the creator or sold. You can turn off Board Learning or reset learned data any time in Settings, or clear everything by clearing this site&rsquo;s data in your browser. There are no accounts and no ads. To load the page, scores, and images, your browser connects directly to GitHub Pages and the sources listed above, which may receive standard technical information such as your IP address under their own privacy policies.</p>'
      +   '</div>'
      +   '<div class="sm-sec">'
      +     '<div class="sm-sec-t">No Warranty &amp; Takedown Requests</div>'
      +     '<p><strong>No warranty.</strong> This site is provided &ldquo;as is&rdquo; without warranties of any kind. Use is at your own risk, and the creator is not liable for any loss or damage arising from its use.</p>'
      +     '<p><strong>Takedown requests.</strong> If you own content shown here and want it removed, contact the creator through the <a href="https://github.com/gitmattinthehub/grok-scoreboard" target="_blank" rel="noopener noreferrer">GitHub repository</a> and it will be handled promptly.</p>'
      +   '</div>'
      + '</div>';
  }

  function openLegal() {
    const sm = document.getElementById('settings-modal');
    if (sm && sm.open) {
      sm.close();
      try { if (typeof ScrollLock !== 'undefined' && ScrollLock.syncDialogs) ScrollLock.syncDialogs(); } catch {}
    }
    renderLegalModal();
    if (!dlg.open) {
      dlg.showModal();
      try { if (typeof ScrollLock !== 'undefined' && ScrollLock.syncDialogs) ScrollLock.syncDialogs(); } catch {}
    }
  }

  function closeLegal() {
    if (dlg.open) dlg.close();
    try { if (typeof ScrollLock !== 'undefined' && ScrollLock.syncDialogs) ScrollLock.syncDialogs(); } catch {}
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target && e.target.closest ? e.target.closest('[data-legal-open]') : null;
    if (!trigger) return;
    e.preventDefault();
    openLegal();
  });

  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || (e.target && e.target.closest && e.target.closest('[data-legal-close]'))) {
      closeLegal();
    }
  });
  dlg.addEventListener('close', () => {
    try { if (typeof ScrollLock !== 'undefined' && ScrollLock.syncDialogs) ScrollLock.syncDialogs(); } catch {}
  });

  const api = { open: openLegal, close: closeLegal };
  window.__klLegal = api;
  if (typeof registerFeature === 'function') registerFeature('aboutLegal', api);
})();
