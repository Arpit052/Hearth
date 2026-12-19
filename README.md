# Hearth — No one left in the cold

![Hearth](brand/hearth-logo-horizontal-dark.svg)

Hearth is a winter emergency platform that connects **individuals, communities and rescue teams** in one system. It watches the forecast, finds the people most at risk before they call for help, and turns every request into a prioritised, trackable response.

Built for **Hackstead: Winterfest** (theme: Winter Emergency Services).

**Live app:** https://hearth-66oe.onrender.com
**Demo video:** ADD-LINK

### Try it in one minute
1. Open the live app (pick your own town at the top if you like).
2. **Individual** needs no sign-in: see your risk, run "Am I safe?", press SOS.
3. **Community** code: `2026` (households, welfare checks, shelters, volunteers, announcements).
4. **Rescue team** code: `2027` (incident queue, map, roads, resource planning, updates to residents).
5. In an empty Community or Rescue view, press **Load a practice scenario** for a sample neighbourhood around your town.
6. Open the three views in different windows or devices: an SOS appears in the rescue queue at once, and the resident sees the team on the way.

The free server may take up to a minute to wake on the first visit.

## Three connected interfaces, one shared system

| Individuals: safety and assistance | Communities: local coordination | Rescue teams: emergency operations |
|---|---|---|
| Live risk level (Normal / Watch / Warning / Critical) with reasons | Household welfare check-ins (Safe / Needs assistance / Not checked / Critical / Unreachable) | Live incident map: SOS, stranded people, blocked roads, shelters, hospitals, teams |
| One-tap **SOS**: emergency type, people, GPS, vulnerable people | **Zone vulnerability map**: weather × people × road access | **Transparent priority score** (0–100) that shows *why* |
| "Am I safe?" check with a **timed heat-loss plan** | **Who gets cold first**: every unheated home ranked by physics | Assign teams or volunteers; status tracking |
| Nearby warming shelters (capacity, verified time) and hospitals | Shelters with live occupancy and verification time | **Automatic escalation** when a request isn't picked up |
| Rule-based emergency assistant and offline first-aid guides | Supplies stock, **volunteer–request matching** | Road reports: verified vs. unverified, never auto-routed |
| Emergency ID card and "I'm safe" check-in | Announcements to all residents | **Fair allocation** of scarce supplies across zones |
| Report someone else at risk | **24-hour predicted demand** | 24-hour predicted demand |

An SOS sent by a resident appears instantly in the command centre. When a coordinator marks a household critical, it goes straight into the rescue queue. When a responder resolves it, the resident sees the status change.

## How the "intelligence" works (rules you can check, not a black box)

- **Wind chill:** the official NWS formula. The frostbite time comes from the NWS wind-chill chart.
- **Area risk level:** worst wind chill, snowfall, gusts and official NWS alerts over the next 24 hours, with each reason listed.
- **Heat-loss model:** Newton's law of cooling, run one hour at a time against the real forecast: `T(next) = T_out + (T_in − T_out)·e^(−1/τ)`. The time constant τ depends on insulation, home type and whether people shelter in one room. The safe limit is 50°F, or 55°F for infants and older adults.
- **Incident priority:** a base score per emergency type, plus points for confusion or unconsciousness, being outdoors in frostbite-level cold, hours stuck, time until the home is unsafe, infants, elderly or disabled people, lack of medicine, and the number of people. Bands: Critical ≥ 80, High ≥ 60, Medium ≥ 35. The reasons are always shown.
- **Escalation:** Critical goes to emergency services immediately. High escalates after 10 unacknowledged minutes, Medium after 30 and Normal after 120.
- **Zone vulnerability:** 35% weather exposure + 45% household vulnerability + 20% blocked roads.
- **Fair allocation:** need-weighted proportional split with largest-remainder rounding.
- **Volunteer matching:** distance + snow-capable vehicle + medical skills.
- **Assistant:** keyword patterns mapped to approved guides. Life threats are always ranked first, and it never generates medical advice.

## One server, many towns

Hearth asks where you are before it shows anything. Every SOS, household, shelter, road report and update is stamped with its place, and the server only sends each device what lies within 60 km of the place it chose (plus its own requests, wherever they are). So Duluth's rescue team never sees an SOS from Delhi, and a road closure posted in Delhi never reaches residents in Duluth. Change your place and the app switches to that area's data.

## Access levels and privacy

| Who | Sign-in | Can do | Can see |
|---|---|---|---|
| Resident | none | raise an SOS, cancel their own request, report a road (stays unverified) | shelters, roads, updates, teams, the status of their own request |
| Community coordinator | community code | households, welfare checks, shelters, stock, volunteers, announcements | everything in their community |
| Rescue team | rescue code | everything above, plus teams, dispatch and resets | everything |

The server checks every change against these levels; the codes are not in the app's files. Residents never receive other people's addresses, phone numbers, notes or locations. Only the device that sent a request can cancel it (it holds a private key for that request). Set your own codes with the `COMMUNITY_CODE` and `RESCUE_CODE` environment variables; the demo codes are only shown on the sign-in screen while the defaults are in use. A real deployment would give each staff member their own account.

## Trust and safety decisions

- Live data and demo data are always labelled. Demo records start with "Sample".
- First aid follows CDC, NWS, Ready.gov and American Heart Association guidance, and Hearth always says to call emergency services first.
- AI or rules assist humans and never replace them. Rescue routes are never auto-planned, and road reports stay "unverified" until confirmed.
- Household locations are visible only in staff views. Labels use house numbers, not names.
- **Offline-first:** the app, guides and emergency card work without a signal (service worker). Map tiles you've viewed are cached. An SOS made offline is saved and sent automatically when the connection returns.

