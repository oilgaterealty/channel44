const KEY = 'channel44_cfg_v1';
let cfg = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
let feeds = null, fightFilter = 'ALL', breakIdx = 0;

const APPS = [
  { name: 'Netflix', badge: 'N', bg: 'linear-gradient(135deg,#e50914,#8b0000)', appId: 'netflix', url: 'https://www.netflix.com/' },
  { name: 'Disney+', sub: 'ESPN Suite', badge: 'D+', bg: 'linear-gradient(135deg,#113ccf,#071a52)', appId: 'com.disney.disneyplus-prod', url: 'https://www.disneyplus.com/' },
  { name: 'HBO Max', badge: 'MAX', bg: 'linear-gradient(135deg,#2563eb,#0f172a)', appId: 'com.wbd.stream', url: 'https://play.max.com/' },
  { name: 'Prime Video', badge: 'PV', bg: 'linear-gradient(135deg,#00a8e1,#005a87)', appId: 'amazon', url: 'https://www.amazon.com/gp/video/storefront' },
  { name: 'YouTube', badge: '▶', bg: 'linear-gradient(135deg,#ff0000,#990000)', appId: 'youtube.leanback.v4', url: 'https://www.youtube.com/tv' },
  { name: 'Spotify', badge: '♫', bg: 'linear-gradient(135deg,#1db954,#0d6b2e)', appId: 'spotify-beehive', url: 'https://open.spotify.com/' },
  { name: 'LG Channels', badge: 'LG', bg: 'linear-gradient(135deg,#a50034,#5c001d)', appId: 'com.webos.app.lgchannels' },
  { name: 'Web Browser', badge: 'WEB', bg: 'linear-gradient(135deg,#475569,#1e293b)', appId: 'com.webos.app.browser', url: 'https://www.google.com/' },
  { name: 'BIA Academy', sub: 'Custom Link', badge: 'BIA', bg: 'linear-gradient(135deg,#f5b800,#b45309)', isBia: true },
  { name: 'Downloader', sub: 'Fire TV · HDMI 1', badge: 'DL', bg: 'linear-gradient(135deg,#f97316,#9a3412)', appId: 'com.webos.app.hdmi1', isInput: true },
];

const toast = (m) => { const e = document.getElementById('toast'); e.textContent = m; e.classList.add('show'); clearTimeout(window._t); window._t = setTimeout(() => e.classList.remove('show'), 2500); };

function launch({ appId, url, label }) {
  if (window.webOS?.service && appId) {
    window.webOS.service.request('luna://com.webos.applicationManager', { method: 'launch', parameters: { id: appId } });
    return toast(`Launching ${label || appId}…`);
  }
  if (url) { window.open(url, '_blank', 'noopener'); return; }
  toast(`${label || 'App'} launches natively on LG webOS`);
}

function renderDock() {
  const dock = document.getElementById('appDock'); dock.innerHTML = '';
  APPS.forEach((a) => {
    const b = document.createElement('button');
    b.className = 'app-tile focusable'; b.tabIndex = 0;
    const sub = a.isBia ? (cfg.biaUrl ? 'Saved Link' : 'Set URL in ⚙') : (a.sub || '');
    b.innerHTML = `<div class="app-badge" style="background:${a.bg}">${a.badge}</div><div class="app-name">${a.name}</div>${sub ? `<div class="app-sub">${sub}</div>` : ''}`;
    b.onclick = () => {
      if (a.isBia) { if (!cfg.biaUrl) { openSettings(); return toast('Paste your BIA Academy link once and Save'); } return launch({ url: cfg.biaUrl, label: 'BIA Academy' }); }
      launch({ appId: a.appId, url: a.url, label: a.name });
    };
    dock.appendChild(b);
  });
}

const fmtAz = (iso) => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ' : 'TBD';
function fmtCd(iso) {
  const d = Date.parse(iso) - Date.now(); if (Number.isNaN(d)) return ''; if (d <= 0) return 'NOW';
  const h = Math.floor(d / 3600000), days = Math.floor(h / 24);
  return days >= 1 ? `${days}d ${h % 24}h` : `${h}h ${Math.floor((d % 3600000) / 60000)}m`;
}
function renderAI() {
  const items = feeds?.aiNews || [];
  document.getElementById('aiMeta').textContent = items.length ? `${items.length} stories · feeds.json` : 'Updating…';
  document.getElementById('aiList').innerHTML = items.slice(0, 4).map((it) => `
    <a class="row focusable" href="${it.url}" target="_blank" rel="noopener" tabindex="0">
      <div class="row-left"><span class="tag">RUNDOWN</span><div style="min-width:0"><div class="row-title">${it.title}</div><div class="row-sub">${it.summary || it.source}</div></div></div>
      <div class="row-right"><span class="watch-btn">Read</span></div>
    </a>`).join('') || '<div class="row-sub">Waiting for feed refresh…</div>';
}

