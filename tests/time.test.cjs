const test = require('node:test'),
  assert = require('node:assert/strict')
const fs = require('node:fs'),
  vm = require('node:vm')
const { shiftYear, geoConvert, seaDrop, tween, describe } = vm.runInNewContext(
  ['time', 'morph'].map((n) => fs.readFileSync(__dirname + '/../' + n + '.js', 'utf8')).join('\n') +
    '\n;({shiftYear,geoConvert,seaDrop,tween,describe})',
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
  const move = tween(square(1), describe(square(3).ring.reverse()))
  assert.equal(Math.max(...move(0.5).map((p) => p[0])), 2)
})
