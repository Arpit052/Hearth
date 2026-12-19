/* Hearth server: serves the web app and keeps every device in sync.
   - Static files from this folder.
   - GET  /api/health          liveness check (used by Render and the keep-alive ping)
   - GET  /api/db              the data near the caller's chosen place (?lat=&lon=), as much as their access level allows
   - POST /api/patch           apply a change set (upserts / deletes / fields), then broadcast it
   - GET  /api/events          Server-Sent Events stream of patches, so screens update live
   Storage: Postgres when DATABASE_URL is set (survives restarts), otherwise a JSON file. */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 8080;
const ROOT = __dirname;
const COLLS = ['incidents', 'households', 'shelters', 'volunteers', 'teams', 'roads', 'news'];
const FIELDS = ['stock', 'demo'];
const MAX_BODY = 1_000_000;
const MAX_ITEM = 20_000, MAX_PER_COLL = 5000;
// Three levels of access. Residents need no code. Coordinators and rescue teams each have their own code,
// set in the hosting dashboard (COMMUNITY_CODE, RESCUE_CODE). The codes never appear in the app's files.
const COM_CODE = process.env.COMMUNITY_CODE || process.env.STAFF_CODE || '2026';
const OPS_CODE = process.env.RESCUE_CODE || '2027';
// the demo codes are only shown on the sign-in screen while the defaults are in use
const DEMO_CODES = !process.env.COMMUNITY_CODE && !process.env.STAFF_CODE && !process.env.RESCUE_CODE;
const roleOf = k => k && k === OPS_CODE ? 'ops' : k && k === COM_CODE ? 'com' : 'public';
// Residents may raise an SOS (or cancel their own) and report a road. Everything else needs a code.
const PUBLIC_COLLS = new Set(['incidents', 'roads']);
// Rescue teams and their dispatch status belong to the rescue side only.
const OPS_COLLS = new Set(['teams']);

/* ---------------- storage ---------------- */
const emptyDb = () => ({ incidents: [], households: [], shelters: [], volunteers: [], teams: [], roads: [], news: [], stock: { blankets: 0, food: 0, water: 0, meds: 0, heaters: 0 }, demo: false, _f: {} });
let state = { rev: 0, db: emptyDb() };
let pg = null;
const FILE = path.join(ROOT, 'data', 'db.json');

