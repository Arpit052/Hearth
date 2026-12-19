/* Hearth landing page: cinematic hero, scroll story, system diagram, live preview.
   Motion is GSAP + ScrollTrigger + SplitText. Every animation is skipped under reduced motion,
   and nothing here ever delays the SOS or the app itself. */
{
'use strict';
const $ = id => document.getElementById(id);
const H = window.Hearth;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || typeof gsap === 'undefined';
if (!reduce) { gsap.registerPlugin(ScrollTrigger, SplitText); }
else document.documentElement.classList.add('no-motion');

/* ---------- conditions, warnings and forecast ---------- */
function paintUnit() { const u = $('unit').value; document.querySelectorAll('.hx-unit [data-u]').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === u)); }
function clock() {
  const d = new Date(), t = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }), z = d.toLocaleTimeString(undefined, { timeZoneName: 'short' }).split(' ').pop();
  $('hxClock').textContent = t; $('hxTz').textContent = /GMT|UTC/.test(z) ? 'local time' : z;
  $('hxDay').textContent = d.toLocaleDateString(undefined, { weekday: 'long' });
  $('hxDate').textContent = d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
}
const WMO = { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Freezing fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Rain showers', 81: 'Rain showers', 82: 'Violent showers',
  85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm, hail', 99: 'Thunderstorm, hail' };
const kindOf = (c, night) => c == null ? 'cloud' : c >= 95 ? 'thunder' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c === 66 || c === 67 || c === 56 || c === 57 ? 'sleet' : (c >= 51 && c <= 65) || (c >= 80 && c <= 82) ? 'rain' : c === 45 || c === 48 ? 'fog' : c === 3 ? 'cloud' : c === 2 ? (night ? 'pnight' : 'partly') : night ? 'moon' : 'sun';
const ICON = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  partly: '<path d="M8.5 5.2V3.6M3.9 9.8H2.4M4.9 6.1 3.8 5M12.6 6.1l1-1"/><path d="M5.5 11.5a3.3 3.3 0 1 1 6.2-2"/><path d="M8 20h9.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 20z"/>',
  pnight: '<path d="M11.5 8.2A4.2 4.2 0 0 1 6 2.8a4.5 4.5 0 1 0 5.5 5.4z"/><path d="M8 20h9.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 20z"/>',
  cloud: '<path d="M7 19h10.5a4 4 0 0 0 .5-8 5.8 5.8 0 0 0-11.2 1.4A3.3 3.3 0 0 0 7 19z"/>',
  fog: '<path d="M6 10.5a5.5 5.5 0 0 1 10.6-1.6A3.6 3.6 0 0 1 18 15.8"/><path d="M3 15h12M5 18.5h14M8 22h9"/>',
  rain: '<path d="M7 15h10.5a4 4 0 0 0 .5-8 5.8 5.8 0 0 0-11.2 1.4A3.3 3.3 0 0 0 7 15z"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
  sleet: '<path d="M7 15h10.5a4 4 0 0 0 .5-8 5.8 5.8 0 0 0-11.2 1.4A3.3 3.3 0 0 0 7 15z"/><path d="M8.5 18l-1 2.5M15.5 18l-1 2.5"/><circle cx="12" cy="19.5" r=".6"/>',
  snow: '<path d="M7 14h10.5a4 4 0 0 0 .5-8 5.8 5.8 0 0 0-11.2 1.4A3.3 3.3 0 0 0 7 14z"/><path d="M8 17.5v.01M12 17v.01M16 17.5v.01M10 20.5v.01M14 20.5v.01"/>',
  thunder: '<path d="M7 14h10.5a4 4 0 0 0 .5-8 5.8 5.8 0 0 0-11.2 1.4A3.3 3.3 0 0 0 7 14z"/><path d="M12.5 14.5 10 18.5h3.5L11 22.5"/>'
};
const ico = k => `<svg class="wi wi-${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ICON.cloud}</svg>`;
const isNight = t => { const h = new Date(t).getHours(); return h < 6 || h >= 18; };
const deg = f => H.T(f).replace(/[FC]$/, '');
// Warnings like a weather app's: official alerts first, then what the forecast says is coming in the next 48 hours.
function warnings() {
  const out = [], hrs = H.WX.hours.slice(0, 48);
  const when = t => { const d = new Date(t), today = new Date().getDate() === d.getDate(); return (today ? 'today ' : d.toLocaleDateString(undefined, { weekday: 'short' }) + ' ') + d.toLocaleTimeString(undefined, { hour: 'numeric' }); };
  (H.WX.alerts || []).slice(0, 2).forEach(a => out.push({ lvl: a.severity === 'Extreme' || a.severity === 'Severe' ? 'hi' : 'mid', text: a.event, sub: 'Official alert · ' + (H.WX.alertsSource || '') }));
  const first = f => hrs.find(f);
  const th = first(h => h.code >= 95); if (th) out.push({ lvl: 'hi', text: 'Thunderstorm expected', sub: 'From around ' + when(th.t) });
  const fz = first(h => [56, 57, 66, 67].includes(h.code)); if (fz) out.push({ lvl: 'hi', text: 'Freezing rain expected', sub: 'Roads and steps turn to ice · ' + when(fz.t) });
  const sn24 = H.WX.hours.slice(0, 24).reduce((a, h) => a + (h.snow || 0), 0); if (sn24 >= 2) out.push({ lvl: sn24 >= 6 ? 'hi' : 'mid', text: 'Heavy snow expected', sub: `${H.SN(sn24)} in the next 24 hours` });
  const hr = first(h => h.code === 65 || h.code === 82); if (hr && !th) out.push({ lvl: 'mid', text: 'Heavy rain expected', sub: 'From around ' + when(hr.t) });
  const gust = hrs.reduce((m, h) => Math.max(m, h.gust || 0), 0); if (gust >= 40) out.push({ lvl: gust >= 55 ? 'hi' : 'mid', text: 'Strong winds expected', sub: 'Gusts up to ' + H.W(gust) });
  const cold = hrs.reduce((m, h) => Math.min(m, H.HS.windChill(h.temp, h.wind)), 99); if (cold <= -20) out.push({ lvl: cold <= -35 ? 'hi' : 'mid', text: 'Dangerous cold expected', sub: 'Feels like ' + H.T(cold) + ' · cover all skin' });
  const fg = first(h => h.code === 45 || h.code === 48); if (fg && out.length < 3) out.push({ lvl: 'lo', text: 'Fog expected', sub: 'Low visibility · ' + when(fg.t) });
  return out.slice(0, 2);
}
let fcTab = 'h';
function renderLive() {
  if (!H.WX.hours) return;
  const r = H.risk(), hrs = H.WX.hours, now = hrs[0], wc = H.HS.windChill(now.temp, now.wind), a = H.area(), fb = H.HS.frostbiteMinutes ? H.HS.frostbiteMinutes(wc) : null;
  const C = ['#5BB98C', '#D9B44A', '#E8833A', '#E5484D'][r.level], k = kindOf(now.code, isNight(Date.now())), cond = WMO[now.code] || (now.snow > 0 ? 'Snow' : 'Cloudy');
  $('hxTemp').textContent = H.T(now.temp); $('hxCond').textContent = cond; $('hxSrc').textContent = H.WX.live ? 'Now · live' : 'Now · sample'; $('hxTempIc').innerHTML = ico(k);
  $('hxPlaceT').textContent = a.name; $('hxLive').textContent = H.WX.live ? 'Live' : 'Sample'; $('hxLive').classList.toggle('on', !!H.WX.live);
  $('hxLocName').textContent = `${a.name.split(',')[0]} · ${H.T(now.temp)}${H.WX.live ? '' : ' (sample)'}`;
  $('hxNowIc').innerHTML = ico(k); $('hxNowT').textContent = deg(now.temp); $('hxNowC').textContent = cond;
  const d0 = H.WX.days && H.WX.days[0];
  $('hxFeels').textContent = `Feels like ${H.T(wc)} · Wind ${H.W(now.wind)}`; $('hxHL').textContent = d0 ? `H ${deg(d0.max)}  ·  L ${deg(d0.min)}` : '';
  const rk = $('hxRisk'); rk.style.setProperty('--c', C); rk.querySelector('span').textContent = fb ? `Frostbite ${fb} min` : r.name + ' risk';
  $('hxWarn').innerHTML = warnings().map(w => `<li class="w-${w.lvl}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 21h20L12 3z"/><path d="M12 10v5M12 18v.01"/></svg><span><b>${H.esc(w.text)}</b><small>${H.esc(w.sub)}</small></span></li>`).join('');
  $('hxHrs').innerHTML = hrs.slice(0, 24).map((h, i) => `<div class="hx-hr${i ? '' : ' now'}">${i ? new Date(h.t).toLocaleTimeString(undefined, { hour: 'numeric' }).replace(/\s?([AP])M/i, (m, x) => x.toLowerCase() === 'a' ? 'a' : 'p') : 'Now'}${ico(kindOf(h.code, isNight(h.t)))}<b>${deg(h.temp)}</b><small>${h.pop != null && h.pop >= 10 ? h.pop + '%' : '&nbsp;'}</small></div>`).join('');
  const days = H.WX.days || [];
  if (days.length) {
    const lo = Math.min(...days.map(d => d.min)), hi = Math.max(...days.map(d => d.max)), span = Math.max(1, hi - lo);
    $('hxDays').innerHTML = days.map((d, i) => `<li><span class="dn">${i ? new Date(d.t).toLocaleDateString(undefined, { weekday: 'short' }) : 'Today'}</span>${ico(kindOf(d.code, false))}<span class="dc">${WMO[d.code] || ''}</span><span class="dp">${d.pop >= 10 ? d.pop + '%' : ''}</span><span class="dt">${deg(d.min)}</span><span class="bar"><i style="left:${(d.min - lo) / span * 100}%;right:${100 - (d.max - lo) / span * 100}%"></i></span><span class="dt hi">${deg(d.max)}</span></li>`).join('');
  }
  paintUnit();
  const sw = { live: H.WX.live, code: now.code == null ? (now.snow > 0 ? 73 : 3) : now.code, cloud: now.cloud == null ? 90 : now.cloud, wind: now.wind * 1.609, tempC: (now.temp - 32) * 5 / 9 };
  if (window.HearthScene) window.HearthScene.setWeather(sw); else window.addEventListener('load', () => window.HearthScene && renderLive(), { once: true });
}
function bindForecastTabs() {
  document.querySelectorAll('.hx-tabs [data-fc]').forEach(b => b.onclick = () => { fcTab = b.dataset.fc;
    document.querySelectorAll('.hx-tabs [data-fc]').forEach(x => x.setAttribute('aria-selected', x === b)); b.parentNode.dataset.on = fcTab; $('hxHrs').hidden = fcTab !== 'h'; $('hxDays').hidden = fcTab !== 'd'; });
}
let prevTab = 'me';
function renderPreview() {
  const d = H.previewData(), body = $('prevBody'), HS = H.HS;
  $('prevNote').textContent = d.sample ? 'Showing a sample neighbourhood. Load the demo or add your own data in the app.' : 'Showing your live Hearth data.';
  const titles = { me: 'hearth · individual · home', com: 'hearth · community · overview', ops: 'hearth · rescue · operations' };
  $('prevTitle').textContent = titles[prevTab]; $('prevOpen').href = '#' + prevTab;
  let html = '';
  if (prevTab === 'me') {
    const r = H.risk(), now = H.WX.hours[0], wc = HS.windChill(now.temp, now.wind), C = ['#5BB98C', '#D9B44A', '#E8833A', '#E5484D'][r.level];
    const sh = d.shelters.filter(s => s.open).map(s => ({ ...s, km: HS.km(H.area(), s) })).sort((a, b) => a.km - b.km).slice(0, 3);
    html = `<div class="pv"><div class="pv-risk"><div style="border-left:3px solid ${C}"><span class="label">${H.esc(H.area().name)} · next 24 h</span><div class="lv">${r.name}</div><p class="small mute" style="margin:10px 0 0">${H.esc(r.reasons.slice(0, 2).join(' · '))}</p></div>
      <div class="pv-row" style="grid-template-columns:1fr 1fr;border:0;border-radius:0"><div><b>${H.T(now.temp)}</b><span>Air now</span></div><div><b>${H.T(wc)}</b><span>Feels like</span></div><div><b>${H.W(now.wind)}</b><span>Wind</span></div><div><b>${H.SN(r.snow24)}</b><span>Snow 24 h</span></div></div></div>
      <div class="pv-risk" style="grid-template-columns:minmax(0,260px) minmax(0,1fr)"><div class="pv-sos">SOS</div><div class="pv-list" style="border:0;border-radius:0">${sh.map(s => `<div style="--c:#5BB98C"><i></i><span>${H.esc(s.name)}<br><span class="tiny mute">${Math.max(0, s.capacity - s.occupancy)} spaces free</span></span><em style="font-size:14px;color:var(--mute-2)">${H.KM(s.km)}</em></div>`).join('') || '<div><span class="mute">No shelters listed</span></div>'}</div></div></div>`;
  } else if (prevTab === 'com') {
    const cnt = k => d.households.filter(h => h.status === k).length;
    const zones = HS.zoneRisk(d.households, d.roads, H.risk().wcMin);
    const temps = H.WX.hours.map(x => x.temp);
    const eta = d.households.map(h => ({ h, e: HS.hoursUntilUnsafe(h, temps) })).filter(x => !x.e.heated).sort((a, b) => a.e.hours - b.e.hours).slice(0, 3);
    html = `<div class="pv"><div class="pv-row" style="grid-template-columns:repeat(4,minmax(0,1fr))">${[['safe', 'Safe', '#5BB98C'], ['needs', 'Needs help', '#E8833A'], ['unchecked', 'Not checked', '#84909B'], ['critical', 'Critical', '#E5484D']].map(([k, l, c]) => `<div style="border-top:2px solid ${c}"><b>${cnt(k)}</b><span>${l}</span></div>`).join('')}</div>
      <div class="pv-risk"><div><span class="label">Vulnerability by zone</span>${zones.map(z => { const c = z.score >= 60 ? '#E5484D' : z.score >= 40 ? '#E8833A' : '#D9B44A'; return `<div style="display:grid;grid-template-columns:110px minmax(0,1fr) 44px;gap:12px;align-items:center;margin-top:12px"><span>${H.esc(z.zone)}</span><span style="height:5px;background:var(--line-2);border-radius:3px;overflow:hidden"><i style="display:block;height:100%;width:${z.score}%;background:${c}"></i></span><b class="num" style="color:${c};text-align:right">${z.score}</b></div>`; }).join('')}</div>
      <div class="pv-list" style="border:0;border-radius:0"><div style="background:var(--surface-2)"><span></span><span class="label" style="margin:0">Who gets cold first</span><span></span></div>${eta.map(({ h, e }) => `<div style="--c:${e.hours <= 3 ? '#E5484D' : '#E8833A'}"><i></i><span>${H.esc(h.label.replace('Sample: ', ''))}</span><em style="font-size:14px">${e.medical || e.hours === 0 ? 'now' : isFinite(e.hours) ? e.hours + ' h' : '72 h+'}</em></div>`).join('')}</div></div></div>`;
  } else {
    const list = d.incidents.filter(i => i.status !== 'resolved').map(i => ({ i, t: HS.triage(i, { wcNow: H.wcNow() }) })).sort((a, b) => b.t.score - a.t.score);
    const BC = { Critical: '#E5484D', High: '#E8833A', Medium: '#D9B44A', Normal: '#A9D8E8' };
    html = `<div class="pv"><div class="pv-row" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div><b>${list.length}</b><span>Open incidents</span></div><div><b style="color:#E5484D">${list.filter(x => x.t.band === 'Critical').length}</b><span>Critical</span></div><div><b>${list.filter(x => x.i.status === 'new').length}</b><span>Unassigned</span></div><div><b>${d.teams.filter(t => t.available).length}/${d.teams.length}</b><span>Teams available</span></div></div>
      <div class="pv-list">${list.slice(0, 5).map(({ i, t }) => `<div style="--c:${BC[t.band]}"><i></i><span><b style="font-weight:600">${H.esc(HS.INCIDENT_TYPES[i.type].label)}</b><br><span class="tiny mute">${H.esc(t.reasons.slice(1, 3).join(' · ') || i.locLabel || '')}</span></span><em>${t.score}</em></div>`).join('')}</div></div>`;
  }
  body.innerHTML = `<div class="pv-in">${html}</div>`;
}
function bindTabs() {
  const tabs = [...document.querySelectorAll('#prevTabs button')], ind = document.querySelector('.prev-ind');
  const place = () => { const b = tabs.find(x => x.getAttribute('aria-selected') === 'true'); ind.style.left = b.offsetLeft + 'px'; ind.style.width = b.offsetWidth + 'px'; };
  tabs.forEach(b => b.onclick = () => { tabs.forEach(x => x.setAttribute('aria-selected', x === b)); prevTab = b.dataset.p; place(); renderPreview(); });
  addEventListener('resize', place); setTimeout(place, 50);
}

