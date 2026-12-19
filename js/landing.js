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

/* ---------- live strip + preview ---------- */
const HXI = { snow: '<path d="M7 15a4 4 0 1 1 1-7.9A5 5 0 0 1 17.6 9 3.5 3.5 0 0 1 17 16"/><path d="M8 19v.01M12 18v.01M16 19v.01M10 21v.01M14 21v.01"/>', wind: '<path d="M3 9h11a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h8"/>', cloud: '<path d="M7 18a4 4 0 1 1 1-7.9A5 5 0 0 1 17.6 12 3.5 3.5 0 0 1 17 19H7"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>' };
function paintUnit() { const u = $('unit').value; document.querySelectorAll('.hx-unit [data-u]').forEach(b => b.setAttribute('aria-pressed', b.dataset.u === u)); }
function clock() {
  const d = new Date();
  $('hxDay').textContent = d.toLocaleDateString(undefined, { weekday: 'long' });
  $('hxDate').textContent = d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' });
  const t = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
  $('hxClock').textContent = /GMT|UTC/.test(t) ? d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) + ' local time' : t;
}
function renderLive() {
  if (!H.WX.hours) return;
  const r = H.risk(), hrs = H.WX.hours, now = hrs[0], wc = H.HS.windChill(now.temp, now.wind), a = H.area(), fb = H.HS.frostbiteMinutes ? H.HS.frostbiteMinutes(wc) : null;
  const C = ['#5BB98C', '#D9B44A', '#E8833A', '#E5484D'][r.level];
  $('hxTemp').textContent = H.T(now.temp); $('hxSrc').textContent = H.WX.live ? 'Currently · live' : 'Currently · sample';
  $('hxPlace').textContent = a.name; $('hxLocName').textContent = `${a.name.split(',')[0]} · ${H.T(now.temp)}${H.WX.live ? '' : ' (sample)'}`; paintUnit(); $('hxLive').textContent = H.WX.live ? 'live · Open-Meteo' : 'sample data';
  $('hxFeels').textContent = H.T(wc).replace(/[FC]$/, ''); $('hxWind').textContent = 'wind ' + H.W(now.wind);
  const rk = $('hxRisk'); rk.style.setProperty('--c', C); rk.querySelector('span').textContent = fb ? `Frostbite in ${fb} min` : r.name + ' risk';
  const ic = h => h.snow > 0 ? 'snow' : h.wind >= 20 ? 'wind' : (h.cloud != null && h.cloud < 35) ? 'sun' : 'cloud';
  $('hxHrs').innerHTML = hrs.slice(0, 5).map((h, i) => `<div class="hx-hr">${i ? new Date(h.t).getHours().toString().padStart(2, '0') : 'Now'}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">${HXI[ic(h)]}</svg><b>${H.T(h.temp).replace(/[FC]$/, '')}</b></div>`).join('');
  if (window.HearthScene) window.HearthScene.setWeather({ live: H.WX.live, code: now.code == null ? (now.snow > 0 ? 73 : 3) : now.code, cloud: now.cloud == null ? 90 : now.cloud, wind: now.wind * 1.609, tempC: (now.temp - 32) * 5 / 9 });
  else window.addEventListener('load', () => window.HearthScene && renderLive(), { once: true });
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
  paintUnit(); clock(); setInterval(clock, 15000);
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
