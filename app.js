const KEY = 'channel44_cfg_v1';
let cfg = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
let feeds = null, fightFilter = 'ALL', breakIdx = 0, heroAction = null;

const APPS = [
  { name: 'Netflix', mark: 'NETFLIX', bg: 'linear-gradient(135deg,#b91c1c,#450a0a)', appId: 'netflix', url: 'https://www.netflix.com/' },
  { name: 'Disney+', tiny: 'ESPN Suite', mark: 'Disney+', bg: 'linear-gradient(135deg,#1d4ed8,#0c1e4a)', appId: 'com.disney.disneyplus-prod', url: 'https://www.disneyplus.com/' },
  { name: 'HBO Max', mark: 'MAX', bg: 'linear-gradient(135deg,#1e40af,#090d1a)', appId: 'com.wbd.stream', url: 'https://play.max.com/' },
  { name: 'Prime Video', mark: 'prime', bg: 'linear-gradient(135deg,#0284c7,#082f49)', appId: 'amazon', url: 'https://www.amazon.com/gp/video/storefront' },
  { name: 'YouTube', mark: '▶ YT', bg: 'linear-gradient(135deg,#dc2626,#450a0a)', appId: 'youtube.leanback.v4', url: 'https://www.youtube.com/tv' },
  { name: 'Spotify', mark: '♫', bg: 'linear-gradient(135deg,#16a34a,#052e16)', appId: 'spotify-beehive', url: 'https://open.spotify.com/' },
  { name: 'BIA Academy', tiny: 'Custom App', mark: 'BIA', bg: 'linear-gradient(135deg,#d97706,#451a03)', isBia: true },
  { name: 'LG Channels', mark: 'LG', bg: 'linear-gradient(135deg,#9f1239,#4c0519)', appId: 'com.webos.app.lgchannels' },
  { name: 'Web Browser', mark: 'WEB', bg: 'linear-gradient(135deg,#334155,#0f172a)', appId: 'com.webos.app.browser', url: 'https://www.google.com/' },
  { name: 'Downloader', tiny: 'Fire TV · HDMI 1', mark: 'DL', bg: 'linear-gradient(135deg,#ea580c,#431407)', appId: 'com.webos.app.hdmi1' },
];

