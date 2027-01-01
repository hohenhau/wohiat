const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  vm = require('node:vm')
const {
  controlAreas,
  transitionPlan,
  containsPoint,
  appearance,
  snapshotAt,
  snapshotRows,
  buildTerritories,
  mapColor,
  chronicles,
  ledger,
  ControlLedger,
  eventThreshold,
  matchingEvents,
  evidence,
} = vm.runInNewContext(
  [
    'temporal',
    'morph',
    'tests/support/field-morph',
    'data/boundaries',
    'data/central',
    'data/interwar',
    'data/modern',
    'data/sudan',
    'territories',
    'data/ukraine',
    'data/fronts',
    'data/affiliations',
    'data/neighbours',
    'data/civil-war',
    'data/people',
    'features',
    'data/sectors',
    'campaigns',
    'control',
  ]
    .map((n) => fs.readFileSync(__dirname + '/../' + n + '.js', 'utf8'))
    .join('\n') +
    ';const years=snapshotDates();({snapshotRows,buildTerritories,controlAreas,transitionPlan,containsPoint,appearance,snapshotAt,mapColor,chronicles,ledger,ControlLedger,eventThreshold,matchingEvents,evidence})',
)
function at(parts, x, y) {
  return parts.some((rings) => rings.filter((ring) => containsPoint(ring, x, y)).length % 2)
}
function power(y, x, yLat) {
  return controlAreas(y).find((a) => at(a.parts, x, yLat))?.power
}
test('January snapshots keep the two occupations distinct from sovereignty', () => {
  assert.equal(power(1914, 3.06, 50.63), undefined)
  for (const y of [1915, 1916, 1917, 1918]) {
    assert.equal(power(y, 3.06, 50.63), 'German Empire')
    assert.equal(power(y, 2.35, 48.86), undefined)
  }
  assert.equal(power(1939, 21.01, 52.23), undefined)
  for (const y of [1940, 1941]) {
    assert.equal(power(y, 21.01, 52.23), 'Germany')
    assert.equal(power(y, 24.03, 49.84), 'USSR')
  }
  assert.equal(power(1942, 24.03, 49.84), 'Germany')
  assert.equal(power(1945, 21.01, 52.23), 'Germany')
  assert.equal(power(1946, 21.01, 52.23), undefined)
  assert.equal(transitionPlan(1945).selected, 1938)
  assert.equal(transitionPlan(1946).selected, 1945)
})
test('France and Italy distinguish regime, occupation and liberation', () => {
  assert.equal(power(1940, 2.35, 48.86), undefined)
  assert.equal(power(1941, 2.35, 48.86), 'Germany')
  assert.equal(power(1942, 3.43, 46.13), 'Vichy France')
  assert.equal(power(1943, 3.43, 46.13), 'Germany')
  assert.equal(power(1945, 2.35, 48.86), undefined)
  const italy = (y) => appearance('Italy', y, '#8dbb66')
  assert.notEqual(italy(1922).color, italy(1923).color)
  assert.equal(italy(1943).label, 'Fascist Italy')
  assert.equal(italy(1944).label, 'Italy')
  assert.equal(power(1944, 12.49, 41.9), 'Italian Social Republic')
  assert.equal(power(1945, 12.49, 41.9), undefined)
  assert.equal(power(1945, 9.19, 45.46), 'Italian Social Republic')
})
test('Ukraine changes on the January after each documented shift', () => {
  for (const [x, y, first] of [
    [34.1, 44.95, 2015],
    [38.4, 48.34, 2016],
    [37.55, 47.1, 2023],
    [38, 48.59, 2024],
    [37.75, 48.14, 2025],
  ]) {
    assert.equal(power(first - 1, x, y), undefined)
    assert.equal(power(first, x, y), 'Russia')
  }
  assert.notDeepEqual(controlAreas(2025)[0].parts, controlAreas(2026)[0].parts)
  assert.equal(power(2026, 30.52, 50.45), undefined)
})
test('1825 uses shared 1815 borders and restores the missing Netherlands', () => {
  const source = snapshotAt(1815)
  assert.equal(transitionPlan(1825).selected, 1815)
  assert.ok(source.some(([name, , , parts]) => name === 'Netherlands' && at(parts, 4.9, 52.37)))
  const covered = source.filter(([name, , , parts]) => at(parts, 11.58, 48.14))
  assert.equal(covered.length, 1)
  assert.equal(covered[0][0], 'Bavaria')
})
test('Civil War control changes on 1 January and ends after the 1865 surrenders', () => {
  const south = 'Confederate States'
  assert.equal(power(1860, -81, 34), undefined)
  assert.equal(power(1861, -81, 34), 'South Carolina')
  assert.equal(power(1861, -86.78, 36.16), undefined)
  for (const [x, y, last] of [
    [-86.78, 36.16, 1862],
    [-90.06, 29.95, 1862],
    [-90.88, 32.35, 1863],
    [-81.09, 32.08, 1864],
    [-77.44, 37.54, 1865],
  ]) {
    assert.equal(power(last, x, y), south)
    assert.equal(power(last + 1, x, y), undefined)
  }
  assert.equal(power(1864, -96.8, 32.77), south)
  assert.equal(power(1864, -84.4, 32.7), south)
  assert.equal(power(1864, -77.04, 38.9), undefined)
  assert.equal(controlAreas(1866).length, 0)
})
test('Japan contrasts with Soviet territory across names and affiliations', () => {
  for (const y of [1920, 1930, 1938]) {
    const soviet = mapColor('USSR', y, y)
    for (const name of ['Japan', 'Imperial Japan', 'Empire of Japan']) {
      const japan = mapColor(name, y, y)
      const rgb = (c) => Buffer.from(c.slice(1), 'hex')
      assert.ok(Math.hypot(...Array.from(rgb(soviet), (v, i) => v - rgb(japan)[i])) > 140)
    }
  }
  assert.equal(mapColor('USSR', 1935, 1930), mapColor('Far Eastern SSR', 1935, 1930))
})
test('campaigns have sourced, dated parent links and independent significance', () => {
  for (const item of chronicles.values()) {
    if (item.parentId) {
      const parent = chronicles.get(item.parentId)
      assert.ok(parent.children.includes(item.id))
      assert.ok(parent.visible(item.startTime) && parent.visible(item.endTime))
    }
    for (const id of item.consequences) assert.ok(chronicles.has(id))
    assert.ok(item.sources.every((key) => evidence[key][1].startsWith('https://')))
    assert.ok(item.participants.length)
    assert.ok(['year', 'month', 'day'].includes(item.temporalPrecision))
  }
  assert.equal(matchingEvents('wwi')[0].id, 'ww1')
  assert.equal(matchingEvents('caesar')[0].id, 'gaul')
  assert.equal(chronicles.get('sarajevo').significance, 5)
  assert.equal(chronicles.get('sarajevo').spatialExtent, 'point')
  assert.equal(chronicles.get('alesia').spatialExtent, 'area')
  assert.equal(chronicles.get('surrender').parentId, 'alesia')
  assert.ok(eventThreshold(1, 100) > eventThreshold(1, 1))
  assert.ok(eventThreshold(1, 1) > eventThreshold(12, 1))
})
test('Gallic campaign events precede January changes, without British annexation', () => {
  for (let date = -58; date <= -50; date++) {
    assert.ok(chronicles.get('g' + -date).visible(date))
    assert.equal(power(date, 1.37, 51.15), undefined)
  }
  assert.equal(power(-58, 6, 47.5), 'Eastern Gaul')
  assert.equal(power(-57, 6, 47.5), 'Roman Republic')
  assert.equal(power(-57, 3.3, 50.2), 'Belgae')
  assert.equal(power(-56, 3.3, 50.2), 'Roman Republic')
  assert.equal(power(-52, 4.5, 47.54), 'Central Gaul')
  assert.equal(power(-51, 4.5, 47.54), 'Roman Republic')
  assert.equal(ledger.at(-1).length, 0)
})
test('WWI sectors persist independently and retire after the armistice', () => {
  assert.equal(power(1915, 21.01, 52.23), undefined)
  assert.equal(power(1916, 21.01, 52.23), 'Central Powers')
  for (const [x, y, owner] of [
    [24.11, 56.95, 'Central Powers'],
    [13.23, 46.06, 'Central Powers'],
    [35.22, 31.78, 'British Empire'],
  ]) {
    assert.equal(power(1917, x, y), undefined)
    assert.equal(power(1918, x, y), owner)
  }
  assert.equal(ledger.at(1919).length, 0)
  assert.equal(ledger.at(1916).length, 2)
})
test('changes invalidate cached years and reject conflicting previous owners', () => {
  const db = new ControlLedger()
  const shape = ledger.at(1916)[0].parts
  db.set('s', 1914, 'west', 'A', 'B', shape)
  assert.equal(db.at(1915)[0].power, 'B')
  assert.throws(() => db.set('s', 1915, 'west', 'A', 'C', shape))
  db.set('s', 1915, 'west', 'B', 'C', shape)
  assert.equal(db.at(1915)[0].power, 'C')
  assert.equal(db.at(1914)[0].power, 'B')
})

