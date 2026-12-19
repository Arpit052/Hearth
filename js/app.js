/* Hearth UI. Renders the three role views from the shared Store and the HS rules. */
{
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = Store.settings;
const D = () => Store.db;
// icons are swapped in only when there are new ones (a full-page scan on every render cost frames)
const ic = () => { if (!document.querySelector('i[data-lucide]')) return; try { lucide.createIcons(); } catch (e) {} };
const ls = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
const DEFAULT_AREA = { name: 'Duluth, Minnesota', lat: 46.7867, lon: -92.1005, cc: 'US', isDefault: true };
const area = () => D().area || DEFAULT_AREA;

/* ---------- units + time ---------- */
const T = f => S.unit === 'F' ? Math.round(f) + '°F' : Math.round((f - 32) * 5 / 9) + '°C';
const Tn = f => S.unit === 'F' ? f : (f - 32) * 5 / 9;
const toF = v => S.unit === 'F' ? v : v * 9 / 5 + 32;
const W = m => S.unit === 'F' ? Math.round(m) + ' mph' : Math.round(m * 1.609) + ' km/h';
const SN = i => S.unit === 'F' ? (+i).toFixed(1) + ' in' : (i * 2.54).toFixed(1) + ' cm';
const KM = k => S.unit === 'F' ? (k * 0.621).toFixed(1) + ' mi' : k.toFixed(1) + ' km';
const clock = d => new Date(d).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
const hr = d => new Date(d).toLocaleString([], { weekday: 'short', hour: 'numeric' });
function ago(ms) { const m = Math.round((Date.now() - ms) / 60000); if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.floor(m / 60); return h < 24 ? h + ' h ' + (m % 60) + ' min ago' : Math.floor(h / 24) + ' d ago'; }
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
async function copyText(t) { try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { toast('Copy was blocked here. Select the text and copy it.'); } }
const BANDC = { Critical: 'var(--crit)', High: 'var(--warn)', Medium: 'var(--watch)', Normal: 'var(--info)' };
const BANDHEX = { Critical: '#C8463D', High: '#D07A35', Medium: '#B9952F', Normal: '#5E8DA0' };
const STATUS = { safe: 'Safe', needs: 'Needs assistance', unchecked: 'Not checked', critical: 'Critical', unreachable: 'Unreachable' };
const STHEX = { safe: '#5E8F6A', needs: '#D07A35', unchecked: '#87949D', critical: '#C8463D', unreachable: '#7A80B0' };
const RISKC = ['var(--ok)', 'var(--watch)', 'var(--warn)', 'var(--crit)'];

/* ---------- weather ---------- */
const WX = { hours: null, live: false, fetchedAt: null, alerts: [], alertsSource: null, hospitals: [], hospLoaded: false };
function sampleWx() {
  const now = new Date(); now.setMinutes(0, 0, 0); const h = [];
  for (let i = 0; i < 72; i++) {
    const temp = 22 - 30 * Math.sin(Math.min(i, 44) / 44 * Math.PI / 2) + (i > 44 ? (i - 44) * 0.55 : 0) + 3 * Math.sin(i / 24 * 2 * Math.PI - 1.5);
    const wind = 13 + 13 * Math.exp(-((i - 28) ** 2) / 180) + 2 * Math.sin(i / 5);
    const snow = i < 20 ? Math.max(0, 0.22 + 0.32 * Math.sin(i / 20 * Math.PI)) : 0;
    h.push({ t: now.getTime() + i * 36e5, temp, wind, gust: wind * 1.6, snow, cloud: snow ? 100 : 70, code: snow > .35 ? 75 : snow ? 73 : 3, pop: snow ? 90 : 20, hum: 88, vis: snow ? 800 : 6000, dew: temp - 4, pres: 1004, uv: 0, dir: 300 });
  }
  return h;
}
function sampleDays() {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const D = [[75, 14, -6, 95, 8], [73, 2, -14, 80, 3], [3, -4, -16, 20, 0], [1, 6, -9, 5, 0], [71, 12, -2, 60, 1], [3, 18, 4, 15, 0], [61, 30, 22, 70, 0]];
  return D.map((x, i) => ({ t: d0.getTime() + i * 864e5, code: x[0], max: x[1], min: x[2], pop: x[3], snow: x[4], gust: 20 + x[3] / 3, rise: d0.getTime() + i * 864e5 + 7.8 * 36e5, set: d0.getTime() + i * 864e5 + 16.4 * 36e5 }));
}
async function loadWeather(force) {
  const a = area(), key = a.lat.toFixed(2) + ',' + a.lon.toFixed(2);
  const cache = ls.get('hearth.wx.v6', null);
  if (cache && cache.key === key && !force && Date.now() - cache.fetchedAt < 30 * 60000) Object.assign(WX, cache, { live: true });
  else {
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${a.lat}&longitude=${a.lon}&hourly=temperature_2m,wind_speed_10m,wind_gusts_10m,snowfall,cloud_cover,weather_code,precipitation_probability,relative_humidity_2m,precipitation,snow_depth,visibility,dew_point_2m,pressure_msl,uv_index,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum,wind_gusts_10m_max,sunrise,sunset,precipitation_sum&timezone=auto&forecast_days=7&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timeformat=unixtime&forecast_hours=72`;
      const r = await fetch(u); if (!r.ok) throw new Error('wx ' + r.status);
      const j = await r.json(), H = j.hourly;
      WX.hours = H.time.map((t, i) => ({ t: t * 1000, temp: H.temperature_2m[i], wind: H.wind_speed_10m[i] || 0, gust: H.wind_gusts_10m[i] || 0, snow: H.snowfall[i] || 0, cloud: H.cloud_cover ? H.cloud_cover[i] : null, code: H.weather_code ? H.weather_code[i] : null, pop: H.precipitation_probability ? H.precipitation_probability[i] : null, hum: H.relative_humidity_2m ? H.relative_humidity_2m[i] : null, prec: H.precipitation ? H.precipitation[i] : null, sdep: H.snow_depth ? H.snow_depth[i] : null, vis: H.visibility ? H.visibility[i] : null, dew: H.dew_point_2m ? H.dew_point_2m[i] : null, pres: H.pressure_msl ? H.pressure_msl[i] : null, uv: H.uv_index ? H.uv_index[i] : null, dir: H.wind_direction_10m ? H.wind_direction_10m[i] : null })).filter(x => x.temp != null);
      WX.tz = j.timezone || null; WX.elev = j.elevation != null ? j.elevation : null;
      const Dd = j.daily; WX.days = Dd ? Dd.time.map((t, i) => ({ t: t * 1000, code: Dd.weather_code[i], max: Dd.temperature_2m_max[i], min: Dd.temperature_2m_min[i], pop: Dd.precipitation_probability_max ? Dd.precipitation_probability_max[i] : null, snow: Dd.snowfall_sum ? Dd.snowfall_sum[i] : 0, gust: Dd.wind_gusts_10m_max ? Dd.wind_gusts_10m_max[i] : 0, rise: Dd.sunrise ? Dd.sunrise[i] * 1000 : null, set: Dd.sunset ? Dd.sunset[i] * 1000 : null, rain: Dd.precipitation_sum ? Dd.precipitation_sum[i] : null })) : null;
      WX.live = true; WX.fetchedAt = Date.now(); WX.alerts = []; WX.alertsSource = null;
      if (a.cc === 'US') {
        try {
          const ar = await fetch(`https://api.weather.gov/alerts/active?point=${a.lat.toFixed(4)},${a.lon.toFixed(4)}`);
          if (ar.ok) { const aj = await ar.json(); WX.alerts = (aj.features || []).map(f => ({ event: f.properties.event, severity: f.properties.severity, headline: f.properties.headline, ends: f.properties.ends || f.properties.expires })); WX.alertsSource = 'NWS'; }
        } catch (e) { /* alerts optional */ }
      }
      ls.set('hearth.wx.v6', { key, tz: WX.tz, elev: WX.elev, hours: WX.hours, days: WX.days, fetchedAt: WX.fetchedAt, alerts: WX.alerts, alertsSource: WX.alertsSource });
    } catch (e) {
      if (cache && cache.key === key) Object.assign(WX, cache, { live: true, stale: true });
      else { WX.hours = sampleWx(); WX.days = sampleDays(); WX.live = false; WX.alerts = []; }
    }
  }
  render();
  loadHospitals();
}
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function overpass(q) { for (const ep of OVERPASS) { try { const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }); if (r.ok) { const j = await r.json(); if (j && j.elements) return j; } } catch (e) {} } return null; }
async function loadHospitals() {
  const a = area(), key = 'hearth.osm3.' + a.lat.toFixed(2) + ',' + a.lon.toFixed(2);
  const c = ls.get(key, null); WX.osmFail = false;
  if (c && c.h && c.h.length) { WX.hospitals = c.h; WX.places = c.p || []; WX.hospLoaded = true; render(); return; }
  const pos = e => ({ lat: e.lat || (e.center && e.center.lat), lon: e.lon || (e.center && e.center.lon) });
  // 1) hospitals and clinics: closest first, widening the circle if a small town has none
  let hosp = [];
  for (const R of [15000, 40000, 80000]) {
    const j = await overpass(`[out:json][timeout:25];(node["amenity"~"^(hospital|clinic)$"](around:${R},${a.lat},${a.lon});way["amenity"~"^(hospital|clinic)$"](around:${R},${a.lat},${a.lon});node["healthcare"="hospital"](around:${R},${a.lat},${a.lon}););out center 60;`);
    if (!j) { WX.osmFail = true; break; }
    hosp = j.elements.filter(e => e.tags).map(e => ({ name: e.tags.name || e.tags['name:en'] || (e.tags.amenity === 'clinic' ? 'Clinic' : 'Hospital'), clinic: e.tags.amenity === 'clinic', ...pos(e), phone: e.tags.phone || e.tags['contact:phone'], emergency: e.tags.emergency })).filter(h => h.lat);
    if (hosp.filter(h => !h.clinic).length >= 2 || hosp.length >= 5) break;
  }
  WX.hospitals = hosp; WX.hospLoaded = true; render();
  // 2) public buildings that often open as warming centres
  const j2 = await overpass(`[out:json][timeout:25];(nwr["amenity"~"^(community_centre|library|townhall|social_centre|school|place_of_worship)$"]["name"](around:6000,${a.lat},${a.lon});nwr["social_facility"="shelter"](around:15000,${a.lat},${a.lon}););out center 60;`);
  const KIND = { community_centre: 'Community centre', library: 'Library', townhall: 'Town hall', social_centre: 'Community centre', school: 'School', place_of_worship: 'Place of worship' };
  WX.places = j2 ? j2.elements.filter(e => e.tags && e.tags.name).map(e => ({ name: e.tags.name, kind: e.tags.social_facility === 'shelter' ? 'Shelter' : KIND[e.tags.amenity] || 'Public building', ...pos(e) })).filter(p => p.lat) : [];
  if (hosp.length) ls.set(key, { h: WX.hospitals, p: WX.places });
  render();
}
const wcNow = () => WX.hours ? HS.windChill(WX.hours[0].temp, WX.hours[0].wind) : 32;
const outdoorTemps = () => (WX.hours || []).map(h => h.temp);
const risk = () => HS.areaRisk(WX.hours, WX.alerts);

/* ---------- maps (MapLibre via js/map.js) ---------- */
const maps = {};
function getMap(id, opts) {
  if (maps[id]) { setTimeout(() => maps[id].resize(), 60); return maps[id]; }
  if (typeof maplibregl === 'undefined') return null;
  const a = area();
  let inst;
  try { inst = HMap.make($(id), Object.assign({ lat: a.lat, lon: a.lon, zoom: 12.5 }, opts)); } catch (e) { console.error(e); $(id).innerHTML = '<div class="map-fail">This device can\'t draw the interactive map (WebGL unavailable). The lists still work.</div>'; return null; }
  inst.fitted = false; maps[id] = inst;
  setTimeout(() => inst.resize(), 80);
  return inst;
}
function fit(mp, pts, o) { if (!mp || mp.fitted || !pts.length) return; mp.fitted = true; mp.onReady(() => mp.fit(pts, o)); }
/* marker vocabulary: one coherent system */
const RD = { clear: ['Clear', '#4E9A6A', 'circle-check', '✓', 'var(--ok)'], caution: ['Caution', '#C9A43A', 'triangle-alert', '!', 'var(--watch)'], blocked: ['Blocked', '#C8463D', 'octagon-x', '✕', 'var(--crit)'] }, rd = r => RD[r.status] || RD.blocked;
const SEV = r => { const m = /\(\+(\d+)\)/.exec(r), n = m ? +m[1] : 0; return n >= 25 ? ['Critical', '#E5484D'] : n >= 15 ? ['Serious', '#E8833A'] : n >= 8 ? ['Moderate', '#D9B44A'] : ['Mild', '#8FA7BA']; };
const plain = r => r.replace(/\s*\(\+\d+\)/, '').replace(/(-?\d+)°F/g, (m, n) => T(+n));
const BANDW = { Critical: 'Critical', High: 'Serious', Medium: 'Moderate', Normal: 'Mild' };
const MK = {
  incident: (i, t, sel, onClick) => ({ lat: i.lat, lon: i.lon, anchor: 'bottom', color: BANDHEX[t.band], cls: 'mk-inc' + (sel ? ' sel' : '') + (t.band === 'Critical' && i.status === 'new' ? ' urgent' : '') + (i.status !== 'new' ? ' taken' : ''), html: `<span class="mk-pin"><b>${t.score}</b></span>`, title: HS.INCIDENT_TYPES[i.type].label + ', ' + t.band + ' ' + t.score, onClick }),
  shelter: (s, onClick) => ({ lat: s.lat, lon: s.lon, color: s.open ? '#5E8F6A' : '#87949D', cls: 'mk-sq', html: `<span class="mk-ico"><svg viewBox="0 0 16 16"><path d="M2.5 14V7.5L8 3l5.5 4.5V14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></span>${s.open ? `<span class="mk-tag">${Math.max(0, s.capacity - s.occupancy)}</span>` : ''}`, title: s.name + (s.open ? ', ' + Math.max(0, s.capacity - s.occupancy) + ' spaces free' : ', closed'), onClick }),
  hospital: (h, onClick) => ({ lat: h.lat, lon: h.lon, color: '#4F7F93', cls: 'mk-sq', html: '<span class="mk-ico"><svg viewBox="0 0 16 16"><path d="M8 3.5v9M3.5 8h9" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></span>', title: h.name + ', hospital', onClick }),
  team: (t, onClick) => ({ lat: t.lat, lon: t.lon, color: t.available ? '#5E8F6A' : '#87949D', cls: 'mk-team', html: `<span class="mk-ico"><svg viewBox="0 0 16 16"><path d="M8 2l5 2v4c0 3-2.2 5-5 6-2.8-1-5-3-5-6V4z" fill="currentColor"/></svg></span><span class="mk-lbl">${esc(t.name.split(' (')[0])}</span>`, title: t.name + (t.available ? ', available' : ', busy'), onClick }),
  road: r => ({ lat: r.lat, lon: r.lon, color: rd(r)[1], cls: 'mk-road' + (r.verified ? '' : ' unv'), html: `<span>${rd(r)[3]}</span>`, title: r.label + (r.verified ? ' (verified)' : ' (unverified report)'), popup: `<b>${esc(r.label)}</b><br>${rd(r)[0]} · ${r.verified ? 'Verified' : '<span style="color:var(--warn)">Unverified report</span>'} · ${ago(r.reportedAt)}` }),
  home: (h, onClick) => ({ lat: h.lat, lon: h.lon, anchor: 'bottom', color: STHEX[h.status] || '#87949D', cls: 'mk-home st-' + h.status, html: `<span class="mk-hp"><svg viewBox="0 0 16 16"><path d="M2.5 14V7.2L8 2.8l5.5 4.4V14z" fill="currentColor"/></svg></span><span class="mk-hl">${esc(String(h.label).replace('Sample: ', ''))}</span>`, title: `${h.label}: ${STATUS[h.status] || h.status}${h.people ? ', ' + h.people + ' people' : ''}`, popup: `<b>${esc(h.label)}</b><br>${esc(STATUS[h.status] || '')} · ${h.people || 1} people${h.zone ? ' · ' + esc(h.zone) : ''}${h.phone ? '<br>📞 ' + esc(h.phone) : ''}${[h.elderly && 'older adult', h.infant && 'infant', h.medicalPower && 'medical equipment', h.noHeat && 'no heat'].filter(Boolean).length ? '<br><span style="color:#C47432">' + [h.elderly && 'older adult', h.infant && 'infant', h.medicalPower && 'medical equipment', h.noHeat && 'no heat'].filter(Boolean).join(', ') + '</span>' : ''}`, onClick }),
  you: a => ({ lat: a.lat, lon: a.lon, cls: 'mk-you', html: '<i></i>', title: 'Your area: ' + a.name })
};
const routeLayers = id => [
  { id: id + '-case', type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#111820', 'line-width': 8, 'line-opacity': .55 } },
  { id: id + '-line', type: 'line', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': 4, 'line-dasharray': ['case', ['get', 'dashed'], ['literal', [0.4, 1.8]], ['literal', [1, 0]]] } }
];
function nearBlocked(coords) {
  const blocked = D().roads.filter(r => r.status === 'blocked');
  return blocked.filter(r => coords.some(([lon, lat], k) => k % 3 === 0 && HS.km({ lat, lon }, r) < 0.25));
}

/* ---------- routing ---------- */
const ROUTES = {
  welcome: { role: null }, me: { role: 'me' }, 'me-check': { role: 'me' }, 'me-help': { role: 'me' }, 'me-guides': { role: 'me' }, 'me-info': { role: 'me' }, 'me-upd': { role: 'me' },
  com: { role: 'com' }, 'com-homes': { role: 'com' }, 'com-res': { role: 'com' }, 'com-news': { role: 'com' },
  ops: { role: 'ops' }, 'ops-roads': { role: 'ops' }, 'ops-plan': { role: 'ops' }, 'ops-news': { role: 'ops' }
};
const SUB = {
  me: [['me', 'house', 'Home'], ['me-upd', 'radio-tower', 'Updates'], ['me-check', 'clipboard-check', 'Am I safe?'], ['me-help', 'map', 'Find help'], ['me-guides', 'book-open', 'Guides & assistant'], ['me-info', 'id-card', 'My card']],
  com: [['com', 'layout-dashboard', 'Overview'], ['com-homes', 'house', 'Households'], ['com-res', 'package', 'Shelters & supplies'], ['com-news', 'megaphone', 'Announcements']],
  ops: [['ops', 'radar', 'Command'], ['ops-roads', 'construction', 'Roads'], ['ops-plan', 'scale', 'Resource planning'], ['ops-news', 'megaphone', 'Updates']]
};
let view = 'welcome';
// which staff level this browser tab has unlocked: 'com' (coordinator) or 'ops' (rescue team). The server decides.
const myRole = () => { try { return sessionStorage.getItem('hearth.role') || ''; } catch (e) { return window._role || ''; } };
const staff = () => !!myRole();
const canOpen = r => r === 'ops' ? myRole() === 'ops' : r === 'com' ? !!myRole() : true;
const GATE = { com: ['Community access', 'Households, welfare checks and shelters show where vulnerable people live, so this view is for coordinators.'], ops: ['Rescue team access', 'The dispatch view shows every emergency with names and locations, so it is for rescue teams only.'] };
function route() {
  let v = location.hash.slice(1);
  if (!ROUTES[v]) v = 'welcome';
  const role = ROUTES[v].role;
  if (v !== 'welcome' && !D().area) { askArea(v); return; }
  if (!canOpen(role)) { gateHint(); pendingRoute = v; $('gateErr').textContent = ''; $('gateCode').value = ''; $('gateTitle').textContent = GATE[role][0]; $('gateWhy').textContent = GATE[role][1]; $('gateDlg').showModal(); setTimeout(() => $('gateCode').focus(), 50); return; }
  view = v;
  if (v === 'welcome') { S.seenWelcome = true; Store.saveSettings(); }
  document.body.dataset.surface = role === 'ops' ? 'ops' : 'me';
  document.body.dataset.page = v === 'welcome' ? 'landing' : 'app';
  document.body.dataset.view = v;
  $('sosFab').hidden = !(role === 'me' && v !== 'me');
  if (window.Landing) { if (v === 'welcome') setTimeout(() => Landing.show(), 0); else Landing.hide(); }
  document.querySelectorAll('.view').forEach(s => s.hidden = s.id !== 'v-' + v);
  document.querySelectorAll('.roles a').forEach(a => a.toggleAttribute('aria-current', a.dataset.role === role));
  const sub = SUB[role];
  $('subnav').hidden = !sub;
  if (sub) $('subnavIn').innerHTML = sub.map(([h, i, t]) => `<a href="#${h}" ${h === v ? 'aria-current="page"' : ''}><i data-lucide="${i}"></i>${t}${h === 'me-upd' ? '<b class="sn-n" id="updBadge" style="display:none"></b>' : ''}</a>`).join('');
  document.documentElement.style.setProperty('--topH', $('top').offsetHeight + 'px');
  render(); updBadgeNow(); window.scrollTo(0, 0); enter(v); moveRind();
}
let pendingRoute = null, hintDone = false;
// on the public demo, the sign-in screen tells judges and testers the two codes (the server only shares them while they are the defaults)
function gateHint() { if (hintDone) return; hintDone = true; fetch('api/health', { cache: 'no-store' }).then(r => r.json()).then(j => { if (j.demoCodes) { $('gateHint').innerHTML = `Demo codes: Community <b>${esc(j.demoCodes.community)}</b> · Rescue team <b>${esc(j.demoCodes.rescue)}</b>. A real deployment gives each person their own account.`; $('gateHint').hidden = false; } }).catch(() => { hintDone = false; }); }
$('gateForm').addEventListener('submit', async e => {
  e.preventDefault();
  const code = $('gateCode').value.trim(), need = ROUTES[pendingRoute] ? ROUTES[pendingRoute].role : 'com', btn = $('gateForm').querySelector('[type=submit]');
  if (!code) { $('gateErr').textContent = 'Enter your access code.'; return; }
  btn.disabled = true; $('gateErr').textContent = '';
  let role = null;
  try { const r = await fetch('api/auth', { method: 'POST', headers: { 'X-Hearth-Staff': code } }); const j = await r.json(); if (r.status === 429) { $('gateErr').textContent = j.error; return; } role = j.role; }
  catch (er) { $('gateErr').textContent = "Can't check the code right now. Check your connection and try again."; return; }
  finally { btn.disabled = false; }
  if (role !== 'com' && role !== 'ops') { $('gateErr').textContent = 'That code is not right.'; return; }
  if (need === 'ops' && role !== 'ops') { $('gateErr').textContent = 'That is the community code. The rescue view needs the rescue team code.'; return; }
  try { sessionStorage.setItem('hearth.role', role); sessionStorage.setItem('hearth.staffCode', code); } catch (er) { window._role = role; }
  Store.sync.rekey();
  $('gateDlg').close(); const r = pendingRoute; pendingRoute = null; if (location.hash.slice(1) === r) route(); else location.hash = r;
});
$('gateDlg').addEventListener('close', () => { if (pendingRoute) { pendingRoute = null; location.hash = 'me'; } });
document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) c.closest('dialog').close(); });
addEventListener('hashchange', route);

