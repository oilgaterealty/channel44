(() => {
  const STORE_KEY = 'channel44_settings_v2';
  const loadSettings = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch { return {}; } };
  let settings = Object.assign({ biaUrl: '', homeUrl: '', commercials: '' }, loadSettings());

  const APPS = [
    { id: 'netflix', name: 'Netflix', sub: 'webOS App', logo: 'assets/logos/netflix-wordmark.svg', accent: 'rgba(229,9,20,0.45)', appId: 'netflix', url: 'https://www.netflix.com/' },
    { id: 'disney', name: 'Disney+ / ESPN', sub: 'Disney · ESPN', logo: 'assets/logos/disneyplus.svg', invert: true, accent: 'rgba(28,116,255,0.45)', appId: 'com.disney.disneyplus-prod', url: 'https://www.disneyplus.com/' },
    { id: 'max', name: 'HBO Max', sub: 'webOS App', logo: 'assets/logos/max.svg', invert: true, accent: 'rgba(130,80,255,0.45)', appId: 'com.wbd.stream', url: 'https://www.max.com/' },
    { id: 'prime', name: 'Prime Video', sub: 'webOS App', logo: 'assets/logos/primevideo.svg', invert: true, accent: 'rgba(0,168,225,0.45)', appId: 'amazon', url: 'https://www.amazon.com/gp/video/storefront' },
    { id: 'youtube', name: 'YouTube', sub: '4K Leanback', logo: 'assets/logos/youtube.svg', accent: 'rgba(255,0,0,0.42)', appId: 'youtube.leanback.v4', url: 'https://www.youtube.com/tv' },
    { id: 'spotify', name: 'Spotify', sub: 'Music', logo: 'assets/logos/spotify.svg', accent: 'rgba(30,215,96,0.42)', appId: 'spotify-beehive', url: 'https://open.spotify.com/' },
    { id: 'bia', name: 'BIA Academy', sub: 'Custom Tile', logo: 'assets/logos/bia.svg', accent: 'rgba(245,191,79,0.5)', appId: 'com.webos.app.browser', isBia: true },
    { id: 'lg', name: 'LG Channels', sub: 'Live Free TV', logo: 'assets/logos/lg.svg', accent: 'rgba(165,0,52,0.45)', appId: 'com.webos.app.lgchannels', url: 'https://www.lgchannels.com/' },
    { id: 'browser', name: 'Web Browser', sub: 'LG Browser', logo: 'assets/logos/chrome.svg', accent: 'rgba(140,180,255,0.35)', appId: 'com.webos.app.browser', url: 'https://www.google.com/' },
    { id: 'downloader', name: 'Downloader', sub: 'Fire TV · HDMI 1', logo: 'assets/logos/downloader.svg', accent: 'rgba(255,115,0,0.5)', appId: 'com.webos.app.hdmi1', url: null }
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }
  function formatAz(iso) {
    if (!iso) return 'TBD';
    try { return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ'; } catch { return 'TBD'; }
  }
  function countdown(ts, state) {
    if (state === 'in') return { text: 'LIVE NOW', live: true };
    const diff = ts - Date.now();
    if (Number.isNaN(diff) || diff <= 0) return { text: 'STARTING', live: true };
    const hrs = Math.floor(diff / 3600000); const days = Math.floor(hrs / 24);
    if (days >= 1) return { text: `IN ${days}D ${hrs % 24}H`, live: false };
    const mins = Math.floor((diff % 3600000) / 60000);
    return { text: hrs > 0 ? `IN ${hrs}H ${mins}M` : `IN ${mins}M`, live: false };
  }
  function launchTarget(appId, url, label) {
    if (window.webOS && window.webOS.service && appId) {
      window.webOS.service.request('luna://com.webos.applicationManager', {
        method: 'launch', parameters: { id: appId },
        onSuccess: () => toast(`Launching ${label}...`),
        onFailure: () => { if (url) window.open(url, '_blank'); else toast(`Switch TV to ${label}`); }
      });
      return;
    }
    if (url) { toast(`Opening ${label}...`); window.open(url, '_blank', 'noopener'); }
    else { toast(`${label} — switch input on TV remote`); }
  }
  function tickClock() {
    const now = new Date();
    $('clockTime').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' });
    $('clockDate').textContent = now.toLocaleDateString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase() + ' · AZ';
  }
  tickClock(); setInterval(tickClock, 15000);

  let outsideTemp = null;
  async function loadWeather() {
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=33.3062&longitude=-111.8413&current=temperature_2m&temperature_unit=fahrenheit&timezone=America%2FPhoenix');
      const d = await r.json(); const t = Math.round(d.current?.temperature_2m);
      outsideTemp = Number.isFinite(t) ? `${t}°F` : null;
      if (outsideTemp) $('weatherPill').textContent = `Chandler · ${outsideTemp}`;
    } catch {}
  }

  function renderApps() {
    $('appsRail').innerHTML = APPS.map((a) => `
      <button class="app-tile focusable" data-row="2" data-app="${a.id}" style="--accent:${a.accent}">
        <div class="app-logo-wrap"><img src="${a.logo}" alt="${esc(a.name)}" class="app-logo ${a.invert ? 'invert-white' : ''}" /></div>
        <div><div class="app-name">${esc(a.name)}</div><div class="app-sub">${esc(a.sub)}</div></div>
      </button>
    `).join('');
    $('appsRail').querySelectorAll('.app-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = APPS.find((x) => x.id === btn.dataset.app);
        if (!a) return;
        if (a.isBia) {
          if (settings.biaUrl) launchTarget(a.appId, settings.biaUrl, 'BIA Academy');
          else { toast('Set your BIA Academy URL in Settings'); openSettings(); }
          return;
        }
        launchTarget(a.appId, a.url, a.name);
      });
    });
  }
  let spotlights = []; let spotIdx = 0;
  function renderHero(item) {
    if (!item) return;
    $('heroEyebrow').textContent = item.eyebrow;
    $('heroTitle').textContent = item.title;
    $('heroDesc').textContent = item.desc;
    $('heroMeta').innerHTML = (item.chips || []).map((c) => `<span class="meta-chip ${c.cls || ''}">${esc(c.text)}</span>`).join('');
    $('heroArtImg').src = item.image || 'assets/c44-glass-hero.webp';
    $('heroBackdrop').style.backgroundImage = `url('${item.image || 'assets/c44-glass-hero.webp'}')`;
    $('heroPrimaryBtn').textContent = item.cta || 'Open Spotlight';
    $('heroPrimaryBtn').onclick = () => launchTarget(item.appId, item.url, item.title);
  }

  function renderAi(items) {
    $('aiRail').innerHTML = (items || []).map((it) => `
      <button class="media-card focusable" data-row="3" data-url="${esc(it.url)}">
        <div class="media-thumb">
          <img src="${esc(it.image || 'assets/c44-glass-hero.webp')}" alt="" loading="lazy" onerror="this.src='assets/c44-glass-hero.webp'" />
          <span class="media-badge">THE RUNDOWN AI</span>
        </div>
        <div class="media-body">
          <div class="media-title">${esc(it.title)}</div>
          <div class="media-desc">${esc(it.summary)}</div>
          <div class="media-foot">${it.publishedAt ? formatAz(it.publishedAt) : 'Latest Issue'} · Read Story →</div>
        </div>
      </button>
    `).join('');
    $('aiRail').querySelectorAll('.media-card').forEach((c) => {
      c.addEventListener('click', () => launchTarget('com.webos.app.browser', c.dataset.url, 'The Rundown AI'));
    });
  }

  function renderTeams(items) {
    $('teamsRail').innerHTML = (items || []).map((g, i) => {
      const cd = countdown(g.ts, g.state);
      return `
        <button class="team-card focusable" data-row="4" data-idx="${i}">
          <div class="card-top-row">
            <span class="league-tag">${esc(g.sport)} · ${esc(g.team)}</span>
            <span class="countdown-tag ${cd.live ? 'is-live' : ''}">${esc(cd.text)}</span>
          </div>
          <div class="team-arena">
            <div class="team-crest">${g.selfLogo ? `<img src="${esc(g.selfLogo)}" alt="${esc(g.selfAbbr)}" loading="lazy" />` : ''}<span>${esc(g.selfAbbr || g.badge)}</span></div>
            <div class="vs-pill">${g.homeAway === 'away' ? '@' : 'VS'}</div>
            <div class="team-crest">${g.oppLogo ? `<img src="${esc(g.oppLogo)}" alt="${esc(g.oppAbbr)}" loading="lazy" />` : ''}<span>${esc(g.oppAbbr || 'OPP')}</span></div>
          </div>
          <div class="card-title">${esc(g.liveScore || g.fullTitle || g.title)}</div>
          <div class="card-sub">${esc(formatAz(g.date))}</div>
          <div class="card-watch"><span>${esc(g.network)}</span><span>Watch →</span></div>
        </button>
      `;
    }).join('');
    $('teamsRail').querySelectorAll('.team-card').forEach((c) => {
      const g = items[Number(c.dataset.idx)];
      c.addEventListener('click', () => launchTarget(g.watch?.appId, g.watch?.webUrl || g.url, g.team));
    });
  }

  function promoVisual(promo) {
    const p = String(promo || '').toUpperCase();
    if (p === 'UFC') return `<img src="assets/logos/ufc.svg" alt="UFC" class="fight-promo-logo" />`;
    if (p === 'BOXING') return `<img src="assets/logos/dazn.svg" alt="Boxing" class="fight-promo-logo" />`;
    return `<div class="fight-promo-word">${esc(p)}</div>`;
  }

  function renderFights(items) {
    $('fightsRail').innerHTML = (items || []).map((f, i) => {
      const cd = countdown(f.ts, 'pre');
      const bg = f.image ? `style="background-image:url('${esc(f.image)}')"` : '';
      return `
        <button class="fight-card focusable" data-row="5" data-idx="${i}">
          <div class="fight-banner ${f.image ? 'has-poster' : ''}" ${bg}>
            ${promoVisual(f.promotion)}
            <span class="countdown-tag" style="position:relative;z-index:2">${esc(cd.text)}</span>
          </div>
          <div class="fight-body">
            <div class="card-title">${esc(f.title)}</div>
            <div class="card-sub">${esc(formatAz(f.date))}</div>
            <div class="card-watch"><span>${esc(f.network)}</span><span>Open →</span></div>
          </div>
        </button>
      `;
    }).join('');
    $('fightsRail').querySelectorAll('.fight-card').forEach((c) => {
      const f = items[Number(c.dataset.idx)];
      c.addEventListener('click', () => launchTarget(f.watch?.appId, f.watch?.webUrl || f.url, f.title));
    });
  }
  async function renderHomeLab() {
    let home = null;
    if (settings.homeUrl) { try { home = await (await fetch(settings.homeUrl)).json(); } catch {} }
    $('homelabRail').innerHTML = `
      <button class="lab-card focusable" data-row="6" id="cardTesla">
        <div class="lab-head"><img src="assets/logos/tesla.svg" alt="Tesla" class="lab-logo" /><span class="lab-pill ${home?.tesla ? 'ready' : ''}">${home?.tesla ? 'ONLINE' : 'NOT CONNECTED YET'}</span></div>
        <div class="lab-value">${esc(home?.tesla?.battery || '--%')}</div>
        <div class="card-sub">${esc(home?.tesla?.location || 'Link Home Assistant or TeslaMate JSON in Settings')}</div>
      </button>
      <button class="lab-card focusable" data-row="6" id="cardClimate">
        <div class="lab-head"><span class="league-tag">HOUSE CLIMATE &amp; LIGHTS</span><span class="lab-pill ${home?.climate ? 'ready' : ''}">${home?.climate ? 'LIVE' : 'STANDBY'}</span></div>
        <div class="lab-value">${esc(home?.climate?.insideTemp || outsideTemp || '--°F')}</div>
        <div class="card-sub">${esc(home?.lights?.summary || 'Outside Chandler live · Connect Home Assistant for indoor sensors')}</div>
      </button>
      <button class="lab-card focusable" data-row="6" id="cardCommercials">
        <div class="lab-head"><span class="league-tag">CHANNEL44 COMMERCIALS</span><span class="lab-pill ready">AD-FREE BREAK</span></div>
        <div class="commercial-preview"><img src="assets/c44-glass-hero.webp" alt="Channel44 Bumper" /></div>
        <div class="card-sub">Play your own clips + 3D smoked-glass C44 studio bumper instead of LG ads.</div>
      </button>
    `;
    $('cardTesla').onclick = openSettings; $('cardClimate').onclick = openSettings; $('cardCommercials').onclick = openBreakMode;
  }

  async function loadFeeds() {
    try {
      const data = await (await fetch('data/feeds.json?t=' + Date.now())).json();
      if (data.updatedAt) $('aiUpdated').textContent = `Updated ${formatAz(data.updatedAt)} · Free 4h auto-refresh`;
      renderAi(data.aiNews); renderTeams(data.teams); renderFights(data.fights);
      spotlights = [];
      const liveGame = (data.teams || []).find((g) => g.state === 'in') || (data.teams || [])[0];
      if (liveGame) spotlights.push({
        eyebrow: liveGame.state === 'in' ? 'LIVE GAME · MY TEAMS' : `NEXT UP · ${liveGame.sport}`,
        title: `${liveGame.team} ${liveGame.title}`,
        desc: liveGame.liveScore || `${formatAz(liveGame.date)} · Broadcast on ${liveGame.network}`,
        chips: [{ text: liveGame.sport, cls: 'gold' }, { text: liveGame.network }, { text: countdown(liveGame.ts, liveGame.state).text, cls: liveGame.state === 'in' ? 'live' : 'gold' }],
        image: 'assets/c44-glass-hero.webp', cta: `Watch on ${liveGame.watch?.appLabel || liveGame.network}`,
        appId: liveGame.watch?.appId, url: liveGame.watch?.webUrl || liveGame.url
      });
      if (data.aiNews?.[0]) spotlights.push({
        eyebrow: 'THE RUNDOWN AI · TOP STORY', title: data.aiNews[0].title, desc: data.aiNews[0].summary,
        chips: [{ text: 'AI News', cls: 'gold' }, { text: formatAz(data.aiNews[0].publishedAt) }],
        image: data.aiNews[0].image || 'assets/c44-glass-hero.webp', cta: 'Read Top AI Story',
        appId: 'com.webos.app.browser', url: data.aiNews[0].url
      });
      if (data.fights?.[0]) spotlights.push({
        eyebrow: `NEXT FIGHT CARD · ${data.fights[0].promotion}`, title: data.fights[0].title,
        desc: `${formatAz(data.fights[0].date)} · Watch on ${data.fights[0].network}`,
        chips: [{ text: data.fights[0].promotion, cls: 'gold' }, { text: countdown(data.fights[0].ts, 'pre').text, cls: 'gold' }, { text: data.fights[0].network }],
        image: data.fights[0].image || 'assets/c44-glass-hero.webp', cta: 'Open Fight Card',
        appId: data.fights[0].watch?.appId, url: data.fights[0].watch?.webUrl || data.fights[0].url
      });
      renderHero(spotlights[0]);
    } catch { toast('Feed refresh unavailable — showing cached stage'); }
  }

  function openSettings() { $('inputBiaUrl').value = settings.biaUrl || ''; $('inputHomeUrl').value = settings.homeUrl || ''; $('inputCommercials').value = settings.commercials || ''; $('settingsModal').hidden = false; $('inputBiaUrl').focus(); }
  function closeSettings() { $('settingsModal').hidden = true; }
  let breakList = []; let breakIdx = 0;
  function renderBreakClip() {
    const stage = $('breakStage'); const url = breakList[breakIdx];
    if (!url) { stage.innerHTML = `<div class="bumper-card"><img src="assets/c44-glass-hero.webp" alt="Channel44" /><h2>CHANNEL 44 · 23 HOME LAB</h2><p class="card-sub">Add YouTube or MP4 clip URLs in Settings to play your own custom commercials here.</p></div>`; return; }
    const yt = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/i.exec(url);
    stage.innerHTML = yt ? `<iframe src="https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0" allow="autoplay; fullscreen" allowfullscreen></iframe>` : `<video src="${esc(url)}" controls autoplay playsinline></video>`;
  }
  function openBreakMode() { breakList = String(settings.commercials || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean); breakIdx = 0; $('breakOverlay').hidden = false; renderBreakClip(); $('breakExit').focus(); }
  function closeBreakMode() { $('breakStage').innerHTML = ''; $('breakOverlay').hidden = true; }

  $('btnSettings').onclick = openSettings; $('closeSettings').onclick = closeSettings;
  $('saveSettings').onclick = () => { settings = { biaUrl: $('inputBiaUrl').value.trim(), homeUrl: $('inputHomeUrl').value.trim(), commercials: $('inputCommercials').value.trim() }; localStorage.setItem(STORE_KEY, JSON.stringify(settings)); closeSettings(); renderHomeLab(); toast('Channel44 settings saved'); };
  $('btnBreak').onclick = openBreakMode; $('heroBreakBtn').onclick = openBreakMode; $('breakExit').onclick = closeBreakMode;
  $('breakNext').onclick = () => { if (breakList.length) breakIdx = (breakIdx + 1) % breakList.length; renderBreakClip(); };
  $('heroNextBtn').onclick = () => { if (spotlights.length) { spotIdx = (spotIdx + 1) % spotlights.length; renderHero(spotlights[spotIdx]); } };

  document.addEventListener('keydown', (e) => {
    if (!$('settingsModal').hidden || !$('breakOverlay').hidden) { if (e.key === 'Escape' || e.key === 'GoBack' || e.keyCode === 461) { closeSettings(); closeBreakMode(); } return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const active = document.activeElement;
    const rows = [...new Set([...document.querySelectorAll('.focusable[data-row]')].map((el) => Number(el.dataset.row)))].sort((a, b) => a - b);
    if (!active || !active.classList.contains('focusable')) {
      const first = document.querySelector('.focusable[data-row="2"]') || document.querySelector('.focusable');
      if (first) { e.preventDefault(); first.focus(); first.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' }); }
      return;
    }
    e.preventDefault();
    const row = Number(active.dataset.row);
    const inRow = [...document.querySelectorAll(`.focusable[data-row="${row}"]`)];
    const idx = inRow.indexOf(active);
    let next = null;
    if (e.key === 'ArrowRight') next = inRow[Math.min(idx + 1, inRow.length - 1)];
    if (e.key === 'ArrowLeft') next = inRow[Math.max(idx - 1, 0)];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const rIdx = rows.indexOf(row);
      const targetRow = rows[e.key === 'ArrowDown' ? Math.min(rIdx + 1, rows.length - 1) : Math.max(rIdx - 1, 0)];
      const candidates = [...document.querySelectorAll(`.focusable[data-row="${targetRow}"]`)];
      const rect = active.getBoundingClientRect();
      next = candidates.reduce((best, el) => { const d = Math.abs(el.getBoundingClientRect().left - rect.left); return (!best || d < best.d) ? { el, d } : best; }, null)?.el;
    }
    if (next) { next.focus(); next.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' }); }
  });

  renderApps(); loadWeather().then(renderHomeLab); loadFeeds();
})();