test('late maps restore the unnamed Swiss mainland once', () => {
  for (const y of [1994, 2000, 2010]) {
    const owners = snapshotAt(y).filter(([, , , parts]) => at(parts, 8.35, 46.84))
    assert.equal(owners.length, 1)
    assert.equal(owners[0][0], 'Switzerland')
  }
})

test('South Sudan appears on the first January after independence without changing other countries', () => {
  const old = snapshotRows(2010),
    split = snapshotRows(2012)
  for (const year of [2010, 2011, 2012, 2013, 2026]) {
    const { frames, selected } = transitionPlan(year)
    assert.equal(frames.length, 1)
    const rows = snapshotRows(selected)
    const owner = (x, y) =>
      rows
        .filter((r) => at(r[3], x, y))
        .map((r) => r[0])
        .join(',')
    assert.equal(owner(32.53, 15.5), 'Sudan')
    assert.equal(owner(31.58, 4.85), year < 2012 ? 'Sudan' : 'South Sudan')
  }
  assert.ok(old.every((r) => r[0] === 'Sudan' || split.includes(r)))
  assert.equal(split.length, old.length + 1)
  assert.notEqual(mapColor('Sudan', 2012, 2012), mapColor('South Sudan', 2012, 2012))
  const records = buildTerritories(
    split.filter((r) => r[0].endsWith('Sudan')),
    2012,
  )
  const [north, south] = records
  assert.ok(north.shared.length > 25)
  assert.ok(
    north.shared.every((a) =>
      south.shared.some((b) => a.segment === b.segment && a.reversed !== b.reversed),
    ),
  )
})