async function load() {
  if (process.env.DATABASE_URL) {
    const { Pool } = require('pg');
    pg = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.PGSSL === 'off' ? false : { rejectUnauthorized: false } });
    await pg.query('CREATE TABLE IF NOT EXISTS hearth_state (id int PRIMARY KEY, rev int NOT NULL, db jsonb NOT NULL)');
    const r = await pg.query('SELECT rev, db FROM hearth_state WHERE id = 1');
    if (r.rows[0]) state = { rev: r.rows[0].rev, db: Object.assign(emptyDb(), r.rows[0].db) };
    console.log('storage: postgres, rev', state.rev);
  } else {
    try { state = JSON.parse(fs.readFileSync(FILE, 'utf8')); state.db = Object.assign(emptyDb(), state.db); } catch (e) { /* first run */ }
    console.log('storage: file', FILE, 'rev', state.rev);
  }
}
let saving = null, saveAgain = false;
async function save() {
  if (saving) { saveAgain = true; return; }
  saving = (async () => {
    try {
      if (pg) await pg.query('INSERT INTO hearth_state (id, rev, db) VALUES (1, $1, $2) ON CONFLICT (id) DO UPDATE SET rev = $1, db = $2', [state.rev, state.db]);
      else { fs.mkdirSync(path.dirname(FILE), { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(state)); fs.renameSync(FILE + '.tmp', FILE); }
    } catch (e) { console.error('save failed', e.message); }
  })();
  await saving; saving = null;
  if (saveAgain) { saveAgain = false; save(); }
}

/* ---------------- merging ---------------- */
// Items carry _u (last-updated time). The newer copy wins, so two devices editing
// different incidents never overwrite each other.
function applyPatch(p, role) {
  const db = state.db, out = { upserts: {}, deletes: {}, fields: {} }, denied = [];
  const staff = role !== 'public', demo = p.demoLoad === true;
  // "Load demo neighbourhood" is open to everyone (judges, first-time visitors) but may only write sample records.
  const may = (c, it) => role === 'ops' || (role === 'com' && !OPS_COLLS.has(c)) || (demo && it && it.demo === true) || (!staff && PUBLIC_COLLS.has(c));
  for (const c of COLLS) {
    const ups = (p.upserts && Array.isArray(p.upserts[c])) ? p.upserts[c] : [];
    for (const it of ups) {
      if (!it || typeof it !== 'object' || Array.isArray(it) || typeof it.id !== 'string' || it.id.length > 64) continue;
      if (!may(c, it)) { denied.push(c); continue; }
      const pub = !staff && !(demo && it.demo === true);
      if (JSON.stringify(it).length > MAX_ITEM) { denied.push(c + ':too-large'); continue; }
      const i = db[c].findIndex(x => x.id === it.id);
      if (i < 0) {
        if (db[c].length >= MAX_PER_COLL) { denied.push(c + ':full'); continue; }
        if (c === 'incidents') { it.receivedAt = Date.now(); if (pub) { it.status = 'new'; delete it.assignee; } } // server clock, not the sender's
        if (c === 'roads' && pub) it.verified = false; // only a team or coordinator can verify a road
        db[c].push(it);
      }
      else if (pub && c === 'roads') { denied.push('roads:edit'); continue; }
      else if (pub && c === 'incidents' && (db[c][i].status !== it.status ? !['new', 'cancelled'].includes(it.status) : JSON.stringify(db[c][i].assignee || null) !== JSON.stringify(it.assignee || null))) { denied.push('incident-status'); continue; }
      else if (pub && c === 'incidents') { const cur = db[c][i]; if (cur.status === it.status) continue; if (!cur.key || it.key !== cur.key) { denied.push('incident-owner'); continue; } const last = Array.isArray(it.history) && it.history[it.history.length - 1]; db[c][i] = Object.assign({}, cur, { status: it.status, history: (cur.history || []).concat(last && last.text ? [{ t: Date.now(), text: String(last.text).slice(0, 200) }] : []), _u: it._u || Date.now() }); out.upserts[c] = (out.upserts[c] || []).concat([db[c][i]]); continue; } // only the device that raised the request (it holds the request's private key) can cancel it; nothing else changes
      else if ((it._u || 0) >= (db[c][i]._u || 0)) db[c][i] = it;
      else continue;
      (out.upserts[c] = out.upserts[c] || []).push(it);
    }
    const dels = (p.deletes && Array.isArray(p.deletes[c])) ? p.deletes[c] : [];
    const canDel = role === 'ops' || (role === 'com' && !OPS_COLLS.has(c));
    if (dels.length && !canDel && !demo) { denied.push(c + ':delete'); continue; }
    for (const id of dels) {
      const i = db[c].findIndex(x => x.id === id);
      if (i >= 0 && !canDel && db[c][i].demo !== true) { denied.push(c + ':delete'); continue; }
      if (i >= 0) { db[c].splice(i, 1); (out.deletes[c] = out.deletes[c] || []).push(id); }
    }
  }
  for (const f of FIELDS) {
    if (!p.fields || !(f in p.fields)) continue;
    if (!staff && !demo) { denied.push(f); continue; }
    const t = (p.fieldTimes && p.fieldTimes[f]) || Date.now();
    if (t >= (db._f[f] || 0)) { db[f] = p.fields[f]; db._f[f] = t; out.fields[f] = p.fields[f]; }
  }
  if (p.reset && role === 'ops') { const keep = state.db._f; state.db = emptyDb(); state.db._f = keep; out.reset = true; }
  state.rev++;
  return { out, denied: [...new Set(denied)] };
}

/* ---------------- where: every device only gets what is near the place it chose ----------------
   Each record carries a position (its own lat/lon, or areaLat/areaLon stamped from the sender's chosen place).
   A device sends its place with every read and live connection; records further than SCOPE_KM away are not sent,
   so towns using the same server never see or clash with each other's emergencies and updates. */
const SCOPE_KM = 60;
const kmBetween = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
// a device's own requests (?mine=) always reach it, wherever it is now looking
const whereOf = u => { const lat = parseFloat(u.searchParams.get('lat')), lon = parseFloat(u.searchParams.get('lon')); if (!(isFinite(lat) && isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) return null; return { lat, lon, mine: new Set((u.searchParams.get('mine') || '').split(',').filter(x => x && x.length <= 64).slice(0, 30)) }; };
const posOf = it => isFinite(it.lat) && isFinite(it.lon) ? [it.lat, it.lon] : isFinite(it.areaLat) && isFinite(it.areaLon) ? [it.areaLat, it.areaLon] : null;
const near = (it, w) => { if (!w || w.mine.has(it.id)) return true; const p = posOf(it); return !p || kmBetween(p[0], p[1], w.lat, w.lon) <= SCOPE_KM; };
function scopeDb(db, w) { if (!w) return db; const o = Object.assign({}, db); COLLS.forEach(c => o[c] = (db[c] || []).filter(it => near(it, w))); return o; }
function scopePatch(p, w) { if (!w || !p.upserts) return p; const o = Object.assign({}, p, { upserts: {} }); for (const c in p.upserts) o.upserts[c] = p.upserts[c].filter(it => near(it, w)); return o; }

/* ---------------- what each level may read ----------------
   Residents get what they need to stay safe (shelters, roads, updates, teams, the status of their own request)
   and nothing personal about anyone else: no household list, no phone numbers, no volunteer details,
   no other person's location or notes. */
const PUB_INC = ['id', 'type', 'status', 'createdAt', 'receivedAt', '_u', 'history', 'demo', 'source'];
function redactItem(c, it) {
  if (c === 'households') return { id: it.id, zone: it.zone, _u: it._u, _r: 1 };
  if (c === 'volunteers') return { id: it.id, available: it.available, _u: it._u, _r: 1 };
  if (c === 'incidents') { const o = { _r: 1 }; PUB_INC.forEach(k => { if (k in it) o[k] = it[k]; }); if (it.assignee) o.assignee = { kind: it.assignee.kind, name: it.assignee.name }; return o; }
  return it;
}
function redactDb(db) { const o = Object.assign({}, db); ['households', 'volunteers', 'incidents'].forEach(c => o[c] = (db[c] || []).map(it => redactItem(c, it))); return o; }
function redactPatch(p) { const o = Object.assign({}, p, { upserts: {} }); for (const c in p.upserts || {}) o.upserts[c] = p.upserts[c].map(it => redactItem(c, it)); return o; }

/* ---------------- live updates ---------------- */
const clients = new Set();
function broadcast(msg, except) {
  for (const c of clients) {
    if (c.id === except) continue;
    let patch = scopePatch(msg.patch, c.where); if (c.role === 'public') patch = redactPatch(patch);
    c.res.write(`data: ${JSON.stringify(Object.assign({}, msg, { patch }))}\n\n`);
  }
}
setInterval(() => { for (const c of clients) c.res.write(': ping\n\n'); }, 25000);

/* ---------------- static files ---------------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.md': 'text/markdown; charset=utf-8' };
const PRIVATE = /^\/(server\.js|package(-lock)?\.json|render\.yaml|data\/|node_modules\/|\.)/;
function serveStatic(req, res) {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  if (PRIVATE.test(p)) { res.writeHead(404); return res.end('Not found'); }
  const file = path.normalize(path.join(ROOT, p));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(file), long = /\.(woff2|jpg|png)$/.test(ext);
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Content-Length': st.size,
      'Cache-Control': long ? 'public, max-age=604800' : 'no-cache', ...SEC });
    fs.createReadStream(file).pipe(res);
  });
}

/* ---------------- http ---------------- */
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN', 'Permissions-Policy': 'geolocation=(self)' };
const json = (res, code, obj) => { res.writeHead(code, Object.assign({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, SEC)); res.end(JSON.stringify(obj)); };
const hits = new Map(), authHits = new Map(); // tiny per-IP limiters for writes and code attempts
function limited(req, max = 240, map = hits) {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(), now = Date.now();
  const h = map.get(ip) || { n: 0, t: now }; if (now - h.t > 60000) { h.n = 0; h.t = now; } h.n++; map.set(ip, h);
  return h.n > max;
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/health') return json(res, 200, { ok: true, rev: state.rev, clients: clients.size, storage: pg ? 'postgres' : 'file', uptime: Math.round(process.uptime()), demoCodes: DEMO_CODES ? { community: COM_CODE, rescue: OPS_CODE } : null,
    counts: Object.fromEntries(COLLS.map(c => [c, state.db[c].length])) });
  if (url.pathname === '/api/auth' && req.method === 'POST') {
    if (limited(req, 20, authHits)) return json(res, 429, { error: 'Too many tries. Wait a minute.' });
    return json(res, 200, { role: roleOf(req.headers['x-hearth-staff']) });
  }
  if (url.pathname === '/api/db' && req.method === 'GET') { const r = roleOf(req.headers['x-hearth-staff']); const db = scopeDb(state.db, whereOf(url)); return json(res, 200, { rev: state.rev, db: r === 'public' ? redactDb(db) : db }); }
  if (url.pathname === '/api/events' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    const c = { id: url.searchParams.get('id') || '', role: roleOf(url.searchParams.get('k')), where: whereOf(url), res };
    clients.add(c); res.write(`data: ${JSON.stringify({ hello: true, rev: state.rev })}\n\n`);
    req.on('close', () => clients.delete(c));
    return;
  }
  if (url.pathname === '/api/patch' && req.method === 'POST') {
    if (limited(req)) return json(res, 429, { error: 'Too many requests' });
    let body = '', big = false;
    req.on('data', d => { body += d; if (body.length > MAX_BODY) { big = true; req.destroy(); } });
    req.on('end', () => {
      if (big) return;
      let p; try { p = JSON.parse(body); } catch (e) { return json(res, 400, { error: 'Bad JSON' }); }
      // "Load demo neighbourhood" is an explicit, labelled action, so it may write sample records everywhere.
      const { out, denied } = applyPatch(p, roleOf(req.headers['x-hearth-staff'])); save();
      broadcast({ rev: state.rev, patch: out }, p.client);
      json(res, 200, { rev: state.rev, denied });
    });
    return;
  }
  if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'Not found' });
  serveStatic(req, res);
});

/* ---------------- keep-alive ----------------
   Render's free plan sleeps a service after 15 minutes without inbound traffic.
   The service pings its own public address every 10 minutes, which arrives as inbound traffic.
   An external monitor (UptimeRobot / cron-job.org) on /api/health is the backup. */
function keepAlive() {
  const base = process.env.RENDER_EXTERNAL_URL || process.env.KEEPALIVE_URL;
  if (!base) return;
  setInterval(() => { fetch(base.replace(/\/$/, '') + '/api/health').catch(() => {}); }, 10 * 60 * 1000);
  console.log('keep-alive: pinging', base, 'every 10 min');
}

// save before Render stops or redeploys the service
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, async () => { console.log(sig, 'saving'); try { await save(); if (pg) await pg.end(); } finally { process.exit(0); } });

load().then(() => server.listen(PORT, () => { console.log('Hearth on :' + PORT); keepAlive(); }))
  .catch(e => { console.error('startup failed', e); process.exit(1); });
