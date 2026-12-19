# Devpost submission text (paste into the form, then rewrite parts in your own voice)

**Tagline:** No one left in the cold. One winter emergency system for residents, communities and rescue teams.

## Inspiration
In winter storms like the 2021 Texas blackout, many deaths happened *after* the storm itself: homes slowly going cold, generators running indoors, elderly people alone who never called for help. Emergency apps usually wait for someone to press a button. We asked: what if the system could see who is about to be in danger *before* they call, and give every responder the same live picture?

## What it does
Hearth has three connected interfaces on one shared system:

**Individuals:** a live risk level (Normal / Watch / Warning / Critical) with reasons, from the real forecast and official NWS alerts. There's a one-tap SOS (emergency type, number of people, GPS, vulnerable people) that immediately shows first-aid steps and a message for family. An "Am I safe?" check runs our heat-loss model and says, for example, *"your home stays above 55° for about 6 hours; leave by 2 AM."* Residents can also find nearby shelters (with capacity and when it was last verified) and hospitals, use a rule-based emergency assistant that only uses approved first-aid guides, and read offline guides for hypothermia, frostbite, carbon monoxide, trench foot, heart strain and being stranded in a car.

**Communities:** household welfare check-ins (Safe / Needs assistance / Not checked / Critical / Unreachable), so help reaches people who can't ask. A zone vulnerability map shows that the coldest area isn't always the most at-risk one. "Who gets cold first" ranks every unheated home using physics. Coordinators manage shelters, supplies, volunteer–request matching and announcements, and see a **24-hour predicted demand** (e.g. "19 more people will need shelter within 12 h if the grid fails; 68 spaces are free").

**Rescue teams:** a dark command centre with a live incident map, a priority queue where every score explains *why*, team and volunteer assignment, automatic escalation timers, verified and unverified road reports, and fair allocation of scarce supplies across zones.

Everything is connected. A resident's SOS appears in the command centre instantly, a coordinator marking a home "critical" sends it to rescue teams, and the resident watches their request go from *Received* to *Assigned* to *On the way*.

## How we built it
We used vanilla JavaScript with Leaflet maps and Lucide icons, with no build step, so it loads fast on weak connections. Data comes from Open-Meteo (forecast), the NWS API (official alerts) and OpenStreetMap/Overpass (hospitals, map tiles). All the decision logic is in one file of pure, unit-tested functions:
- the NWS wind-chill formula and frostbite chart
- Newton's law of cooling, run hour by hour against the forecast, for the heat-loss model
- a transparent triage score
- escalation rules
- a zone vulnerability index
- largest-remainder fair allocation
- distance and skill volunteer matching

A service worker makes it work offline, and an SOS made without signal is saved and sent automatically when the connection returns.

**What we wrote vs. what we used:** WRITE HONESTLY, e.g. "We designed the system, the rules and the research behind it. We used [AI tool] to help write and debug code, and we tested, tuned and checked every medical step against CDC/NWS sources ourselves."

**Design:** We built a full identity. The symbol is a shelter arch with a person glowing amber inside it, and there's a logo system in `brand/`. Type is editorial: Fraunces with Manrope. The palette contrasts cold ice with human amber, and red is used only for emergencies. The landing page has a hand-made parallax winter valley whose windows light up one by one, and a scroll story where a house cools hour by hour using our real heat-loss model. Motion is done with GSAP and respects reduced-motion settings.

## Challenges we ran into
- **Accuracy over flash.** We refused to let the app "diagnose." The assistant only matches words to approved guides, always ranks life threats first and always says to call emergency services.
- **Telling live data from demo data.** Every sample record is labelled, and the weather panel says whether it's live.
- **Making the priority score fair and explainable.** Every point added to a score is shown to the responder.
- **Offline first:** emergencies are exactly when networks fail.

## Accomplishments that we're proud of
The same physics model protects people at both ends. It tells a family *when* to leave, it tells a coordinator *whose door to knock on first*, and it predicts how many shelter beds the town will need tonight.

## What we learned
ADD YOUR OWN (e.g. how wind chill is calculated, Newton's law of cooling, how real dispatch prioritises calls, offline web apps).

## What's next for Hearth
A hosted database for multi-device sync (the data layer is already isolated in one file), SMS fallback for SOS, multilingual guides (Hindi, Spanish), IoT temperature sensors in shelters, and integration with official road-closure feeds.

## Built with
javascript, html5, css3, leaflet, openstreetmap, open-meteo, nws-api, overpass-api, service-worker, pwa, lucide
