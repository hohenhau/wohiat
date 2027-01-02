const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const {
  homelandRows,
  buildTerritories,
  territoryStore,
  RegionGrid,
  viewBounds,
  encodeView,
  decodeView,
  peopleData,
  personColor,
} = vm.runInNewContext(
  [
    'temporal',
    'data/homelands',
    'territories',
    'spatial',
    'time',
    'views',
    'data/people',
    'person-style',
  ]
    .map((name) => fs.readFileSync(__dirname + '/../' + name + '.js', 'utf8'))
    .join('\n') +
    ';({homelandRows,buildTerritories,territoryStore,RegionGrid,viewBounds,encodeView,decodeView,peopleData,personColor})',
  { URLSearchParams },
)
const square = (name, x, precision = 3, metadata = {}) => [
  name,
  precision,
  [x, 0],
  [
    [
      [
        [x, 0],
        [x + 1, 0],
        [x + 1, 1],
        [x, 1],
      ],
    ],
  ],
  metadata,
]

test('two precise neighbours use one immutable edge in opposite directions, scoped to a date', () => {
  const rows = [square('A', 0), square('B', 1)]
  const before = JSON.stringify(rows)
  const [a, b] = buildTerritories(rows, 1900)
  assert.equal(a.shared.length, 1)
  assert.equal(a.shared[0].segment, b.shared[0].segment)
  assert.notEqual(a.shared[0].reversed, b.shared[0].reversed)
  assert.equal(a.parts[0][0][1], b.parts[0][0][0])
  assert.ok(Object.isFrozen(a.parts[0][0][1]))
  assert.notEqual(a.shared[0].segment.id, buildTerritories(rows, 1910)[0].shared[0].segment.id)
  assert.equal(JSON.stringify(rows), before)
})
test('competing, approximate, near and three-way edges are never automatically shared', () => {
  const a = square('A', 0),
    b = square('B', 1)
  for (const other of [
    square('C', 1, 2),
    square('D', 1.001),
    square('Disputed land', 1),
    ...['independent', 'uncertain', 'disputed'].map((key) => square('B', 1, 3, { [key]: true })),
  ]) {
    const [first, second] = buildTerritories([a, other], 2000)
    assert.equal(first.shared.length + second.shared.length, 0)
    assert.equal(second.parts, other[3])
  }
  for (const rows of [
    [a, b, square('C', 1)],
    [b, square('C', 1, 2), a],
  ]) {
    assert.ok(buildTerritories(rows, 1900).every((r) => !r.shared.length))
  }
})
test('four recent snapshots stay cached and independent outlines bypass geographical edits', () => {
  const source = [square('A', 0, 3, { disputed: true, source: 'account A' })]
  const store = territoryStore(
    [],
    () => source,
    () => ({}),
    () => [square('B', 1)],
  )
  const first = store.snapshot(1)
  assert.equal(first[0].evidence.source, 'account A')
  assert.equal(first[0].parts, source[0][3])
  for (const year of [2, 3, 4, 1, 5]) store.snapshot(year)
  assert.equal(store.snapshot(1), first)
  const previous = store.snapshot(3)
  for (const year of [6, 7, 8, 9]) store.snapshot(year)
  assert.notEqual(store.snapshot(3), previous)
})
test('coarse grid keeps the pan margin, wrapped regions and polar views', () => {
  const regions = {
    near: [
      [7, 0],
      [8, 1],
    ],
    distant: [
      [40, 0],
      [60, 1],
    ],
    wrapped: [
      [175, -1],
      [-175, 1],
    ],
    pole: [
      [-159, 88],
      [-156, 89],
    ],
  }
  const grid = new RegionGrid(Object.keys(regions), (key) => regions[key])
  assert.equal(viewBounds(0, 0, 500, 500, 300, 160), null)
  const near = grid.query(viewBounds(0, 0, 3000, 300, 200, 160))
  assert.ok(near.has('near') && !near.has('distant'))
  for (const lon of [-179, 179, 541])
    assert.ok(grid.query(viewBounds(lon, 0, 5000, 350, 240, 160)).has('wrapped'))
  assert.ok(grid.query(viewBounds(30, 89, 5000, 350, 240, 160)).has('pole'))
})
const configs = {
  human: { start: -10000, end: 2026, steps: [1, 5] },
  deep: { start: -250000000, end: 0, steps: [1, 2] },
}
const params = {
  mode: 'human',
  year: -334,
  lon: 370,
  lat: 50,
  zoom: 8.1,
  level: 1,
  layers: { terrain: true, people: true, satellite: false },
  person: 'alexander',
}
const decode = (text) => decodeView(text, configs, Object.keys(params.layers))
test('portable links round-trip BCE, selected person, layers, camera and geological dates', () => {
  const code = encodeView(params)
  const view = decode('https://example.org/map/' + code)
  assert.equal(view.person, params.person)
  assert.equal(view.date, -334)
  assert.deepEqual(Array.from(view.center), [10, 50])
  assert.equal(view.magnification, 8.1)
  assert.equal(view.level, 1)
  assert.deepEqual({ ...view.layers }, params.layers)
  assert.equal(decode(encodeView({ ...params, mode: 'deep', year: -11000 })).date, -11000)
  assert.equal(decode(encodeView({ ...params, year: 2040 })).date, 2026)
})
test('malformed, incomplete and unsupported view inputs cannot alter the viewer', () => {
  const valid = encodeView(params)
  for (const invalid of [
    '',
    '#v=1',
    valid.replace('v=1', 'v=2'),
    valid.replace('human', 'constructor'),
    valid.replace('lat=50', 'lat=NaN'),
    valid.replace('zoom=8.1', 'zoom=0'),
    valid.replace('level=1', 'level=99'),
    valid.replace('year=-334', 'year='),
    valid.replace('terrain', 'terrain,satellite'),
  ])
    assert.equal(decode(invalid), null)
})
test('each biography has a distinct colour independent of display name and sort order', () => {
  const colors = peopleData.map(personColor)
  assert.equal(new Set(colors).size, peopleData.length)
  peopleData.forEach((p, i) => assert.equal(personColor({ ...p, name: 'Renamed' }), colors[i]))
})

test('homelands keep their names and evidence without being joined as surveyed borders', () => {
  const rows = ['Osage', 'Iowa', 'South Carolina'].map((name, i) => {
    const row = square(name, i)
    row[2] = [-95, 37]
    return row
  })
  const corrected = homelandRows(rows, 1715)
  const [osage, iowa, colony] = buildTerritories(corrected, 1715)
  assert.equal(osage.precision, 1)
  assert.equal(osage.evidence.sourcePrecision, 3)
  assert.equal(osage.shared.length, 0)
  assert.ok(osage.independent && iowa.independent)
  assert.equal(colony.precision, 3)
  assert.equal(rows[0][1], 3)
  assert.equal(homelandRows(rows, 2010), rows)
})

test('territory type and evidence of boundary precision can vary independently', () => {
  const [documented, broad, soft, sharp] = buildTerritories(
    [
      square('Surveyed', 0, 3, { territoryType: 'homeland', boundaryPrecision: 3 }),
      square('Cultural area', 1, 3, { territoryType: 'culture' }),
      square('Reconstructed kingdom', 2, 3, { territoryType: 'polity', boundaryPrecision: 1 }),
      square('Modern', 3),
    ],
    1815,
  )
  assert.equal(documented.edgeStyle, 'sharp')
  assert.equal(broad.edgeStyle, 'diffuse')
  assert.equal(soft.edgeStyle, 'soft')
  assert.equal(sharp.edgeStyle, 'sharp')
  assert.ok(broad.independent && soft.independent)
})
