/* Hearth offline guides. Every step is taken from public guidance:
   CDC (hypothermia, frostbite, carbon monoxide, trench foot), NWS and Ready.gov (vehicles,
   power outages), American Heart Association (snow shovelling). %N = local emergency number. */
window.GUIDES = [
  {
    id: 'hypothermia', icon: 'thermometer-snowflake', c: 'var(--crit)', title: 'Hypothermia',
    sum: 'Body temperature dangerously low. A medical emergency.',
    html: `
<h4>Warning signs</h4>
<ul><li><b>Adults:</b> shivering, exhaustion or feeling very tired, confusion, fumbling hands, memory loss, slurred speech, drowsiness.</li>
<li><b>Infants:</b> bright red, cold skin and very low energy.</li></ul>
<h4>What to do</h4>
<ol><li><b>Call %N.</b> A body temperature below 95°F (35°C) is an emergency.</li>
<li>Get the person into a warm room or shelter.</li>
<li>Remove any wet clothing.</li>
<li>Warm the <b>centre of the body first</b>: chest, neck, head and groin. Use an electric blanket if you have one, or skin-to-skin contact under loose, dry layers of blankets, clothing or towels.</li>
<li>Warm drinks can help, but only if the person is fully awake. <span class="dont">No alcohol. Never give drinks to someone who is unconscious.</span></li>
<li>Once body temperature rises, keep them dry and wrapped in a warm blanket, including the head and neck.</li>
<li>If there is no pulse, start CPR and continue while the body warms. Someone with severe hypothermia may look lifeless but can still be saved.</li></ol>
<p class="src">Source: CDC, Winter Weather: Hypothermia.</p>`
  },
  {
    id: 'frostbite', icon: 'hand', c: 'var(--warn)', title: 'Frostbite',
    sum: 'Skin and tissue freezing: fingers, toes, ears, nose.',
    html: `
<h4>Warning signs</h4>
<ul><li>White or grayish-yellow skin</li><li>Skin that feels unusually firm or waxy</li><li>Numbness. People often don't notice frostbite until someone else points it out.</li></ul>
<h4>What to do</h4>
<ol><li>If the person also shows signs of hypothermia, <b>call %N and treat hypothermia first</b>.</li>
<li>Get into a warm room as soon as possible.</li>
<li>Unless it's absolutely necessary, don't walk on frostbitten feet or toes.</li>
<li>Put the area in <b>warm, not hot</b> water: it should feel comfortable to unaffected skin. Or warm it with body heat, such as fingers in the armpits.</li>
<li><span class="dont">Don't rub or massage the area. Don't use a heating pad, heat lamp, stove, fireplace or radiator.</span> Numb skin burns easily.</li>
<li>Get medical care. These steps don't replace it.</li></ol>
<p class="src">Source: CDC, Winter Weather: Frostbite.</p>`
  },
  {
    id: 'co', icon: 'flame', c: 'var(--crit)', title: 'Carbon monoxide and generators',
    sum: 'An invisible gas from heaters, generators and cars. It can kill in your sleep.',
    html: `
<h4>Symptoms</h4>
<p>Headache, dizziness, weakness, upset stomach, vomiting, chest pain and confusion: they feel like flu. <b>Several people or pets sick at the same time</b> is a strong warning sign. People who are asleep can die before they notice anything.</p>
<h4>If you suspect it</h4>
<ol><li><b>Get everyone outside into fresh air immediately.</b> Don't stop to open windows or look for the source.</li>
<li>Call %N from outside. (U.S. Poison Help: 1-800-222-1222.)</li>
<li>Don't go back in until responders say it's safe.</li></ol>
<h4>Prevent it</h4>
<ul><li>Fit a battery-powered or battery-backup CO alarm near sleeping areas.</li>
<li><span class="dont">Never run a generator inside a home, basement or garage, or less than 20 feet (6 m) from a window, door or vent.</span></li>
<li>Never heat your home with a gas oven or stove.</li>
<li>Never burn charcoal or use a grill or camp stove indoors.</li>
<li>Never leave a car running in a garage attached to the house, even with the door open.</li></ul>
<p class="src">Source: CDC, Carbon Monoxide Poisoning Prevention.</p>`
  },
  {
    id: 'vehicle', icon: 'car', c: 'var(--info)', title: 'Stranded in a vehicle',
    sum: 'Stay with the car, stay visible, and don\'t let exhaust build up.',
    timer: true,
    html: `
<ol><li><b>Stay in the vehicle.</b> It's shelter, and rescuers find cars more easily than people.</li>
<li>Call %N. Give your road, direction of travel and nearest landmark.</li>
<li>Tie a bright cloth to the antenna or door. Turn on the dome light when the engine runs so you can be seen.</li>
<li><b>Run the engine about 10 minutes each hour</b> for heat. <span class="dont">Clear snow from the exhaust pipe first</span>, and open a downwind window slightly.</li>
<li>Move arms and legs to keep blood flowing. Huddle together and use coats, floor mats and newspapers for warmth.</li>
<li>Drink fluids. Don't eat snow; it lowers your body temperature. Melt it first.</li>
<li>Take turns sleeping so someone watches for rescuers. When the snow stops, raise the hood to signal for help.</li></ol>
<p class="src">Source: National Weather Service and Ready.gov winter driving guidance.</p>`
  },
  {
    id: 'outage', icon: 'plug-zap', c: 'var(--info)', title: 'Power outage in winter',
    sum: 'Keeping a cold house safe until heat returns.',
    html: `
<ol><li>Use flashlights, not candles.</li>
<li>Pick one small room, close the door and cover the windows. Wear layers, hats and dry socks.</li>
<li>Keep fridge and freezer doors closed. Unplug appliances to avoid a power surge when electricity returns.</li>
<li>Let taps drip and open sink cabinets so pipes don't freeze.</li>
<li><span class="dont">Never use a generator, grill or gas oven indoors for heat.</span></li>
<li>If it gets too cold, or someone depends on powered medical equipment, go to a warming centre or someone with power. In the U.S., call 211 to find one.</li></ol>
<p>Use <a href="#me-check">Am I safe?</a> to see how many hours your home has.</p>
<p class="src">Source: Ready.gov, Power Outages and Winter Weather.</p>`
  },
  {
    id: 'trench', icon: 'footprints', c: 'var(--watch)', title: 'Trench foot',
    sum: 'Feet kept cold and wet for hours, even above freezing.',
    html: `
<p>Trench foot (immersion foot) can happen at temperatures up to 60°F (16°C) if feet stay wet. It is common in people without shelter.</p>
<h4>Symptoms</h4><p>Red skin, tingling or pain, swelling, leg cramps, numbness and blisters.</p>
<h4>What to do</h4>
<ol><li>Remove wet shoes and socks.</li><li>Dry the feet and keep them warm.</li><li>Avoid walking on them; it can damage the tissue.</li><li>Get medical care.</li></ol>
<p class="src">Source: CDC/NIOSH, Cold Stress: Trench Foot.</p>`
  },
  {
    id: 'chest', icon: 'heart-pulse', c: 'var(--crit)', title: 'Heart strain and snow shovelling',
    sum: 'Cold plus heavy work puts extra strain on the heart.',
    html: `
<h4>Heart attack warning signs: call %N</h4>
<p>Chest pain or pressure; discomfort in the arms, back, neck, jaw or stomach; shortness of breath; cold sweat, nausea or light-headedness.</p>
<h4>Shovel safely</h4>
<ul><li>Take frequent breaks and push snow rather than lifting it.</li>
<li>Don't shovel right after a heavy meal or after drinking alcohol.</li>
<li>If you have heart disease or high blood pressure, ask your doctor before shovelling.</li></ul>
<p class="src">Source: American Heart Association.</p>`
  },
  {
    id: 'breath', icon: 'wind', c: 'var(--watch)', title: 'Breathing problems in the cold',
    sum: 'Cold, dry air can trigger asthma and COPD.',
    html: `
<ul><li>Cover your nose and mouth with a scarf, and breathe through your nose.</li>
<li>Keep your reliever inhaler on you and stay indoors in extreme cold.</li>
<li>Avoid wood-stove and fireplace smoke.</li>
<li><b>Call %N</b> for severe breathlessness, trouble speaking, or blue lips.</li></ul>
<p class="src">Source: CDC and American Lung Association.</p>`
  }
];

/* "Am I safe?" questions. Each answer maps to flags and actions in app.js. */
window.CHECK_QS = [
  { id: 'indoors', q: 'Are you indoors somewhere warm right now?', yes: 'Yes', no: 'No' },
  { id: 'heat', q: 'Is your heating working?', yes: 'Yes', no: 'No' },
  { id: 'food', q: 'Do you have food for at least 3 days?', yes: 'Yes', no: 'No' },
  { id: 'water', q: 'Do you have drinking water for 3 days (1 gallon/4 L per person per day)?', yes: 'Yes', no: 'No' },
  { id: 'meds', q: 'Do you have at least 7 days of essential medicines?', yes: 'Yes', no: 'No' },
  { id: 'kids', q: 'Is there an infant or young child with you?', yes: 'Yes', no: 'No' },
  { id: 'elder', q: 'Is there someone 65 or older with you?', yes: 'Yes', no: 'No' },
  { id: 'medpower', q: 'Does anyone depend on powered medical equipment?', yes: 'Yes', no: 'No' },
  { id: 'coalarm', q: 'Do you have a working carbon monoxide alarm?', yes: 'Yes', no: 'No' },
  { id: 'phone', q: 'Is your phone charged, with a power bank?', yes: 'Yes', no: 'No' }
];
