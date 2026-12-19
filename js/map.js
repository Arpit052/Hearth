/* Hearth map engine (MapLibre GL).
   Custom cartography drawn from OpenFreeMap vector tiles (OpenStreetMap data), real terrain
   from AWS Terrain Tiles (Mapzen terrarium DEM), optional Esri World Imagery for satellite.
   If the basemap can't load (offline), the data layers still render on a plain ground and a
   status chip says so: the map never pretends. */
(function () {
  'use strict';
  const OFM = 'https://tiles.openfreemap.org/planet';
  const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
  const DEM = ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'];
  const SAT = ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'];
  const F = { r: ['Noto Sans Regular'], b: ['Noto Sans Bold'], i: ['Noto Sans Italic'] };

  const PAL = {
    terrain: { bg: '#F6F4F0', land: '#F6F4F0', wood: '#D6EBCB', grass: '#E2EFD9', park: '#CBE7BC', resid: '#F1EFEA', water: '#9CD0F5', waterLine: '#86C2EE', bld: '#E8E5E0', bld3: '#E1DDD6', road: '#FFFFFF', roadMaj: '#FFFFFF', roadCase: '#E0DCD5', motor: '#FCD46A', motorCase: '#EBB94C', rail: '#CFCAC2', bnd: '#B9AFC6', label: '#2D3135', labelSub: '#70767C', halo: '#FFFFFF', water_l: '#2F78B5', shadow: '#9A9488', hilite: '#FFFFFF', shade: 0 },
    night: { bg: '#26282D', land: '#26282D', wood: '#283329', grass: '#2A322B', park: '#2B3A2E', resid: '#2A2C31', water: '#1D3E5C', waterLine: '#2A5478', bld: '#33363C', bld3: '#3A3E45', road: '#4A4E56', roadMaj: '#5A5F68', roadCase: '#1E2024', motor: '#A9823F', motorCase: '#3A2E1A', rail: '#3E424A', bnd: '#6A6E86', label: '#F2F2F3', labelSub: '#A8ADB4', halo: '#1E2024', water_l: '#8EC2EA', shadow: '#000000', hilite: '#7E8C99', shade: 0 },
    satellite: { label: '#FFFFFF', labelSub: '#E5ECEF', halo: '#111820', water_l: '#D8E7EE', road: 'rgba(255,255,255,.55)', roadMaj: 'rgba(255,255,255,.75)', motor: 'rgba(242,221,184,.9)', shade: .18, shadow: '#000', hilite: '#fff' }
  };

  function style(theme) {
    const p = PAL[theme], sat = theme === 'satellite';
    const src = {
      ofm: { type: 'vector', url: OFM, attribution: '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' },
      hs: { type: 'raster-dem', tiles: DEM, encoding: 'terrarium', tileSize: 256, maxzoom: 14, attribution: 'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a>' },
      dem: { type: 'raster-dem', tiles: DEM, encoding: 'terrarium', tileSize: 256, maxzoom: 14 }
    };
    if (sat) src.sat = { type: 'raster', tiles: SAT, tileSize: 256, maxzoom: 17, attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' };
    const w = (a, b) => ['interpolate', ['exponential', 1.5], ['zoom'], 8, a, 18, b];
    const cls = (...c) => ['match', ['get', 'class'], c, true, false];
    const L = [{ id: 'bg', type: 'background', paint: { 'background-color': sat ? '#1b2228' : p.bg } }];
    if (sat) L.push({ id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': 0.05, 'raster-contrast': 0.08, 'raster-brightness-max': 1, 'raster-fade-duration': 150 } },
      { id: 'sat-bld', type: 'line', source: 'ofm', 'source-layer': 'building', minzoom: 16, paint: { 'line-color': 'rgba(255,255,255,.55)', 'line-width': 0.8 } });
    else L.push(
      { id: 'landcover-wood', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: cls('wood', 'forest'), paint: { 'fill-color': p.wood, 'fill-opacity': .55 } },
      { id: 'landcover-grass', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: cls('grass', 'farmland', 'wetland'), paint: { 'fill-color': p.grass, 'fill-opacity': .6 } },
      { id: 'landcover-ice', type: 'fill', source: 'ofm', 'source-layer': 'landcover', filter: cls('ice', 'glacier'), paint: { 'fill-color': '#F7F8F6', 'fill-opacity': .8 } },
      { id: 'landuse-res', type: 'fill', source: 'ofm', 'source-layer': 'landuse', filter: cls('residential', 'suburb', 'neighbourhood'), paint: { 'fill-color': p.resid, 'fill-opacity': .7 } },
      { id: 'park', type: 'fill', source: 'ofm', 'source-layer': 'park', paint: { 'fill-color': p.park, 'fill-opacity': .7 } });
    if (sat) L.push({ id: 'hillshade', type: 'hillshade', source: 'hs', paint: { 'hillshade-exaggeration': p.shade, 'hillshade-shadow-color': p.shadow, 'hillshade-highlight-color': p.hilite, 'hillshade-accent-color': p.shadow, 'hillshade-illumination-direction': 315 } });
    if (!sat) L.push(
      { id: 'water', type: 'fill', source: 'ofm', 'source-layer': 'water', paint: { 'fill-color': p.water } },
      { id: 'waterway', type: 'line', source: 'ofm', 'source-layer': 'waterway', paint: { 'line-color': p.waterLine, 'line-width': w(0.6, 4) } },
      { id: 'building', type: 'fill', source: 'ofm', 'source-layer': 'building', minzoom: 13, maxzoom: 15, paint: { 'fill-color': p.bld, 'fill-opacity': .9 } },
      { id: 'building-3d', type: 'fill-extrusion', source: 'ofm', 'source-layer': 'building', minzoom: 15, paint: { 'fill-extrusion-color': p.bld3, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': .85 } },
      { id: 'boundary', type: 'line', source: 'ofm', 'source-layer': 'boundary', filter: ['<=', ['get', 'admin_level'], 4], paint: { 'line-color': p.bnd, 'line-width': 1, 'line-dasharray': [3, 2] } });
    const roadsOf = (id, f, color, wa, wb, extra = {}) => ({ id, type: 'line', source: 'ofm', 'source-layer': 'transportation', filter: f, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: Object.assign({ 'line-color': color, 'line-width': w(wa, wb) }, extra) });
    const minor = cls('minor', 'service', 'track'), major = cls('primary', 'secondary', 'tertiary', 'trunk'), motor = cls('motorway');
    if (!sat) L.push(roadsOf('road-minor-case', minor, p.roadCase, 0.8, 13), roadsOf('road-major-case', major, p.roadCase, 1.6, 22), roadsOf('road-motor-case', motor, p.motorCase, 2, 26));
    L.push(roadsOf('road-minor', minor, p.road, 0.4, 10, { 'line-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0, 12, 1] }), roadsOf('road-major', major, p.roadMaj, 1, 18), roadsOf('road-motor', motor, p.motor, 1.3, 22));
    if (!sat) L.push(roadsOf('rail', cls('rail', 'transit'), p.rail, 0.6, 2, { 'line-dasharray': [2, 2] }));
    const halo = { 'text-color': p.label, 'text-halo-color': p.halo, 'text-halo-width': 1.4, 'text-halo-blur': .5 };
    L.push(
      { id: 'water-name', type: 'symbol', source: 'ofm', 'source-layer': 'water_name', layout: { 'text-field': ['get', 'name'], 'text-font': F.i, 'text-size': 12, 'text-letter-spacing': .08 }, paint: Object.assign({}, halo, { 'text-color': p.water_l }) },
      { id: 'road-name', type: 'symbol', source: 'ofm', 'source-layer': 'transportation_name', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': F.r, 'text-size': 11 }, paint: Object.assign({}, halo, { 'text-color': p.labelSub }) },
      { id: 'peak', type: 'symbol', source: 'ofm', 'source-layer': 'mountain_peak', minzoom: 10, layout: { 'text-field': ['concat', '▲ ', ['get', 'name'], '\n', ['to-string', ['get', 'ele']], ' m'], 'text-font': F.r, 'text-size': 10.5, 'text-anchor': 'top' }, paint: Object.assign({}, halo, { 'text-color': p.labelSub }) },
      { id: 'place-minor', type: 'symbol', source: 'ofm', 'source-layer': 'place', filter: cls('village', 'hamlet', 'suburb', 'neighbourhood', 'quarter'), minzoom: 11, layout: { 'text-field': ['get', 'name'], 'text-font': F.r, 'text-size': 12.5, 'text-transform': 'none', 'text-letter-spacing': .01 }, paint: Object.assign({}, halo, { 'text-color': p.labelSub }) },
      { id: 'place-town', type: 'symbol', source: 'ofm', 'source-layer': 'place', filter: cls('town'), layout: { 'text-field': ['get', 'name'], 'text-font': F.b, 'text-size': 14 }, paint: halo },
      { id: 'place-city', type: 'symbol', source: 'ofm', 'source-layer': 'place', filter: cls('city'), layout: { 'text-field': ['get', 'name'], 'text-font': F.b, 'text-size': ['interpolate', ['linear'], ['zoom'], 6, 13, 12, 20], 'text-letter-spacing': .04 }, paint: halo });
    return { version: 8, glyphs: GLYPHS, sources: src, layers: L };
  }

  /* geo helpers */
  function circle(lat, lon, km, n = 64) { const c = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; c.push([lon + km / (111.32 * Math.cos(lat * Math.PI / 180)) * Math.cos(a), lat + km / 110.574 * Math.sin(a)]); } return c; }
  const fc = feats => ({ type: 'FeatureCollection', features: feats });
  const pt = (lon, lat, props) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: props || {} });

  /* routing (OSRM public demo server, driving). Returns null when unavailable. */
  async function route(from, to) {
    try {
      const u = `https://router.project-osrm.org/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}?overview=full&geometries=geojson`;
      const r = await fetch(u); if (!r.ok) throw 0; const j = await r.json(); if (!j.routes || !j.routes.length) throw 0;
      return { coords: j.routes[0].geometry.coordinates, km: j.routes[0].distance / 1000, min: j.routes[0].duration / 60, source: 'road' };
    } catch (e) { return null; }
  }

  function make(el, opts) {
    opts = opts || {};
    const status = document.createElement('div'); status.className = 'map-status'; status.hidden = true; el.appendChild(status);
    let saved = null; try { saved = localStorage.getItem('hearth.base'); } catch (e) {}
    const inst = { theme: saved || opts.theme || 'terrain', groups: {}, geo: {}, three: opts.three !== false, failed: 0, ready: false, cbs: [] };
    const map = new maplibregl.Map({ container: el, style: style(inst.theme), center: [opts.lon, opts.lat], zoom: opts.zoom || 12, pitch: inst.three ? 40 : 0, bearing: 0, maxPitch: 60, maxZoom: 18.5, attributionControl: { compact: true }, cooperativeGestures: !!opts.cooperative, fadeDuration: 0, pixelRatio: Math.min(devicePixelRatio || 1, 1.5), renderWorldCopies: false, maxTileCacheSize: 120, refreshExpiredTiles: false, crossSourceCollisions: false });
    inst.map = map;
    map.on('error', e => { if (e && e.sourceId) { inst.failed++; if (inst.failed > 3) { status.hidden = false; status.textContent = navigator.onLine ? 'Basemap unavailable right now. Hearth data is still shown.' : 'Offline: basemap unavailable. Hearth data is still shown.'; } } });
    map.on('data', e => { if (e.sourceId === 'ofm' && e.isSourceLoaded && inst.failed < 4) status.hidden = true; });
    function decorate() {
      try { if (inst.three && inst.theme === 'satellite') map.setTerrain({ source: 'dem', exaggeration: 1.1 }); else map.setTerrain(null); } catch (e) {}
      try { map.setSky({ 'sky-color': inst.theme === 'night' ? '#0B1117' : '#DCE6EA', 'horizon-color': inst.theme === 'night' ? '#1A2530' : '#F3F0E9', 'fog-color': inst.theme === 'night' ? '#111820' : '#EDE9E0', 'sky-horizon-blend': .6, 'horizon-fog-blend': .7, 'fog-ground-blend': .25 }); } catch (e) {}
      Object.values(inst.geo).forEach(g => addGeo(g));
    }
    function addGeo(g) {
      if (!map.getSource(g.id)) map.addSource(g.id, { type: 'geojson', data: g.data });
      else map.getSource(g.id).setData(g.data);
      g.layers.forEach(l => { if (!map.getLayer(l.id)) map.addLayer(Object.assign({ source: g.id }, l)); });
    }
    map.on('style.load', () => { decorate(); if (!inst.ready) { inst.ready = true; inst.cbs.splice(0).forEach(f => f()); } });
    inst.onReady = f => inst.ready ? f() : inst.cbs.push(f);
    inst.setTheme = t => { if (t === inst.theme) return; inst.theme = t; inst.failed = 0; map.setStyle(style(t)); };
    inst.set3D = on => { inst.three = on; try { map.setTerrain(on ? { source: 'dem', exaggeration: 1.35 } : null); } catch (e) {} map.easeTo({ pitch: on ? 52 : 0, bearing: on ? -12 : 0, duration: 900 }); };
    /* GeoJSON overlays (heatmap, route, rings…) survive style switches */
    inst.setGeo = (id, data, layers) => { const g = inst.geo[id] = { id, data, layers: layers || (inst.geo[id] && inst.geo[id].layers) || [] }; inst.onReady(() => addGeo(g)); };
    inst.clearGeo = id => { const g = inst.geo[id]; if (!g) return; delete inst.geo[id]; inst.onReady(() => { g.layers.forEach(l => map.getLayer(l.id) && map.removeLayer(l.id)); map.getSource(id) && map.removeSource(id); }); };
    inst.setVisible = (id, on) => { const g = inst.geo[id]; if (g) g.layers.forEach(l => { l.layout = Object.assign({}, l.layout, { visibility: on ? 'visible' : 'none' }); map.getLayer(l.id) && map.setLayoutProperty(l.id, 'visibility', on ? 'visible' : 'none'); }); };
    /* DOM markers by group */
    // markers are reused between renders: only new or changed ones touch the DOM (rebuilding them all made panning stutter)
    inst.setMarkers = (group, items) => {
      const old = inst.mk || (inst.mk = {}), prev = old[group] || new Map(), next = new Map();
      items.forEach(it => {
        const sig = [it.lat.toFixed(6), it.lon.toFixed(6), it.cls, it.html, it.color, it.title, it.popup, it.anchor].join('|');
        let rec = prev.get(sig);
        if (rec) { prev.delete(sig); rec.el._cb = it.onClick ? () => it.onClick(it) : null; next.set(sig, rec); return; }
        const e = document.createElement(it.onClick ? 'button' : 'div');
        e.className = 'mk ' + (it.cls || ''); e.innerHTML = it.html || ''; if (it.color) e.style.setProperty('--c', it.color);
        if (it.title) { e.setAttribute('aria-label', it.title); e.title = it.title; }
        if (it.onClick) { e.type = 'button'; e._cb = () => it.onClick(it); e.addEventListener('click', ev => { ev.stopPropagation(); e._cb && e._cb(); }); }
        const mk = new maplibregl.Marker({ element: e, anchor: it.anchor || 'center' }).setLngLat([it.lon, it.lat]).addTo(map);
        if (it.popup) mk.setPopup(new maplibregl.Popup({ offset: 16, closeButton: false, className: 'hpop' }).setHTML(it.popup));
        next.set(sig, { m: mk, el: e });
      });
      prev.forEach(r => r.m.remove());
      old[group] = next; inst.groups[group] = [...next.values()].map(r => r.m);
      if (inst.hidden && inst.hidden[group]) inst.groups[group].forEach(x => x.getElement().style.display = 'none');
    };
    inst.showGroup = (group, on) => { (inst.hidden || (inst.hidden = {}))[group] = !on; (inst.groups[group] || []).forEach(m => m.getElement().style.display = on ? '' : 'none'); };
    inst.fit = (pts, o) => { if (!pts.length) return; const b = new maplibregl.LngLatBounds(); pts.forEach(p => b.extend([p.lon, p.lat])); map.fitBounds(b, Object.assign({ padding: 80, maxZoom: 14.5, duration: 0, pitch: inst.three ? 40 : 0, bearing: 0 }, o)); };
    inst.fly = (lat, lon, z, o) => map.flyTo(Object.assign({ center: [lon, lat], zoom: z || Math.max(map.getZoom(), 14), speed: 1.2, curve: 1.4, essential: true }, o));
    inst.resize = () => map.resize();
    /* controls: zoom, compass, 3D, locate, basemap */
    inst.controls = (host, o) => {
      o = o || {};
      host.innerHTML = `<div class="mc-stack"><button type="button" class="mc" data-a="in" aria-label="Zoom in">+</button><button type="button" class="mc" data-a="out" aria-label="Zoom out">−</button></div>
        <button type="button" class="mc mc-compass" data-a="north" aria-label="Reset north and tilt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l3.5 9H8.5z" fill="var(--red,#C8463D)"/><path d="M12 21l-3.5-9h7z" fill="currentColor" opacity=".55"/></svg></button>
        <button type="button" class="mc mc-txt" data-a="3d" aria-pressed="${inst.three}" aria-label="Toggle 3D terrain">3D</button>
        ${o.locate ? '<button type="button" class="mc" data-a="loc" aria-label="Go to my area"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.5" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>' : ''}`;
      const cmp = host.querySelector('.mc-compass svg');
      map.on('rotate', () => cmp.style.transform = `rotate(${-map.getBearing()}deg)`); cmp.style.transform = `rotate(${-map.getBearing()}deg)`;
      host.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
        if (a === 'in') map.zoomIn(); else if (a === 'out') map.zoomOut(); else if (a === 'north') map.easeTo({ bearing: 0, pitch: inst.three ? 40 : 0, duration: 700 });
        else if (a === '3d') { inst.set3D(!inst.three); b.setAttribute('aria-pressed', inst.three); } else if (a === 'loc' && o.locate) o.locate(); });
    };
    inst.basemaps = host => {
      const names = [['terrain', 'Map'], ['satellite', 'Satellite'], ['night', 'Dark']];
      host.innerHTML = names.map(([k, l]) => `<button type="button" data-b="${k}" aria-pressed="${inst.theme === k}"><i class="bm bm-${k}"></i>${l}</button>`).join('');
      host.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; inst.setTheme(b.dataset.b); try { localStorage.setItem('hearth.base', b.dataset.b); } catch (er) {} host.querySelectorAll('[data-b]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
    };
    return inst;
  }

  window.HMap = { make, route, circle, fc, pt, style };
})();