/* ---------- render dispatcher ---------- */
// many changes can arrive in one burst (live sync, timers): draw once per frame, not once per change
let renderQ = 0;
function render() { if (renderQ) return; renderQ = requestAnimationFrame(() => { renderQ = 0; renderNow(); }); }
function renderNow() {
  if (!WX.hours) return;
  $('areaName').textContent = area().name.split(',')[0] + (WX.live ? '' : ' · demo weather');
  $('callNum').textContent = S.num; $('callLink').href = 'tel:' + S.num;
  document.querySelectorAll('.numTxt').forEach(e => e.textContent = S.num);
  document.querySelectorAll('.numLink').forEach(e => e.href = 'tel:' + S.num);
  const R = { 'ops-news': renderOpsNews, me: renderMe, 'me-check': renderCheck, 'me-help': renderHelp, 'me-guides': renderGuides, 'me-info': renderCard, 'me-upd': renderUpdates, com: renderCom, 'com-homes': renderHomes, 'com-res': renderRes, 'com-news': renderNews, ops: renderOps, 'ops-roads': renderRoads, 'ops-plan': renderPlan, welcome: renderWelcome }[view];
  try { R && R(); } catch (e) { console.error(e); }
  ic();
}
Store.onChange(src => { render(); updBadgeNow(); if (src === 'remote' && view.startsWith('ops')) { const n = D().incidents.filter(i => i.status === 'new').length; if (n > (render.lastNew || 0)) toast('New incident received'); render.lastNew = n; } });

/* ---------- settings ---------- */
$('unit').value = S.unit; $('num').value = S.num;
$('unit').onchange = () => { S.unit = $('unit').value; Store.saveSettings(); render(); paintUnitSeg(); };
function paintUnitSeg() { document.querySelectorAll('#unitSeg [data-u]').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === $('unit').value)); }
document.querySelectorAll('#unitSeg [data-u]').forEach(b => b.onclick = () => { $('unit').value = b.dataset.u; $('unit').dispatchEvent(new Event('change')); });
paintUnitSeg();
$('num').onchange = () => { S.num = $('num').value; Store.saveSettings(); render(); };
function netState() { const on = navigator.onLine, m = Store.sync ? Store.sync.mode : 'local';
  $('net').classList.toggle('off', !on || m === 'offline');
  $('net').querySelector('span').textContent = !on ? 'Offline' : m === 'live' ? 'Live sync' : m === 'offline' ? 'Reconnecting' : 'Online';
  $('net').title = m === 'live' ? 'Changes sync to every device in real time' : m === 'local' ? 'This copy runs in your browser only' : 'Changes are saved and will sync when the server is back'; }
Store.onChange(src => { if (src === 'sync') netState(); if (src === 'denied') toast('That change needs the staff code, so it was not saved.'); });
addEventListener('online', () => { netState(); const n = Store.outbox().length; if (n) toast('Back online. Sending saved requests.'); }); addEventListener('offline', netState); netState();

/* ---------- area selection ---------- */
async function geocode(q, box, done) {
  box.textContent = 'Searching…';
  try {
    const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=6&name=' + encodeURIComponent(q));
    const j = await r.json(), res = j.results || [];
    if (!res.length) { box.textContent = 'No place found. Try a larger nearby town.'; return; }
    box.innerHTML = res.map((p, i) => `<button type="button" class="soft sm" data-i="${i}">${esc(p.name)}${p.admin1 ? ', ' + esc(p.admin1) : ''} · ${esc(p.country_code || '')}</button>`).join('');
    box.querySelectorAll('button').forEach(b => b.onclick = () => { const p = res[b.dataset.i]; done({ name: p.name + (p.admin1 ? ', ' + p.admin1 : ', ' + (p.country || '')), lat: p.latitude, lon: p.longitude, cc: p.country_code }); });
  } catch (e) { box.textContent = 'Could not reach the place search (offline?).'; }
}
// the app needs a place before it can show anything local: alerts, requests and updates are all scoped to it
let areaNext = null;
function askArea(v) {
  areaNext = v; $('areaTitle').textContent = 'Where are you?'; $('areaWhy').hidden = false; $('areaX').style.display = 'none';
  $('areaResults').textContent = ''; $('areaQ').value = ''; $('areaQ').placeholder = 'Your town or city';
  if (!$('areaDlg').open) $('areaDlg').showModal(); setTimeout(() => $('areaQ').focus(), 30);
}
$('areaDlg').addEventListener('cancel', e => { if (areaNext) e.preventDefault(); });
function setArea(a) {
  D().area = a; Store.commit(); Store.sync.rescope();
  if (areaNext) { const v = areaNext; areaNext = null; $('areaTitle').textContent = 'Choose your area'; $('areaWhy').hidden = true; $('areaX').style.display = ''; setTimeout(() => { if (location.hash.slice(1) === v) route(); else location.hash = v; }, 0); }
  Object.values(maps).forEach(mp => { mp.fitted = false; mp.fly(a.lat, a.lon, 12.5); });
  WX.hospitals = []; WX.hospLoaded = false; previewData.cache = null;
  if (a.cc === 'IN' || ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'SE', 'FI', 'NO', 'DK', 'PL', 'CZ', 'IE'].includes(a.cc)) S.num = '112';
  else if (a.cc === 'GB') S.num = '999'; else if (a.cc === 'AU') S.num = '000'; else if (a.cc === 'US' || a.cc === 'CA') S.num = '911';
  $('num').value = S.num; Store.saveSettings();
  loadWeather(true);
  // show the chosen place, not what was typed, and bring the person back to the live conditions at the top
  if ($('setupCity')) $('setupCity').value = a.name; if ($('areaQ')) { $('areaQ').value = ''; $('areaQ').placeholder = a.name; }
  if (document.body.dataset.page === 'landing') window.scrollTo({ top: 0, behavior: 'smooth' });
  if (window.Landing) Landing.update();
  toast('Area set to ' + a.name);
}
$('areaBtn').onclick = () => { $('areaResults').textContent = ''; $('areaQ').value = ''; $('areaQ').placeholder = area().name + ' (type a new place)'; $('areaDlg').showModal(); setTimeout(() => $('areaQ').focus(), 30); };
$('areaForm').addEventListener('submit', e => { e.preventDefault(); const q = $('areaQ').value.trim(); if (q) geocode(q, $('areaResults'), a => { $('areaDlg').close(); setArea(a); }); });
$('areaGps').onclick = () => {
  if (!navigator.geolocation) { $('areaResults').textContent = 'Location is not available in this browser.'; return; }
  $('areaResults').textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(p => { $('areaDlg').close(); setArea({ name: 'My location', lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4), cc: (navigator.language || '').split('-')[1] || '' }); }, () => { $('areaResults').textContent = 'Location permission was refused. Search instead.'; }, { timeout: 10000 });
};
$('setupForm').addEventListener('submit', e => { e.preventDefault(); const q = $('setupCity').value.trim(); if (q) geocode(q, $('setupResults'), a => { $('setupResults').textContent = ''; setArea(a); $('setupNote').textContent = 'Area set to ' + a.name + '. Now load the demo neighbourhood or pick a role.'; }); });
$('demoBtn').onclick = () => { if (!D().area) D().area = area(); Store.loadDemo(); Object.values(maps).forEach(mp => mp.fitted = false); toast('Demo neighbourhood loaded around ' + area().name.split(',')[0] + '. Records are marked "Sample".'); };
function renderWelcome() { $('demoBtn').textContent = D().demo ? 'Reload demo neighbourhood' : 'Load demo neighbourhood'; if (window.Landing) Landing.update(); }

/* ---------- chart ---------- */
function lineChart(svg, series, o) {
  const w = svg.clientWidth || 600, h = svg.clientHeight || 220, p = { l: 40, r: 8, t: 10, b: 24 };
  const all = series.flatMap(s => s.v).concat((o.marks || []).map(m => m.v));
  let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo) * .1 || 5; lo -= pad; hi += pad;
  const n = series[0].v.length, X = i => p.l + i * (w - p.l - p.r) / (n - 1), Y = v => p.t + (hi - v) * (h - p.t - p.b) / (hi - lo);
  let g = '';
  if (o.bars) { const bm = Math.max(...o.bars, .01); o.bars.forEach((b, i) => { if (b > 0) { const bh = b / bm * (h - p.t - p.b) * .35; g += `<rect x="${X(i) - 1.5}" y="${h - p.b - bh}" width="3" height="${bh}" fill="#A9D8E8" opacity=".28" rx="1.5"/>`; } }); }
  for (let k = 0; k < 5; k++) { const v = lo + (hi - lo) * k / 4; g += `<line x1="${p.l}" x2="${w - p.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".08"/><text x="${p.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${Math.round(v)}°</text>`; }
  (o.marks || []).forEach(m => { g += `<line x1="${p.l}" x2="${w - p.r}" y1="${Y(m.v)}" y2="${Y(m.v)}" stroke="${m.c}" stroke-dasharray="4 4" opacity=".85"/><text x="${w - p.r - 4}" y="${Y(m.v) - 4}" text-anchor="end" font-size="11" fill="${m.c}">${esc(m.label)}</text>`; });
  const step = Math.max(1, Math.round(n / (w < 500 ? 3 : 6)));
  for (let i = 0; i < n; i += step) g += `<text x="${X(i)}" y="${h - 6}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".6">${esc(o.xl(i))}</text>`;
  series.forEach(s => { g += `<path class="draw" pathLength="1" d="${s.v.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')}" fill="none" stroke="${s.c}" stroke-width="${s.w || 2.5}" stroke-linejoin="round"/>`; });
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = g;
}

/* =========================================================
   INDIVIDUAL
   ========================================================= */
function newsItem(n) { return `<div class="news ${esc(n.level)}"><i data-lucide="${n.from === 'rescue' ? 'siren' : 'megaphone'}"></i><div><b>${n.level === 'critical' ? 'Urgent: ' : ''}${n.title ? esc(n.title) : ''}</b>${n.title && n.text ? '<br>' : ''}${esc(n.text || '')}<div class="tiny mute">${n.from === 'rescue' ? 'Rescue team update' : 'Community announcement'}${n.zone ? ' · ' + esc(n.zone) : ''} · ${ago(n.createdAt)}</div></div></div>`; }
function newsHtml() {
  return D().news.slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 3).map(n => `<div class="news ${esc(n.level)}"><i data-lucide="${n.from === 'rescue' ? 'siren' : 'megaphone'}"></i><div><b>${n.level === 'critical' ? 'Urgent: ' : ''}${n.title ? esc(n.title) : ''}</b>${n.title && n.text ? '<br>' : ''}${esc(n.text || '')}<div class="tiny mute">${n.from === 'rescue' ? 'Rescue team update' : 'Community announcement'}${n.zone ? ' · ' + esc(n.zone) : ''} · ${ago(n.createdAt)}</div></div></div>`).join('');
}
function renderMe() {
  $('meNews').innerHTML = newsHtml() + (D().news.length > 3 ? `<a class="ci-l" href="#me-upd" style="display:inline-block;margin:-4px 0 12px">See all ${D().news.length} updates</a>` : '');
  const r = risk(), now = WX.hours[0], wc = HS.windChill(now.temp, now.wind), fb = HS.frostbiteMinutes(wc);
  const src = WX.live ? `Live forecast${WX.stale ? ' (saved, offline)' : ''} · updated ${ago(WX.fetchedAt)}` : 'Demo weather: set your area for the live forecast';
  const alerts = WX.alerts.length ? `<div style="margin-top:12px;background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:10px 12px"><b>Official alerts (${esc(WX.alertsSource)})</b>${WX.alerts.slice(0, 3).map(a => `<div class="small">${esc(a.headline || a.event)}</div>`).join('')}</div>` : (WX.live && area().cc === 'US' && WX.alertsSource ? '<div class="small" style="margin-top:10px;opacity:.9">No active NWS alerts for this point.</div>' : (WX.live ? '<div class="small" style="margin-top:10px;opacity:.9">Always follow your national weather service\'s official warnings.</div>' : ''));
  $('riskCard').style.setProperty('--c', RISKC[r.level]);
  $('riskCard').innerHTML = `<div class="risk-l"><div class="small" style="opacity:.92">${esc(area().name)} · next 24 hours</div><div class="lv">${r.name}</div><ul>${r.reasons.slice(0, 3).map(x => `<li>${esc(x.replace(/(-?\d+)°F/g, (m, n) => T(+n)).replace(/(\d+(\.\d)?) in of snow/, (m, n) => SN(+n) + ' of snow').replace(/(\d+) mph/, (m, n) => W(+n)))}</li>`).join('')}</ul>${alerts}<div class="tiny" style="margin-top:12px;opacity:.85">${src}</div></div>
  <div class="risk-r"><div class="stat"><b>${T(now.temp)}</b><span>Air temperature now</span></div><div class="stat"><b>${T(wc)}</b><span>Feels like (wind chill)</span></div><div class="stat"><b>${W(now.wind)}</b><span>Wind, gusts ${W(now.gust || now.wind)}</span></div><div class="stat"><b>${SN(r.snow24)}</b><span>Snow in next 24 h</span></div>
  ${fb ? `<div class="stat alert"><b style="color:var(--crit)">${fb} minutes</b><span>until frostbite on exposed skin right now. Cover every inch of skin.</span></div>` : `<div class="stat" style="grid-column:1/-1"><b>${T(r.wcMin)}</b><span>Coldest feels-like in the next 24 h${HS.frostbiteMinutes(r.wcMin) ? `: frostbite possible in ${HS.frostbiteMinutes(r.wcMin)} min` : ''}</span></div>`}</div>`;
  // my requests
  const mine = D().incidents.filter(i => S.mine.includes(i.id)).concat(Store.outbox().map(i => Object.assign({ queued: true }, i))).sort((a, b) => b.createdAt - a.createdAt);
  $('myReqs').innerHTML = reqListHtml(mine, 5);
  const H = WX.hours.slice(0, 72), days = [];
  H.forEach(x => { const d = new Date(x.t), k = d.toDateString(); let o = days.find(y => y.k === k); if (!o) days.push(o = { k, t: x.t, lo: 99, loT: x.t, hi: -99, snow: 0 }); const f = HS.windChill(x.temp, x.wind); if (f < o.lo) { o.lo = f; o.loT = x.t; } o.hi = Math.max(o.hi, x.temp); o.snow += x.snow || 0; });
  const lvl = f => f <= -18 ? ['Dangerous cold', 'var(--crit)', 'Frostbite in 30 min on bare skin'] : f <= 14 ? ['Very cold', 'var(--warn)', 'Cover up fully outside'] : f <= 32 ? ['Freezing', 'var(--watch)', 'Ice on roads and steps'] : f <= 50 ? ['Cold', 'var(--info)', 'Wear warm layers'] : ['Mild', 'var(--ok)', 'No cold danger'];
  $('wxDays').innerHTML = days.slice(0, 3).map((d, i) => { const L = lvl(d.lo); return `<div class="wxd-r" style="--c:${L[1]}"><div class="wxd-d"><b>${i ? new Date(d.t).toLocaleDateString(undefined, { weekday: 'long' }) : 'Today'}</b><span class="wxd-l">${L[0]}</span></div><div class="wxd-v"><span>Coldest <b>${T(d.lo)}</b> <small>around ${new Date(d.loT).toLocaleTimeString(undefined, { hour: 'numeric' })}</small></span><span>Warmest <b>${T(d.hi)}</b></span>${d.snow >= .1 ? `<span>Snow <b>${SN(d.snow)}</b></span>` : ''}</div><div class="wxd-n small">${L[2]}</div></div>`; }).join('');
  const worst = H.reduce((a, b) => HS.windChill(b.temp, b.wind) < HS.windChill(a.temp, a.wind) ? b : a);
  $('wxNote').textContent = `"Coldest" is how cold it feels with the wind. The coldest moment is around ${hr(worst.t)}, feeling like ${T(HS.windChill(worst.temp, worst.wind))}.`;
}

