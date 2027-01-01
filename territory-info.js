// Some source links denote shared palettes, unions or administrations.
// A colour match alone does not establish a colonial relationship.
const solidAffiliations = new Set([
  'East Prussia',
  'Far Eastern SSR',
  'United Kingdom of Great Britain and Ireland',
  'Kingdom of Italy',
  'Hanover',
  'Mecklenburg-Strelitz',
  'Kingdom of Ireland',
  'Finnmark',
  'Sardinia',
  'Kingdom of Sardinia',
  'Sicily',
  'Naples',
  'Milan',
  'Franche-Comté',
  'Iceland',
  'Saar Protectorate',
  'South Africa',
  'Dominion of Newfoundland',
  'Fezzan (Frech Lybia)',
  'Cyraneica (UK Lybia)',
  'Tripolitana (UK Lybia)',
  'Mandatory Palestine (GB)',
  'Syria (France)',
  'Mesopotamia (GB)',
  'Ethiopia (Italy)',
])
const offshoreColonies = new Set([
  'Bermuda',
  'Saint Helena',
  'French Polynesia',
  'New Caledonia',
  'Falkland Islands',
  'British Virgin Islands',
  'Cayman Islands',
  'Montserrat',
  'Pitcairn Islands',
  'Wallis and Futuna',
  'Saint Pierre and Miquelon',
  'South Georgia and the Islands',
  'Cabo Verde',
  'Guam',
  'Malta',
  'The Bahamas',
  'Fiji',
])

function territoryLabel(name, year) {
  if (name === 'United Kingdom of Great Britain and Ireland' && year > 1922) return 'United Kingdom'
  if (name === 'Congo' && year <= 1900) return 'Kingdom of Kongo'
  if (name === 'Zaire' || name === 'Zaire (Belgium)' || name === 'Belgian Congo') {
    if (year < 1909) return 'Congo Free State'
    if (year < 1961) return 'Belgian Congo'
    if (year >= 1972 && year < 1998) return 'Zaire'
    return 'Democratic Republic of the Congo'
  }
  if (name === 'Congo' || name === 'Congo (France)')
    return year < 1961 ? 'French Congo' : 'Republic of the Congo'
  return appearance(name, year, zoneColor(name)).label
}

function territoryStyle(name, year, date, islandOwner) {
  const displayName = territoryLabel(name, year)
  if (name === 'Danzig' && (year < 1921 || year >= 1940))
    return { displayName, colonyOf: null, color: mapColor('Germany', year, date) }
  const owner = affiliations[baseMapYear(date)]?.[name]
  let colonyOf = owner && !solidAffiliations.has(name) ? owner : null
  if (!owner && islandOwner && islandOwner !== name && offshoreColonies.has(name)) colonyOf = islandOwner
  // Use 1 January status for both frames of the independence transitions.
  if (displayName === 'Belgian Congo') colonyOf = 'Belgium'
  if (displayName === 'French Congo') colonyOf = 'France'
  if (displayName === 'Congo Free State') return { displayName, colonyOf: null, color: '#87a960' }
  if (year >= 1946 && ['Guadeloupe', 'Martinique', 'French Guiana'].includes(name)) colonyOf = null
  if (year >= 1954 && name === 'Greenland') colonyOf = null
  if (year >= 1953 && name === 'Puerto Rico') colonyOf = null
  if (name === 'Hong Kong' && year >= 1998) colonyOf = null
  const successor = colonialSuccessors[name] ?? displayName
  // The end of colonial control can differ from a declaration of independence.
  const independence = endOfControl[successor] ?? stateStarts[successor]
  const released = colonyOf && independence && year > independence
  if (released)
    return {
      displayName: successor,
      colonyOf: null,
      color: Territory.forRegion(successor, 2010).colorAt(year),
    }
  const color = colonyOf ? mapColor(colonyOf, year, date) : mapColor(name, year, date)
  return { displayName, colonyOf, color }
}

function periodYear(y) {
  return y == null ? 'present' : y < 0 ? -y + ' BCE' : String(y)
}
function periodText(start, end, prefix = '') {
  return prefix + periodYear(start) + (start === end ? '' : ' – ' + periodYear(end))
}

