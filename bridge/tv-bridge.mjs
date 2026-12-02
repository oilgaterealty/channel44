// Channel44 V3.6 Local Native LG webOS TV Bridge (127.0.0.1:4444 -> Funnel /c44-tv)
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const PORT = Number(process.env.C44_BRIDGE_PORT || 4444);

const ALLOWED_APPS = new Set([
  'netflix', 'com.disney.disneyplus-prod', 'com.wbd.stream', 'amazon',
  'youtube.leanback.v4', 'spotify-beehive', 'hulu', 'com.apple.appletv', 'com.tubitv.ott.tubi', 'com.plutotv.app', 'com.webos.app.lgchannels',
  'com.webos.app.hdmi1', 'com.webos.app.hdmi2', 'com.webos.app.hdmi3',
  'com.webos.app.browser', 'com.channel44.app'
]);
const ALLOWED_INPUTS = new Set(['HDMI_1', 'HDMI_2', 'HDMI_3', 'HDMI_4']);

function isOriginAllowed(origin) {
  if (!origin) return false;
  if (origin === 'https://oilgaterealty.github.io' || origin === 'https://cronus44.tail5dfbca.ts.net') return true;
  if (/^https?:\/\/(127\.0\.0\.1|localhost|192\.168\.68\.\d+)(:\d+)?$/i.test(origin)) return true;
  return false;
}

function setCors(req, res) {
  const origin = req.headers.origin || '';
  res.setHeader('Access-Control-Allow-Origin', isOriginAllowed(origin) ? origin : 'https://oilgaterealty.github.io');
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
}

const normMac = (s) => {
  const m = /^([0-9a-f]{2})[:-]([0-9a-f]{2})[:-]([0-9a-f]{2})[:-]([0-9a-f]{2})[:-]([0-9a-f]{2})[:-]([0-9a-f]{2})$/i.exec(String(s || '').trim());
  return m ? m.slice(1).join(':').toLowerCase() : null;
};

async function findHostByMac(mac) {
  try {
    const { stdout } = await execFileAsync('arp', ['-a'], { timeout: 2000, windowsHide: true });
    for (const line of String(stdout || '').split(/\r?\n/)) {
      const m = /^\s*(\d+\.\d+\.\d+\.\d+)\s+([0-9a-f:-]{17})\s+/i.exec(line);
      if (m && normMac(m[2]) === mac) return m[1];
    }
  } catch (e) {}
  return null;
}

function loadTvTarget() {
  const tvDir = path.join(process.env.LOCALAPPDATA || '', 'Oilgate', 'MCP', 'tv');
  let host = '192.168.68.53', mac = 'a4:36:c7:95:a1:54', clientKey = '';
  try {
    const d = JSON.parse(fs.readFileSync(path.join(tvDir, 'devices.json'), 'utf8'));
    const rec = (d.devices || []).find((x) => x && x.name === 'living-room-tv') || (d.devices || [])[0];
    if (rec && rec.host) host = rec.host;
    if (rec && rec.mac) mac = normMac(rec.mac) || mac;
  } catch (e) {}
  try {
    const p = JSON.parse(fs.readFileSync(path.join(tvDir, 'pairing', 'living-room-tv.json'), 'utf8'));
    clientKey = p.clientKey || p['client-key'] || '';
    if (p.mac) mac = normMac(p.mac) || mac;
  } catch (e) {}
  return { host, mac, clientKey };
}

async function ssapCall(host, clientKey, uri, payload) {
  return await new Promise((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(`wss://${host}:3001`);
    const done = (err, val) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { ws.close(); } catch (e) {}
      if (err) reject(err); else resolve(val);
    };
    const timer = setTimeout(() => done(new Error('TV_TIMEOUT')), 2200);
    ws.onopen = () => {
      ws.send(JSON.stringify({ id: 'reg_1', type: 'register', payload: { forcePairing: false, pairingType: 'PROMPT', 'client-key': clientKey } }));
    };
    ws.onerror = () => done(new Error('TV_CLOSED'));
    ws.onclose = () => done(new Error('TV_CLOSED'));
    ws.onmessage = (ev) => {
      let m; try { m = JSON.parse(String(ev.data)); } catch (e) { return; }
      if (m.id === 'reg_1') {
        if (m.type === 'registered') ws.send(JSON.stringify({ id: 'cmd_1', type: 'request', uri: `ssap://${uri}`, payload }));
        else if (m.type === 'error' || (m.payload && m.payload.pairingType === 'PROMPT')) done(new Error('TV_AUTH_FAILED'));
      } else if (m.id === 'cmd_1') {
        if (m.type === 'error' || (m.payload && m.payload.returnValue === false)) done(new Error('TV_CMD_FAILED'));
        else done(null, { ok: true });
      }
    };
  });
}

async function runTvCommand(uri, payload) {
  const t = loadTvTarget();
  if (!t.clientKey) throw new Error('TV_NOT_PAIRED');
  try {
    return await ssapCall(t.host, t.clientKey, uri, payload);
  } catch (err) {
    const arpHost = t.mac ? await findHostByMac(t.mac) : null;
    if (arpHost && arpHost !== t.host) return await ssapCall(arpHost, t.clientKey, uri, payload);
    throw err;
  }
}

http.createServer(async (req, res) => {
  setCors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  const clean = (req.url || '/').split('?')[0].replace(/^\/c44-tv/, '') || '/';
  if (req.method === 'GET' && (clean === '/' || clean === '/health')) {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, service: 'channel44-tv-bridge', version: '3.6' }));
    return;
  }
  if (req.method === 'POST' && clean === '/launch') {
    if (!isOriginAllowed(req.headers.origin || '')) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'FORBIDDEN_ORIGIN' }));
      return;
    }
    let raw = '';
    for await (const ch of req) { raw += ch; if (raw.length > 4096) { res.writeHead(413); res.end(); return; } }
    let body = {}; try { body = JSON.parse(raw || '{}'); } catch (e) {}
    const inputId = String(body.inputId || '').trim();
    const appId = String(body.appId || '').trim();
    try {
      if (inputId && ALLOWED_INPUTS.has(inputId)) {
        try { await runTvCommand('tv/switchInput', { inputId }); }
        catch (e) { await runTvCommand('system.launcher/launch', { id: 'com.webos.app.' + inputId.toLowerCase().replace('_', '') }); }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, action: 'switchInput', target: inputId }));
        return;
      }
      if (appId && ALLOWED_APPS.has(appId)) {
        if (appId === 'com.webos.app.hdmi1') {
          try { await runTvCommand('tv/switchInput', { inputId: 'HDMI_1' }); }
          catch (e) { await runTvCommand('system.launcher/launch', { id: appId }); }
        } else {
          await runTvCommand('system.launcher/launch', { id: appId });
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true, action: 'launchApp', target: appId }));
        return;
      }
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: 'INVALID_TARGET' }));
    } catch (err) {
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error: String(err.message || 'TV_CLOSED').slice(0, 50) }));
    }
    return;
  }
  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ ok: false, error: 'NOT_FOUND' }));
}).listen(PORT, '127.0.0.1', () => console.log('c44-tv-bridge ready on ' + PORT));