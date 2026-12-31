// Event dates describe what happened during a year. Changes below are the
// situation on 1 January. A campaign marker alone never transfers land.
const chronicles = new Map()
const evidence = {
  gaul: ['Gallic War chronology', 'https://www.historyofwar.org/articles/wars_gallic.html'],
  alesia: ['MuséoParc Alésia', 'https://alesia.com/histoire-du-site/'],
  civil: [
    'National Archives · Civil War maps',
    'https://www.archives.gov/files/publications/general-info-leaflets/guide-to-civil-war-maps.pdf',
  ],
  sumter: ['NPS · South Carolina', 'https://www.nps.gov/civilwar/southcarolina.htm'],
  vicksburg: [
    'NPS · Vicksburg',
    'https://www.nps.gov/civilwar/search-battles-detail.htm?battleCode=MS011',
  ],
  march: [
    'Library of Congress · Sherman’s march',
    'https://blogs.loc.gov/maps/2023/09/tracing-general-shermans-march-to-the-sea/',
  ],
  lee: [
    'NPS · Appomattox',
    'https://www.nps.gov/apco/learn/historyculture/surrender-events-after-appomattox.htm',
  ],
  sarajevo: [
    'Imperial War Museums · 1914',
    'https://www.iwm.org.uk/sites/default/files/press-release/4_August_1914_Factsheet.pdf',
  ],
  west: [
    '1914–1918 Online · Western Front',
    'https://encyclopedia.1914-1918-online.net/article/western-front/?format=pdf',
  ],
  east: [
    '1914–1918 Online · Eastern Europe',
    'https://encyclopedia.1914-1918-online.net/article/warfare-1914-1918-east-central-europe/?format=pdf',
  ],
  italy: [
    '1914–1918 Online · Italian Front',
    'https://encyclopedia.1914-1918-online.net/wp-content/uploads/2023/01/ams/959256/pdf/1914-1918-Online-italian_front-2014-10-08.pdf',
  ],
  palestine: ['NZ History · Palestine campaign', 'https://nzhistory.govt.nz/page/palestine-campaign'],
  africa: ['National Army Museum · East Africa', 'https://www.nam.ac.uk/explore/east-africa-campaign'],
}
function record(id, parentId, kind, name, start, end, point, significance, note, options = {}) {
  const parent = chronicles.get(parentId)
  const {
    source = parent?.sources[0],
    participants = parent?.participants,
    precision = 'year',
    coverage = 'Documented',
    radius = 0,
    aliases = [],
    consequences = [],
    when,
    existing,
    uncertaintyKm = null,
  } = options
  if (
    chronicles.has(id) ||
    (!parent && parentId) ||
    !evidence[source] ||
    !participants ||
    significance < 1 ||
    significance > 5
  )
    throw new Error('Invalid event ' + id)
  let feature
  if (existing) feature = features.find((f) => f.name === name)
  else if (radius) {
    event(name, start, ...point, note, radius, end, 'wars')
    feature = features.at(-1)
  } else {
    feature = new Feature('wars', kind, name, start, end, [point], note)
    if (!['Conflict', 'Theatre'].includes(kind)) features.push(feature)
  }
  if (!feature || feature.startTime !== start || feature.endTime !== end) throw new Error(name)
  const item = feature
  Object.assign(item, {
    id,
    parentId,
    kind,
    significance,
    temporalPrecision: precision,
    when,
    coverage,
    uncertaintyKm,
    participants,
    sources: [source],
    aliases,
    consequences,
    children: [],
    spatialExtent: ['Conflict', 'Theatre'].includes(kind) ? 'regional overview' : item.shape,
    focus: point,
  })
  parent?.children.push(id)
  chronicles.set(id, item)
  return item
}
function eventThreshold(zoom, step) {
  const geography = zoom >= 12 ? 2 : zoom >= 3 ? 1 : 0
  const time = step <= 1 ? 2 : step <= 10 ? 1 : 0
  return Math.max(1, 5 - geography - time)
}
function conflictOf(item) {
  while (item.parentId) item = chronicles.get(item.parentId)
  return item
}
function matchingEvents(q) {
  return [...chronicles.values()].filter((e) =>
    !q
      ? !e.parentId
      : [e.name, ...e.aliases, ...e.participants].some((s) => s.toLowerCase().includes(q)),
  )
}
record(
  'gaul',
  null,
  'Conflict',
  'Gallic Wars',
  -58,
  -50,
  [2.8, 47],
  4,
  'Follow Caesar’s campaigns and the resistance to Roman rule. Hatching shows approximate Roman influence at the start of the year. Markers show operations during it.',
  {
    source: 'gaul',
    participants: ['Julius Caesar', 'Roman Republic', 'Gallic peoples'],
    aliases: ['conquest of Gaul', 'Caesar'],
  },
)
const gaulYears = [
  [
    'Helvetii and Ariovistus',
    4.05,
    46.9,
    'After fighting the Helvetii near Bibracte, Caesar turned east against Ariovistus.',
  ],
  [
    'Campaign against the Belgae',
    3.3,
    50.2,
    'Caesar moved north against a Belgic coalition. The precise site of the battle on the Sabis is debated.',
  ],
  [
    'Veneti and Aquitania',
    -2.95,
    47.5,
    'Roman ships fought the Veneti off the Atlantic coast. Publius Crassus campaigned in Aquitania.',
  ],
  [
    'Rhine crossing and first British expedition',
    1.37,
    51.15,
    'Caesar crossed the Rhine and later sailed to Britain. Neither expedition established permanent Roman rule.',
  ],
  [
    'Second British expedition',
    0.35,
    51.4,
    'Caesar advanced inland in Britain and withdrew. Ambiorix then led resistance among the Eburones in Gaul.',
  ],
  [
    'Campaign against the Eburones',
    5.45,
    50.75,
    'Caesar returned to the Rhine and attacked the Eburones. The marker locates the wider region.',
  ],
  [
    'Revolt of Vercingetorix',
    2.4,
    47.08,
    'A broad uprising challenged Rome. Caesar took Avaricum, suffered a setback at Gergovia and besieged Alesia.',
  ],
  [
    'Resistance at Uxellodunum',
    1.68,
    44.95,
    'Roman forces besieged Uxellodunum during the last major campaigns of resistance.',
  ],
  [
    'Consolidation in Gaul',
    4.2,
    47.1,
    'The atlas includes the consolidation of Roman power after the main fighting. The map cannot resolve individual communities’ autonomy.',
  ],
]
gaulYears.forEach(([name, x, y, note], i) =>
  record('g' + (58 - i), 'gaul', 'Campaign', name, i - 58, i - 58, [x, y], 3, note, {
    coverage: 'Approximate',
  }),
)
record(
  'alesia',
  'g52',
  'Siege',
  'Siege of Alesia',
  -52,
  -52,
  [4.5, 47.54],
  4,
  'Caesar built two lines of siege works, facing the defenders and a relief army. The shaded circle locates the siege approximately.',
  {
    source: 'alesia',
    radius: 6,
    participants: ['Julius Caesar', 'Vercingetorix'],
    consequences: ['surrender'],
  },
)
record(
  'surrender',
  'alesia',
  'Event',
  'Surrender of Vercingetorix',
  -52,
  -52,
  [4.51, 47.54],
  2,
  'Vercingetorix surrendered after the relief effort failed. The marker represents the site of Alesia.',
  { coverage: 'Approximate' },
)
record(
  'civil',
  null,
  'Conflict',
  'American Civil War',
  1861,
  1865,
  [-87, 36],
  4,
  'The Union and Confederacy fought over secession and slavery. Step through the years to compare the Union advance with Confederate control.',
  {
    source: 'civil',
    participants: ['Union', 'Confederate States'],
    aliases: ['US Civil War', 'Confederacy'],
  },
)
record(
  'sumter',
  'civil',
  'Battle',
  'Fort Sumter',
  1861,
  1861,
  [-79.87, 32.75],
  4,
  'Confederate batteries opened fire on the federal garrison in Charleston Harbor.',
  { source: 'sumter', when: '12 April 1861', precision: 'day' },
)
record(
  'mississippi',
  'civil',
  'Campaign',
  'Mississippi River campaign',
  1862,
  1863,
  [-90.9, 32.35],
  3,
  'Union forces moved downriver and upriver from New Orleans to cut the Confederacy in two.',
  { source: 'vicksburg' },
)
record(
  'orleans',
  'mississippi',
  'Event',
  'Capture of New Orleans',
  1862,
  1862,
  [-90.07, 29.95],
  3,
  'Union naval forces passed the forts below the city and took control of the lower river.',
  { source: 'civil' },
)
record(
  'vicksburg',
  'mississippi',
  'Siege',
  'Siege of Vicksburg',
  1863,
  1863,
  [-90.88, 32.35],
  4,
  'Vicksburg surrendered in July. The fall of Port Hudson soon afterwards opened the Mississippi to Union traffic.',
  { when: 'May–July 1863', precision: 'month', radius: 7 },
)
record(
  'march',
  'civil',
  'Campaign',
  'Sherman’s March to the Sea',
  1864,
  1864,
  [-81.09, 32.08],
  3,
  'Sherman’s army marched from Atlanta to Savannah. The map marks its destination and does not treat the whole route as occupied.',
  { source: 'march', when: 'November–December 1864', precision: 'month' },
)
record(
  'lee',
  'civil',
  'Event',
  'Surrender at Appomattox',
  1865,
  1865,
  [-78.8, 37.38],
  4,
  'Robert E. Lee surrendered the Army of Northern Virginia to Ulysses S. Grant. Other Confederate forces surrendered later.',
  {
    source: 'lee',
    when: '9 April 1865',
    precision: 'day',
    participants: ['Robert E. Lee', 'Ulysses S. Grant'],
  },
)
record(
  'ww1',
  null,
  'Conflict',
  'First World War',
  1914,
  1918,
  [14, 48],
  5,
  'Explore five theatres. The January overlays cover selected fronts. Battles and campaigns are dated within the displayed year.',
  {
    source: 'west',
    participants: ['Allies', 'Central Powers'],
    aliases: ['WWI', 'WW1', 'World War I', 'World War One', 'World War 1', 'Great War'],
  },
)
record(
  'sarajevo',
  'ww1',
  'Event',
  'Assassination of Franz Ferdinand',
  1914,
  1914,
  [18.428, 43.858],
  5,
  '',
  {
    existing: true,
    source: 'sarajevo',
    participants: ['Franz Ferdinand', 'Sophie, Duchess of Hohenberg', 'Gavrilo Princip'],
    when: '28 June 1914',
    precision: 'day',
  },
)
for (const [id, title, start, x, y, parties, note] of [
  [
    'west',
    'Western Front',
    1914,
    3.8,
    49.8,
    ['France', 'British Empire', 'Belgium', 'German Empire'],
    'The front stretched from the North Sea to Switzerland. Hatching follows the approximate German occupation each January.',
  ],
  [
    'east',
    'Eastern Front',
    1914,
    23.5,
    53,
    ['Russian Empire', 'German Empire', 'Austria-Hungary'],
    'The maps cover selected occupied sectors of Poland and the Baltic region. The southern front is incomplete.',
  ],
  [
    'italy',
    'Italian Front',
    1915,
    12.9,
    46.1,
    ['Italy', 'Austria-Hungary', 'German Empire'],
    'Fighting along the Isonzo shifted west to the Piave after Caporetto.',
  ],
  [
    'palestine',
    'Palestine campaign',
    1917,
    34.9,
    31.65,
    ['Egyptian Expeditionary Force', 'Ottoman Empire'],
    'The British-led advance from Sinai reached Jerusalem in 1917.',
  ],
  [
    'africa',
    'East African campaign',
    1914,
    37,
    -6,
    ['German Empire', 'British Empire', 'Belgium', 'Portugal'],
    'Mobile operations extended into Portuguese East Africa and Northern Rhodesia. Only selected events are located here.',
  ],
])
  record(id, 'ww1', 'Theatre', title, start, 1918, [x, y], 4, note, {
    source: id,
    participants: parties,
  })
