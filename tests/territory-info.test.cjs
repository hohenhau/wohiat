const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const {
  territoryStyle,
  territoryPeriod,
  mapSources,
  transitionPlan,
  store,
  dateReferences,
  historicalPeriods,
  modernMilestones,
} = vm.runInNewContext(
  [
    'temporal',
    'morph',
    'data/boundaries',
    'data/restored',
    'data/modern',
    'data/interwar',
    'data/sudan',
    'data/affiliations',
    'data/neighbours',
    'data/periods',
    'territory-info',
  ]
    .map((n) => fs.readFileSync(__dirname + '/../' + n + '.js', 'utf8'))
    .join('\n') +
    ';const years=snapshotDates(); const store={dates:years,readRows:snapshotRows};({territoryStyle,territoryPeriod,mapSources,transitionPlan,store,dateReferences,historicalPeriods,modernMilestones})',
)
function card(name, year) {
  const plan = transitionPlan(year)
  const date = plan.selected
  const area = { name, date, ...territoryStyle(name, year, date) }
  const period = territoryPeriod(area, year, store)
  return { ...area, ...period, links: mapSources(area, period, plan) }
}
test('territory dates and frame provenance remain separate', () => {
  const russia = card('Russia', 2026)
  assert.equal(russia.range, '1991 – present')
  assert.match(russia.links.maps[0][1], /world_2010.geojson$/)
  assert.match(russia.links.dates[0][1], /un.org/)
  assert.equal(card('Lunda', 1830).coverage, true)
  assert.equal(card('Roman Empire', 100).range, '27 BCE – 476')
  for (const [displayName, [start]] of Object.entries(historicalPeriods)) {
    const period = territoryPeriod({ displayName }, start, store)
    assert.ok(period.sources.length)
    for (const source of period.sources) assert.ok(dateReferences[source], displayName)
  }
  for (const entry of Object.values(modernMilestones)) assert.ok(dateReferences[entry[1]], entry[1])
})
test('Kongo keeps one independent identity on both sides of the 1830s fade', () => {
  const name = 'Kingdom of Kongo'
  const colors = new Set()
  for (const date of [1815, 1878, 1880, 1900]) {
    assert.ok(store.readRows(date).some((r) => r[0] === name))
    const style = territoryStyle(name, date, date)
    assert.equal(style.colonyOf, null)
    colors.add(style.color)
  }
  assert.equal(colors.size, 1)
  const kongo = card(name, 1830)
  assert.equal(kongo.range, 'c. 1390 – 1914')
  assert.deepEqual(
    Array.from(kongo.links.maps, (m) => m[1].split('/').pop()),
    ['world_1815.geojson', 'world_1878.geojson'],
  )
})
test('stripes follow colonial control and stop after independence', () => {
  for (const [region, year, owner] of [
    ['British Raj', 1914, 'United Kingdom'],
    ['Zaire (Belgium)', 1938, 'Belgium'],
    ['Zaire', 1960, 'Belgium'],
    ['Congo', 1960, 'France'],
  ]) {
    const area = card(region, year)
    const parent = card(owner, year)
    assert.equal(area.colonyOf, owner)
    assert.equal(parent.colonyOf, null)
    assert.equal(area.color, parent.color)
  }
  assert.equal(territoryStyle('Bermuda', 1914, 1914, 'United Kingdom').colonyOf, 'United Kingdom')
  for (const region of ['Zaire', 'Congo']) {
    assert.equal(card(region, 1961).colonyOf, null)
    assert.equal(card(region, 1961).range, '1960 – present')
  }
  assert.notEqual(card('Zaire', 1961).color, card('Congo', 1961).color)
})

test('a sparse base map cannot extend Spanish colonial stripes into the 1830s', () => {
  for (const [region, end, successor] of [
    ['United Provinces of the Río de la Plata', 1816, 'Argentina'],
    ['Viceroyalty of New Granada', 1819, 'Colombia'],
    ['Viceroyalty of New Spain', 1821, 'Mexico'],
  ]) {
    assert.equal(territoryStyle(region, end, 1815).colonyOf, 'Spain')
    assert.equal(territoryStyle(region, end + 1, 1815).colonyOf, null)
    assert.equal(card(region, 1834).displayName, successor)
  }
})

test('East Prussia uses the German regime palette without colonial stripes', () => {
  for (const year of [1922, 1925, 1927, 1932, 1933, 1939]) {
    const east = card('East Prussia', year)
    assert.equal(east.color, card('Germany', year).color)
    assert.equal(east.colonyOf, null)
    assert.notEqual(east.color, card('Danzig', year).color)
    assert.ok(east.links.maps.some(([, url]) => url.endsWith('world_1930.geojson')))
  }
  assert.notEqual(card('East Prussia', 1932).color, card('East Prussia', 1933).color)
})

test('the colonial pattern ends independently of the governing colour', () => {
  assert.equal(territoryStyle('Greenland', 1919, 1920, 'Denmark').colonyOf, 'Denmark')
  assert.equal(territoryStyle('Greenland', 1954, 1960, 'Denmark').colonyOf, null)
})

test('East Indies label and map coverage survive alternate names and incomplete source rows', () => {
  const rows = store.readRows(1815)
  const indies = rows.filter((r) => r[0] === 'Dutch East Indies')
  assert.equal(indies.length, 1)
  assert.ok(indies[0][3].length >= 12)
  assert.ok(indies[0][3].every(([ring]) => ring.every(([x]) => x > 90)))
  assert.equal(rows.find((r) => r[0] === 'Cape Colony')[3].length, 2)
  const a = card('Dutch East Indies', 1815)
  const b = card('Netherlands Indies', 1878)
  assert.equal(b.displayName, a.displayName)
  assert.equal(a.range, b.range)
  assert.equal(a.colonyOf, 'Netherlands')
  assert.equal(b.colonyOf, a.colonyOf)
  assert.ok(a.links.maps.some(([, url]) => url.includes('searcharchives.bl.uk')))
})
