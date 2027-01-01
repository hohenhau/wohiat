const modelSource = ['temporal', 'morph', 'tests/support/field-morph']
  .map((n) => require('node:fs').readFileSync(__dirname + '/../' + n + '.js', 'utf8'))
  .join('\n')
const test = require('node:test'),
  assert = require('node:assert/strict')
const fs = require('node:fs'),
  vm = require('node:vm')
const coastSource =
  fs.readFileSync(__dirname + '/../data/coast.js', 'utf8') +
  fs.readFileSync(__dirname + '/../coast.js', 'utf8')
const isLand = vm.runInNewContext(coastSource + '\n;isLand', { atob })
const { shiftYear, geoConvert, seaDrop, fieldTween, describe } = vm.runInNewContext(
  ['time', 'tests/support/field-morph'].map((n) => fs.readFileSync(__dirname + '/../' + n + '.js', 'utf8')).join('\n') +
    '\n;({shiftYear,geoConvert,seaDrop,fieldTween,describe})',
)
test('step across eras in either direction without year zero', () => {
  for (let d of [1, 10, 100]) {
    assert.equal(shiftYear(-1, d), d)
    assert.equal(shiftYear(d, -d), -1)
    assert.equal(shiftYear(1, -d), -d)
  }
})
test('adaptive ruler round trips and expands near present', () => {
  for (let t of [0, 8750, 20000, 100000, 10000000, 250000000])
    assert.ok(Math.abs(geoConvert(geoConvert(-t), true) + t) < 0.001)
  assert.ok(seaDrop(11000) > 30 && seaDrop(8000) < 30)
  assert.equal(seaDrop(0), 0)
})
test('ring expansion interpolates positions even with reversed winding', () => {
  const square = (n) =>
    describe([
      [-n, -n],
      [n, -n],
      [n, n],
      [-n, n],
    ])
  const move = fieldTween(
    { ...square(1), holes: [] },
    { ...describe(square(3).ring.reverse()), holes: [] },
  )
  assert.ok(Math.abs(Math.max(...move(0.5)[0].map((p) => p[0])) - 2) < 0.15)
})
test('unmatched regions and detached components keep their footprint while fading', () => {
  const square = (x) => [
    [x, 0],
    [x + 2, 0],
    [x + 2, 2],
    [x, 2],
  ]
  const entry = (name, ...rings) => [name, 1, [0, 0], rings.map((r) => [r])]
  const boundaries = {
    100: [entry('A', square(0), square(20)), entry('B', square(40))],
    200: [entry('A', square(0)), entry('C', square(60))],
  }
  const interpolate = vm.runInNewContext(modelSource + '\ninterpolateRegions', {
    years: [100, 200],
    boundaries,
  })
  for (const year of [101, 125, 150, 175, 199]) {
    const [stable, island, removed, added] = interpolate(year)
    const t = (year - 100) / 100
    assert.equal(stable[4], 1)
    for (const [item, x, opacity] of [
      [island, 20, 1 - t],
      [removed, 40, 1 - t],
      [added, 60, t],
    ]) {
      assert.equal(item[4], opacity)
      assert.deepEqual(structuredClone(item[3][0][0]), square(x))
    }
  }
})
test('1933 changes the German regime color without moving the border', () => {
  const api = vm.runInNewContext(
    fs.readFileSync(__dirname + '/../data/boundaries.js', 'utf8') +
      'const years=[1930,1938,1945];' +
      modelSource +
      '\n;({interpolateRegions,appearance})',
    { isLand },
  )
  const germany = (v) => api.interpolateRegions(v).find((e) => e[0] === 'Germany')
  const before = germany(1932),
    after = germany(1933)
  assert.deepEqual(before[3], after[3])
  assert.equal(after[4], 1)
  assert.notDeepEqual(after[3], germany(1937.5)[3])
  assert.notEqual(
    api.appearance('Germany', 1932, '#357abc').color,
    api.appearance('Germany', 1933, '#357abc').color,
  )
  assert.equal(api.appearance('Germany', 1933, '#357abc').label, 'Nazi Germany')
})
test('a renamed area with reordered vertices keeps one stationary shape', () => {
  const ring = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]
  const boundaries = {
    100: [['Old', 1, [0, 0], [[ring]]]],
    200: [['New', 1, [0, 0], [[ring.slice().reverse()]]]],
  }
  const rows = vm.runInNewContext(modelSource + '\ninterpolateRegions(150)', {
    years: [100, 200],
    boundaries,
  })
  assert.equal(rows.length, 1)
  assert.equal(rows[0][6], 'New')
  assert.deepEqual(structuredClone(rows[0][3][0][0]), ring)
})
test('Rome changes color at the Augustan settlement while ordinary elections leave US colors alone', () => {
  const api = vm.runInNewContext(
    fs.readFileSync(__dirname + '/../data/boundaries.js', 'utf8') +
      'const years=[-100,-1];' +
      modelSource +
      '\n;({interpolateRegions,appearance,polityKey})',
    { isLand },
  )
  const roman = (v) => api.interpolateRegions(v).filter((e) => api.polityKey(e[0]) === 'Rome')
  assert.ok(roman(-28).length)
  assert.deepEqual(roman(-28), roman(-27))
  const style = (v) => api.appearance('Roman Republic', v, '#123abc')
  assert.equal(style(-44).label, 'Roman Republic')
  assert.equal(style(-27).label, 'Roman Empire')
  assert.notEqual(style(-28).color, style(-27).color)
  assert.deepEqual(
    api.appearance('United States', 1932, '#123abc'),
    api.appearance('United States', 1933, '#123abc'),
  )
})
test('the coast mask separates sea channels from neighboring land', () => {
  for (const xy of [
    [-1, 50],
    [1.45, 51],
    [15, 35],
    [27, 33],
    [-5.55, 35.97],
    [-35, 40],
    [142, 30],
  ])
    assert.equal(isLand(...xy), false, xy.join(','))
  for (const xy of [
    [-0.12, 51.5],
    [2.35, 48.85],
    [12.49, 41.9],
    [31.24, 30.04],
    [-3, 55],
  ])
    assert.equal(isLand(...xy), true, xy.join(','))
})
test('overlap only in the English Channel cannot link territories', () => {
  const pair = vm.runInNewContext(modelSource + '\n;pairRings', {
    isLand,
  })
  const box = (lo, hi) => [
    [-2, lo],
    [0, lo],
    [0, hi],
    [-2, hi],
  ]
  const result = pair([box(49.95, 52)], [box(48, 50.05)])
  assert.equal(result.matched.length, 0)
  assert.equal(result.leaving.length, 1)
  assert.equal(result.entering.length, 1)
  assert.equal(pair([box(47, 49)], [box(46, 48)]).matched.length, 1)
})
test('Muscovy keeps its common interior throughout 1600–1650', () => {
  const api = vm.runInNewContext(
    fs.readFileSync(__dirname + '/../data/boundaries.js', 'utf8') +
      'const years=[1600,1650];' +
      modelSource +
      '\n;({interpolateRegions,containsPoint})',
    { isLand },
  )
  function at(year) {
    const parts = api
      .interpolateRegions(year)
      .filter(([name]) => name === 'Tsardom of Muscovy')
      .flatMap((row) => row[3])
    assert.ok(parts.length)
    return (x, y) => parts.some((rings) => rings.filter((r) => api.containsPoint(r, x, y)).length % 2)
  }
  const before = at(1600),
    after = at(1650)
  const core = []
  for (let x = 28; x <= 80; x += 2)
    for (let y = 48; y <= 68; y += 2) {
      if (
        [before, after].every((has) =>
          [
            [0, 0],
            [0.4, 0],
            [-0.4, 0],
            [0, 0.4],
            [0, -0.4],
          ].every(([dx, dy]) => has(x + dx, y + dy)),
        )
      )
        core.push([x, y])
    }
  assert.ok(core.length > 25)
  for (const year of [1601, 1610, 1625, 1640, 1649]) {
    const contains = at(year)
    for (const [x, y] of core) assert.ok(contains(x, y), year + ' lost ' + x + ',' + y)
  }
})
test('sparse maps share fill weight and select just one outline and picking date', () => {
  const plan = vm.runInNewContext('const years=[1300,1400,1420,1430];' + modelSource + ';transitionPlan')
  for (let year = 1301; year < 1400; year++) {
    const { frames, selected, outline } = plan(year)
    assert.equal(frames.length, 2)
    assert.equal(frames[0].weight + frames[1].weight, 1)
    assert.equal(selected, year <= 1350 ? 1300 : 1400)
    assert.ok(outline >= 0.25 && outline <= 1)
  }
  assert.equal(plan(1350).frames[0].weight, 0.5)
  assert.equal(plan(1410).frames.length, 2)
  assert.equal(plan(1425).frames.length, 2)
  for (let year of [1400, 1430]) {
    assert.equal(plan(year).frames.length, 1)
    assert.equal(plan(year).selected, year)
  }
})
test('the Russian mainland survives the transition with one primary label and stable opacity', () => {
  const api = vm.runInNewContext(
    fs.readFileSync(__dirname + '/../data/boundaries.js', 'utf8') +
      'const years=[1914,1920,1930,1938];' +
      modelSource +
      ';({interpolateRegions,appearance,containsPoint})',
    { isLand },
  )
  for (const y of [1914, 1916, 1917, 1918, 1919, 1920, 1921, 1922, 1927, 1930, 1935]) {
    const rows = api.interpolateRegions(y).filter((r) => ['Russian Empire', 'USSR'].includes(r[0]))
    const main = rows.filter((r) => r[5] !== false)
    assert.equal(main.length, 1)
    assert.equal(main[0][4] ?? 1, 1)
    assert.equal(
      api.appearance(main[0][0], y, '#000000').label,
      y < 1917 ? 'Russian Empire' : y < 1918 ? 'Russia' : y < 1922 ? 'Soviet Russia' : 'USSR',
    )
    for (const x of [40, 60, 80, 100, 120])
      assert.equal(main[0][3].flat().filter((r) => api.containsPoint(r, x, 57)).length % 2, 1)
  }
})
test('colonies use their governing colour while retaining local names', () => {
  const color = vm.runInNewContext(
    ['data/boundaries', 'data/affiliations', 'temporal', 'morph']
      .map((n) => fs.readFileSync(__dirname + '/../' + n + '.js', 'utf8'))
      .join('\n') + ';mapColor',
    { years: [1914, 1920] },
  )
  for (const [year, colony, parent] of [
    [1700, 'New France', 'France'],
    [1700, 'Dutch East Indies', 'Dutch Republic'],
    [1914, 'British Raj', 'United Kingdom of Great Britain and Ireland'],
    [1914, 'Kamerun', 'German Empire'],
    [1914, 'Libya', 'Kingdom of Italy'],
    [1914, 'Belgian Congo', 'Belgium'],
    [1914, 'Mozambique', 'Portugal'],
    [1938, 'Algeria (France)', 'France'],
  ]) {
    assert.equal(color(colony, year, year), color(parent, year, year))
  }
  assert.notEqual(color('British Raj', 1914, 1914), color('France', 1914, 1914))
  assert.equal(
    color('British Raj', 1917, null),
    color('United Kingdom of Great Britain and Ireland', 1917, null),
  )
  assert.notEqual(color('India', 1960, 1960), color('United Kingdom', 1960, 1960))
})