/* ---------- SOS ---------- */
const SELF_TYPES = ['unresponsive', 'co', 'chest', 'hypothermia', 'frostbite', 'trapped', 'vehicle', 'noheat', 'medpower', 'medical', 'supplies', 'other'];
let sosType = null, sosGps = null;
function openSOS(mode, pre) {
  pre = pre || {};
  $('sosMode').value = mode; sosType = pre.type || null; sosGps = null;
  $('sosTitle').textContent = mode === 'report' ? 'Report someone at risk' : "What's happening?";
  $('sosTypes').innerHTML = SELF_TYPES.map(k => `<button type="button" data-t="${k}" aria-pressed="${k === sosType}">${esc(HS.INCIDENT_TYPES[k].label)}</button>`).join('');
  if ($('sosErr')) $('sosErr').remove();
  $('sosTypes').querySelectorAll('button').forEach(b => b.onclick = () => { sosType = b.dataset.t; if ($('sosErr')) $('sosErr').remove(); $('sosTypes').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('sosPeople').value = pre.people || 1; $('sosConscious').value = 'yes';
  ['sosOut', 'sosConf', 'sosEld', 'sosInf', 'sosDis', 'sosMeds'].forEach(i => $(i).checked = false);
  if (pre.outdoors) $('sosOut').checked = true; if (pre.confusion) $('sosConf').checked = true; if (pre.infant) $('sosInf').checked = true; if (pre.elderly) $('sosEld').checked = true; if (pre.noMeds) $('sosMeds').checked = true;
  $('sosWhere').value = S.card.cAddr && mode !== 'report' ? S.card.cAddr : ''; $('sosNote').value = pre.note || ''; $('sosGpsTxt').textContent = 'Not added';
  $('sosDlg').showModal();
}
$('sosBtn').onclick = () => openSOS('self');
$('sosFab').onclick = () => openSOS('self');
$('reportOther').onclick = e => { e.preventDefault(); openSOS('report'); };
$('sosGps').onclick = () => {
  if (!navigator.geolocation) { $('sosGpsTxt').textContent = 'GPS not available; describe where you are.'; return; }
  $('sosGpsTxt').textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(p => { sosGps = { lat: p.coords.latitude, lon: p.coords.longitude, acc: Math.round(p.coords.accuracy) }; $('sosGpsTxt').textContent = `Added (±${sosGps.acc} m)`; }, () => { $('sosGpsTxt').textContent = 'Permission refused. Describe where you are.'; }, { enableHighAccuracy: true, timeout: 12000 });
};
$('sosForm').addEventListener('submit', e => {
  e.preventDefault();
  if (!sosType) { const t = $('sosTypes'); t.classList.remove('shake'); void t.offsetWidth; t.classList.add('shake'); if (!$('sosErr')) t.insertAdjacentHTML('afterend', '<p class="err" id="sosErr" role="alert">Choose what is happening so responders send the right help.</p>'); return; }
  const a = area(), mode = $('sosMode').value;
  const inc = {
    type: sosType, people: Math.max(1, +$('sosPeople').value || 1), conscious: $('sosConscious').value === 'no' ? false : true,
    outdoors: $('sosOut').checked, confusion: $('sosConf').checked, noMeds: $('sosMeds').checked,
    vulnerable: { elderly: $('sosEld').checked, infant: $('sosInf').checked, disability: $('sosDis').checked },
    locLabel: $('sosWhere').value.trim() || (sosGps ? 'GPS location' : 'Location not given'), note: $('sosNote').value.trim(),
    source: mode === 'report' ? 'report' : 'sos', approx: !sosGps,
    lat: sosGps ? sosGps.lat : a.lat + (Math.random() - .5) * 0.01, lon: sosGps ? sosGps.lon : a.lon + (Math.random() - .5) * 0.01
  };
  if (inc.type === 'noheat') inc.hoursUntilUnsafe = HS.hoursUntilUnsafe({ noHeat: true, elderly: inc.vulnerable.elderly, infant: inc.vulnerable.infant, insulation: 'average', type: 'house', indoor: 64 }, outdoorTemps()).hours;
  if (inc.type === 'hypothermia' && inc.confusion === false && inc.conscious) { /* shivering only */ }
  const t = HS.triage(inc, { wcNow: wcNow() });
  const res = Store.submitIncident(inc);
  $('sosDlg').close();
  showDone(inc, t, res.queued);
});
const TYPE_GUIDE = { unresponsive: 'hypothermia', co: 'co', chest: 'chest', hypothermia: 'hypothermia', frostbite: 'frostbite', vehicle: 'vehicle', noheat: 'outage', medpower: 'outage', trapped: null, medical: null, supplies: null, other: null };
function guideHtml(id) { const g = GUIDES.find(x => x.id === id); return g ? g.html.replaceAll('%N', esc(S.num)) : ''; }
function showDone(inc, t, queued) {
  const urgent = t.band === 'Critical' || t.band === 'High';
  const g = TYPE_GUIDE[inc.type];
  const msg = `${inc.source === 'report' ? 'Someone near me needs help' : 'I NEED HELP'}: ${HS.INCIDENT_TYPES[inc.type].label}. ${inc.locLabel}${inc.approx ? '' : ` (GPS ${inc.lat.toFixed(5)}, ${inc.lon.toFixed(5)})`}. ${clock(Date.now())}. Please call me, and call ${S.num} if you can't reach me.`;
  $('doneBody').innerHTML = `
    ${urgent || inc.conscious === false ? `<div class="callbar"><i data-lucide="phone"></i><span>${inc.conscious === false ? 'Someone is not responding.' : 'This is urgent.'} Call <a href="tel:${esc(S.num)}">${esc(S.num)}</a> now if you haven't.</span></div>` : ''}
    <p><b>${queued ? 'You are offline. Your request is saved on this phone and will send automatically when you reconnect.' : 'Your request was sent to local coordinators and rescue teams.'}</b> You can follow its status on your home screen.</p>
    <div class="row" style="margin-bottom:12px"><span class="pill chip-c band-${t.band}">${BANDW[t.band] || t.band} priority</span><span class="small mute">${esc(t.reasons.slice(0, 3).map(plain).join(' · '))}</span></div>
    ${g ? `<details open class="guide" style="--c:var(--crit)"><summary><span class="ic"><i data-lucide="briefcase-medical"></i></span><b>What to do while you wait</b><i data-lucide="chevron-down"></i></summary><div class="gb">${guideHtml(g)}</div></details>` : ''}
    <h4 style="margin-top:16px">Tell your emergency contacts</h4><p class="msg">${esc(msg)}</p>
    <div class="row"><button type="button" class="soft sm" id="doneCopy"><i data-lucide="copy"></i>Copy</button><a class="small" href="sms:?&body=${encodeURIComponent(msg)}">Open in text messages</a>${S.card.cCon ? `<span class="small mute">Contact: ${esc(S.card.cCon)}</span>` : ''}</div>`;
  $('doneDlg').showModal(); ic();
  $('doneCopy').onclick = () => copyText(msg);
}

/* ---------- Am I safe? ---------- */
function renderCheck() {
  const A = S.check;
  $('checkQs').innerHTML = '<h3 style="margin:0">Your situation</h3>' + CHECK_QS.map(q => `<div class="q"><span>${esc(q.q)}</span><span class="seg" role="group"><button type="button" data-q="${q.id}" data-v="1" aria-pressed="${A[q.id] === true}">${q.yes}</button><button type="button" data-q="${q.id}" data-v="0" aria-pressed="${A[q.id] === false}">${q.no}</button></span></div>`).join('') +
    (A.heat === false ? `<div class="grid g4" style="padding-top:12px;border-top:1px solid var(--line)"><label>Indoor temp now <input id="ckIn" type="number" value="${Math.round(Tn(A.indoor || 64))}"></label><label>Insulation <select id="ckIns"><option value="poor">Poor</option><option value="average">Average</option><option value="good">Good</option></select></label><label>Home type <select id="ckType"><option value="house">House</option><option value="apartment">Apartment</option><option value="mobile">Mobile home</option></select></label><label class="ck" style="align-self:end"><input type="checkbox" id="ckRoom"> We'll stay in one closed room</label></div>` : '') +
    '<div class="row" style="padding-top:12px"><button type="button" class="ghost sm" id="ckReset">Start over</button></div>';
  $('checkQs').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { S.check[b.dataset.q] = b.dataset.v === '1'; Store.saveSettings(); renderCheck(); ic(); });
  if ($('ckIn')) {
    $('ckIns').value = A.ins || 'average'; $('ckType').value = A.htype || 'house'; $('ckRoom').checked = !!A.room;
    const up = () => { A.indoor = toF(+$('ckIn').value || 64); A.ins = $('ckIns').value; A.htype = $('ckType').value; A.room = $('ckRoom').checked; Store.saveSettings(); renderCheckOut(); ic(); };
    ['ckIn', 'ckIns', 'ckType', 'ckRoom'].forEach(i => $(i).addEventListener('change', up));
  }
  $('ckReset').onclick = () => { S.check = {}; Store.saveSettings(); renderCheck(); ic(); };
  renderCheckOut();
}
function renderCheckOut() {
  const A = S.check, answered = CHECK_QS.filter(q => A[q.id] != null).length;
  if (answered < 3) { $('checkOut').innerHTML = `<h3>Your plan</h3><div class="empty">Answer the questions and your plan appears here.<br><span class="small">${answered}/${CHECK_QS.length} answered</span></div>`; return; }
  const flags = [], r = risk(), wc = wcNow(), fb = HS.frostbiteMinutes(wc);
  const F = (lvl, icon, title, body, act) => flags.push({ lvl, icon, title, body, act });
  let heatBlock = '', reqType = null;
  if (A.indoors === false) F(3, 'house', 'Get indoors or to a warming shelter now', `It feels like ${T(wc)} outside.${fb ? ` Exposed skin can freeze in about ${fb} minutes.` : ''} If you can't reach shelter, call ${S.num}.`, ['Find a shelter', '#me-help']);
  if (A.heat === false) {
    const home = { noHeat: true, infant: A.kids, elderly: A.elder, insulation: A.ins || 'average', type: A.htype || 'house', indoor: A.indoor || 64 };
    const tau = HS.homeTau(home.insulation, home.type, A.room);
    const series = HS.coolHome(home.indoor, tau, outdoorTemps()), lim = (A.kids || A.elder) ? 55 : 50;
    const i = series.findIndex(v => v < lim), H = WX.hours;
    reqType = 'noheat';
    F(i >= 0 && i <= 6 ? 3 : 2, 'thermometer-snowflake', 'No heating', `Hearth's heat-loss model, using tonight's forecast, says your home stays above ${T(lim)} for <b>${i < 0 ? 'at least 72 hours' : 'about ' + i + ' hours'}</b>${i >= 0 ? ` (until ${clock(H[i].t)})` : ''}.${(A.kids || A.elder) ? ` We use ${T(55)} because infants and older people lose heat faster.` : ''}`);
    heatBlock = `<div class="card" style="margin-top:12px;background:var(--soft);box-shadow:none"><div class="small mute">Safe at home for</div><div class="big" style="color:${i >= 0 && i <= 6 ? 'var(--crit)' : i >= 0 && i <= 18 ? 'var(--warn)' : 'var(--ok)'}">${i < 0 ? '72+ h' : i + ' h'}</div>${(() => { const lo = Math.min(...series.slice(0, 72)), loK = series.indexOf(lo), pct = i < 0 ? 100 : Math.max(3, i / 72 * 100); return `<div class="tl"><i style="width:${pct}%"></i>${i >= 0 ? '<b></b>' : ''}</div><div class="tl-l"><span>Now</span><span>${i < 0 ? 'Still warm enough at the end of the forecast (72 h)' : 'Too cold inside from about ' + clock(H[i].t)}</span></div><div class="tl-s"><div><b>${T(series[0])}</b><span>inside now</span></div><div><b>${T(lo)}</b><span>coldest inside, ${clock(H[Math.max(0, loK)].t)}</span></div><div><b>${T(lim)}</b><span>danger line</span></div></div>`; })()}
      ${i < 0 ? `<p class="small" style="margin:10px 0 0"><b style="color:var(--ok)">Nothing to do right now.</b> Your home stays warm enough for the whole forecast. If the power or heating fails later, answer "No" to the heating question again and Hearth will give you a plan.</p>` : `<ol class="small" style="padding-left:18px;margin:8px 0 0"><li><b>Now:</b> one small room, door shut, blankets over windows. Layers, hats, dry socks. Warm food and drinks.</li><li><b>Now:</b> no oven, grill or generator indoors for heat (carbon monoxide).</li>${i >= 0 ? `<li><b>By ${clock(H[Math.max(0, i - 3)].t)}:</b> let taps drip, open sink cabinets, fill jugs with water.</li><li><b>Before ${clock(H[Math.max(0, i - 2)].t)}:</b> leave for a warming shelter or someone with heat.</li>` : '<li>Your home should stay safe through the forecast, but leave if anyone feels unwell.</li>'}</ol>`}<p class="tiny mute" style="margin:8px 0 0">Estimate from a physics model, not a guarantee. If you feel unsafe, leave early.</p></div>`;
  }
  if (A.medpower) { F(2, 'plug-zap', 'Powered medical equipment', 'Keep backup batteries charged, tell your power company you depend on electricity, and plan which shelter with a generator you would go to. If power fails, go early.', ['Shelters with generators', '#me-help']); reqType = reqType || 'medpower'; }
  if (A.food === false || A.water === false) { F(2, 'package', 'Low on ' + [A.food === false && 'food', A.water === false && 'water'].filter(Boolean).join(' and '), 'You need 3 days of food that needs no cooking and 1 gallon (4 L) of water per person per day. Ask your community for supplies.'); reqType = reqType || 'supplies'; }
  if (A.meds === false) { F(2, 'pill', 'Low on essential medicine', 'Call your pharmacy before the storm, or request a delivery through your community.'); reqType = reqType || 'supplies'; }
  if (A.coalarm === false) F(2, 'flame', 'No carbon monoxide alarm', 'CO kills in winter when people heat homes with generators, grills or ovens. Get a battery CO alarm and never use those indoors.', ['Read the CO guide', '#me-guides']);
  if (A.phone === false) F(1, 'battery-low', 'Charge your phone and a power bank', 'Do it now while you have power. Turn on low-power mode.');
  if (A.kids || A.elder) F(1, 'baby', 'Someone vulnerable is with you', 'Infants and older adults lose body heat faster. Check them often for the warning signs in the hypothermia guide.', ['Hypothermia signs', '#me-guides']);
  const yes = ['indoors', 'heat', 'food', 'water', 'meds', 'coalarm', 'phone'].filter(k => A[k] === true).length;
  const score = Math.round(yes / 7 * 100);
  const LV = ['var(--info)', 'var(--info)', 'var(--warn)', 'var(--crit)'];
  $('checkOut').innerHTML = `<div class="row between"><h3 style="margin:0">Your plan</h3><span class="pill" style="background:${score >= 80 ? 'var(--ok)' : score >= 50 ? 'var(--watch)' : 'var(--crit)'};color:#fff">Readiness ${score}%</span></div>
    <p class="small mute" style="margin:6px 0 12px">Area risk: <b>${r.name}</b>. Feels like ${T(wc)} now.</p>
    ${flags.length ? flags.sort((a, b) => b.lvl - a.lvl).map(f => `<div class="flag" style="--c:${LV[f.lvl]}"><i data-lucide="${f.icon}"></i><div><b>${esc(f.title)}</b><div class="small">${f.body}</div>${f.act ? `<a class="small b" href="${f.act[1]}">${esc(f.act[0])} →</a>` : ''}</div></div>`).join('') : '<div class="flag" style="--c:var(--ok)"><i data-lucide="circle-check"></i><div><b>You look well prepared.</b><div class="small">Keep checking the forecast and on your neighbours.</div></div></div>'}
    ${heatBlock}
    ${reqType ? `<button type="button" class="hot" id="ckReq" style="margin-top:12px;width:100%"><i data-lucide="hand-heart"></i>Request help from my community</button>` : ''}`;
  if ($('ckReq')) $('ckReq').onclick = () => openSOS('self', { type: reqType, infant: A.kids, elderly: A.elder, noMeds: A.meds === false, note: flags.map(f => f.title).join('; ') });
}

/* ---------- Find help ---------- */
let helpTab = 'shelters', helpSel = null, helpFrom = null;
document.querySelectorAll('#helpTabs button').forEach(b => b.onclick = () => { helpTab = b.dataset.t; document.querySelectorAll('#helpTabs button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderHelp(); ic(); });
const dirLink = p => `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lon}`;
function helpPlaces() {
  const a = helpFrom || area();
  const sh = D().shelters.map(s => ({ ...s, kind: 'shelter', key: 's' + s.id, d: HS.km(a, s) })).sort((x, y) => (y.open - x.open) || x.d - y.d);
  const ho = WX.hospitals.map((h, k) => ({ ...h, kind: 'hospital', key: 'h' + k, d: HS.km(a, h) })).sort((x, y) => x.d - y.d).slice(0, 12);
  const pl = sh.length ? [] : (WX.places || []).map((p, k) => ({ ...p, pkind: 'place', key: 'p' + k, d: HS.km(a, p), open: true, capacity: 0, occupancy: 0 })).sort((x, y) => x.d - y.d).slice(0, 10);
  return { a, sh, ho, pl };
}
function renderHelp() {
  const mp = getMap('helpMap', { three: true }), { a, sh, ho, pl } = helpPlaces();
  const sel = k => () => { helpSel = k; renderHelp(); ic(); };
  if (mp) {
    if (!mp.ctl) { mp.ctl = 1; mp.controls($('helpCtrl'), { locate: locateMe }); mp.basemaps($('helpBases')); }
    mp.setMarkers('you', [MK.you(a)]);
    const selC = (m, k) => Object.assign(m, helpSel === k ? { cls: 'mk-sq sel' } : {});
    mp.setMarkers('places', [].concat(pl.map(p => selC(Object.assign(MK.hospital(p, sel(p.key)), { color: '#5E8F6A', title: p.name + ', ' + p.kind }), p.key)), sh.map(x => selC(MK.shelter(x, sel(x.key)), x.key)), ho.map(h => selC(MK.hospital(h, sel(h.key)), h.key))));
    mp.setMarkers('roads', D().roads.map(MK.road));
    fit(mp, [a].concat(sh.slice(0, 4), ho.slice(0, 3)), { padding: { top: 80, bottom: 80, left: innerWidth > 900 ? 460 : 40, right: 80 } });
  }
  let html = '';
  const row = (p, ico, c, meta, extra) => `<button type="button" class="prow${helpSel === p.key ? ' on' : ''}" data-k="${p.key}" style="--c:${c}"><span class="ic"><i data-lucide="${ico}"></i></span><span class="pt"><b>${esc(p.name)}</b><span class="small mute">${meta}</span>${extra || ''}</span><span class="pd num">${KM(p.d)}</span></button>`;
  if (helpTab === 'shelters') html = sh.length ? sh.map(s => { const free = Math.max(0, s.capacity - s.occupancy), pct = Math.min(100, s.occupancy / s.capacity * 100), stale = Date.now() - s.verifiedAt > 3 * 3600e3;
      return row(s, 'house', s.open ? 'var(--ok)' : 'var(--mute)', s.open ? (free ? `${free} of ${s.capacity} spaces free` : 'Full') : 'Closed', s.open ? `<span class="cap"><i style="width:${pct}%;background:${pct > 90 ? 'var(--crit)' : pct > 70 ? 'var(--warn)' : 'var(--ok)'}"></i></span><span class="tiny" style="color:${stale ? 'var(--warn)' : 'var(--mute)'}">Verified ${ago(s.verifiedAt)}${stale ? '. Call ahead' : ''}</span>` : ''); }).join('')
      : (pl.length ? `<p class="small mute" style="margin:0 0 8px">No shelters listed by your community yet. These public buildings near you often open as warming centres: call or check before you go.</p>` + pl.map(p => row(p, p.kind === 'Library' ? 'library' : p.kind === 'Shelter' ? 'house' : 'landmark', 'var(--ok)', esc(p.kind))).join('') + '<p class="tiny mute" style="margin-top:8px">From OpenStreetMap.</p>' : `<div class="empty small">Your community hasn't listed shelters yet.${area().cc === 'US' ? ' In the U.S., call <b>211</b> to find a warming centre.' : ' Contact your local authority.'}</div>`);
  else if (helpTab === 'hosp') html = !WX.hospLoaded ? [1, 2, 3].map(() => '<div class="prow"><span class="ic skel"></span><span class="pt"><span class="skel" style="height:14px;width:70%;display:block"></span><span class="skel" style="height:11px;width:40%;display:block;margin-top:8px"></span></span></div>').join('')
      : ho.length ? ho.map(h => row(h, 'hospital', 'var(--ice-t)', `${h.clinic ? 'Clinic' : 'Hospital'}${h.emergency === 'yes' ? ' · emergency department' : ''}`)).join('') + '<p class="tiny mute" style="margin-top:8px">From OpenStreetMap. In an emergency call ' + esc(S.num) + ' instead of driving.</p>'
      : (WX.osmFail ? '<div class="empty small">Couldn\'t reach the map service just now.<br><button type="button" class="ci-l" id="osmRetry" style="margin-top:10px">Try again</button><br><span class="tiny">In an emergency call ' + esc(S.num) + '.</span></div>' : '<div class="empty small">No hospitals found within 80 km on OpenStreetMap. Call ' + esc(S.num) + ' in an emergency.</div>');
  else html = D().roads.length ? D().roads.slice().sort((x, y) => y.reportedAt - x.reportedAt).map(r => `<div class="prow" style="--c:${rd(r)[4]}"><span class="ic"><i data-lucide="${rd(r)[2]}"></i></span><span class="pt"><b>${esc(r.label)}</b><span class="small mute">${rd(r)[0]} · ${r.verified ? '<b style="color:var(--ok-t)">Verified</b>' : '<b style="color:var(--warn-t)">Unverified report</b>'} · ${ago(r.reportedAt)}</span></span></div>`).join('') : '<div class="empty small">No road reports yet.</div>';
  $('helpList').innerHTML = html;
  if ($('osmRetry')) $('osmRetry').onclick = () => { WX.hospLoaded = false; renderHelp(); loadHospitals(); };
  $('helpList').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { helpSel = b.dataset.k; renderHelp(); ic(); });
  helpCard(sh.concat(ho, pl).find(p => p.key === helpSel), a, mp);
}
async function helpCard(p, from, mp) {
  const card = $('helpCard');
  if (!p) { card.hidden = true; if (mp) { mp.clearGeo('hroute'); mp.clearGeo('rings'); } return; }
  if (helpCard.key === p.key + '|' + from.lat) { card.hidden = false; return; }
  helpCard.key = p.key + '|' + from.lat;
  const free = p.kind === 'shelter' ? Math.max(0, p.capacity - p.occupancy) : null;
  card.hidden = false;
  card.innerHTML = `<div class="ec-h"><span class="label" style="margin:0">${p.kind === 'shelter' ? 'Warming shelter' : 'Hospital'}</span><button type="button" class="ghost sm" id="hcClose" aria-label="Close">✕</button></div>
    <h3>${esc(p.name)}</h3>
    <div class="ec-stats"><div><b class="num" id="hcKm">${KM(p.d)}</b><span>straight line</span></div><div><b class="num" id="hcMin"><span class="skel" style="display:inline-block;width:56px;height:20px"></span></b><span id="hcMinL">by road</span></div>${free != null ? `<div><b class="num">${p.open ? free : '—'}</b><span>${p.open ? 'spaces free' : 'closed'}</span></div>` : ''}</div>
    <p class="small mute" id="hcNote">Finding the road route…</p>
    <div class="row"><a class="btn-amber ln-btn" href="${dirLink(p)}" target="_blank" rel="noopener">Directions</a>${p.phone ? `<a class="ghost-a" href="tel:${esc(p.phone)}">Call ${esc(p.phone)}</a>` : ''}<button type="button" class="ghost sm" id="hcMe">From my location</button></div>`;
  $('hcClose').onclick = () => { helpSel = null; helpCard.key = null; renderHelp(); };
  $('hcMe').onclick = locateMe;
  if (mp) {
    mp.setGeo('rings', HMap.fc([1.25, 0.83, 0.42].map((km, k) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [HMap.circle(p.lat, p.lon, km)] }, properties: { k } }))), [
      { id: 'rings-fill', type: 'fill', paint: { 'fill-color': '#D9A35E', 'fill-opacity': ['match', ['get', 'k'], 2, .16, 1, .10, .06] } },
      { id: 'rings-line', type: 'line', paint: { 'line-color': '#D9A35E', 'line-width': 1.2, 'line-opacity': .7, 'line-dasharray': [2, 2] } }]);
    mp.fly(p.lat, p.lon, 13.6, { padding: { left: innerWidth > 900 ? 420 : 0, bottom: innerWidth > 900 ? 0 : 260 } });
  }
  const r = await HMap.route(from, p);
  if (helpCard.key !== p.key + '|' + from.lat) return;
  if (r) {
    $('hcMin').textContent = Math.round(r.min) + ' min'; $('hcMinL').textContent = 'drive, ' + KM(r.km);
    const blk = nearBlocked(r.coords);
    $('hcNote').innerHTML = blk.length ? `<b style="color:var(--crit-t)">This route passes a reported blockage:</b> ${esc(blk[0].label)}${blk[0].verified ? '' : ' (unverified)'}. Check before you go.` : 'Dashed rings show roughly 5, 10 and 15 minutes on foot. Road time is for normal conditions; snow will slow it.';
    if (mp) mp.setGeo('hroute', HMap.fc([{ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords }, properties: { color: '#D9A35E', dashed: true } }]), routeLayers('hroute'));
  } else { $('hcMin').textContent = '—'; $('hcMinL').textContent = 'route unavailable'; $('hcNote').textContent = 'The routing service is unreachable, so only straight-line distance is shown. Rings show roughly 5, 10 and 15 minutes on foot.'; if (mp) mp.clearGeo('hroute'); }
}
function locateMe() {
  if (!navigator.geolocation) { toast('Location is not available in this browser'); return; }
  navigator.geolocation.getCurrentPosition(p => { helpFrom = { lat: p.coords.latitude, lon: p.coords.longitude, name: 'You' }; helpCard.key = null; if (maps.helpMap) maps.helpMap.fly(helpFrom.lat, helpFrom.lon, 13.5); renderHelp(); ic(); toast('Using your location'); }, () => toast('Location permission was refused'), { timeout: 10000 });
}
$('roadReportBtn').onclick = () => formDialog('Report a road problem', `
  <p class="small mute" style="margin-top:0">Move the map so the problem is in the centre, then describe it. It stays "unverified" until responders confirm it.</p>
  <label>What and where <input name="label" required maxlength="80" placeholder="e.g. Oak St at the bridge, tree across road"></label>
  <label>Status <select name="status"><option value="blocked">Blocked</option><option value="caution">Passable with caution</option></select></label>`, f => {
  const c = maps.helpMap ? maps.helpMap.map.getCenter() : { lat: area().lat, lng: area().lon };
  D().roads.push({ id: Store.uid(), label: f.label, status: f.status, zone: '', verified: false, reportedAt: Date.now(), lat: c.lat, lon: c.lng }); Store.commit(); toast('Thanks. Responders will verify it.');
});

