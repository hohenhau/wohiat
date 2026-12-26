const fs = require('node:fs'),
  vm = require('node:vm'),
  path = require('node:path')
const test = require('node:test'),
  assert = require('node:assert/strict')
const source = ['features', 'data/boundaries', 'data/plates', 'data/earth']
  .map((f) => fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8'))
  .join('\n')
const { features, boundaries, plates, earthImage } = vm.runInNewContext(
  source + '\n;({features,boundaries,plates,earthImage})',
)
test('all deep time frames contain coastlines', () => {
  for (let t = 0; t <= 250; t += 10) assert.ok(plates[t].length > 500)
})
test('historical snapshots and named regions', () => {
  assert.equal(Object.keys(boundaries).length, 53)
  assert.ok(boundaries[100].some((a) => a[0] === 'Roman Empire'))
  for (let map of Object.values(boundaries)) {
    assert.ok(map.length)
    for (let [name, , point, parts] of map) {
      assert.ok(name && parts.length && point.every(Number.isFinite))
    }
  }
})
test('features have bounded positions and explicit validity', () => {
  for (let f of features) {
    assert.ok(f.visible(f.start) && f.visible(f.end))
    assert.ok(!f.visible(f.end + 1) && !f.visible(f.start - 1))
    for (let [x, y, t] of f.vertices) assert.ok(Math.abs(x) <= 180 && Math.abs(y) <= 90 && f.visible(t))
    if (f.shape === 'area') assert.ok(f.vertices.length >= 4)
  }
  const darwin = features.find((f) => f.name === 'Charles Darwin')
  assert.equal(darwin.path(1831).at(-1)[2], 1831)
  assert.equal(darwin.path(1834).at(-1)[2], 1834)
})
test('surface is an embedded JPEG', () => assert.match(earthImage, /^data:image\/jpeg;base64,\/9j/))
