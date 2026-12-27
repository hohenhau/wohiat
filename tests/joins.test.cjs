const test = require('node:test')
const assert = require('node:assert/strict')
const ClipperLib = require('../vendor/clipper.js')
const { joinGaps, units } = require('node:vm').runInNewContext(
  require('node:fs').readFileSync(__dirname + '/../joins.js', 'utf8') + ';({joinGaps,units})',
  { ClipperLib },
)
function rect(left, right, top = 0, bottom = 100) {
  return [
    [left, top],
    [right, top],
    [right, bottom],
    [left, bottom],
  ].map(([x, y]) => ({ X: x * units, Y: y * units }))
}
const zone = (a, b) => ({ rings: [rect(a, b)], alpha: 1 })
const has = (z, x, y = 50) =>
  z.rings.filter((r) => ClipperLib.Clipper.PointInPolygon({ X: x * units, Y: y * units }, r)).length % 2
test('coastal strips and narrow inland gaps close without annexing nearby islands', () => {
  const a = zone(4, 47),
    b = zone(52, 96)
  joinGaps([a, b], [rect(0, 100), rect(102, 103)], 10)
  for (let x = 0.5; x < 100; x++) assert.equal(has(a, x) + has(b, x), 1)
  assert.equal(has(b, 102.5), 0)
})
test('unmapped interiors and cultural overlays remain independent', () => {
  const a = zone(0, 30),
    b = zone(70, 100),
    c = { ...zone(34, 66), culture: true }
  joinGaps([a, b, c], [rect(0, 100)], 10)
  assert.equal(has(a, 32) + has(b, 68) + has(c, 32), 0)
})
test('trim narrow overlaps but retain large claims, nested holdings and fades', () => {
  for (const [left, right, alpha, count] of [
    [48, 100, 1, 1],
    [25, 100, 1, 2],
    [47, 50, 1, 2],
    [48, 100, 0.5, 2],
  ]) {
    const a = zone(0, 50),
      b = { ...zone(left, right), alpha }
    joinGaps([a, b], [rect(0, 100)], 10)
    assert.equal(has(a, 49) + has(b, 49), count)
  }
})