record(
  'marne',
  'west',
  'Battle',
  'First Battle of the Marne',
  1914,
  1914,
  [3.2, 48.95],
  4,
  'The Allied counterattack checked the German advance toward Paris.',
  { precision: 'month', when: 'September 1914' },
)
record('somme', 'west', 'Battle', 'Battle of the Somme', 1916, 1916, [2.73, 50.02], 4, '', {
  existing: true,
  precision: 'month',
  when: 'July–November 1916',
})
record(
  'verdun',
  'west',
  'Battle',
  'Battle of Verdun',
  1916,
  1916,
  [5.38, 49.2],
  4,
  'French and German forces fought for the heights and forts around Verdun. The circle is schematic.',
  { radius: 14 },
)
record(
  'armistice',
  'west',
  'Event',
  'Armistice at Compiègne',
  1918,
  1918,
  [2.91, 49.43],
  5,
  'The armistice ended fighting on the Western Front. The atlas switches to its postwar reference map in 1919.',
  { when: '11 November 1918', precision: 'day' },
)
record(
  'warsaw',
  'east',
  'Event',
  'Fall of Warsaw',
  1915,
  1915,
  [21.01, 52.23],
  4,
  'German forces entered Warsaw during the Russian retreat.',
  { when: 'August 1915', precision: 'month' },
)
record(
  'riga',
  'east',
  'Event',
  'Capture of Riga',
  1917,
  1917,
  [24.11, 56.95],
  3,
  'German troops occupied Riga during the Baltic offensive.',
  { when: 'September 1917', precision: 'month' },
)
record(
  'caporetto',
  'italy',
  'Battle',
  'Battle of Caporetto',
  1917,
  1917,
  [13.58, 46.25],
  4,
  'The Austro-German breakthrough forced the Italian army back toward the Piave.',
  { radius: 10 },
)
record(
  'jerusalem',
  'palestine',
  'Event',
  'Capture of Jerusalem',
  1917,
  1917,
  [35.22, 31.78],
  4,
  'Jerusalem fell to British-led forces after the breakthrough at Gaza and Beersheba.',
  { when: 'December 1917', precision: 'month' },
)
record(
  'tanga',
  'africa',
  'Battle',
  'Battle of Tanga',
  1914,
  1914,
  [39.1, -5.07],
  3,
  'German colonial forces repelled a British-Indian landing.',
  { when: '3–5 November 1914', precision: 'day' },
)
record(
  'dar',
  'africa',
  'Event',
  'Capture of Dar es Salaam',
  1916,
  1916,
  [39.28, -6.82],
  3,
  'Allied forces occupied the port while the campaign continued inland.',
)