// A map series only documents sightings. Do not equate its first or last
// record with a state's foundation or dissolution, or bridge gaps in the series.
function mapCoverage(area, dates, store) {
  const first = dates.indexOf(baseMapYear(area.date))
  if (first < 0) return periodYear(area.date)
  const listed = (date) => {
    if (area.island)
      return Object.keys(store.readIslands(date)).some((k) => k.split('|')[0] === area.name)
    return store.readRows(date).some((r) => r[0] === area.name)
  }
  let start = first,
    end = first
  while (start > 0 && listed(dates[start - 1])) start--
  while (end + 1 < dates.length && listed(dates[end + 1])) end++
  return periodText(dates[start], dates[end])
}

function territoryPeriod(area, date, store) {
  const name = area.displayName
  let historic = historicalPeriods[name]
  if (name === 'Germany' && date >= 1871 && date <= 1918) historic = historicalPeriods['German Empire']
  if (name === 'Germany' && date > 1918 && date < 1933) historic = [1918, 1933, 'weimar']
  if (name === 'India' && area.colonyOf === 'United Kingdom') historic = historicalPeriods['British Raj']
  // A coarse or blended frame may retain an earlier or later state's name.
  // Show the evidence available for that frame when it falls outside the period.
  if (historic && date >= historic[0] && date <= historic[1]) {
    const [start, end, source, prefix] = historic
    const references = {
      imperial: ['factbook', 'soviet'],
      raj: ['crown', 'raj'],
      soviet: ['factbook', 'soviet'],
      austria: ['factbook', 'austria'],
      belgian: ['freeState', 'belgian'],
    }
    const sources = references[source] ?? [source]
    return { range: periodText(start, end, prefix), sources }
  }
  const key = name === 'United States of America' || name === 'Union' ? 'United States' : name
  const start = stateStarts[key]
  if (!area.colonyOf && Number.isInteger(start) && date >= start) {
    const [milestone, source] = modernMilestones[key] ?? [null, 'factbook']
    return { range: periodText(start, null), milestone, sources: [source] }
  }
  return {
    range: mapCoverage(
      area,
      store.dates.filter((y) => baseMapYear(y) === y),
      store,
    ),
    coverage: true,
    sources: [],
  }
}

function mapSources(area, period, plan) {
  const sources = []
  const dates = new Set(plan.frames.map((frame) => baseMapYear(frame.date)))
  const frontier =
    [1920, 1930, 1938].includes(area.date) &&
    ['Germany', 'Poland', 'East Prussia', 'Danzig'].includes(area.name)
  if (frontier) dates.add(1930)
  for (const date of dates) {
    const file = 'world_' + (date < 0 ? 'bc' + -date : date) + '.geojson'
    sources.push([
      'Historical Basemaps · ' + periodYear(date),
      'https://github.com/aourednik/historical-basemaps/blob/master/geojson/' + file,
    ])
  }
  if (area.evidence?.homeland) {
    sources.push([
      'Native Land Digital · Interpreting territory maps',
      'https://native-land.ca/about/what-we-map',
    ])
    if (area.name === 'Osage')
      sources.push([
        'National Park Service · Osage settlement and hunting areas',
        'https://www.nps.gov/parkhistory/online_books/buff/cultural_affiliation.pdf#page=76',
      ])
  }
  if (frontier) sources.push(dateReferences.eastPrussia, dateReferences.upperSilesia)
  if (area.name === 'Danzig') sources.push(dateReferences.danzig)
  if (area.island || (area.date === 2012 && ['Sudan', 'South Sudan'].includes(area.name)))
    sources.push([
      'Natural Earth · Country boundaries',
      'https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-0-countries/',
    ])
  if (area.island)
    sources.push([
      'Natural Earth · Land outlines',
      'https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/',
    ])
  if (
    area.date >= 1945 &&
    ['Germany', 'France', 'Switzerland', 'West Germany', 'Liechtenstein'].includes(area.name)
  )
    sources.push([
      'Natural Earth · Rhine alignment',
      'https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/',
    ])
  const references = period.sources.map((key) => dateReferences[key])
  if (area.name === 'Viceroyalty of New Granada' && area.displayName === 'Colombia')
    references.push(dateReferences.colombia)
  return { maps: sources, dates: references }
}