const PROMO_COLORS = { UFC: '#ef4444', LFA: '#3b82f6', 'CAGE WARRIORS': '#f97316', BKFC: '#f5b800', BKB: '#eab308', ONE: '#facc15', BOXING: '#94a3b8' };
const toast = (m) => { const e = document.getElementById('toast'); e.textContent = m; e.classList.add('show'); clearTimeout(window._t); window._t = setTimeout(() => e.classList.remove('show'), 2500); };
const fmtAz = (iso) => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/Phoenix', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' AZ' : 'TBD';
function fmtCd(iso) {
  const d = Date.parse(iso) - Date.now(); if (Number.isNaN(d)) return ''; if (d <= 0) return 'NOW';
  const h = Math.floor(d / 3600000), days = Math.floor(h / 24);
  return days >= 1 ? `${days}d ${h % 24}h` : `${h}h ${Math.floor((d % 3600000) / 60000)}m`;
}
function launch({ appId, url, label }) {
  if (window.webOS?.service && appId) {
    window.webOS.service.request('luna://com.webos.applicationManager', { method: 'launch', parameters: { id: appId } });
    return toast(`Launching ${label || appId}…`);
  }
  if (url) { window.open(url, '_blank', 'noopener'); return; }
  toast(`${label || 'App'} launches natively on LG webOS`);
}
function setHero({ kicker, title, sub, glow, btnText, action }) {
  document.getElementById('heroKicker').textContent = kicker;
  document.getElementById('heroTitle').textContent = title;
  document.getElementById('heroSub').textContent = sub;
  document.getElementById('hero').style.setProperty('--hero-glow', glow || 'rgba(245,184,0,0.28)');
  document.getElementById('heroPrimaryBtn').textContent = btnText || 'Watch / Open';
  heroAction = action;
}
function renderApps() {
  const rail = document.getElementById('railApps'); rail.innerHTML = '';
  APPS.forEach((a) => {
    const b = document.createElement('button');
    b.className = 'app-card focusable'; b.tabIndex = 0; b.style.background = a.bg;
    const tiny = a.isBia ? (cfg.biaUrl ? 'Saved Link' : 'Set URL in ⚙') : (a.tiny || '');
    b.innerHTML = `<div class="app-mark">${a.mark}</div><div class="app-label">${a.name}</div>${tiny ? `<div class="app-tiny">${tiny}</div>` : ''}`;
    const go = () => {
      if (a.isBia) { if (!cfg.biaUrl) { openSettings(); return toast('Paste your BIA Academy link once and Save'); } return launch({ url: cfg.biaUrl, label: 'BIA Academy' }); }
      launch({ appId: a.appId, url: a.url, label: a.name });
    };
    b.onclick = go;
    b.onfocus = b.onmouseenter = () => setHero({ kicker: 'APP LAUNCHER', title: a.name, sub: tiny || 'Press Enter to open on Channel44.', glow: 'rgba(245,184,0,0.25)', btnText: `Open ${a.name}`, action: go });
    rail.appendChild(b);
  });
}
const PROMOS = ['ALL', 'UFC', 'LFA', 'CAGE WARRIORS', 'BKFC', 'BKB', 'ONE', 'BOXING'];
function renderFights() {
  const filt = document.getElementById('fightFilters');
  filt.innerHTML = PROMOS.map((p) => `<button class="chip focusable ${fightFilter === p ? 'active' : ''}" data-p="${p}" tabindex="0">${p === 'CAGE WARRIORS' ? 'CWFC' : p}</button>`).join('');
  filt.querySelectorAll('button').forEach((b) => { b.onclick = () => { fightFilter = b.dataset.p; renderFights(); }; });
  const all = feeds?.fights || [];
  const items = fightFilter === 'ALL' ? all : all.filter((f) => f.promotion === fightFilter);
  const rail = document.getElementById('railFights'); rail.innerHTML = '';
  if (!items.length) { rail.innerHTML = `<div class="media-card"><div class="mc-title">No ${fightFilter} cards posted yet</div><div class="mc-sub">Auto-checks every 4 hours.</div></div>`; return; }
  items.forEach((f, i) => {
    const col = PROMO_COLORS[f.promotion] || '#f5b800';
    const card = document.createElement('button');
    card.className = 'media-card focusable'; card.tabIndex = 0; card.style.setProperty('--accent', col); card.style.textAlign = 'left';
    card.innerHTML = `<div class="mc-top"><span class="mc-badge">${f.promotion}</span><span class="mc-cd">${fmtCd(f.date)}</span></div><div class="mc-title">${f.title}</div><div class="mc-foot"><span>${fmtAz(f.date)}</span><span class="mc-net">${f.watch?.appLabel || f.network}</span></div>`;
    const go = () => launch({ appId: f.watch?.appId, url: f.watch?.webUrl || f.url, label: f.title });
    card.onclick = go;
    const preview = () => setHero({ kicker: `${f.promotion} · ${fmtCd(f.date)} AWAY`, title: f.title, sub: `${fmtAz(f.date)} · Watch on ${f.network}`, glow: `${col}44`, btnText: `Watch (${f.watch?.appLabel || 'Open'})`, action: go });
    card.onfocus = card.onmouseenter = preview;
    if (i === 0 && fightFilter === 'ALL') preview();
    rail.appendChild(card);
  });
}