test('interwar maps agree on both German frontiers, including southern East Prussia', () => {
  let reference
  for (const date of [1920, 1930, 1938]) {
    const rows = snapshotRows(date)
    const parts = (name) => rows.find(([n]) => n === name)[3]
    for (const [name, x, y] of [
      ['East Prussia', 20.48, 53.78],
      ['East Prussia', 20.5, 54.71],
      ['Danzig', 18.65, 54.35],
      ['Poland', 17, 52.4],
      ['Poland', 19.02, 50.26],
      ['Germany', 18.67, 50.29],
    ]) {
      const owners = rows.filter((r) => at(r[3], x, y))
      assert.equal(owners.length, 1, date + ' ' + name)
      assert.equal(owners[0][0], name)
    }
    const records = buildTerritories(rows, date)
    const edges = (name) => records.find((r) => r.name === name).shared.map((e) => e.segment)
    const neighbours = new Set([...edges('East Prussia'), ...edges('Germany')])
    const frontier = edges('Poland')
      .filter((s) => neighbours.has(s))
      .map((s) => String(s.coordinates))
      .sort()
    assert.ok(frontier.length > 28)
    reference ??= frontier
    assert.deepEqual(frontier, reference)
    assert.equal(mapColor('East Prussia', date, date), mapColor('Germany', date, date))
    assert.ok(parts('Danzig').length)
  }
  assert.equal(power(1922, 19.02, 50.26), 'Inter-Allied Commission')
  assert.equal(power(1922, 18.67, 50.29), 'Inter-Allied Commission')
  assert.equal(power(1923, 19.02, 50.26), undefined)
  assert.equal(power(1927, 18.67, 50.29), undefined)
  assert.equal(power(1940, 20.48, 53.78), undefined)
})
