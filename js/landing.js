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
// time zone: 'device' (default), 'place' (the forecast location's zone) or any IANA zone
let tzPref = (() => { try { return localStorage.getItem('hearth.tz') || 'device'; } catch (e) { return 'device'; } })();
const tzZone = () => tzPref === 'device' ? undefined : tzPref === 'place' ? (H.WX.tz || undefined) : tzPref;
const tzShort = z => { try { return new Intl.DateTimeFormat(undefined, { timeZone: z, timeZoneName: 'short' }).formatToParts(new Date()).find(p => p.type === 'timeZoneName').value; } catch (e) { return ''; } };
function clock() {
  const d = new Date(), z = tzZone(), o = z ? { timeZone: z } : {};
  $('hxClock').textContent = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', ...o });
  $('hxTzS').textContent = tzShort(z); $('hxTz').textContent = tzShort(z);
  $('hxDay').textContent = d.toLocaleDateString(undefined, { weekday: 'short', ...o });
  $('hxDate').textContent = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...o });
}
function bindTz() {
  const btn = $('hxWhen'), pop = $('hxTzp'), q = $('hxTzQ'), L = $('hxTzL'); if (!btn) return;
  let all = []; try { all = Intl.supportedValuesOf('timeZone'); } catch (e) { all = ['UTC', 'Europe/London', 'Europe/Berlin', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles']; }
  const dev = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const nice = z => z.replace(/_/g, ' ').split('/').slice(-1)[0];
  const row = (v, title, sub) => `<button type="button" role="option" data-tz="${v}" aria-selected="${tzPref === v}"><span>${H.esc(title)}</span><small>${H.esc(sub)}</small></button>`;
  const POP = [['Asia/Kolkata', 'India'], ['UTC', 'UTC'], ['Europe/London', 'United Kingdom'], ['Europe/Paris', 'France'], ['Europe/Berlin', 'Germany'], ['Europe/Madrid', 'Spain'], ['Europe/Rome', 'Italy'], ['Europe/Helsinki', 'Finland'], ['Europe/Moscow', 'Russia'], ['Asia/Dubai', 'UAE'], ['Asia/Karachi', 'Pakistan'], ['Asia/Dhaka', 'Bangladesh'], ['Asia/Kathmandu', 'Nepal'], ['Asia/Singapore', 'Singapore'], ['Asia/Shanghai', 'China'], ['Asia/Tokyo', 'Japan'], ['Asia/Seoul', 'South Korea'], ['Australia/Sydney', 'Australia'], ['Pacific/Auckland', 'New Zealand'], ['America/New_York', 'USA · Eastern'], ['America/Chicago', 'USA · Central'], ['America/Denver', 'USA · Mountain'], ['America/Los_Angeles', 'USA · Pacific'], ['America/Anchorage', 'USA · Alaska'], ['America/Toronto', 'Canada · Eastern'], ['America/Vancouver', 'Canada · Pacific'], ['America/Sao_Paulo', 'Brazil'], ['America/Mexico_City', 'Mexico'], ['Africa/Cairo', 'Egypt'], ['Africa/Johannesburg', 'South Africa'], ['Africa/Lagos', 'Nigeria']];
  const CTRY = Object.fromEntries(POP.map(([z, c]) => [z, c]));
  const draw = () => { const f = q.value.trim().toLowerCase(), place = H.WX.tz, area = H.area().name.split(',')[0];
    let html = '';
    if (!f) { html += row('device', 'Your device', `${nice(dev)} · ${tzShort(dev)}`) + (place ? row('place', area, `${nice(place)} · ${tzShort(place)} · forecast location`) : '');
      html += '<p>Popular</p>' + POP.map(([z, c]) => row(z, c === 'UTC' ? 'UTC' : nice(z), `${c === 'UTC' ? 'Coordinated Universal Time' : c} · ${tzShort(z)}`)).join('') + '<p>Type to search all zones</p>'; }
    else { const hit = z => z.toLowerCase().replace(/_/g, ' ').includes(f) || (CTRY[z] || '').toLowerCase().includes(f);
      const list = [...POP.map(p => p[0]).filter(hit), ...all.filter(z => !CTRY[z] && hit(z))].slice(0, 60);
      html = list.map(z => row(z, z === 'UTC' ? 'UTC' : nice(z), `${CTRY[z] || z.split('/')[0].replace(/_/g, ' ')} · ${tzShort(z)}`)).join(''); }
    L.innerHTML = html || '<p>No match</p>'; };
  const open = o => { pop.hidden = !o; btn.setAttribute('aria-expanded', String(o)); if (o) { q.value = ''; draw(); setTimeout(() => q.focus(), 30); } };
  btn.onclick = e => { e.stopPropagation(); open(pop.hidden); };
  q.oninput = draw;
  L.onclick = e => { const b = e.target.closest('[data-tz]'); if (!b) return; tzPref = b.dataset.tz; try { localStorage.setItem('hearth.tz', tzPref); } catch (er) {} clock(); open(false); btn.focus(); };
  document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target) && e.target !== btn) open(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { open(false); btn.focus(); } });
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
  const hh = d => d.toLocaleTimeString('en-US', { hour: 'numeric', hour12: true }).replace(/\s?([AP])M/i, (m, x) => ' ' + x.toLowerCase() + 'm');
  const when = t => { const d = new Date(t), n = new Date(), tm = new Date(n); tm.setDate(n.getDate() + 1);
    const day = d.toDateString() === n.toDateString() ? (d.getHours() >= 18 ? 'Tonight' : 'Today') : d.toDateString() === tm.toDateString() ? 'Tomorrow' : d.toLocaleDateString(undefined, { weekday: 'long' });
    return t <= Date.now() + 36e5 ? 'Starting now' : `${day} from ${hh(d)}`; };
  (H.WX.alerts || []).slice(0, 2).forEach(a => out.push({ lvl: a.severity === 'Extreme' || a.severity === 'Severe' ? 'hi' : 'mid', tag: 'Official', text: a.event, when: 'Official alert · ' + (H.WX.alertsSource || 'weather service'), adv: 'Follow instructions from local authorities.' }));
  const first = f => hrs.find(f);
  const th = first(h => h.code >= 95); if (th) out.push({ lvl: 'hi', text: 'Thunderstorm expected', when: when(th.t), adv: 'Lightning and heavy bursts of rain. Stay indoors, away from open ground and trees.' });
  const fz = first(h => [56, 57, 66, 67].includes(h.code)); if (fz) out.push({ lvl: 'hi', text: 'Freezing rain expected', when: when(fz.t), adv: 'Roads, steps and power lines can ice over. Avoid travel if you can.' });
  const sn24 = H.WX.hours.slice(0, 24).reduce((a, h) => a + (h.snow || 0), 0); if (sn24 >= 2) { const fs = first(h => h.snow > 0); out.push({ lvl: sn24 >= 6 ? 'hi' : 'mid', text: 'Heavy snow', when: fs ? when(fs.t) : 'Next 24 hours', adv: `About ${H.SN(sn24)} in the next 24 hours. ${sn24 >= 6 ? 'Travel is not advised.' : 'Roads will be slow and slippery.'}` }); }
  const hr = first(h => h.code === 65 || h.code === 82); if (hr && !th) out.push({ lvl: 'mid', text: 'Heavy rain expected', when: when(hr.t), adv: 'Flooding is possible in low areas. Never drive through standing water.' });
  const gh = hrs.reduce((m, h) => (h.gust || 0) > (m ? m.gust : 0) ? h : m, null); if (gh && gh.gust >= 40) out.push({ lvl: gh.gust >= 55 ? 'hi' : 'mid', text: 'Strong winds', when: when(gh.t), adv: `Gusts up to ${H.W(gh.gust)}. Secure loose objects; power cuts are possible.` });
  const ch = hrs.reduce((m, h) => { const v = H.HS.windChill(h.temp, h.wind); return !m || v < m.v ? { v, t: h.t } : m; }, null); if (ch && ch.v <= -20) out.push({ lvl: ch.v <= -35 ? 'hi' : 'mid', text: 'Dangerous cold', when: when(ch.t), adv: `Feels like ${H.T(ch.v)}. Bare skin can get frostbite fast. Cover up and keep heating on.` });
  const fg = first(h => h.code === 45 || h.code === 48); if (fg) out.push({ lvl: 'lo', text: 'Fog expected', when: when(fg.t), adv: 'Visibility may drop sharply. Drive slowly with low beams.' });
  return out.slice(0, 3);
}
let fcTab = 'h';
// how hard it is coming down: WMO code, raised by the measured rate (snow cm/h, rain mm/h)
function wxI(h) { const c = h.code; let k = 1;
  if ([51, 56, 61, 71, 80, 85].includes(c)) k = .45; else if ([53, 63, 73, 81].includes(c)) k = .85; else if ([55, 57, 65, 67, 75, 82, 86, 95, 96, 99].includes(c)) k = 1.3; else if (c === 77) k = .5;
  const sr = (h.snow || 0) * 2.54, rr = (h.prec || 0) * 25.4;
  if (sr > 0) k = Math.max(k, sr >= 4 ? 1.8 : sr >= 2.5 ? 1.55 : sr >= 1.2 ? 1.25 : sr >= .5 ? .85 : k);
  if (rr > 0 && !(sr > 0)) k = Math.max(k, rr >= 15 ? 1.8 : rr >= 7.6 ? 1.5 : rr >= 2.5 ? 1 : k);
  return k; }
