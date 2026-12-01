(() => {
  const STORE_KEY = 'channel44_v35_hooks';
  const DEFAULT_BIA_URL = 'https://www.brrrrinvestacademy.com/library';

  const loadHooks = () => {
    try {
      return Object.assign(
        { homeUrl: '', usageUrl: '', scheduleUrl: '' },
        JSON.parse(localStorage.getItem(STORE_KEY) || '{}')
      );
    } catch {
      return { homeUrl: '', usageUrl: '', scheduleUrl: '' };
    }
  };
  let hooks = loadHooks();

  const APPS = [
    { id: 'netflix', name: 'Netflix', logo: 'assets/logos/netflix-wordmark.svg', accent: 'rgba(229,9,20,0.55)', appId: 'netflix', url: 'https://www.netflix.com/' },
    { id: 'disney', name: 'Disney+', logo: 'assets/logos/disneyplus.svg', invert: true, accent: 'rgba(28,116,255,0.55)', appId: 'com.disney.disneyplus-prod', url: 'https://www.disneyplus.com/' },
    { id: 'max', name: 'Max', logo: 'assets/logos/max.svg', invert: true, accent: 'rgba(130,80,255,0.55)', appId: 'com.wbd.stream', url: 'https://www.max.com/' },
    { id: 'prime', name: 'Prime Video', logo: 'assets/logos/primevideo.svg', invert: true, accent: 'rgba(0,168,225,0.55)', appId: 'amazon', url: 'https://www.amazon.com/gp/video/storefront' },
    { id: 'youtube', name: 'YouTube', logo: 'assets/logos/youtube.svg', accent: 'rgba(255,0,0,0.52)', appId: 'youtube.leanback.v4', url: 'https://www.youtube.com/tv' },
    { id: 'spotify', name: 'Spotify', logo: 'assets/logos/spotify.svg', accent: 'rgba(30,215,96,0.52)', appId: 'spotify-beehive', url: 'https://open.spotify.com/' },
    { id: 'bia', name: 'BIA Academy', logo: 'assets/logos/bia.png', cls: 'logo-bia', accent: 'rgba(245,184,0,0.65)', appId: 'com.webos.app.browser', url: DEFAULT_BIA_URL },
    { id: 'lg', name: 'LG Channels', logo: 'assets/logos/lg.svg', accent: 'rgba(165,0,52,0.55)', appId: 'com.webos.app.lgchannels', url: 'https://www.lgchannels.com/' },
    { id: 'browser', name: 'Web Browser', logo: 'assets/logos/chrome.svg', accent: 'rgba(140,180,255,0.45)', appId: 'com.webos.app.browser', url: 'https://www.google.com/' },
    { id: 'downloader', name: 'Fire TV \u00b7 Downloader (HDMI 1)', logo: 'assets/logos/downloader.svg', accent: 'rgba(255,115,0,0.6)', appId: 'com.webos.app.hdmi1', url: null }
  ];

  // Model Lab Ranked Order: Gemini -> Claude -> Codex -> Grokbot
  const BIG_FOUR = [
    {
      key: 'gemini', rank: 1, name: 'Gemini', logo: 'assets/logos/googlegemini.svg', color: '#8AB4F8',
      role: 'Model Lab #1 \u00b7 Multimodal reasoning, 34-section Gemini Notebooks, Google Workspace & long-context orchestration.',
      windowLabel: 'Google AI Ultra \u00b7 Active Pool'
    },
    {
      key: 'claude', rank: 2, name: 'Claude', logo: 'assets/logos/claude.svg', color: '#D97757',
      role: 'Model Lab #2 \u00b7 Deep code review, architecture synthesis, underwriting second opinions & Claude Code.',
      windowLabel: 'Claude Max \u00b7 Rolling Window'
    },
    {
      key: 'codex', rank: 3, name: 'Codex', logo: 'assets/logos/openai.svg', invert: true, color: '#34D399',
      role: 'Model Lab #3 \u00b7 Headless PC builder (full access, 1.5x priority through Dec 31, Jev-selected reasoning effort).',
      windowLabel: 'ChatGPT Pro \u00b7 Priority Tier'
    },
    {
      key: 'grokbot', rank: 4, name: 'Grokbot', logo: 'assets/logos/x.svg', color: '#E5E7EB',
      role: 'Model Lab #4 \u00b7 Iron Legion & section bot dispatch, real-time X search & Imagine 2.0 media (zero Grok coding).',
      windowLabel: 'Grok / xAI \u00b7 Bot Fleet Pool'
    }
  ];

  const TABS = ['overview', 'apps', 'sports', 'ai-updates', 'ai-usage', 'homelab'];
  let activeTab = 'overview';
  let scheduleData = null;
  let feedsData = null;
  let usageState = {};

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let toastTimer = null;
  function toast(msg) {
    const el = $('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function mapWatch(net, fallbackUrl) {
    const n = String(net || '').toLowerCase();
    if (n.includes('cbs') || n.includes('paramount')) return { appId: 'com.webos.app.browser', appLabel: 'Paramount+ Live TV', webUrl: 'https://www.paramountplus.com/live-tv/' };
    if (n.includes('fox') || n.includes('fs1') || n.includes('fs2') || n.includes('btn') || n.includes('big ten')) return { appId: 'com.webos.app.browser', appLabel: 'FOX Sports Live', webUrl: 'https://www.foxsports.com/live' };
    if (n.includes('nbc') || n.includes('peacock')) return { appId: 'com.webos.app.browser', appLabel: 'Peacock Sports', webUrl: 'https://www.peacocktv.com/sports' };
    if (n.includes('espn') || n.includes('abc') || n.includes('disney')) return { appId: 'com.disney.disneyplus-prod', appLabel: 'ESPN Watch', webUrl: 'https://www.espn.com/watch/' };
    if (n.includes('prime') || n.includes('amazon')) return { appId: 'amazon', appLabel: 'Prime Video', webUrl: 'https://www.amazon.com/gp/video/storefront' };
    if (n.includes('max') || n.includes('tnt') || n.includes('tbs') || n.includes('trutv')) return { appId: 'com.wbd.stream', appLabel: 'Max', webUrl: 'https://www.max.com/' };
    if (n.includes('nba')) return { appId: 'com.webos.app.browser', appLabel: 'NBA Watch', webUrl: 'https://www.nba.com/watch' };
    if (n.includes('dazn')) return { appId: 'com.webos.app.browser', appLabel: 'DAZN', webUrl: 'https://www.dazn.com/' };
    if (n.includes('fight pass') || n.includes('vice')) return { appId: 'com.webos.app.browser', appLabel: 'UFC Fight Pass', webUrl: 'https://ufcfightpass.com/' };
    if (n.includes('triller') || n.includes('bally')) return { appId: 'com.webos.app.browser', appLabel: 'TrillerTV', webUrl: 'https://www.trillertv.com/' };
    if (n.includes('netflix')) return { appId: 'netflix', appLabel: 'Netflix', webUrl: 'https://www.netflix.com/' };
    if (n.includes('youtube')) return { appId: 'youtube.leanback.v4', appLabel: 'YouTube', webUrl: 'https://www.youtube.com/' };
    return { appId: 'com.webos.app.browser', appLabel: net || 'ESPN Watch', webUrl: fallbackUrl || 'https://www.espn.com/watch/' };
  }

  function resolveWatch(item) {
    const mapped = mapWatch(item?.network, item?.url);
    return {
      appId: item?.watch?.appId || mapped.appId,
      appLabel: mapped.appLabel || item?.watch?.appLabel || item?.network || 'Watch',
      webUrl: mapped.webUrl || item?.watch?.webUrl || item?.url || 'https://www.espn.com/watch/'
    };
  }

  function launchTarget(appId, url, label) {
    if (window.webOS && window.webOS.service && appId && appId !== 'com.webos.app.browser') {
      window.webOS.service.request('luna://com.webos.applicationManager', {
        method: 'launch', parameters: { id: appId },
        onSuccess: () => toast(`Launching ${label}...`),
        onFailure: () => { if (url) window.open(url, '_blank', 'noopener'); else toast(`Switch TV input to ${label}`); }
      });
      return;
    }
    if (url) { toast(`Opening ${label}...`); window.open(url, '_blank', 'noopener'); }
    else { toast(`Switching to ${label} (HDMI 1)`); }
  }

  function switchTab(tabId) {
    if (!TABS.includes(tabId)) return;
    activeTab = tabId;
    document.querySelectorAll('.seg-tab').forEach((btn) => {
      const on = btn.dataset.tab === tabId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    TABS.forEach((id) => { const panel = $(`panel-${id}`); if (panel) panel.hidden = id !== tabId; });
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen unavailable'));
    else document.exitFullscreen?.().catch(() => {});
  }

  function formatAz(iso) {
    if (!iso) return 'TBD';
    try { return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ'; }
    catch { return 'TBD'; }
  }

  function formatShortDate(iso) {
    if (!iso) return 'Latest';
    try { return new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Phoenix', month: 'short', day: 'numeric' }); }
    catch { return 'Latest'; }
  }

  function countdown(ts, state) {
    if (state === 'in') return { text: 'LIVE NOW', live: true };
    if (state === 'post') return { text: 'FINAL', live: false };
    const diff = ts - Date.now();
    if (Number.isNaN(diff) || diff <= 0) return { text: 'LIVE / SOON', live: true };
    const hrs = Math.floor(diff / 3600000); const days = Math.floor(hrs / 24);
    if (days >= 1) return { text: `IN ${days}D ${hrs % 24}H`, live: false };
    const mins = Math.floor((diff % 3600000) / 60000);
    return { text: hrs > 0 ? `IN ${hrs}H ${mins}M` : `IN ${mins}M`, live: false };
  }

  function promoLogo(promotion) {
    const p = String(promotion || '').toUpperCase();
    if (p.includes('UFC')) return { src: 'assets/logos/ufc.svg', alt: 'UFC' };
    if (p.includes('BKFC')) return { src: 'assets/logos/bkfc.png', alt: 'BKFC' };
    if (p.includes('BKB')) return { src: 'assets/logos/bkb.svg', alt: 'BKB' };
    if (p.includes('LFA')) return { src: 'assets/logos/lfa.png', alt: 'LFA' };
    return { src: 'assets/logos/dazn.svg', alt: promotion || 'Fights' };
  }
  // Clocks & Live 15s Client-Side Schedule Evaluation (Jev: decoupled_dual_json_client_clock)
  function getAzParts() {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Phoenix', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(now);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const hh = Number(map.hour === '24' ? 0 : map.hour);
    const mm = Number(map.minute);
    return { dow: dowMap[map.weekday] ?? now.getDay(), mins: hh * 60 + mm, weekdayLabel: map.weekday };
  }

  const parseHm = (hm) => {
    const [h, m] = String(hm || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  function tickClocks() {
    const now = new Date();
    $('clockAz').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' });
    $('clockEt').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
    if ($('labClockAz')) $('labClockAz').textContent = now.toLocaleString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ';
    if ($('labClockEt')) $('labClockEt').textContent = now.toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
    renderSchedule();
  }

  function upcomingFromPool(events, dow, nowMins, maxCount) {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const results = [];
    for (let offset = 0; offset <= 3 && results.length < maxCount; offset++) {
      const targetDow = (dow + offset) % 7;
      const dayItems = (events || [])
        .filter((e) => Array.isArray(e.days) && e.days.includes(targetDow))
        .map((e) => ({ ...e, startM: parseHm(e.start), endM: parseHm(e.end), dayOffset: offset, dayName: dayNames[targetDow] }))
        .sort((a, b) => a.startM - b.startM);

      for (const item of dayItems) {
        if (offset === 0 && item.endM <= nowMins) continue;
        const isNow = offset === 0 && item.startM <= nowMins && nowMins < item.endM;
        results.push({ ...item, isNow });
        if (results.length >= maxCount) break;
      }
    }
    return results;
  }

  function renderSchedule() {
    if (!scheduleData) return;
    const { dow, mins, weekdayLabel } = getAzParts();
    $('scheduleDayMeta').textContent = `${weekdayLabel.toUpperCase()} \u00b7 LIVE AZ`;
    if (scheduleData.homeAndKids?.label) $('homeColTitle').textContent = scheduleData.homeAndKids.label;
    if (scheduleData.oilgateRealty?.label) $('realtyColTitle').textContent = scheduleData.oilgateRealty.label;

    const isTueThu = dow === 2 || dow === 4;
    $('realtyWindowChip').textContent = isTueThu ? '8:15 AM \u2013 3:50 PM \u00b7 TUE/THU' : '8:00 AM \u2013 4:10 PM \u00b7 M/W/F';

    const homeItems = upcomingFromPool(scheduleData.homeAndKids?.events || [], dow, mins, 4);
    $('homeSchedList').innerHTML = homeItems.map((ev) => {
      const prefix = ev.dayOffset === 0 ? '' : `${ev.dayName} \u00b7 `;
      return `
        <div class="sched-item ${ev.isNow ? 'is-now' : ''}">
          <div class="sched-cue-icon" aria-hidden="true">${esc(ev.icon || '\ud83d\udcc5')}</div>
          <div class="sched-body">
            <div class="sched-top-line">
              <span class="sched-time">${esc(prefix + (ev.displayTime || ev.start))}</span>
              <span class="sched-badge ${ev.isNow ? 'now' : ''}">${ev.isNow ? 'LIVE NOW' : esc(ev.cue || 'UP NEXT')}</span>
            </div>
            <div class="sched-title">${esc(ev.title)}</div>
          </div>
        </div>
      `;
    }).join('');

    const realtyBlocks = upcomingFromPool(scheduleData.oilgateRealty?.blocks || [], dow, mins, 2);
    const queueItems = (scheduleData.oilgateRealty?.queue || []).slice(0, Math.max(2, 4 - realtyBlocks.length));
    const blockHtml = realtyBlocks.map((b) => {
      const prefix = b.dayOffset === 0 ? '' : `${b.dayName} \u00b7 `;
      return `
        <div class="sched-item ${b.isNow ? 'is-now' : ''}">
          <div class="sched-body">
            <div class="sched-top-line">
              <span class="sched-time">${esc(prefix + (b.displayTime || b.start))}</span>
              <span class="sched-badge ${b.isNow ? 'now' : ''}">${b.isNow ? 'ACTIVE BLOCK' : esc(b.owner || 'SCHEDULED')}</span>
            </div>
            <div class="sched-title">${esc(b.title)}</div>
          </div>
        </div>
      `;
    });
    const queueHtml = queueItems.map((q) => `
      <div class="sched-item is-queue">
        <div class="sched-body">
          <div class="sched-top-line">
            <span class="sched-time">QUEUE</span>
            <span class="sched-badge">${esc(q.tag || 'REALTY')}</span>
          </div>
          <div class="sched-title">${esc(q.title)}</div>
        </div>
      </div>
    `);
    $('realtySchedList').innerHTML = [...blockHtml, ...queueHtml].slice(0, 4).join('');
  }

  async function loadSchedule() {
    const url = (hooks.scheduleUrl || 'data/schedule.json') + '?t=' + Date.now();
    try { scheduleData = await (await fetch(url)).json(); renderSchedule(); } catch {}
  }

  function weatherLabel(code) {
    if (code === 0) return 'Clear Sky';
    if ([1, 2, 3].includes(code)) return 'Partly Cloudy';
    if ([45, 48].includes(code)) return 'Foggy';
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return 'Rain';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
    if ([95, 96, 99].includes(code)) return 'Thunderstorm';
    return 'Fair';
  }

  async function fetchCityWeather(lat, lon, tz) {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=${encodeURIComponent(tz)}`;
    const d = await (await fetch(u)).json();
    const cur = d.current || {};
    return {
      temp: Number.isFinite(cur.temperature_2m) ? `${Math.round(cur.temperature_2m)}\u00b0F` : '--\u00b0F',
      detail: `${weatherLabel(cur.weather_code)} \u00b7 Feels ${Math.round(cur.apparent_temperature ?? cur.temperature_2m ?? 0)}\u00b0F \u00b7 Wind ${Math.round(cur.wind_speed_10m ?? 0)} mph`
    };
  }

  async function loadWeather() {
    try {
      const [chandler, akron] = await Promise.all([
        fetchCityWeather(33.3210, -111.9475, 'America/Phoenix'),
        fetchCityWeather(41.0912, -81.5318, 'America/New_York')
      ]);
      $('tempChandler').textContent = chandler.temp;
      $('tempAkron').textContent = akron.temp;
      $('labTempChandler').textContent = chandler.temp;
      $('labTempAkron').textContent = akron.temp;
      $('labDetailChandler').textContent = chandler.detail;
      $('labDetailAkron').textContent = akron.detail;
    } catch {}
  }

  function renderUsage() {
    $('usageStripItems').innerHTML = BIG_FOUR.map((m) => {
      const rawPct = usageState[m.key];
      const pctNum = Number.isFinite(Number(rawPct)) ? Math.max(0, Math.min(100, Math.round(Number(rawPct)))) : null;
      const pctLabel = pctNum !== null ? `${pctNum}%` : '--%';
      const fillWidth = pctNum !== null ? `${pctNum}%` : '100%';
      const fillOpacity = pctNum !== null ? '1' : '0.28';
      return `
        <div class="usage-pill" style="--accent-bar:${m.color}">
          <span class="usage-rank">#${m.rank}</span>
          <img src="${m.logo}" alt="${esc(m.name)}" class="usage-logo ${m.invert ? 'invert-white' : ''}" />
          <span class="usage-name">${esc(m.name)}</span>
          <div class="usage-track"><div class="usage-fill" style="width:${fillWidth};opacity:${fillOpacity}"></div></div>
          <span class="usage-pct">${pctLabel}</span>
        </div>
      `;
    }).join('');

    $('bigFourGrid').innerHTML = BIG_FOUR.map((m) => {
      const rawPct = usageState[m.key];
      const pctNum = Number.isFinite(Number(rawPct)) ? Math.max(0, Math.min(100, Math.round(Number(rawPct)))) : null;
      const pctLabel = pctNum !== null ? `${pctNum}%` : '--%';
      const fillWidth = pctNum !== null ? `${pctNum}%` : '100%';
      const fillOpacity = pctNum !== null ? '1' : '0.25';
      return `
        <div class="glass-card big-usage-card" style="--accent-bar:${m.color}">
          <div>
            <div class="big-usage-top">
              <span class="rank-medal">RANK #${m.rank}</span>
              <img src="${m.logo}" alt="${esc(m.name)}" class="big-usage-logo ${m.invert ? 'invert-white' : ''}" />
            </div>
            <div class="big-usage-title">${esc(m.name)}</div>
            <div class="big-usage-role">${esc(m.role)}</div>
          </div>
          <div class="big-meter-box">
            <div class="big-meter-row">
              <span class="card-bar-meta">${esc(m.windowLabel)}</span>
              <span class="big-meter-pct">${pctLabel}</span>
            </div>
            <div class="big-meter-bar"><div class="big-meter-fill" style="width:${fillWidth};opacity:${fillOpacity}"></div></div>
          </div>
        </div>
      `;
    }).join('');
  }
  async function loadLiveHooks() {
    if (hooks.usageUrl) {
      try { usageState = (await (await fetch(hooks.usageUrl)).json()) || {}; } catch {}
    }
    renderUsage();

    if (hooks.homeUrl) {
      try {
        const h = await (await fetch(hooks.homeUrl)).json();
        const bat = h?.tesla?.battery ? (String(h.tesla.battery).includes('%') ? String(h.tesla.battery) : `${h.tesla.battery}%`) : '--%';
        $('topTeslaPct').textContent = bat;
        $('labTeslaPct').textContent = bat;
        $('teslaStatusBadge').textContent = 'ONLINE';
        if (h?.tesla?.status || h?.tesla?.location) {
          $('labTeslaSub').textContent = [h.tesla.status, h.tesla.range ? `Range ${h.tesla.range}` : '', h.tesla.location].filter(Boolean).join(' \u00b7 ');
        }
        return;
      } catch {}
    }
    $('topTeslaPct').textContent = '--%';
    $('labTeslaPct').textContent = '--%';
  }

  function renderApps() {
    $('overviewDock').innerHTML = APPS.map((a) => `
      <button class="dock-square focusable" data-row="3" data-app="${a.id}" aria-label="${esc(a.name)}" title="${esc(a.name)}" style="--accent:${a.accent}">
        <img src="${a.logo}" alt="${esc(a.name)}" class="dock-logo ${a.cls || ''} ${a.invert ? 'invert-white' : ''}" />
      </button>
    `).join('');

    $('appsFullGrid').innerHTML = APPS.map((a, idx) => `
      <button class="app-showcase-tile focusable" data-row="${idx < 5 ? 2 : 3}" data-app="${a.id}" style="--accent:${a.accent}">
        <img src="${a.logo}" alt="${esc(a.name)}" class="app-showcase-logo ${a.invert ? 'invert-white' : ''}" />
        <span class="app-showcase-meta">${esc(a.name)}</span>
      </button>
    `).join('');

    document.querySelectorAll('[data-app]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const app = APPS.find((x) => x.id === btn.dataset.app);
        if (app) launchTarget(app.appId, app.url, app.name);
      });
    });
  }

  function renderQuad(data) {
    const g1 = data.teams?.[0];
    const g2 = data.teams?.[1];
    const f1 = data.fights?.[0];
    const a1 = data.aiNews?.[0];

    const gameTile = (g, idx) => {
      if (!g) return `<div class="quad-tile"><div class="quad-head"><span class="quad-kicker">GAME ${idx}</span></div><div class="quad-title">No scheduled game</div></div>`;
      const cd = countdown(g.ts, g.state);
      const w = resolveWatch(g);
      return `
        <button class="quad-tile focusable" data-row="2" data-launch-app="${esc(w.appId)}" data-launch-url="${esc(w.webUrl)}" data-launch-label="${esc(g.team)}">
          <div class="quad-head">
            <span class="quad-kicker">${esc(g.sport)} \u00b7 ${esc(g.team)}</span>
            <span class="quad-pill ${cd.live ? 'live' : ''}">${esc(cd.text)}</span>
          </div>
          <div class="quad-matchup">
            <span class="quad-team">${g.selfLogo ? `<img src="${esc(g.selfLogo)}" alt="${esc(g.selfAbbr)}" />` : ''}${esc(g.selfAbbr)}</span>
            <span class="quad-vs">${g.homeAway === 'away' ? '@' : 'VS'}</span>
            <span class="quad-team">${g.oppLogo ? `<img src="${esc(g.oppLogo)}" alt="${esc(g.oppAbbr)}" />` : ''}${esc(g.oppAbbr)}</span>
          </div>
          <div class="quad-foot">
            <span>${esc(g.liveScore || formatAz(g.date))}</span>
            <span class="quad-cta">${esc(w.appLabel)} &rarr;</span>
          </div>
        </button>
      `;
    };

    const fightTile = () => {
      if (!f1) return `<div class="quad-tile"><div class="quad-head"><span class="quad-kicker">NEXT FIGHT</span></div><div class="quad-title">Checking fight schedule</div></div>`;
      const cd = countdown(f1.ts, 'pre');
      const w = resolveWatch(f1);
      const pl = promoLogo(f1.promotion);
      return `
        <button class="quad-tile focusable" data-row="2" data-launch-app="${esc(w.appId)}" data-launch-url="${esc(w.webUrl)}" data-launch-label="${esc(f1.title)}">
          <div class="quad-head">
            <span class="quad-kicker">NEXT FIGHT \u00b7 ${esc(f1.promotion)}</span>
            <span class="quad-pill">${esc(cd.text)}</span>
          </div>
          <div class="quad-fight-mid">
            <img src="${pl.src}" alt="${esc(pl.alt)}" class="quad-promo-logo" />
            <div class="quad-title">${esc(f1.title)}</div>
          </div>
          <div class="quad-foot">
            <span>${esc(formatAz(f1.date))}</span>
            <span class="quad-cta">${esc(w.appLabel)} &rarr;</span>
          </div>
        </button>
      `;
    };

    const aiTile = () => {
      if (!a1) return `<div class="quad-tile"><div class="quad-head"><span class="quad-kicker">THE RUNDOWN AI</span></div><div class="quad-title">Loading AI news</div></div>`;
      return `
        <button class="quad-tile focusable" data-row="2" data-launch-app="com.webos.app.browser" data-launch-url="${esc(a1.url)}" data-launch-label="The Rundown AI">
          <div class="quad-head">
            <span class="quad-kicker">TOP RUNDOWN AI</span>
            <span class="quad-pill">${esc(formatShortDate(a1.publishedAt))}</span>
          </div>
          <div class="quad-ai-mid">
            <img src="${esc(a1.image || 'assets/c44-glass-hero.webp')}" alt="" class="quad-ai-thumb" onerror="this.src='assets/c44-glass-hero.webp'" />
            <div class="quad-title">${esc(a1.title)}</div>
          </div>
          <div class="quad-foot">
            <span>The Rundown AI</span>
            <span class="quad-cta">Read Story &rarr;</span>
          </div>
        </button>
      `;
    };

    $('overviewQuad').innerHTML = gameTile(g1, 1) + gameTile(g2, 2) + fightTile() + aiTile();
    wireLaunchButtons($('overviewQuad'));
  }
  function renderOverviewBottomPair(data) {
    const fleetMap = new Map((data.fleet || []).map((f) => [f.id, f]));
    const topThreeFleet = ['gemini-cli', 'claude-code', 'opencode']
      .map((id) => fleetMap.get(id))
      .filter(Boolean);

    $('overviewFleetRows').innerHTML = topThreeFleet.map((agent) => `
      <button class="pair-row focusable" data-row="5" data-launch-app="com.webos.app.browser" data-launch-url="${esc(agent.url)}" data-launch-label="${esc(agent.name)}">
        <div class="pair-logo-box"><img src="${esc(agent.logo)}" alt="${esc(agent.name)}" /></div>
        <div class="pair-body">
          <div class="pair-title-line">
            <span class="pair-name">${esc(agent.name)}</span>
            <span class="ver-tag">${esc(agent.version)}</span>
          </div>
          <div class="pair-summary">${esc(agent.summary)}</div>
        </div>
        <div class="pair-right">
          <span>${esc(formatShortDate(agent.publishedAt))}</span>
          <span class="pair-watch">Notes &rarr;</span>
        </div>
      </button>
    `).join('');

    const allFights = data.fights || [];
    const officialLogoFights = allFights.filter((f) => /^(UFC|BKFC|BKB|LFA)$/i.test(String(f.promotion || '').trim()));
    const radarFights = (officialLogoFights.length >= 3 ? officialLogoFights : [...officialLogoFights, ...allFights.filter((f) => !officialLogoFights.includes(f))]).slice(0, 3);

    $('overviewFightRows').innerHTML = radarFights.map((f) => {
      const pl = promoLogo(f.promotion);
      const cd = countdown(f.ts, 'pre');
      const w = resolveWatch(f);
      return `
        <button class="pair-row focusable" data-row="5" data-launch-app="${esc(w.appId)}" data-launch-url="${esc(w.webUrl)}" data-launch-label="${esc(f.title)}">
          <div class="pair-logo-box"><img src="${pl.src}" alt="${esc(pl.alt)}" /></div>
          <div class="pair-body">
            <div class="pair-title-line">
              <span class="pair-name">${esc(f.title)}</span>
              <span class="ver-tag">${esc(cd.text)}</span>
            </div>
            <div class="pair-summary">${esc(formatAz(f.date))} &middot; ${esc(f.network)}</div>
          </div>
          <div class="pair-right">
            <span>${esc(f.promotion)}</span>
            <span class="pair-watch">${esc(w.appLabel)} &rarr;</span>
          </div>
        </button>
      `;
    }).join('');

    wireLaunchButtons($('overviewFleetRows'));
    wireLaunchButtons($('overviewFightRows'));
  }

  function renderSportsTab(data) {
    const teams = (data.teams || []).filter((t) => t.sport !== 'NCAAB').slice(0, 6);
    $('sportsTeamsGrid').innerHTML = teams.map((g, i) => {
      const cd = countdown(g.ts, g.state);
      const w = resolveWatch(g);
      return `
        <button class="sport-row-card focusable" data-row="${i + 2}" data-launch-app="${esc(w.appId)}" data-launch-url="${esc(w.webUrl)}" data-launch-label="${esc(g.team)}">
          <div class="sport-logos-pair">
            ${g.selfLogo ? `<img src="${esc(g.selfLogo)}" alt="${esc(g.selfAbbr)}" />` : ''}
            <span class="sport-vs">${g.homeAway === 'away' ? '@' : 'VS'}</span>
            ${g.oppLogo ? `<img src="${esc(g.oppLogo)}" alt="${esc(g.oppAbbr)}" />` : ''}
          </div>
          <div class="pair-body">
            <div class="pair-title-line">
              <span class="pair-name">${esc(g.liveScore || g.fullTitle || `${g.team} ${g.title}`)}</span>
              <span class="ver-tag">${esc(g.sport)}</span>
            </div>
            <div class="pair-summary">${esc(formatAz(g.date))} &middot; ${esc(g.network)}</div>
          </div>
          <div class="pair-right">
            <span>${esc(cd.text)}</span>
            <span class="pair-watch">${esc(w.appLabel)} &rarr;</span>
          </div>
        </button>
      `;
    }).join('');

    $('sportsFightsGrid').innerHTML = (data.fights || []).slice(0, 6).map((f, i) => {
      const pl = promoLogo(f.promotion);
      const cd = countdown(f.ts, 'pre');
      const w = resolveWatch(f);
      return `
        <button class="sport-row-card focusable" data-row="${i + 2}" data-launch-app="${esc(w.appId)}" data-launch-url="${esc(w.webUrl)}" data-launch-label="${esc(f.title)}">
          <div class="pair-logo-box"><img src="${pl.src}" alt="${esc(pl.alt)}" /></div>
          <div class="pair-body">
            <div class="pair-title-line">
              <span class="pair-name">${esc(f.title)}</span>
              <span class="ver-tag">${esc(f.promotion)}</span>
            </div>
            <div class="pair-summary">${esc(formatAz(f.date))} &middot; ${esc(f.network)}</div>
          </div>
          <div class="pair-right">
            <span>${esc(cd.text)}</span>
            <span class="pair-watch">${esc(w.appLabel)} &rarr;</span>
          </div>
        </button>
      `;
    }).join('');

    wireLaunchButtons($('sportsTeamsGrid'));
    wireLaunchButtons($('sportsFightsGrid'));
  }
  function renderAiUpdatesTab(data) {
    $('fleetEightGrid').innerHTML = (data.fleet || []).slice(0, 8).map((agent, idx) => {
      const inv = agent.id === 'codex-cli';
      return `
        <button class="fleet-card focusable" data-row="${Math.floor(idx / 2) + 2}" data-launch-app="com.webos.app.browser" data-launch-url="${esc(agent.url)}" data-launch-label="${esc(agent.name)}">
          <div class="fleet-card-head">
            <div class="fleet-brand">
              <img src="${esc(agent.logo)}" alt="${esc(agent.name)}" class="${inv ? 'invert-white' : ''}" />
              <span class="fleet-brand-name">${esc(agent.name)}</span>
            </div>
            <span class="ver-tag">${esc(agent.version)}</span>
          </div>
          <div class="fleet-desc">${esc(agent.summary)}</div>
          <div class="fleet-foot">
            <span>${esc(formatShortDate(agent.publishedAt))}</span>
            <span class="pair-watch">Release Notes &rarr;</span>
          </div>
        </button>
      `;
    }).join('');

    $('rundownFullList').innerHTML = (data.aiNews || []).slice(0, 4).map((item, idx) => `
      <button class="rundown-row focusable" data-row="${idx + 2}" data-launch-app="com.webos.app.browser" data-launch-url="${esc(item.url)}" data-launch-label="The Rundown AI">
        <img src="${esc(item.image || 'assets/c44-glass-hero.webp')}" alt="" onerror="this.src='assets/c44-glass-hero.webp'" />
        <div class="pair-body">
          <div class="pair-name">${esc(item.title)}</div>
          <div class="pair-summary">${esc(item.summary)}</div>
        </div>
      </button>
    `).join('');

    wireLaunchButtons($('fleetEightGrid'));
    wireLaunchButtons($('rundownFullList'));
  }

  function wireLaunchButtons(root) {
    if (!root) return;
    root.querySelectorAll('[data-launch-url], [data-launch-app]').forEach((btn) => {
      btn.onclick = () => launchTarget(btn.dataset.launchApp, btn.dataset.launchUrl || null, btn.dataset.launchLabel || 'Channel44');
    });
  }

  async function loadFeeds() {
    try {
      const data = await (await fetch('data/feeds.json?t=' + Date.now())).json();
      feedsData = data;
      renderQuad(data);
      renderOverviewBottomPair(data);
      renderSportsTab(data);
      renderAiUpdatesTab(data);
      if (data.updatedAt && $('sportsUpdatedMeta')) $('sportsUpdatedMeta').textContent = 'SYNCED \u00b7 ' + formatShortDate(data.updatedAt);
    } catch {
      toast('Showing cached Channel44 stage');
    }
  }

  document.querySelectorAll('.seg-tab').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
  document.querySelectorAll('[data-goto-tab]').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.gotoTab)));

  $('btnFullscreen').addEventListener('click', toggleFullscreen);
  $('btnTeslaTop').addEventListener('click', () => switchTab('homelab'));
  $('btnHdmiStrip').addEventListener('click', () => launchTarget('com.webos.app.hdmi1', null, 'Fire TV \u00b7 Downloader (HDMI 1)'));
  $('btnLabHdmi1').addEventListener('click', () => launchTarget('com.webos.app.hdmi1', null, 'Fire TV \u00b7 Downloader (HDMI 1)'));
  $('btnRefreshNow').addEventListener('click', () => {
    loadFeeds(); loadWeather(); loadSchedule(); loadLiveHooks();
    toast('Refreshed live Channel44 feeds & schedule');
  });

  $('inputHomeUrl').value = hooks.homeUrl || '';
  $('inputUsageUrl').value = hooks.usageUrl || '';
  $('inputScheduleUrl').value = hooks.scheduleUrl || '';

  $('hooksForm').addEventListener('submit', (e) => {
    e.preventDefault();
    hooks = {
      homeUrl: $('inputHomeUrl').value.trim(),
      usageUrl: $('inputUsageUrl').value.trim(),
      scheduleUrl: $('inputScheduleUrl').value.trim()
    };
    localStorage.setItem(STORE_KEY, JSON.stringify(hooks));
    loadLiveHooks(); loadSchedule();
    toast('Saved Home Lab live URL hooks');
  });

  document.addEventListener('keydown', (e) => {
    const tag = (document.activeElement?.tagName || '').toUpperCase();
    const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

    if (!inInput && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); toggleFullscreen(); return; }
    if (!inInput && /^[1-6]$/.test(e.key)) { switchTab(TABS[Number(e.key) - 1]); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || inInput) return;

    const visibleFocusables = [...document.querySelectorAll('.focusable')].filter((el) => el.offsetParent !== null);
    if (!visibleFocusables.length) return;

    const active = document.activeElement;
    if (!active || !visibleFocusables.includes(active)) { e.preventDefault(); visibleFocusables[0].focus(); return; }

    e.preventDefault();
    const r0 = active.getBoundingClientRect();
    const cx0 = r0.left + r0.width / 2;
    const cy0 = r0.top + r0.height / 2;

    let best = null;
    for (const el of visibleFocusables) {
      if (el === active) continue;
      const r = el.getBoundingClientRect();
      const dx = (r.left + r.width / 2) - cx0;
      const dy = (r.top + r.height / 2) - cy0;
      if (e.key === 'ArrowRight' && dx <= 8) continue;
      if (e.key === 'ArrowLeft' && dx >= -8) continue;
      if (e.key === 'ArrowDown' && dy <= 8) continue;
      if (e.key === 'ArrowUp' && dy >= -8) continue;
      const primary = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? Math.abs(dx) : Math.abs(dy);
      const ortho = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? Math.abs(dy) * 2.4 : Math.abs(dx) * 0.65;
      const score = primary + ortho;
      if (!best || score < best.score) best = { el, score };
    }
    if (best) best.el.focus();
  });

  renderApps();
  renderUsage();
  tickClocks();
  setInterval(tickClocks, 15000);
  loadSchedule();
  loadWeather();
  setInterval(loadWeather, 10 * 60 * 1000);
  loadLiveHooks();
  loadFeeds();
  setInterval(loadFeeds, 15 * 60 * 1000);
})();