const PROMOS = ['ALL', 'UFC', 'LFA', 'CAGE WARRIORS', 'BKFC', 'BKB', 'ONE', 'BOXING'];
function renderFights() {
  const filt = document.getElementById('fightFilters');
  filt.innerHTML = PROMOS.map((p) => `<button class="chip focusable ${fightFilter === p ? 'active' : ''}" data-p="${p}" tabindex="0">${p === 'CAGE WARRIORS' ? 'CWFC' : p}</button>`).join('');
  filt.querySelectorAll('button').forEach((b) => { b.onclick = () => { fightFilter = b.dataset.p; renderFights(); }; });
  const all = feeds?.fights || [];
  const items = fightFilter === 'ALL' ? all : all.filter((f) => f.promotion === fightFilter);
  const list = document.getElementById('fightList');
  list.innerHTML = items.slice(0, 4).map((f) => `
    <div class="row focusable" tabindex="0" data-app="${f.watch?.appId || ''}" data-url="${f.watch?.webUrl || f.url || ''}" data-label="${f.title}">
      <div class="row-left"><span class="tag">${f.promotion}</span><div style="min-width:0"><div class="row-title">${f.title}</div><div class="row-sub">${fmtAz(f.date)} · ${f.network}</div></div></div>
      <div class="row-right"><span class="countdown">${fmtCd(f.date)}</span><span class="watch-btn">${f.watch?.appLabel || 'Watch'}</span></div>
    </div>`).join('') || `<div class="row-sub" style="padding:8px 4px">No upcoming ${fightFilter} events posted yet—checks every 4h.</div>`;
  list.querySelectorAll('.row').forEach((r) => { r.onclick = () => launch({ appId: r.dataset.app, url: r.dataset.url, label: r.dataset.label }); });
}

function renderTeams() {
  const list = document.getElementById('teamList');
  const items = feeds?.teams || [];
  list.innerHTML = items.slice(0, 4).map((g) => `
    <div class="row focusable" tabindex="0" data-app="${g.watch?.appId || ''}" data-url="${g.watch?.webUrl || g.url || ''}" data-label="${g.team}">
      <div class="row-left"><span class="tag" style="background:${g.color}28;color:#fff;border:1px solid ${g.color}66">${g.badge}</span><div style="min-width:0"><div class="row-title">${g.team} ${g.title}</div><div class="row-sub">${g.liveScore || `${fmtAz(g.date)} · ${g.network}`}</div></div></div>
      <div class="row-right">${g.state === 'in' ? '<span class="live-pill">LIVE</span>' : `<span class="countdown">${fmtCd(g.date)}</span>`}<span class="watch-btn">${g.watch?.appLabel || g.network}</span></div>
    </div>`).join('') || '<div class="row-sub">No upcoming games found.</div>';
  list.querySelectorAll('.row').forEach((r) => { r.onclick = () => launch({ appId: r.dataset.app, url: r.dataset.url, label: r.dataset.label }); });
}

async function renderLab() {
  let stats = [
    { k: 'House Temp', v: '—', s: 'Home Assistant hook' },
    { k: 'Lights', v: '—', s: 'Not connected yet' },
    { k: 'Tesla', v: '—', s: 'Location & battery ready' },
  ];
  if (cfg.labUrl) {
    try {
      const r = await fetch(cfg.labUrl);
      if (r.ok) {
        const d = await r.json();
        stats = [
          { k: 'House Temp', v: d.temp || '—', s: d.thermostat || 'Indoor' },
          { k: 'Lights', v: d.lightsOn ?? '—', s: d.lightsNote || 'Active rooms' },
          { k: 'Tesla', v: d.teslaLocation || '—', s: d.teslaBattery ? `${d.teslaBattery}%` : 'Connected' },
        ];
        document.getElementById('labMeta').textContent = 'Home Lab Live';
      }
    } catch { document.getElementById('labMeta').textContent = 'Lab bridge offline'; }
  }
  document.getElementById('labGrid').innerHTML = stats.map((s) => `<div class="stat-box"><div class="stat-k">${s.k}</div><div class="stat-v">${s.v}</div><div class="stat-s">${s.s}</div></div>`).join('');
  const clips = (cfg.clips || []).filter(Boolean);
  document.getElementById('spotMeta').textContent = `${clips.length + 1} clip(s) queued · Channel44 Bumper${clips.length ? ` + ${clips.length} custom` : ''}`;
}