## Data sources

[Open-Meteo](https://open-meteo.com/) (forecast, geocoding) · [NWS API](https://www.weather.gov/documentation/services-web-api) (official US alerts) · [OpenStreetMap](https://www.openstreetmap.org/) via Overpass (hospitals), [OpenFreeMap](https://openfreemap.org/) (vector tiles), [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (elevation), [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (satellite), [OSRM](https://project-osrm.org/) (routing). No API keys needed.

## The map

Built on **MapLibre GL** with Hearth's own cartography over **OpenFreeMap** vector tiles (OpenStreetMap data):
- **Real 3D terrain and hillshade** from AWS Terrain Tiles, with tilt, rotate, a compass and a 2D/3D toggle.
- Three basemaps: **Terrain** (ivory), **Satellite** (Esri World Imagery) and **Night**.
- One marker system: a teardrop with its priority score for incidents, rounded squares for shelters and hospitals, a shield for rescue teams, and ✕ for road reports (dashed means unverified).
- **Rescue Command** is a full-screen map with a floating incident queue, search and filters, layer controls and a contextual incident panel. That panel shows the **road route from the nearest available team** (OSRM routing over OpenStreetMap), and warns if the route passes a reported blockage.
- **Find help** shows the road route to a shelter, an info card, and 5, 10 and 15-minute walk rings.
- **Community** has a real **vulnerability heatmap** layer weighted by each household's risk.
- If the basemap can't load (offline), Hearth's data still shows and a status chip says so. If routing is down, it says "straight-line only" instead of drawing a fake route.

## Design and brand

- **Symbol:** a shelter arch with a person inside who glows amber. Warmth comes from people, not buildings. The full logo system (horizontal, symbol, monochrome, light, dark, app icon and favicon) is in `brand/`, with a brand sheet at `brand/index.html`.
- **Type:** Fraunces (a soft, editorial serif) for headlines and numbers, Manrope for the interface. All fonts are bundled, so the app looks right offline.
- **Colour:** midnight `#101820`, charcoal `#15191E`, ice `#A9D8E8`, frost `#EAF0F2` and amber `#E9A857` for warmth and action. Red `#E5484D` is used only for real emergencies.
- **Landing page:** a hand-built parallax winter valley (no stock photos) whose cabin windows light up one by one, plus snowfall, a scroll-scrubbed "slow emergency" story driven by the real heat-loss model, an animated system diagram, and a live preview of the actual app.
- **Motion:** GSAP (ScrollTrigger and SplitText) and CSS. It covers headline reveals, parallax, scroll storytelling, page transitions, staggered reveals, number transitions, chart drawing, marker drops, new-incident highlights, skeleton loading and form feedback. All of it is disabled under "reduce motion", and none of it delays the SOS.

## Tech

Vanilla HTML, CSS and JavaScript with no build step. [GSAP](https://gsap.com/) for motion, [MapLibre GL](https://maplibre.org/) for maps and [Lucide](https://lucide.dev/) for icons, all bundled in `vendor/` so they work offline. The service worker gives offline support and a web app manifest makes it installable.

`js/science.js` holds all the physics and decision rules as pure functions, so they can be unit-tested. `js/store.js` is the shared data layer.

## Demo note and next step

In this hackathon build, the browser acts as the shared server: every role reads the same data store, and open tabs sync live through `BroadcastChannel`. Open the Individual view in one tab and the Rescue team view in another, press SOS, and watch it arrive. For real multi-device use, only `store.js` needs swapping for a hosted database (e.g. Supabase); the rest of the app stays the same.

## Run it

Serve the folder with any static host (GitHub Pages, Netlify), or run `python3 -m http.server` locally and open http://localhost:8000.

## License

MIT. MapLibre (BSD-3) and Lucide (ISC) licences are in `vendor/`; GSAP is under its standard no-charge licence. Fraunces and Manrope are under the SIL Open Font License (see `fonts/`).

## Running it

**Live, multi-device (Render):** `server.js` serves the app and keeps every device in sync. An SOS sent from one phone appears on the rescue team's screen instantly, through Server-Sent Events.

1. New → **Web Service** → connect this repo, branch `main`.
2. Build command `npm install`, start command `node server.js`, Free plan. (Or use the included `render.yaml` blueprint.)
3. Optional: add a Render Postgres database and set `DATABASE_URL`, so data survives restarts. Without it, data is kept in a file that resets on each deploy.

The free plan sleeps after 15 minutes without traffic. The server pings its own address every 10 minutes to stay awake. As a backup, point a free monitor such as UptimeRobot or cron-job.org at `/api/health` every 5 minutes.

**Local:** `npm install && npm start`, then open http://localhost:8080.

**Static (no server):** any static host also works. Data then lives in the browser and syncs between tabs on the same device.

### Photo credits
Hero photos are from Pexels (free licence): Oli Baumann, Dawid Zawiła, Kazım Torun, Azeen Shah, Annisa Rosalina, Madzery, Mick Haupt, Farhan Al Gifari, Quang Nguyen Vinh, Lukas Hartmann, Lorenzo Messina, Steffen Ruhlmann, Matej, Markus Spiske, Bahadır Büyükkılınç, David Kanigan, Engin Akyurt, Maqzvisuals and Pixabay. The scene picks one from live conditions and the kind of place: snow, rain, fog, clear or cloudy skies, evening or night, the temperature, how high the ground is (mountain photos only on high ground) and whether there is snow on the ground.
