const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { snapshotRows, rhineRows, rhineCurve } = vm.runInNewContext(
  ['temporal', 'data/boundaries', 'data/modern', 'data/rivers', 'journeys', 'rhine']
    .map((f) => fs.readFileSync(__dirname + '/../' + f + '.js', 'utf8'))
    .join('\n') + ';({snapshotRows,rhineRows,rhineCurve})',
)
test('both banks share contiguous Rhine samples without modifying the source', () => {
  for (const year of [1945, 1960, 1994, 2000, 2010]) {
    const source = snapshotRows(year)
    const raw = JSON.stringify(source)
    const rows = rhineRows(source, year)
    const germany = year === 1945 ? 'Germany (France)' : year === 1960 ? 'West Germany' : 'Germany'
    for (const [name, start, end] of [
      ['France', '7.59,47.61', '8.18,48.94'],
      ['Switzerland', '8.32,47.59', '7.68,47.54'],
    ]) {
      const section = rhineCurve.slice(
        rhineCurve.findIndex((p) => String(p) === start),
        rhineCurve.findIndex((p) => String(p) === end) + 1,
      )
      assert.ok(section.length > 50)
      for (const bank of [name, germany]) {
        const rings = rows.filter((r) => r[0] === bank).flatMap((r) => r[3].map((part) => part[0]))
        assert.ok(
          rings.some((ring) => {
            const i = ring.indexOf(section[0])
            return [1, -1].some((dir) => section.every((p, j) => ring[i + j * dir] === p))
          }),
          bank + ' ' + year,
        )
      }
    }
    assert.equal(JSON.stringify(source), raw)
  }
  assert.equal(rhineRows(snapshotRows(1938), 1938), snapshotRows(1938))
})
