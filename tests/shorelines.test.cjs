const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { snapshotRows, coastRows, shoreFrames, islandLabelRows, islandHistory } = vm.runInNewContext(
  [
    'data/boundaries',
    'data/modern',
    'data/central',
    'data/restored',
    'data/interwar',
    'data/sudan',
    'temporal',
    'territories',
    'data/shorelines',
    'data/island-history',
  ]
    .map((file) => fs.readFileSync(__dirname + '/../' + file + '.js', 'utf8'))
    .join('\n') + ';({snapshotRows, coastRows, shoreFrames, islandLabelRows, islandHistory})',
)

test('coastal joins match their source rings and leave source data and holes intact', () => {
  for (const [year, changes] of Object.entries(shoreFrames)) {
    const rows = snapshotRows(Number(year))
    const before = JSON.stringify(rows)
    const result = coastRows(rows, year)
    assert.equal(JSON.stringify(rows), before)
    for (const [index, name, part, length] of changes) {
      const original = rows[index][3][part]
      const corrected = result[index][3][part]
      assert.equal(rows[index][0], name)
      assert.equal(original[0].length, length)
      assert.notDeepEqual(corrected[0], original[0])
      assert.ok(corrected[0].length >= 3)
      for (let i = 1; i < original.length; i++) assert.equal(corrected[i], original[i])
    }
  }
})

test('maps without precise territories and mismatched records never receive a shore edit', () => {
  const rows = snapshotRows(1400)
  assert.equal(coastRows(rows, 1400), rows)
  const [index] = shoreFrames[1920][0]
  const changed = snapshotRows(1920).slice()
  changed[index] = ['Different territory', ...changed[index].slice(1)]
  assert.equal(coastRows(changed, 1920)[index], changed[index])
})

test('combined source labels are split only where the dated group has no separate row', () => {
  const source = snapshotRows(1920)
  const rows = islandLabelRows(source, 1920, islandHistory.groups)
  const home = rows.find(([name]) => name === 'Denmark')
  assert.equal(home[2][0], 9.22)
  assert.equal(home[4].extraLabels[0][0], 'Greenland')
  assert.equal(source.find(([name]) => name === 'Denmark')[2][0], -37.3)
  const separate = snapshotRows(1960)
  assert.equal(islandLabelRows(separate, 1960, islandHistory.groups), separate)
})
