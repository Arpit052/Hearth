/* Hearth shared data layer.
   In this demo the browser is the "server": every role reads and writes the same store,
   and open tabs stay in sync live through BroadcastChannel. To go multi-device, swap
   load()/commit() for a real backend (e.g. Supabase or Firebase); nothing else changes. */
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
  function commit() { write(KEY, db); if (chan) chan.postMessage({ t: 'db' }); emit('local'); }
  function saveSettings() { write(SET, settings); }

  if (chan) chan.onmessage = () => { db = read(KEY, db); emit('remote'); };
  window.addEventListener('storage', e => { if (e.key === KEY) { db = read(KEY, db); emit('remote'); } });

  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- outbox: store-and-forward when offline ---------- */
  function submitIncident(inc, opts) {
    inc.id = inc.id || uid();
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
    const Z = { ridge: 'North Ridge', river: 'Riverside', old: 'Old Town' };
    const H = (label, zone, dn, de, o) => Object.assign({ id: uid(), label: 'Sample: ' + label, zone, people: 2, insulation: 'average', type: 'house', indoor: 68, hoursOff: 0, status: 'unchecked', lastCheck: null, elderly: false, infant: false, disability: false, medicalPower: false, alone: false, noHeat: false, powerOut: false, lowFood: false, lowMeds: false }, at(dn, de), o);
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
      Object.assign({ id: uid(), name: 'Sample: Community Rec Center', capacity: 120, occupancy: 64, open: true, generator: true, pets: true, medical: false, verifiedAt: now - 25 * min }, at(0.3, -0.2)),
      Object.assign({ id: uid(), name: 'Sample: Riverside High School Gym', capacity: 200, occupancy: 188, open: true, generator: true, pets: false, medical: true, verifiedAt: now - 70 * min }, at(-1.1, 0.4)),
      Object.assign({ id: uid(), name: 'Sample: North Ridge Church Hall', capacity: 45, occupancy: 0, open: false, generator: false, pets: false, medical: false, verifiedAt: now - 300 * min }, at(2.5, 0.1))
    ];
    const volunteers = [
      Object.assign({ id: uid(), name: 'Sample volunteer A', skills: ['4x4 vehicle', 'first aid'], available: true }, at(0.1, 0.3)),
      Object.assign({ id: uid(), name: 'Sample volunteer B', skills: ['nurse'], available: true }, at(-1.4, 1.0)),
      Object.assign({ id: uid(), name: 'Sample volunteer C', skills: ['4x4 vehicle', 'snow clearing'], available: true }, at(2.0, -0.8)),
      Object.assign({ id: uid(), name: 'Sample volunteer D', skills: ['translation'], available: false }, at(0.6, 0.2))
    ];
    const teams = [
      Object.assign({ id: uid(), name: 'Rescue 1 (fire & rescue)', kind: 'rescue', available: true }, at(0, 0)),
      Object.assign({ id: uid(), name: 'Medic 2 (ambulance)', kind: 'medical', available: true }, at(-0.8, 0.2)),
      Object.assign({ id: uid(), name: 'Plow crew A', kind: 'plow', available: false }, at(1.2, -0.3))
    ];
    const roads = [
      Object.assign({ id: uid(), label: 'Sample: Ridge Rd at the bridge, drifts 4 ft', zone: Z.ridge, status: 'blocked', verified: true, reportedAt: now - 95 * min }, at(1.6, -0.3)),
      Object.assign({ id: uid(), label: 'Sample: Summit Ln, tree down (unconfirmed)', zone: Z.ridge, status: 'blocked', verified: false, reportedAt: now - 15 * min }, at(2.8, 0.0)),
      Object.assign({ id: uid(), label: 'Sample: River St, icy and one lane only', zone: Z.river, status: 'caution', verified: true, reportedAt: now - 60 * min }, at(-1.5, 1.1))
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
      { id: uid(), level: 'warning', text: 'Sample: Warming centre open 24/7 at the Community Rec Center. Pets welcome.', createdAt: now - 60 * min },
      { id: uid(), level: 'info', text: 'Sample: Volunteers with 4x4 vehicles, check in at the Rec Center at 8 AM.', createdAt: now - 180 * min }
    ];
    return { households, shelters, volunteers, teams, roads, incidents, news, stock: { blankets: 140, food: 60, water: 90, meds: 4, heaters: 6 } };
  }

  function loadDemo() {
    const d = demoScenario(db.area);
    Object.assign(db, d, { demo: true });
    commit();
  }
  function clearAll() { const a = db.area; db = empty(); db.area = a; commit(); }

  window.Store = {
    get db() { return db; }, settings, commit, saveSettings, uid,
    onChange(f) { listeners.push(f); },
    submitIncident, outbox, flush, loadDemo, clearAll, demoData: demoScenario
  };
})();