/* ---------- Guides + assistant ---------- */
function renderGuides() {
  if (!$('guides').dataset.done) {
    $('guides').innerHTML = GUIDES.map(g => `<details class="guide" id="g-${g.id}" style="--c:${g.c}"><summary><span class="ic"><i data-lucide="${g.icon}"></i></span><span><b>${esc(g.title)}</b><span class="small mute" style="display:block">${esc(g.sum)}</span></span><i data-lucide="chevron-down"></i></summary><div class="gb">${g.html.replaceAll('%N', '<b class="numTxt">' + esc(S.num) + '</b>')}${g.timer ? engineTimerHtml() : ''}</div></details>`).join('');
    $('guides').dataset.done = 1; bindTimer();
  }
}
const EX = ['My father is shivering badly, speaking unclearly and has been outside in the snow for a long time', 'We are running a generator in the garage and everyone feels dizzy', 'Our car is stuck in a ditch on the highway and it is getting dark', 'My toes are numb and the skin looks waxy and white'];
let exI = 0;
$('asstEx').onclick = () => { $('asstIn').value = EX[exI++ % EX.length]; runAssistant(); };
$('asstGo').onclick = runAssistant;
const P2TYPE = { unresponsive: 'unresponsive', co: 'co', chest: 'chest', hypothermia: 'hypothermia', frostbite: 'frostbite', trench: 'medical', vehicle: 'vehicle', outage: 'noheat' };
const P2GUIDE = { unresponsive: 'hypothermia', co: 'co', chest: 'chest', hypothermia: 'hypothermia', frostbite: 'frostbite', trench: 'trench', vehicle: 'vehicle', outage: 'outage' };
let asstT = 0;
$('asstIn').addEventListener('input', () => { clearTimeout(asstT); asstT = setTimeout(() => { const t = $('asstIn').value.trim(); if (t.length > 10 && HS.assistant(t).protocols.length) runAssistant(); }, 450); });
function runAssistant() {
  const text = $('asstIn').value.trim(); if (!text) { toast('Describe what is happening first'); return; }
  $('asstLive') && ($('asstLive').innerHTML = '');
  const r = HS.assistant(text), top = r.protocols[0];
  if (!top) { const picks = [['Shivering, confused or very cold', 'hypothermia'], ['Numb, white or hard skin', 'frostbite'], ['Stuck in a car in snow', 'vehicle'], ['Power or heating is off', 'outage'], ['Headache, dizzy, gas or generator', 'co'], ['Chest pain or hard to breathe', 'chest'], ['Not responding or not breathing', 'unresponsive']];
    $('asstOut').innerHTML = `<div class="ans"><b>Tell me a little more, or pick what fits best:</b><div class="asst-picks">${picks.map(([l, k]) => `<button type="button" class="ci-l" data-pk="${k}">${esc(l)}</button>`).join('')}</div><p class="small mute" style="margin:10px 0 0">Useful words: who it is (child, older person), what you see (shivering, numb, confused), and where (outside, in a car, at home without heat). If anyone is in danger, call <a href="tel:${esc(S.num)}">${esc(S.num)}</a> now.</p></div>`;
    $('asstOut').querySelectorAll('[data-pk]').forEach(b => b.onclick = () => { const g = GUIDES.find(x => x.id === P2GUIDE[b.dataset.pk]); if (!g) return; $('asstIn').value = ($('asstIn').value.trim() + ' ' + b.textContent.toLowerCase()).trim(); runAssistant(); }); return; }
  const g = GUIDES.find(x => x.id === P2GUIDE[top]);
  const others = r.protocols.slice(1).map(k => GUIDES.find(x => x.id === P2GUIDE[k])).filter(Boolean);
  $('asstOut').innerHTML = (r.callNow ? `<div class="callbar"><i data-lucide="phone"></i><span>Call <a href="tel:${esc(S.num)}">${esc(S.num)}</a> now.${r.redFlags.length ? ' Danger signs in what you wrote: ' + esc(r.redLabels.join(', ')) + '.' : ' This can be life-threatening.'}</span></div>` : '') +
    `<div class="ans"><div class="row between"><b>This sounds like: ${esc(g.title)}</b><span class="tiny mute">Matched to the approved guide</span></div><div class="gb" style="padding:0">${g.html.replaceAll('%N', esc(S.num))}</div>
    ${others.length ? `<p class="small">Also check: ${others.map(o => `<a href="#me-guides" data-open="${o.id}">${esc(o.title)}</a>`).join(', ')}</p>` : ''}
    <div style="border-top:1px solid var(--line);padding-top:10px;margin-top:8px"><b class="small">Responders will ask:</b><ul class="small" style="margin:4px 0 8px"><li>Is the person awake and responding?</li><li>Exactly where are you?</li><li>How many people, and is anyone very young or old?</li></ul>
    <button type="button" class="hot" id="asstSos"><i data-lucide="siren"></i>Send SOS with these details</button></div></div>`;
  $('asstOut').querySelectorAll('[data-open]').forEach(a => a.onclick = e => { e.preventDefault(); const d = $('g-' + a.dataset.open); d.open = true; d.scrollIntoView({ behavior: 'smooth' }); });
  $('asstSos').onclick = () => openSOS('self', { type: P2TYPE[top], note: text, outdoors: r.outdoors, confusion: r.redFlags.some(w => /slurr|unclear|confus|sense/.test(w)) });
  ic();
}
/* engine timer (vehicle guide) */
function engineTimerHtml() { return `<div class="timer" id="timer"><div class="small b" id="tPhase" style="color:var(--ice)">Engine timer: 10 min on, 50 min off</div><div class="big" id="tClock">10:00</div><div class="small" id="tNext">Start when you first run the engine</div><div class="row" style="margin-top:12px;justify-content:center"><button type="button" class="hot" id="tStart">Start</button><button type="button" class="ghost" id="tStop" style="color:#fff;border-color:#ffffff55">Reset</button></div></div>`; }
let tStart = ls.get('hearth.timer', null);
function tick() {
  const el = $('timer'); if (!el) return;
  if (!tStart) { el.classList.remove('run'); $('tClock').textContent = '10:00'; $('tPhase').textContent = 'Engine timer: 10 min on, 50 min off'; $('tNext').textContent = 'Start when you first run the engine'; return; }
  const s = Math.floor((Date.now() - tStart) / 1000) % 3600, on = s < 600, left = on ? 600 - s : 3600 - s;
  el.classList.toggle('run', on);
  $('tPhase').textContent = on ? 'ENGINE ON: warm the car' : 'ENGINE OFF: save fuel';
  $('tClock').textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
  $('tNext').textContent = on ? 'Turn the engine off at 0' : 'Clear snow from the exhaust pipe, then start the engine at 0';
  if (left === 1) { try { navigator.vibrate && navigator.vibrate([300, 150, 300]); } catch (e) {} }
}
function bindTimer() { if (!$('tStart')) return; $('tStart').onclick = () => { tStart = Date.now(); ls.set('hearth.timer', tStart); tick(); }; $('tStop').onclick = () => { tStart = null; ls.set('hearth.timer', null); tick(); }; tick(); }
setInterval(tick, 1000);

/* ---------- My card ---------- */
const CF = [['cName', 'Name'], ['cAddr', 'Address'], ['cBlood', 'Blood type'], ['cAll', 'Allergies'], ['cMed', 'Medical'], ['cCon', 'Contact'], ['cCon2', 'Second contact'], ['cHome', 'Household']];
CF.forEach(([id]) => { $(id).value = S.card[id] || ''; $(id).addEventListener('input', () => { S.card[id] = $(id).value; Store.saveSettings(); renderCard(); }); });
$('cardForm').addEventListener('submit', e => e.preventDefault());
/* ---------- resident: updates and a direct line to the rescue team ---------- */
function reqListHtml(mine, max) {
  return mine.length ? mine.slice(0, max).map(i => {
    const st = i.queued ? 0 : ({ new: 1, assigned: 2, enroute: 3, resolved: 4, cancelled: 5 }[i.status] || 1);
    const txt = i.queued ? 'Saved offline. Sends automatically when you reconnect' : { 1: 'Received, waiting for the rescue team', 2: 'Assigned to ' + (i.assignee ? i.assignee.name : 'a responder'), 3: (i.assignee ? i.assignee.name : 'Responder') + ' is on the way', 4: 'Resolved', 5: 'Cancelled' }[st];
    const t = HS.INCIDENT_TYPES[i.type] || HS.INCIDENT_TYPES.other;
    return `<div class="req"><i data-lucide="${i.queued ? 'cloud-off' : st >= 4 ? 'circle-check' : i.type === 'message' ? 'message-square' : 'radio'}" style="color:${st >= 4 ? 'var(--ok)' : 'var(--hot)'}"></i><div><b>${esc(t.label)}</b>${i.type === 'message' && i.note ? `<div class="small" style="margin-top:2px">“${esc(i.note.length > 90 ? i.note.slice(0, 90) + '…' : i.note)}”</div>` : ''}<div class="small mute">${esc(txt)} · ${ago(i.createdAt)}</div><div class="steps3">${[1, 2, 3, 4].map(k => `<i class="${st >= k && st < 5 ? 'on' : ''}"></i>`).join('')}</div></div></div>`;
  }).join('') : '<div class="empty small">Nothing sent yet. Your messages and SOS requests, and what the rescue team does with them, show here.</div>';
}
const QUICK = ['I need help, but nobody is in immediate danger', 'Our heating has stopped working', 'We are running low on food, water or medicine', 'Please check on a neighbour who lives alone', 'Our road is blocked and we cannot get out'];
let updQuick = -1, updSeen = 0;
function updUnseen() { try { updSeen = +localStorage.getItem('hearth.updSeen') || 0; } catch (e) {} return D().news.filter(n => n.createdAt > updSeen).length; }
function renderUpdates() {
  const all = D().news.slice().sort((a, b) => b.createdAt - a.createdAt);
  $('updArea').textContent = area().name.split(',')[0];
  $('updCount').textContent = all.length ? all.length + (all.length > 1 ? ' updates' : ' update') : '';
  $('updList').innerHTML = all.length ? all.map(newsItem).join('') : `<div class="empty small">No updates near ${esc(area().name.split(',')[0])} right now. When a rescue team or coordinator posts one, it appears here at once.</div>`;
  try { localStorage.setItem('hearth.updSeen', String(Date.now())); } catch (e) {}
  const num = S.num || '911';
  $('updCall').href = 'tel:' + num; $('updCall').querySelector('span').textContent = 'Call ' + num;
  const body = (updQuick >= 0 ? QUICK[updQuick] + '. ' : '') + ($('updText').value.trim() ? $('updText').value.trim() + ' ' : '') + 'Location: ' + area().name + (D().area ? ` (${(+area().lat).toFixed(4)}, ${(+area().lon).toFixed(4)})` : '');
  $('updSms').href = 'sms:' + num + '?body=' + encodeURIComponent(body); $('updSms').querySelector('span').textContent = 'Text ' + num;
  $('updSmsNote').textContent = num === '911' ? 'Text-to-911 works in many US and Canadian areas. If it is not available, your phone will tell you: call instead.' : 'Not every emergency number accepts texts. If yours does not, call instead.';
  if (!$('updQuick').dataset.b) { $('updQuick').dataset.b = 1; $('updText').addEventListener('input', () => { $('updErr').textContent = ''; renderUpdatesSms(); }); }
  $('updQuick').innerHTML = QUICK.map((q, k) => `<button type="button" class="upd-q" data-q="${k}" aria-pressed="${k === updQuick}">${esc(q)}</button>`).join('');
  $('updQuick').querySelectorAll('[data-q]').forEach(b => b.onclick = () => { updQuick = updQuick === +b.dataset.q ? -1 : +b.dataset.q; $('updErr').textContent = ''; renderUpdates(); ic(); });
  const mine = D().incidents.filter(i => S.mine.includes(i.id)).concat(Store.outbox().map(i => Object.assign({ queued: true }, i))).sort((a, b) => b.createdAt - a.createdAt);
  $('updMine').innerHTML = reqListHtml(mine, 8);
}
function updBadgeNow() { const b = $('updBadge'); if (!b) return; const n = view === 'me-upd' ? 0 : updUnseen(); b.style.display = n ? '' : 'none'; b.textContent = n > 9 ? '9+' : n; }
function renderUpdatesSms() { const num = S.num || '911', body = (updQuick >= 0 ? QUICK[updQuick] + '. ' : '') + ($('updText').value.trim() ? $('updText').value.trim() + ' ' : '') + 'Location: ' + area().name; $('updSms').href = 'sms:' + num + '?body=' + encodeURIComponent(body); }
let updGps = null;
$('updGps').addEventListener('change', e => {
  if (!e.target.checked) { updGps = null; return; }
  if (!navigator.geolocation) { e.target.checked = false; $('updErr').textContent = 'Location is not available on this device.'; return; }
  navigator.geolocation.getCurrentPosition(p => { updGps = { lat: p.coords.latitude, lon: p.coords.longitude }; }, () => { e.target.checked = false; updGps = null; $('updErr').textContent = 'Location permission was refused. Your area is still sent.'; }, { timeout: 10000 });
});
$('updForm').addEventListener('submit', e => {
  e.preventDefault();
  const text = $('updText').value.trim(), q = updQuick >= 0 ? QUICK[updQuick] : '';
  if (!text && !q) { $('updErr').textContent = 'Pick a quick message or write your own.'; return; }
  const a = area(), note = [q, text].filter(Boolean).join('. ');
  const r = Store.submitIncident({ type: 'message', people: 1, note, locLabel: (updGps ? 'GPS location' : a.name.split(',')[0]) + ' (message)', source: 'message',
    lat: updGps ? updGps.lat : a.lat + (Math.random() - .5) * 0.01, lon: updGps ? updGps.lon : a.lon + (Math.random() - .5) * 0.01 });
  $('updText').value = ''; updQuick = -1; $('updGps').checked = false; updGps = null; $('updErr').textContent = '';
  toast(r.queued ? 'No connection. Saved, and it sends by itself when you are back online.' : 'Sent to the rescue team. Their response shows below.');
  render();
});
function renderCard() {
  renderFamily(); $('mePrev').innerHTML = S.card.photo ? `<img src="${S.card.photo}" alt="">` : '<i data-lucide="camera"></i>'; const famRow = (S.family || []).length ? `<dt>Family</dt><dd>${S.family.map(m => esc(m.name) + (m.age ? ' (' + esc(m.age) + ')' : '') + (m.cond && m.cond !== 'Normal' ? ' · <b style="color:#F2B36B">' + esc(m.cond) + '</b>' : '')).join('<br>')}</dd>` : '';
  $('idCard').innerHTML = `<div class="row between"><span style="display:flex;align-items:center;gap:12px">${S.card.photo ? `<img src="${S.card.photo}" alt="" style="width:52px;height:52px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.3)">` : ''}<b style="font-family:var(--serif);font-size:22px;font-weight:500">Emergency information</b></span><span class="pill" style="background:var(--red);color:#fff;border:0">Call ${esc(S.num)}</span></div><dl>${CF.map(([id, l]) => `<dt>${l}</dt><dd>${esc(S.card[id]) || '<span style="opacity:.55">not filled in</span>'}</dd>`).join('')}${famRow}</dl><button type="button" class="ghost sm" id="cardCopy" style="justify-self:start"><i data-lucide="copy"></i>Copy card text</button>`;
  $('cardCopy').onclick = () => copyText('EMERGENCY INFO\n' + CF.map(([id, l]) => `${l}: ${S.card[id] || '-'}`).join('\n') + ((S.family || []).length ? '\nFamily: ' + S.family.map(m => `${m.name}${m.age ? ', ' + m.age : ''}${m.cond && m.cond !== 'Normal' ? ', ' + m.cond : ''}${m.notes ? ' (' + m.notes + ')' : ''}`).join('; ') : '') + '\nEmergency number: ' + S.num);
}
let ci = '', ciKind = '';
function ciWrite() {
  if (!ciKind) return; const when = clock(Date.now()), a = area(), where = S.card.cAddr || a.name, map = `https://maps.google.com/?q=${a.lat},${a.lon}`, nx = $('ciNext').value;
  const fam = (S.family || []).length ? ` With me: ${(S.family || []).map(m => m.name + (m.cond && m.cond !== 'Normal' ? ' (' + m.cond.toLowerCase() + ')' : '')).join(', ')}.` : '';
  ci = { ok: `I'm safe and warm. ${where}, ${when}.${fam} Next check-in in ${nx} hours.`, power: `Power is out here but I'm OK. ${where}, ${when}.${fam} Keeping warm in one room. Next check-in in ${nx} hours.`, leave: `I'm leaving home for a warming shelter. ${where}, ${when}.${fam} I'll message when I arrive.`, help: `I NEED HELP. ${where}, ${when}.${fam} Please call me, and call ${S.num} if you can't reach me.` }[ciKind] + ` Location: ${map}`;
  $('ciMsg').textContent = ci; $('ciSms').href = 'sms:?&body=' + encodeURIComponent(ci); $('ciWa').href = 'https://wa.me/?text=' + encodeURIComponent(ci);
  const ph = (S.card.cCon || '').match(/\+?\d[\d\s-]{6,}\d/); $('ciCall').hidden = !ph; if (ph) { $('ciCall').href = 'tel:' + ph[0].replace(/[\s-]/g, ''); $('ciCall').querySelector('span').textContent = 'Call ' + (S.card.cCon.split(/[,\d+]/)[0].trim() || 'contact'); }
}
document.querySelectorAll('[data-ci]').forEach(b => b.onclick = () => { ciKind = b.dataset.ci; document.querySelectorAll('[data-ci]').forEach(x => x.setAttribute('aria-pressed', x === b)); ciWrite(); });
$('ciNext').onchange = ciWrite;
$('ciCopy').onclick = () => ci ? copyText(ci) : toast('Pick how you are first');
/* family members (stored only on this device) */
const CONDS = ['Normal', 'Older adult', 'Baby or young child', 'Pregnant', 'Medical equipment', 'Needs medicine', 'Mobility needs', 'Disability'];
function renderFamily() {
  const L = S.family || [];
  $('famList').innerHTML = L.length ? L.map((m, k) => `<div class="fam-r"><span class="fam-a">${m.photo ? `<img src="${m.photo}" alt="">` : esc((m.name || '?').trim().split(/\s+/).map(x => x[0]).slice(0, 2).join('').toUpperCase())}</span><div class="fam-t"><b>${esc(m.name)}</b><span class="small mute">${m.age ? esc(m.age) + ' yrs' : ''}${m.rel ? (m.age ? ' · ' : '') + esc(m.rel) : ''}</span></div><span class="fam-c${m.cond && m.cond !== 'Normal' ? ' care' : ''}">${esc(m.cond || 'Normal')}</span><button type="button" class="ghost sm" data-fe="${k}" aria-label="Edit ${esc(m.name)}"><i data-lucide="pencil"></i></button></div>`).join('') : '<div class="empty small">No family members yet.</div>';
  $('famList').querySelectorAll('[data-fe]').forEach(b => b.onclick = () => famDialog(+b.dataset.fe)); ic();
}
function famDialog(k) {
  const m = k != null ? S.family[k] : {};
  formDialog(k != null ? 'Edit family member' : 'Add a family member', `<div class="fam-ph"><span class="fam-a big" id="famPrev">${m.photo ? `<img src="${m.photo}" alt="">` : '<i data-lucide="camera"></i>'}</span><label class="ghost sm" style="cursor:pointer">Add a photo (optional)<input type="file" accept="image/*" id="famFile" hidden></label><input type="hidden" name="photo" id="famPhoto" value="${m.photo || ''}"></div>
    <label>Name <input name="name" required maxlength="40" value="${esc(m.name || '')}"></label><div class="grid g4"><label>Age <input name="age" type="number" min="0" max="120" value="${esc(m.age || '')}"></label><label>Relation <input name="rel" maxlength="24" placeholder="e.g. Mother" value="${esc(m.rel || '')}"></label></div>
    <label>Condition <select name="cond">${CONDS.map(c => `<option${(m.cond || 'Normal') === c ? ' selected' : ''}>${c}</option>`).join('')}</select></label><label>Notes for responders <input name="notes" maxlength="120" placeholder="e.g. Insulin in the fridge, hard of hearing" value="${esc(m.notes || '')}"></label>${k != null ? '<button type="button" class="ghost sm" id="famDel" style="color:var(--crit)">Remove</button>' : ''}`,
    f => { S.family = S.family || []; const v = { name: f.name, age: f.age, rel: f.rel, cond: f.cond, notes: f.notes, photo: f.photo }; if (k != null) S.family[k] = v; else S.family.push(v); Store.saveSettings(); renderFamily(); renderCard(); toast('Saved'); });
  $('famFile').onchange = e => { const file = e.target.files[0]; if (!file) return; const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), z = 160, r = Math.max(z / im.width, z / im.height); c.width = c.height = z; c.getContext('2d').drawImage(im, (z - im.width * r) / 2, (z - im.height * r) / 2, im.width * r, im.height * r); const url = c.toDataURL('image/jpeg', .8); $('famPhoto').value = url; $('famPrev').innerHTML = `<img src="${url}" alt="">`; URL.revokeObjectURL(im.src); }; im.src = URL.createObjectURL(file); };
  if ($('famDel')) $('famDel').onclick = () => { S.family.splice(k, 1); Store.saveSettings(); $('formDlg').close(); renderFamily(); renderCard(); };
}
$('famAdd').onclick = () => famDialog(null);
const shrink = (file, cb) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), z = 160, r = Math.max(z / im.width, z / im.height); c.width = c.height = z; c.getContext('2d').drawImage(im, (z - im.width * r) / 2, (z - im.height * r) / 2, im.width * r, im.height * r); URL.revokeObjectURL(im.src); cb(c.toDataURL('image/jpeg', .8)); }; im.src = URL.createObjectURL(file); };
$('meFile').onchange = e => { const f = e.target.files[0]; if (f) shrink(f, url => { S.card.photo = url; Store.saveSettings(); renderCard(); ic(); }); };

