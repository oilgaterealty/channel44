(function () {
  var STORE_KEY = 'channel44_v35_hooks';
  var DEFAULT_BIA_URL = 'https://www.brrrrinvestacademy.com/library';
  var TV_BRIDGE_BASE = 'https://cronus44.tail5dfbca.ts.net/c44-tv';

  function loadSettings() {
    try {
      var p = JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
      return {
        biaUrl: p.biaUrl || DEFAULT_BIA_URL,
        scheduleUrl: p.scheduleUrl || '',
        homeUrl: p.homeUrl || '',
        usageUrl: p.usageUrl || ''
      };
    } catch (e) {
      return { biaUrl: DEFAULT_BIA_URL, scheduleUrl: '', homeUrl: '', usageUrl: '' };
    }
  }
  var settings = loadSettings();
  var usageState = {};
  var azWeather = '--\u00b0F';
  var ohWeather = '--\u00b0F';

  // Model Lab Ranked Order: Gemini -> Claude -> Codex -> Grokbot
  var BIG4 = [
    { key: 'gemini', name: 'Gemini', logo: 'assets/logos/googlegemini.svg', note: 'Google Gemini Advanced & CLI quota remaining' },
    { key: 'claude', name: 'Claude', logo: 'assets/logos/claude.svg', note: 'Anthropic Claude & Claude Code quota remaining' },
    { key: 'codex', name: 'Codex', logo: 'assets/logos/openai.svg', note: 'OpenAI Codex CLI & ChatGPT quota remaining' },
    { key: 'grokbot', name: 'Grokbot', logo: 'assets/logos/x.svg', note: 'xAI Grok & Grokbot quota remaining' }
  ];

  var APPS = [
    { id: 'netflix', name: 'Netflix', logo: 'assets/logos/netflix-wordmark.svg', inv: false, accent: 'rgba(229,9,20,0.48)', appId: 'netflix', url: 'https://www.netflix.com/' },
    { id: 'disney', name: 'Disney+', logo: 'assets/logos/disneyplus.svg', inv: true, accent: 'rgba(28,116,255,0.48)', appId: 'com.disney.disneyplus-prod', url: 'https://www.disneyplus.com/' },
    { id: 'max', name: 'HBO Max', logo: 'assets/logos/max.svg', inv: true, accent: 'rgba(130,80,255,0.48)', appId: 'com.wbd.stream', url: 'https://www.max.com/' },
    { id: 'prime', name: 'Prime Video', logo: 'assets/logos/primevideo.svg', inv: true, accent: 'rgba(0,168,225,0.48)', appId: 'amazon', url: 'https://www.amazon.com/gp/video/storefront' },
    { id: 'youtube', name: 'YouTube', logo: 'assets/logos/youtube.svg', inv: false, accent: 'rgba(255,0,0,0.45)', appId: 'youtube.leanback.v4', url: 'https://www.youtube.com/tv' },
    { id: 'spotify', name: 'Spotify', logo: 'assets/logos/spotify.svg', inv: false, accent: 'rgba(30,215,96,0.45)', appId: 'com.webos.app.browser', url: 'https://open.spotify.com/' },
    { id: 'bia', name: 'BIA Academy', logo: 'assets/logos/bia.png', inv: false, accent: 'rgba(245,191,79,0.52)', appId: 'com.webos.app.browser', isBia: true, url: DEFAULT_BIA_URL },
    { id: 'lg', name: 'LG Channels', logo: 'assets/logos/lg.svg', inv: false, accent: 'rgba(165,0,52,0.48)', appId: 'com.webos.app.lgchannels', url: 'https://www.lgchannels.com/' },
    { id: 'chrome', name: 'Web Browser', logo: 'assets/logos/chrome.svg', inv: false, accent: 'rgba(140,180,255,0.38)', appId: 'com.webos.app.browser', url: 'https://www.google.com/' },
    { id: 'downloader', name: 'Downloader \u00b7 Fire TV (HDMI 1)', logo: 'assets/logos/downloader.svg', inv: false, accent: 'rgba(255,115,0,0.55)', appId: 'com.webos.app.hdmi1', inputId: 'HDMI_1', url: '#hdmi1', badge: 'HDMI 1' }
  ];

  var FEEDS = { teams: [], fights: [], aiNews: [], fleet: [] };
  var SCHEDULE = null;

  function $(id) { return document.getElementById(id); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function orVal(v, fb) { return v !== undefined && v !== null ? v : fb; }
  function esc(s) {
    var str = String(orVal(s, ''));
    var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return str.replace(/[&<>"']/g, function (c) { return map[c]; });
  }
  function fixLogoPath(src) {
    var s = String(orVal(src, ''));
    if (!s) return 'assets/logos/anthropic.svg';
    if (s.indexOf('kiro.ico') !== -1) return 'assets/logos/kiro.png';
    if (s.indexOf('http') === 0 || s.indexOf('assets/') === 0) return s;
    return 'assets/logos/' + s;
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3000);
  }

  function fetchWithTimeout(url, opts, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, ms || 1800);
      fetch(url, opts || {}).then(function (r) {
        if (!done) { done = true; clearTimeout(timer); resolve(r); }
      }, function (err) {
        if (!done) { done = true; clearTimeout(timer); reject(err); }
      });
    });
  }

  function launchNativeOrUrl(appId, inputId, webUrl, label, ev) {
    var isNative = (appId && appId !== 'com.webos.app.browser') || Boolean(inputId);
    if (!isNative) return;
    if (ev) ev.preventDefault();

    if (window.webOS && window.webOS.service && appId && appId !== 'com.webos.app.browser') {
      toast('Launching ' + label + '...');
      window.webOS.service.request('luna://com.webos.applicationManager', {
        method: 'launch', parameters: { id: appId },
        onFailure: function () { if (webUrl && webUrl.indexOf('http') === 0) window.location.href = webUrl; }
      });
      return;
    }

    toast(inputId ? ('Switching LG TV to ' + label + '...') : ('Launching ' + label + ' on LG TV...'));
    fetchWithTimeout(TV_BRIDGE_BASE + '/launch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appId: appId || '', inputId: inputId || '', label: label || '' })
    }, 1800).then(function (r) { return r.json(); }).then(function (j) {
      if (j && j.ok) toast('Opened ' + label + ' on LG TV');
      else if (webUrl && webUrl.indexOf('http') === 0) window.location.href = webUrl;
    }).catch(function () {
      if (webUrl && webUrl.indexOf('http') === 0) window.location.href = webUrl;
      else toast('TV Bridge offline — select HDMI 1 on TV remote');
    });
  }

  function switchTab(name) {
    qsa('.tab-item').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === name); });
    qsa('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
  }

  qsa('.tab-item').forEach(function (b) {
    b.addEventListener('click', function () { switchTab(b.getAttribute('data-tab')); });
  });
  $('brandHome').addEventListener('click', function () { switchTab('overview'); });
  $('topLabBtn').addEventListener('click', function () { switchTab('homelab'); });
  $('topFireLink').addEventListener('click', function (ev) {
    launchNativeOrUrl('com.webos.app.hdmi1', 'HDMI_1', null, 'Fire TV (HDMI 1)', ev);
  });

  function toggleFs() {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(function () {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(function () {});
    }
  }
  $('btnFullscreen').addEventListener('click', toggleFs);
  document.addEventListener('fullscreenchange', function () {
    $('btnFullscreen').innerHTML = document.fullscreenElement ? '&#x2715; Exit Full' : '&#x26F6; Fullscreen';
  });

  function resolveWatch(net, fallbackUrl) {
    var n = String(orVal(net, '')).toLowerCase();
    if (n.indexOf('cbs') !== -1 || n.indexOf('paramount') !== -1) return { appId: 'com.webos.app.browser', label: 'Paramount+ / CBS', url: 'https://www.paramountplus.com/live-tv/' };
    if (n.indexOf('fox') !== -1 || n.indexOf('fs1') !== -1 || n.indexOf('btn') !== -1) return { appId: 'com.webos.app.browser', label: 'FOX Sports', url: 'https://www.foxsports.com/live' };
    if (n.indexOf('nbc') !== -1 || n.indexOf('peacock') !== -1) return { appId: 'com.webos.app.browser', label: 'Peacock / NBC', url: 'https://www.peacocktv.com/sports' };
    if (n.indexOf('espn') !== -1 || n.indexOf('abc') !== -1 || n.indexOf('disney') !== -1) return { appId: 'com.disney.disneyplus-prod', label: 'ESPN / Disney+', url: 'https://www.espn.com/watch/' };
    if (n.indexOf('prime') !== -1 || n.indexOf('amazon') !== -1) return { appId: 'amazon', label: 'Prime Video', url: 'https://www.amazon.com/gp/video/storefront' };
    if (n.indexOf('max') !== -1 || n.indexOf('tnt') !== -1 || n.indexOf('tbs') !== -1) return { appId: 'com.wbd.stream', label: 'Max', url: 'https://www.max.com/' };
    if (n.indexOf('dazn') !== -1) return { appId: 'com.webos.app.browser', label: 'DAZN', url: 'https://www.dazn.com/' };
    if (n.indexOf('fight pass') !== -1 || n.indexOf('vice') !== -1) return { appId: 'com.webos.app.browser', label: 'UFC Fight Pass', url: 'https://ufcfightpass.com/' };
    if (n.indexOf('triller') !== -1 || n.indexOf('bally') !== -1) return { appId: 'com.webos.app.browser', label: 'TrillerTV', url: 'https://www.trillertv.com/' };
    if (n.indexOf('nba') !== -1 || n.indexOf('league pass') !== -1) return { appId: 'com.webos.app.browser', label: 'NBA Watch', url: 'https://www.nba.com/watch' };
    return { appId: 'com.webos.app.browser', label: (net && net !== 'TBD') ? net : 'ESPN', url: fallbackUrl || 'https://www.espn.com/' };
  }

  function promoLogo(promo, cls) {
    var p = String(orVal(promo, '')).toUpperCase();
    if (p.indexOf('UFC') !== -1) return '<img src="assets/logos/ufc.svg" alt="UFC" class="' + cls + '" />';
    if (p.indexOf('BKFC') !== -1) return '<img src="assets/logos/bkfc.png" alt="BKFC" class="' + cls + '" />';
    if (p.indexOf('BKB') !== -1) return '<img src="assets/logos/bkb.svg" alt="BKB" class="' + cls + '" />';
    if (p.indexOf('LFA') !== -1) return '<img src="assets/logos/lfa.png" alt="LFA" class="' + cls + '" />';
    if (p.indexOf('BOXING') !== -1) return '<img src="assets/logos/dazn.svg" alt="Boxing" class="' + cls + '" />';
    return '<span style="font-weight:900;color:#ffd97d">' + esc(p) + '</span>';
  }

  function formatAz(iso) {
    if (!iso) return 'Latest';
    try {
      return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ';
    } catch (e) { return 'Latest'; }
  }
  function shortDate(iso) {
    if (!iso) return 'Live';
    try {
      return new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Phoenix', month: 'short', day: 'numeric' });
    } catch (e) { return 'Live'; }
  }
  function countdown(ts, state) {
    if (state === 'in') return { text: 'LIVE NOW', live: true };
    var diff = ts - Date.now();
    if (isNaN(diff) || diff <= 0) return { text: 'LIVE NOW', live: true };
    var hrs = Math.floor(diff / 3600000); var days = Math.floor(hrs / 24);
    if (days >= 1) return { text: 'IN ' + days + 'D ' + (hrs % 24) + 'H', live: false };
    var mins = Math.floor((diff % 3600000) / 60000);
    return { text: hrs > 0 ? ('IN ' + hrs + 'H ' + mins + 'M') : ('IN ' + mins + 'M'), live: false };
  }

  function getAzParts() {
    var now = new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Phoenix', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
      var map = {};
      for (var i = 0; i < parts.length; i++) map[parts[i].type] = parts[i].value;
      var dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
      var hh = Number(map.hour === '24' ? 0 : map.hour);
      var mm = Number(map.minute);
      return { dow: dowMap[map.weekday] !== undefined ? dowMap[map.weekday] : now.getDay(), mins: hh * 60 + mm };
    } catch (e) {
      return { dow: now.getDay(), mins: now.getHours() * 60 + now.getMinutes() };
    }
  }
  function parseHm(hm) {
    var sp = String(orVal(hm, '00:00')).split(':');
    return (Number(sp[0]) || 0) * 60 + (Number(sp[1]) || 0);
  }
  function upcomingFromPool(events, dow, nowMins, maxCount) {
    var dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var out = [];
    for (var offset = 0; offset <= 3 && out.length < maxCount; offset++) {
      var td = (dow + offset) % 7;
      var dayItems = (events || []).filter(function (e) { return Array.isArray(e.days) && e.days.indexOf(td) !== -1; })
        .map(function (e) { return { title: e.title, start: e.start, end: e.end, displayTime: e.displayTime, icon: e.icon, startM: parseHm(e.start), endM: parseHm(e.end), offset: offset, dayName: dayNames[td] }; })
        .sort(function (a, b) { return a.startM - b.startM; });
      for (var j = 0; j < dayItems.length && out.length < maxCount; j++) {
        var it = dayItems[j];
        if (offset === 0 && it.endM <= nowMins) continue;
        it.isNow = (offset === 0 && it.startM <= nowMins && nowMins < it.endM);
        out.push(it);
      }
    }
    return out;
  }

  function renderSchedule() {
    var az = getAzParts();
    var isTueThu = (az.dow === 2 || az.dow === 4);
    var inWin = (az.dow >= 1 && az.dow <= 5) && (isTueThu ? (az.mins >= 495 && az.mins <= 950) : (az.mins >= 480 && az.mins <= 970));
    $('schedStatusBadge').textContent = inWin ? 'WORK BLOCK ACTIVE' : 'NEXT UP QUEUED';

    var homeRows = [];
    var realtyRows = [];

    if (SCHEDULE && SCHEDULE.homeAndKids && Array.isArray(SCHEDULE.homeAndKids.events)) {
      var upH = upcomingFromPool(SCHEDULE.homeAndKids.events, az.dow, az.mins, 5);
      homeRows = upH.map(function (ev, idx) {
        var tLabel = (ev.offset > 0 ? ev.dayName + ' ' : '') + String(ev.displayTime || ev.start || '').split('\u2013')[0].trim();
        return { time: (ev.icon ? ev.icon + ' ' : '') + tLabel, title: ev.title, cls: (ev.isNow || idx === 0) ? 'next-active' : '', badgeCls: '' };
      });
    } else if (SCHEDULE && Array.isArray(SCHEDULE.homeUpNext)) {
      homeRows = SCHEDULE.homeUpNext.slice(0, 5).map(function (it, idx) {
        return { time: (it.icon ? it.icon + ' ' : '') + (it.time || ''), title: it.title, cls: idx === 0 ? 'next-active' : '', badgeCls: '' };
      });
    }

    if (SCHEDULE && SCHEDULE.oilgateRealty && Array.isArray(SCHEDULE.oilgateRealty.blocks)) {
      var upB = upcomingFromPool(SCHEDULE.oilgateRealty.blocks, az.dow, az.mins, 3);
      for (var i = 0; i < upB.length; i++) {
        var b = upB[i];
        var slot = (b.offset > 0 ? b.dayName + ' ' : '') + String(b.displayTime || b.start || '').replace(' AM', '').replace(' PM', '');
        realtyRows.push({ time: slot, title: b.title, cls: (b.isNow || i === 0) ? 'next-active' : '', badgeCls: 'blue' });
      }
      var qPool = SCHEDULE.oilgateRealty.queue || [];
      for (var k = 0; k < qPool.length && realtyRows.length < 5; k++) {
        var q = qPool[k];
        realtyRows.push({ time: (q && q.tag) ? q.tag : 'QUEUE', title: typeof q === 'string' ? q : q.title, cls: '', badgeCls: 'queue-tag' });
      }
    }

    $('ovScheduleGrid').innerHTML =
      '<div class="sched-col">' +
        '<div class="sc-head"><span class="sc-title">Home &amp; Kids</span><span class="sc-sub">UP NEXT</span></div>' +
        '<div class="sc-list">' +
          homeRows.map(function (r) {
            return '<div class="sc-row ' + r.cls + '"><span class="sc-time ' + r.badgeCls + '">' + esc(r.time) + '</span><span class="sc-text" title="' + esc(r.title) + '">' + esc(r.title) + '</span></div>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="sched-col">' +
        '<div class="sc-head"><span class="sc-title">Oilgate Realty</span><span class="sc-sub">' + (isTueThu ? '8:15\u20133:50 T/TH' : '8:00\u20134:10 M/W/F') + '</span></div>' +
        '<div class="sc-list">' +
          realtyRows.map(function (r) {
            return '<div class="sc-row ' + r.cls + '"><span class="sc-time ' + r.badgeCls + '">' + esc(r.time) + '</span><span class="sc-text" title="' + esc(r.title) + '">' + esc(r.title) + '</span></div>';
          }).join('') +
        '</div>' +
      '</div>';
  }

  function tickClocks() {
    var now = new Date();
    try {
      $('azTime').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' });
      $('ohTime').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }) + ' ET';
    } catch (e) {}
    renderSchedule();
  }

  function loadWeather() {
    Promise.all([
      fetch('https://api.open-meteo.com/v1/forecast?latitude=33.3210&longitude=-111.9475&current=temperature_2m&temperature_unit=fahrenheit').then(function (r) { return r.json(); }),
      fetch('https://api.open-meteo.com/v1/forecast?latitude=41.0912&longitude=-81.5318&current=temperature_2m&temperature_unit=fahrenheit').then(function (r) { return r.json(); })
    ]).then(function (res) {
      if (res[0] && res[0].current && isFinite(res[0].current.temperature_2m)) { azWeather = Math.round(res[0].current.temperature_2m) + '\u00b0F'; $('azTemp').textContent = azWeather; }
      if (res[1] && res[1].current && isFinite(res[1].current.temperature_2m)) { ohWeather = Math.round(res[1].current.temperature_2m) + '\u00b0F'; $('ohTemp').textContent = ohWeather; }
      renderHomeLab();
    }).catch(function () {});
  }

  function renderUsage() {
    $('topUsageMeters').innerHTML = '<span class="usage-label-hd">Usage Left</span>' + BIG4.map(function (u) {
      var raw = usageState[u.key];
      var pct = (raw !== undefined && raw !== null && isFinite(Number(raw))) ? Math.max(0, Math.min(100, Math.round(Number(raw)))) : null;
      return '<button class="ai-meter focusable" data-jump="usage">' +
        '<img src="' + u.logo + '" alt="' + esc(u.name) + '" />' +
        '<span>' + esc(u.name) + '</span>' +
        '<span class="meter-bar"><span class="meter-fill" style="width:' + (pct !== null ? pct : 0) + '%"></span></span>' +
        '<span class="meter-val">' + (pct !== null ? pct + '%' : '--%') + '</span>' +
      '</button>';
    }).join('');

    $('usageGrid').innerHTML = BIG4.map(function (u) {
      var raw = usageState[u.key];
      var pct = (raw !== undefined && raw !== null && isFinite(Number(raw))) ? Math.max(0, Math.min(100, Math.round(Number(raw)))) : null;
      return '<div class="u-card">' +
        '<div class="cc-head"><div class="u-brand"><img src="' + u.logo + '" alt="" /><span class="cc-kicker">' + esc(u.name) + '</span></div><span class="cc-pill">' + (pct !== null ? 'LIVE' : 'HOOK READY') + '</span></div>' +
        '<div class="u-big">' + (pct !== null ? pct + '%' : '--%') + '</div>' +
        '<div class="u-track"><div class="u-fill" style="width:' + (pct !== null ? pct : 0) + '%"></div></div>' +
        '<div class="ri-sub">' + esc(u.note) + '</div>' +
      '</div>';
    }).join('');

    qsa('[data-jump="usage"]', $('topUsageMeters')).forEach(function (b) {
      b.addEventListener('click', function () { switchTab('usage'); });
    });
  }

  function wireNativeLinks(root) {
    qsa('[data-native-app], [data-native-input]', root).forEach(function (el) {
      el.addEventListener('click', function (ev) {
        launchNativeOrUrl(el.getAttribute('data-native-app'), el.getAttribute('data-native-input'), el.getAttribute('href'), el.getAttribute('data-label') || 'App', ev);
      });
    });
  }

  function renderApps() {
    var appHref = function (a) { return a.isBia ? (settings.biaUrl || DEFAULT_BIA_URL) : a.url; };
    $('ovDock').innerHTML = APPS.map(function (a) {
      return '<a class="dock-tile focusable" data-native-app="' + esc(a.appId || '') + '" data-native-input="' + esc(a.inputId || '') + '" data-label="' + esc(a.name) + '" href="' + esc(appHref(a)) + '" title="' + esc(a.name) + '" style="--accent:' + a.accent + '">' +
        '<img src="' + a.logo + '" alt="' + esc(a.name) + '" class="' + (a.inv ? 'inv' : '') + '" />' +
      '</a>';
    }).join('');

    $('appsFullGrid').innerHTML = APPS.map(function (a) {
      return '<a class="app-big focusable" data-native-app="' + esc(a.appId || '') + '" data-native-input="' + esc(a.inputId || '') + '" data-label="' + esc(a.name) + '" href="' + esc(appHref(a)) + '" title="' + esc(a.name) + '" style="--accent:' + a.accent + '">' +
        '<img src="' + a.logo + '" alt="' + esc(a.name) + '" class="' + (a.inv ? 'inv' : '') + '" />' +
        (a.badge ? '<span class="app-corner">' + esc(a.badge) + '</span>' : '') +
      '</a>';
    }).join('');

    wireNativeLinks($('ovDock'));
    wireNativeLinks($('appsFullGrid'));
  }

  function renderDataViews() {
    var teams = (FEEDS.teams || []).filter(function (t) { return t.sport !== 'NCAAB'; });
    var fights = FEEDS.fights || [];
    var aiNews = FEEDS.aiNews || [];
    var fleet = FEEDS.fleet || [];

    var g1 = teams[0]; var g2 = teams[1]; var f1 = fights[0]; var ai1 = aiNews[0];
    var w1 = g1 ? resolveWatch(g1.network, g1.url) : null;
    var w2 = g2 ? resolveWatch(g2.network, g2.url) : null;
    var wf = f1 ? resolveWatch(f1.network, f1.url) : null;
    var cd1 = g1 ? countdown(g1.ts, g1.state) : null;
    var cd2 = g2 ? countdown(g2.ts, g2.state) : null;
    var cdf = f1 ? countdown(f1.ts, 'pre') : null;

    function buildGameQuad(g, w, cd) {
      if (!g) return '';
      var selfNick = String(orVal(g.team, '')).split(' ').pop();
      var oppNick = orVal(g.oppName, g.oppAbbr);
      return '<a class="q-tile focusable" data-native-app="' + esc(w.appId) + '" data-label="' + esc(g.team) + '" href="' + esc(w.url) + '">' +
        '<div class="cc-head"><span class="cc-kicker">' + esc(g.sport) + ' &middot; ' + esc(g.team) + '</span><span class="cc-pill ' + (cd.live ? 'live' : '') + '">' + esc(cd.text) + '</span></div>' +
        '<div class="q-arena">' +
          '<div class="q-side">' + (g.selfLogo ? '<img src="' + esc(g.selfLogo) + '" alt="' + esc(g.selfAbbr) + '" />' : '') + '<div class="q-team-meta"><span class="q-abbr">' + esc(g.selfAbbr || g.badge) + '</span><span class="q-nick">' + esc(selfNick) + '</span></div></div>' +
          '<span class="q-vs-badge">' + (g.homeAway === 'away' ? '@' : 'VS') + '</span>' +
          '<div class="q-side">' + (g.oppLogo ? '<img src="' + esc(g.oppLogo) + '" alt="' + esc(g.oppAbbr) + '" />' : '') + '<div class="q-team-meta"><span class="q-abbr">' + esc(g.oppAbbr) + '</span><span class="q-nick">' + esc(oppNick) + '</span></div></div>' +
        '</div>' +
        '<div class="q-foot"><span>' + esc(g.liveScore || formatAz(g.date)) + '</span><span class="q-foot-cta">' + esc(w.label) + ' &rarr;</span></div>' +
      '</a>';
    }

    var quadHtml = buildGameQuad(g1, w1, cd1) + buildGameQuad(g2, w2, cd2);

    if (f1) {
      var hasPoster = Boolean(f1.image);
      quadHtml += '<a class="q-tile focusable" data-native-app="' + esc(wf.appId) + '" data-label="' + esc(f1.title) + '" href="' + esc(wf.url) + '">' +
        '<div class="cc-head"><span class="cc-kicker">NEXT FIGHT &middot; ' + esc(f1.promotion) + '</span><span class="cc-pill">' + esc(cdf.text) + '</span></div>' +
        '<div class="q-feature">' +
          '<div class="q-poster-box ' + (hasPoster ? 'cover' : '') + '">' + (hasPoster ? '<img src="' + esc(f1.image) + '" alt="" />' : promoLogo(f1.promotion, '')) + '</div>' +
          '<div class="q-feat-copy"><div class="q-feat-title">' + esc(f1.title) + '</div><div class="q-feat-sub">' + esc(f1.network) + '</div></div>' +
        '</div>' +
        '<div class="q-foot"><span>' + esc(formatAz(f1.date)) + '</span><span class="q-foot-cta">' + esc(wf.label) + ' &rarr;</span></div>' +
      '</a>';
    }

    var aiThumb = (ai1 && ai1.image) ? ai1.image : 'assets/c44-mark-alpha.webp';
    quadHtml += '<a class="q-tile focusable" href="' + esc(ai1 ? ai1.url : 'https://www.therundown.ai/') + '">' +
      '<div class="cc-head"><span class="cc-kicker">THE RUNDOWN AI</span><span class="cc-pill">TOP STORY</span></div>' +
      '<div class="q-feature">' +
        '<div class="q-poster-box cover"><img src="' + esc(aiThumb) + '" alt="Rundown AI" /></div>' +
        '<div class="q-feat-copy"><div class="q-feat-title">' + esc(ai1 ? ai1.title : 'Latest AI Briefing') + '</div><div class="q-feat-sub">' + esc(ai1 ? ai1.summary : 'Read today\u2019s top AI story') + '</div></div>' +
      '</div>' +
      '<div class="q-foot"><span>' + esc(ai1 && ai1.publishedAt ? formatAz(ai1.publishedAt) : 'Daily AI Briefing') + '</span><span class="q-foot-cta">Read Story &rarr;</span></div>' +
    '</a>';

    $('ovQuad').innerHTML = quadHtml;
    wireNativeLinks($('ovQuad'));

    var topThreeFleet = fleet.slice(0, 3);
    var nextThreeFights = fights.slice(0, 3);
    $('ovBottom').innerHTML =
      '<div class="calm-card">' +
        '<div class="cc-head"><span class="cc-kicker">Latest Fleet Updates</span><button class="cc-link focusable" data-jump="updates">All 8 Agents &amp; Rundown &rarr;</button></div>' +
        '<div class="fleet-mini-list">' +
          topThreeFleet.map(function (r) {
            return '<a class="fleet-mini-row focusable" href="' + esc(r.url) + '">' +
              '<div class="fmr-l"><div class="fmr-icon-box"><img src="' + esc(fixLogoPath(r.logo)) + '" alt="" /></div>' +
              '<div style="min-width:0;flex:1"><div class="fmr-title">' + esc(r.name) + ' &middot; <span style="color:var(--gold)">' + esc(r.version) + '</span></div><div class="fmr-desc">' + esc(r.summary) + '</div></div></div>' +
              '<div class="fmr-right"><span class="cc-pill">' + esc(r.date || shortDate(r.publishedAt)) + '</span><span class="fmr-cta">Notes &rarr;</span></div></a>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="calm-card">' +
        '<div class="cc-head"><span class="cc-kicker">Fight Radar</span><button class="cc-link focusable" data-jump="sports">All Sports &amp; Fights &rarr;</button></div>' +
        '<div class="fleet-mini-list">' +
          nextThreeFights.map(function (ft) {
            var fw = resolveWatch(ft.network, ft.url);
            return '<a class="fleet-mini-row focusable" data-native-app="' + esc(fw.appId) + '" data-label="' + esc(ft.title) + '" href="' + esc(fw.url) + '">' +
              '<div class="fmr-l"><div class="fmr-promo-box">' + promoLogo(ft.promotion, '') + '</div>' +
              '<div style="min-width:0;flex:1"><div class="fmr-title">' + esc(ft.title) + '</div><div class="fmr-desc">' + esc(formatAz(ft.date)) + ' &middot; ' + esc(ft.network) + '</div></div></div>' +
              '<div class="fmr-right"><span class="cc-pill">' + esc(countdown(ft.ts, 'pre').text) + '</span><span class="fmr-cta">' + esc(fw.label) + ' &rarr;</span></div></a>';
          }).join('') +
        '</div>' +
      '</div>';
    wireNativeLinks($('ovBottom'));

    $('sportsTeams').innerHTML = teams.map(function (t) {
      var w = resolveWatch(t.network, t.url); var cd = countdown(t.ts, t.state);
      return '<a class="row-item focusable" data-native-app="' + esc(w.appId) + '" data-label="' + esc(t.team) + '" href="' + esc(w.url) + '">' +
        '<div class="ri-l"><div class="ri-logos">' + (t.selfLogo ? '<img src="' + esc(t.selfLogo) + '" class="t" alt="" />' : '') + '<span style="font-size:10px;font-weight:900;color:var(--gold)">' + (t.homeAway === 'away' ? '@' : 'VS') + '</span>' + (t.oppLogo ? '<img src="' + esc(t.oppLogo) + '" class="t" alt="" />' : '') + '</div>' +
        '<div class="ri-text"><div class="ri-title">' + esc(t.team) + ' ' + esc(t.title) + '</div><div class="ri-sub">' + esc(t.sport) + ' &middot; ' + esc(formatAz(t.date)) + '</div></div></div>' +
        '<div class="ri-r"><span class="cc-pill ' + (cd.live ? 'live' : '') + '">' + esc(cd.text) + '</span><div class="ri-sub">' + esc(w.label) + ' &rarr;</div></div></a>';
    }).join('');
    wireNativeLinks($('sportsTeams'));

    $('sportsFights').innerHTML = fights.map(function (ft) {
      var w = resolveWatch(ft.network, ft.url);
      return '<a class="row-item focusable" data-native-app="' + esc(w.appId) + '" data-label="' + esc(ft.title) + '" href="' + esc(w.url) + '">' +
        '<div class="ri-l"><div class="ri-logos">' + promoLogo(ft.promotion, 'p') + '</div>' +
        '<div class="ri-text"><div class="ri-title">' + esc(ft.title) + '</div><div class="ri-sub">' + esc(formatAz(ft.date)) + '</div></div></div>' +
        '<div class="ri-r"><span class="cc-pill">' + esc(countdown(ft.ts, 'pre').text) + '</span><div class="ri-sub">' + esc(w.label) + ' &rarr;</div></div></a>';
    }).join('');
    wireNativeLinks($('sportsFights'));

    $('aiFleetList').innerHTML = fleet.map(function (r) {
      return '<a class="row-item focusable" href="' + esc(r.url) + '">' +
        '<div class="ri-l"><img src="' + esc(fixLogoPath(r.logo)) + '" style="width:24px;height:24px;object-fit:contain;flex-shrink:0;border-radius:4px" alt="" />' +
        '<div class="ri-text"><div class="ri-title">' + esc(r.name) + ' <span style="color:var(--gold);font-size:12px">&middot; ' + esc(r.version) + '</span></div><div class="ri-sub">' + esc(r.summary) + '</div></div></div>' +
        '<div class="ri-r"><span class="cc-pill">' + esc(r.date || shortDate(r.publishedAt)) + '</span></div></a>';
    }).join('');

    $('aiRundownList').innerHTML = aiNews.slice(0, 7).map(function (n) {
      return '<a class="row-item focusable" href="' + esc(n.url) + '">' +
        '<div class="ri-l">' + (n.image ? '<img src="' + esc(n.image) + '" class="ri-thumb" alt="" />' : '') +
        '<div class="ri-text"><div class="ri-title">' + esc(n.title) + '</div><div class="ri-sub">' + esc(n.summary) + '</div></div></div></a>';
    }).join('');

    qsa('[data-jump]').forEach(function (b) {
      b.onclick = function () { switchTab(b.getAttribute('data-jump')); };
    });
  }

  function renderHomeLab() {
    $('labGrid').innerHTML =
      '<div class="u-card">' +
        '<div class="cc-head"><img src="assets/logos/tesla.svg" style="height:28px" alt="Tesla" /><span class="cc-pill" id="labTeslaBadge">STANDBY</span></div>' +
        '<div class="u-big" id="labTeslaPct">--%</div>' +
        '<div class="ri-sub" id="labTeslaSub">Tesla location &amp; battery via Home Assistant / TeslaMate JSON</div>' +
      '</div>' +
      '<div class="u-card">' +
        '<div class="cc-head"><span class="cc-kicker">CHANDLER &amp; AKRON</span><span class="cc-pill">LIVE</span></div>' +
        '<div class="u-big">' + esc(azWeather) + ' &middot; ' + esc(ohWeather) + '</div>' +
        '<div class="ri-sub">Live outdoor weather for 6151 W. Shannon St &amp; 205 Oakdale Ave &middot; Native LG TV Bridge wired at /c44-tv</div>' +
      '</div>' +
      '<div class="u-card">' +
        '<div class="cc-head"><span class="cc-kicker">LIVE CONNECTIONS</span></div>' +
        '<label class="field-sm">BIA Academy URL<input id="inBia" value="' + esc(settings.biaUrl) + '" /></label>' +
        '<label class="field-sm">Schedule JSON URL (Kids + Oilgate Realty)<input id="inSched" value="' + esc(settings.scheduleUrl) + '" placeholder="data/schedule.json" /></label>' +
        '<label class="field-sm">Home Assistant / Usage JSON URL<input id="inHome" value="' + esc(settings.homeUrl) + '" placeholder="http://192.168.68.x:8123/local/channel44.json" /></label>' +
        '<button class="btn-gold focusable" id="saveLab">Save</button>' +
      '</div>';

    $('saveLab').onclick = function () {
      settings.biaUrl = $('inBia').value.trim() || DEFAULT_BIA_URL;
      settings.scheduleUrl = $('inSched').value.trim();
      settings.homeUrl = $('inHome').value.trim();
      localStorage.setItem(STORE_KEY, JSON.stringify(settings));
      function checkLgBridge() {
    fetchWithTimeout(TV_BRIDGE_BASE + '/health', { method: 'GET' }, 2200)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) {
          if ($('lgBridgeDot')) $('lgBridgeDot').classList.add('online');
          if ($('lgBridgeText')) $('lgBridgeText').textContent = 'LG TV · READY';
        }
      }).catch(function () {});
  }
  checkLgBridge();
  setInterval(checkLgBridge, 30000);
  renderApps();
      loadAllData();
      toast('Saved Home Display settings');
    };
  }

  function loadAllData() {
    fetch('data/feeds.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
      FEEDS = d || FEEDS;
      renderDataViews();
    }).catch(function () {});

    var sUrl = (settings.scheduleUrl || 'data/schedule.json') + '?t=' + Date.now();
    fetch(sUrl).then(function (r) { return r.json(); }).then(function (s) {
      SCHEDULE = s;
      renderSchedule();
    }).catch(function () {});

    if (settings.usageUrl) {
      fetch(settings.usageUrl).then(function (r) { return r.json(); }).then(function (u) {
        usageState = u || {};
        renderUsage();
      }).catch(function () {});
    }
    if (settings.homeUrl) {
      fetch(settings.homeUrl).then(function (r) { return r.json(); }).then(function (h) {
        if (h && h.tesla && h.tesla.battery !== undefined) {
          var b = String(h.tesla.battery).indexOf('%') !== -1 ? String(h.tesla.battery) : (h.tesla.battery + '%');
          $('topTeslaPct').textContent = b;
          if ($('labTeslaPct')) $('labTeslaPct').textContent = b;
          if ($('labTeslaBadge')) $('labTeslaBadge').textContent = 'ONLINE';
        }
      }).catch(function () {});
    }
  }

  // TV Remote 2D D-Pad + Fullscreen 'F' + Number Tab Shortcuts
  document.addEventListener('keydown', function (e) {
    var tag = (document.activeElement && document.activeElement.tagName) ? document.activeElement.tagName.toUpperCase() : '';
    var inInput = (tag === 'INPUT' || tag === 'TEXTAREA');
    if (!inInput && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); toggleFs(); return; }
    var tabList = ['overview', 'apps', 'sports', 'updates', 'usage', 'homelab'];
    if (!inInput && /^[1-6]$/.test(e.key)) { switchTab(tabList[Number(e.key) - 1]); return; }
    if (inInput || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) === -1) return;

    var vis = qsa('.focusable').filter(function (el) { return el.offsetParent !== null; });
    if (!vis.length) return;
    var act = document.activeElement;
    if (!act || vis.indexOf(act) === -1) { e.preventDefault(); vis[0].focus(); return; }

    e.preventDefault();
    var r0 = act.getBoundingClientRect();
    var cx0 = r0.left + r0.width / 2; var cy0 = r0.top + r0.height / 2;
    var best = null;
    for (var i = 0; i < vis.length; i++) {
      var el = vis[i];
      if (el === act) continue;
      var r = el.getBoundingClientRect();
      var dx = (r.left + r.width / 2) - cx0; var dy = (r.top + r.height / 2) - cy0;
      if (e.key === 'ArrowRight' && dx <= 8) continue;
      if (e.key === 'ArrowLeft' && dx >= -8) continue;
      if (e.key === 'ArrowDown' && dy <= 8) continue;
      if (e.key === 'ArrowUp' && dy >= -8) continue;
      var pri = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? Math.abs(dx) : Math.abs(dy);
      var ort = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? Math.abs(dy) * 2.4 : Math.abs(dx) * 0.65;
      var sc = pri + ort;
      if (!best || sc < best.sc) best = { el: el, sc: sc };
    }
    if (best) best.el.focus();
  });

  function checkLgBridge() {
    fetchWithTimeout(TV_BRIDGE_BASE + '/health', { method: 'GET' }, 2200)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) {
          if ($('lgBridgeDot')) $('lgBridgeDot').classList.add('online');
          if ($('lgBridgeText')) $('lgBridgeText').textContent = 'LG TV · READY';
        }
      }).catch(function () {});
  }
  checkLgBridge();
  setInterval(checkLgBridge, 30000);
  renderApps();
  renderUsage();
  renderHomeLab();
  tickClocks();
  setInterval(tickClocks, 15000);
  loadWeather();
  setInterval(loadWeather, 600000);
  loadAllData();
  setInterval(loadAllData, 900000);
})();
