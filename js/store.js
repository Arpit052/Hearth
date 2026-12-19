/* Hearth shared data layer.
   Served by server.js, every device shares one live store: changes go to the server and stream
   to all open screens. Opened without the server (file://, a static host), the browser itself is
   the store and open tabs still sync through BroadcastChannel. */
(function () {
  'use strict';
  const KEY = 'hearth.db.v2', SET = 'hearth.settings.v2', OUT = 'hearth.outbox.v2';
  const chan = ('BroadcastChannel' in window) ? new BroadcastChannel('hearth') : null;
  const listeners = [];

  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

  const empty = () => ({ v: 2, area: null, incidents: [], households: [], shelters: [], volunteers: [], teams: [], roads: [], news: [], stock: { blankets: 0, food: 0, water: 0, meds: 0, heaters: 0 }, demo: false });

  let db = read(KEY, null) || empty();
  const settings = Object.assign({ unit: 'F', num: '911', role: 'me', mine: [], card: {}, seenWelcome: false, check: {} }, read(SET, {}));

  function emit(src) { listeners.forEach(f => { try { f(src); } catch (e) { console.error(e); } }); }
  function commit() { write(KEY, db); if (chan) chan.postMessage({ t: 'db' }); emit('local'); if (sync.mode === 'live' || sync.mode === 'offline') sync.push(); }
  function saveSettings() { write(SET, settings); }

  if (chan) chan.onmessage = () => { db = read(KEY, db); sync.snapshot(); emit('remote'); };
  window.addEventListener('storage', e => { if (e.key === KEY) { db = read(KEY, db); emit('remote'); } });

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- multi-device sync (when served by server.js) ----------
     Only what changed is sent; the server merges by item id and newest edit,
     then streams the change to every other open screen. Without a server
     (GitHub Pages, file://) this stays off and the app works locally as before. */
  const COLLS = ['incidents', 'households', 'shelters', 'volunteers', 'teams', 'roads', 'news'], FIELDS = ['stock', 'demo'];
  const PEND = 'hearth.pending.v1', CID = uid0();
  function uid0() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  const key = () => { try { return sessionStorage.getItem('hearth.staffCode') || ''; } catch (x) { return ''; } };
  // residents receive other people's records with personal details removed (_r); their own request keeps what they typed
  // the place this device chose; the server only sends records near it, and new records are stamped with it
  const where = () => { const a = db.area || { lat: 46.7867, lon: -92.1005 }; return { lat: +a.lat, lon: +a.lon }; };
  const whereQ = () => { const w = where(), m = (settings.mine || []).slice(-30); return 'lat=' + w.lat.toFixed(4) + '&lon=' + w.lon.toFixed(4) + (m.length ? '&mine=' + encodeURIComponent(m.join(',')) : ''); };
  const keepMine = (it, local) => it && it._r && local ? Object.assign({}, local, it) : it;
  const sync = { mode: 'local', rev: 0, snap: null,
    snapshot() { const s = { c: {}, f: {} }; COLLS.forEach(c => { s.c[c] = new Map((db[c] || []).map(it => [it.id, JSON.stringify(it)])); }); FIELDS.forEach(f => s.f[f] = JSON.stringify(db[f])); this.snap = s; },
    diff() {
      if (!this.snap) this.snapshot();
      const now = Date.now(), p = { upserts: {}, deletes: {}, fields: {}, fieldTimes: {} }; let any = false;
      COLLS.forEach(c => { const old = this.snap.c[c], seen = new Set();
        (db[c] || []).forEach(it => { if (!it.id) it.id = uid0(); seen.add(it.id); if (!old.has(it.id) && !(isFinite(it.lat) && isFinite(it.lon)) && !isFinite(it.areaLat)) { const w = where(); it.areaLat = w.lat; it.areaLon = w.lon; } const prev = old.get(it.id), cur = JSON.stringify(it);
          if (prev !== cur) { it._u = now; old.set(it.id, JSON.stringify(it)); (p.upserts[c] = p.upserts[c] || []).push(it); any = true; } });
        [...old.keys()].forEach(id => { if (!seen.has(id)) { old.delete(id); (p.deletes[c] = p.deletes[c] || []).push(id); any = true; } }); });
      FIELDS.forEach(f => { const cur = JSON.stringify(db[f]); if (cur !== this.snap.f[f]) { this.snap.f[f] = cur; p.fields[f] = db[f]; p.fieldTimes[f] = now; any = true; } });
      return any ? p : null;
    },
    push() { const p = this.diff(); if (p) { if (this.demoNext) { p.demoLoad = true; this.demoNext = false; } const q = read(PEND, []); q.push(p); write(PEND, q); } this.drain(); },
    async drain() {
      if (this.draining) return; this.draining = true;
      try { let q = read(PEND, []);
        while (q.length) { const p = Object.assign({ client: CID }, q[0]);
          const hd = { 'Content-Type': 'application/json' }; if (key()) hd['X-Hearth-Staff'] = key();
          const r = await fetch('api/patch', { method: 'POST', headers: hd, body: JSON.stringify(p) });
          if (!r.ok) throw new Error(r.status); const res = await r.json(); this.rev = res.rev; q = read(PEND, []); q.shift(); write(PEND, q); if (res.denied && res.denied.length) { this.denied = res.denied; emit('denied'); this.pull().catch(() => {}); } }
        this.setMode('live');
      } catch (e) { this.setMode('offline'); setTimeout(() => this.drain(), 8000); }
      finally { this.draining = false; }
    },
    applyRemote(p) {
      if (p.reset) COLLS.forEach(c => db[c] = []);
      COLLS.forEach(c => { (p.upserts && p.upserts[c] || []).forEach(it => { const i = db[c].findIndex(x => x.id === it.id); if (i < 0) db[c].push(it); else if ((it._u || 0) >= (db[c][i]._u || 0)) db[c][i] = keepMine(it, db[c][i]); });
        (p.deletes && p.deletes[c] || []).forEach(id => { db[c] = db[c].filter(x => x.id !== id); }); });
      FIELDS.forEach(f => { if (p.fields && f in p.fields) db[f] = p.fields[f]; });
      this.snapshot(); write(KEY, db); if (chan) chan.postMessage({ t: 'db' }); emit('remote');
    },
    async pull() { const r = await fetch('api/db?' + whereQ(), { cache: 'no-store', headers: key() ? { 'X-Hearth-Staff': key() } : {} }); if (!r.ok) throw new Error(r.status); const s = await r.json();
      COLLS.forEach(c => { const old = new Map((db[c] || []).map(x => [x.id, x])); db[c] = (s.db[c] || []).map(it => keepMine(it, old.get(it.id))); }); FIELDS.forEach(f => { if (f in s.db) db[f] = s.db[f]; }); this.rev = s.rev; this.snapshot(); write(KEY, db); emit('remote'); },
    listen() { if (!('EventSource' in window)) return; if (this.es) this.es.close(); const es = this.es = new EventSource('api/events?id=' + CID + '&' + whereQ() + (key() ? '&k=' + encodeURIComponent(key()) : ''));
      es.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.hello) { if (m.rev !== this.rev && !read(PEND, []).length) this.pull().catch(() => {}); this.setMode('live'); this.drain(); return; }
        if (m.patch) { this.rev = m.rev; this.applyRemote(m.patch); } };
      es.onerror = () => this.setMode('offline'); },
    // after a code is accepted: fetch the full data this level may see and reconnect the live stream with it
    // after the person picks a new place: send anything pending, then load that place's data and listen there
    async rescope() { if (this.mode === 'local') return; try { await this.drain(); await this.pull(); } catch (e) {} this.listen(); },
    async rekey() { if (this.mode === 'local') return; try { await this.pull(); } catch (e) {} this.listen(); },
    setMode(m) { if (this.mode === m) return; this.mode = m; emit('sync'); },
    async start() {
      if (location.protocol === 'file:') return;
      try { const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); const r = await fetch('api/health', { cache: 'no-store', signal: c.signal }); clearTimeout(t);
        if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return; } catch (e) { return; }
      this.mode = 'live';
      if (read(PEND, []).length) await this.drain();
      try { await this.pull(); } catch (e) { this.setMode('offline'); }
      this.listen(); emit('sync');
    }
  };
  window.addEventListener('online', () => sync.mode !== 'local' && sync.drain());

  /* ---------- outbox: store-and-forward when offline ---------- */
  function submitIncident(inc, opts) {
    inc.id = inc.id || uid();
    // a private key only this device knows, so only the sender can cancel the request later
    if (!(opts && opts.notMine)) inc.key = inc.key || (crypto.getRandomValues ? Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('') : uid() + uid());
    inc.createdAt = inc.createdAt || Date.now();
    inc.status = 'new';
    inc.history = [{ t: Date.now(), text: 'Reported' }];
    if (!(opts && opts.notMine)) { settings.mine.push(inc.id); saveSettings(); }
    if (!navigator.onLine) {
      const ob = read(OUT, []); ob.push(inc); write(OUT, ob);
      emit('local');
      return { queued: true, id: inc.id };
    }
    db.incidents.push(inc); commit();
    return { queued: false, id: inc.id };
  }
  function outbox() { return read(OUT, []); }
  function flush() {
    const ob = read(OUT, []); if (!ob.length) return 0;
    ob.forEach(i => { i.history.push({ t: Date.now(), text: 'Sent after connection returned' }); db.incidents.push(i); });
    write(OUT, []); commit(); return ob.length;
  }
  window.addEventListener('online', flush);

  /* ---------- demo scenario, placed around the chosen area ---------- */
  function demoScenario(area) {
    const at = (dn, de) => ({ lat: area.lat + dn / 110.574, lon: area.lon + de / (111.32 * Math.cos(area.lat * Math.PI / 180)) });
    const now = Date.now(), min = 60000;
    // neighbourhood names that are true wherever the practice scenario is placed (homes sit north, south-east and in the centre)
    const Z = { ridge: 'North side', river: 'South-east side', old: 'Town centre' };
    const H = (label, zone, dn, de, o) => Object.assign({ id: uid(), demo: true, label: 'Sample: ' + label, zone, people: 2, insulation: 'average', type: 'house', indoor: 68, hoursOff: 0, status: 'unchecked', lastCheck: null, elderly: false, infant: false, disability: false, medicalPower: false, alone: false, noHeat: false, powerOut: false, lowFood: false, lowMeds: false }, at(dn, de), o);
    const households = [
      H('12 Ridge Rd', Z.ridge, 2.4, -0.6, { elderly: true, alone: true, people: 1, insulation: 'poor', powerOut: true, hoursOff: 3, status: 'unchecked' }),
      H('18 Ridge Rd', Z.ridge, 2.6, -0.2, { infant: true, people: 4, powerOut: true, hoursOff: 3, status: 'needs', lastCheck: now - 50 * min }),
      H('Lot 4, Pine Park', Z.ridge, 2.1, 0.5, { type: 'mobile', insulation: 'poor', powerOut: true, hoursOff: 3, people: 3, status: 'unchecked' }),
      H('7 Summit Ln', Z.ridge, 2.9, 0.3, { medicalPower: true, powerOut: true, hoursOff: 3, elderly: true, people: 2, status: 'critical', lastCheck: now - 20 * min }),
      H('22 Summit Ln', Z.ridge, 3.1, -0.4, { people: 3, powerOut: true, hoursOff: 3, insulation: 'good', status: 'safe', lastCheck: now - 90 * min }),
      H('3 Birch Way', Z.ridge, 2.2, -1.1, { disability: true, people: 2, powerOut: true, hoursOff: 3, lowMeds: true, status: 'needs', lastCheck: now - 120 * min }),
      H('41 River St', Z.river, -1.6, 1.2, { elderly: true, people: 2, noHeat: true, hoursOff: 6, status: 'unchecked' }),
      H('44 River St', Z.river, -1.7, 1.4, { people: 5, lowFood: true, status: 'needs', lastCheck: now - 200 * min }),
      H('9 Mill Ct, apt 2', Z.river, -1.3, 0.9, { type: 'apartment', people: 1, alone: true, elderly: true, status: 'safe', lastCheck: now - 40 * min }),
      H('15 Mill Ct', Z.river, -1.9, 0.7, { people: 4, status: 'safe', lastCheck: now - 60 * min }),
      H('2 Ferry Rd', Z.river, -2.2, 1.8, { infant: true, people: 3, status: 'unreachable', lastCheck: now - 30 * min }),
      H('60 Main St, apt 5', Z.old, 0.2, 0.1, { type: 'apartment', people: 2, status: 'safe', lastCheck: now - 35 * min }),
      H('8 Church Ln', Z.old, -0.3, -0.4, { elderly: true, alone: true, people: 1, status: 'safe', lastCheck: now - 80 * min }),
      H('27 Market St', Z.old, 0.4, 0.6, { people: 3, status: 'safe', lastCheck: now - 100 * min }),
      H('33 Market St', Z.old, 0.5, 0.8, { people: 2, lowFood: true, status: 'unchecked' }),
      H('5 Elm Row', Z.old, -0.1, 0.9, { people: 4, insulation: 'good', status: 'safe', lastCheck: now - 25 * min })
    ];
    const shelters = [
      Object.assign({ id: uid(), demo: true, name: 'Sample: Community Rec Center', capacity: 120, occupancy: 64, open: true, generator: true, pets: true, medical: false, verifiedAt: now - 25 * min }, at(0.3, -0.2)),
      Object.assign({ id: uid(), demo: true, name: 'Sample: High School Gym', capacity: 200, occupancy: 188, open: true, generator: true, pets: false, medical: true, verifiedAt: now - 70 * min }, at(-1.1, 0.4)),
      Object.assign({ id: uid(), demo: true, name: 'Sample: North Side Church Hall', capacity: 45, occupancy: 0, open: false, generator: false, pets: false, medical: false, verifiedAt: now - 300 * min }, at(2.5, 0.1))
    ];
    const volunteers = [
      Object.assign({ id: uid(), demo: true, name: 'Sample volunteer A', skills: ['4x4 vehicle', 'first aid'], available: true }, at(0.1, 0.3)),
      Object.assign({ id: uid(), demo: true, name: 'Sample volunteer B', skills: ['nurse'], available: true }, at(-1.4, 1.0)),
      Object.assign({ id: uid(), demo: true, name: 'Sample volunteer C', skills: ['4x4 vehicle', 'snow clearing'], available: true }, at(2.0, -0.8)),
      Object.assign({ id: uid(), demo: true, name: 'Sample volunteer D', skills: ['translation'], available: false }, at(0.6, 0.2))
    ];
    const teams = [
      Object.assign({ id: uid(), demo: true, name: 'Rescue 1 (fire & rescue)', kind: 'rescue', available: true }, at(0, 0)),
      Object.assign({ id: uid(), demo: true, name: 'Medic 2 (ambulance)', kind: 'medical', available: false }, at(-0.8, 0.2)),
      Object.assign({ id: uid(), demo: true, name: 'Plow crew A', kind: 'plow', available: false }, at(1.2, -0.3))
    ];
    const roads = [
      Object.assign({ id: uid(), demo: true, label: 'Sample: Ridge Rd at the bridge, drifts 4 ft', zone: Z.ridge, status: 'blocked', verified: true, reportedAt: now - 95 * min }, at(1.6, -0.3)),
      Object.assign({ id: uid(), demo: true, label: 'Sample: Summit Ln, tree down (unconfirmed)', zone: Z.ridge, status: 'blocked', verified: false, reportedAt: now - 15 * min }, at(2.8, 0.0)),
      Object.assign({ id: uid(), demo: true, label: 'Sample: River St, icy and one lane only', zone: Z.river, status: 'caution', verified: true, reportedAt: now - 60 * min }, at(-1.5, 1.1))
    ];
    const I = (type, mAgo, dn, de, o) => Object.assign({ id: uid(), type, people: 1, createdAt: now - mAgo * min, status: 'new', source: 'sos', demo: true, history: [{ t: now - mAgo * min, text: 'Reported' }] }, at(dn, de), o);
    const incidents = [
      I('hypothermia', 4, 2.4, -0.6, { confusion: true, vulnerable: { elderly: true }, locLabel: 'Sample: 12 Ridge Rd', note: 'Neighbour reports elderly man shivering hard, speech slurred. House has no power.' , source: 'report' }),
      I('vehicle', 38, 1.5, -0.5, { people: 3, hoursStuck: 3, vulnerable: { infant: true }, locLabel: 'Sample: Ridge Rd, south of bridge', note: 'Car in ditch, engine running 10 min/hr, baby on board.' }),
      I('medpower', 18, 2.9, 0.3, { vulnerable: { elderly: true }, locLabel: 'Sample: 7 Summit Ln', note: 'Home oxygen concentrator; backup battery about 2 hours.', source: 'welfare' }),
      I('noheat', 22, -1.6, 1.2, { people: 2, vulnerable: { elderly: true }, hoursUntilUnsafe: 5, locLabel: 'Sample: 41 River St', note: 'Furnace failed this morning.' }),
      I('supplies', 55, -1.7, 1.4, { people: 5, items: { food: 3, water: 2 }, locLabel: 'Sample: 44 River St', source: 'request', note: 'Out of food after 3 days; family of 5.' }),
      I('supplies', 70, 2.2, -1.1, { people: 2, noMeds: true, vulnerable: { disability: true }, items: { meds: 1, blankets: 2 }, locLabel: 'Sample: 3 Birch Way', source: 'request', note: 'Needs prescription refill; pharmacy closed.' }),
      I('frostbite', 9, 0.2, 0.2, { outdoors: true, locLabel: 'Sample: Main St bus stop', note: 'Teen waited for bus 40 min, fingers white and numb.', status: 'assigned' })
    ];
    incidents[6].assignee = { kind: 'team', id: teams[1].id, name: teams[1].name };
    incidents[6].history.push({ t: now - 5 * min, text: 'Assigned to ' + teams[1].name });
    const news = [
      Object.assign({ id: uid(), demo: true, level: 'warning', text: 'Sample: Warming centre open 24/7 at the Community Rec Center. Pets welcome.', createdAt: now - 60 * min }, at(0.3, -0.2)),
      Object.assign({ id: uid(), demo: true, level: 'info', text: 'Sample: Volunteers with 4x4 vehicles, check in at the Rec Center at 8 AM.', createdAt: now - 180 * min }, at(0.3, -0.2))
    ];
    return { households, shelters, volunteers, teams, roads, incidents, news, stock: { blankets: 140, food: 60, water: 90, meds: 4, heaters: 6 } };
  }

  function loadDemo() {
    const d = demoScenario(db.area);
    Object.assign(db, d, { demo: true });
    sync.demoNext = true; commit();
  }
  function clearAll() { const a = db.area; db = empty(); db.area = a; commit(); }

  setTimeout(() => sync.start(), 0);
  window.Store = {
    sync,
    get db() { return db; }, settings, commit, saveSettings, uid,
    onChange(f) { listeners.push(f); },
    submitIncident, outbox, flush, loadDemo, clearAll, demoData: demoScenario
  };
})();