/* =========================================================
   COMMUNITY
   ========================================================= */
function hhEta(h) { return HS.hoursUntilUnsafe(h, outdoorTemps()); }
function outlook() {
  const db = D(), temps = outdoorTemps(), H = WX.hours;
  const noHeat = db.households.map(h => ({ h, e: hhEta(h) })).filter(x => !x.e.heated);
  const in24 = noHeat.filter(x => x.e.hours <= 24);
  const ifGrid = db.households.filter(h => !h.noHeat && !h.powerOut).map(h => HS.hoursUntilUnsafe(Object.assign({}, h, { powerOut: true, hoursOff: 0 }), temps)).filter(e => e.hours <= 12).length;
  const ifGridPeople = db.households.filter(h => !h.noHeat && !h.powerOut && HS.hoursUntilUnsafe(Object.assign({}, h, { powerOut: true, hoursOff: 0 }), temps).hours <= 12).reduce((s, h) => s + h.people, 0);
  const beds = db.shelters.filter(s => s.open).reduce((s, x) => s + Math.max(0, x.capacity - x.occupancy), 0);
  const first = noHeat.filter(x => isFinite(x.e.hours)).sort((a, b) => a.e.hours - b.e.hours)[0];
  return { in24: in24.length, in24People: in24.reduce((s, x) => s + x.h.people, 0), ifGrid, ifGridPeople, beds, openReq: db.incidents.filter(i => i.status !== 'resolved' && (i.type === 'supplies')).length, vols: db.volunteers.filter(v => v.available).length, first, H };
}
function outlookHtml(o) {
  return `<div class="row between"><h3 style="margin:0">Next 24 hours: predicted demand</h3><span class="tiny mute">${WX.live ? 'Live forecast' : 'Demo weather'} + heat-loss model</span></div>
  <div class="grid g4" style="margin-top:12px">
    <div><b>${o.in24}</b><span>homes without heat become unsafe (${o.in24People} people)${o.first ? `. First: ${o.first.e.hours === 0 ? 'now' : clock(o.H[Math.min(o.first.e.hours, o.H.length - 1)].t)}` : ''}</span></div>
    <div><b>${o.ifGridPeople}</b><span>more people need shelter within 12 h if the whole grid fails now</span></div>
    <div><b style="color:${o.beds < o.ifGridPeople + o.in24People ? 'var(--crit-t)' : 'var(--ok-t)'}">${o.beds}</b><span>shelter spaces free right now${o.beds < o.ifGridPeople + o.in24People ? ': not enough, open another shelter' : ''}</span></div>
    <div><b>${o.vols}</b><span>volunteers available · ${o.openReq} open supply requests</span></div></div>`;
}
function renderCom() {
  const db = D(), hs = db.households;
  $('comReset').hidden = !db.demo;
  $('comSub').innerHTML = hs.length ? esc(`${hs.length} households · ${hs.reduce((s, h) => s + h.people, 0)} residents · ${area().name}${db.demo ? ' · demo data' : ''}`) : 'No households yet. Add them, or <button type="button" class="ci-l" data-practice>load a practice scenario</button> to try it.';
  const cnt = k => hs.filter(h => h.status === k).length;
  const overdue = hs.filter(h => h.status !== 'safe' || !h.lastCheck || Date.now() - h.lastCheck > 12 * 3600e3).filter(h => !h.lastCheck || Date.now() - h.lastCheck > 3 * 3600e3).length;
  const K = [['safe', 'Safe'], ['needs', 'Needs assistance'], ['unchecked', 'Not checked'], ['critical', 'Critical'], ['unreachable', 'Unreachable']];
  $('comKpis').innerHTML = K.map(([k, l]) => `<a href="#com-homes" data-f="${k}" class="kpi st-${k}" style="--c:${STHEX[k]};text-decoration:none;color:inherit"><b>${cnt(k)}</b><span>${l}</span></a>`).join('') + `<a href="#com-homes" data-f="overdue" class="kpi" style="--c:var(--hot);text-decoration:none;color:inherit"><b>${overdue}</b><span>Check overdue (3 h+)</span></a>`;
  $('comKpis').querySelectorAll('[data-f]').forEach(a => a.onclick = () => { hhFilter = a.dataset.f; });
  $('comStack').innerHTML = hs.length ? K.map(([k]) => `<i style="width:${cnt(k) / hs.length * 100}%;background:${STHEX[k]}" title="${STATUS[k]}"></i>`).join('') : '';
  $('outlook').innerHTML = outlookHtml(outlook());
  const r = risk(), zones = HS.zoneRisk(hs, db.roads, r.wcMin);
  $('zones').innerHTML = zones.length ? zones.map(z => { const c = z.score >= 60 ? 'var(--crit)' : z.score >= 40 ? 'var(--warn)' : z.score >= 25 ? 'var(--watch)' : 'var(--ok)';
    return `<div class="zone" style="--c:${c}"><div><b>${esc(z.zone)}</b> <span class="small mute">${z.homes} homes · ${z.people} people · ${z.vulnerableHomes} vulnerable</span><div class="bars"><div>Weather exposure<em><i style="width:${z.exposure * 100}%"></i></em></div><div>Vulnerability<em><i style="width:${z.vulnerability * 100}%"></i></em></div><div>Road access<em><i style="width:${z.access * 100}%"></i></em></div></div></div><div class="sc">${z.score}</div></div>`; }).join('') + '<p class="tiny mute" style="margin:8px 0 0">Same weather everywhere here, so the difference is people and roads. That\'s where to send help first.</p>' : '<div class="empty small">Add households with a zone to see this.</div>';
  const mp = getMap('comMap', { three: true, cooperative: true });
  if (mp) {
    if (!mp.ctl) { mp.ctl = 1; mp.controls($('comCtrl')); mp.basemaps($('comBases')); }
    mp.setGeo('vuln', HMap.fc(hs.map(h => HMap.pt(h.lon, h.lat, { w: Math.max(.08, HS.householdVulnerability(h)) * Math.min(3, h.people) / 1.5, st: STHEX[h.status], label: h.label }))), [
      { id: 'vuln-heat', type: 'heatmap', maxzoom: 17, paint: { 'heatmap-weight': ['get', 'w'], 'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 10, 1.4, 15, 3], 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 30, 13, 70, 16, 120], 'heatmap-opacity': .85,
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(181,207,217,0)', .15, 'rgba(181,207,217,.35)', .4, 'rgba(217,163,94,.55)', .7, 'rgba(210,110,60,.75)', 1, 'rgba(192,69,59,.9)'] } },
    ]);
    mp.setMarkers('homes', hs.map(h => MK.home(h)));
    mp.setMarkers('zones', zones.map(z => ({ lat: z.lat, lon: z.lon, cls: 'mk-zone', color: z.score >= 60 ? '#C0453B' : z.score >= 40 ? '#C47432' : '#B08A2E', html: `<b>${z.score}</b><span>${esc(z.zone)}</span>`, title: z.zone + ' risk score ' + z.score })));
    mp.setMarkers('roads', db.roads.map(MK.road));
    fit(mp, hs.length ? hs : [area()], { padding: 60 });
  }
  const list = hs.map(h => ({ h, e: hhEta(h) })).filter(x => !x.e.heated).sort((a, b) => a.e.hours - b.e.hours);
  $('etaList').innerHTML = list.length ? list.slice(0, 8).map(({ h, e }) => `<div class="eta"><div><b>${esc(h.label)}</b> <span class="pill chip-c st-${h.status}">${STATUS[h.status]}</span><div class="small mute">${[h.medicalPower && 'medical equipment', h.elderly && 'elderly', h.infant && 'infant', h.disability && 'disability', h.alone && 'lives alone', h.lowMeds && 'low on medicine', h.lowFood && 'low on food', h.type === 'mobile' && 'mobile home', h.insulation === 'poor' && 'poor insulation'].filter(Boolean).join(' · ') || 'no extra risk factors'}</div></div><b style="color:${e.hours <= 3 ? 'var(--crit)' : e.hours <= 12 ? 'var(--warn)' : 'var(--ok)'}">${e.medical ? 'Now: medical equipment' : e.hours === 0 ? 'Unsafe now' : isFinite(e.hours) ? 'Unsafe by ' + clock(WX.hours[Math.min(e.hours, WX.hours.length - 1)].t) : 'Safe 72 h+'}</b></div>`).join('') : '<div class="empty small">Every listed home has heat right now.</div>';
}

let hhFilter = 'all', hhQ = '';
$('hhSearch').addEventListener('input', () => { hhQ = $('hhSearch').value.toLowerCase(); renderHomes(); ic(); });
let HHV = 'b';
function renderHomes() {
  const F = [['all', 'All'], ['overdue', 'Overdue'], ['unchecked', 'Not checked'], ['needs', 'Needs help'], ['critical', 'Critical'], ['unreachable', 'Unreachable'], ['safe', 'Safe']];
  const isOver = h => !h.lastCheck || Date.now() - h.lastCheck > 3 * 3600e3;
  const cnt = k => k === 'all' ? D().households.length : k === 'overdue' ? D().households.filter(isOver).length : D().households.filter(h => h.status === k).length;
  $('hhFilters').innerHTML = F.map(([k, l]) => { const n = cnt(k); return `<button type="button" data-f="${k}" aria-pressed="${hhFilter === k}"${n || k === 'all' ? '' : ' class="hf-0"'}>${l}<span class="hf-n${(k === 'critical' || k === 'overdue') && n ? ' hot' : ''}">${n}</span></button>`; }).join('');
  $('hhFilters').querySelectorAll('button').forEach(b => b.onclick = () => { hhFilter = b.dataset.f; renderHomes(); ic(); });
  let hs = D().households.filter(h => hhFilter === 'all' || (hhFilter === 'overdue' ? isOver(h) : h.status === hhFilter)).filter(h => !hhQ || (h.label + ' ' + h.zone).toLowerCase().includes(hhQ));
  const rank = { critical: 0, unreachable: 1, needs: 2, unchecked: 3, safe: 4 };
  // most urgent first: critical, then by how soon the home turns unsafe (no answer counts as urgent), safe homes last
  const urg = x => x.h.status === 'critical' ? -2 : x.h.status === 'safe' ? 1e4 : x.h.status === 'unreachable' ? Math.min(2, x.e.hours) : (x.e.medical && !x.e.heated ? 0 : isFinite(x.e.hours) ? x.e.hours : 500);
  hs = hs.map(h => ({ h, e: hhEta(h), v: HS.householdVulnerability(h) })).sort((a, b) => (urg(a) - urg(b)) || (rank[a.h.status] - rank[b.h.status]) || (b.v - a.v));
  const ST = ['safe', 'needs', 'unreachable', 'critical'], LBL = { safe: 'Safe', needs: 'Needs help', unreachable: 'Unreachable', critical: 'Critical', unchecked: 'Not checked' };
  const needs = h => [[h.elderly, 'Elderly', 'care', 'person-standing'], [h.infant, 'Infant', 'care', 'baby'], [h.disability, 'Disability', 'care', 'accessibility'], [h.medicalPower, 'Medical equipment', 'care', 'heart-pulse'], [h.alone, 'Lives alone', 'care', 'user'], [true, h.noHeat ? 'No heat' : h.powerOut ? 'Power out ' + h.hoursOff + ' h' : 'Heat on', h.noHeat || h.powerOut ? 'bad' : 'good', h.noHeat || h.powerOut ? 'zap-off' : 'flame'], [h.lowFood, 'Low food', 'bad', 'utensils'], [h.lowMeds, 'Low medicine', 'bad', 'pill']].filter(x => x[0]);
  const eta = e => !e.heated ? `<span class="hn hn-${e.hours <= 3 ? 'bad' : 'care'}"><i data-lucide="timer"></i>${e.medical || e.hours === 0 ? 'Unsafe now' : isFinite(e.hours) ? 'Unsafe in ' + e.hours + ' h' : 'Safe 72 h+'}</span>` : '';
  const chk = h => `<span class="hchk${isOver(h) ? ' late' : ''}"><i data-lucide="clock"></i>${h.lastCheck ? 'Checked ' + ago(h.lastCheck) : 'Never checked'}</span>`;
  const seg = h => `<div class="hseg">${ST.map(k => `<button type="button" data-h="${h.id}" data-s="${k}" style="--c:${STHEX[k]}" aria-pressed="${h.status === k}">${LBL[k]}</button>`).join('')}</div>`;
  const style = (() => { try { return 'table'; } catch (er) { return 'cards'; } })();
  $('hhList').className = 'hh-' + style + ' hv-' + HHV;
  $('hhList').innerHTML = !hs.length ? '<div class="empty small">No households match. Add one with the button above' + (D().households.length ? '' : ', or <button type="button" class="ci-l" data-practice>load a practice scenario</button>') + '.</div>'
    : style === 'table' ? `${HHV === 'b' ? '<div class="ht-head"><span>Location</span><span>Who lives here</span><span>Situation</span><span>Welfare check</span></div>' : '<div class="ht-head"><span>Location</span><span>Household</span><span>Welfare check</span></div>'}` + hs.map(({ h, e }) => `<div class="ht-row" style="--c:${STHEX[h.status]}">
        <div class="ht-loc"><span class="ht-pin"><i data-lucide="map-pin"></i></span><div><b>${esc(h.label.replace('Sample: ', ''))}</b><small>${esc(h.zone || 'No zone')}${h.phone ? ' · ' + esc(h.phone) : ''}</small></div></div>
        ${(() => { const N = needs(h), care = N.filter(x => x[2] === 'care'), bad = N.filter(x => x[2] === 'bad'), good = N.filter(x => x[2] === 'good');
          const lvl = !e.heated && (e.medical || e.hours <= 3) ? 'now' : !e.heated && isFinite(e.hours) && e.hours <= 12 ? 'soon' : (h.lowFood || h.lowMeds) ? 'need' : h.status === 'unreachable' ? 'unr' : 'ok';
          const head = { now: [e.medical || e.hours === 0 ? 'Unsafe now' : 'Unsafe in ' + e.hours + ' h', 'siren'], soon: ['Unsafe in ' + e.hours + ' h', 'timer'], need: ['Needs supplies', 'package'], unr: ['No answer at the door', 'door-closed'], ok: ['Doing OK', 'circle-check'] }[lvl];
          const ppl = `<span class="hq hq-ppl"><i data-lucide="users"></i>${h.people} ${h.people > 1 ? 'people' : 'person'}</span>` + care.map(x => `<span class="hq hq-care"><i data-lucide="${x[3]}"></i>${esc(x[1])}</span>`).join('');
          const top = `<span class="hq hq-top hq-${lvl}"><i data-lucide="${head[1]}"></i>${head[0]}</span>`;
          const prob = bad.map(x => `<span class="hq hq-bad"><i data-lucide="${x[3]}"></i>${esc(x[1])}</span>`).join('') + good.map(x => `<span class="hq hq-good"><i data-lucide="${x[3]}"></i>${esc(x[1])}</span>`).join('');
          return HHV === 'b'
            ? `<div class="hq-col"><div class="hq-wrap">${ppl.split('</span>')[0]}</span></div>${care.length ? `<div class="hq-wrap">${ppl.slice(ppl.indexOf('</span>') + 7)}</div>` : ''}</div><div class="hq-col"><div class="hq-wrap">${top}</div>${prob ? `<div class="hq-wrap">${prob}</div>` : ''}</div>`
            : `<div class="hq-box"><div class="hq-r"><span class="hq-k">People</span><div class="hq-wrap">${ppl}</div></div><div class="hq-r hq-r2"><span class="hq-k">Situation</span><div class="hq-wrap">${top}${prob}</div></div></div>`; })()}
        <div class="ht-st">${seg(h)}<div class="row" style="gap:8px;justify-content:space-between">${chk(h)}<button type="button" class="ghost sm" data-edit="${h.id}" aria-label="Edit ${esc(h.label)}"><i data-lucide="pencil"></i></button></div></div></div>`).join('')
    : hs.map(({ h, e }) => `<article class="hc" style="--c:${STHEX[h.status]}">
        <header class="hc-top"><span class="hc-st"><i></i>${LBL[h.status] || h.status}</span>${chk(h)}<button type="button" class="ghost sm" data-edit="${h.id}" aria-label="Edit ${esc(h.label)}"><i data-lucide="pencil"></i></button></header>
        <div class="hc-loc"><span class="ht-pin"><i data-lucide="map-pin"></i></span><div><b>${esc(h.label.replace('Sample: ', ''))}</b><small>${esc(h.zone || 'No zone')} zone${h.phone ? ` · <a href="tel:${esc(h.phone)}">${esc(h.phone)}</a>` : ''}</small></div></div>
        <div class="hc-hh"><span class="hc-k">Household</span><div class="hc-n"><span class="hn"><i data-lucide="users"></i>${h.people} ${h.people > 1 ? 'people' : 'person'}</span>${needs(h).map(x => `<span class="hn hn-${x[2]}"><i data-lucide="${x[3]}"></i>${esc(x[1])}</span>`).join('')}${eta(e)}</div></div>
        ${seg(h)}</article>`).join('');
  $('hhList').querySelectorAll('[data-s]').forEach(b => b.onclick = () => setStatus(b.dataset.h, b.dataset.s));
  $('hhList').querySelectorAll('[data-edit]').forEach(b => b.onclick = () => homeDialog(D().households.find(h => h.id === b.dataset.edit)));
}
function setStatus(id, st) {
  const h = D().households.find(x => x.id === id); h.status = st; h.lastCheck = Date.now();
  let msg = 'Marked ' + STATUS[st].toLowerCase();
  if (st === 'needs' || st === 'critical' || st === 'unreachable') {
    const open = D().incidents.find(i => i.hhId === id && i.status !== 'resolved');
    const type = h.medicalPower && h.powerOut ? 'medpower' : (h.noHeat || h.powerOut) ? 'noheat' : (h.lowFood || h.lowMeds) ? 'supplies' : 'other';
    const e = hhEta(h);
    const fields = { type, people: h.people, vulnerable: { elderly: h.elderly, infant: h.infant, disability: h.disability }, noMeds: h.lowMeds, hoursUntilUnsafe: isFinite(e.hours) ? e.hours : null, flagCritical: st === 'critical', locLabel: h.label, note: st === 'unreachable' ? 'Welfare check: no answer at the door.' : 'Welfare check: ' + STATUS[st].toLowerCase() + '.', lat: h.lat, lon: h.lon, source: 'welfare', hhId: id, items: type === 'supplies' ? { food: h.lowFood ? 1 : 0, meds: h.lowMeds ? 1 : 0 } : null };
    if (open) { Object.assign(open, { flagCritical: st === 'critical', note: fields.note }); open.history.push({ t: Date.now(), text: 'Welfare status: ' + STATUS[st] }); msg += '. Incident updated'; Store.commit(); }
    else { Store.submitIncident(fields, { notMine: true }); msg += (st === 'critical' ? '. Sent to rescue teams' : '. Added to the response queue'); }
  } else Store.commit();
  toast(msg);
}
const HFIELDS = [['elderly', 'Elderly (65+)'], ['infant', 'Infant or young child'], ['disability', 'Person with disability'], ['medicalPower', 'Powered medical equipment'], ['alone', 'Lives alone'], ['lowFood', 'Low on food or water'], ['lowMeds', 'Low on medicine']];
function homeDialog(h) {
  const isNew = !h; h = h || { label: '', zone: '', people: 1, insulation: 'average', type: 'house', heat: 'on', hoursOff: 0, indoor: 68 };
  const zones = [...new Set(D().households.map(x => x.zone).filter(Boolean))];
  const heat = h.noHeat ? 'none' : h.powerOut ? 'out' : 'on';
  formDialog(isNew ? 'Add household' : 'Edit household', `
    <label>Label (house number or nickname, no names) <input name="label" required maxlength="60" value="${esc(h.label)}"></label>
    <div class="grid g4"><label>Zone <input name="zone" list="zoneList" value="${esc(h.zone)}" placeholder="e.g. Ward 4, Sector 12"><datalist id="zoneList">${zones.map(z => `<option value="${esc(z)}">`).join('')}</datalist></label><label>People <input name="people" type="number" min="1" value="${h.people}"></label></div>
    <div class="checks">${HFIELDS.map(([k, l]) => `<label class="ck"><input type="checkbox" name="${k}" ${h[k] ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <div class="grid g4"><label>Heating <select name="heat"><option value="on" ${heat === 'on' ? 'selected' : ''}>Working</option><option value="out" ${heat === 'out' ? 'selected' : ''}>Power out</option><option value="none" ${heat === 'none' ? 'selected' : ''}>Heating failed</option></select></label><label>Hours without heat <input name="hoursOff" type="number" min="0" max="72" value="${h.hoursOff || 0}"></label><label>Insulation <select name="insulation">${['poor', 'average', 'good'].map(v => `<option ${h.insulation === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label>Home type <select name="type">${['house', 'apartment', 'mobile'].map(v => `<option ${h.type === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label>Head of household's phone <span class="tiny mute">(optional, seen only by coordinators)</span><input name="phone" type="tel" maxlength="24" placeholder="e.g. +91 98765 43210" value="${esc(h.phone || '')}"></label>
    <div class="hh-loc"><div class="row between"><b class="small">Where is it? <span class="tiny mute">(optional)</span></b><button type="button" class="soft sm" id="hhGps"><i data-lucide="locate-fixed"></i>Use my current location</button></div><p class="tiny mute" style="margin:4px 0 6px" id="hhGpsTxt">${isNew ? 'Tap the map to mark the house. If you skip this, it is placed in its zone.' : 'Tap the map to move the pin.'}</p><div id="hhPick" class="hh-pick"></div></div>
    ${isNew ? '' : '<button type="button" class="ghost sm" id="hhDel" style="color:var(--crit);border-color:var(--crit)">Remove household</button>'}`, f => {
    const o = { label: f.label, phone: (f.phone || '').trim(), zone: f.zone.trim() || 'Unzoned', people: Math.max(1, +f.people || 1), insulation: f.insulation, type: f.type, hoursOff: +f.hoursOff || 0, noHeat: f.heat === 'none', powerOut: f.heat === 'out', indoor: 68 };
    HFIELDS.forEach(([k]) => o[k] = !!f[k]);
    if (hhGps) Object.assign(o, hhGps);
    else if (isNew) { const same = D().households.filter(x => x.zone === o.zone); const c = same.length ? { lat: same.reduce((s, x) => s + x.lat, 0) / same.length, lon: same.reduce((s, x) => s + x.lon, 0) / same.length } : area(); o.lat = c.lat + (Math.random() - .5) * 0.008; o.lon = c.lon + (Math.random() - .5) * 0.012; }
    if (isNew) D().households.push(Object.assign({ id: Store.uid(), status: 'unchecked', lastCheck: null }, o)); else Object.assign(h, o);
    Store.commit(); toast(isNew ? 'Household added' : 'Saved');
  });
  hhGps = null;
  let pick = null, pin = null; const c0 = h.lat ? h : area();
  const setPin = (lat, lon, msg) => { hhGps = { lat, lon }; $('hhGpsTxt').textContent = msg; if (pick) { if (!pin) { const e = document.createElement('div'); e.className = 'mk mk-home'; e.style.setProperty('--c', '#E8833A'); e.innerHTML = '<span class="mk-hp"><svg viewBox="0 0 16 16"><path d="M2.5 14V7.2L8 2.8l5.5 4.4V14z" fill="currentColor"/></svg></span>'; pin = new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat([lon, lat]).addTo(pick.map); } else pin.setLngLat([lon, lat]); pick.fly(lat, lon, Math.max(pick.map.getZoom(), 15.5)); } };
  setTimeout(() => { try { pick = HMap.make($('hhPick'), { lat: c0.lat, lon: c0.lon, zoom: h.lat ? 16 : 14, three: false }); pick.map.on('click', ev => setPin(ev.lngLat.lat, ev.lngLat.lng, 'Location marked. Tap again to move it.')); if (h.lat) setPin(h.lat, h.lon, 'Tap the map to move the pin.'); hhGps = null; } catch (e) { $('hhPick').hidden = true; } }, 60);
  $('hhGps').onclick = () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => setPin(p.coords.latitude, p.coords.longitude, 'Your current location is marked.'), () => { $('hhGpsTxt').textContent = 'Location permission refused. Tap the map instead.'; }) : null;
  if ($('hhDel')) $('hhDel').onclick = () => { if ($('hhDel').dataset.sure) { D().households = D().households.filter(x => x !== h); Store.commit(); $('formDlg').close(); toast('Removed'); } else { $('hhDel').dataset.sure = 1; $('hhDel').textContent = 'Press again to remove'; } };
}
let hhGps = null;
$('addHomeBtn').onclick = () => homeDialog(null);

/* generic form dialog */
let formCb = null;
function formDialog(title, body, cb) { $('formTitle').textContent = title; $('formBody').innerHTML = body + '<button type="submit" class="hot" style="margin-top:14px;width:100%">Save</button>'; $('formBody').querySelectorAll('label,.checks,.grid,.row').forEach(x => x.style.marginBottom = '10px'); formCb = cb; $('formDlg').showModal(); ic(); }
$('genForm').addEventListener('submit', e => { e.preventDefault(); const fd = new FormData($('genForm')), f = {}; fd.forEach((v, k) => f[k] = v); $('genForm').querySelectorAll('input[type=checkbox]').forEach(c => f[c.name] = c.checked); $('formDlg').close(); formCb && formCb(f); });

/* ---------- Resources ---------- */
const ITEMS = { blankets: 'Blankets', food: 'Food (3-day packs)', water: 'Water (gallons)', meds: 'Medicine deliveries', heaters: 'Safe heaters' };
function renderRes() {
  const db = D(), a = area();
  $('shelterList').innerHTML = db.shelters.length ? db.shelters.map(s => { const pct = Math.min(100, s.occupancy / s.capacity * 100), stale = Date.now() - s.verifiedAt > 3 * 3600e3;
    return `<div class="match"><div class="row between"><b>${esc(s.name)}</b><button type="button" class="sm ${s.open ? 'ok' : 'soft'}" data-open="${s.id}">${s.open ? 'Open' : 'Closed'}</button></div>
      <div class="row between"><div class="stepper"><button type="button" data-occ="${s.id}" data-d="-1" aria-label="One fewer person">−</button><b>${s.occupancy}</b><button type="button" data-occ="${s.id}" data-d="1" aria-label="One more person">+</button><span class="small mute">of ${s.capacity}</span></div><button type="button" class="ghost sm" data-ver="${s.id}"><i data-lucide="badge-check"></i>Verify now</button></div>
      <div class="cap"><i style="width:${pct}%;background:${pct > 90 ? 'var(--crit)' : pct > 70 ? 'var(--warn)' : 'var(--ok)'}"></i></div>
      <div class="tiny" style="color:${stale ? 'var(--hot)' : 'var(--mute)'}">${[s.generator && 'Generator', s.pets && 'Pets OK', s.medical && 'Medical staff'].filter(Boolean).join(' · ') || 'No extras'} · verified ${ago(s.verifiedAt)}${stale ? ' (stale)' : ''}</div></div>`; }).join('') : '<div class="empty small">No shelters yet.</div>';
  $('shelterList').querySelectorAll('[data-occ]').forEach(b => b.onclick = () => { const s = db.shelters.find(x => x.id === b.dataset.occ); s.occupancy = Math.max(0, Math.min(s.capacity, s.occupancy + +b.dataset.d)); s.verifiedAt = Date.now(); Store.commit(); });
  $('shelterList').querySelectorAll('[data-open]').forEach(b => b.onclick = () => { const s = db.shelters.find(x => x.id === b.dataset.open); s.open = !s.open; s.verifiedAt = Date.now(); Store.commit(); });
  $('shelterList').querySelectorAll('[data-ver]').forEach(b => b.onclick = () => { db.shelters.find(x => x.id === b.dataset.ver).verifiedAt = Date.now(); Store.commit(); toast('Shelter verified'); });
  // requests + matching
  const reqs = db.incidents.filter(i => i.status !== 'resolved' && (i.type === 'supplies' || i.items)).map(i => ({ i, t: HS.triage(i, { wcNow: wcNow() }) })).sort((x, y) => (x.i.status === 'new' ? 0 : 1) - (y.i.status === 'new' ? 0 : 1) || y.t.score - x.t.score);
  const snow = risk().snow24;
  $('matchList').innerHTML = reqs.length ? reqs.map(({ i, t }) => {
    const items = Object.entries(i.items || {}).filter(([, n]) => n > 0);
    const short = items.filter(([k, n]) => (db.stock[k] || 0) < n).map(([k]) => ITEMS[k]);
    const m = HS.matchVolunteer({ lat: i.lat, lon: i.lon, needsVehicle: snow >= 3 || HS.km(a, i) > 1.5, needsMedical: !!i.noMeds }, db.volunteers).slice(0, 2);
    return `<div class="match"><div class="row between"><b>${esc(i.locLabel)}</b><span class="pill chip-c band-${t.band}">${BANDW[t.band] || t.band}</span></div>
      <div class="small mute">${esc(i.note || HS.INCIDENT_TYPES[i.type].label)}${items.length ? ' · needs ' + items.map(([k, n]) => n + ' × ' + ITEMS[k].toLowerCase()).join(', ') : ''}</div>
      ${short.length ? `<div class="small" style="color:var(--crit)">Not enough in stock: ${esc(short.join(', '))}</div>` : ''}
      ${i.status !== 'new' ? `<div class="small" style="color:var(--ok)"><b>Assigned to ${esc(i.assignee ? i.assignee.name : '')}</b> · ${i.status === 'enroute' ? 'on the way' : 'assigned'}</div>`
        : m.length ? m.map((c, k) => `<div class="sugg"><i data-lucide="${k ? 'user' : 'sparkles'}"></i><span class="small"><b>${k ? 'Alternative' : 'Best match'}: ${esc(c.v.name)}</b> · ${esc(c.why.join(', '))}</span><button type="button" class="sm ${k ? 'soft' : ''}" data-assign="${i.id}" data-vol="${c.v.id}">Assign</button></div>`).join('') : '<div class="small mute">No volunteers available right now.</div>'}</div>`;
  }).join('') : '<div class="empty small">No open supply requests.</div>';
  $('matchList').querySelectorAll('[data-assign]').forEach(b => b.onclick = () => {
    const i = db.incidents.find(x => x.id === b.dataset.assign), v = db.volunteers.find(x => x.id === b.dataset.vol);
    Object.entries(i.items || {}).forEach(([k, n]) => db.stock[k] = Math.max(0, (db.stock[k] || 0) - n));
    i.status = 'assigned'; i.assignee = { kind: 'volunteer', id: v.id, name: v.name }; i.history.push({ t: Date.now(), text: 'Assigned to ' + v.name + ' (volunteer)' }); v.available = false;
    Store.commit(); toast('Assigned to ' + v.name + '. Stock reserved.');
  });
  $('stockList').innerHTML = Object.entries(ITEMS).map(([k, l]) => `<div class="stockrow"><span>${l}</span><div class="stepper"><button type="button" data-st="${k}" data-d="-10" aria-label="Remove 10">−10</button><button type="button" data-st="${k}" data-d="-1" aria-label="Remove 1">−</button><b>${db.stock[k] || 0}</b><button type="button" data-st="${k}" data-d="1" aria-label="Add 1">+</button><button type="button" data-st="${k}" data-d="10" aria-label="Add 10">+10</button></div></div>`).join('');
  $('stockList').querySelectorAll('.stepper button').forEach(b => { b.style.width = 'auto'; b.style.padding = '0 10px'; });
  $('stockList').querySelectorAll('[data-st]').forEach(b => b.onclick = () => { db.stock[b.dataset.st] = Math.max(0, (db.stock[b.dataset.st] || 0) + +b.dataset.d); Store.commit(); });
  $('volList').innerHTML = db.volunteers.length ? db.volunteers.map(v => `<div class="stockrow"><div><b>${esc(v.name)}</b><div class="small mute">${esc(v.skills.join(', ') || 'General help')} · ${KM(HS.km(a, v))} from centre</div></div><button type="button" class="sm ${v.available ? 'ok' : 'soft'}" data-va="${v.id}">${v.available ? 'Available' : 'Busy'}</button></div>`).join('') : '<div class="empty small">No volunteers registered.</div>';
  $('volList').querySelectorAll('[data-va]').forEach(b => b.onclick = () => { const v = db.volunteers.find(x => x.id === b.dataset.va); v.available = !v.available; Store.commit(); });
}
$('addShelterBtn').onclick = () => formDialog('Add shelter', `<label>Name <input name="name" required maxlength="60"></label><div class="grid g4"><label>Capacity <input name="capacity" type="number" min="1" value="50" required></label><label>People now <input name="occupancy" type="number" min="0" value="0"></label></div><div class="checks"><label class="ck"><input type="checkbox" name="generator"> Generator</label><label class="ck"><input type="checkbox" name="pets"> Pets allowed</label><label class="ck"><input type="checkbox" name="medical"> Medical staff</label></div><p class="small mute">Placed at your area centre; drag isn't needed for the demo.</p>`, f => {
  const a = area(); D().shelters.push({ id: Store.uid(), name: f.name, capacity: +f.capacity, occupancy: Math.min(+f.capacity, +f.occupancy || 0), open: true, generator: f.generator, pets: f.pets, medical: f.medical, verifiedAt: Date.now(), lat: a.lat + (Math.random() - .5) * .01, lon: a.lon + (Math.random() - .5) * .01 }); Store.commit(); toast('Shelter added');
});
const SKILLS = ['4x4 vehicle', 'first aid', 'nurse', 'snow clearing', 'translation', 'generator repair'];
$('addVolBtn').onclick = () => formDialog('Register volunteer', `<label>Nickname <input name="name" required maxlength="40"></label><div class="checks">${SKILLS.map(s => `<label class="ck"><input type="checkbox" name="sk_${s}"> ${s}</label>`).join('')}</div>`, f => {
  const a = area(); D().volunteers.push({ id: Store.uid(), name: f.name, skills: SKILLS.filter(s => f['sk_' + s]), available: true, lat: a.lat + (Math.random() - .5) * .02, lon: a.lon + (Math.random() - .5) * .02 }); Store.commit(); toast('Volunteer registered');
});

/* ---------- Announcements ---------- */
$('newsForm').addEventListener('submit', e => { e.preventDefault(); D().news.push({ id: Store.uid(), text: $('newsText').value.trim(), level: $('newsLevel').value, createdAt: Date.now() }); $('newsText').value = ''; Store.commit(); toast('Posted to residents'); });
// one-tap updates written from what's actually happening: teams on the way, closed roads, open shelters
function opsSuggestions() {
  const db = D(), out = [], nm = x => String(x || '').replace('Sample: ', '');
  db.incidents.filter(i => (i.status === 'assigned' || i.status === 'enroute') && i.assignee).slice(0, 2).forEach(i => { const z = (db.households.find(h => h.label === i.locLabel) || {}).zone, who = i.assignee.name.split(' (')[0]; out.push({ ico: 'truck', k: 'Team moving', ti: `${who} heading to ${nm(i.locLabel) || 'a call'}`, t: `A rescue team is on the way to ${nm(i.locLabel) || 'a call'}. Please keep the road clear and move parked cars if you can. Do not follow the vehicle.`, zone: z || '', lv: 'info' }); });
  db.roads.filter(r => r.status === 'blocked' && r.verified).slice(0, 2).forEach(r => out.push({ ico: 'octagon-x', k: 'Road closed', ti: `Road closed: ${nm(r.label)}`, t: `${nm(r.label)} is closed${r.note ? ' (' + r.note + ')' : ''}. Please use another route and only drive if you have to.`, zone: r.zone || '', lv: 'critical' }));
  db.shelters.filter(x => x.open).slice(0, 2).forEach(x => out.push({ ico: 'house', k: 'Shelter open', ti: `${nm(x.name)} is open`, t: `Warming shelter open with ${Math.max(0, x.capacity - x.occupancy)} spaces free. Bring medicines, phone charger and warm layers. Pets on a lead are welcome.`, zone: '', lv: 'info' }));
  out.forEach(x => x.live = 1);
  // ready-to-edit messages that always fit a winter emergency, after the live ones
  const ready = [
    { ico: 'shield-alert', k: 'Safety', ti: 'Stay indoors tonight', t: 'Travel is dangerous. Stay inside, keep one room warm, and check on neighbours by phone. Call the emergency number if anyone is in danger.', zone: '', lv: 'warning' },
    { ico: 'octagon-x', k: 'Road closed', ti: 'Road closed by snow and ice', t: 'A road in your area is closed. Please use another route and only drive if you have to. We will post when it reopens.', zone: '', lv: 'critical' },
    { ico: 'house', k: 'Shelter open', ti: 'Warming shelter is open', t: 'A warming shelter is open for anyone without heat. Bring medicines, a phone charger and warm layers. Ask us if you need a ride.', zone: '', lv: 'info' },
    { ico: 'zap-off', k: 'Power cut', ti: 'Power is out in parts of the area', t: 'Keep one room warm and close the doors to it. Never use a generator, grill or camp stove indoors. Check on neighbours who live alone.', zone: '', lv: 'warning' },
    { ico: 'truck', k: 'Teams out', ti: 'Rescue teams are working in your area', t: 'Please keep roads clear and move parked cars if you can. Stay off the streets so emergency vehicles can get through.', zone: '', lv: 'info' },
    { ico: 'users', k: 'Neighbours', ti: 'Please check on your neighbours', t: 'Look in on older people, families with babies and anyone living alone. If someone needs help, report it in Hearth or call the emergency number.', zone: '', lv: 'info' }
  ];
  ready.forEach(r => { if (out.length < 6 && !out.some(x => x.k === r.k)) out.push(r); });
  return out.slice(0, 6);
}
const LVN = { info: 'Info', warning: 'Warning', critical: 'Urgent' }, LVI = { info: 'info', warning: 'siren', critical: 'triangle-alert' };
const setLv = v => { $('onLevel').value = v; $('onLvSeg').querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x.dataset.v === v)); onPreview(); };
const setTo = z => { $('onTo').value = z; $('onToSeg').querySelectorAll('[data-z]').forEach(x => x.setAttribute('aria-pressed', x.dataset.z === z)); onPreview(); };
function onPreview() {
  const to = $('onTo').value, hs = to ? D().households.filter(h => h.zone === to) : D().households, n = hs.reduce((x, h) => x + h.people, 0);
  const ti = $('onTitle').value.trim(), tx = $('onText').value.trim(), lv = $('onLevel').value;
  $('onCount').textContent = $('onText').value.length + ' / 500';
  $('onReach').innerHTML = `<i data-lucide="users"></i>${hs.length ? `Reaches ${to ? esc(to) : 'everyone'}: about ${n} people in ${hs.length} homes` : 'Reaches everyone who opens Hearth in this area'}`;
  $('onSend').disabled = !(ti || tx);
  $('onPrev').innerHTML = ti || tx ? `<div class="news ${lv}"><i data-lucide="siren"></i><div><b>${lv === 'critical' ? 'Urgent: ' : ''}${esc(ti)}</b>${tx ? `<div class="on3-pt">${esc(tx)}</div>` : ''}<div class="tiny mute">Rescue team update${to ? ' · ' + esc(to) : ''} · just now</div></div></div>` : '<div class="on3-ph">Your update will appear here, exactly as residents see it.</div>';
  ic();
}
function renderOpsNews() {
  const zones = [...new Set(D().households.map(h => h.zone).filter(Boolean))], cur = $('onTo').value;
  if (!$('onForm').dataset.b) { $('onForm').dataset.b = 1; $('onText').addEventListener('input', onPreview); $('onTitle').addEventListener('input', onPreview); $('onLvSeg').querySelectorAll('[data-v]').forEach(b => b.onclick = () => setLv(b.dataset.v)); }
  $('onTo').innerHTML = '<option value="">Everyone</option>' + zones.map(z => `<option${z === cur ? ' selected' : ''}>${esc(z)}</option>`).join('');
  $('onToSeg').innerHTML = [''].concat(zones).map(z => `<button type="button" data-z="${esc(z)}" aria-pressed="${z === cur}">${z ? esc(z) : 'Everyone'}</button>`).join('');
  $('onToHint').textContent = zones.length ? 'Zones come from the households your coordinators added.' : 'Goes to everyone near you. To target one area, coordinators add households with a zone.';
  $('onToSeg').querySelectorAll('[data-z]').forEach(b => b.onclick = () => setTo(b.dataset.z));
  const S2 = opsSuggestions();
  $('onTpl').innerHTML = S2.map((x, k) => `<button type="button" class="on3-s lv-${x.lv}" data-k="${k}"><span class="on3-si"><i data-lucide="${x.ico}"></i></span><span><small>${esc(x.k)}${x.live ? '<em class="on3-live">Live</em>' : ''}</small><b>${esc(x.ti)}</b></span></button>`).join('');
  $('onTpl').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const x = S2[+b.dataset.k]; $('onTitle').value = x.ti; $('onText').value = x.t; $('onTpl').querySelectorAll('[data-k]').forEach(y => y.classList.toggle('on', y === b)); setLv(x.lv); setTo(x.zone); });
  const L = D().news.filter(n => n.from === 'rescue').sort((a, b) => b.createdAt - a.createdAt);
  $('onList').innerHTML = L.length ? L.map(n => `<div class="on-post ${esc(n.level)}"><span class="on-ic"><i data-lucide="${LVI[n.level] || 'info'}"></i></span><div>${n.title ? `<b class="on3-lt">${esc(n.title)}</b>` : ''}${n.text ? `<p>${esc(n.text)}</p>` : ''}<div class="on-meta"><span class="on-lv">${LVN[n.level] || n.level}</span><span><i data-lucide="users"></i>${n.zone ? esc(n.zone) : 'Everyone'}</span><span><i data-lucide="clock"></i>${ago(n.createdAt)}</span></div></div><button type="button" class="ghost sm" data-odel="${n.id}" aria-label="Remove this update"><i data-lucide="trash-2"></i></button></div>`).join('') : '<div class="empty small">Nothing sent yet.</div>';
  $('onList').querySelectorAll('[data-odel]').forEach(b => b.onclick = () => { D().news = D().news.filter(n => n.id !== b.dataset.odel); Store.commit(); });
  onPreview();
}
$('onForm').addEventListener('submit', e => { e.preventDefault(); const ti = $('onTitle').value.trim(), t = $('onText').value.trim(); if (!ti && !t) return; D().news.push({ id: Store.uid(), title: ti, text: t, level: $('onLevel').value, zone: $('onTo').value, from: 'rescue', createdAt: Date.now() }); $('onTitle').value = ''; $('onText').value = ''; $('onTpl').querySelectorAll('.on').forEach(y => y.classList.remove('on')); Store.commit(); toast('Sent to residents'); onPreview(); });
function renderNews() {
  $('newsList').innerHTML = D().news.length ? D().news.slice().sort((a, b) => b.createdAt - a.createdAt).map(n => `<div class="news ${esc(n.level)}"><i data-lucide="${n.from === 'rescue' ? 'siren' : 'megaphone'}"></i><div style="flex:1">${n.title ? `<b>${esc(n.title)}</b>${n.text ? '<br>' : ''}` : ''}${esc(n.text || '')}<div class="tiny mute">${n.from === 'rescue' ? 'From the rescue team · ' : ''}${n.zone ? esc(n.zone) + ' · ' : ''}${ago(n.createdAt)}</div></div><button type="button" class="ghost sm" data-del="${n.id}" aria-label="Delete announcement"><i data-lucide="trash-2"></i></button></div>`).join('') : '<div class="empty small">Nothing posted.</div>';
  $('newsList').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { D().news = D().news.filter(n => n.id !== b.dataset.del); Store.commit(); });
}

/* =========================================================
   RESCUE TEAMS
   ========================================================= */
let selInc = null;
const tri = i => Object.assign(HS.triage(i, { wcNow: wcNow() }), { esc: null });
function opsList() { return D().incidents.map(i => { const t = HS.triage(i, { wcNow: wcNow() }); i.band = t.band; return { i, t, e: HS.escalation(i, Date.now()) }; }); }
const opsLayers = { inc: true, homes: true, teams: true, shelters: true, hosp: true, roads: true, heat: false, route: true };
let opsQ = '';
$('opsSearch').addEventListener('input', () => { opsQ = $('opsSearch').value.toLowerCase(); renderOps(); ic(); });
document.querySelectorAll('#opsChips button').forEach(b => b.onclick = () => { $('opsFilter').value = b.dataset.f; document.querySelectorAll('#opsChips button').forEach(x => x.setAttribute('aria-pressed', x === b)); renderOps(); ic(); });
const routeCache = {};
async function opsRoute(i, team, mp, solid) {
  const key = i.id + '|' + team.id;
  if (!routeCache[key]) routeCache[key] = HMap.route(team, i);
  const r = await routeCache[key];
  if (selInc !== i.id) return;
  const box = $('routeBox');
  if (r) {
    const blk = nearBlocked(r.coords);
    if (box) box.innerHTML = `<div class="rb-row"><span class="label" style="margin:0">${solid ? 'Assigned route' : 'Nearest available team'}</span><b>${esc(team.name)}</b></div><div class="rb-stats"><div><b class="num">${Math.round(r.min)}</b><span>min by road*</span></div><div><b class="num">${KM(r.km).split(' ')[0]}</b><span>${KM(r.km).split(' ')[1]}</span></div></div>${blk.length ? `<p class="rb-warn"><b>Route passes a reported blockage:</b> ${esc(blk[0].label)}${blk[0].verified ? '' : ' (unverified)'}. Confirm with the road authority before sending.</p>` : '<p class="tiny mute" style="margin:0">*Normal-conditions estimate from OpenStreetMap routing. Snow and closures add time. Always verify the route.</p>'}`;
    if (mp && opsLayers.route) mp.setGeo('oroute', HMap.fc([{ type: 'Feature', geometry: { type: 'LineString', coordinates: r.coords }, properties: { color: blk.length ? '#C8463D' : '#D9A35E', dashed: !solid } }]), routeLayers('oroute'));
  } else if (box) { box.innerHTML = `<div class="rb-row"><span class="label" style="margin:0">Nearest available team</span><b>${esc(team.name)}</b></div><p class="tiny mute" style="margin:6px 0 0">Road routing is unavailable right now. Straight-line distance: ${KM(HS.km(team, i))}. Don't assume a road route exists.</p>`; if (mp) mp.clearGeo('oroute'); }
}
function renderOps() {
  const all = opsList(), open = all.filter(x => x.i.status !== 'resolved');
  const f = $('opsFilter').value;
  const list = all.filter(x => f === 'all' || (f === 'open' ? x.i.status !== 'resolved' : f === 'new' ? x.i.status === 'new' : f === 'crit' ? x.t.band === 'Critical' && x.i.status !== 'resolved' : x.i.status === 'resolved'))
    .filter(x => !opsQ || (HS.INCIDENT_TYPES[x.i.type].label + ' ' + (x.i.locLabel || '') + ' ' + (x.i.note || '') + ' ' + (x.i.assignee ? x.i.assignee.name : '')).toLowerCase().includes(opsQ))
    .sort((a, b) => (a.i.status === 'resolved') - (b.i.status === 'resolved') || b.t.score - a.t.score || a.i.createdAt - b.i.createdAt);
  const unassigned = open.filter(x => x.i.status === 'new');
  const waits = unassigned.map(x => Date.now() - x.i.createdAt);
  const K = [[open.length, 'open', ''], [open.filter(x => x.t.band === 'Critical').length, 'critical', 'crit'], [unassigned.length, 'unassigned', 'warn'], [unassigned.filter(x => x.e.escalated).length, 'escalated', 'crit'], [D().teams.filter(t => t.available).length + '/' + D().teams.length, 'teams free', 'ok'], [waits.length ? Math.round(Math.max(...waits) / 60000) + 'm' : '0m', 'longest wait', '']];
  $('opsKpis').innerHTML = K.map(([b, l, c]) => `<span class="kp ${c}"><b class="num">${b}</b>${l}</span>`).join('');
  $('queueCount').textContent = list.length + ' shown';
  const seen = renderOps.seen || (renderOps.seen = new Set(D().incidents.map(x => x.id)));
  $('queue').innerHTML = list.length ? list.map(({ i, t, e }) => `<button type="button" class="inc${seen.has(i.id) ? '' : ' fresh'}" style="--c:${BANDC[t.band]}" data-inc="${i.id}" aria-pressed="${selInc === i.id}"><span class="inc-s"><b class="num">${t.score}<i>/100</i></b><small>${BANDW[t.band] || t.band}</small></span><span class="inc-b"><span class="t">${esc(HS.INCIDENT_TYPES[i.type].label)}</span><span class="m"><i class="inc-loc">⌖</i>${esc((i.locLabel || 'Location on map').replace('Sample: ', ''))} · ${ago(i.createdAt)}</span><span class="m inc-st">${i.status === 'new' ? (e.escalated ? `<span class="esc">↑ ${esc(e.to)}</span>` : `<span>Escalates in ${Math.ceil(e.dueInMs / 60000)} min</span>`) : `<span class="st-${i.status}">${{ assigned: 'Assigned', enroute: 'En route', resolved: 'Resolved' }[i.status]}${i.assignee ? ' · ' + esc(i.assignee.name.split(' (')[0]) : ''}</span>`}</span></span></button>`).join('') : '<div class="empty small">No incidents match.</div>';
  list.forEach(x => seen.add(x.i.id));
  $('queue').querySelectorAll('[data-inc]').forEach(b => b.onclick = () => selectInc(b.dataset.inc, true));
  if (!selInc && list.length) selInc = list[0].i.id;
  const mp = getMap('opsMap', { three: true, theme: 'night', zoom: 14 });
  renderDetail(all.find(x => x.i.id === selInc), mp);
  if (!mp) return;
  if (!mp.ctl) {
    mp.ctl = 1; mp.controls($('opsCtrl'), { locate: () => mp.fly(area().lat, area().lon, 12.5) }); mp.basemaps($('opsBases'));
    $('opsCtrl').insertAdjacentHTML('beforeend', '<button type="button" class="mc" id="lyrBtn" aria-label="Map layers" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 17.5l10 5 10-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg></button>');
    $('lyrBtn').onclick = () => { const o = $('opsLayers').classList.toggle('open'); $('lyrBtn').setAttribute('aria-expanded', o); };
    document.querySelectorAll('.cmd [data-fold]').forEach(b => b.onclick = () => { const k = b.dataset.fold, cmd = b.closest('.cmd'), on = cmd.classList.toggle('fold-' + k);
      cmd.querySelectorAll(`[data-fold="${k}"]`).forEach(x => x.setAttribute('aria-expanded', !on)); setTimeout(() => mp.resize(), 320); });
    const L = [['inc', 'Incidents'], ['homes', 'Households'], ['teams', 'Rescue teams'], ['shelters', 'Shelters'], ['hosp', 'Hospitals'], ['roads', 'Road reports'], ['heat', 'Vulnerability heat'], ['route', 'Routes']];
    $('opsLyr').innerHTML = L.map(([k, l]) => `<label class="tg"><input type="checkbox" data-l="${k}" ${opsLayers[k] ? 'checked' : ''}><span>${l}</span></label>`).join('');
    $('opsLyr').addEventListener('change', e => { const k = e.target.dataset.l; opsLayers[k] = e.target.checked; if (k === 'heat') mp.setVisible('oheat', opsLayers.heat); else if (k === 'route') { if (!opsLayers.route) mp.clearGeo('oroute'); else renderOps(); } else mp.showGroup(k, opsLayers[k]); });
  }
  const sel = id => () => selectInc(id, false);
  open.forEach((x, k) => x.t.rank = k + 1);
  mp.setMarkers('inc', open.map(({ i, t }) => MK.incident(i, t, i.id === selInc, sel(i.id))).sort((a, b) => a.lat < b.lat ? 1 : -1));
  const incAt = new Set(open.map(({ i }) => i.locLabel)); mp.setMarkers('homes', D().households.filter(h => !incAt.has(h.label)).map(h => MK.home(h))); mp.showGroup && mp.showGroup('homes', opsLayers.homes);
  mp.setMarkers('teams', D().teams.map(t => Object.assign(MK.team(t), { popup: `<b>${esc(t.name)}</b><br>${t.available ? 'Available' : 'Busy'}` })));
  mp.setMarkers('shelters', D().shelters.map(s => Object.assign(MK.shelter(s), { popup: `<b>${esc(s.name)}</b><br>${s.open ? Math.max(0, s.capacity - s.occupancy) + ' of ' + s.capacity + ' spaces free' : 'Closed'}<br><span class="mute">Verified ${ago(s.verifiedAt)}</span>` })));
  mp.setMarkers('hosp', WX.hospitals.slice(0, 15).map(h => Object.assign(MK.hospital(h), { popup: `<b>${esc(h.name)}</b><br>Hospital (OpenStreetMap)` })));
  mp.setMarkers('roads', D().roads.map(MK.road));
  Object.keys(opsLayers).forEach(k => mp.showGroup(k, opsLayers[k]));
  mp.setGeo('oheat', HMap.fc(D().households.map(h => HMap.pt(h.lon, h.lat, { w: Math.max(.08, HS.householdVulnerability(h)) }))), [{ id: 'oheat-l', type: 'heatmap', layout: { visibility: opsLayers.heat ? 'visible' : 'none' }, paint: { 'heatmap-weight': ['get', 'w'], 'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 10, 24, 15, 70], 'heatmap-opacity': .7, 'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(181,207,217,0)', .3, 'rgba(217,163,94,.45)', .7, 'rgba(210,110,60,.7)', 1, 'rgba(192,69,59,.85)'] } }]);
  const padL = innerWidth > 900 ? 380 : 40, padR = innerWidth > 1200 ? 420 : 40;
  fit(mp, open.map(x => x.i).concat(D().teams).concat(open.length ? [] : [area()]), { padding: { top: 110, bottom: 60, left: padL, right: padR } });
}
document.addEventListener('click', e => {
  const b = e.target.closest('#dLocate, #dCopy'); if (!b) return; const x = D().incidents.find(i => i.id === selInc); if (!x) return;
  if (b.id === 'dCopy') { copyText(`${(x.locLabel || '').replace('Sample: ', '')} ${x.lat.toFixed(5)}, ${x.lon.toFixed(5)} https://maps.google.com/?q=${x.lat},${x.lon}`); return; }
  const mp = maps.opsMap; if (!mp) return; mp.fly(x.lat, x.lon, 17.2, { padding: { left: innerWidth > 900 ? 380 : 0, right: innerWidth > 1200 ? 420 : 0, top: 100, bottom: 40 } });
  mp.setGeo('ping', HMap.fc([HMap.pt(x.lon, x.lat)]), [{ id: 'ping-a', type: 'circle', paint: { 'circle-radius': 28, 'circle-color': 'rgba(255,90,80,.18)', 'circle-stroke-color': '#FF6B5E', 'circle-stroke-width': 2.5 } }]);
  clearTimeout(window._pingT); window._pingT = setTimeout(() => mp.clearGeo('ping'), 6000);
});
$('opsKeyBtn').onclick = () => { const p = $('opsKeyP'); p.hidden = !p.hidden; $('opsKeyBtn').setAttribute('aria-expanded', String(!p.hidden)); };
function selectInc(id, fly) {
  selInc = id; renderOps(); ic();
  const x = D().incidents.find(i => i.id === id);
  if (x && maps.opsMap) maps.opsMap.fly(x.lat, x.lon, Math.max(maps.opsMap.map.getZoom(), 16.8), { padding: { left: innerWidth > 900 ? 380 : 0, right: innerWidth > 1200 ? 420 : 0, top: 100, bottom: 40 } });
}
function renderDetail(x, mp) {
  if (!x) { $('incDetail').innerHTML = D().incidents.some(i => i.status !== 'resolved') ? '<div class="empty small">Click a numbered pin on the map, or an incident in the queue, to see who needs help and send a team.</div>'
    : `<div class="ops-help"><b>All quiet: no one has asked for help.</b><p class="small">This screen fills in by itself. When a resident presses <b>SOS</b>, or a neighbour or coordinator reports someone, it appears here within seconds with a priority score, and the nearest free team is suggested.</p>
      <p class="small" style="margin:10px 0 4px"><b>How to read the map</b></p>
      <div class="ops-leg"><span><i class="lg-pin" style="--c:#C8463D">87</i>Request for help: number = how critical, out of 100 (higher = help first)</span><span><i class="lg-home" style="--c:#C0453B"></i>Household: colour shows its last welfare check</span><span><i class="lg-sq" style="--c:#5E8F6A"></i>Shelter</span><span><i class="lg-sq" style="--c:#4F7F93">+</i>Hospital</span><span><i class="lg-team"></i>Rescue team</span><span><i class="lg-road">✕</i>Road report</span></div>
      ${staff() ? '<button type="button" class="ci-l" id="opsDemo" data-practice style="margin-top:12px">Load a practice scenario</button>' : ''}</div>`;
    if (mp) mp.clearGeo('oroute'); return; }
  const { i, t, e } = x, db = D();
  const teams = db.teams.map(tm => ({ tm, d: HS.km(i, tm) })).sort((a, b) => (b.tm.available - a.tm.available) || a.d - b.d);
  const vols = HS.matchVolunteer({ lat: i.lat, lon: i.lon, needsVehicle: true, needsMedical: ['hypothermia', 'frostbite', 'medical', 'chest'].includes(i.type) }, db.volunteers).slice(0, 2);
  const v = i.vulnerable || {};
  const assignedTeam = i.assignee && i.assignee.kind === 'team' ? db.teams.find(z => z.id === i.assignee.id) : null;
  const routeTeam = i.status === 'resolved' ? null : (assignedTeam || (teams.find(z => z.tm.available) || {}).tm);
  const tags = [v.elderly && 'Elderly', v.infant && 'Infant', v.disability && 'Disability', i.noMeds && 'No medicine', i.outdoors && 'Outdoors', i.approx && 'Approximate location'].filter(Boolean);
  $('incDetail').innerHTML = `<div class="dh2" style="--c:${BANDC[t.band]}"><div class="dh2-top"><span class="pill chip-c band-${t.band}">${BANDW[t.band] || t.band}</span>${i.demo ? '<span class="sample-tag tiny">Sample</span>' : ''}<span class="dh2-rank">#${(opsList().filter(z => z.i.status !== 'resolved').sort((a, b) => b.t.score - a.t.score).findIndex(z => z.i.id === i.id) + 1) || '–'} in queue</span></div><h3>${esc(HS.INCIDENT_TYPES[i.type].label)}</h3><div class="dh2-meta"><span><i data-lucide="map-pin"></i>${esc((i.locLabel || 'Location on map').replace('Sample: ', ''))}</span><span><i data-lucide="users"></i>${i.people} ${i.people > 1 ? 'people' : 'person'}</span><span><i data-lucide="clock"></i>${ago(i.createdAt)}</span>${i.phone ? `<a href="tel:${esc(i.phone)}"><i data-lucide="phone"></i>${esc(i.phone)}</a>` : ''}</div>
    <ol class="stepper">${[['new', 'Reported'], ['assigned', 'Team assigned'], ['enroute', 'On the way'], ['resolved', 'Resolved']].map(([k, l], n) => `<li class="${['new', 'assigned', 'enroute', 'resolved'].indexOf(i.status) >= n ? 'on' : ''}">${l}</li>`).join('')}</ol></div>
    <div class="d-acts"><button type="button" class="d-act pri" id="dLocate"><i data-lucide="locate-fixed"></i>Show on map</button><a class="d-act" href="https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lon}" target="_blank" rel="noopener"><i data-lucide="navigation"></i>Directions</a><button type="button" class="d-act" id="dCopy"><i data-lucide="copy"></i>Copy location</button></div>
    ${tags.length ? `<div class="tags">${tags.map(x => `<span class="pill">${x}</span>`).join('')}</div>` : ''}
    ${i.note ? `<blockquote class="quote">${esc(i.note)}</blockquote>` : ''}
    ${i.status === 'new' && e.escalated ? `<div class="callbar" style="font-size:13.5px"><span>${t.band === 'Critical' ? 'Critical: notify emergency medical services now. Don\'t wait for a volunteer.' : 'Unacknowledged too long: escalated to the community coordinator.'}</span></div>` : ''}
    ${routeTeam ? `<div class="routebox" id="routeBox"><div class="rb-row"><span class="label" style="margin:0">${assignedTeam ? 'Assigned route' : 'Nearest available team'}</span><b>${esc(routeTeam.name)}</b></div><div class="rb-stats"><div><b class="num skel" style="display:inline-block;width:40px">00</b><span>min</span></div><div><b class="num skel" style="display:inline-block;width:40px">00</b><span>km</span></div></div></div>` : ''}
    <details class="why-d" open><summary>What's wrong</summary><ul class="why">${t.reasons.map(r => { const v = SEV(r); return `<li class="why-r"><span>${esc(plain(r))}</span><em style="--c:${v[1]}">${/\(\+\d+\)/.test(r) ? v[0] : ''}</em></li>`; }).join('')}</ul></details>
    ${i.status !== 'resolved' ? `<span class="label">Assign</span><div class="assign">${teams.map(({ tm, d }) => `<button type="button" class="as${tm.available ? '' : ' busy'}" data-at="${tm.id}" ${tm.available ? '' : 'disabled'}><span>${esc(tm.name)}</span><span class="num tiny">${tm.available ? KM(d) : 'busy'}</span></button>`).join('')}${vols.map(c => `<button type="button" class="as vol" data-av="${c.v.id}"><span>${esc(c.v.name)}</span><span class="tiny">${esc(c.why[0])}</span></button>`).join('')}</div>
    <div class="row" style="margin-top:12px">${i.status === 'assigned' ? '<button type="button" class="sm" data-st="enroute">Mark on the way</button>' : ''}${i.status !== 'new' ? '<button type="button" class="ok sm" data-st="resolved">Resolved</button>' : ''}<a class="small" href="${dirLink(i)}" target="_blank" rel="noopener">Open in Google Maps</a></div>` : '<p class="small" style="color:var(--ok-t)"><b>Resolved.</b></p>'}
    <span class="label" style="margin-top:16px">History</span><div class="hist">${i.history.slice().reverse().map(h => `<div><span class="num tiny">${new Date(h.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span> ${esc(h.text)}</div>`).join('')}</div>`;
  const assign = (who) => { i.status = 'assigned'; i.assignee = who; i.history.push({ t: Date.now(), text: 'Assigned to ' + who.name + ' in Hearth' }); Store.commit(); toast('Assigned to ' + who.name); };
  $('incDetail').querySelectorAll('[data-at]').forEach(b => b.onclick = () => { const tm = db.teams.find(z => z.id === b.dataset.at); tm.available = false; assign({ kind: 'team', id: tm.id, name: tm.name }); });
  $('incDetail').querySelectorAll('[data-av]').forEach(b => b.onclick = () => { const vv = db.volunteers.find(z => z.id === b.dataset.av); vv.available = false; assign({ kind: 'volunteer', id: vv.id, name: vv.name }); });
  $('incDetail').querySelectorAll('[data-st]').forEach(b => b.onclick = () => {
    i.status = b.dataset.st; i.history.push({ t: Date.now(), text: b.dataset.st === 'enroute' ? 'Responder marked on the way' : 'Resolved' });
    if (b.dataset.st === 'resolved' && i.assignee) { const who = (i.assignee.kind === 'team' ? db.teams : db.volunteers).find(z => z.id === i.assignee.id); if (who) who.available = true; if (i.hhId) { const h = db.households.find(z => z.id === i.hhId); if (h) { h.status = 'safe'; h.lastCheck = Date.now(); } } }
    Store.commit();
  });
  if (routeTeam) opsRoute(i, routeTeam, mp, !!assignedTeam); else if (mp) mp.clearGeo('oroute');
}
setInterval(() => { if (view === 'ops') { renderOps(); ic(); } }, 20000);

/* ---------- Roads ---------- */
function renderRoads() {
  const mp = getMap('roadMap', { three: false });
  if (mp) {
    if (!mp.ctl) { mp.ctl = 1; mp.controls($('roadCtrl')); }
    mp.setMarkers('roads', D().roads.map(MK.road));
    mp.setMarkers('inc', D().incidents.filter(i => i.status !== 'resolved').map(i => ({ lat: i.lat, lon: i.lon, cls: 'mk-dot', color: BANDHEX[HS.triage(i, { wcNow: wcNow() }).band], title: HS.INCIDENT_TYPES[i.type].label })));
    fit(mp, D().roads.length ? D().roads : [area()], { padding: 70 });
    if (!mp.clickBound) { mp.clickBound = true; mp.map.on('click', ev => { const zones = [...new Set(D().households.map(h => h.zone).concat(D().roads.map(r => r.zone)).filter(Boolean))], nh = D().households.map(h => ({ h, d: HS.km({ lat: ev.lngLat.lat, lon: ev.lngLat.lng }, h) })).sort((x, y) => x.d - y.d)[0], nearZone = nh && nh.d < 3 ? nh.h.zone : ''; formDialog('New road report', `<label>What's on the road? <input name="label" required maxlength="80" placeholder="e.g. NH21 near the bridge, snow drifts across both lanes"></label>
      <div class="rd-st"><span class="small b">Road status</span><div class="rd-opts">${[['clear', 'Clear', 'Open and safe to drive', 'circle-check'], ['caution', 'Caution', 'Icy, slow or one lane', 'triangle-alert'], ['blocked', 'Blocked', 'Closed, impassable', 'octagon-x']].map(([v, l, d, ico], k) => `<label class="rd-o rd-${v}"><input type="radio" name="status" value="${v}"${k === 2 ? ' checked' : ''}><i data-lucide="${ico}"></i><b>${l}</b><span>${d}</span></label>`).join('')}</div></div>
      <label>Area or zone <input name="zone" list="rdZones" maxlength="40" placeholder="${esc(nearZone || 'e.g. Ward 4, Sector 12, Main Bazaar')}" value="${esc(nearZone || '')}"><datalist id="rdZones">${zones.map(z => `<option value="${esc(z)}">`).join('')}</datalist></label><p class="tiny mute" style="margin:-4px 0 6px">Pick a known zone or type a new one. Filled in from the nearest household when there is one.</p>
      <label class="ck"><input type="checkbox" name="verified"> Seen by a rescue team or road authority (verified)</label>`, f => { D().roads.push({ id: Store.uid(), label: f.label, status: f.status || 'blocked', zone: f.zone, verified: f.verified, reportedAt: Date.now(), lat: ev.lngLat.lat, lon: ev.lngLat.lng }); Store.commit(); toast('Road report added'); }); }); }
  }
  $('roadList').innerHTML = D().roads.length ? D().roads.slice().sort((a, b) => a.verified - b.verified || b.reportedAt - a.reportedAt).map(r => `<div class="place" style="--c:${rd(r)[4]}"><span class="ic"><i data-lucide="${rd(r)[2]}"></i></span><div><b>${esc(r.label)}</b><div class="small mute">${rd(r)[0]} · ${r.zone ? esc(r.zone) + ' · ' : ''}${ago(r.reportedAt)}</div></div><div class="row" style="gap:6px">${r.verified ? '<span class="pill chip-c st-safe">Verified</span>' : `<button type="button" class="sm" data-vr="${r.id}">Verify</button>`}<button type="button" class="ghost sm" data-cr="${r.id}">Cleared</button></div></div>`).join('') : '<div class="empty small">No reports. Click the map to add one.</div>';
  $('roadList').querySelectorAll('[data-vr]').forEach(b => b.onclick = () => { D().roads.find(r => r.id === b.dataset.vr).verified = true; Store.commit(); toast('Verified'); });
  $('roadList').querySelectorAll('[data-cr]').forEach(b => b.onclick = () => { D().roads = D().roads.filter(r => r.id !== b.dataset.cr); Store.commit(); toast('Marked cleared'); });
}

/* ---------- Planning ---------- */
['alItem', 'alQty'].forEach(id => $(id).addEventListener('input', () => renderPlan(true)));
let planEx = false;
function renderPlanRows() {
  const R = S.planRows || (S.planRows = []);
  $('prList').innerHTML = R.length ? R.map((r, k) => `<div class="pr-r"><input data-pk="${k}" data-f="zone" value="${esc(r.zone)}" placeholder="Place or zone" aria-label="Place"><input data-pk="${k}" data-f="people" type="number" min="0" value="${r.people}" aria-label="People"><label class="ck small"><input type="checkbox" data-pk="${k}" data-f="care"${r.care ? ' checked' : ''}> Extra care</label><button type="button" class="ghost sm" data-pr="${k}" aria-label="Remove"><i data-lucide="x"></i></button></div>`).join('') : '<div class="tiny mute">No extra places added.</div>';
  $('prList').querySelectorAll('[data-pk]').forEach(el => el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => { const r = R[+el.dataset.pk], f = el.dataset.f; r[f] = f === 'care' ? el.checked : f === 'people' ? Math.max(0, +el.value || 0) : el.value; Store.saveSettings(); renderPlan(true); }));
  $('prList').querySelectorAll('[data-pr]').forEach(b => b.onclick = () => { R.splice(+b.dataset.pr, 1); Store.saveSettings(); renderPlanRows(); renderPlan(true); });
  ic();
}
$('prAdd').onclick = () => { (S.planRows = S.planRows || []).push({ zone: '', people: 10, care: false }); Store.saveSettings(); renderPlanRows(); renderPlan(true); const ins = $('prList').querySelectorAll('input[data-f=zone]'); ins.length && ins[ins.length - 1].focus(); };
function renderPlan(keepRows) {
  if (!keepRows) renderPlanRows();
  const db = D(), item = $('alItem').value, qty = Math.max(0, +$('alQty').value || 0);
  const zones = {};
  db.households.forEach(h => {
    const v = HS.householdVulnerability(h), heatF = h.noHeat ? 1.5 : h.powerOut ? 1.2 : 1;
    let need = item === 'blankets' ? h.people * (1 + v) * heatF : item === 'heaters' ? ((h.noHeat || h.powerOut) ? 1 + v : 0) : item === 'food' ? (h.lowFood ? h.people : 0) : (h.lowFood ? h.people * 3 : 0);
    zones[h.zone] = (zones[h.zone] || 0) + need;
  });
  db.incidents.filter(i => i.status !== 'resolved' && i.items && i.items[item]).forEach(i => { const h = db.households.find(x => x.label === i.locLabel); const z = h ? h.zone : 'Other requests'; zones[z] = (zones[z] || 0) + i.items[item]; });
  const PF = { blankets: 1, heaters: .34, food: 1, water: 3 };
  (S.planRows || []).filter(r => r.people > 0).forEach(r => { const z = r.zone.trim() || 'Unnamed place'; zones[z] = (zones[z] || 0) + r.people * PF[item] * (r.care ? 1.5 : 1); });
  let needs = Object.entries(zones).map(([id, n]) => ({ id, need: Math.round(n) })).filter(n => n.need > 0).sort((a, b) => b.need - a.need);
  const example = !needs.length && planEx; if (example) needs = [{ id: 'North side (example)', need: { blankets: 64, heaters: 9, food: 22, water: 66 }[item] }, { id: 'South-east side (example)', need: { blankets: 41, heaters: 5, food: 12, water: 36 }[item] }, { id: 'Town centre (example)', need: { blankets: 23, heaters: 2, food: 6, water: 18 }[item] }];
  const res = HS.allocate(qty, needs), total = needs.reduce((s, n) => s + n.need, 0);
  $('allocOut').innerHTML = (example ? '<div class="plan-ex small">Example numbers, to show how it works. Add households to plan for real.</div>' : '') + (needs.length ? `<p class="small"><b>Total need: ${total}</b> · available: ${qty}${qty < total ? ` · <span style="color:var(--crit)">short by ${total - qty}</span>` : ' · enough for everyone'}</p>` + res.map(r => `<div class="alloc"><div><b>${esc(r.id)}</b><div class="bar" style="margin-top:6px"><i style="width:${r.need ? r.give / r.need * 100 : 0}%;background:var(--ok)"></i><i style="width:${r.need ? (r.need - r.give) / r.need * 100 : 0}%;background:repeating-linear-gradient(45deg,var(--crit) 0 4px,transparent 4px 8px);opacity:.6"></i></div></div><div style="text-align:right"><b style="font-family:var(--num);font-size:24px">${r.give}</b><div class="tiny mute">of ${r.need} needed</div></div></div>`).join('') + '<p class="tiny mute" style="margin-top:8px">Proportional to need (largest-remainder rounding), so no zone is left with nothing. Striped = unmet need.</p>' : `<div class="empty small">Nothing to share out yet. Press “Add a place” above and enter how many people are there, or add households in the Community tab.<div class="row" style="justify-content:center;gap:8px;margin-top:10px"><a class="ci-l" href="#com-homes">Add households</a><button type="button" class="ci-l" id="planExBtn">Show me with example numbers</button></div></div>`);
  if ($('planExBtn')) $('planExBtn').onclick = () => { planEx = true; renderPlan(); };
  $('opsOutlook').innerHTML = outlookHtml(outlook());
  $('teamList').innerHTML = db.teams.map(t => `<div class="team"><i data-lucide="${t.kind === 'medical' ? 'ambulance' : t.kind === 'plow' ? 'truck' : 'shield'}"></i><div><b>${esc(t.name)}</b><div class="small mute">${db.incidents.filter(i => i.assignee && i.assignee.id === t.id && i.status !== 'resolved').map(i => HS.INCIDENT_TYPES[i.type].label).join(', ') || 'No active task'}</div></div><button type="button" class="sm ${t.available ? 'ok' : 'soft'}" data-ta="${t.id}">${t.available ? 'Available' : 'Busy'}</button></div>`).join('') || '<div class="empty small">No teams.</div>';
  $('teamList').querySelectorAll('[data-ta]').forEach(b => b.onclick = () => { const t = db.teams.find(x => x.id === b.dataset.ta); t.available = !t.available; Store.commit(); });
  ic();
}


/* ---------- motion ---------- */
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function moveRind() {
  const cur = document.querySelector('.roles a[aria-current]'), r = document.querySelector('.rind');
  if (!r) return;
  if (!cur) { r.style.width = '0px'; r.style.opacity = '0'; return; }
  r.style.opacity = '1'; r.style.left = cur.offsetLeft + 'px'; r.style.width = cur.offsetWidth + 'px';
}
addEventListener('resize', moveRind);
function enter(v) {
  const el = $('v-' + v); if (!el || calm.matches || v === 'welcome') return;
  const items = el.querySelectorAll('.card,.kpi,.qa a,.rolecard,details.guide,.inc,.risk,.sosBtn,.outlook,.flow>div,.news,.asst,.idc,.hero-badge,h1,.lead,.setup,.zone,.eta,.hh,.place,.match');
  items.forEach((e, i) => e.style.setProperty('--i', Math.min(i, 14)));
  el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
  clearTimeout(enter.t); enter.t = setTimeout(() => el.classList.remove('enter'), 1600);
  // bars grow from zero
  el.querySelectorAll('.cap i,.zone .bars em i,.alloc .bar i,.stack i,.bar i').forEach(b => { const w = b.style.width; b.style.transition = 'none'; b.style.width = '0'; void b.offsetWidth; b.style.transition = ''; requestAnimationFrame(() => b.style.width = w); });
  // numbers count up
  el.querySelectorAll('.kpi b,.outlook b,.big,.zone .sc,.stat b,.inc .score').forEach(n => {
    if (n.children.length) return;
    const m = n.textContent.match(/^(-?\d+(?:\.\d+)?)(.*)$/); if (!m) return;
    const to = parseFloat(m[1]), suf = m[2], dec = (m[1].split('.')[1] || '').length, t0 = performance.now(), D = 900;
    if (Math.abs(to) < 2) return;
    const step = now => { const p = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - p, 3); n.textContent = (to * e).toFixed(dec) + suf; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
/* falling snow */
(function snow() {
  const c = $('snow'); if (!c || calm.matches) return;
  const x = c.getContext('2d'); let W, H, F = [];
  const size = () => { const d = Math.min(2, devicePixelRatio || 1); W = c.width = innerWidth * d; H = c.height = innerHeight * d; x.setTransform(1, 0, 0, 1, 0, 0); F = Array.from({ length: Math.round(Math.min(90, innerWidth / 16)) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.6 + .5) * d, s: (Math.random() * .5 + .25) * d, w: Math.random() * 6.28, o: Math.random() * .5 + .25 })); };
  size(); addEventListener('resize', size);
  let last = 0;
  const frame = t => {
    requestAnimationFrame(frame);
    if (document.hidden || t - last < 33) return; last = t;
    x.clearRect(0, 0, W, H);
    for (const f of F) { f.y += f.s; f.w += .01; f.x += Math.sin(f.w) * .35; if (f.y > H + 4) { f.y = -4; f.x = Math.random() * W; }
      x.globalAlpha = f.o; x.fillStyle = '#dff6ff'; x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fill(); }
  };
  requestAnimationFrame(frame);
})();


/* ---------- shared API for the landing page ---------- */
window.Hearth = { WX, HS, Store, esc, T, W, SN, KM, clock, area, risk, wcNow,
  previewData() { const db = D(); if (db.households.length || db.incidents.length) return Object.assign({ sample: false }, db); return Object.assign({ sample: true }, previewData.cache || (previewData.cache = Store.demoData(area()))); } };
function previewData() {}

/* ---------- boot ---------- */
let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (view === 'me' || view === 'me-check') render(); }, 150); }).observe(document.body);
WX.hours = sampleWx(); WX.days = sampleDays();
route();
loadWeather(false);
if (navigator.onLine) Store.flush();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
// "Load a practice scenario" anywhere in the staff views: sample households, incidents, shelters and teams around the chosen area
document.addEventListener('click', e => { if (!e.target.closest('[data-practice]')) return; if (!D().area) D().area = area(); Store.loadDemo(); Object.values(maps).forEach(m => m.fitted = false); toast('Practice scenario loaded around ' + area().name.split(',')[0] + '. Records are marked "Sample".'); });
}

