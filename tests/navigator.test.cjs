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