/* ---------- motion ---------- */
let built = false, triggers = [];
function scrollToId(id) { const el = $(id); if (!el) return; window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 60, behavior: reduce ? 'auto' : 'smooth' }); }
function storyAt(hour) {
  const temps = Array(14).fill(0), series = H.HS.coolHome(68, H.HS.homeTau('average', 'house'), temps);
  const i = Math.floor(hour), f = hour - i, t = series[i] + (series[Math.min(i + 1, 13)] - series[i]) * f;
  const cold = Math.max(0, Math.min(1, (68 - t) / 22));
  $('storyT').textContent = H.T(t); $('storyH').textContent = 'Indoor · hour ' + hour.toFixed(0) + ' · outside 0°F';
  document.querySelector('.temp').classList.toggle('cold', t < 50);
  $('warmRoom').style.opacity = 1 - cold; $('lampGlow').style.opacity = 1 - cold; $('frost').style.opacity = cold;
  $('sitter').style.fill = t < 50 ? '#A9D8E8' : '#E9A857';
  const m = Math.max(.08, (t - 30) / 40); $('merc').setAttribute('height', 86 * m); $('merc').setAttribute('y', 20 + 86 * (1 - m));
  $('merc').style.fill = $('bulb').style.fill = t < 50 ? '#A9D8E8' : '#E9A857';
  document.querySelectorAll('#storySteps li').forEach(li => { const on = hour >= +li.dataset.h; li.classList.toggle('on', on); li.classList.toggle('cold', +li.dataset.h >= 8); });
}
const PATHS = { 0: [], 1: ['pC'], 2: ['pI'], 3: ['pR'], 4: ['pB'] };
const NODES = { 0: [], 1: ['nC'], 2: ['nI'], 3: ['nR'], 4: ['nI'] };
let howState = 0;
function setHow(s) {
  howState = s;
  ['pI', 'pC', 'pR', 'pB'].forEach(p => $(p).classList.toggle('on', PATHS[s].includes(p)));
  ['nI', 'nC', 'nR'].forEach(n => $(n).classList.toggle('on', NODES[s].includes(n)));
  document.querySelector('.sys .core').classList.toggle('on', true);
  document.querySelectorAll('#howSteps li').forEach(li => li.classList.toggle('on', +li.dataset.s === s));
}
function packets() {
  const g = $('packets'); g.innerHTML = '<circle class="packet" r="5"/><circle class="packet" r="3.5" opacity=".6"/><circle class="packet" r="2.5" opacity=".35"/>';
  const dots = [...g.children]; let t0 = performance.now();
  (function loop(now) {
    requestAnimationFrame(loop);
    const ids = PATHS[howState]; if (!ids.length) { dots.forEach(d => d.setAttribute('opacity', 0)); return; }
    const p = $(ids[0]), L = p.getTotalLength();
    dots.forEach((d, k) => { const ph = (((now - t0) / 1600) - k * 0.07) % 1; const pt = p.getPointAtLength(Math.max(0, ph) * L); d.setAttribute('cx', pt.x); d.setAttribute('cy', pt.y); d.setAttribute('opacity', ph < 0 ? 0 : [1, .6, .35][k]); });
  })(t0);
}

