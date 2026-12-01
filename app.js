(function () {
  var STORE_KEY = 'channel44_v35_hooks';
  var DEFAULT_BIA_URL = 'https://www.brrrrinvestacademy.com/library';
  var TV_BRIDGE_BASE = 'https://cronus44.tail5dfbca.ts.net/c44-tv';

  function loadHooks() {
    try {
      var raw = localStorage.getItem(STORE_KEY) || '{}';
      var parsed = JSON.parse(raw);
      return {
        homeUrl: parsed.homeUrl || '',
        usageUrl: parsed.usageUrl || '',
        scheduleUrl: parsed.scheduleUrl || ''
      };
    } catch (err) {
      return { homeUrl: '', usageUrl: '', scheduleUrl: '' };
    }
  }
  var hooks = loadHooks();

  var APPS = [
    { id: 'netflix', name: 'Netflix', logo: 'assets/logos/netflix-wordmark.svg', accent: 'rgba(229,9,20,0.55)', appId: 'netflix', url: 'https://www.netflix.com/' },
    { id: 'disney', name: 'Disney+', logo: 'assets/logos/disneyplus.svg', invert: true, accent: 'rgba(28,116,255,0.55)', appId: 'com.disney.disneyplus-prod', url: 'https://www.disneyplus.com/' },
    { id: 'max', name: 'Max', logo: 'assets/logos/max.svg', invert: true, accent: 'rgba(130,80,255,0.55)', appId: 'com.wbd.stream', url: 'https://www.max.com/' },
    { id: 'prime', name: 'Prime Video', logo: 'assets/logos/primevideo.svg', invert: true, accent: 'rgba(0,168,225,0.55)', appId: 'amazon', url: 'https://www.amazon.com/gp/video/storefront' },
    { id: 'youtube', name: 'YouTube', logo: 'assets/logos/youtube.svg', accent: 'rgba(255,0,0,0.52)', appId: 'youtube.leanback.v4', url: 'https://www.youtube.com/tv' },
    { id: 'spotify', name: 'Spotify', logo: 'assets/logos/spotify.svg', accent: 'rgba(30,215,96,0.52)', appId: 'com.webos.app.browser', url: 'https://open.spotify.com/' },
    { id: 'bia', name: 'BIA Academy', logo: 'assets/logos/bia.png', cls: 'logo-bia', accent: 'rgba(245,184,0,0.65)', appId: 'com.webos.app.browser', url: DEFAULT_BIA_URL },
    { id: 'lg', name: 'LG Channels', logo: 'assets/logos/lg.svg', accent: 'rgba(165,0,52,0.55)', appId: 'com.webos.app.lgchannels', url: 'https://www.lgchannels.com/' },
    { id: 'browser', name: 'Web Browser', logo: 'assets/logos/chrome.svg', accent: 'rgba(140,180,255,0.45)', appId: 'com.webos.app.browser', url: 'https://www.google.com/' },
    { id: 'downloader', name: 'Fire TV \u00b7 Downloader (HDMI 1)', logo: 'assets/logos/downloader.svg', accent: 'rgba(255,115,0,0.6)', appId: 'com.webos.app.hdmi1', inputId: 'HDMI_1', url: '#hdmi1' }
  ];

  var BIG_FOUR = [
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

  var TABS = ['overview', 'apps', 'sports', 'ai-updates', 'ai-usage', 'homelab'];
  var activeTab = 'overview';
  var scheduleData = null;
  var feedsData = null;
  var usageState = {};

  function $(id) { return document.getElementById(id); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function orVal(v, fallback) { return v !== undefined && v !== null ? v : fallback; }
  function esc(s) {
    var str = String(orVal(s, ''));
    var map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return str.replace(/[&<>"']/g, function (c) { return map[c]; });
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  function fetchWithTimeout(url, opts, ms) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; reject(new Error('timeout')); }
      }, ms || 1800);
      fetch(url, opts || {}).then(function (r) {
        if (!done) { done = true; clearTimeout(timer); resolve(r); }
      }, function (e) {
        if (!done) { done = true; clearTimeout(timer); reject(e); }
      });
    });
  }

  function checkTvBridge() {
    var badge = $('tvBridgeStatus');
    fetchWithTimeout(TV_BRIDGE_BASE + '/health', { method: 'GET' }, 2500)
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (badge && j && j.ok) badge.textContent = '86UR8000AUA \u00b7 BRIDGE ONLINE';
      })
      .catch(function () {
        if (badge) badge.textContent = '86UR8000AUA \u00b7 WEB DIRECT';
      });
  }

  function navigateSameWindow(url) {
    if (url && url.indexOf('http') === 0) {
      window.location.href = url;
    }
  }

  function triggerNativeOrFallback(appId, inputId, webUrl, label) {
    var hasNativeTarget = (appId && appId !== 'com.webos.app.browser') || Boolean(inputId);
    if (!hasNativeTarget) {
      navigateSameWindow(webUrl);
      return;
    }

    if (window.webOS && window.webOS.service && appId && appId !== 'com.webos.app.browser') {
      toast('Launching ' + label + '...');
      window.webOS.service.request('luna://com.webos.applicationManager', {
        method: 'launch',
        parameters: { id: appId },
        onSuccess: function () { toast('Launched ' + label); },
        onFailure: function () {
          if (webUrl && webUrl.indexOf('http') === 0) navigateSameWindow(webUrl);
          else toast('Use TV Input button for ' + label);
        }
      });
      return;
    }

    toast(inputId ? ('Switching LG TV to ' + label + '...') : ('Launching ' + label + ' on LG TV...'));
    fetchWithTimeout(TV_BRIDGE_BASE + '/launch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appId: appId || '', inputId: inputId || '', label: label || '' })
    }, 1800)
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok) {
          toast(inputId ? ('Switched 86" LG TV to ' + inputId) : ('Opened ' + label + ' on 86" LG TV'));
          return;
        }
        if (webUrl && webUrl.indexOf('http') === 0) {
          navigateSameWindow(webUrl);
        } else {
          toast('86" LG TV is asleep \u2014 wake TV to switch to ' + (inputId || 'HDMI 1'));
        }
      })
      .catch(function () {
        if (webUrl && webUrl.indexOf('http') === 0) {
          navigateSameWindow(webUrl);
        } else {
          toast('Turn on 86" LG TV to switch directly to ' + (inputId || 'HDMI 1'));
        }
      });
  }

  function wireNativeLinks(root) {
    qsa('a[data-native-app], a[data-native-input]', root || document).forEach(function (anchor) {
      if (anchor.getAttribute('data-wired') === '1') return;
      anchor.setAttribute('data-wired', '1');
      anchor.addEventListener('click', function (e) {
        var appId = anchor.getAttribute('data-native-app') || '';
        var inputId = anchor.getAttribute('data-native-input') || '';
        var href = anchor.getAttribute('href') || '';
        var label = anchor.getAttribute('data-launch-label') || anchor.getAttribute('title') || 'App';
        if ((appId && appId !== 'com.webos.app.browser') || inputId) {
          e.preventDefault();
          triggerNativeOrFallback(appId, inputId, href, label);
        }
      });
    });
  }

  function mapWatch(net, fallbackUrl) {
    var n = String(net || '').toLowerCase();
    if (n.indexOf('cbs') !== -1 || n.indexOf('paramount') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'Paramount+ Live TV', webUrl: 'https://www.paramountplus.com/live-tv/' };
    if (n.indexOf('fox') !== -1 || n.indexOf('fs1') !== -1 || n.indexOf('fs2') !== -1 || n.indexOf('btn') !== -1 || n.indexOf('big ten') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'FOX Sports Live', webUrl: 'https://www.foxsports.com/live' };
    if (n.indexOf('nbc') !== -1 || n.indexOf('peacock') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'Peacock Sports', webUrl: 'https://www.peacocktv.com/sports' };
    if (n.indexOf('espn') !== -1 || n.indexOf('abc') !== -1 || n.indexOf('disney') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'ESPN Watch', webUrl: 'https://www.espn.com/watch/' };
    if (n.indexOf('prime') !== -1 || n.indexOf('amazon') !== -1) return { appId: 'amazon', appLabel: 'Prime Video', webUrl: 'https://www.amazon.com/gp/video/storefront' };
    if (n.indexOf('max') !== -1 || n.indexOf('tnt') !== -1 || n.indexOf('tbs') !== -1 || n.indexOf('trutv') !== -1) return { appId: 'com.wbd.stream', appLabel: 'Max', webUrl: 'https://www.max.com/' };
    if (n.indexOf('nba') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'NBA Watch', webUrl: 'https://www.nba.com/watch' };
    if (n.indexOf('dazn') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'DAZN', webUrl: 'https://www.dazn.com/' };
    if (n.indexOf('fight pass') !== -1 || n.indexOf('vice') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'UFC Fight Pass', webUrl: 'https://ufcfightpass.com/' };
    if (n.indexOf('triller') !== -1 || n.indexOf('bally') !== -1) return { appId: 'com.webos.app.browser', appLabel: 'TrillerTV', webUrl: 'https://www.trillertv.com/' };
    if (n.indexOf('netflix') !== -1) return { appId: 'netflix', appLabel: 'Netflix', webUrl: 'https://www.netflix.com/' };
    if (n.indexOf('youtube') !== -1) return { appId: 'youtube.leanback.v4', appLabel: 'YouTube', webUrl: 'https://www.youtube.com/' };
    return { appId: 'com.webos.app.browser', appLabel: net || 'ESPN Watch', webUrl: fallbackUrl || 'https://www.espn.com/watch/' };
  }

  function resolveWatch(item) {
    var it = item || {};
    var watchObj = it.watch || {};
    var mapped = mapWatch(it.network, it.url);
    return {
      appId: watchObj.appId || mapped.appId,
      appLabel: mapped.appLabel || watchObj.appLabel || it.network || 'Watch',
      webUrl: mapped.webUrl || watchObj.webUrl || it.url || 'https://www.espn.com/watch/'
    };
  }

  function linkAttrs(appId, label) {
    if (appId && appId !== 'com.webos.app.browser') {
      return ' data-native-app="' + esc(appId) + '" data-launch-label="' + esc(label || 'App') + '"';
    }
    return '';
  }
  function switchTab(tabId) {
    if (TABS.indexOf(tabId) === -1) return;
    activeTab = tabId;
    qsa('.seg-tab').forEach(function (btn) {
      var on = btn.getAttribute('data-tab') === tabId;
      if (on) btn.classList.add('is-active'); else btn.classList.remove('is-active');
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    TABS.forEach(function (id) {
      var panel = $('panel-' + id);
      if (panel) panel.hidden = id !== tabId;
    });
  }

  function toggleFullscreen() {
    var docEl = document.documentElement;
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      var req = docEl.requestFullscreen || docEl.webkitRequestFullscreen;
      if (req) {
        try { Promise.resolve(req.call(docEl)).catch(function () { toast('Fullscreen unavailable'); }); }
        catch (err) { toast('Fullscreen unavailable'); }
      }
    } else {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) { try { exit.call(document); } catch (err2) {} }
    }
  }

  function formatAz(iso) {
    if (!iso) return 'TBD';
    try {
      return new Date(iso).toLocaleString('en-US', {
        timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
      }) + ' AZ';
    } catch (err) { return 'TBD'; }
  }

  function formatShortDate(iso) {
    if (!iso) return 'Latest';
    try {
      return new Date(iso).toLocaleDateString('en-US', { timeZone: 'America/Phoenix', month: 'short', day: 'numeric' });
    } catch (err) { return 'Latest'; }
  }

  function countdown(ts, state) {
    if (state === 'in') return { text: 'LIVE NOW', live: true };
    if (state === 'post') return { text: 'FINAL', live: false };
    var diff = ts - Date.now();
    if (isNaN(diff) || diff <= 0) return { text: 'LIVE / SOON', live: true };
    var hrs = Math.floor(diff / 3600000);
    var days = Math.floor(hrs / 24);
    if (days >= 1) return { text: 'IN ' + days + 'D ' + (hrs % 24) + 'H', live: false };
    var mins = Math.floor((diff % 3600000) / 60000);
    return { text: hrs > 0 ? ('IN ' + hrs + 'H ' + mins + 'M') : ('IN ' + mins + 'M'), live: false };
  }

  function promoLogo(promotion) {
    var p = String(promotion || '').toUpperCase();
    if (p.indexOf('UFC') !== -1) return { src: 'assets/logos/ufc.svg', alt: 'UFC' };
    if (p.indexOf('BKFC') !== -1) return { src: 'assets/logos/bkfc.png', alt: 'BKFC' };
    if (p.indexOf('BKB') !== -1) return { src: 'assets/logos/bkb.svg', alt: 'BKB' };
    if (p.indexOf('LFA') !== -1) return { src: 'assets/logos/lfa.png', alt: 'LFA' };
    return { src: 'assets/logos/dazn.svg', alt: promotion || 'Fights' };
  }

  function getAzParts() {
    var now = new Date();
    var dowMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    try {
      var fmt = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Phoenix', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
      });
      if (fmt.formatToParts) {
        var parts = fmt.formatToParts(now);
        var map = {};
        for (var i = 0; i < parts.length; i++) { map[parts[i].type] = parts[i].value; }
        var hh = Number(map.hour === '24' ? 0 : map.hour);
        var mm = Number(map.minute);
        var d = dowMap[map.weekday];
        return { dow: d !== undefined ? d : now.getDay(), mins: hh * 60 + mm, weekdayLabel: map.weekday || 'AZ' };
      }
    } catch (err) {}
    return { dow: now.getDay(), mins: now.getHours() * 60 + now.getMinutes(), weekdayLabel: 'AZ' };
  }

  function parseHm(hm) {
    var sp = String(hm || '00:00').split(':');
    var h = Number(sp[0]) || 0;
    var m = Number(sp[1]) || 0;
    return h * 60 + m;
  }

  function tickClocks() {
    var now = new Date();
    try {
      $('clockAz').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' });
      $('clockEt').textContent = now.toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
      if ($('labClockAz')) $('labClockAz').textContent = now.toLocaleString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ';
      if ($('labClockEt')) $('labClockEt').textContent = now.toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
    } catch (err) {}
    renderSchedule();
  }

  function upcomingFromPool(events, dow, nowMins, maxCount) {
    var dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var results = [];
    var pool = Array.isArray(events) ? events : [];
    for (var offset = 0; offset <= 3 && results.length < maxCount; offset++) {
      var targetDow = (dow + offset) % 7;
      var dayItems = [];
      for (var i = 0; i < pool.length; i++) {
        var e = pool[i];
        if (e && Array.isArray(e.days) && e.days.indexOf(targetDow) !== -1) {
          dayItems.push({
            icon: e.icon,
            start: e.start,
            end: e.end,
            displayTime: e.displayTime,
            cue: e.cue,
            owner: e.owner,
            title: e.title,
            startM: parseHm(e.start),
            endM: parseHm(e.end),
            dayOffset: offset,
            dayName: dayNames[targetDow]
          });
        }
      }
      dayItems.sort(function (a, b) { return a.startM - b.startM; });
      for (var j = 0; j < dayItems.length; j++) {
        var item = dayItems[j];
        if (offset === 0 && item.endM <= nowMins) continue;
        item.isNow = offset === 0 && item.startM <= nowMins && nowMins < item.endM;
        results.push(item);
        if (results.length >= maxCount) break;
      }
    }
    return results;
  }

  function renderSchedule() {
    if (!scheduleData) return;
    var az = getAzParts();
    $('scheduleDayMeta').textContent = String(az.weekdayLabel).toUpperCase() + ' \u00b7 LIVE AZ';
    var hk = scheduleData.homeAndKids || {};
    var or = scheduleData.oilgateRealty || {};
    if (hk.label) $('homeColTitle').textContent = hk.label;
    if (or.label) $('realtyColTitle').textContent = or.label;

    var isTueThu = az.dow === 2 || az.dow === 4;
    $('realtyWindowChip').textContent = isTueThu ? '8:15 AM \u2013 3:50 PM \u00b7 TUE/THU' : '8:00 AM \u2013 4:10 PM \u00b7 M/W/F';

    var homeItems = upcomingFromPool(hk.events || [], az.dow, az.mins, 4);
    $('homeSchedList').innerHTML = homeItems.map(function (ev) {
      var prefix = ev.dayOffset === 0 ? '' : (ev.dayName + ' \u00b7 ');
      return '<div class="sched-item ' + (ev.isNow ? 'is-now' : '') + '">' +
        '<div class="sched-cue-icon" aria-hidden="true">' + esc(ev.icon || '\ud83d\udcc5') + '</div>' +
        '<div class="sched-body">' +
          '<div class="sched-top-line">' +
            '<span class="sched-time">' + esc(prefix + (ev.displayTime || ev.start)) + '</span>' +
            '<span class="sched-badge ' + (ev.isNow ? 'now' : '') + '">' + (ev.isNow ? 'LIVE NOW' : esc(ev.cue || 'UP NEXT')) + '</span>' +
          '</div>' +
          '<div class="sched-title">' + esc(ev.title) + '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    var realtyBlocks = upcomingFromPool(or.blocks || [], az.dow, az.mins, 2);
    var queueList = Array.isArray(or.queue) ? or.queue.slice(0, Math.max(2, 4 - realtyBlocks.length)) : [];
    var blockHtml = realtyBlocks.map(function (b) {
      var prefix = b.dayOffset === 0 ? '' : (b.dayName + ' \u00b7 ');
      return '<div class="sched-item ' + (b.isNow ? 'is-now' : '') + '">' +
        '<div class="sched-body">' +
          '<div class="sched-top-line">' +
            '<span class="sched-time">' + esc(prefix + (b.displayTime || b.start)) + '</span>' +
            '<span class="sched-badge ' + (b.isNow ? 'now' : '') + '">' + (b.isNow ? 'ACTIVE BLOCK' : esc(b.owner || 'SCHEDULED')) + '</span>' +
          '</div>' +
          '<div class="sched-title">' + esc(b.title) + '</div>' +
        '</div>' +
      '</div>';
    });
    var queueHtml = queueList.map(function (q) {
      return '<div class="sched-item is-queue">' +
        '<div class="sched-body">' +
          '<div class="sched-top-line">' +
            '<span class="sched-time">QUEUE</span>' +
            '<span class="sched-badge">' + esc(q.tag || 'REALTY') + '</span>' +
          '</div>' +
          '<div class="sched-title">' + esc(q.title) + '</div>' +
        '</div>' +
      '</div>';
    });
    $('realtySchedList').innerHTML = blockHtml.concat(queueHtml).slice(0, 4).join('');
  }

  function loadSchedule() {
    var url = (hooks.scheduleUrl || 'data/schedule.json') + '?t=' + Date.now();
    fetch(url)
      .then(function (r) { return r.json(); })
      .then(function (j) { scheduleData = j; renderSchedule(); })
      .catch(function () {});
  }
  function weatherLabel(code) {
    if (code === 0) return 'Clear Sky';
    if ([1, 2, 3].indexOf(code) !== -1) return 'Partly Cloudy';
    if ([45, 48].indexOf(code) !== -1) return 'Foggy';
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].indexOf(code) !== -1) return 'Rain';
    if ([71, 73, 75, 77, 85, 86].indexOf(code) !== -1) return 'Snow';
    if ([95, 96, 99].indexOf(code) !== -1) return 'Thunderstorm';
    return 'Fair';
  }

  function fetchCityWeather(lat, lon, tz) {
    var u = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=' + encodeURIComponent(tz);
    return fetch(u).then(function (r) { return r.json(); }).then(function (d) {
      var cur = (d && d.current) ? d.current : {};
      var t = typeof cur.temperature_2m === 'number' ? (Math.round(cur.temperature_2m) + '\u00b0F') : '--\u00b0F';
      var feelsVal = typeof cur.apparent_temperature === 'number' ? cur.apparent_temperature : (typeof cur.temperature_2m === 'number' ? cur.temperature_2m : 0);
      var windVal = typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : 0;
      return {
        temp: t,
        detail: weatherLabel(cur.weather_code) + ' \u00b7 Feels ' + Math.round(feelsVal) + '\u00b0F \u00b7 Wind ' + Math.round(windVal) + ' mph'
      };
    });
  }

  function loadWeather() {
    Promise.all([
      fetchCityWeather(33.3210, -111.9475, 'America/Phoenix'),
      fetchCityWeather(41.0912, -81.5318, 'America/New_York')
    ]).then(function (res) {
      var chandler = res[0];
      var akron = res[1];
      $('tempChandler').textContent = chandler.temp;
      $('tempAkron').textContent = akron.temp;
      $('labTempChandler').textContent = chandler.temp;
      $('labTempAkron').textContent = akron.temp;
      $('labDetailChandler').textContent = chandler.detail;
      $('labDetailAkron').textContent = akron.detail;
    }).catch(function () {});
  }

  function renderUsage() {
    $('usageStripItems').innerHTML = BIG_FOUR.map(function (m) {
      var rawPct = usageState[m.key];
      var num = Number(rawPct);
      var hasPct = rawPct !== undefined && rawPct !== null && rawPct !== '' && !isNaN(num);
      var pctNum = hasPct ? Math.max(0, Math.min(100, Math.round(num))) : null;
      var pctLabel = pctNum !== null ? (pctNum + '%') : '--%';
      var fillWidth = pctNum !== null ? (pctNum + '%') : '100%';
      var fillOpacity = pctNum !== null ? '1' : '0.28';
      return '<div class="usage-pill" style="--accent-bar:' + m.color + '">' +
        '<span class="usage-rank">#' + m.rank + '</span>' +
        '<img src="' + m.logo + '" alt="' + esc(m.name) + '" class="usage-logo ' + (m.invert ? 'invert-white' : '') + '" />' +
        '<span class="usage-name">' + esc(m.name) + '</span>' +
        '<div class="usage-track"><div class="usage-fill" style="width:' + fillWidth + ';opacity:' + fillOpacity + '"></div></div>' +
        '<span class="usage-pct">' + pctLabel + '</span>' +
      '</div>';
    }).join('');

    $('bigFourGrid').innerHTML = BIG_FOUR.map(function (m) {
      var rawPct = usageState[m.key];
      var num = Number(rawPct);
      var hasPct = rawPct !== undefined && rawPct !== null && rawPct !== '' && !isNaN(num);
      var pctNum = hasPct ? Math.max(0, Math.min(100, Math.round(num))) : null;
      var pctLabel = pctNum !== null ? (pctNum + '%') : '--%';
      var fillWidth = pctNum !== null ? (pctNum + '%') : '100%';
      var fillOpacity = pctNum !== null ? '1' : '0.25';
      return '<div class="glass-card big-usage-card" style="--accent-bar:' + m.color + '">' +
        '<div>' +
          '<div class="big-usage-top">' +
            '<span class="rank-medal">RANK #' + m.rank + '</span>' +
            '<img src="' + m.logo + '" alt="' + esc(m.name) + '" class="big-usage-logo ' + (m.invert ? 'invert-white' : '') + '" />' +
          '</div>' +
          '<div class="big-usage-title">' + esc(m.name) + '</div>' +
          '<div class="big-usage-role">' + esc(m.role) + '</div>' +
        '</div>' +
        '<div class="big-meter-box">' +
          '<div class="big-meter-row">' +
            '<span class="card-bar-meta">' + esc(m.windowLabel) + '</span>' +
            '<span class="big-meter-pct">' + pctLabel + '</span>' +
          '</div>' +
          '<div class="big-meter-bar"><div class="big-meter-fill" style="width:' + fillWidth + ';opacity:' + fillOpacity + '"></div></div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function loadLiveHooks() {
    if (hooks.usageUrl) {
      fetch(hooks.usageUrl)
        .then(function (r) { return r.json(); })
        .then(function (j) { usageState = j || {}; renderUsage(); })
        .catch(function () { renderUsage(); });
    } else {
      renderUsage();
    }

    if (hooks.homeUrl) {
      fetch(hooks.homeUrl)
        .then(function (r) { return r.json(); })
        .then(function (h) {
          var tesla = (h && h.tesla) ? h.tesla : {};
          var bat = tesla.battery ? (String(tesla.battery).indexOf('%') !== -1 ? String(tesla.battery) : (tesla.battery + '%')) : '--%';
          $('topTeslaPct').textContent = bat;
          $('labTeslaPct').textContent = bat;
          $('teslaStatusBadge').textContent = 'ONLINE';
          var parts = [tesla.status, tesla.range ? ('Range ' + tesla.range) : '', tesla.location].filter(Boolean);
          if (parts.length) $('labTeslaSub').textContent = parts.join(' \u00b7 ');
        })
        .catch(function () {
          $('topTeslaPct').textContent = '--%';
          $('labTeslaPct').textContent = '--%';
        });
    } else {
      $('topTeslaPct').textContent = '--%';
      $('labTeslaPct').textContent = '--%';
    }
  }

  function buildAppAnchor(a, cls, rowIdx, showLabel) {
    var nativeAttr = '';
    if (a.inputId) {
      nativeAttr = ' data-native-app="' + esc(a.appId) + '" data-native-input="' + esc(a.inputId) + '" data-launch-label="' + esc(a.name) + '"';
    } else if (a.appId && a.appId !== 'com.webos.app.browser') {
      nativeAttr = ' data-native-app="' + esc(a.appId) + '" data-launch-label="' + esc(a.name) + '"';
    }
    var imgCls = showLabel
      ? ('app-showcase-logo ' + (a.invert ? 'invert-white' : ''))
      : ('dock-logo ' + (a.cls || '') + ' ' + (a.invert ? 'invert-white' : ''));
    return '<a href="' + esc(a.url || '#hdmi1') + '" class="' + cls + ' focusable" data-row="' + rowIdx + '"' + nativeAttr + ' aria-label="' + esc(a.name) + '" title="' + esc(a.name) + '" style="--accent:' + a.accent + '">' +
      '<img src="' + esc(a.logo) + '" alt="' + esc(a.name) + '" class="' + imgCls.trim() + '" />' +
      (showLabel ? ('<span class="app-showcase-meta">' + esc(a.name) + '</span>') : '') +
    '</a>';
  }

  function renderApps() {
    $('overviewDock').innerHTML = APPS.map(function (a) {
      return buildAppAnchor(a, 'dock-square', 3, false);
    }).join('');
    $('appsFullGrid').innerHTML = APPS.map(function (a, idx) {
      return buildAppAnchor(a, 'app-showcase-tile', idx < 5 ? 2 : 3, true);
    }).join('');
    wireNativeLinks($('overviewDock'));
    wireNativeLinks($('appsFullGrid'));
  }

  function renderQuad(data) {
    var teams = Array.isArray(data.teams) ? data.teams : [];
    var fights = Array.isArray(data.fights) ? data.fights : [];
    var aiNews = Array.isArray(data.aiNews) ? data.aiNews : [];
    var g1 = teams[0];
    var g2 = teams[1];
    var f1 = fights[0];
    var a1 = aiNews[0];

    function gameTile(g, idx) {
      if (!g) return '<div class="quad-tile"><div class="quad-head"><span class="quad-kicker">GAME ' + idx + '</span></div><div class="quad-title">No scheduled game</div></div>';
      var cd = countdown(g.ts, g.state);
      var w = resolveWatch(g);
      return '<a href="' + esc(w.webUrl) + '" class="quad-tile focusable" data-row="2"' + linkAttrs(w.appId, w.appLabel) + '>' +
        '<div class="quad-head">' +
          '<span class="quad-kicker">' + esc(g.sport) + ' \u00b7 ' + esc(g.team) + '</span>' +
          '<span class="quad-pill ' + (cd.live ? 'live' : '') + '">' + esc(cd.text) + '</span>' +
        '</div>' +
        '<div class="quad-matchup">' +
          '<span class="quad-team">' + (g.selfLogo ? ('<img src="' + esc(g.selfLogo) + '" alt="' + esc(g.selfAbbr) + '" />') : '') + esc(g.selfAbbr) + '</span>' +
          '<span class="quad-vs">' + (g.homeAway === 'away' ? '@' : 'VS') + '</span>' +
          '<span class="quad-team">' + (g.oppLogo ? ('<img src="' + esc(g.oppLogo) + '" alt="' + esc(g.oppAbbr) + '" />') : '') + esc(g.oppAbbr) + '</span>' +
        '</div>' +
        '<div class="quad-foot">' +
          '<span>' + esc(g.liveScore || formatAz(g.date)) + '</span>' +
          '<span class="quad-cta">' + esc(w.appLabel) + ' &rarr;</span>' +
        '</div>' +
      '</a>';
    }

    function fightTile() {
      if (!f1) return '<div class="quad-tile"><div class="quad-head"><span class="quad-kicker">NEXT FIGHT</span></div><div class="quad-title">Checking fight schedule</div></div>';
      var cd = countdown(f1.ts, 'pre');
      var w = resolveWatch(f1);
      var pl = promoLogo(f1.promotion);
      return '<a href="' + esc(w.webUrl) + '" class="quad-tile focusable" data-row="2"' + linkAttrs(w.appId, w.appLabel) + '>' +
        '<div class="quad-head">' +
          '<span class="quad-kicker">NEXT FIGHT \u00b7 ' + esc(f1.promotion) + '</span>' +
          '<span class="quad-pill">' + esc(cd.text) + '</span>' +
        '</div>' +
        '<div class="quad-fight-mid">' +
          '<img src="' + pl.src + '" alt="' + esc(pl.alt) + '" class="quad-promo-logo" />' +
          '<div class="quad-title">' + esc(f1.title) + '</div>' +
        '</div>' +
        '<div class="quad-foot">' +
          '<span>' + esc(formatAz(f1.date)) + '</span>' +
          '<span class="quad-cta">' + esc(w.appLabel) + ' &rarr;</span>' +
        '</div>' +
      '</a>';
    }

    function aiTile() {
      if (!a1) return '<div class="quad-tile"><div class="quad-head"><span class="quad-kicker">THE RUNDOWN AI</span></div><div class="quad-title">Loading AI news</div></div>';
      return '<a href="' + esc(a1.url) + '" class="quad-tile focusable" data-row="2">' +
        '<div class="quad-head">' +
          '<span class="quad-kicker">TOP RUNDOWN AI</span>' +
          '<span class="quad-pill">' + esc(formatShortDate(a1.publishedAt)) + '</span>' +
        '</div>' +
        '<div class="quad-ai-mid">' +
          '<img src="' + esc(a1.image || 'assets/c44-glass-hero.webp') + '" alt="" class="quad-ai-thumb" onerror="this.src=\'assets/c44-glass-hero.webp\'" />' +
          '<div class="quad-title">' + esc(a1.title) + '</div>' +
        '</div>' +
        '<div class="quad-foot">' +
          '<span>The Rundown AI</span>' +
          '<span class="quad-cta">Read Story &rarr;</span>' +
        '</div>' +
      '</a>';
    }

    $('overviewQuad').innerHTML = gameTile(g1, 1) + gameTile(g2, 2) + fightTile() + aiTile();
    wireNativeLinks($('overviewQuad'));
  }
  function renderOverviewBottomPair(data) {
    var fleetList = Array.isArray(data.fleet) ? data.fleet : [];
    var fleetById = {};
    for (var i = 0; i < fleetList.length; i++) {
      if (fleetList[i] && fleetList[i].id) fleetById[fleetList[i].id] = fleetList[i];
    }
    var topIds = ['gemini-cli', 'claude-code', 'opencode'];
    var topThreeFleet = [];
    for (var k = 0; k < topIds.length; k++) {
      if (fleetById[topIds[k]]) topThreeFleet.push(fleetById[topIds[k]]);
    }

    $('overviewFleetRows').innerHTML = topThreeFleet.map(function (agent) {
      return '<a href="' + esc(agent.url) + '" class="pair-row focusable" data-row="5">' +
        '<div class="pair-logo-box"><img src="' + esc(agent.logo) + '" alt="' + esc(agent.name) + '" /></div>' +
        '<div class="pair-body">' +
          '<div class="pair-title-line">' +
            '<span class="pair-name">' + esc(agent.name) + '</span>' +
            '<span class="ver-tag">' + esc(agent.version) + '</span>' +
          '</div>' +
          '<div class="pair-summary">' + esc(agent.summary) + '</div>' +
        '</div>' +
        '<div class="pair-right">' +
          '<span>' + esc(formatShortDate(agent.publishedAt)) + '</span>' +
          '<span class="pair-watch">Notes &rarr;</span>' +
        '</div>' +
      '</a>';
    }).join('');

    var allFights = Array.isArray(data.fights) ? data.fights : [];
    var officialLogoFights = allFights.filter(function (f) {
      return /^(UFC|BKFC|BKB|LFA)$/i.test(String((f && f.promotion) || '').trim());
    });
    var remainingFights = allFights.filter(function (f) { return officialLogoFights.indexOf(f) === -1; });
    var radarFights = (officialLogoFights.length >= 3 ? officialLogoFights : officialLogoFights.concat(remainingFights)).slice(0, 3);

    $('overviewFightRows').innerHTML = radarFights.map(function (f) {
      var pl = promoLogo(f.promotion);
      var cd = countdown(f.ts, 'pre');
      var w = resolveWatch(f);
      return '<a href="' + esc(w.webUrl) + '" class="pair-row focusable" data-row="5"' + linkAttrs(w.appId, w.appLabel) + '>' +
        '<div class="pair-logo-box"><img src="' + pl.src + '" alt="' + esc(pl.alt) + '" /></div>' +
        '<div class="pair-body">' +
          '<div class="pair-title-line">' +
            '<span class="pair-name">' + esc(f.title) + '</span>' +
            '<span class="ver-tag">' + esc(cd.text) + '</span>' +
          '</div>' +
          '<div class="pair-summary">' + esc(formatAz(f.date)) + ' &middot; ' + esc(f.network) + '</div>' +
        '</div>' +
        '<div class="pair-right">' +
          '<span>' + esc(f.promotion) + '</span>' +
          '<span class="pair-watch">' + esc(w.appLabel) + ' &rarr;</span>' +
        '</div>' +
      '</a>';
    }).join('');

    wireNativeLinks($('overviewFightRows'));
  }

  function renderSportsTab(data) {
    var rawTeams = Array.isArray(data.teams) ? data.teams : [];
    var teams = rawTeams.filter(function (t) { return t && t.sport !== 'NCAAB'; }).slice(0, 6);
    $('sportsTeamsGrid').innerHTML = teams.map(function (g, i) {
      var cd = countdown(g.ts, g.state);
      var w = resolveWatch(g);
      return '<a href="' + esc(w.webUrl) + '" class="sport-row-card focusable" data-row="' + (i + 2) + '"' + linkAttrs(w.appId, w.appLabel) + '>' +
        '<div class="sport-logos-pair">' +
          (g.selfLogo ? ('<img src="' + esc(g.selfLogo) + '" alt="' + esc(g.selfAbbr) + '" />') : '') +
          '<span class="sport-vs">' + (g.homeAway === 'away' ? '@' : 'VS') + '</span>' +
          (g.oppLogo ? ('<img src="' + esc(g.oppLogo) + '" alt="' + esc(g.oppAbbr) + '" />') : '') +
        '</div>' +
        '<div class="pair-body">' +
          '<div class="pair-title-line">' +
            '<span class="pair-name">' + esc(g.liveScore || g.fullTitle || (g.team + ' ' + g.title)) + '</span>' +
            '<span class="ver-tag">' + esc(g.sport) + '</span>' +
          '</div>' +
          '<div class="pair-summary">' + esc(formatAz(g.date)) + ' &middot; ' + esc(g.network) + '</div>' +
        '</div>' +
        '<div class="pair-right">' +
          '<span>' + esc(cd.text) + '</span>' +
          '<span class="pair-watch">' + esc(w.appLabel) + ' &rarr;</span>' +
        '</div>' +
      '</a>';
    }).join('');

    var fights = (Array.isArray(data.fights) ? data.fights : []).slice(0, 6);
    $('sportsFightsGrid').innerHTML = fights.map(function (f, i) {
      var pl = promoLogo(f.promotion);
      var cd = countdown(f.ts, 'pre');
      var w = resolveWatch(f);
      return '<a href="' + esc(w.webUrl) + '" class="sport-row-card focusable" data-row="' + (i + 2) + '"' + linkAttrs(w.appId, w.appLabel) + '>' +
        '<div class="pair-logo-box"><img src="' + pl.src + '" alt="' + esc(pl.alt) + '" /></div>' +
        '<div class="pair-body">' +
          '<div class="pair-title-line">' +
            '<span class="pair-name">' + esc(f.title) + '</span>' +
            '<span class="ver-tag">' + esc(f.promotion) + '</span>' +
          '</div>' +
          '<div class="pair-summary">' + esc(formatAz(f.date)) + ' &middot; ' + esc(f.network) + '</div>' +
        '</div>' +
        '<div class="pair-right">' +
          '<span>' + esc(cd.text) + '</span>' +
          '<span class="pair-watch">' + esc(w.appLabel) + ' &rarr;</span>' +
        '</div>' +
      '</a>';
    }).join('');

    wireNativeLinks($('sportsTeamsGrid'));
    wireNativeLinks($('sportsFightsGrid'));
  }

  function renderAiUpdatesTab(data) {
    var fleet = (Array.isArray(data.fleet) ? data.fleet : []).slice(0, 8);
    $('fleetEightGrid').innerHTML = fleet.map(function (agent, idx) {
      var inv = agent.id === 'codex-cli';
      return '<a href="' + esc(agent.url) + '" class="fleet-card focusable" data-row="' + (Math.floor(idx / 2) + 2) + '">' +
        '<div class="fleet-card-head">' +
          '<div class="fleet-brand">' +
            '<img src="' + esc(agent.logo) + '" alt="' + esc(agent.name) + '" class="' + (inv ? 'invert-white' : '') + '" />' +
            '<span class="fleet-brand-name">' + esc(agent.name) + '</span>' +
          '</div>' +
          '<span class="ver-tag">' + esc(agent.version) + '</span>' +
        '</div>' +
        '<div class="fleet-desc">' + esc(agent.summary) + '</div>' +
        '<div class="fleet-foot">' +
          '<span>' + esc(formatShortDate(agent.publishedAt)) + '</span>' +
          '<span class="pair-watch">Release Notes &rarr;</span>' +
        '</div>' +
      '</a>';
    }).join('');

    var news = (Array.isArray(data.aiNews) ? data.aiNews : []).slice(0, 4);
    $('rundownFullList').innerHTML = news.map(function (item, idx) {
      return '<a href="' + esc(item.url) + '" class="rundown-row focusable" data-row="' + (idx + 2) + '">' +
        '<img src="' + esc(item.image || 'assets/c44-glass-hero.webp') + '" alt="" onerror="this.src=\'assets/c44-glass-hero.webp\'" />' +
        '<div class="pair-body">' +
          '<div class="pair-name">' + esc(item.title) + '</div>' +
          '<div class="pair-summary">' + esc(item.summary) + '</div>' +
        '</div>' +
      '</a>';
    }).join('');
  }

  function loadFeeds() {
    fetch('data/feeds.json?t=' + Date.now())
      .then(function (r) { return r.json(); })
      .then(function (data) {
        feedsData = data;
        renderQuad(data);
        renderOverviewBottomPair(data);
        renderSportsTab(data);
        renderAiUpdatesTab(data);
        if (data.updatedAt && $('sportsUpdatedMeta')) {
          $('sportsUpdatedMeta').textContent = 'SYNCED \u00b7 ' + formatShortDate(data.updatedAt);
        }
      })
      .catch(function () {
        toast('Showing cached Channel44 stage');
      });
  }

  qsa('.seg-tab').forEach(function (btn) {
    btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-tab')); });
  });
  qsa('[data-goto-tab]').forEach(function (btn) {
    btn.addEventListener('click', function () { switchTab(btn.getAttribute('data-goto-tab')); });
  });

  if ($('btnFullscreen')) $('btnFullscreen').addEventListener('click', toggleFullscreen);
  if ($('btnTeslaTop')) $('btnTeslaTop').addEventListener('click', function () { switchTab('homelab'); });
  wireNativeLinks(document);

  if ($('btnRefreshNow')) {
    $('btnRefreshNow').addEventListener('click', function () {
      loadFeeds(); loadWeather(); loadSchedule(); loadLiveHooks(); checkTvBridge();
      toast('Refreshed live Channel44 feeds & schedule');
    });
  }

  if ($('inputHomeUrl')) $('inputHomeUrl').value = hooks.homeUrl || '';
  if ($('inputUsageUrl')) $('inputUsageUrl').value = hooks.usageUrl || '';
  if ($('inputScheduleUrl')) $('inputScheduleUrl').value = hooks.scheduleUrl || '';

  if ($('hooksForm')) {
    $('hooksForm').addEventListener('submit', function (e) {
      e.preventDefault();
      hooks = {
        homeUrl: $('inputHomeUrl').value.trim(),
        usageUrl: $('inputUsageUrl').value.trim(),
        scheduleUrl: $('inputScheduleUrl').value.trim()
      };
      try { localStorage.setItem(STORE_KEY, JSON.stringify(hooks)); } catch (err) {}
      loadLiveHooks(); loadSchedule();
      toast('Saved Home Lab live URL hooks');
    });
  }

  document.addEventListener('keydown', function (e) {
    var activeEl = document.activeElement;
    var tag = activeEl && activeEl.tagName ? String(activeEl.tagName).toUpperCase() : '';
    var inInput = tag === 'INPUT' || tag === 'TEXTAREA';

    if (!inInput && (e.key === 'f' || e.key === 'F')) { e.preventDefault(); toggleFullscreen(); return; }
    if (!inInput && /^[1-6]$/.test(e.key)) { switchTab(TABS[Number(e.key) - 1]); return; }
    if (inInput || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].indexOf(e.key) === -1) return;

    var visibleFocusables = qsa('.focusable').filter(function (el) { return el.offsetParent !== null; });
    if (!visibleFocusables.length) return;

    if (!activeEl || visibleFocusables.indexOf(activeEl) === -1) {
      e.preventDefault();
      visibleFocusables[0].focus();
      return;
    }

    e.preventDefault();
    var r0 = activeEl.getBoundingClientRect();
    var cx0 = r0.left + r0.width / 2;
    var cy0 = r0.top + r0.height / 2;

    var best = null;
    for (var i = 0; i < visibleFocusables.length; i++) {
      var el = visibleFocusables[i];
      if (el === activeEl) continue;
      var r = el.getBoundingClientRect();
      var dx = (r.left + r.width / 2) - cx0;
      var dy = (r.top + r.height / 2) - cy0;
      if (e.key === 'ArrowRight' && dx <= 8) continue;
      if (e.key === 'ArrowLeft' && dx >= -8) continue;
      if (e.key === 'ArrowDown' && dy <= 8) continue;
      if (e.key === 'ArrowUp' && dy >= -8) continue;
      var primary = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? Math.abs(dx) : Math.abs(dy);
      var ortho = (e.key === 'ArrowLeft' || e.key === 'ArrowRight') ? Math.abs(dy) * 2.4 : Math.abs(dx) * 0.65;
      var score = primary + ortho;
      if (!best || score < best.score) best = { el: el, score: score };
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
  checkTvBridge();
})();
