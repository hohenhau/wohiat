const test = require('node:test')
const assert = require('node:assert/strict')
const ClipperLib = require('../vendor/clipper.js')
const { joinGaps, units, sharedBends, ringPath } = require('node:vm').runInNewContext(
  require('node:fs').readFileSync(__dirname + '/../joins.js', 'utf8') +
    require('node:fs').readFileSync(__dirname + '/support/projected-joins.js', 'utf8') +
    ';({joinGaps,units,sharedBends,ringPath})',
  {
    ClipperLib,
    Path2D: class extends Array {
      moveTo(...p) {
        this.push(p)
      }
      lineTo(...p) {
        this.push(p)
      }
      quadraticCurveTo(...p) {
        this.push(p)
      }
      closePath() {}
    },
  },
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
test('neighbours share the same quadratic arc in reverse and junctions stay fixed', () => {
  const pt = (x, y) => ({ X: x * units, Y: y * units })
  const a = pt(0, 0),
    b = pt(12, 5),
    c = pt(20, 0)
  const west = { rings: [[a, b, c, pt(20, 40), pt(0, 40)]] }
  const east = { rings: [[c, b, a, pt(0, -40), pt(20, -40)]] }
  const bends = sharedBends([west, east], 30)
  assert.equal(bends.size, 1)
  const left = ringPath(west.rings, bends),
    right = ringPath(east.rings, bends)
  assert.deepEqual(left[2].slice(0, 2), [12, 5])
  assert.deepEqual(left[2].slice(2), right[1])
  assert.deepEqual(right[2].slice(2), left[1])
  assert.equal(sharedBends([west], 30).size, 0)
  assert.equal(sharedBends([west, east], 5).size, 0)
  assert.equal(sharedBends([{ rings: [[pt(12, -5), b, pt(22, 5)]] }, west, east], 30).size, 0)
})
test('dense coasts snap to the physical shoreline without crossing water', () => {
  const a = zone(10, 90)
  const coast = rect(0, 100)
  joinGaps([a], [coast, rect(102, 105)], 5, 12)
  for (const x of [1, 9, 91, 99]) assert.equal(has(a, x), 1)
  assert.equal(has(a, 103), 0)
})
test('neighbours share the coastal strip and leave broad interiors alone', () => {
  const a = { rings: [rect(0, 50, 6, 40)], alpha: 1 }
  const b = { rings: [rect(50, 100, 6, 40)], alpha: 1 }
  joinGaps([a, b], [rect(0, 100)], 5, 12)
  for (const x of [2, 15, 32, 63, 74, 96]) {
    assert.equal(has(a, x, 2) + has(b, x, 2), 1)
    assert.equal(has(a, x, 2), Number(x < 50))
    assert.equal(has(a, x, 70) + has(b, x, 70), 0)
  }
})

test('independent outlines keep their original overlap during display cleanup', () => {
  const a = zone(0, 55),
    b = zone(54, 99)
  b.independent = true
  const before = JSON.stringify(b.rings)
  joinGaps([a, b], [rect(0, 100)], 6)
  assert.equal(JSON.stringify(b.rings), before)
  assert.ok(has(a, 54.5) && has(b, 54.5))
})
test('a shared corner gradually straightens as the camera moves past the length cutoff', () => {
  const corner = (length) => {
    const pt = (x, y) => ({ X: x * units, Y: y * units })
    const a = pt(-length, 0),
      b = pt(0, 0),
      c = pt(20, 15)
    return (
      sharedBends([{ rings: [[a, b, c, pt(0, 30)]] }, { rings: [[c, b, a, pt(0, -30)]] }], 30).get(
        '0,0',
      ) ?? 0
    )
  }
  assert.ok(corner(34) > corner(38))
  assert.ok(corner(38) > corner(40))
  assert.ok(corner(40) > 0)
  assert.equal(corner(41), 0)
})