function updateClock() {
  const n = new Date();
  document.getElementById('clockTime').textContent = n.toLocaleTimeString('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' });
  document.getElementById('clockDate').textContent = n.toLocaleDateString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric' });
}
async function updateWeather() {
  try {
    const d = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=33.3062&longitude=-111.8413&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=America%2FPhoenix&forecast_days=1')).json();
    document.getElementById('wxTemp').textContent = `${Math.round(d.current.temperature_2m)}°F`;
    document.getElementById('wxHiLo').textContent = `H ${Math.round(d.daily.temperature_2m_max[0])}° · L ${Math.round(d.daily.temperature_2m_min[0])}°`;
  } catch { document.getElementById('wxHiLo').textContent = 'Weather offline'; }
}
function openSettings() {
  document.getElementById('cfgBiaUrl').value = cfg.biaUrl || '';
  document.getElementById('cfgLabUrl').value = cfg.labUrl || '';
  document.getElementById('cfgClips').value = (cfg.clips || []).join('\n');
  document.getElementById('settingsModal').classList.add('open');
}
function playBreak() {
  const clips = [{ type: 'bumper' }, ...(cfg.clips || []).filter(Boolean).map((u) => ({ type: 'url', url: u }))];
  const item = clips[breakIdx % clips.length];
  const st = document.getElementById('breakStage');
  if (item.type === 'bumper') {
    st.innerHTML = `<div class="break-bumper"><img src="assets/c44-logo.svg" style="width:150px" /><div style="font-size:34px;font-weight:800;letter-spacing:.14em">CHANNEL<span style="color:var(--gold)">44</span></div><div style="color:var(--muted);font-size:15px">Your screen. Your commercials. Add clips in Settings.</div></div>`;
  } else {
    const yt = /(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(item.url);
    st.innerHTML = yt ? `<iframe src="https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0" allow="autoplay; fullscreen"></iframe>` : `<video src="${item.url}" autoplay controls playsinline></video>`;
  }
  document.getElementById('breakOverlay').classList.add('open');
}
document.getElementById('openSettingsBtn').onclick = openSettings;
document.getElementById('closeSettingsBtn').onclick = () => document.getElementById('settingsModal').classList.remove('open');
document.getElementById('saveSettingsBtn').onclick = () => {
  cfg = { biaUrl: document.getElementById('cfgBiaUrl').value.trim(), labUrl: document.getElementById('cfgLabUrl').value.trim(), clips: document.getElementById('cfgClips').value.split('\n').map((s) => s.trim()).filter(Boolean) };
  localStorage.setItem(KEY, JSON.stringify(cfg));
  document.getElementById('settingsModal').classList.remove('open');
  renderDock(); renderLab(); toast('Channel44 settings saved');
};
document.getElementById('openBreakBtn').onclick = playBreak;
document.getElementById('playSpotBtn').onclick = playBreak;
document.getElementById('nextBreakBtn').onclick = () => { breakIdx++; playBreak(); };
document.getElementById('closeBreakBtn').onclick = () => { document.getElementById('breakOverlay').classList.remove('open'); document.getElementById('breakStage').innerHTML = ''; };
document.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'Escape' || e.key === 'Backspace') { document.getElementById('settingsModal').classList.remove('open'); document.getElementById('breakOverlay').classList.remove('open'); document.getElementById('breakStage').innerHTML = ''; return; }
  if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
  const list = [...document.querySelectorAll('.focusable')].filter((el) => el.offsetParent !== null);
  const i = list.indexOf(document.activeElement); e.preventDefault();
  list[i === -1 ? 0 : (i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus();
});
(async () => {
  updateClock(); setInterval(updateClock, 15000);
  updateWeather(); setInterval(updateWeather, 900000);
  renderDock(); renderLab();
  try {
    feeds = await (await fetch('data/feeds.json?_=' + Date.now())).json();
    if (feeds.updatedAt) document.getElementById('statusSub').textContent = `Updated ${fmtAz(feeds.updatedAt)} · Free Live Feeds`;
  } catch { toast('Could not load feeds.json'); }
  renderAI(); renderFights(); renderTeams();
})();
