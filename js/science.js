/* Hearth science + decision rules.
   Pure functions only (no DOM) so they can be unit-tested in Node.
   Units inside: °F, mph, inches. Convert only for display. */
(function (root) {
  'use strict';

  /* ---------- Weather physics ---------- */

  // NWS wind chill formula (valid for T <= 50°F and wind >= 3 mph).
  function windChill(t, v) {
    if (t <= 50 && v >= 3) return 35.74 + 0.6215 * t - 35.75 * Math.pow(v, 0.16) + 0.4275 * t * Math.pow(v, 0.16);
    return t;
  }

  // Minutes to frostbite on exposed skin, from the NWS wind chill chart bands.
  function frostbiteMinutes(wc) {
    if (wc <= -48) return 5;
    if (wc <= -32) return 10;
    if (wc <= -18) return 30;
    return null;
  }

  // Newton's law of cooling, one-hour steps against the forecast outdoor temp.
  // tau = home's thermal time constant in hours.
  function coolHome(startF, tau, outdoorTemps) {
    const out = [startF];
    let t = startF;
    for (let i = 1; i < outdoorTemps.length; i++) {
      const o = outdoorTemps[i];
      t = o + (t - o) * Math.exp(-1 / tau);
      out.push(t);
    }
    return out;
  }

  const INSULATION = { poor: 12, average: 24, good: 45 };     // hours
  const HOME_TYPE = { house: 1, apartment: 1.5, mobile: 0.5 }; // multiplier

  function homeTau(insulation, type, oneRoom) {
    return (INSULATION[insulation] || 24) * (HOME_TYPE[type] || 1) * (oneRoom ? 1.3 : 1);
  }

  // Hours until a home without heat falls below its safe limit.
  // hoursSinceOutage: how long the heat has already been off.
  // Returns { hours, limit, indoorNow, series } ; hours = Infinity if not within forecast.
  function hoursUntilUnsafe(home, outdoorTemps) {
    const limit = (home.elderly || home.infant) ? 55 : 50;
    if (!(home.noHeat || home.powerOut)) return { hours: Infinity, limit, indoorNow: home.indoor || 68, series: null, heated: true };
    if (home.medicalPower && home.powerOut) return { hours: 0, limit, indoorNow: home.indoor || 68, series: null, medical: true };
    const ago = Math.max(0, Math.min(72, home.hoursOff || 0));
    const past = Array(ago).fill(outdoorTemps[0]);
    const temps = [outdoorTemps[0]].concat(past, outdoorTemps.slice(1));
    const s = coolHome(home.indoor || 68, homeTau(home.insulation, home.type), temps).slice(ago);
    const i = s.findIndex(v => v < limit);
    return { hours: i < 0 ? Infinity : i, limit, indoorNow: s[0], series: s };
  }

  /* ---------- Area risk level (Normal / Watch / Warning / Critical) ---------- */

  // hours: [{temp, wind, gust, snow}] (°F, mph, in). alerts: [{severity}] from official source.
  function areaRisk(hours, alerts) {
    const next24 = hours.slice(0, 24);
    const wcMin = Math.min.apply(null, next24.map(h => windChill(h.temp, h.wind)));
    const tMin = Math.min.apply(null, next24.map(h => h.temp));
    const snow24 = next24.reduce((s, h) => s + (h.snow || 0), 0);
    const gustMax = Math.max.apply(null, next24.map(h => h.gust || h.wind || 0));
    const reasons = [];
    let level = 0;
    const bump = (l, why) => { if (l > level) level = l; reasons.push(why); };

    if (wcMin <= -35) bump(3, 'Wind chill reaches ' + Math.round(wcMin) + '°F: frostbite in about 10 minutes');
    else if (wcMin <= -20) bump(2, 'Wind chill reaches ' + Math.round(wcMin) + '°F: frostbite in about 30 minutes');
    else if (wcMin <= 0) bump(1, 'Wind chill drops to ' + Math.round(wcMin) + '°F');
    if (snow24 >= 8) bump(2, Math.round(snow24) + ' in of snow in 24 h: roads likely impassable');
    else if (snow24 >= 3) bump(1, snow24.toFixed(1) + ' in of snow in 24 h');
    if (gustMax >= 50) bump(2, 'Gusts to ' + Math.round(gustMax) + ' mph: power lines and visibility at risk');
    else if (gustMax >= 35 && snow24 >= 1) bump(1, 'Blowing snow: gusts to ' + Math.round(gustMax) + ' mph');
    if (tMin <= 20 && level < 1) bump(1, 'Hard freeze: pipes at risk below 20°F');
    (alerts || []).forEach(a => {
      const sev = (a.severity || '').toLowerCase();
      if (sev === 'extreme') bump(3, 'Official alert: ' + a.event);
      else if (sev === 'severe') bump(2, 'Official alert: ' + a.event);
      else if (a.event) bump(1, 'Official alert: ' + a.event);
    });
    if (!reasons.length) reasons.push('No significant winter hazard in the next 24 hours');
    return { level, name: ['Normal', 'Watch', 'Warning', 'Critical'][level], wcMin, tMin, snow24, gustMax, reasons };
  }

  /* ---------- Incident triage (transparent rule-based score 0–100) ---------- */

  const INCIDENT_TYPES = {
    unresponsive: { label: 'Person unresponsive or not breathing', base: 100 },
    co:           { label: 'Carbon monoxide or gas symptoms', base: 90 },
    hypothermia:  { label: 'Someone dangerously cold', base: 60 },
    frostbite:    { label: 'Frostbite', base: 50 },
    medical:      { label: 'Other medical emergency', base: 65 },
    chest:        { label: 'Chest pain or trouble breathing', base: 90 },
    trapped:      { label: 'Trapped or injured', base: 70 },
    vehicle:      { label: 'Stranded in a vehicle', base: 45 },
    noheat:       { label: 'No heating at home', base: 35 },
    medpower:     { label: 'Medical equipment without power', base: 75 },
    supplies:     { label: 'Needs food, water, medicine or blankets', base: 20 },
    message:      { label: 'Message to the rescue team', base: 30 },
    other:        { label: 'Other', base: 30 }
  };

  // inc: {type, people, conscious, confusion, outdoors, vulnerable:{elderly,infant,disability}, noMeds, hoursStuck, hoursUntilUnsafe}
  // ctx: {wcNow}
  function triage(inc, ctx) {
    const t = INCIDENT_TYPES[inc.type] || INCIDENT_TYPES.other;
    const reasons = [t.label];
    let s = t.base;
    const add = (n, why) => { s += n; reasons.push(why + ' (+' + n + ')'); };
    const wc = ctx && ctx.wcNow != null ? ctx.wcNow : 32;

    if (inc.conscious === false) { s = 100; reasons.push('Not conscious: life-threatening'); }
    if (inc.flagCritical) add(40, 'Welfare check marked critical');
    if (inc.type === 'hypothermia' && inc.confusion) add(30, 'Confusion or slurred speech: moderate–severe hypothermia');
    if (inc.outdoors) {
      if (wc <= -18) add(20, 'Outdoors with frostbite-level wind chill');
      else if (wc <= 10) add(10, 'Outdoors in severe cold');
      else add(5, 'Outdoors');
    }
    if (inc.type === 'vehicle') {
      if ((inc.hoursStuck || 0) >= 3) add(15, 'Stuck ' + inc.hoursStuck + '+ hours');
      if (wc <= 0) add(10, 'Wind chill below 0°F');
    }
    if (inc.hoursUntilUnsafe != null && isFinite(inc.hoursUntilUnsafe)) {
      if (inc.hoursUntilUnsafe <= 0) add(35, 'Home already below safe temperature');
      else if (inc.hoursUntilUnsafe <= 6) add(25, 'Home unsafe within ' + inc.hoursUntilUnsafe + ' h');
      else if (inc.hoursUntilUnsafe <= 12) add(15, 'Home unsafe within ' + inc.hoursUntilUnsafe + ' h');
    }
    const v = inc.vulnerable || {};
    if (v.infant) add(15, 'Infant present');
    if (v.elderly) add(12, 'Elderly person present');
    if (v.disability) add(10, 'Person with disability present');
    if (inc.noMeds) add(15, 'Out of essential medicine');
    if ((inc.people || 1) >= 5) add(10, (inc.people) + ' people affected');
    else if ((inc.people || 1) >= 3) add(5, inc.people + ' people affected');

    s = Math.max(0, Math.min(100, Math.round(s)));
    const band = s >= 80 ? 'Critical' : s >= 60 ? 'High' : s >= 35 ? 'Medium' : 'Normal';
    return { score: s, band, reasons };
  }

  // Escalation: minutes an incident may stay unacknowledged before going up a level.
  const ESCALATE_AFTER = { Critical: 0, High: 10, Medium: 30, Normal: 120 };
  function escalation(inc, nowMs) {
    if (inc.status !== 'new') return { escalated: false, dueInMs: null };
    const limit = ESCALATE_AFTER[inc.band] * 60000;
    const age = nowMs - inc.createdAt;
    if (inc.band === 'Critical') return { escalated: true, to: 'Emergency services', dueInMs: 0 };
    return age >= limit ? { escalated: true, to: 'Community coordinator', dueInMs: 0 } : { escalated: false, dueInMs: limit - age };
  }

  /* ---------- Geography ---------- */
  function km(a, b) {
    const R = 6371, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  /* ---------- Household vulnerability + zone risk ---------- */
  function householdVulnerability(h) {
    let v = 0;
    if (h.elderly) v += 0.25;
    if (h.infant) v += 0.25;
    if (h.disability) v += 0.2;
    if (h.medicalPower) v += 0.3;
    if (h.alone) v += 0.1;
    if (h.noHeat) v += 0.4;
    else if (h.powerOut) v += 0.2;
    if (h.lowFood) v += 0.1;
    if (h.lowMeds) v += 0.15;
    return Math.min(1, v);
  }

  // Returns zones sorted by risk: weather exposure, people's vulnerability, road access.
  function zoneRisk(households, roads, wcMin) {
    const exposure = Math.max(0, Math.min(1, (32 - wcMin) / 72)); // 32°F → 0, −40°F → 1
    const zones = {};
    households.forEach(h => {
      const z = zones[h.zone] = zones[h.zone] || { zone: h.zone, homes: 0, vSum: 0, people: 0, lat: 0, lon: 0, vulnerableHomes: 0 };
      const v = householdVulnerability(h);
      z.homes++; z.vSum += v; z.people += (h.people || 1); z.lat += h.lat; z.lon += h.lon;
      if (v >= 0.35) z.vulnerableHomes++;
    });
    return Object.values(zones).map(z => {
      z.lat /= z.homes; z.lon /= z.homes;
      z.vulnerability = z.vSum / z.homes;
      const rd = roads.filter(r => r.zone === z.zone && r.status === 'blocked').reduce((s, r) => s + (r.verified ? 1 : 0.5), 0);
      z.access = Math.min(1, rd);
      z.exposure = exposure;
      z.score = Math.round(100 * (0.35 * exposure + 0.45 * z.vulnerability + 0.2 * z.access));
      return z;
    }).sort((a, b) => b.score - a.score);
  }

  /* ---------- Fair allocation of a scarce item (largest remainder) ---------- */
  // needs: [{id, need}] ; returns [{id, need, give}]
  function allocate(qty, needs) {
    const total = needs.reduce((s, n) => s + n.need, 0);
    if (!total || qty <= 0) return needs.map(n => ({ ...n, give: 0 }));
    if (qty >= total) return needs.map(n => ({ ...n, give: n.need }));
    const rows = needs.map(n => { const exact = qty * n.need / total; return { ...n, give: Math.floor(exact), rem: exact - Math.floor(exact) }; });
    let left = qty - rows.reduce((s, r) => s + r.give, 0);
    rows.slice().sort((a, b) => b.rem - a.rem).forEach(r => { if (left > 0) { r.give++; left--; } });
    return rows.map(({ rem, ...r }) => r);
  }

  /* ---------- Volunteer matching ---------- */
  // req: {lat, lon, needsVehicle, needsMedical}; vols: [{available, lat, lon, skills:[]}]
  function matchVolunteer(req, vols) {
    return vols.filter(v => v.available).map(v => {
      const d = km(req, v);
      let cost = d;
      const why = [d.toFixed(1) + ' km away'];
      if (req.needsVehicle && !v.skills.includes('4x4 vehicle')) { cost += 8; why.push('no snow-capable vehicle'); }
      else if (v.skills.includes('4x4 vehicle')) why.push('has 4x4');
      if (req.needsMedical && !(v.skills.includes('first aid') || v.skills.includes('nurse'))) { cost += 5; why.push('no medical skills'); }
      else if (req.needsMedical) why.push('medical skills');
      return { v, cost, why };
    }).sort((a, b) => a.cost - b.cost);
  }

  /* ---------- Rule-based emergency assistant ---------- */
  // Patterns match at the start of a word, so "car" does not match "scared".
  const PROTOCOL_KEYWORDS = {
    unresponsive: ['unconscious', 'not breathing', "isn'?t breathing", 'stopped breathing', 'not respond', 'unresponsive', 'passed out', 'collapsed', 'no pulse', "won'?t wake", 'can(no|\')?t wake'],
    co: ['carbon monoxide', 'headache', 'dizzy', 'nause', 'vomit', 'heater (in|inside) (the )?(room|bedroom)', 'co alarm', 'co detector', 'generator', 'gas smell', 'smell(s|ing)? (of )?gas', 'charcoal', 'fumes', 'grill inside', 'everyone (is |feels )?(dizzy|sick)', 'whole family (is )?sick'],
    chest: ['chest pain', 'chest pressure', 'heart attack', 'shovel', "can'?t breathe", 'cannot breathe', 'short(ness)? of breath', 'asthma', 'inhaler', 'wheez', 'copd'],
    hypothermia: ['shiver', 'shaking', 'teeth chatter', 'blue lips', 'cold (and|&) (wet|confused|sleepy)', 'body (is |feels )?cold', 'hypotherm', 'slurr', 'unclear', 'not making sense', 'confus', 'drowsy', 'sleepy', 'very cold', 'freezing', 'fumbl', 'mumbl', 'stumbl', 'bright red', 'cold for (a )?long'],
    frostbite: ['frostbit', 'tingl', 'blister', 'black (fingers?|toes?|skin)', 'pins and needles', 'numb(?!er)', 'white skin', 'waxy', 'gr[ae]y(ish)? skin', 'yellow(ish)? skin', '(fingers?|toes?|skin) (feel |feels |are |is )?(hard|firm)', "can'?t feel", 'cannot feel'],
    trench: ['trench foot', 'wet (feet|socks|boots|shoes)', '(feet|socks|boots) (are |were )?wet', 'immersion foot', 'swollen feet'],
    vehicle: ['car', 'stuck', 'snowed in', 'stuck in (the |a |our )?(snow|car|ditch)', 'stranded', 'vehicle', 'truck', 'ditch', 'snowbank', 'highway'],
    outage: ['power (is )?(out|cut|gone)', 'no power', 'no heat', 'heating (broke|stopped|failed)', 'furnace', 'blackout', 'heater (stopped|broke)', 'no electricity', 'electricity (is )?(out|gone)']
  };
  const RED_FLAGS = ['unconscious', 'not breathing', "isn'?t breathing", 'unresponsive', 'no pulse', 'chest pain', 'slurr', 'unclear', 'not making sense', 'confus', 'seizure', 'blue lips', "can'?t breathe", 'cannot breathe', 'passed out', 'collapsed', 'stopped shivering', "won'?t wake"];
  const rx = w => new RegExp('\\b' + w, 'i');

  function assistant(text) {
    const t = (text || '').toLowerCase();
    const hits = Object.entries(PROTOCOL_KEYWORDS).map(([k, ws]) => ({ k, n: ws.filter(w => rx(w).test(t)).length })).filter(x => x.n);
    const order = ['unresponsive', 'co', 'chest', 'hypothermia', 'frostbite', 'trench', 'vehicle', 'outage'];
    hits.sort((a, b) => (b.n - a.n) || (order.indexOf(a.k) - order.indexOf(b.k)));
    // Life threats always come first regardless of how many words matched.
    const urgent = ['unresponsive', 'co', 'chest'].filter(k => hits.some(h => h.k === k));
    const ranked = urgent.concat(hits.map(h => h.k).filter(k => !urgent.includes(k)));
    const red = RED_FLAGS.filter(w => rx(w).test(t));
    const outdoors = /\b(outside|outdoors|in the snow|on the road|walking)\b/i.test(t);
    const LBL = { slurr: 'slurred speech', unclear: 'unclear speech', 'not making sense': 'not making sense', confus: 'confusion', unconscious: 'unconscious', 'not breathing': 'not breathing', unresponsive: 'not responding', 'chest pain': 'chest pain', 'blue lips': 'blue lips', seizure: 'seizure', 'passed out': 'passed out', collapsed: 'collapsed', 'stopped shivering': 'stopped shivering', 'no pulse': 'no pulse', "can'?t breathe": 'trouble breathing', 'cannot breathe': 'trouble breathing', "isn'?t breathing": 'not breathing', "won'?t wake": "won't wake up" };
    const redLabels = [...new Set(red.map(w => LBL[w] || w.replace(/[\\?']/g, '').replace("n't", "n't")))];
    return { protocols: ranked, redFlags: red, redLabels, outdoors, callNow: red.length > 0 || urgent.length > 0 };
  }

  const api = { windChill, frostbiteMinutes, coolHome, homeTau, hoursUntilUnsafe, areaRisk, triage, INCIDENT_TYPES, escalation, ESCALATE_AFTER, km, householdVulnerability, zoneRisk, allocate, matchVolunteer, assistant, INSULATION, HOME_TYPE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.HS = api;
})(typeof window !== 'undefined' ? window : globalThis);