function build() {
  if (built) return; built = true;
  bindTabs(); packets();
  document.querySelectorAll('.landing [data-sos]').forEach(b => b.onclick = () => { location.hash = '#me'; setTimeout(() => $('sosBtn') && $('sosBtn').click(), 350); });
  // location picker lives at the top: the masthead and the conditions card both open it
  ['hxLoc', 'hxPlace'].forEach(id => $(id) && ($(id).onclick = () => $('areaBtn').click()));
  // °F / °C, shared with the app's own setting
  document.querySelectorAll('.hx-unit [data-u]').forEach(b => b.onclick = () => { $('unit').value = b.dataset.u; $('unit').onchange(); paintUnit(); renderLive(); });
  paintUnit(); clock(); setInterval(clock, 15000); bindForecastTabs();
  document.querySelectorAll('.landing [data-go]').forEach(b => b.addEventListener('click', () => scrollToId(b.dataset.go)));
  addEventListener('scroll', () => $('lnNav').classList.toggle('show', scrollY > innerHeight * .7), { passive: true });
  if (reduce) { document.querySelectorAll('.win').forEach(w => w.setAttribute('opacity', 1)); document.querySelectorAll('.win-glow').forEach(w => w.setAttribute('opacity', .7)); document.querySelectorAll('.spill').forEach(w => w.setAttribute('opacity', .12)); storyAt(8); setHow(2); return; }
  // reveals
  gsap.utils.toArray('.landing .reveal').forEach(el => triggers.push(gsap.from(el, { y: 36, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 88%' } }).scrollTrigger));
  document.querySelectorAll('.landing h2.ln-big, .landing .final-h').forEach(h => { const s = new SplitText(h, { type: 'lines', mask: 'lines' }); triggers.push(gsap.from(s.lines, { yPercent: 105, duration: 1.3, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 82%' } }).scrollTrigger); });
  // fact counters
  document.querySelectorAll('.fact b[data-to]').forEach(b => { const to = +b.dataset.to, suf = b.dataset.suf || '', o = { v: 0 };
    triggers.push(gsap.to(o, { v: to, duration: 1.8, ease: 'power3.out', onUpdate: () => b.textContent = Math.round(o.v) + suf, scrollTrigger: { trigger: b, start: 'top 85%' } }).scrollTrigger); });
  // slow emergency: pinned, scrubbed by scroll
  storyAt(0);
  if (matchMedia('(min-width: 901px)').matches) triggers.push(ScrollTrigger.create({ trigger: '#story', start: 'top top', end: '+=160%', pin: '#storyPin', scrub: true, onUpdate: s => storyAt(Math.min(10, s.progress * 10.5)) }));
  else triggers.push(ScrollTrigger.create({ trigger: '.story-vis', start: 'top 85%', end: 'bottom 30%', scrub: true, onUpdate: s => storyAt(Math.min(10, s.progress * 10.5)) }));
  // how it works
  setHow(0);
  document.querySelectorAll('#howSteps li').forEach(li => triggers.push(ScrollTrigger.create({ trigger: li, start: 'top 60%', end: 'bottom 60%', onToggle: s => s.isActive && setHow(+li.dataset.s) })));
  // capabilities stagger is handled by .reveal; final mark draws in
  triggers.push(gsap.from('#finalMark', { opacity: 0, y: 12, scale: .92, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '#final', start: 'top 70%' } }).scrollTrigger);
}

/* called by the app router */
window.Landing = {
  show() {
    build(); renderLive(); renderPreview();
    if (!reduce) requestAnimationFrame(() => ScrollTrigger.refresh());
    triggers.forEach(t => t && t.enable && t.enable());
  },
  hide() { if (!reduce) triggers.forEach(t => t && t.disable && t.disable(false)); },
  update() { if (built) { renderLive(); renderPreview(); } }
};
if (document.body.dataset.page === 'landing') window.Landing.show();
}