// Each row supersedes one sector. Untouched sectors retain their last state.
// A null controller removes the overlay and reveals the reference map.
class ControlLedger {
  constructor() {
    this.history = new Map()
    this.cache = new Map()
  }
  set(sector, effective, eventId, previous, power, parts, options = {}) {
    const history = this.history.get(sector) ?? []
    const last = history.at(-1)
    if (
      !chronicles.has(eventId) ||
      !Number.isInteger(effective) ||
      effective === 0 ||
      (last && (effective <= last.effective || last.power !== previous)) ||
      (power && !parts?.length)
    )
      throw new Error('Invalid change ' + sector)
    history.push({
      sector,
      effective,
      eventId,
      previous,
      power,
      parts,
      coverage: 'Approximate',
      uncertaintyKm: null,
      occupied: true,
      ...options,
    })
    this.history.set(sector, history)
    this.cache.clear()
  }
  at(year) {
    if (this.cache.has(year)) return this.cache.get(year)
    const result = []
    for (const history of this.history.values()) {
      const change = history.findLast((row) => row.effective <= year)
      if (!change?.power) continue
      const {
        sector,
        effective,
        eventId,
        power,
        point = null,
        name = power,
        note = chronicles.get(eventId).note,
      } = change
      result.push({
        ...change,
        name,
        displayName: name,
        note,
        point,
        alpha: 1,
        primary: !!point,
        id: sector + effective,
      })
    }
    if (this.cache.size >= 12) this.cache.delete(this.cache.keys().next().value)
    this.cache.set(year, result)
    return result
  }
}
const ledger = new ControlLedger()
for (const [sector, effective, id, people] of [
  ['eastGaul', -57, 'g58', 'Eastern Gaul'],
  ['belgae', -56, 'g57', 'Belgae'],
  ['armorica', -55, 'g56', 'Armorica'],
  ['aquitania', -55, 'g56', 'Aquitania'],
  ['centralGaul', -51, 'alesia', 'Central Gaul'],
]) {
  const parts = sectors[sector]
  // Prevent the interpolated 1 BCE map from colouring unconquered Gaul.
  ledger.set(sector, -100, 'gaul', null, people, parts, {
    occupied: false,
    tint: '#92aa80',
    note: 'Independent communities. This sector masks the later Roman map. Its edges are illustrative.',
  })
  ledger.set(sector, effective, id, people, 'Roman Republic', parts, {
    name: 'Roman influence · ' + people,
    note: 'Approximate reach of Roman power after the campaign. Local resistance continued. These sectors do not trace administrative boundaries.',
  })
  ledger.set(sector, -50, 'g50', 'Roman Republic', 'Roman Republic', parts, {
    occupied: false,
    name: 'Roman rule in Gaul',
    note: 'Generalized extent after the main campaigns. Local administration varied.',
  })
  ledger.set(sector, -1, 'gaul', 'Roman Republic', null, null)
}
const civilNotes = [
  'South Carolina had seceded in December 1860. The Confederacy had yet to form and Fort Sumter remained under federal control.',
  'Eleven states had seceded. Union forces held much of northwestern Virginia and a few coastal positions.',
  'Union forces had taken Nashville, Memphis and New Orleans. Vicksburg remained in Confederate hands.',
  'The fall of Vicksburg and Port Hudson gave the Union control of the Mississippi, splitting Confederate territory.',
  'Union forces had taken Savannah and repelled the Confederate advance on Nashville. The main Confederate armies surrendered that spring.',
]
civilNotes.forEach((note, i) =>
  ledger.set(
    'civil',
    1861 + i,
    ['civil', 'sumter', 'orleans', 'vicksburg', 'march'][i],
    i === 0 ? 'United States' : i === 1 ? 'South Carolina' : 'Confederate States',
    i ? 'Confederate States' : 'South Carolina',
    civilWar[1861 + i],
    {
      occupied: !!i,
      point: i ? [-84.4, 32.7] : [-80.9, 34],
      note: note + ' Border-state campaigns and small garrisons are omitted.',
    },
  ),
)
ledger.set('civil', 1866, 'lee', 'Confederate States', null, null)
for (let y = 1915; y <= 1918; y++) {
  ledger.set(
    'west',
    y,
    'west',
    y === 1915 ? 'France, Belgium and Luxembourg' : 'German Empire',
    'German Empire',
    fronts['west' + y],
    { name: 'German occupation', note: 'Approximate Western Front in France, Belgium and Luxembourg.' },
  )
  ledger.set(
    'east',
    y,
    'east',
    y === 1915 ? 'Russian Empire' : 'Central Powers',
    'Central Powers',
    sectors['east' + y],
    { name: 'Central Powers · eastern occupation', tint: '#827497' },
  )
}
ledger.set('piave', 1918, 'caporetto', 'Italy', 'Central Powers', sectors.piave, {
  name: 'Occupation east of the Piave',
  tint: '#827497',
})
ledger.set('palestine', 1918, 'jerusalem', 'Ottoman Empire', 'British Empire', sectors.palestine, {
  name: 'British-led advance',
  tint: '#d87582',
})
for (const sector of ['west', 'east', 'piave', 'palestine'])
  ledger.set(sector, 1919, 'ww1', ledger.at(1918).find((c) => c.sector === sector).power, null, null)
