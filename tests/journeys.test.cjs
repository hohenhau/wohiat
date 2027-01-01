const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  vm = require('node:vm')
const { coloredRuns, routeColor, features, visibleLegs, lifeLegs, canalsAt, canals, urbanGeometry } =
  vm.runInNewContext(
    [
      'vendor/d3-array',
      'vendor/d3-geo',
      'morph',
      'person-style',
      'temporal',
      'data/people',
      'features',
      'journeys',
      'data/urban-0',
      'data/urban-1',
      'data/canals',
      'infrastructure',
    ]
      .map((n) => fs.readFileSync(__dirname + '/../' + n + '.js', 'utf8'))
      .join('\n') +
      ';({coloredRuns,routeColor,features,visibleLegs,lifeLegs,canalsAt,canals,urbanGeometry})',
    { atob, sphericalRing: (points) => [points] },
  )
const people = features.filter((f) => f.stops)
test('only adjacent journeys appear while alive, with a dotted onward trip', () => {
  for (const f of people) {
    assert.equal(visibleLegs(f, f.startTime - 1, true).length, 0)
    assert.equal(visibleLegs(f, f.endTime + 1, true).length, 0)
    assert.ok(visibleLegs(f, f.startTime).every((l) => l.future))
    assert.ok(visibleLegs(f, f.endTime).every((l) => !l.future))
    for (let i = 1; i < f.coordinates.length - 1; i++) {
      const date = f.coordinates[i].startTime
      const links = visibleLegs(f, date)
      assert.ok(links.some((l) => l.index === i && !l.future))
      assert.ok(links.every((l) => l.index === i || (l.index === i + 1 && l.future)))
      assert.equal(visibleLegs(f, date, true).length, lifeLegs(f).length)
    }
  }
  const darwin = people.find((f) => f.name === 'Charles Darwin')
  const links = visibleLegs(darwin, 1833)
  assert.ok(links.some((l) => l.mode === 'sea' && l.future))
  assert.ok(links.some((l) => l.mode === 'sea' && !l.future))
})
test('continuous transfers and short dateline crossings', () => {
  for (const person of people) {
    let last = person.coordinates[0].position
    for (const leg of lifeLegs(person)) {
      const line = leg.geometry.coordinates
      assert.deepEqual(line[0], last)
      for (let i = 1; i < line.length; i++) {
        const delta = Math.abs(line[i - 1][0] - line[i][0])
        assert.ok(Math.min(delta, 360 - delta) < 0.5)
      }
      last = line.at(-1)
    }
    assert.deepEqual(last, person.coordinates.at(-1).position)
  }
})
test('infrastructure is independent of rivers and canal opening years are inclusive', () => {
  assert.equal(urbanGeometry().coordinates.length, 2143)
  assert.equal(canalsAt(1800).length, 0)
  for (const canal of canals) {
    assert.ok(canal.geometry.coordinates.length > 0)
    assert.ok(!canalsAt(canal.opened - 1).includes(canal))
    assert.ok(canalsAt(canal.opened).includes(canal))
  }
  assert.ok(canalsAt(1869).some((c) => c.name === 'Suez Canal'))
  assert.ok(!canalsAt(1913).some((c) => c.name === 'Panama Canal'))
})

test('full-life colours follow stop order without changing route geometry', () => {
  for (const life of people) {
    const stops = life.stops.map((_, i) => routeColor(life, i))
    assert.equal(new Set(stops).size, stops.length)
    const runs = coloredRuns(life)
    assert.equal(coloredRuns(life), runs)
    const colors = new Set()
    for (const { geometry } of lifeLegs(life)) {
      const parts = runs.get(geometry)
      const points = [geometry.coordinates[0]]
      for (const { color, line } of parts) {
        assert.match(color, /^#[a-f0-9]{6}$/)
        colors.add(color)
        assert.deepEqual(line.coordinates[0], points.at(-1))
        points.push(...line.coordinates.slice(1))
      }
      assert.deepEqual(Array.from(geometry.coordinates), points)
    }
    assert.ok(colors.size > stops.length)
  }
})
