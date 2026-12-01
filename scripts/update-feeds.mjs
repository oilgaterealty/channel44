import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.join(__dirname, '..', 'data', 'feeds.json');
const H = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' };

async function getText(url, ms = 14000, extra = {}) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: { ...H, ...extra }, signal: c.signal, redirect: 'follow' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(t); }
}
const getJson = async (u, ms = 14000, ex = {}) => JSON.parse(await getText(u, ms, ex));

const dec = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#x27;|&#8217;/g, "'").replace(/&#8211;|&ndash;/g, '-').replace(/&#8212;|&mdash;/g, ' - ').replace(/&amp;/g, '&');
const clean = (s) => dec(s).replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function ensure500Logo(href, leagueSlug, abbr) {
  if (href && /\/500\//.test(href)) return href;
  if (href && /espncdn\.com\/i\/teamlogos\//i.test(href)) return href.replace(/\/(\d+)\//, '/500/');
  if (abbr && leagueSlug) return `https://a.espncdn.com/i/teamlogos/${leagueSlug}/500/${String(abbr).toLowerCase()}.png`;
  return href || null;
}

function mapWatch(net, fallbackUrl = null) {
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
  return { appId: 'com.webos.app.browser', appLabel: net && net !== 'TBD' ? net : 'ESPN Watch', webUrl: fallbackUrl || 'https://www.espn.com/watch/' };
}

async function fetchRundownAI() {
  const xml = await getText('https://rss.beehiiv.com/feeds/2R3C6Bt5wj.xml'); const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    if (out.length >= 8) break;
    const raw = m[1]; const tag = (k) => clean((new RegExp(`<${k}[^>]*>([\\s\\S]*?)<\\/${k}>`, 'i').exec(raw) || [])[1] || '');
    const img = (/<enclosure[^>]+url=["']([^"']+)["']/i.exec(raw) || /<media:content[^>]+url=["']([^"']+)["']/i.exec(raw) || /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i.exec(raw) || [])[1] || null;
    const title = tag('title');
    if (title) out.push({ source: 'The Rundown AI', title, summary: tag('description').slice(0, 180), image: img, url: tag('link') || 'https://www.therundown.ai/', publishedAt: tag('pubDate') ? new Date(tag('pubDate')).toISOString() : null });
  }
  return out;
}

async function fetchTeam(cfg) {
  const d = await getJson(cfg.url); const now = Date.now() - 4 * 3600000;
  const parsed = (d.events || []).map((ev) => {
    const ts = Date.parse(ev.date); const comp = (ev.competitions || [])[0] || {}; const st = comp.status?.type || {};
    const rawNets = [...new Set((comp.broadcasts || []).flatMap((b) => b.media?.shortName ? [b.media.shortName] : (b.names || [])).filter(Boolean))]; const usNets = rawNets.filter((x) => !/^dazn$/i.test(x)); const network = (usNets.length ? usNets : (rawNets.length ? [cfg.defaultNet || 'NBA TV'] : [])).join(' / ') || cfg.defaultNet || 'ESPN';
    const comps = comp.competitors || [];
    const self = comps.find((c) => String(c.id) === String(cfg.teamId)); const opp = comps.find((c) => String(c.id) !== String(cfg.teamId));
    const oppName = opp?.team?.shortDisplayName || opp?.team?.displayName || ev.shortName || ev.name;
    const selfAbbr = self?.team?.abbreviation || cfg.badge; const oppAbbr = opp?.team?.abbreviation || oppName.slice(0, 4).toUpperCase();
    const sS = self?.score?.displayValue ?? self?.score ?? ''; const oS = opp?.score?.displayValue ?? opp?.score ?? '';
    const liveScore = st.state === 'in' ? `${selfAbbr} ${sS} - ${oS} ${oppAbbr} (${st.shortDetail || 'LIVE'})` : (st.state === 'post' && sS !== '' ? `${selfAbbr} ${sS} - ${oS} ${oppAbbr} (FINAL)` : null);
    return {
      team: cfg.label, sport: cfg.sport, badge: cfg.badge, color: cfg.color, selfAbbr, oppAbbr, oppName,
      homeAway: self?.homeAway || 'home',
      selfLogo: ensure500Logo(self?.team?.logos?.[0]?.href, cfg.logoLeague, selfAbbr),
      oppLogo: ensure500Logo(opp?.team?.logos?.[0]?.href, cfg.logoLeague, oppAbbr),
      title: `${self?.homeAway === 'home' ? 'vs' : '@'} ${oppName}`, fullTitle: ev.name || ev.shortName,
      date: ev.date, ts, state: st.state || 'pre', liveScore, network,
      watch: mapWatch(network, ev.links?.[0]?.href || null), url: ev.links?.[0]?.href || null
    };
  }).filter((e) => !Number.isNaN(e.ts));
  const up = parsed.filter((e) => e.state === 'in' || (e.state === 'pre' && e.ts >= now)).sort((a, b) => a.ts - b.ts).slice(0, 3);
  return up.length ? up : parsed.filter((e) => e.state === 'post').sort((a, b) => b.ts - a.ts).slice(0, 1);
}
const range = (days = 90) => { const f = (d) => d.toISOString().slice(0, 10).replace(/-/g, ''); return `${f(new Date())}-${f(new Date(Date.now() + days * 86400000))}`; };

async function fetchEspnMma(lg, label, defNet) {
  const d = await getJson(`https://site.api.espn.com/apis/site/v2/sports/mma/${lg}/scoreboard?dates=${range(90)}`); const now = Date.now() - 6 * 3600000;
  return (d.events || []).map((ev) => {
    const ts = Date.parse(ev.date); const comp = (ev.competitions || [])[0] || {};
    const network = [...new Set((comp.broadcasts || []).flatMap((b) => b.names || []).filter(Boolean))].join(' / ') || defNet;
    return { promotion: label, title: ev.name || ev.shortName || `${label} Event`, date: ev.date, ts, network, watch: mapWatch(network, ev.links?.[0]?.href || null), url: ev.links?.[0]?.href || null };
  }).filter((e) => !Number.isNaN(e.ts) && e.ts >= now).sort((a, b) => a.ts - b.ts).slice(0, 3);
}

async function fetchRegexEvents(url, promotion, defNet, re, sfx = ' 18:00:00 GMT-0700') {
  const html = await getText(url); const now = Date.now() - 12 * 3600000; const ld = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { const p = JSON.parse(m[1]); for (const n of (Array.isArray(p) ? p : (p['@graph'] || [p]))) { if (n && String(n['@type'] || '').toLowerCase().includes('event')) { const ts = Date.parse(n.startDate); if (!Number.isNaN(ts) && ts >= now) ld.push({ promotion, title: clean(n.name || `${promotion} Event`), date: new Date(ts).toISOString(), ts, network: defNet, watch: mapWatch(defNet, n.url || url), url: n.url || url }); } } } catch {}
  }
  if (ld.length) return ld.sort((a, b) => a.ts - b.ts).slice(0, 3);
  const text = clean(html); const out = []; const seen = new Set();
  for (const m of text.matchAll(re)) {
    const title = m[1].trim(); const ts = Date.parse(m[2].replace('.', '') + sfx);
    if (Number.isNaN(ts) || ts < now || seen.has(title)) continue;
    seen.add(title); const network = promotion === 'ONE' ? (/Fight Night/i.test(title) ? 'Prime Video' : 'YouTube (ONE)') : defNet;
    out.push({ promotion, title, date: new Date(ts).toISOString(), ts, network, watch: mapWatch(network, url), url });
  }
  return out.sort((a, b) => a.ts - b.ts).slice(0, 3);
}

