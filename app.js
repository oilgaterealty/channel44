(function () {
  // Home Display V4.0 — family-first overview, People & Inspiration, multi-surface.
  var STORE_KEY = 'channel44_v35_hooks'; // legacy key kept so saved Home Lab settings survive the rebrand
  var FAMILY_KEY = 'home_display_family_v4';
  var APPT_KEY = 'home_display_appts_v4';
  var DEFAULT_BIA_URL = 'https://www.brrrrinvestacademy.com/library';
  var TV_BRIDGE_BASE = 'https://cronus44.tail5dfbca.ts.net/c44-tv';
  var TZ = 'America/Phoenix';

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
  function loadList(key) {
    try { var v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
  }
  function saveList(key, list) {
    try { localStorage.setItem(key, JSON.stringify(list)); } catch (e) {}
  }

  var settings = loadSettings();
  var usageState = {};
  var azWeather = '--°F';
  var ohWeather = '--°F';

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
    { id: 'downloader', name: 'Downloader · Fire TV (HDMI 1)', logo: 'assets/logos/downloader.svg', inv: false, accent: 'rgba(255,115,0,0.55)', appId: 'com.webos.app.hdmi1', inputId: 'HDMI_1', url: '#hdmi1', badge: 'HDMI 1' }
  ];

  var FEEDS = { teams: [], fights: [], aiNews: [], fleet: [] };
  var SCHEDULE = null;
  var PEOPLE = null;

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
  function uid() { return 'id' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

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

  // ---------- LG TV native bridge (unchanged behaviour) ----------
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

  // ---------- Tabs ----------
  var TAB_LIST = ['overview', 'apps', 'sports', 'updates', 'usage', 'homelab'];
  var currentTab = 'overview';
  function switchTab(name) {
    if (TAB_LIST.indexOf(name) === -1) name = 'overview';
    currentTab = name;
    qsa('.tab-item').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === name); });
    qsa('.view').forEach(function (v) { v.classList.toggle('active', v.id === 'view-' + name); });
    TAB_LIST.forEach(function (t) { document.body.classList.toggle('tab-' + t, t === name); });
  }
  function wireJumps(root) {
    qsa('[data-jump]', root).forEach(function (b) {
      b.onclick = function () { switchTab(b.getAttribute('data-jump')); };
    });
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
    $('btnFullscreen').innerHTML = document.fullscreenElement ? '&#x2715; <span class="fs-label">Exit Full</span>' : '&#x26F6; <span class="fs-label">Fullscreen</span>';
  });

  // ---------- Time helpers (Arizona) ----------
  function getAzParts() {
    var now = new Date();
    try {
      var parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(now);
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
  function azDateKey(d) {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d || new Date()); }
    catch (e) { var x = d || new Date(); return x.toISOString().slice(0, 10); }
  }
  function parseHm(hm) {
    var sp = String(orVal(hm, '00:00')).split(':');
    return (Number(sp[0]) || 0) * 60 + (Number(sp[1]) || 0);
  }
  function fmt12(mins) {
    var h = Math.floor(mins / 60) % 24; var m = mins % 60;
    var ap = h >= 12 ? 'PM' : 'AM'; var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  }
  function formatAz(iso) {
    if (!iso) return 'Latest';
    try {
      return new Date(iso).toLocaleString('en-US', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ';
    } catch (e) { return 'Latest'; }
  }
  function shortDate(iso) {
    if (!iso) return 'Live';
    try {
      return new Date(iso).toLocaleDateString('en-US', { timeZone: TZ, month: 'short', day: 'numeric' });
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

  function upcomingFromPool(events, dow, nowMins, maxCount) {
    var dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var out = [];
    for (var offset = 0; offset <= 3 && out.length < maxCount; offset++) {
      var td = (dow + offset) % 7;
      var dayItems = (events || []).filter(function (e) { return Array.isArray(e.days) && e.days.indexOf(td) !== -1; })
        .map(function (e) { return { id: e.id, title: e.title, cue: e.cue, start: e.start, end: e.end, displayTime: e.displayTime, icon: e.icon, startM: parseHm(e.start), endM: parseHm(e.end), offset: offset, dayName: dayNames[td] }; })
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
  function whenLabel(ev) {
    if (ev.isNow) return 'Now';
    var t = fmt12(ev.startM);
    if (ev.offset === 0) return t;
    if (ev.offset === 1) return 'Tomorrow ' + t;
    return ev.dayName + ' ' + t;
  }

  // ---------- Up Next · Live Schedule ----------
  function renderSchedule() {
    var az = getAzParts();
    var isTueThu = (az.dow === 2 || az.dow === 4);
    var inWin = (az.dow >= 1 && az.dow <= 5) && (isTueThu ? (az.mins >= 495 && az.mins <= 950) : (az.mins >= 480 && az.mins <= 970));
    $('schedStatusBadge').textContent = inWin ? 'WORK BLOCK ACTIVE' : 'FAMILY TIME';

    var homeRows = [];
    var realtyRows = [];

    if (SCHEDULE && SCHEDULE.homeAndKids && Array.isArray(SCHEDULE.homeAndKids.events)) {
      var upH = upcomingFromPool(SCHEDULE.homeAndKids.events, az.dow, az.mins, 5);
      homeRows = upH.map(function (ev, idx) {
        var tLabel = (ev.offset > 0 ? ev.dayName + ' ' : '') + String(ev.displayTime || ev.start || '').split('–')[0].trim();
        return { time: (ev.icon ? ev.icon + ' ' : '') + tLabel, title: ev.title, cls: (ev.isNow || idx === 0) ? 'next-active' : '', badgeCls: '' };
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

    function rows(list) {
      if (!list.length) return '<div class="sc-row"><span class="sc-text muted">Loading schedule…</span></div>';
      return list.map(function (r) {
        return '<div class="sc-row ' + r.cls + '"><span class="sc-time ' + r.badgeCls + '">' + esc(r.time) + '</span><span class="sc-text" title="' + esc(r.title) + '">' + esc(r.title) + '</span></div>';
      }).join('');
    }

    $('ovScheduleGrid').innerHTML =
      '<div class="sched-col">' +
        '<div class="sc-head"><span class="sc-title">Home &amp; Kids</span><span class="sc-sub">UP NEXT</span></div>' +
        '<div class="sc-list">' + rows(homeRows) + '</div>' +
      '</div>' +
      '<div class="sched-col">' +
        '<div class="sc-head"><span class="sc-title">Oilgate Realty</span><span class="sc-sub">' + (isTueThu ? '8:15–3:50 T/TH' : '8:00–4:10 M/W/F') + '</span></div>' +
        '<div class="sc-list">' + rows(realtyRows) + '</div>' +
      '</div>';
  }

  // ---------- Family rhythm (current block) ----------
  function currentRhythmBlock(az) {
    var fr = SCHEDULE && SCHEDULE.familyRhythm;
    if (!fr) return null;
    var weekend = (az.dow === 0 || az.dow === 6);
    var list = (weekend ? fr.weekend : fr.weekday) || [];
    for (var i = 0; i < list.length; i++) {
      var s = parseHm(list[i].start); var e = parseHm(list[i].end);
      var inside = s <= e ? (az.mins >= s && az.mins < e) : (az.mins >= s || az.mins < e);
      if (inside) return list[i];
    }
    return list[0] || null;
  }

  // ---------- Appointments & Daily Expectations ----------
  function allAppointments() {
    var fileAppts = (SCHEDULE && Array.isArray(SCHEDULE.appointments)) ? SCHEDULE.appointments.map(function (a) { var c = {}; for (var k in a) c[k] = a[k]; c.source = 'file'; return c; }) : [];
    var local = loadList(APPT_KEY).map(function (a) { a.source = 'local'; return a; });
    return fileAppts.concat(local).filter(function (a) { return a && a.date && a.title; });
  }
  function upcomingAppointments(max) {
    var today = azDateKey();
    var nowM = getAzParts().mins;
    return allAppointments().filter(function (a) {
      if (a.date > today) return true;
      if (a.date < today) return false;
      return !a.time || parseHm(a.time) + 60 > nowM;
    }).sort(function (a, b) {
      return (a.date + (a.time || '00:00')) < (b.date + (b.time || '00:00')) ? -1 : 1;
    }).slice(0, max);
  }
  function apptWhen(a) {
    var today = azDateKey();
    var tomorrow = azDateKey(new Date(Date.now() + 86400000));
    var day;
    if (a.date === today) day = 'Today';
    else if (a.date === tomorrow) day = 'Tomorrow';
    else {
      try {
        var p = a.date.split('-');
        day = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      } catch (e) { day = a.date; }
    }
    return day + (a.time ? ' · ' + fmt12(parseHm(a.time)) : '');
  }

  function renderAppointments() {
    var az = getAzParts();
    var block = currentRhythmBlock(az);
    var appts = upcomingAppointments(3);
    $('apptBlockPill').textContent = block ? block.label.toUpperCase() : 'TODAY';

    var apptHtml = appts.length ? appts.map(function (a) {
      return '<div class="ap-row"><span class="ap-when">' + esc(apptWhen(a)) + '</span>' +
        '<span class="ap-title" title="' + esc(a.title) + '">' + esc(a.title) + '</span>' +
        (a.who ? '<span class="ap-who">' + esc(a.who) + '</span>' : '') + '</div>';
    }).join('') :
      '<div class="ap-empty"><span class="ap-empty-ico" aria-hidden="true">📅</span><div><div class="ap-empty-t">No appointments on the calendar</div><div class="ap-empty-s">Add real ones in Home Lab &rarr; Appointments</div></div></div>';

    var exp = (block && Array.isArray(block.expectations)) ? block.expectations.slice(0, 3) : [];
    var expHtml = exp.length ? exp.map(function (x, i) {
      return '<li class="ex-item"><span class="ex-num">' + (i + 1) + '</span><span>' + esc(x) + '</span></li>';
    }).join('') : '<li class="ex-item"><span class="ex-num">•</span><span>Loading today’s expectations…</span></li>';

    $('ovAppointments').innerHTML =
      '<div class="ap-sec">' +
        '<div class="sc-head"><span class="sc-title">Appointments</span><button class="cc-link focusable" data-jump="homelab">Add &rarr;</button></div>' +
        '<div class="ap-list">' + apptHtml + '</div>' +
      '</div>' +
      '<div class="ap-sec ex-sec">' +
        '<div class="sc-head"><span class="sc-title">Daily Expectations</span><span class="sc-sub">' + esc(block ? block.label : 'Today') + '</span></div>' +
        '<ol class="ex-list">' + expHtml + '</ol>' +
      '</div>';
    wireJumps($('ovAppointments'));
  }

  // ---------- Family Wellness & Expectations ----------
  function nextHydration(az) {
    var h = (SCHEDULE && SCHEDULE.familyRhythm && SCHEDULE.familyRhythm.hydration) || { startHour: 7, endHour: 21, everyHours: 2 };
    for (var hr = h.startHour; hr <= h.endHour; hr += (h.everyHours || 2)) {
      if (hr * 60 > az.mins) return { label: fmt12(hr * 60), sub: 'Full glass, everyone' };
    }
    return { label: 'Done today', sub: 'Last water check was ' + fmt12(h.endHour * 60) };
  }
  function nextOf(filterFn, az) {
    if (!SCHEDULE || !SCHEDULE.homeAndKids) return null;
    var pool = (SCHEDULE.homeAndKids.events || []).filter(filterFn);
    var up = upcomingFromPool(pool, az.dow, az.mins, 1);
    return up[0] || null;
  }
  function renderWellness() {
    var az = getAzParts();
    var block = currentRhythmBlock(az);
    var water = nextHydration(az);
    var fuel = nextOf(function (e) { return /fuel|lunch|breakfast/i.test(e.id + ' ' + e.title); }, az);
    var move = nextOf(function (e) { return /S&C|MUAY THAI|GAME DAY/i.test(e.cue || '') || /strength|muay|activities/i.test(e.title); }, az);
    var wind = nextOf(function (e) { return /homelab|wind-down|dinner/i.test(e.id + ' ' + e.title); }, az);

    function tile(cls, ico, kicker, ev, fallback) {
      var when = ev ? whenLabel(ev) : (fallback ? fallback.label : '—');
      var sub = ev ? ev.title : (fallback ? fallback.sub : 'Not on today’s schedule');
      return '<div class="wl-tile ' + cls + (ev && ev.isNow ? ' is-now' : '') + '">' +
        '<div class="wl-top"><span class="wl-ico" aria-hidden="true">' + ico + '</span><span class="wl-kicker">' + kicker + '</span></div>' +
        '<div class="wl-when">' + esc(when) + '</div>' +
        '<div class="wl-sub" title="' + esc(sub) + '">' + esc(sub) + '</div>' +
      '</div>';
    }

    $('ovWellness').innerHTML =
      '<div class="wl-focus">' +
        '<div class="wl-focus-k">Right now &middot; ' + esc(block ? block.label : 'Today') + '</div>' +
        '<div class="wl-focus-t">' + esc(block ? block.focus : 'Calm, kind and on time.') + '</div>' +
      '</div>' +
      '<div class="wl-grid">' +
        tile('hydrate', '💧', 'Hydration', null, water) +
        tile('fuel', '🍎', 'Fuel', fuel) +
        tile('move', '🥊', 'Movement', move) +
        tile('wind', '🌙', 'Wind-Down', wind) +
      '</div>';
  }

  function tickClocks() {
    var now = new Date();
    try {
      $('azTime').textContent = now.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' });
      $('ohTime').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }) + ' ET';
    } catch (e) {}
    renderSchedule();
    renderAppointments();
    renderWellness();
  }

  function loadWeather() {
    Promise.all([
      fetch('https://api.open-meteo.com/v1/forecast?latitude=33.3210&longitude=-111.9475&current=temperature_2m&temperature_unit=fahrenheit').then(function (r) { return r.json(); }),
      fetch('https://api.open-meteo.com/v1/forecast?latitude=41.0912&longitude=-81.5318&current=temperature_2m&temperature_unit=fahrenheit').then(function (r) { return r.json(); })
    ]).then(function (res) {
      if (res[0] && res[0].current && isFinite(res[0].current.temperature_2m)) { azWeather = Math.round(res[0].current.temperature_2m) + '°F'; $('azTemp').textContent = azWeather; }
      if (res[1] && res[1].current && isFinite(res[1].current.temperature_2m)) { ohWeather = Math.round(res[1].current.temperature_2m) + '°F'; $('ohTemp').textContent = ohWeather; }
      var w = $('labWeather'); if (w) w.textContent = azWeather + ' · ' + ohWeather;
    }).catch(function () {});
  }

  // ---------- People & Inspiration slideshow ----------
  function initialsOf(name) {
    return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('') || '?';
  }
  function medallion(initials, accent, cls) {
    var a = accent || '#f5bf4f';
    var gid = 'md' + Math.random().toString(36).slice(2, 8);
    var txt = String(initials || '?');
    var fs = txt.length >= 3 ? 30 : (txt.length === 2 ? 38 : 48);
    return '<svg class="medallion ' + (cls || '') + '" viewBox="0 0 120 120" aria-hidden="true">' +
      '<defs><radialGradient id="' + gid + 'b" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="' + a + '" stop-opacity="0.34"/><stop offset="1" stop-color="#0b0907" stop-opacity="0.96"/></radialGradient>' +
      '<linearGradient id="' + gid + 'r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3cf"/><stop offset="0.5" stop-color="' + a + '"/><stop offset="1" stop-color="#5a3a10"/></linearGradient></defs>' +
      '<circle cx="60" cy="60" r="56" fill="url(#' + gid + 'b)" stroke="url(#' + gid + 'r)" stroke-width="3"/>' +
      '<circle cx="60" cy="60" r="47" fill="none" stroke="' + a + '" stroke-opacity="0.35" stroke-width="1" stroke-dasharray="2 4"/>' +
      '<text x="60" y="60" text-anchor="middle" dominant-baseline="central" font-family="Fraunces, Georgia, serif" font-weight="600" font-size="' + fs + '" fill="#fff6df" letter-spacing="1">' + esc(txt) + '</text>' +
    '</svg>';
  }

  var pp = { idx: 0, paused: false, timer: null, slides: [] };
  function familyMembers() {
    var fileMembers = (PEOPLE && PEOPLE.family && Array.isArray(PEOPLE.family.members)) ? PEOPLE.family.members.map(function (m) { var c = {}; for (var k in m) c[k] = m[k]; c.source = 'file'; return c; }) : [];
    var local = loadList(FAMILY_KEY).map(function (m) { m.source = 'local'; return m; });
    return fileMembers.concat(local).filter(function (m) { return m && m.name; });
  }
  function buildSlides() {
    var base = (PEOPLE && Array.isArray(PEOPLE.slides)) ? PEOPLE.slides.slice() : [];
    base.push({ id: 'family', isFamily: true, name: (PEOPLE && PEOPLE.family && PEOPLE.family.title) || 'Family Spotlight · Our Family Facts', theme: 'Our Family', accent: '#ffcf7a' });
    pp.slides = base;
    if (pp.idx >= base.length) pp.idx = 0;
  }
  function slideHtml(s) {
    if (s.isFamily) {
      var mem = familyMembers();
      var inner;
      if (mem.length) {
        inner = '<div class="fam-grid fam-n' + Math.min(mem.length, 4) + '">' + mem.slice(0, 4).map(function (m) {
          var facts = Array.isArray(m.facts) ? m.facts : String(m.facts || '').split('\n');
          facts = facts.map(function (f) { return String(f).trim(); }).filter(Boolean).slice(0, 2);
          return '<div class="fam-card">' + medallion(initialsOf(m.name), m.accent || '#ffcf7a', 'sm') +
            '<div class="fam-copy"><div class="fam-name">' + esc(m.name) + '</div>' + (m.role ? '<div class="fam-role">' + esc(m.role) + '</div>' : '') +
            facts.map(function (f) { return '<div class="fam-fact">' + esc(f) + '</div>'; }).join('') + '</div></div>';
        }).join('') + '</div>';
      } else {
        inner = '<div class="fam-empty">' + medallion('♥', '#ffcf7a', 'lg') +
          '<div class="pp-copy"><div class="pp-theme">Our Family</div><div class="pp-name">Family Spotlight</div>' +
          '<div class="pp-quote">Every family has a story worth telling. This is where ours goes.</div>' +
          '<ul class="pp-facts"><li>Add each family member’s card in Home Lab → Family Spotlight.</li><li>Share real facts, wins and favorite things. Nothing here is made up.</li><li>Cards save on this screen right away, no code needed.</li></ul></div></div>';
      }
      return '<div class="pp-slide family" style="--pp-accent:#ffcf7a">' +
        (mem.length ? '<div class="pp-fam-head"><span class="pp-theme">Our Family</span><span class="pp-name sm">' + esc(s.name) + '</span></div>' : '') + inner + '</div>';
    }
    return '<div class="pp-slide" style="--pp-accent:' + esc(s.accent || '#f5bf4f') + '">' +
      medallion(s.initials || initialsOf(s.name), s.accent, 'lg') +
      '<div class="pp-copy">' +
        '<div class="pp-theme">' + esc(s.theme) + '</div>' +
        '<div class="pp-name">' + esc(s.name) + '<span class="pp-role">' + esc(s.role) + '</span></div>' +
        '<blockquote class="pp-quote">“' + esc(s.quote) + '”<cite>' + esc(s.quoteSource) + '</cite></blockquote>' +
        '<ul class="pp-facts">' + (s.facts || []).slice(0, 3).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' +
      '</div>' +
    '</div>';
  }
  function renderSlide() {
    if (!pp.slides.length) buildSlides();
    var s = pp.slides[pp.idx];
    $('ppStage').innerHTML = slideHtml(s);
    $('ppDots').innerHTML = pp.slides.map(function (x, i) {
      return '<span class="pp-dot' + (i === pp.idx ? ' on' : '') + '" title="' + esc(x.name) + '"></span>';
    }).join('');
    var bar = $('ppProgress');
    bar.style.animation = 'none';
    void bar.offsetWidth;
    bar.style.animation = pp.paused ? 'none' : ('pp-fill ' + rotateSecs() + 's linear forwards');
  }
  function rotateSecs() { return (PEOPLE && Number(PEOPLE.rotateSeconds)) || 18; }
  function schedule() {
    clearTimeout(pp.timer);
    if (!pp.paused) pp.timer = setTimeout(function () { step(1); }, rotateSecs() * 1000);
  }
  function step(d) {
    if (!pp.slides.length) return;
    pp.idx = (pp.idx + d + pp.slides.length) % pp.slides.length;
    renderSlide();
    schedule();
  }
  function togglePause() {
    pp.paused = !pp.paused;
    $('ppPause').innerHTML = pp.paused ? '&#x25B6;' : '&#x275A;&#x275A;';
    $('ppPause').setAttribute('aria-label', pp.paused ? 'Play' : 'Pause');
    $('peopleCard').classList.toggle('paused', pp.paused);
    renderSlide();
    schedule();
    toast(pp.paused ? 'Slideshow paused' : 'Slideshow playing');
  }
  $('ppPrev').addEventListener('click', function () { step(-1); });
  $('ppNext').addEventListener('click', function () { step(1); });
  $('ppPause').addEventListener('click', togglePause);
  (function () {
    var sx = null;
    var st = $('ppStage');
    st.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    st.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
    });
  })();

  // ---------- Usage (AI Usage / AI Updates tabs only) ----------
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
    wireJumps($('topUsageMeters'));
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
      return '<a class="dock-tile focusable" data-app="' + esc(a.id) + '" data-native-app="' + esc(a.appId || '') + '" data-native-input="' + esc(a.inputId || '') + '" data-label="' + esc(a.name) + '" href="' + esc(appHref(a)) + '" title="' + esc(a.name) + '" style="--accent:' + a.accent + '">' +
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

  // Sports + AI fleet live only on their own tabs now (family-first Overview).
  function renderDataViews() {
    var teams = (FEEDS.teams || []).filter(function (t) { return t.sport !== 'NCAAB'; });
    var fights = FEEDS.fights || [];
    var aiNews = FEEDS.aiNews || [];
    var fleet = FEEDS.fleet || [];

    $('sportsTeams').innerHTML = teams.map(function (t) {
      var w = resolveWatch(t.network, t.url); var cd = countdown(t.ts, t.state);
      return '<a class="row-item focusable" data-native-app="' + esc(w.appId) + '" data-label="' + esc(t.team) + '" href="' + esc(w.url) + '">' +
        '<div class="ri-l"><div class="ri-logos">' + (t.selfLogo ? '<img src="' + esc(t.selfLogo) + '" class="t" alt="" />' : '') + '<span style="font-size:10px;font-weight:900;color:var(--gold)">' + (t.homeAway === 'away' ? '@' : 'VS') + '</span>' + (t.oppLogo ? '<img src="' + esc(t.oppLogo) + '" class="t" alt="" />' : '') + '</div>' +
        '<div class="ri-text"><div class="ri-title">' + esc(t.team) + ' ' + esc(t.title) + '</div><div class="ri-sub">' + esc(t.sport) + ' &middot; ' + esc(t.liveScore || formatAz(t.date)) + '</div></div></div>' +
        '<div class="ri-r"><span class="cc-pill ' + (cd.live ? 'live' : '') + '">' + esc(cd.text) + '</span><div class="ri-sub">' + esc(w.label) + ' &rarr;</div></div></a>';
    }).join('') || '<div class="row-item"><span class="ri-sub">No games on the feed right now.</span></div>';
    wireNativeLinks($('sportsTeams'));

    $('sportsFights').innerHTML = fights.map(function (ft) {
      var w = resolveWatch(ft.network, ft.url);
      return '<a class="row-item focusable" data-native-app="' + esc(w.appId) + '" data-label="' + esc(ft.title) + '" href="' + esc(w.url) + '">' +
        '<div class="ri-l"><div class="ri-logos">' + promoLogo(ft.promotion, 'p') + '</div>' +
        '<div class="ri-text"><div class="ri-title">' + esc(ft.title) + '</div><div class="ri-sub">' + esc(formatAz(ft.date)) + ' &middot; ' + esc(ft.network) + '</div></div></div>' +
        '<div class="ri-r"><span class="cc-pill">' + esc(countdown(ft.ts, 'pre').text) + '</span><div class="ri-sub">' + esc(w.label) + ' &rarr;</div></div></a>';
    }).join('') || '<div class="row-item"><span class="ri-sub">No fights on the feed right now.</span></div>';
    wireNativeLinks($('sportsFights'));

    $('aiFleetList').innerHTML = fleet.map(function (r) {
      return '<a class="row-item focusable" href="' + esc(r.url) + '">' +
        '<div class="ri-l"><img src="' + esc(fixLogoPath(r.logo)) + '" style="width:24px;height:24px;object-fit:contain;flex-shrink:0;border-radius:4px" alt="" />' +
        '<div class="ri-text"><div class="ri-title">' + esc(r.name) + ' <span style="color:var(--gold);font-size:12px">&middot; ' + esc(r.version) + '</span></div><div class="ri-sub">' + esc(r.summary) + '</div></div></div>' +
        '<div class="ri-r"><span class="cc-pill">' + esc(r.date || shortDate(r.publishedAt)) + '</span></div></a>';
    }).join('');

    $('aiRundownList').innerHTML = aiNews.slice(0, 7).map(function (n) {
      return '<a class="row-item focusable" href="' + esc(n.url) + '">' +
        '<div class="ri-l">' + (n.image ? '<img src="' + esc(n.image) + '" class="ri-thumb" alt="" onerror="this.remove()" />' : '') +
        '<div class="ri-text"><div class="ri-title">' + esc(n.title) + '</div><div class="ri-sub">' + esc(n.summary) + '</div></div></div></a>';
    }).join('');
  }

  // ---------- Home Lab ----------
  function renderHomeLab() {
    $('labGrid').innerHTML =
      '<div class="u-card">' +
        '<div class="cc-head"><img src="assets/logos/tesla.svg" style="height:28px" alt="Tesla" /><span class="cc-pill" id="labTeslaBadge">STANDBY</span></div>' +
        '<div class="u-big" id="labTeslaPct">--%</div>' +
        '<div class="ri-sub" id="labTeslaSub">Tesla location &amp; battery via Home Assistant / TeslaMate JSON</div>' +
      '</div>' +
      '<div class="u-card">' +
        '<div class="cc-head"><span class="cc-kicker">CHANDLER &amp; AKRON</span><span class="cc-pill">LIVE</span></div>' +
        '<div class="u-big" id="labWeather">' + esc(azWeather) + ' &middot; ' + esc(ohWeather) + '</div>' +
        '<div class="ri-sub">Live outdoor weather for 6151 W. Shannon St &amp; 205 Oakdale Ave &middot; Native LG TV bridge wired</div>' +
      '</div>' +
      '<div class="u-card">' +
        '<div class="cc-head"><span class="cc-kicker">LIVE CONNECTIONS</span></div>' +
        '<label class="field-sm">BIA Academy URL<input class="focusable" id="inBia" value="' + esc(settings.biaUrl) + '" /></label>' +
        '<label class="field-sm">Schedule JSON URL (Kids + Oilgate Realty)<input class="focusable" id="inSched" value="' + esc(settings.scheduleUrl) + '" placeholder="data/schedule.json" /></label>' +
        '<label class="field-sm">Home Assistant / Usage JSON URL<input class="focusable" id="inHome" value="' + esc(settings.homeUrl) + '" placeholder="http://192.168.68.x:8123/local/home-display.json" /></label>' +
        '<button class="btn-gold focusable" id="saveLab">Save</button>' +
      '</div>';

    $('saveLab').onclick = function () {
      settings.biaUrl = $('inBia').value.trim() || DEFAULT_BIA_URL;
      settings.scheduleUrl = $('inSched').value.trim();
      settings.homeUrl = $('inHome').value.trim();
      localStorage.setItem(STORE_KEY, JSON.stringify(settings));
      renderApps();
      loadAllData();
      toast('Saved Home Display settings');
    };
    renderFamilyDrawer();
    renderApptDrawer();
  }

  var familyEditId = null;
  function renderFamilyDrawer() {
    var members = familyMembers();
    var editing = familyEditId ? loadList(FAMILY_KEY).filter(function (m) { return m.id === familyEditId; })[0] : null;
    $('familyDrawer').innerHTML =
      '<div class="cc-head"><span class="cc-kicker">Family Spotlight &middot; Our Family Facts</span><span class="cc-pill">' + members.length + ' CARD' + (members.length === 1 ? '' : 'S') + '</span></div>' +
      '<div class="ri-sub">Real family members and facts only. Saved on this screen and shown in the People &amp; Inspiration slideshow.</div>' +
      '<div class="drawer-list">' + (members.length ? members.map(function (m) {
        return '<div class="drawer-row">' + medallion(initialsOf(m.name), '#ffcf7a', 'xs') +
          '<div class="dr-copy"><div class="dr-t">' + esc(m.name) + (m.role ? ' <span class="dr-s">&middot; ' + esc(m.role) + '</span>' : '') + '</div></div>' +
          (m.source === 'local' ? '<button class="cc-link focusable" data-fam-edit="' + esc(m.id) + '">Edit</button><button class="cc-link danger focusable" data-fam-del="' + esc(m.id) + '">Remove</button>' : '<span class="dr-s">from data file</span>') +
        '</div>';
      }).join('') : '<div class="ri-sub">No family cards yet.</div>') + '</div>' +
      '<label class="field-sm">Name<input class="focusable" id="famName" maxlength="40" value="' + esc(editing ? editing.name : '') + '" /></label>' +
      '<label class="field-sm">Role (optional, e.g. Dad, Big Sister)<input class="focusable" id="famRole" maxlength="40" value="' + esc(editing ? editing.role || '' : '') + '" /></label>' +
      '<label class="field-sm">Facts (one per line, up to 3)<textarea class="focusable" id="famFacts" rows="3" maxlength="400">' + esc(editing ? (editing.facts || []).join('\n') : '') + '</textarea></label>' +
      '<div class="btn-row"><button class="btn-gold focusable" id="famSave">' + (editing ? 'Save Changes' : 'Add Family Card') + '</button>' +
      (editing ? '<button class="btn-ghost focusable" id="famCancel">Cancel</button>' : '') + '</div>';

    $('famSave').onclick = function () {
      var name = $('famName').value.trim();
      if (!name) { toast('Add a name first'); return; }
      var facts = $('famFacts').value.split('\n').map(function (f) { return f.trim(); }).filter(Boolean).slice(0, 3);
      var list = loadList(FAMILY_KEY);
      if (familyEditId) {
        list = list.map(function (m) { return m.id === familyEditId ? { id: m.id, name: name, role: $('famRole').value.trim(), facts: facts } : m; });
      } else {
        list.push({ id: uid(), name: name, role: $('famRole').value.trim(), facts: facts });
      }
      saveList(FAMILY_KEY, list);
      familyEditId = null;
      renderFamilyDrawer();
      buildSlides(); renderSlide();
      toast('Family card saved');
    };
    if ($('famCancel')) $('famCancel').onclick = function () { familyEditId = null; renderFamilyDrawer(); };
    qsa('[data-fam-edit]', $('familyDrawer')).forEach(function (b) {
      b.onclick = function () { familyEditId = b.getAttribute('data-fam-edit'); renderFamilyDrawer(); };
    });
    qsa('[data-fam-del]', $('familyDrawer')).forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-fam-del');
        saveList(FAMILY_KEY, loadList(FAMILY_KEY).filter(function (m) { return m.id !== id; }));
        if (familyEditId === id) familyEditId = null;
        renderFamilyDrawer(); buildSlides(); renderSlide();
        toast('Family card removed');
      };
    });
  }

  function renderApptDrawer() {
    var appts = allAppointments().sort(function (a, b) { return (a.date + (a.time || '')) < (b.date + (b.time || '')) ? -1 : 1; });
    $('apptDrawer').innerHTML =
      '<div class="cc-head"><span class="cc-kicker">Appointments</span><span class="cc-pill">' + appts.length + ' ON FILE</span></div>' +
      '<div class="ri-sub">Real appointments and reminders. Shown on Overview under Upcoming Appointments.</div>' +
      '<div class="drawer-list">' + (appts.length ? appts.map(function (a) {
        return '<div class="drawer-row"><div class="dr-copy"><div class="dr-t">' + esc(a.title) + (a.who ? ' <span class="dr-s">&middot; ' + esc(a.who) + '</span>' : '') + '</div><div class="dr-s">' + esc(apptWhen(a)) + '</div></div>' +
          (a.source === 'local' ? '<button class="cc-link danger focusable" data-appt-del="' + esc(a.id) + '">Remove</button>' : '<span class="dr-s">from data file</span>') + '</div>';
      }).join('') : '<div class="ri-sub">No appointments yet.</div>') + '</div>' +
      '<div class="field-row"><label class="field-sm">Date<input class="focusable" type="date" id="apDate" value="' + esc(azDateKey()) + '" /></label>' +
      '<label class="field-sm">Time<input class="focusable" type="time" id="apTime" /></label></div>' +
      '<label class="field-sm">What<input class="focusable" id="apTitle" maxlength="70" placeholder="e.g. Dentist, parent-teacher conference" /></label>' +
      '<label class="field-sm">Who (optional)<input class="focusable" id="apWho" maxlength="30" /></label>' +
      '<button class="btn-gold focusable" id="apSave">Add Appointment</button>';

    $('apSave').onclick = function () {
      var date = $('apDate').value; var title = $('apTitle').value.trim();
      if (!date || !title) { toast('Add a date and what it is'); return; }
      var list = loadList(APPT_KEY);
      list.push({ id: uid(), date: date, time: $('apTime').value || '', title: title, who: $('apWho').value.trim() });
      saveList(APPT_KEY, list);
      renderApptDrawer(); renderAppointments();
      toast('Appointment added');
    };
    qsa('[data-appt-del]', $('apptDrawer')).forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-appt-del');
        saveList(APPT_KEY, loadList(APPT_KEY).filter(function (a) { return a.id !== id; }));
        renderApptDrawer(); renderAppointments();
        toast('Appointment removed');
      };
    });
  }

  // ---------- Data loading ----------
  function loadAllData() {
    fetch('data/feeds.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (d) {
      FEEDS = d || FEEDS;
      renderDataViews();
    }).catch(function () {});

    var sUrl = settings.scheduleUrl || 'data/schedule.json';
    fetch(sUrl + (sUrl.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now()).then(function (r) { return r.json(); }).then(function (s) {
      SCHEDULE = s;
      renderSchedule();
      renderAppointments();
      renderWellness();
      renderApptDrawer();
    }).catch(function () {});

    fetch('data/people.json?t=' + Date.now()).then(function (r) { return r.json(); }).then(function (p) {
      var first = !PEOPLE;
      PEOPLE = p;
      buildSlides();
      if (first) { renderSlide(); schedule(); }
      renderFamilyDrawer();
    }).catch(function () {
      if (!$('ppStage').innerHTML) { buildSlides(); renderSlide(); schedule(); }
    });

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

  // ---------- TV remote: D-pad, Fullscreen 'F', number tabs, slideshow keys ----------
  document.addEventListener('keydown', function (e) {
    var tag = (document.activeElement && document.activeElement.tagName) ? document.activeElement.tagName.toUpperCase() : '';
    var inInput = (tag === 'INPUT' || tag === 'TEXTAREA');
    if (!inInput && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); toggleFs(); return; }
    if (!inInput && /^[1-6]$/.test(e.key)) { switchTab(TAB_LIST[Number(e.key) - 1]); return; }

    // Slideshow: Channel Up/Down (PageUp/PageDown on LG), < > keys, Play/Pause, P
    if (!inInput && currentTab === 'overview') {
      var k = e.key; var kc = e.keyCode;
      if (k === 'PageUp' || k === 'ChannelUp' || k === '.' || k === '>' || k === 'MediaTrackNext' || kc === 33 || kc === 427) { e.preventDefault(); step(1); return; }
      if (k === 'PageDown' || k === 'ChannelDown' || k === ',' || k === '<' || k === 'MediaTrackPrevious' || kc === 34 || kc === 428) { e.preventDefault(); step(-1); return; }
      if (k === 'p' || k === 'P' || k === 'MediaPlayPause' || kc === 415 || kc === 19) { e.preventDefault(); togglePause(); return; }
    }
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
    if (best) { best.el.focus(); if (best.el.scrollIntoView) best.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  });

  // ---------- Boot ----------
  switchTab('overview');
  checkLgBridge();
  setInterval(checkLgBridge, 30000);
  renderApps();
  renderUsage();
  renderHomeLab();
  buildSlides();
  tickClocks();
  setInterval(tickClocks, 15000);
  loadWeather();
  setInterval(loadWeather, 600000);
  loadAllData();
  setInterval(loadAllData, 900000);
})();