function renderTeams() {
  const rail = document.getElementById('railTeams'); rail.innerHTML = '';
  (feeds?.teams || []).forEach((g) => {
    const card = document.createElement('button');
    card.className = 'media-card focusable'; card.tabIndex = 0; card.style.setProperty('--accent', g.color || '#f5b800'); card.style.textAlign = 'left';
    card.innerHTML = `<div class="mc-top"><span class="mc-badge" style="background:${g.color}38">${g.badge} · ${g.sport}</span>${g.state === 'in' ? '<span class="mc-live">LIVE</span>' : `<span class="mc-cd">${fmtCd(g.date)}</span>`}</div><div class="mc-title">${g.team} ${g.title}</div><div class="mc-foot"><span>${g.liveScore || fmtAz(g.date)}</span><span class="mc-net">${g.network}</span></div>`;
    const go = () => launch({ appId: g.watch?.appId, url: g.watch?.webUrl || g.url, label: g.team });
    card.onclick = go;
    card.onfocus = card.onmouseenter = () => setHero({ kicker: `${g.sport} · ${g.state === 'in' ? 'LIVE NOW' : fmtCd(g.date) + ' AWAY'}`, title: `${g.team} ${g.title}`, sub: g.liveScore || `${fmtAz(g.date)} · ${g.network}`, glow: `${g.color}44`, btnText: `Watch (${g.watch?.appLabel || g.network})`, action: go });
    rail.appendChild(card);
  });
}

function renderAI() {
  const rail = document.getElementById('railAI'); rail.innerHTML = '';
  const items = feeds?.aiNews || [];
  document.getElementById('aiMeta').textContent = `${items.length} stories · feeds.json ready`;
  items.forEach((it) => {
    const card = document.createElement('a');
    card.className = 'media-card focusable'; card.href = it.url; card.target = '_blank'; card.rel = 'noopener'; card.tabIndex = 0;
    card.style.setProperty('--accent', '#f5b800');
    card.innerHTML = `<div class="mc-top"><span class="mc-badge">THE RUNDOWN AI</span></div><div class="mc-title">${it.title}</div><div class="mc-sub">${it.summary || ''}</div>`;
    card.onfocus = card.onmouseenter = () => setHero({ kicker: 'THE RUNDOWN AI', title: it.title, sub: it.summary || 'Open full story from The Rundown AI.', glow: 'rgba(245,184,0,0.28)', btnText: 'Read Story', action: () => window.open(it.url, '_blank', 'noopener') });
    rail.appendChild(card);
  });
}

async function renderLab() {
  let cards = [
    { k: 'HOUSE TEMP', v: 'Not Connected', s: 'Ready for Home Assistant thermostat', col: '#38bdf8' },
    { k: 'LIGHTS', v: 'Not Connected', s: 'Ready for Home Assistant lighting', col: '#facc15' },
    { k: 'TESLA LOCATION', v: 'Not Connected', s: 'Ready for TeslaMate / Fleet API', col: '#ef4444' },
  ];
  if (cfg.labUrl) {
    try {
      const d = await (await fetch(cfg.labUrl)).json();
      cards = [
        { k: 'HOUSE TEMP', v: d.temp || '—', s: d.thermostat || 'Indoor', col: '#38bdf8' },
        { k: 'LIGHTS', v: String(d.lightsOn ?? '—'), s: d.lightsNote || 'Active rooms', col: '#facc15' },
        { k: 'TESLA LOCATION', v: d.teslaLocation || '—', s: d.teslaBattery ? `${d.teslaBattery}% battery` : 'Connected', col: '#ef4444' },
      ];
      document.getElementById('labMeta').textContent = 'Home Lab Live';
    } catch { document.getElementById('labMeta').textContent = 'Home Lab bridge offline'; }
  }
  const clips = (cfg.clips || []).filter(Boolean);
  cards.push({ k: 'CHANNEL44 BREAKS', v: `${clips.length + 1} Clip(s) Ready`, s: 'Play your own commercials instead of LG ads', col: '#f5b800', isBreak: true });
  const rail = document.getElementById('railLab'); rail.innerHTML = '';
  cards.forEach((c) => {
    const el = document.createElement('button');
    el.className = 'media-card focusable'; el.tabIndex = 0; el.style.setProperty('--accent', c.col); el.style.textAlign = 'left';
    el.innerHTML = `<div class="mc-top"><span class="mc-badge">${c.k}</span></div><div class="mc-title">${c.v}</div><div class="mc-sub">${c.s}</div>`;
    el.onclick = () => c.isBreak ? playBreak() : openSettings();
    rail.appendChild(el);
  });
}

