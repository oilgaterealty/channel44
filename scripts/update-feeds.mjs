import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.join(__dirname, '..', 'data', 'feeds.json');
const H = { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36' };

async function getText(url, ms = 12000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try {
    const r = await fetch(url, { headers: H, signal: c.signal, redirect: 'follow' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally { clearTimeout(t); }
}
const getJson = async (u) => JSON.parse(await getText(u));
const clean = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#8217;/g, "'").replace(/&#8211;|&ndash;/g, '–').replace(/&#8212;|&mdash;/g, '—').replace(/\s+/g, ' ').trim();

function mapWatch(net, fallbackUrl = null) {
  const n = String(net || '').toLowerCase();
  if (n.includes('cbs') || n.includes('paramount')) return { appId: 'com.webos.app.browser', appLabel: 'Paramount+ Live TV', webUrl: 'https://www.paramountplus.com/live-tv/' };
  if (n.includes('fox') || n.includes('fs1') || n.includes('fs2') || n.includes('btn') || n.includes('big ten')) return { appId: 'com.webos.app.browser', appLabel: 'FOX Sports Live', webUrl: 'https://www.foxsports.com/live' };
  if (n.includes('nbc') || n.includes('peacock')) return { appId: 'com.webos.app.browser', appLabel: 'Peacock Sports', webUrl: 'https://www.peacocktv.com/sports' };
  if (n.includes('espn') || n.includes('abc') || n.includes('disney')) return { appId: 'com.disney.disneyplus-prod', appLabel: 'ESPN Watch', webUrl: 'https://www.espn.com/watch/' };
  if (n.includes('prime') || n.includes('amazon')) return { appId: 'amazon', appLabel: 'Prime Video', webUrl: 'https://www.amazon.com/gp/video/storefront' };
  if (n.includes('max') || n.includes('tnt') || n.includes('tbs') || n.includes('trutv')) return { appId: 'com.wbd.stream', appLabel: 'Max', webUrl: 'https://www.max.com/' };
  if (n.includes('dazn')) return { appId: 'com.webos.app.browser', appLabel: 'DAZN', webUrl: 'https://www.dazn.com/' };
  if (n.includes('fight pass') || n.includes('vice')) return { appId: 'com.webos.app.browser', appLabel: 'UFC Fight Pass', webUrl: 'https://ufcfightpass.com/' };
  if (n.includes('triller') || n.includes('bally')) return { appId: 'com.webos.app.browser', appLabel: 'TrillerTV', webUrl: 'https://www.trillertv.com/' };
  if (n.includes('nba')) return { appId: 'com.webos.app.browser', appLabel: 'NBA Watch', webUrl: 'https://www.nba.com/watch' };
  if (n.includes('netflix')) return { appId: 'netflix', appLabel: 'Netflix', webUrl: 'https://www.netflix.com/' };
  if (n.includes('youtube')) return { appId: 'youtube.leanback.v4', appLabel: 'YouTube', webUrl: 'https://www.youtube.com/' };
  return { appId: 'com.webos.app.browser', appLabel: net || 'ESPN Watch', webUrl: fallbackUrl || 'https://www.espn.com/watch/' };
}

async function fetchRundownAI() {
  const xml = await getText('https://rss.beehiiv.com/feeds/2R3C6Bt5wj.xml');
  const out = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    if (out.length >= 8) break;
    const raw = m[1];
    const tag = (k) => clean((new RegExp(`<${k}[^>]*>([\\s\\S]*?)<\\/${k}>`, 'i').exec(raw) || [])[1] || '');
    const img = (/<enclosure[^>]+url=["']([^"']+)["']/i.exec(raw) || /<media:content[^>]+url=["']([^"']+)["']/i.exec(raw) || /<img[^>]+src=["'](https?:\/\/[^"']+)["']/i.exec(raw) || [])[1] || null;
    const title = tag('title');
    if (title) out.push({ source: 'The Rundown AI', title, summary: tag('description').slice(0, 170), image: img, url: tag('link') || 'https://www.therundown.ai/', publishedAt: tag('pubDate') ? new Date(tag('pubDate')).toISOString() : null });
  }
  return out;
}

async function fetchTeam(cfg) {
  const d = await getJson(cfg.url);
  const now = Date.now() - 4 * 3600000;
  return (d.events || []).map((ev) => {
    const ts = Date.parse(ev.date);
    const comp = (ev.competitions || [])[0] || {};
    const st = comp.status?.type || {};
    const bcast = (comp.broadcasts || []).flatMap((b) => b.media?.shortName ? [b.media.shortName] : (b.names || [])).filter(Boolean);
    const network = [...new Set(bcast)].join(' / ') || 'TBD';
    const comps = comp.competitors || [];
    const self = comps.find((c) => String(c.id) === String(cfg.teamId));
    const opp = comps.find((c) => String(c.id) !== String(cfg.teamId));
    const oppName = opp?.team?.shortDisplayName || opp?.team?.displayName || ev.shortName || ev.name;
    const liveScore = st.state === 'in' ? `${self?.team?.abbreviation || ''} ${self?.score?.displayValue ?? self?.score ?? ''} - ${opp?.score?.displayValue ?? opp?.score ?? ''} ${opp?.team?.abbreviation || ''} (${st.shortDetail || 'LIVE'})` : null;
    const selfLogo = self?.team?.logos?.[0]?.href || null; const oppLogo = opp?.team?.logos?.[0]?.href || null; return { team: cfg.label, sport: cfg.sport, badge: cfg.badge, color: cfg.color, selfAbbr: self?.team?.abbreviation || cfg.badge, oppAbbr: opp?.team?.abbreviation || oppName.slice(0,4).toUpperCase(), oppName, homeAway: self?.homeAway || 'home', selfLogo, oppLogo, title: `${self?.homeAway === 'home' ? 'vs' : '@'} ${oppName}`, fullTitle: ev.name || ev.shortName, date: ev.date, ts, state: st.state || 'pre', liveScore, network, watch: mapWatch(network, ev.links?.[0]?.href || null), url: ev.links?.[0]?.href || null };
  }).filter((e) => !Number.isNaN(e.ts) && (e.state === 'in' || (e.state === 'pre' && e.ts >= now))).sort((a, b) => a.ts - b.ts).slice(0, 3);
}

const range = (days = 90) => { const f = (d) => d.toISOString().slice(0, 10).replace(/-/g, ''); return `${f(new Date())}-${f(new Date(Date.now() + days * 86400000))}`; };

async function fetchEspnMma(league, label, defNet) {
  const d = await getJson(`https://site.api.espn.com/apis/site/v2/sports/mma/${league}/scoreboard?dates=${range(90)}`);
  const now = Date.now() - 6 * 3600000;
  return (d.events || []).map((ev) => {
    const ts = Date.parse(ev.date);
    const comp = (ev.competitions || [])[0] || {};
    const bcast = (comp.broadcasts || []).flatMap((b) => b.names || []).filter(Boolean);
    const network = [...new Set(bcast)].join(' / ') || defNet;
    return { promotion: label, title: ev.name || ev.shortName || `${label} Event`, date: ev.date, ts, network, watch: mapWatch(network, ev.links?.[0]?.href || null), url: ev.links?.[0]?.href || null };
  }).filter((e) => !Number.isNaN(e.ts) && e.ts >= now).sort((a, b) => a.ts - b.ts).slice(0, 3);
}

function parseLd(html, promotion, defNet, url) {
  const now = Date.now() - 12 * 3600000; const out = [];
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const p = JSON.parse(m[1]);
      for (const n of (Array.isArray(p) ? p : (p['@graph'] || [p]))) {
        if (!n || !String(n['@type'] || '').toLowerCase().includes('event')) continue;
        const ts = Date.parse(n.startDate);
        if (Number.isNaN(ts) || ts < now) continue;
        out.push({ promotion, title: clean(n.name || `${promotion} Event`), date: new Date(ts).toISOString(), ts, network: defNet, watch: mapWatch(defNet, n.url || url), url: n.url || url });
      }
    } catch {}
  }
  return out.sort((a, b) => a.ts - b.ts).slice(0, 3);
}

async function fetchRegexEvents(url, promotion, defNet, re, timeSuffix = ' 18:00:00 GMT-0700') {
  const html = await getText(url);
  const ld = parseLd(html, promotion, defNet, url);
  if (ld.length) return ld;
  const text = clean(html); const out = []; const seen = new Set(); const now = Date.now() - 12 * 3600000;
  for (const m of text.matchAll(re)) {
    const title = m[1].trim(); const ts = Date.parse(m[2].replace('.', '') + timeSuffix);
    if (Number.isNaN(ts) || ts < now || seen.has(title)) continue;
    seen.add(title);
    const network = promotion === 'ONE' ? (/Fight Night/i.test(title) ? 'Prime Video' : 'YouTube (ONE)') : defNet;
    out.push({ promotion, title, date: new Date(ts).toISOString(), ts, network, watch: mapWatch(network, url), url });
  }
  return out.sort((a, b) => a.ts - b.ts).slice(0, 3);
}

async function fetchBoxing() {
  const url = 'https://www.espn.com/boxing/story/_/id/12508267/boxing-schedule';
  const text = clean(await getText(url));
  const now = Date.now() - 12 * 3600000; const yr = new Date().getUTCFullYear();
  const out = []; const seen = new Set();
  for (const m of text.matchAll(/((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}):\s+([^.]{10,110}?)(?:\s*\(([^)]{2,35})\))?(?=\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}:|\s+Title|\s*$)/g)) {
    if (out.length >= 4) break;
    const ds = m[1].replace('.', '');
    let ts = Date.parse(`${ds}, ${yr} 19:00:00 GMT-0700`);
    if (ts < now - 30 * 86400000) ts = Date.parse(`${ds}, ${yr + 1} 19:00:00 GMT-0700`);
    const title = m[2].trim();
    if (Number.isNaN(ts) || ts < now || seen.has(title) || !/vs\.?/i.test(title)) continue;
    seen.add(title);
    const network = m[3] ? m[3].trim() : 'DAZN / ESPN+ / Prime';
    out.push({ promotion: 'BOXING', title, date: new Date(ts).toISOString(), ts, network, watch: mapWatch(network, url), url });
  }
  return out.sort((a, b) => a.ts - b.ts).slice(0, 3);
}