function renderLive() {
  if (!H.WX.hours) return; if (tzPref === 'place') clock();
  const r = H.risk(), hrs = H.WX.hours, now = hrs[0], wc = H.HS.windChill(now.temp, now.wind), a = H.area(), fb = H.HS.frostbiteMinutes ? H.HS.frostbiteMinutes(wc) : null;
  const C = ['#5BB98C', '#D9B44A', '#E8833A', '#E5484D'][r.level], k = kindOf(now.code, isNight(Date.now())), cond = WMO[now.code] || (now.snow > 0 ? 'Snow' : 'Cloudy');
  $('hxCondS').textContent = ' · ' + cond.toLowerCase();
  $('hxPlaceT').textContent = a.name; $('hxLive').textContent = H.WX.live ? 'Live' : 'Sample'; $('hxLive').classList.toggle('on', !!H.WX.live);
  $('hxLocName').textContent = a.name.split(',')[0] + (H.WX.live ? '' : ' (sample)');
  // ---- Frost Line card ----
  const d0 = H.WX.days && H.WX.days[0], night = isNight(Date.now()), fk = H.WX.live ? kindOf(now.code, night) : 'snow';
  const mode = { sun: 'clear', partly: 'clear', moon: 'night', pnight: 'night', cloud: 'cloud', rain: 'rain', sleet: 'rain', thunder: 'storm', snow: 'snow', fog: 'fog' }[fk] || 'cloud';
  const PAL = { clear: ['#FFD27A', '#7CC4FF'], night: ['#A9B8FF', '#6E7CFF'], cloud: ['#BFD6EA', '#8FA7C2'], rain: ['#6CC7FF', '#4E7BFF'], snow: ['#CFEFFF', '#8FB8FF'], storm: ['#C49BFF', '#FF8AD0'], fog: ['#E3EAF0', '#9EB0C0'] }[mode];
  const card = $('flCard'); card.dataset.k = mode; card.style.setProperty('--a1', PAL[0]); card.style.setProperty('--a2', PAL[1]);
  $('hxNowT').textContent = deg(now.temp); $('hxNowC').textContent = cond;
  $('hxHL').textContent = d0 ? `H ${deg(d0.max)} · L ${deg(d0.min)}` : '';
  const ws = H.W(now.wind).split(' '), pop = now.pop != null ? now.pop : (now.snow > 0 ? 90 : 10);
  $('flSt').innerHTML = `<div><b>${deg(wc)}</b><small>Feels like</small></div><div><b>${ws[0]}</b><small>${ws[1] || ''} wind</small></div><div><b>${pop}%</b><small>${now.snow > 0 ? 'Snow' : 'Rain'}</small></div><div class="rk" style="--rk:${C}"><b>${fb ? fb + ' min' : r.name}</b><small>${fb ? 'Frostbite' : 'Cold risk'}</small></div>`;
  $('flMini').innerHTML = `<span><b>${deg(wc)}</b> feels like</span><span><b>${pop}%</b> ${now.snow > 0 ? 'snow' : 'rain'}</span>`;
  const W = warnings(), LV = { hi: ['Warning', '#FF8A7A'], mid: ['Watch', '#FFB547'], lo: ['Advisory', '#C6D4E2'] }, wi = { 'Thunderstorm expected': 'thunder', 'Heavy snow': 'snow', 'Fog expected': 'fog', 'Heavy rain expected': 'rain', 'Freezing rain expected': 'sleet' };
  const al = $('hxWarn');
  if (W.length) { const w = W[0], lv = LV[w.lvl]; al.className = 'fl-al'; al.style.setProperty('--ac', lv[1]);
    al.innerHTML = `<span class="fl-ai">${wi[w.text] ? ico(wi[w.text]) : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17v.01"/></svg>'}</span><div><b>${H.esc(w.text)}</b><em>${H.esc(w.when)}</em><span>${H.esc(w.adv)}</span>${W.length > 1 ? `<small>Also: ${W.slice(1).map(x => H.esc(x.text) + ' (' + H.esc(x.when.toLowerCase()) + ')').join(', ')}</small>` : ''}</div><i>${w.tag || lv[0]}</i>`; }
  else { al.className = 'fl-al ok'; al.style.setProperty('--ac', '#7DE3A8'); al.innerHTML = `<span class="fl-ai"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span><div><b>No warnings</b><span>Nothing severe in the next 48 hours.</span></div>`; }
  const bd = $('flDot'); bd.hidden = !W.length; if (W.length) card.style.setProperty('--ac', LV[W[0].lvl][1]);
  // hourly: 8 aligned columns, curve underneath
  const hs = hrs.slice(0, 8), v = hs.map(h => h.temp), mn = Math.min(...v), mx = Math.max(...v), VW = 328, cw = (VW - 8) / 8, cx = i => 4 + cw * i + cw / 2, py = x => 112 - (x - mn) / (mx - mn || 1) * 34, pts = v.map((x, i) => [cx(i), py(x)]);
  let dp = `M${pts[0][0]},${pts[0][1]}`; for (let i = 1; i < pts.length; i++) { const [a1, b1] = pts[i - 1], [c1, e1] = pts[i], m = (a1 + c1) / 2; dp += ` C${m},${b1} ${m},${e1} ${c1},${e1}`; }
  const hl = t => new Date(t).toLocaleTimeString(undefined, { hour: 'numeric' }).replace(/\s?([AP])M/i, (m, x) => x.toLowerCase());
  $('hxHrs').innerHTML = `<div class="fl-hc">${hs.map((h, i) => `<div class="${i ? '' : 'cur'}"><span>${i ? hl(h.t) : 'Now'}</span>${ico(kindOf(h.code, isNight(h.t)))}<b>${deg(h.temp)}</b></div>`).join('')}</div>
  <svg viewBox="0 0 ${VW} 122" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="flGa" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${PAL[0]}" stop-opacity=".3"/><stop offset="1" stop-color="${PAL[0]}" stop-opacity="0"/></linearGradient><linearGradient id="flGl" x1="0" x2="1"><stop offset="0" stop-color="${PAL[0]}"/><stop offset="1" stop-color="${PAL[1]}"/></linearGradient></defs>
  ${pts.map(p => `<line x1="${p[0]}" x2="${p[0]}" y1="66" y2="${p[1] - 5}" stroke="rgba(255,255,255,.14)" stroke-dasharray="2 3"/>`).join('')}
  <path d="${dp} L${pts[pts.length - 1][0]},122 L${pts[0][0]},122Z" fill="url(#flGa)"/><path d="${dp}" fill="none" stroke="url(#flGl)" stroke-width="2.2" stroke-linecap="round"/>
  ${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i ? 2.6 : 4.2}" fill="${i ? 'rgb(var(--tint))' : '#fff'}" stroke="#fff" stroke-width="1.6"/>`).join('')}</svg>`;
  const days = H.WX.days || [];
  $('hxDays').innerHTML = days.slice(0, 7).map((d, i) => `<div class="${i ? '' : 'cur'}"><span>${i ? new Date(d.t).toLocaleDateString(undefined, { weekday: 'short' }) : 'Today'}</span>${ico(kindOf(d.code, false))}<b>${deg(d.max)}</b><small>${deg(d.min)}</small></div>`).join('');
  // details
  const tm = t => t ? new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }).toLowerCase() : '—';
  const vis = now.vis == null ? '—' : H.T(32).endsWith('F') ? (now.vis / 1609).toFixed(now.vis < 1609 ? 1 : 0) + ' mi' : now.vis >= 1000 ? Math.round(now.vis / 1000) + ' km' : Math.round(now.vis) + ' m';
  const uv = now.uv == null ? null : Math.round(now.uv), uvt = uv == null ? '—' : uv + ' · ' + (uv <= 2 ? 'low' : uv <= 5 ? 'moderate' : uv <= 7 ? 'high' : 'very high');
  const dt = [['Humidity', now.hum != null ? Math.round(now.hum) + '%' : '—'], ['Visibility', vis], ['Sunrise', tm(d0 && d0.rise)], ['Sunset', tm(d0 && d0.set)], ['UV index', uvt], ['Dew point', now.dew != null ? deg(now.dew) : '—'], ['Pressure', now.pres != null ? Math.round(now.pres) + ' hPa' : '—'], [d0 && d0.snow > 0 ? 'Snow today' : 'Gusts', d0 && d0.snow > 0 ? H.SN(d0.snow) : H.W(now.gust || 0)]];
  $('flDt').innerHTML = dt.map(x => `<div><dt>${x[0]}</dt><dd>${x[1]}</dd></div>`).join('');
  $('flSrc').textContent = H.WX.live ? 'Open-Meteo forecast · updated ' + new Date(H.WX.fetchedAt || Date.now()).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : 'Sample data · set your area for the live forecast';
  // collapsed bar
  $('flBt').textContent = deg(now.temp); $('flBc').textContent = `${cond} · ${a.name.split(',')[0]}`;
  $('flBs').textContent = `Feels like ${deg(wc)} · ${pop}% ${now.snow > 0 ? 'snow' : 'rain'}${W.length ? ' · ' + W[0].text : ''}`;
  FLFX.set(mode, H.WX.live ? wxI(now) : 1);
  paintUnit();
  const sw = { live: H.WX.live, code: now.code == null ? (now.snow > 0 ? 73 : 3) : now.code, cloud: now.cloud == null ? 90 : now.cloud, wind: now.wind * 1.609, tempC: (now.temp - 32) * 5 / 9, snowRate: (now.snow || 0) * 2.54, rainRate: (now.prec || 0) * 25.4, elev: H.WX.elev != null ? H.WX.elev : null, snowDepth: now.sdep != null ? now.sdep : null };
  if (window.HearthScene) window.HearthScene.setWeather(sw); else window.addEventListener('load', () => window.HearthScene && renderLive(), { once: true });
}
// ---- Frost Line sky window: same photo as the hero, live effects on top ----
const FLFX = (() => {
  let c, x, W = 0, H2 = 0, k = 'snow', I = 1, parts = [], drops = [], flash = 0, nextFlash = 0, last = 0, fogTex = null, shoot = null, tt = 0, on = true, raf = 0;
  const R = Math.random, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // pre-drawn sprites: no gradients are built per particle per frame
  const spr = (n, f) => { const o = document.createElement('canvas'); o.width = o.height = n; f(o.getContext('2d'), n); return o; };
  const FLAKE = spr(64, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
  const DOT = spr(16, (g, n) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(n / 2, n / 2, n / 2 - .5, 0, 7); g.fill(); });
  const DROP = spr(48, (g, n) => { const r = g.createRadialGradient(n * .4, n * .36, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(.35, 'rgba(200,220,240,.12)'); r.addColorStop(.85, 'rgba(10,20,35,.18)'); r.addColorStop(1, 'rgba(255,255,255,.25)'); g.fillStyle = r; g.beginPath(); g.ellipse(n / 2, n / 2, n * .45, n / 2, 0, 0, 7); g.fill(); });
  let GLARE = null;
  const glare = () => GLARE || (GLARE = spr(512, (g, n) => { const c0 = n / 2, r = g.createRadialGradient(c0, c0, 0, c0, c0, c0); r.addColorStop(0, 'rgba(255,244,214,.7)'); r.addColorStop(.08, 'rgba(255,226,160,.42)'); r.addColorStop(.3, 'rgba(255,200,120,.1)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n);
    g.translate(c0, c0); for (let i = 0; i < 10; i++) { g.rotate(Math.PI / 5); const gg = g.createLinearGradient(0, 0, c0 * .8, 0); gg.addColorStop(0, 'rgba(255,240,200,.11)'); gg.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = gg; g.beginPath(); g.moveTo(0, 0); g.lineTo(c0 * .8, -6 - i % 3 * 4); g.lineTo(c0 * .8, 6 + i % 3 * 4); g.fill(); } }));
  function size() { if (!c) return; const d = Math.min(1.5, devicePixelRatio || 1); W = c.clientWidth; H2 = c.clientHeight; c.width = W * d; c.height = H2 * d; x.setTransform(d, 0, 0, d, 0, 0); }
  function makeFog() { const o = document.createElement('canvas'); o.width = 900; o.height = 200; const g = o.getContext('2d');
    const blob = (px, py, r) => { const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, 'rgba(235,240,245,.16)'); gr.addColorStop(1, 'rgba(235,240,245,0)'); g.fillStyle = gr; g.fillRect(px - r, py - r, r * 2, r * 2); };
    for (let i = 0; i < 140; i++) { const px = R() * 900, py = 60 + R() * 140, r = 30 + R() * 70; blob(px, py, r); if (px < r) blob(px + 900, py, r); if (px > 900 - r) blob(px - 900, py, r); } return o; }
  const newDrop = any => ({ x: R() * W, y: any ? R() * H2 * .8 : -10, r: 2 + R() * 4.5, v: 3 + R() * 10, hold: R() * 2 });
  function seed() { parts = []; drops = []; flash = 0; shoot = null; if (!W) return;
    if (k === 'rain' || k === 'storm') { for (let i = 0; i < Math.round((k === 'storm' ? 230 : 170) * Math.min(1.8, Math.max(.4, I))); i++) parts.push({ x: R() * W * 1.3, y: R() * H2, z: R() }); for (let i = 0; i < 10; i++) drops.push(newDrop(true)); }
    if (k === 'snow') for (let i = 0; i < Math.round(150 * Math.min(1.9, Math.max(.4, I))); i++) parts.push({ x: R() * W, y: R() * H2, z: Math.pow(R(), 1.8), ph: R() * 6.28 });
    if (k === 'night') for (let i = 0; i < 80; i++) parts.push({ x: R() * W, y: R() * H2 * .55, s: R() < .12 ? 1.5 : .5 + R() * .7, ph: R() * 6.28, sp: .6 + R() * 2 });
    if (k === 'clear') for (let i = 0; i < 26; i++) parts.push({ x: R() * W, y: R() * H2, z: R(), ph: R() * 6.28 });
    if ((k === 'fog' || k === 'cloud') && !fogTex) fogTex = makeFog(); nextFlash = performance.now() + 1500; }
  function frame(now) { raf = 0; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; tt += dt; x.clearRect(0, 0, W, H2);
    if (k === 'rain' || k === 'storm') { const ang = k === 'storm' ? .32 : .2; x.lineCap = 'round';
      for (const p of parts) { const sp = (520 + p.z * 900) * (k === 'storm' ? 1.25 : 1) * (.75 + .35 * I), len = (8 + p.z * 26) * (.8 + .25 * I); p.y += sp * dt; p.x -= sp * ang * dt; if (p.y > H2 + 30) { p.y = -30 - R() * 40; p.x = R() * W * 1.3; }
        x.strokeStyle = `rgba(225,238,252,${.14 + p.z * .5})`; x.lineWidth = .6 + p.z * 1.2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x + len * ang, p.y - len); x.stroke(); }
      for (const d of drops) { if (d.hold > 0) d.hold -= dt; else { d.y += d.v * dt * 6; d.v = Math.min(40, d.v + dt * 8); } if (d.y > H2 + 10) Object.assign(d, newDrop(false), { hold: R() * 3 });
        x.drawImage(DROP, d.x - d.r, d.y - d.r, d.r * 2, d.r * 2); }
      if (k === 'storm') { if (now > nextFlash) { flash = 1; nextFlash = now + 2500 + R() * 4500; }
        if (flash > 0) { const f = flash * (.6 + .4 * Math.sin(now / 22)); x.fillStyle = `rgba(225,232,255,${f * .5})`; x.fillRect(0, 0, W, H2); flash -= dt * 2.6; } } }
    if (k === 'snow') for (const p of parts) { const sp = (14 + p.z * 70) * (.5 + .65 * I); p.y += sp * dt; p.ph += dt * (.6 + p.z); p.x += Math.sin(p.ph) * dt * (8 + p.z * 18) - dt * 10 * p.z * (.6 + .8 * I); if (p.y > H2 + 10) { p.y = -10; p.x = R() * W; } if (p.x < -10) p.x = W + 10;
      const r = .6 + p.z * 3.4; if (p.z > .78) { const R2 = r * 2.2; x.globalAlpha = 1; x.drawImage(FLAKE, p.x - R2, p.y - R2, R2 * 2, R2 * 2); }
      else { x.globalAlpha = .35 + p.z * .6; x.drawImage(DOT, p.x - r, p.y - r, r * 2, r * 2); } }
    x.globalAlpha = 1;
    if (k === 'night') { x.globalCompositeOperation = 'screen';
      for (const s of parts) { const a = .35 + .65 * Math.abs(Math.sin(s.ph + tt * s.sp)); x.fillStyle = `rgba(230,236,255,${a * .85})`; x.beginPath(); x.arc(s.x, s.y, s.s, 0, 7); x.fill(); }
      if (!shoot && R() < dt * .1) shoot = { x: W * (.2 + R() * .5), y: H2 * .08, l: 0 };
      if (shoot) { shoot.l += dt * 1.6; const L = Math.min(1, shoot.l), ex = shoot.x + shoot.l * 180, ey = shoot.y + shoot.l * 60, g2 = x.createLinearGradient(ex - 60 * L, ey - 20 * L, ex, ey); g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(1, `rgba(255,255,255,${.9 * (1 - Math.max(0, shoot.l - .6) * 2.5)})`); x.strokeStyle = g2; x.lineWidth = 1.2; x.beginPath(); x.moveTo(ex - 60 * L, ey - 20 * L); x.lineTo(ex, ey); x.stroke(); if (shoot.l > 1) shoot = null; }
      x.globalCompositeOperation = 'source-over'; }
    if (k === 'clear') { const sx = W * .84, sy = H2 * .06, b = .85 + .15 * Math.sin(tt * .8); x.globalCompositeOperation = 'screen';
      const G = glare(), gs = W * 1.5; x.save(); x.globalAlpha = b; x.translate(sx, sy); x.rotate(tt * .03); x.drawImage(G, -gs / 2, -gs / 2, gs, gs); x.restore(); x.globalAlpha = 1;
      for (const [f, r, col] of [[.35, 14, 'rgba(140,220,255,.10)'], [.55, 8, 'rgba(255,200,140,.12)'], [.75, 22, 'rgba(180,255,220,.06)'], [1.15, 30, 'rgba(255,220,160,.07)']]) { const px = sx + (W * .45 - sx) * f * 1.4, py = sy + (H2 * .7 - sy) * f * 1.4; x.fillStyle = col; x.beginPath(); for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283; x.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r); } x.fill(); }
      for (const p of parts) { p.ph += dt * .5; p.x += Math.sin(p.ph) * dt * 6 - dt * 4; p.y += dt * (4 + p.z * 6); if (p.y > H2) p.y = 0; if (p.x < 0) p.x = W; const tw = .5 + .5 * Math.sin(p.ph * 3); x.fillStyle = `rgba(255,250,235,${.25 + tw * .55 * p.z})`; x.beginPath(); x.arc(p.x, p.y, .6 + p.z * 1.2, 0, 7); x.fill(); }
      x.globalCompositeOperation = 'source-over'; }
    if ((k === 'fog' || k === 'cloud') && fogTex) for (const [sc, sp, al] of (k === 'fog' ? [[.55, 9, 1], [.8, 16, .9], [1.1, 26, .7]] : [[.5, 6, .45]])) { const w = 900 * sc * (H2 / 200), h = H2 * 1.1, off = -(tt * sp) % w; x.globalAlpha = al; for (let q = off; q < W; q += w) x.drawImage(fogTex, q, H2 - h, w, h); x.globalAlpha = 1; }
    if (on && !reduce) raf = requestAnimationFrame(frame); }
  function run() { if (!raf && c && on) raf = requestAnimationFrame(frame); }
  function init() { c = $('flFx'); if (!c) return; x = c.getContext('2d'); size(); seed();
    new ResizeObserver(() => { const w = W; size(); if (Math.abs(w - W) > 4 || !parts.length) seed(); }).observe(c);
    const card = $('flCard'), vis = { s: true, d: !document.hidden };
    const upd = () => { on = vis.s && vis.d && !card.classList.contains('fl-min'); if (on) run(); };
    new IntersectionObserver(es => { vis.s = es[0].isIntersecting; upd(); }).observe(card);
    document.addEventListener('visibilitychange', () => { vis.d = !document.hidden; upd(); }); FLFX.upd = upd; run(); }
  return { init, set(n, i = 1) { if (n === k && Math.abs(i - I) < .05 && parts.length) return; k = n; I = i; seed(); run(); }, upd() {} };
})();
// the card's window shows the hero's own photo, and its glass takes the photo's colour
function flPhoto(p) { if (!p) return; const ph = $('flPh'), bp = $('flBp'); if (!ph) return;
  const css = `url(${p.src})`; bp.style.backgroundImage = css; ph.style.backgroundImage = css; ph.style.transform = p.flip ? 'scaleX(-1)' : ''; ph.style.backgroundPosition = `center ${Math.round((p.focus || .55) * 100 - 25)}%`;
  hxPalette(p.src); }
window.addEventListener('hearth:photo', e => flPhoto(e.detail));
// ---- colours from the photo itself ----
// glass tint: the photo's own average hue, pushed dark so white text always reads (>= 7:1).
// accents: the photo's strongest hues, lifted to a light, saturated tone so they read on that dark glass.
// a mostly grey photo falls back to the weather's own colour, so nothing turns muddy.
const WXACC = { snow: [200, 85], rain: [205, 80], thunder: [265, 75], fog: [205, 25], cloud: [210, 45], sun: [40, 90], night: [230, 70] };
function hsl2rgb(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return [f(0), f(8), f(4)].map(v => Math.round(v * 255)); }
function rgb2hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; } return [h, s * 100, l * 100]; }
const palCache = {};
function hxPalette(src) {
  const apply = P => { const R = document.documentElement.style; R.setProperty('--hx-tint', P.tint); R.setProperty('--hx-a1', P.a[0]); R.setProperty('--hx-a2', P.a[1]); R.setProperty('--hx-a3', P.a[2]); R.setProperty('--hx-scrim', P.scrim); R.setProperty('--hx-scrim2', P.scrim2);
    const card = $('flCard'); if (card) card.style.setProperty('--tint', P.tint); };
  const key = src + '|' + (document.body.dataset.wx || ''); if (palCache[key]) return apply(palCache[key]);
  const im = new Image(); im.onload = () => { try {
    const N = 32, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data;
    let r = 0, gg = 0, b = 0, Lbl = 0, nbl = 0, Ltop = 0, ntop = 0; const bins = new Array(24).fill(0), sat = new Array(24).fill(0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4, R = d[i], G = d[i + 1], B = d[i + 2]; r += R; gg += G; b += B; const L = (.2126 * R + .7152 * G + .0722 * B) / 255;
      if (x < N * .5 && y > N * .45) { Lbl += L; nbl++; } if (y < N * .16) { Ltop += L; ntop++; }
      const [h, s, l] = rgb2hsl(R, G, B); if (s > 18 && l > 12 && l < 92) { const w = (s / 100) * (1 - Math.abs(l - 55) / 60); const k = Math.floor(h / 15) % 24; bins[k] += w; sat[k] += s * w; } }
    const n = N * N; r /= n; gg /= n; b /= n;
    const [th, ts] = rgb2hsl(r, gg, b), tint = hsl2rgb(th, Math.min(32, ts * .9 + 6), 13).join(',');
    const order = bins.map((v, k) => [v, k]).sort((A, B) => B[0] - A[0]), total = bins.reduce((A, v) => A + v, 0);
    const wx = WXACC[document.body.dataset.wx] || WXACC.cloud, light = (h, s) => `hsl(${Math.round(h)} ${Math.round(Math.max(45, Math.min(85, s)))}% 80%)`;
    const picks = []; for (const [v, k] of order) { if (v < total * .08 || picks.length >= 2) break; const h = k * 15 + 7.5; if (picks.every(p => Math.min(Math.abs(p - h), 360 - Math.abs(p - h)) > 30)) picks.push(h); }
    const colorful = total > n * .025;
    const a1 = colorful && picks[0] != null ? light(picks[0], sat[order[0][1]] / (bins[order[0][1]] || 1) + 15) : light(wx[0], wx[1]);
    const a2 = a1 === light(wx[0], wx[1]) ? `hsl(${Math.round((wx[0] + 22) % 360)} ${Math.max(40, wx[1] - 15)}% 86%)` : light(wx[0], wx[1]);
    const a3 = colorful && picks[1] != null ? light(picks[1], 70) : light((wx[0] + 40) % 360, Math.max(40, wx[1] - 10));
    const lb = nbl ? Lbl / nbl : .5, lt = ntop ? Ltop / ntop : .5;
    const P = { tint, a: [a1, a2, a3], scrim: Math.max(.5, Math.min(.9, .38 + lb * .8)).toFixed(2), scrim2: Math.max(.2, Math.min(.6, .12 + lt * .55)).toFixed(2) };
    palCache[key] = P; apply(P); } catch (e) {} }; im.src = src; }
new MutationObserver(() => { const p = window.HearthScene && window.HearthScene.photo && window.HearthScene.photo(); if (p) hxPalette(p.src); }).observe(document.body, { attributes: true, attributeFilter: ['data-wx'] });
function bindFlCard() {
  const card = $('flCard'); if (!card) return; const tg = $('flTg'), scr = $('flScr');
  const setMin = m => { card.classList.toggle('fl-min', m); tg.setAttribute('aria-expanded', String(!m)); tg.setAttribute('aria-label', m ? 'Expand weather panel' : 'Collapse weather panel'); tg.title = m ? 'Expand' : 'Collapse'; try { localStorage.setItem('hearth.flMin', m ? '1' : '0'); } catch (e) {} FLFX.upd(); };
  tg.onclick = () => setMin(!card.classList.contains('fl-min'));
  const bar = $('flBar'); bar.onclick = () => setMin(false); bar.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMin(false); } };
  scr.addEventListener('scroll', () => { const p = Math.min(1, scr.scrollTop / 108); card.style.setProperty('--p', p.toFixed(3)); card.classList.toggle('fl-scrolled', scr.scrollTop > 8); }, { passive: true });
  let m = false; try { m = localStorage.getItem('hearth.flMin') === '1'; } catch (e) {} setMin(m);
  FLFX.init(); if (window.HearthScene && window.HearthScene.photo) flPhoto(window.HearthScene.photo());
}
let prevTab = 'me';
function renderPreview() {
  if (!$('prevBody') || $('preview').hidden) return;
  const d = H.previewData(), body = $('prevBody'), HS = H.HS;
  const realSpots = prevTab === 'me' && H.WX.live ? [...(H.WX.places || []), ...(H.WX.hospitals || []).map(h => ({ ...h, kind: 'Hospital' }))].map(p => ({ ...p, km: HS.km(H.area(), p) })).sort((a, b) => a.km - b.km).slice(0, 3) : [];
  const ownSh = d.shelters.some(s => s.open) && !d.sample;
  $('prevNote').textContent = prevTab === 'me' ? (!H.WX.live ? 'Set your area at the top to see your live forecast and nearby places.' : ownSh ? 'Live forecast, and warming centres your community has listed.' : realSpots.length ? 'Live forecast from Open-Meteo. Nearby places from OpenStreetMap: check a place is open as a warming centre before you go.' : H.WX.hospLoaded ? (H.WX.osmFail ? 'Live forecast from Open-Meteo. OpenStreetMap could not be reached just now; nearby places will load on the next try.' : 'Live forecast from Open-Meteo. OpenStreetMap has no public buildings listed near you.') : 'Live forecast from Open-Meteo. Finding nearby places on OpenStreetMap…') : (d.sample || (prevTab === 'com' ? !d.households.length : !d.incidents.some(i => i.status !== 'resolved'))) ? 'Nothing is shown until real data exists: household and incident records are private and appear here once your community adds them in the app.' : 'Live data from your Hearth community.';
  const titles = { me: 'hearth · individual · home', com: 'hearth · community · overview', ops: 'hearth · rescue · operations' };
  $('prevTitle').textContent = titles[prevTab]; $('prevOpen').href = '#' + prevTab;
  let html = '';
  if (prevTab === 'me') {
    const r = H.risk(), now = H.WX.hours[0], wc = HS.windChill(now.temp, now.wind), C = ['#5BB98C', '#D9B44A', '#E8833A', '#E5484D'][r.level];
    const sh = d.shelters.filter(s => s.open).map(s => ({ ...s, km: HS.km(H.area(), s) })).sort((a, b) => a.km - b.km).slice(0, 3);
    html = `<div class="pv"><div class="pv-risk"><div style="border-left:3px solid ${C}"><span class="label">${H.esc(H.area().name)} · next 24 h</span><div class="lv">${r.name}</div><p class="small mute" style="margin:10px 0 0">${H.esc(r.reasons.slice(0, 2).join(' · '))}</p></div>
      <div class="pv-row" style="grid-template-columns:1fr 1fr;border:0;border-radius:0"><div><b>${H.T(now.temp)}</b><span>Air now</span></div><div><b>${H.T(wc)}</b><span>Feels like</span></div><div><b>${H.W(now.wind)}</b><span>Wind</span></div><div><b>${H.SN(r.snow24)}</b><span>Snow 24 h</span></div></div></div>
      <div class="pv-risk" style="grid-template-columns:minmax(0,260px) minmax(0,1fr)"><div class="pv-sos">SOS</div><div class="pv-list" style="border:0;border-radius:0">${(!ownSh && realSpots.length ? realSpots.map(p => `<div style="--c:${p.kind === 'Hospital' ? '#E5484D' : '#5BB98C'}"><i></i><span>${H.esc(p.name)}<br><span class="tiny mute">${H.esc(p.kind)}</span></span><em style="font-size:14px;color:var(--mute-2)">${H.KM(p.km)}</em></div>`) : ownSh ? sh.map(s => `<div style="--c:#5BB98C"><i></i><span>${H.esc(s.name)}<br><span class="tiny mute">${Math.max(0, s.capacity - s.occupancy)} spaces free</span></span><em style="font-size:14px;color:var(--mute-2)">${H.KM(s.km)}</em></div>`) : []).join('') || `<div><span class="mute">${!H.WX.live ? 'Set your area to find nearby places' : H.WX.hospLoaded ? (H.WX.osmFail ? 'Nearby places could not load just now' : 'No public buildings listed nearby') : 'Finding nearby places…'}</span></div>`}</div></div></div>`;
  } else if (d.sample || (prevTab === 'com' ? !d.households.length : !d.incidents.some(i => i.status !== 'resolved'))) {
    const com = prevTab === 'com';
    html = `<div class="pv"><div class="pv-empty"><b>${com ? 'No households yet' : 'No open incidents'}</b><p class="small mute">${com ? 'When neighbours register their homes, you see who is safe, who needs help, and whose house gets cold first.' : 'SOS calls and requests from your area land here, ranked by how urgent they are.'}</p><a class="frame-open" href="#${prevTab}">${com ? 'Open the community view →' : 'Open the rescue view →'}</a></div></div>`;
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
let svBuilt = null;
function storyAt(hour) {
  const series = H.HS.coolHome(68, H.HS.homeTau('average', 'house'), Array(14).fill(0));
  const i = Math.floor(hour), f = hour - i, t = series[i] + (series[Math.min(i + 1, 13)] - series[i]) * f;
  const X = h => 56 + h / 12 * 440, Y = v => 22 + (72 - v) / (72 - 28) * 238, svg = $('svChart');
  if (svg && svBuilt !== H.T(50)) { svBuilt = H.T(50);
    const pts = series.slice(0, 13).map((v, k) => [X(k), Y(v)]); let d = `M${pts[0][0]},${pts[0][1]}`; for (let k = 1; k < pts.length; k++) { const [a1, b1] = pts[k - 1], [c1, e1] = pts[k], m = (a1 + c1) / 2; d += ` C${m},${b1} ${m},${e1} ${c1},${e1}`; }
    const cross = series.findIndex(v => v < 50), band = (y0, y1, c, lab) => `<rect x="56" y="${Y(y0)}" width="440" height="${Y(y1) - Y(y0)}" fill="${c}" opacity=".13"/><text x="490" y="${Y(y0) + 14}" text-anchor="end" class="sv-zl" fill="${c}">${lab}</text>`;
    svg.innerHTML = `<defs><clipPath id="svClip"><rect id="svClipR" x="0" y="0" width="56" height="300"/></clipPath><linearGradient id="svLine" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5BB98C"/><stop offset=".45" stop-color="#E8A23A"/><stop offset="1" stop-color="#E5484D"/></linearGradient></defs>
      ${band(72, 60, '#5BB98C', 'Comfortable')}${band(60, 50, '#E8A23A', 'Cold')}${band(50, 28, '#E5484D', 'Danger')}
      ${[70, 60, 50, 40, 30].map(v => `<line x1="56" x2="496" y1="${Y(v)}" y2="${Y(v)}" class="sv-grid"/><text x="48" y="${Y(v) + 4}" text-anchor="end" class="sv-ax">${H.T(v).replace(/[FC]$/, '')}</text>`).join('')}
      ${[0, 2, 4, 6, 8, 10, 12].map(k => `<text x="${X(k)}" y="294" text-anchor="middle" class="sv-ax">${k}h</text>`).join('')}
      <path d="${d}" class="sv-ghost"/>
      <g clip-path="url(#svClip)"><path d="${d} L${X(12)},260 L${X(0)},260Z" fill="url(#svLine)" opacity=".16"/><path d="${d}" fill="none" stroke="url(#svLine)" stroke-width="3.2" stroke-linecap="round"/></g>
      ${cross > 0 ? `<g class="sv-mark"><line x1="${X(cross - .3)}" x2="${X(cross - .3)}" y1="${Y(50)}" y2="268" stroke-dasharray="3 4"/><text x="${X(cross - .3) + 6}" y="262" class="sv-ml">below ${H.T(50)} ≈ hour ${cross}</text></g>` : ''}
      <line id="svNowL" class="sv-nowl" y1="22" y2="260"/><circle id="svDot" r="7" class="sv-dot"/>`; }
  if (svg) { const x = X(Math.min(12, hour)), y = Y(t); $('svClipR').setAttribute('width', x); const L = $('svNowL'); L.setAttribute('x1', x); L.setAttribute('x2', x); const D = $('svDot'); D.setAttribute('cx', x); D.setAttribute('cy', y);
    const z = t >= 60 ? ['Comfortable', '#5BB98C'] : t >= 50 ? ['Cold', '#E8A23A'] : ['Danger', '#E5484D']; D.style.fill = z[1];
    const chip = $('svChip'); chip.textContent = z[0]; chip.style.setProperty('--c', z[1]); }
  $('storyT').textContent = H.T(t); $('storyH').textContent = 'Hour ' + hour.toFixed(0); if ($('svOut')) $('svOut').textContent = H.T(0);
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
  paintUnit(); clock(); setInterval(clock, 15000); bindFlCard(); bindTz();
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
