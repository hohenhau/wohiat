const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path')
const test = require('node:test'),
  assert = require('node:assert/strict')
const source = ['temporal', 'data/people', 'features', 'data/boundaries', 'data/plates', 'data/earth']
  .map((f) => fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8'))
  .join('\n')
const { features, boundaries, plates, earthImage, snapshotAt } = vm.runInNewContext(
  source + '\n;({features,boundaries,plates,earthImage,snapshotAt})',
)
test('all deep time frames contain coastlines', () => {
  for (let t = 0; t <= 250; t += 10) assert.ok(plates[t].length > 500)
})
test('historical snapshots and named regions', () => {
  assert.equal(Object.keys(boundaries).length, 53)
  assert.ok(boundaries[100].some((a) => a[0] === 'Roman Empire'))
  for (let date of Object.keys(boundaries)) {
    const map = snapshotAt(Number(date))
    const consolidated = { 1914: 1, 1920: 2, 1930: 1 }
    assert.equal(map.length, boundaries[date].length - (consolidated[date] ?? 0))
    assert.ok(map.length)
    for (let [name, , point, parts] of map) {
      assert.ok(name && parts.length && point.every(Number.isFinite))
    }
  }
})
test('features have bounded positions and explicit validity', () => {
  for (let f of features) {
    assert.ok(f.visible(f.startTime) && f.visible(f.endTime ?? 2026))
    assert.ok(!f.visible(f.startTime - 1))
    if (f.endTime !== null) assert.ok(!f.visible(f.endTime + 1))
    for (const point of f.coordinates) assert.ok(point.interval(f))
    if (f.shape === 'area') assert.ok(f.path(f.startTime).length >= 3)
  }
  const darwin = features.find((f) => f.name === 'Charles Darwin')
  assert.equal(darwin.location(1870).point.endTime, 1842)
  assert.equal(darwin.location(1870).status, 'last known')
  assert.equal(darwin.location(1831).status, 'recorded')
  assert.equal(darwin.location(1833).status, 'last known')
  assert.equal(darwin.location(1834).point.startTime, 1834)
})
test('surface is an embedded JPEG', () => assert.match(earthImage, /^data:image\/jpeg;base64,\/9j/))
test('Down House is context on Darwin’s life path, not a forty-year location observation', () => {
  const life = features.find((f) => f.name === 'Charles Darwin')
  const [home] = life.residences
  assert.equal(home.stop.point, life.location(1842).point)
  assert.ok(home.period.visible(1870))
  assert.equal(life.location(1870).status, 'last known')
  assert.equal(life.location(1882).status, 'recorded')
  assert.ok(life.path(1870).length > 1)
  assert.equal(features.filter((f) => f.name === 'Down House').length, 0)
  for (const person of features.filter((f) => f.layer === 'people'))
    assert.ok(person.stops.every((stop) => stop.label))
})
test('the physical map is an SVG with independent terrain and water', () => {
  const svg = vm.runInNewContext(
    fs.readFileSync(path.join(__dirname, '../data/atlas.js'), 'utf8') + '\n;atlasSVG',
  )
  for (const layer of [
    'land',
    'sea',
    'lakes',
    'terrain',
    'deserts',
    'tundra',
    'glaciers',
    'elevation-1500',
  ])
    assert.ok(svg.includes('id="' + layer + '"'))
  assert.doesNotMatch(svg, /<image|data:image/)
})
test('both 1945 bombings appear as separate dated events with schematic areas', () => {
  const events = features.filter((f) => f.name.startsWith('Atomic bombing of '))
  assert.equal(events.length, 2)
  for (const [city, day] of [
    ['Hiroshima', 6],
    ['Nagasaki', 9],
  ]) {
    const f = events.find((item) => item.name.endsWith(city))
    assert.ok(f.visible(1945) && !f.visible(1944) && !f.visible(1946))
    assert.equal(f.layer, 'events')
    assert.equal(f.shape, 'area')
    assert.ok(f.note.startsWith(day + ' August 1945') && f.note.includes('2 km'))
  }
})
