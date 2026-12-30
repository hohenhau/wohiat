const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  vm = require('node:vm')
const { controlAreas, transitionPlan, containsPoint, appearance, snapshotAt } = vm.runInNewContext(
  ['temporal', 'morph', 'data/boundaries', 'data/central', 'data/ukraine', 'data/fronts', 'control']
    .map((n) => fs.readFileSync(__dirname + '/../' + n + '.js', 'utf8'))
    .join('\n') +
    ';const years=Object.keys(boundaries).map(Number).sort((a,b)=>a-b);({controlAreas,transitionPlan,containsPoint,appearance,snapshotAt})',
)
function at(parts, x, y) {
  return parts.some((rings) => rings.filter((ring) => containsPoint(ring, x, y)).length % 2)
}
function power(y, x, yLat) {
  return controlAreas(y).find((a) => at(a.parts, x, yLat))?.power
}
test('January snapshots keep the two occupations distinct from sovereignty', () => {
  assert.equal(power(1914, 3.06, 50.63), undefined)
  for (const y of [1915, 1916, 1917, 1918]) {
    assert.equal(power(y, 3.06, 50.63), 'German Empire')
    assert.equal(power(y, 2.35, 48.86), undefined)
  }
  assert.equal(power(1939, 21.01, 52.23), undefined)
  for (const y of [1940, 1941]) {
    assert.equal(power(y, 21.01, 52.23), 'Germany')
    assert.equal(power(y, 24.03, 49.84), 'USSR')
  }
  assert.equal(power(1942, 24.03, 49.84), 'Germany')
  assert.equal(power(1945, 21.01, 52.23), 'Germany')
  assert.equal(power(1946, 21.01, 52.23), undefined)
  assert.equal(transitionPlan(1945).selected, 1938)
  assert.equal(transitionPlan(1946).selected, 1945)
})
test('France and Italy distinguish regime, occupation and liberation', () => {
  assert.equal(power(1940, 2.35, 48.86), undefined)
  assert.equal(power(1941, 2.35, 48.86), 'Germany')
  assert.equal(power(1942, 3.43, 46.13), 'Vichy France')
  assert.equal(power(1943, 3.43, 46.13), 'Germany')
  assert.equal(power(1945, 2.35, 48.86), undefined)
  const italy = (y) => appearance('Italy', y, '#8dbb66')
  assert.notEqual(italy(1922).color, italy(1923).color)
  assert.equal(italy(1943).label, 'Fascist Italy')
  assert.equal(italy(1944).label, 'Italy')
  assert.equal(power(1944, 12.49, 41.9), 'Italian Social Republic')
  assert.equal(power(1945, 12.49, 41.9), undefined)
  assert.equal(power(1945, 9.19, 45.46), 'Italian Social Republic')
})
test('Ukraine changes on the January after each documented shift', () => {
  for (const [x, y, first] of [
    [34.1, 44.95, 2015],
    [38.4, 48.34, 2016],
    [37.55, 47.1, 2023],
    [38, 48.59, 2024],
    [37.75, 48.14, 2025],
  ]) {
    assert.equal(power(first - 1, x, y), undefined)
    assert.equal(power(first, x, y), 'Russia')
  }
  assert.notDeepEqual(controlAreas(2025)[0].parts, controlAreas(2026)[0].parts)
  assert.equal(power(2026, 30.52, 50.45), undefined)
})
test('1825 uses shared 1815 borders and restores the missing Netherlands', () => {
  const source = snapshotAt(1815)
  assert.equal(transitionPlan(1825).selected, 1815)
  assert.ok(source.some(([name, , , parts]) => name === 'Netherlands' && at(parts, 4.9, 52.37)))
  const covered = source.filter(([name, , , parts]) => at(parts, 11.58, 48.14))
  assert.equal(covered.length, 1)
  assert.equal(covered[0][0], 'Bavaria')
})
