const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const source = (file) => fs.readFileSync(__dirname + '/../' + file + '.js', 'utf8')
const { format, rulerScale, lifeSpans, lifeLabels, drawLives, drawTicks, features } = vm.runInNewContext(
  ['time', 'temporal', 'data/people', 'features', 'person-style', 'timeline'].map(source).join('\n') +
    ';({format,rulerScale,lifeSpans,lifeLabels,drawLives,drawTicks,features})',
  { mode: 'human' },
)
const human = (step) => ({ start: -10000, end: 2026, steps: [step], level: 0 })
const measure = (name) => name.length * 6
test('navigator omits CE, retains BCE and preserves geological units', () => {
  assert.equal(format(1782), '1,782')
  assert.equal(format(1), '1')
  assert.equal(format(-1), '1 BCE')
  assert.equal(format(-44000, 'deep'), '44,000 BP')
  assert.equal(format(-2000000, 'deep'), '2 Ma')
})
test('Burgundy is corrected once without editing the imported map', () => {
  const { snapshotRows, boundaries } = vm.runInNewContext(
    source('data/boundaries') + '\n' + source('temporal') + ';({snapshotRows,boundaries})',
  )
  for (const year of [1000, 1100]) {
    const original = JSON.stringify(boundaries[year])
    const rows = snapshotRows(year)
    assert.equal(snapshotRows(year), rows)
    assert.ok(rows.some((row) => row[0] === 'Burgundy'))
    assert.ok(!rows.some((row) => row[0] === 'Burgandy'))
    assert.equal(JSON.stringify(boundaries[year]), original)
  }
})
test('ruler dates and click positions round-trip across 1 BCE without year zero', () => {
  for (const year of [-3, -1, 1, 2]) {
    const axis = rulerScale('human', human(1), year, 1200)
    assert.equal(axis.x(1) - axis.x(-1), 100)
    for (const date of [-3, -2, -1, 1, 2, 3]) assert.equal(axis.shift(axis.x(date) - 600), date)
  }
  for (const step of [1, 5, 10, 25, 100]) {
    const config = human(step)
    const labels = []
    const g = {
      fillRect() {},
      measureText: (text) => ({ width: measure(text) }),
      fillText: (text) => labels.push(text),
    }
    drawTicks(g, rulerScale('human', config, 1, 1200), config, 10, 80)
    assert.equal(labels.filter((x) => x === '1').length, 1)
    assert.ok(!labels.includes('0'))
  }
})
test('the geological ruler supports both directions and stops at the present', () => {
  const axis = rulerScale('deep', { steps: [1], level: 0 }, -20000, 1200)
  assert.equal(axis.shift(-100), -30000)
  assert.equal(axis.shift(100), -19000)
  assert.ok(axis.shift(4000) === 0)
})
test('life arches retain endpoints and never connect different people', () => {
  const curves = []
  let start
  const g = {
    save() {},
    restore() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    measureText(text) {
      return { width: measure(text) }
    },
    moveTo(x) {
      start = x
    },
    quadraticCurveTo(x, y, end) {
      curves.push([start, end])
    },
  }
  const life = (name, startTime, endTime, dates) => ({
    name,
    layer: 'people',
    startTime,
    endTime,
    stops: dates.map((t) => ({ point: { startTime: t } })),
  })
  const spans = lifeSpans(
    [life('A', -10, 30, [-10, 1, 2, 20]), life('B', 50, 150, [50, 60]), life('C', 151, 160, [151])],
    { x: (x) => x, width: 100 },
  )
  const { baseline, labels } = drawLives(g, spans, 100, 80)
  assert.deepEqual(curves, [
    [-10, 1],
    [1, 20],
    [20, 30],
    [50, 60],
    [60, 150],
  ])
  assert.deepEqual(
    Array.from(labels, ({ name, x }) => [name, x]),
    [
      ['A', 15],
      ['B', 75],
    ],
  )
  assert.ok(labels.every(({ row }) => 11 + row * 13 < baseline))
})
test('a life spanning both screen edges stays named at the visible midpoint', () => {
  const spans = lifeSpans(features, rulerScale('human', human(1), 1842, 348))
  assert.equal(spans.length, 1)
  assert.equal(spans[0].life.name, 'Charles Darwin')
  assert.equal(spans[0].anchor, 174)
})
test('names fit without overlaps across narrow and wide timelines', () => {
  for (const width of [260, 278, 348, 688, 1250])
    for (const step of [1, 5, 10, 25, 100, 500, 2000]) {
      for (const year of [-334, 1, 1452, 1782, 1842, 1912, 2026]) {
        const spans = lifeSpans(features, rulerScale('human', human(step), year, width))
        const labels = lifeLabels(spans, width, measure)
        assert.equal(labels.length, spans.length)
        for (const label of labels) {
          assert.ok(label.x >= label.width / 2 && label.x + label.width / 2 <= width)
          for (const other of labels) {
            if (label === other || label.row !== other.row) continue
            assert.ok(Math.abs(label.x - other.x) >= (label.width + other.width) / 2 + 11.99)
          }
        }
      }
    }
})
test('search uses the current observation when available and a valid destination otherwise', () => {
  const destination = vm.runInNewContext(source('search') + ';featureDestination')
  const darwin = features.find((f) => f.name === 'Charles Darwin')
  assert.equal(destination(darwin, 1832).date, 1832)
  assert.equal(destination(darwin, 100).date, 1842)
  assert.equal(destination(darwin, 100).level, undefined)
  for (const f of features) {
    for (const year of [-10000, 2026]) {
      const target = destination(f, year)
      assert.ok(f.visible(target.date), f.name)
      assert.ok(target.center.every(Number.isFinite), f.name)
      assert.ok(Number.isFinite(target.magnification), f.name)
    }
  }
})
test('date bounds apply to search, stepping and scrubbing', () => {
  const boundedDate = vm.runInNewContext(source('time') + ';boundedDate')
  const config = human(1)
  assert.equal(boundedDate(9999, 'human', config), config.end)
  assert.equal(boundedDate(-20000, 'human', config), config.start)
  assert.equal(boundedDate(0, 'human', config), 1)
  const deep = { start: -250000000, end: 0 }
  assert.equal(boundedDate(-100001, 'deep', deep), -100000)
  assert.equal(boundedDate(-19400000, 'deep', deep), -20000000)
})
