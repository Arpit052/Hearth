<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.png">
    <img src="docs/logo-light.png" alt="Hearth" width="300">
  </picture>
</p>

<p align="center"><b>No one left in the cold.</b><br>
A winter emergency platform that connects residents, community coordinators and rescue teams in one live system.</p>

<p align="center">
  <a href="https://hearth-66oe.onrender.com"><b>Open the live app</b></a> ·
  <a href="#try-it-in-two-minutes">Try it in two minutes</a> ·
  <a href="https://youtu.be/zc0mpOVDeMo">Demo video</a> 
</p>

<p align="center">
  <img src="docs/screens/40-phone-home.jpg" width="23%" alt="Resident home on a phone">
  <img src="docs/screens/34-rescue-map.jpg" width="47%" alt="Rescue team command view on the map">
  <img src="docs/screens/42-phone-sos.jpg" width="23%" alt="SOS on a phone">
</p>

Built for **Hackstead: Winterfest** (theme: Winter Emergency Services).

---

## Contents

1. [The problem](#the-problem)
2. [What Hearth does](#what-hearth-does)
3. [Try it in two minutes](#try-it-in-two-minutes)
4. [How the three sides connect](#how-the-three-sides-connect)
5. [For residents](#for-residents)
6. [For communities](#for-communities)
7. [For rescue teams](#for-rescue-teams)
8. [One server, many towns](#one-server-many-towns)
9. [Access levels and privacy](#access-levels-and-privacy)
10. [How Hearth makes its decisions](#how-hearth-makes-its-decisions)
11. [Safety choices](#safety-choices)
12. [The landing page](#the-landing-page)
13. [How it is built](#how-it-is-built)
14. [Run it yourself](#run-it-yourself)
15. [Limits and what comes next](#limits-and-what-comes-next)
16. [Credits and licence](#credits-and-licence)

---

## The problem

Winter rarely kills in an instant. It kills slowly, indoors, and often alone.

- In Texas's February 2021 winter storm, **246 people died** after the power grid failed for millions. **161** of those deaths were from cold exposure, and **125** of the people who died of hypothermia were 60 or older. ([Texas DSHS final report](https://www.dshs.texas.gov/sites/default/files/news/updates/SMOC_FebWinterStorm_MortalitySurvReport_12-30-21.pdf))
- **19** people in that storm died of carbon monoxide poisoning, many while trying to heat their homes or cars.
- In Wisconsin's 2014 cold season, **56%** of people who died of hypothermia lived alone. ([CDC MMWR](https://www.cdc.gov/mmwr/preview/mmwrhtml/mm6406a2.htm))

The pattern is the same everywhere. The heating stops, the house cools a few degrees every hour, and the people most at risk (older people living alone, babies, anyone on powered medical equipment) do not call for help until it is too late, or cannot. Meanwhile the neighbours who could check on them and the rescue teams who could reach them are working from phone calls, paper lists and guesswork.

Hearth is built around one idea: **find the people at risk before they call, and make sure every call that does come in is seen, ranked and answered.**

## What Hearth does

Hearth is one web app with three sides. Each side is used by different people, and all three share the same live data.

| | Who uses it | What it is for |
|---|---|---|
| **Individual** | Anyone, no sign-up | Know your risk tonight, get a timed plan, ask for help, get updates, reach the rescue team |
| **Community** | Neighbourhood coordinators (resident welfare association, ward officer, NGO, local fire station volunteer) | Know every vulnerable home, run welfare checks, run shelters, supplies and volunteers, post announcements |
| **Rescue team** | Fire, ambulance, plough crews, a disaster control room | See every emergency ranked by danger, dispatch teams, verify roads, share out scarce supplies, update residents |

When a resident presses SOS, it appears on the rescue team's screen within a second or two. When a coordinator marks a household critical, it goes straight into the rescue queue. When a team is assigned, on the way or done, the resident sees it on their phone. Nobody has to refresh anything.

## Try it in two minutes

1. Open **https://hearth-66oe.onrender.com**. The free server can take up to a minute to wake on the first visit.
2. Press **Open Hearth** and choose your town. Hearth always asks where you are first, because everything it shows is local.
3. **Individual** needs no sign-in. Look at your risk, run **Am I safe?**, open **Updates**, press **SOS**.
4. Open **Community** with code **`2026`**. On an empty screen, press **Load a practice scenario** to get a sample neighbourhood of 16 homes around your town.
5. Open **Rescue team** with code **`2027`**. You will see the practice emergencies ranked by danger.
6. For the real test, open the Individual view on your phone and the Rescue team view on a laptop, in the same town. Send an SOS from the phone and watch it arrive. Assign a team on the laptop and watch the phone update.

Practice records are always marked "Sample", so they are never confused with real ones.

## How the three sides connect

```mermaid
flowchart LR
    R["Resident<br/>(Individual)"] -- "SOS, message,<br/>road report" --> S[("Hearth server<br/>live sync")]
    C["Coordinator<br/>(Community)"] -- "welfare check:<br/>critical" --> S
    S -- "ranked queue,<br/>new road reports" --> T["Rescue team"]
    T -- "assigned, on the way,<br/>resolved" --> S
    T -- "updates to residents" --> S
    C -- "announcements" --> S
    S -- "status of my request,<br/>updates near me" --> R
    S -- "escalations, supply<br/>requests, households" --> C
```

Every change goes to the server, which saves it and streams it to every other open screen that is allowed to see it and is in the same area. If a phone is offline, an SOS is saved on the phone and sent by itself the moment the connection returns.

---

## For residents

The Individual side is for anyone in a cold area. It needs no account. Everything personal (your emergency card, family list, check-in answers) stays on your own phone.

### Home: your risk for the next 24 hours

<img src="docs/screens/10-home.jpg" alt="Resident home screen with risk level and SOS" width="100%">

The home screen answers one question first: how dangerous is tonight for me? Hearth reads the live forecast for your place (Open-Meteo) and official US alerts (National Weather Service), and gives one plain level, **Normal, Watch, Warning or Critical**, with the reasons written out: how cold it will feel with the wind, how soon frostbite can start on bare skin, how much snow, how strong the gusts.

Below it:

- the latest updates from the rescue team and coordinators near you,
- the big **SOS** button,
- shortcuts to everything else,
- **My requests**, showing the live status of anything you have sent,
- a simple **next 3 days** outlook: the coldest it will feel each day and what that means ("Cover up fully outside", "Frostbite in 30 min on bare skin").

### Am I safe? A plan with times, not just tips

<img src="docs/screens/11-am-i-safe.jpg" alt="Am I safe check with a timed plan" width="100%">

Ten yes or no questions (heating, food, water, medicine, infants, older people, powered medical equipment, carbon monoxide alarm, phone battery) plus your indoor temperature, insulation and home type.

Hearth then runs a **heat-loss model against tonight's real forecast**, hour by hour, and tells you how long your home stays safe: "Your home stays above 55°F for about 6 hours (until Sun 3:00 AM)". It uses 55°F when babies or older people are in the home, because they lose heat faster. The plan comes with times: what to do now, what to do by midnight, and when to leave for a warming shelter. Every risk it finds links to the right guide. If you need help, one button sends the request to your community.

### SOS

<img src="docs/screens/12-sos.jpg" alt="SOS form" width="100%">

The SOS asks only what responders need to decide how fast to come: what is happening (12 emergency types, from "person unresponsive" to "needs food or blankets"), how many people, whether everyone is awake, and tick boxes for being outdoors, confusion, older people, infants, disability or running out of medicine. You can add your GPS location or type where you are.

The form always reminds you to call your emergency number first if a life is in danger. The request goes to the rescue team's queue at once, with a priority score worked out from your answers. If you have no signal, it is saved and sent automatically when you reconnect.

### Updates, and a direct line to the rescue team

<img src="docs/screens/13-updates.jpg" alt="Resident Updates tab with contact options" width="100%">

The **Updates** tab collects every update from rescue teams and coordinators near you, newest first, so you do not need a staff login to know what is happening. A red count on the tab shows how many you have not seen yet.

Next to it is **Contact the rescue team**:

- **Call** your local emergency number (911, 112, 999 or 000, set from your country) in one tap.
- **Text** it, with your message and location already written, where text-to-emergency is available.
- **Send a message in Hearth**: pick a quick message ("Our heating has stopped working", "We are running low on food, water or medicine", "Please check on a neighbour who lives alone") or write your own, and optionally add your exact GPS location. It lands in the rescue team's queue as "Message to the rescue team".

**My messages and requests** below shows what the rescue team has done with each one: received, assigned, on the way, resolved.

### Find help: shelters, hospitals and road reports on a map

The **Find help** map shows warming shelters with live free spaces and when they were last checked, nearby hospitals and clinics (from OpenStreetMap), and road reports from other residents and teams. Pick a place to see the road route and travel time. Anyone can report a road problem; it stays marked "unverified" until a team confirms it.

### Guides and the emergency assistant

<img src="docs/screens/14-assistant.jpg" alt="Emergency assistant answering a description of hypothermia" width="100%">

Describe what is happening in your own words, for example "My father is shivering badly, speaking unclearly and has been outside in the snow for a long time". The assistant matches your words against approved first-aid guides and shows the right one. Danger signs come first in red ("Call 911 now. Danger signs in what you wrote: unclear speech"). It is rule-based on purpose: it never makes up medical advice.

Eight offline guides cover hypothermia, frostbite, carbon monoxide and generators, being stranded in a vehicle, power cuts in winter, trench foot, heart strain from snow shovelling, and breathing problems in the cold. They are based on CDC, US National Weather Service, Ready.gov and American Heart Association guidance and work with no signal.

### My emergency card and family check-in

<img src="docs/screens/15-emergency-card.jpg" alt="Emergency card and family check-in" width="100%">

Fill in your emergency card once (name, address, blood type, allergies, medical conditions, contacts, who lives with you, and a photo if you like). Responders can read it quickly if you cannot talk. It is stored only on your phone and works offline.

**Check in with family** writes the message for you. Pick "I'm safe", "Power is out, I'm OK", "Leaving for a shelter" or "I need help", choose when you will check in next, and send it by text or WhatsApp with the time and a map link to where you are. You can also list family members, with their own care needs.

---

## For communities

The Community side is for the person who looks after a neighbourhood, a village, a housing society or a building. It is protected by a community code because it shows where vulnerable people live.

### Overview: who is at risk, and where

<img src="docs/screens/20-community-overview.jpg" alt="Community overview" width="100%">

- **Welfare status at a glance:** how many homes are safe, need help, have not been checked, are critical or unreachable, and how many checks are overdue.
- **Next 24 hours: predicted demand.** Using the heat-loss model and the forecast: how many homes without heat will become unsafe (and when the first one does), how many more people would need shelter within 12 hours if the whole grid failed now, how many shelter spaces are free, and how many volunteers are available.
- **Vulnerability by zone.** Not just where it is coldest, but where people are least able to cope: 35% weather exposure, 45% household vulnerability, 20% road access. Because the weather is often the same across a town, the difference is people and roads, and that is where to send help first.
- **Vulnerability map** with a heat layer weighted by each home's risk.
- **Who gets cold first:** every home without heat, ranked by the heat-loss model, with the time each becomes unsafe. Visit from the top.

### Households and welfare checks

<img src="docs/screens/21-households.jpg" alt="Households and welfare checks" width="100%">

Every household the coordinator has added, in four columns: **Location**, **Who lives here** (number of people and care needs such as elderly, infant, disability, powered medical equipment, lives alone), **Situation** and **Welfare check**.

The Situation column shows one thing in strong colour, how urgent it is: "Unsafe now", "Unsafe in 5 h", "Needs supplies", "No answer at the door" or "Doing OK", with the problems beside it (power out for 3 hours, low medicine, low food). The list is always sorted with the most urgent homes on top. Filters show counts (Overdue 5, Critical 1), and a red count means action is needed.

During a check, the coordinator taps Safe, Needs help, Unreachable or Critical at the door. **Critical, Needs help and Unreachable create or update an incident in the rescue team's queue automatically**, with the household's details already filled in. Labels use house numbers, not names. A household can have a phone number and a pin on the map.

### Shelters, supplies and volunteers

<img src="docs/screens/22-shelters-supplies.jpg" alt="Shelters, supplies and volunteers" width="100%">

- **Shelters:** capacity, people inside now (one-tap plus and minus), open or closed, generator, pets, medical staff, and when the numbers were last verified. Residents see the same numbers; anything older than a few hours is flagged as stale.
- **Supply requests and matching:** for every request for food, water, medicine or blankets, Hearth suggests the best available volunteer by distance, snow-capable vehicle and medical skills, with an alternative. Stock is reserved when you assign.
- **Stock on hand** and a **volunteer list** (a driver with a 4x4, a nurse, someone with spare blankets) with availability.

### Announcements

<img src="docs/screens/23-announcements.jpg" alt="Community announcements" width="100%">

Post a message as information or a warning. It appears at once on the home screen and in the Updates tab of every resident in the area. Rescue team updates also show here, marked "From the rescue team", so the coordinator always knows what residents have been told.

---

## For rescue teams

The Rescue team side is the control room. It has its own code, separate from the community code, because it shows every emergency with names and locations.

### Command: every emergency, ranked

<img src="docs/screens/34-rescue-map.jpg" alt="Rescue team command view: ranked queue, map with incidents, shelters, hospitals and teams, and the selected incident with the route of the nearest team" width="100%">

A full-screen map with a floating **incident queue** on the left and the selected incident on the right.

- **Every request has a priority score out of 100** and a band: Critical (80 and up), Serious, Moderate. The score is not a black box: the panel lists **what is wrong**, in plain words (confusion or unconsciousness, outdoors in frostbite-level cold, hours stuck, time until the home is unsafe, infants, older or disabled people, no medicine, number of people).
- **Automatic escalation:** Critical goes to emergency services at once ("Critical: notify emergency medical services now. Don't wait for a volunteer"). High is escalated if nobody picks it up within 10 minutes, Medium after 30 and Normal after 120. The queue shows where each one has been sent.
- **Assign** a team or a volunteer, mark **on the way**, mark **resolved**. Each step is saved in the incident's history and reaches the resident's phone straight away. Resolving frees the team again.
- **Nearest available team** with the road route and travel time (OSRM routing over OpenStreetMap). If the route passes a reported blockage, Hearth warns you; if routing is down, it says so and shows the straight-line distance instead of drawing a made-up route.
- **Show on map**, **Directions** and **Copy location** for every incident; search, filters (open, unassigned, critical, resolved) and a map key.
- Counters along the top: open, critical, unassigned, escalated, teams free, longest wait.

On the map, every request is a pin with its priority score, households are coloured by their last welfare check, and shelters, hospitals, rescue teams and road reports each have their own marker. The dotted line is the road route from the nearest free team. When nothing is open, the panel explains how the screen fills itself and how to read the map:

<img src="docs/screens/35-rescue-map-key.jpg" alt="Rescue team view with no open incidents, showing the map key" width="100%">

### Updates to residents

<img src="docs/screens/32-rescue-updates.jpg" alt="Rescue team updates composer" width="100%">

The rescue team can tell residents what is happening without making a single phone call.

- **Ready messages** are written from what is actually happening right now (a team heading to an address, a verified road closure, a shelter with free spaces) and marked **Live**, followed by everyday ones: stay indoors, road closed, shelter open, power cut, teams out, check on neighbours.
- A **headline** and up to 500 characters of **details**.
- **Who should see it:** everyone nearby, or one zone.
- **How urgent:** Info, Warning or Urgent.
- A phone-shaped preview shows exactly what residents will see, and the button says how many people it will reach.

### Roads

Road reports from residents and teams, kept apart into **unverified** and **verified**. A team verifies or clears each one. Hearth never plans a rescue route automatically from unverified reports.

### Resource planning: fair shares when there is not enough

<img src="docs/screens/31-resource-planning.jpg" alt="Resource planning with fair allocation" width="100%">

Pick an item (blankets, food, water, medicine, heaters) and how many you have. Hearth adds up who needs it in each zone, with more weight for homes without heat, older people, babies and medical needs. If there is not enough, everyone gets a fair share of what there is, neediest first, and no zone is left with nothing (proportional split with largest-remainder rounding). The same screen shows the 24-hour predicted demand and the status of every team.

---

## One server, many towns

Hearth asks where you are before it shows anything, on the website and on an installed phone app alike. Every SOS, message, household, shelter, road report and update is stamped with its place, and the server only sends each device what lies **within 60 km of the place it chose**, plus that device's own requests wherever they are.

So the rescue team in Duluth never sees an SOS from Delhi, and a road closure posted in Delhi never reaches residents in Duluth, even though both use the same server. Change your place and the app switches to that area's data. This was tested with separate devices in different cities: each saw only its own town's emergencies and updates.

## Access levels and privacy

| Who | Sign-in | Can do | Can see |
|---|---|---|---|
| Resident | none | raise an SOS, message the rescue team, cancel their own request, report a road (stays unverified) | shelters, roads, updates, teams, the status of their own requests |
| Community coordinator | community code | households, welfare checks, shelters, stock, volunteers, announcements | everything in their area |
| Rescue team | rescue code | everything above, plus teams, dispatch and resets | everything in their area |

- The **server** checks every change against these levels. The codes are not written anywhere in the app's files, and a community code will not open the rescue view.
- Residents never receive other people's addresses, phone numbers, notes, volunteer details or locations. This is enforced by the server, not just hidden on screen.
- Only the device that sent a request can cancel it: it holds a private key for that request, so nobody can cancel someone else's SOS.
- A resident cannot mark a road as verified or assign a team to an incident; the server refuses.
- For the public demo the codes are `2026` (Community) and `2027` (Rescue team), and the sign-in screen shows them. Set your own with the `COMMUNITY_CODE` and `RESCUE_CODE` environment variables and the hint disappears. A real deployment would give every staff member their own account.

## How Hearth makes its decisions

Every rule is written out in `js/science.js` as plain functions you can read and test. Nothing is a black box.

- **Wind chill:** the official US National Weather Service formula. Time to frostbite comes from the NWS wind chill chart.
- **Area risk level:** the worst wind chill, snowfall and gusts in the next 24 hours, plus official NWS alerts, with every reason listed.
- **Heat-loss model:** Newton's law of cooling, run one hour at a time against the real forecast: `T(next) = T_out + (T_in − T_out) · e^(−1/τ)`. The time constant τ depends on insulation, home type and whether people stay in one closed room. Safe limit: 50°F, or 55°F with infants or older people.
- **Incident priority:** a base score for each emergency type, plus points for confusion or unconsciousness, being outdoors in frostbite-level cold, hours stuck, time until the home is unsafe, infants, older or disabled people, no medicine and the number of people. Bands: Critical 80 and up, High 60, Medium 35. The reasons are always shown.
- **Escalation:** Critical goes to emergency services immediately; High after 10 unacknowledged minutes, Medium after 30, Normal after 120.
- **Zone vulnerability:** 35% weather exposure, 45% household vulnerability, 20% blocked roads.
- **Fair allocation:** need-weighted proportional split with largest-remainder rounding.
- **Volunteer matching:** distance, snow-capable vehicle and medical skills.
- **Assistant:** keyword patterns mapped to approved guides. Life threats always come first, and it never writes its own medical advice.

## Safety choices

- Hearth always tells people to call their emergency number first when a life is in danger. It helps people and responders; it does not replace emergency services.
- First aid follows CDC, NWS, Ready.gov and American Heart Association guidance.
- Rescue routes are never planned automatically, and road reports stay unverified until a team confirms them.
- Practice data is always labelled "Sample". Demo weather is labelled as demo weather.
- **Works offline:** the app, guides and emergency card work without a signal, and map areas you have viewed are cached. An SOS made offline is saved and sent automatically when the connection returns.

## The landing page

<img src="docs/screens/00-landing.jpg" alt="Hearth landing page" width="100%">

The landing page is there to explain Hearth to someone who has never seen it. The background is a real photo chosen from the live weather and the kind of place you are in: snow, rain, fog, clear or cloudy skies, evening or night, whether the ground is high enough for mountains, and whether there is snow on the ground. Snow and rain fall on top of it at the speed the forecast says, and on the rain-on-water photo the drops ripple across the surface. A weather card shows the live conditions and warnings, and a clock can be set to any time zone.

Below it, "The slow emergency" uses the same heat-loss model as the app to show, hour by hour, how a home cools after the heating stops, followed by how the three sides of Hearth work together.

## How it is built

- **Front end:** plain HTML, CSS and JavaScript, no build step. [MapLibre GL](https://maplibre.org/) for maps, [Lucide](https://lucide.dev/) for icons, [GSAP](https://gsap.com/) for motion and [three.js](https://threejs.org/) for the landing scene, all bundled so the app works offline. A service worker and a web app manifest make it installable on a phone.
- **Server:** `server.js`, a small Node server with no framework. It serves the app, saves data in **PostgreSQL** (when `DATABASE_URL` is set) or a file, checks every change against the access levels, and streams changes to every open screen with **Server-Sent Events**.
- **Data layer:** `js/store.js` sends only what changed, merges by record and newest edit, queues changes while offline and retries, and keeps each device's own requests.
- **Rules:** `js/science.js`, pure functions for every calculation above.
- **Data sources (no API keys):** [Open-Meteo](https://open-meteo.com/) (forecast, elevation, snow depth, place search), [NWS API](https://www.weather.gov/documentation/services-web-api) (official US alerts), [OpenStreetMap](https://www.openstreetmap.org/) via Overpass (hospitals and clinics), [OpenFreeMap](https://openfreemap.org/) (map tiles), [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) (satellite), [OSRM](https://project-osrm.org/) (road routing).

```
index.html        all screens
server.js         API, access levels, place filtering, live updates, storage
js/app.js         the three sides of the app
js/store.js       shared data and sync
js/science.js     weather, heat-loss, priority and allocation rules
js/map.js         maps, markers and routes
js/content.js     first-aid guides
js/landing.js     landing page
js/scene.js       landing page photo scene (built bundle)
sw.js             offline support
docs/             README images
brand/            logo files
```

## Run it yourself

**Local**

```bash
npm install
npm start          # http://localhost:8080
```

**On Render (what the live app uses)**

1. New Web Service from this repository, branch `main`. Build command `npm install`, start command `node server.js`. The included `render.yaml` does the same.
2. Create a Render PostgreSQL database and add its URL to the web service as `DATABASE_URL`, so data survives restarts. Check `/api/health`: it should say `"storage":"postgres"`.
3. Optional: set `COMMUNITY_CODE` and `RESCUE_CODE`.
4. The free plan sleeps after 15 minutes without visitors. The server pings itself every 10 minutes; a free monitor such as UptimeRobot on `/api/health` every 5 minutes is a good backup.

## Limits and what comes next

Hearth is a working prototype. It is honest to say what it is not yet:

- **Staff accounts.** Each side has one shared code today. A real deployment needs a personal account for every coordinator and responder, with an audit trail.
- **Official dispatch.** An SOS reaches the rescue teams using Hearth, not 911 or 112 directly. That is why the app always shows the emergency number. Connecting to official dispatch systems is the next step.
- **Areas.** Data is grouped by distance (60 km) rather than by named communities with their own boundaries. Supply stock is shared across the server rather than kept per community.
- **No internet.** A text-message fallback for SOS and updates would reach people whose data connection is down but who still have a phone signal.

## Credits and licence

MIT licence. MapLibre GL (BSD-3) and Lucide (ISC) licences are in `vendor/`; three.js (MIT) keeps its notice in `js/scene.js`; GSAP is used under its standard no-charge licence. Fraunces and Manrope are under the SIL Open Font License (see `fonts/`).

Landing photos are from Pexels (free licence): Oli Baumann, Dawid Zawiła, Kazım Torun, Azeen Shah, Annisa Rosalina, Madzery, Mick Haupt, Farhan Al Gifari, Quang Nguyen Vinh, Lukas Hartmann, Lorenzo Messina, Steffen Ruhlmann, Matej, Markus Spiske, Bahadır Büyükkılınç, David Kanigan, Engin Akyurt, Maqzvisuals and Pixabay.

Map data © OpenStreetMap contributors.