const safe = async (label, fn) => { try { return { ok: true, label, data: await fn() }; } catch (e) { return { ok: false, label, error: e.message, data: [] }; } };

async function fetchLfa() {
  try {
    const d = await getJson('https://www.lfa.com/wp-json/tribe/events/v1/events?per_page=5&status=publish');
    const now = Date.now() - 12 * 3600000;
    const out = (d.events || []).map((e) => {
      const ts = Date.parse(e.utc_start_date || e.start_date);
      return { promotion: 'LFA', title: clean(e.title), date: new Date(ts).toISOString(), ts, image: e.image?.url || null, network: 'VICE TV / FloCombat / UFC Fight Pass', watch: mapWatch('UFC Fight Pass / VICE', e.url || 'https://www.lfa.com/events'), url: e.url || 'https://www.lfa.com/events' };
    }).filter((e) => !Number.isNaN(e.ts) && e.ts >= now).sort((a, b) => a.ts - b.ts).slice(0, 3);
    if (out.length) return out;
  } catch {}
  return fetchEspnMma('lfa', 'LFA', 'UFC Fight Pass / VICE TV');
}
async function main() {
  const res = await Promise.all([
    safe('The Rundown AI', fetchRundownAI),
    safe('Ravens', () => fetchTeam({ label: 'Baltimore Ravens', sport: 'NFL', badge: 'BAL', color: '#7B4FA2', teamId: '33', url: 'https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/33/schedule' })),
    safe('76ers', () => fetchTeam({ label: 'Philadelphia 76ers', sport: 'NBA', badge: 'PHI', color: '#006BB6', teamId: '20', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/20/schedule' })),
    safe('Ohio State CFB', () => fetchTeam({ label: 'Ohio State Buckeyes', sport: 'NCAAF', badge: 'OSU', color: '#C8102E', teamId: '194', url: 'https://site.api.espn.com/apis/site/v2/sports/football/college-football/teams/194/schedule' })),
    safe('Ohio State MBB', () => fetchTeam({ label: 'Ohio State Buckeyes', sport: 'NCAAB', badge: 'OSU', color: '#C8102E', teamId: '194', url: 'https://site.api.espn.com/apis/site/v2/sports/basketball/mens-college-basketball/teams/194/schedule' })),
    safe('UFC', () => fetchEspnMma('ufc', 'UFC', 'ESPN+ / Disney+')),
    safe('LFA', fetchLfa),
    safe('Cage Warriors', () => fetchEspnMma('cage-warriors', 'CAGE WARRIORS', 'UFC Fight Pass')),
    safe('ONE', () => fetchRegexEvents('https://www.onefc.com/events/', 'ONE', 'Prime Video / YouTube', /(ONE\s+(?:Friday Fights|Fight Night|\d+)[^|]{0,50}?)\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+20\d{2})/gi, ' 17:00:00 GMT-0700')),
    safe('BKFC', () => fetchRegexEvents('https://www.bkfc.com/events', 'BKFC', 'DAZN / BKFC App', /(BKFC\s+(?:Fight Night|KnuckleMania|\d+)[^|]{0,55}?)\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+20\d{2})/gi)),
    safe('BKB', () => fetchRegexEvents('https://bkbbareknuckle.com/schedule/', 'BKB', 'Bally Sports Live / TrillerTV', /(BKB\s+\d+[^.]{0,45}?)\s+((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+20\d{2})/gi, ' 19:00:00 GMT-0700')),
    safe('Major Boxing', fetchBoxing),
  ]);
  const [rundown, ravens, sixers, osuFb, osuBb, ufc, lfa, cw, one, bkfc, bkb, boxing] = res;
  const payload = {
    updatedAt: new Date().toISOString(),
    aiNews: rundown.data,
    teams: [...ravens.data, ...sixers.data, ...osuFb.data, ...osuBb.data].sort((a, b) => a.ts - b.ts),
    fights: [...ufc.data, ...lfa.data, ...cw.data, ...one.data, ...bkfc.data, ...bkb.data, ...boxing.data].sort((a, b) => a.ts - b.ts),
    sourceHealth: res.map((r) => ({ label: r.label, ok: r.ok, count: r.data.length, ...(r.error ? { error: r.error } : {}) })),
  };
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2));
  console.log(JSON.stringify(payload.sourceHealth, null, 2));
}
main().catch((e) => { console.error(e); process.exit(1); });