function updateClock() { document.getElementById('clockTime').textContent = new Date().toLocaleTimeString('en-US', { timeZone: 'America/Phoenix', hour: 'numeric', minute: '2-digit' }); }
async function updateWeather() {
  try {
    const d = await (await fetch('https://api.open-meteo.com/v1/forecast?latitude=33.3062&longitude=-111.8413&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=America%2FPhoenix&forecast_days=1')).json();
    document.getElementById('wxTemp').textContent = `${Math.round(d.current.temperature_2m)}°F`;
    document.getElementById('wxHiLo').textContent = `Chandler · H ${Math.round(d.daily.temperature_2m_max[0])}° L ${Math.round(d.daily.temperature_2m_min[0])}°`;
  } catch {}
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
    st.innerHTML = `<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:16px"><img src="assets/c44-logo.svg" style="width:160px"/><div style="font-size:40px;font-weight:800;letter-spacing:.16em">CHANNEL<span style="color:var(--gold)">44</span></div><div style="color:var(--muted);font-size:18px">Your screen. Your commercials. Add YouTube or MP4 clips in Settings.</div></div>`;
  } else {
    const yt = /(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(item.url);
    st.innerHTML = yt ? `<iframe src="https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0" allow="autoplay; fullscreen"></iframe>` : `<video src="${item.url}" autoplay controls playsinline></video>`;
  }
  document.getElementById('breakOverlay').classList.add('open');
}
document.getElementById('heroPrimaryBtn').onclick = () => heroAction && heroAction();
document.getElementById('heroBreakBtn').onclick = playBreak;
document.getElementById('openBreakBtn').onclick = playBreak;
document.getElementById('openSettingsBtn').onclick = openSettings;
document.getElementById('closeSettingsBtn').onclick = () => document.getElementById('settingsModal').classList.remove('open');
document.getElementById('saveSettingsBtn').onclick = () => {
  cfg = { biaUrl: document.getElementById('cfgBiaUrl').value.trim(), labUrl: document.getElementById('cfgLabUrl').value.trim(), clips: document.getElementById('cfgClips').value.split('\n').map((s) => s.trim()).filter(Boolean) };
  localStorage.setItem(KEY, JSON.stringify(cfg));
  document.getElementById('settingsModal').classList.remove('open');
  renderApps(); renderLab(); toast('Saved');
};
document.getElementById('nextBreakBtn').onclick = () => { breakIdx++; playBreak(); };
document.getElementById('closeBreakBtn').onclick = () => { document.getElementById('breakOverlay').classList.remove('open'); document.getElementById('breakStage').innerHTML = ''; };
document.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
  if (e.key === 'Escape' || e.key === 'Backspace') { document.getElementById('settingsModal').classList.remove('open'); document.getElementById('breakOverlay').classList.remove('open'); document.getElementById('breakStage').innerHTML = ''; return; }
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
  const rows = [[...document.querySelectorAll('#hero .focusable')], ...[...document.querySelectorAll('.rail-section')].map((s) => [...s.querySelectorAll('.rail .focusable')])].filter((r) => r.length);
  let rIdx = rows.findIndex((r) => r.includes(document.activeElement));
  let cIdx = rIdx >= 0 ? rows[rIdx].indexOf(document.activeElement) : 0;
  e.preventDefault();
  if (rIdx === -1) { rows[1]?.[0]?.focus(); return; }
  if (e.key === 'ArrowRight') cIdx = Math.min(rows[rIdx].length - 1, cIdx + 1);
  if (e.key === 'ArrowLeft') cIdx = Math.max(0, cIdx - 1);
  if (e.key === 'ArrowDown') { rIdx = Math.min(rows.length - 1, rIdx + 1); cIdx = Math.min(cIdx, rows[rIdx].length - 1); }
  if (e.key === 'ArrowUp') { rIdx = Math.max(0, rIdx - 1); cIdx = Math.min(cIdx, rows[rIdx].length - 1); }
  const target = rows[rIdx]?.[cIdx];
  if (target) { target.focus(); target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' }); }
});
(async () => {
  updateClock(); setInterval(updateClock, 15000);
  updateWeather(); setInterval(updateWeather, 900000);
  renderApps(); renderLab();
  try { feeds = await (await fetch('data/feeds.json?_=' + Date.now())).json(); } catch {}
  renderFights(); renderTeams(); renderAI();
})();
