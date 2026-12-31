const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const fs = require('node:fs')
const source = (file) => fs.readFileSync(__dirname + '/../' + file + '.js', 'utf8')
test('navigator omits CE, retains BCE and preserves geological units', () => {
  const app = source('app')
  const format = vm.runInNewContext(
    app.slice(app.indexOf('function format('), app.indexOf('let selectedRecord')) + ';format',
    { mode: 'human' },
  )
  assert.equal(format(1782), '1,782')
  assert.equal(format(1), '1')
  assert.equal(format(-1), '1 BCE')
  assert.equal(format(-44000, 'deep'), '44,000 BP')
  assert.equal(format(-2000000, 'deep'), '2 Ma')
})
test('Burgundy is spelled consistently across the snapshots bracketing 1046', () => {
  const rows = vm.runInNewContext(
    source('data/boundaries') + '\n' + source('temporal') + ';snapshotRows',
  )
  for (const year of [1000, 1100]) {
    const names = rows(year).map((row) => row[0])
    assert.ok(names.includes('Burgundy'))
    assert.ok(!names.includes('Burgandy'))
  }
})
test('life arches retain endpoints and never connect different people', () => {
  const app = source('app')
  const draw = vm.runInNewContext(
    app.slice(app.indexOf('function drawLifeArches'), app.indexOf('function timeline()')) +
      ';drawLifeArches',
  )
  const curves = []
  let start
  const g = {
    save() {},
    restore() {},
    beginPath() {},
    arc() {},
    fill() {},
    stroke() {},
    moveTo(x) {
      start = x
    },
    quadraticCurveTo(x, y, end) {
      curves.push([start, end])
    },
  }
  const life = (startTime, endTime, dates) => ({
    layer: 'people',
    startTime,
    endTime,
    stops: dates.map((t) => ({ point: { startTime: t } })),
  })
  draw(g, [life(-10, 30, [-10, 1, 2, 20]), life(50, 150, [50, 60])], (x) => x, 100, 18, '#91cef8')
  assert.deepEqual(curves, [
    [-10, 1],
    [1, 20],
    [20, 30],
    [50, 60],
    [60, 150],
  ])
})
