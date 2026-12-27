const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
const test = require('node:test')
const { riverData, riverSpline, riverSegment, BoundarySegment, Border } = vm.runInNewContext(
  ['temporal', 'data/rivers', 'rivers']
    .map((name) => fs.readFileSync(__dirname + '/../' + name + '.js', 'utf8'))
    .join('\n')
    .split('const riverLayer =')[0] + ';({riverData,riverSpline,riverSegment,BoundarySegment,Border})',
)
test('100 distinct rivers ranked by mapped length, each with valid spline geometry', () => {
  assert.equal(riverData.length, 100)
  assert.equal(new Set(riverData.map((r) => r[0])).size, 100)
  let previous = Infinity
  for (const [name, km, lines] of riverData) {
    assert.ok(km <= previous && km > 0 && lines.length > 0, name)
    previous = km
    for (const line of lines) {
      assert.ok(line.length >= 2)
      assert.ok(line.every(([x, y]) => Math.abs(x) <= 180 && Math.abs(y) <= 90))
      const d = riverSpline(line)
      assert.ok(d.startsWith('M') && d.includes('C') && !/NaN|Infinity/.test(d))
    }
  }
})
test('a shared river can bound a dated region in reverse without inheriting its dates', () => {
  const river = riverSegment('course', [
    [1, 2],
    [2, 3],
    [3, 4],
  ])
  const edge = new BoundarySegment({
    coordinates: [
      [1, 2],
      [3, 2],
      [3, 4],
    ],
  })
  assert.equal(river.coordinates[0], edge.coordinates[0])
  const border = new Border({
    startTime: 100,
    endTime: 200,
    segments: [{ segment: edge }, { segment: river, reversed: true }],
  })
  assert.equal(border.ringAt(150).length, 4)
  assert.equal(border.ringAt(201).length, 0)
  assert.equal(river.pointsAt(201).length, 3)
  const dated = new BoundarySegment({
    coordinates: [
      [1, 2, 100],
      [3, 4, 100],
    ],
  })
  assert.notEqual(dated.coordinates[0], river.coordinates[0])
})