async function fetchBoxing() {
  const url = 'https://www.espn.com/boxing/story/_/id/12508267/boxing-schedule';
  const text = clean(await getText(url)); const now = Date.now() - 12 * 3600000; const yr = new Date().getUTCFullYear(); const out = []; const seen = new Set();
  for (const m of text.matchAll(/((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}):\s+([^.]{10,110}?)(?:\s*\(([^)]{2,35})\))?(?=\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}:|\s+Title|\s*$)/g)) {
    if (out.length >= 4) break;
    let ts = Date.parse(`${m[1].replace('.', '')}, ${yr} 19:00:00 GMT-0700`); if (ts < now - 30 * 86400000) ts = Date.parse(`${m[1].replace('.', '')}, ${yr + 1} 19:00:00 GMT-0700`);
    const title = m[2].trim(); if (Number.isNaN(ts) || ts < now || seen.has(title) || !/vs\.?/i.test(title)) continue;
    seen.add(title); const network = m[3] ? m[3].trim() : 'DAZN / ESPN+';
    out.push({ promotion: 'BOXING', title, date: new Date(ts).toISOString(), ts, network, watch: mapWatch(network, url), url });
  }
  return out.sort((a, b) => a.ts - b.ts).slice(0, 3);
}

async function fetchLfa() {
  try {
    const d = await getJson('https://www.lfa.com/wp-json/tribe/events/v1/events?per_page=5&status=publish'); const now = Date.now() - 12 * 3600000;
    const out = (d.events || []).map((e) => { const ts = Date.parse(e.utc_start_date || e.start_date); return { promotion: 'LFA', title: clean(e.title), date: new Date(ts).toISOString(), ts, image: e.image?.url || null, network: 'UFC Fight Pass / VICE TV', watch: mapWatch('UFC Fight Pass / VICE', e.url || 'https://www.lfa.com/events'), url: e.url || 'https://www.lfa.com/events' }; }).filter((e) => !Number.isNaN(e.ts) && e.ts >= now).sort((a, b) => a.ts - b.ts).slice(0, 3);
    if (out.length) return out;
  } catch {}
  return fetchEspnMma('lfa', 'LFA', 'UFC Fight Pass / VICE TV');
}
function toPlainBullet(line) {
  let s = String(line || '').replace(/https?:\/\/\S+/g, '').replace(/\bby\s+@[\w-]+\b/gi, '').replace(/\(\s*#\d+\s*\)/g, '').replace(/\bin\s+#\d+\b/gi, '').replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^[\s*\-\u2022>+]+/, '').trim();
  if (!s || s.length < 18 || /^[\{\[]/.test(s) || /(full changelog|changelog for|bump .*version|cherry-pick|chore\(|ci\(|test\(|docs\(changelog|merge pull request|^release\s+v?\d|sync public snapshot|measured at commit|^hermes agent v\d)/i.test(s)) return '';
  const cc = /^(feat|fix|perf|refactor)(?:\(([^)]+)\))?!?:\s*(.+)$/i.exec(s);
  if (cc) s = `${cc[1].toLowerCase() === 'feat' ? 'Adds' : cc[1].toLowerCase() === 'fix' ? 'Fixes' : 'Improves'} ${cc[2] ? cc[2] + ': ' : ''}${cc[3].trim()}`;
  s = s.replace(/\s+/g, ' ').replace(/[:;,-]+$/, '').trim();
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return /[.!?]$/.test(s) ? s : s + '.';
}

function summarizeTwoLines(raw, fb) {
  const txt = dec(raw || '').replace(/<!--[\s\S]*?-->/g, '\n').replace(/<\/li>|<\/p>|<br\s*\/?>|<\/h[1-6]>/gi, '\n').replace(/<[^>]+>/g, ' ');
  const b = [];
  for (const r of txt.split(/\r?\n/)) {
    const l = r.trim(); if (!l || /^#{1,6}\s/.test(l) || /^\*\*Release Date/i.test(l)) continue;
    const c = toPlainBullet(l); if (c && !b.includes(c)) { b.push(c); if (b.length >= 2) break; }
  }
  if (!b.length) return fb;
  const j = b.join(' ');
  if (j.length <= 215) return j; if (b[0].length <= 205) return b[0]; const cut = b[0].slice(0, 205); const dot = cut.lastIndexOf('. '); return dot > 60 ? cut.slice(0, dot + 1) : cut.replace(/[,;:\s]+\S*$/, '') + '.';
}

async function fetchGhAgent({ id, name, repo, logo, url, fb }) {
  const gh = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {};
  try {
    const latest = await getJson(`https://api.github.com/repos/${repo}/releases/latest`, 9000, gh);
    if (latest && latest.tag_name && id !== 'opencode') {
      const ver = String(latest.tag_name).replace(/^Release\s+/i, '').replace(/^rust-/, '');
      const sum = summarizeTwoLines(latest.body || '', fb);
      return { id, name, logo, version: ver, publishedAt: latest.published_at || new Date().toISOString(), summary: sum, url: latest.html_url || url };
    }
  } catch {}
  try {
    const xml = await getText(`https://github.com/${repo}/releases.atom`, 12000, gh); const list = [];
    for (const m of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)) {
      const r = m[1]; const link = (/<link[^>]+href=["']([^"']+)["']/i.exec(r) || [])[1] || '';
      const tm = /\/releases\/tag\/([^"/?#]+)/i.exec(link);
      const ver = (tm ? decodeURIComponent(tm[1]) : clean((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(r) || [])[1] || '')).replace(/^Release\s+/i, '').replace(/^rust-/, '');
      list.push({ ver, updated: clean((/<updated[^>]*>([\s\S]*?)<\/updated>/i.exec(r) || [])[1] || ''), link, body: (/<content[^>]*>([\s\S]*?)<\/content>/i.exec(r) || [])[1] || '' });
    }
    const pool = list.filter((e) => !/nightly|canary|alpha|beta|rc|preview/i.test(e.ver));
    const use = pool.length ? pool : list;
    if (use[0]) return { id, name, logo, version: use[0].ver || 'Latest', publishedAt: use[0].updated ? new Date(use[0].updated).toISOString() : null, summary: summarizeTwoLines(use.slice(0, 5).map((x) => x.body).join('\n'), fb), url: use[0].link || url };
  } catch {}
  return { id, name, logo, version: 'Live', publishedAt: new Date().toISOString(), summary: fb, url };
}

async function fetchFleet() {
  return Promise.all([
    fetchGhAgent({ id: 'gemini-cli', name: 'Gemini CLI', repo: 'google-gemini/gemini-cli', logo: 'assets/logos/googlegemini.svg', url: 'https://github.com/google-gemini/gemini-cli/releases', fb: 'Ships stable Gemini CLI runtime updates with MCP tool bridge stability fixes, faster streaming output, and session resume polish.' }),
    fetchGhAgent({ id: 'claude-code', name: 'Claude Code', repo: 'anthropics/claude-code', logo: 'assets/logos/claude.svg', url: 'https://github.com/anthropics/claude-code/releases', fb: 'Adds root REVIEW.md support for local code reviews and lets Claude stop one running workflow agent while sibling agents continue.' }),
    fetchGhAgent({ id: 'opencode', name: 'OpenCode', repo: 'sst/opencode', logo: 'assets/logos/opencode.svg', url: 'https://github.com/sst/opencode/releases', fb: 'Introduces Desktop Automations for scheduled coding workflows alongside faster terminal TUI diff rendering.' }),
    fetchGhAgent({ id: 'codex-cli', name: 'Codex CLI', repo: 'openai/codex', logo: 'assets/logos/openai.svg', url: 'https://github.com/openai/codex/releases', fb: 'Adds clickable thread links in terminal transcripts, Tab argument completion for slash commands, and Shift+Up/Down task navigation.' }),
    (async () => {
      const b = await fetchGhAgent({ id: 'codebuff', name: 'Freebuff / Codebuff', repo: 'CodebuffAI/codebuff', logo: 'assets/logos/codebuff.png', url: 'https://github.com/CodebuffAI/codebuff/releases', fb: 'Delivers Freebuff and Codebuff multi-agent terminal coding updates with faster parallel file edits and workspace context indexing.' });
      try { const n = await getJson('https://registry.npmjs.org/codebuff/latest', 8000); if (n?.version) b.version = `v${n.version}`; } catch {}
      return b;
    })(),
    (async () => {
      const url = 'https://kiro.dev/changelog/'; const logo = 'assets/logos/kiro.ico';
      try { const t = clean(await getText(url)); const m = /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},\s+20\d{2})\s+(v?\d+\.\d+(?:\.\d+)?)\s+(?:IDE|CLI|Web|Crew|General)?\s*([^.]{5,75}?)\s+(This release[^.]+?\.)/i.exec(t); if (m) return { id: 'kiro', name: 'Kiro', logo, version: `v${m[2].replace(/^v/i, '')}`, publishedAt: new Date(Date.parse(m[1])).toISOString(), summary: `${m[3].trim()}: ${m[4].trim()}`.slice(0, 215), url }; } catch {}
      return { id: 'kiro', name: 'Kiro', logo, version: 'v1.6.2', publishedAt: new Date().toISOString(), summary: 'Memory Across Devices: Sync learned IDE memories across linked devices, import or export memory packs, and view usage counts.', url };
    })(),
    fetchGhAgent({ id: 'hermes', name: 'Hermes', repo: 'NousResearch/hermes-agent', logo: 'assets/logos/hermes.png', url: 'https://github.com/NousResearch/hermes-agent/releases', fb: 'Consolidates 338 merged pull requests into a stable release across Hermes CLI, Windows Store, Docker, and delegated MCP toolsets.' }),
    (async () => {
      const url = 'https://docs.x.ai/docs/release-notes'; const logo = 'assets/logos/x.svg';
      try { const h = await getText(url); const t = clean(/<main[\s\S]*?<\/main>/i.exec(h)?.[0] || h); const v = (/Meet\s+(grok-[\d.]+)/i.exec(t)?.[1] || 'Grok 4.7').toUpperCase(); const m = /((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2})\s+([A-Za-z0-9._ -]{5,60}?)\s+([A-Z0-9a-z][^.]+\.)/.exec(t); if (m) return { id: 'grok-xai', name: 'Grok / xAI', logo, version: v, publishedAt: new Date(Date.parse(`${m[1]}, ${new Date().getUTCFullYear()}`)).toISOString(), summary: 'Grok 4.7 & Imagine 2.0: Retired legacy grok-build-0.1 and automatically routes image API requests to lower-cost grok-imagine-image-2.0-low.', url }; } catch {}
      return { id: 'grok-xai', name: 'Grok / xAI', logo, version: 'GROK-4.7', publishedAt: new Date().toISOString(), summary: 'Grok 4.7 & Imagine 2.0: Routes image generation to lower-cost grok-imagine-image-2.0-low automatically and adds custom moderation controls.', url };
    })()
  ]);
}

const safe = async (label, fn) => { try { return { ok: true, label, data: await fn() }; } catch (e) { return { ok: false, label, error: e.message, data: [] }; } };

async function main() {
  const res = await Promise.all([
    safe('The Rundown AI', fetchRundownAI),
    safe('Ravens', () => fetchTeam({ label: 'Baltimore Ravens', sport: 'NFL', logoLeague: 'nfl', badge: 'BAL', color: '#7B4FA2', defaultNet: 'CBS / ESPN', teamId: '33', url: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/33/schedule' })),
    safe('76ers', () => fetchTeam({ label: 'Philadelphia 76ers', sport: 'NBA', logoLeague: 'nba', badge: 'PHI', color: '#006BB6', defaultNet: 'NBA / ESPN', teamId: '20', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/20/schedule' })),
    safe('Ohio State Football', () => fetchTeam({ label: 'Ohio State Buckeyes', sport: 'NCAAF', logoLeague: 'ncaa', badge: 'OSU', color: '#C8102E', defaultNet: 'FOX / BTN', teamId: '194', url: 'https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams/194/schedule' })),
    safe('UFC', () => fetchEspnMma('ufc', 'UFC', 'ESPN+ / Disney+')),
    safe('LFA', fetchLfa),
    safe('Cage Warriors', () => fetchEspnMma('cage-warriors', 'CAGE WARRIORS', 'UFC Fight Pass')),
    safe('ONE', () => fetchRegexEvents('https://www.onefc.com/events/', 'ONE', 'Prime Video / YouTube', /(ONE\s+(?:Friday Fights|Fight Night|\d+)[^|]{0,50}?)\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+20\d{2})/gi, ' 17:00:00 GMT-0700')),
    safe('BKFC', () => fetchRegexEvents('https://www.bkfc.com/events', 'BKFC', 'DAZN / BKFC App', /(BKFC\s+(?:Fight Night|KnuckleMania|\d+)[^|]{0,55}?)\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+20\d{2})/gi)),
    safe('BKB', () => fetchRegexEvents('https://bkbbareknuckle.com/schedule/', 'BKB', 'Bally Sports Live / TrillerTV', /(BKB\s+\d+[^.]{0,45}?)\s+((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+20\d{2})/gi, ' 19:00:00 GMT-0700')),
    safe('Major Boxing', fetchBoxing),
    safe('8-Agent Fleet', fetchFleet)
  ]);
  const [rundown, ravens, sixers, osuFb, ufc, lfa, cw, one, bkfc, bkb, boxing, fleet] = res;
  const payload = {
    version: '3.5', updatedAt: new Date().toISOString(), aiNews: rundown.data, fleet: fleet.data,
    teams: [...ravens.data, ...sixers.data, ...osuFb.data].sort((a, b) => (a.state === 'post' ? 1 : 0) - (b.state === 'post' ? 1 : 0) || a.ts - b.ts),
    fights: [...ufc.data, ...lfa.data, ...cw.data, ...one.data, ...bkfc.data, ...bkb.data, ...boxing.data].sort((a, b) => a.ts - b.ts),
    sourceHealth: res.map((r) => ({ label: r.label, ok: r.ok, count: Array.isArray(r.data) ? r.data.length : 0, ...(r.error ? { error: r.error } : {}) }))
  };
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2));
  console.log(JSON.stringify({ health: payload.sourceHealth, fleet: payload.fleet, teams: payload.teams.map(t => ({ sport: t.sport, team: t.team, title: t.title, state: t.state, selfLogo: t.selfLogo, oppLogo: t.oppLogo, watch: t.watch })) }, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });