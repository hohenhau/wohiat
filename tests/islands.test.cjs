const test = require('node:test'),
  assert = require('node:assert/strict')
const fs = require('node:fs'),
  vm = require('node:vm')
const { Region, Territory, links, atlasSVG, boundaries } = vm.runInNewContext(
  ['temporal', 'morph', 'data/atlas', 'data/boundaries', 'data/affiliations', 'data/islands']
    .map((file) => fs.readFileSync(__dirname + '/../' + file + '.js', 'utf8'))
    .join('\n') + ';({Region,Territory,links:islandLinks,atlasSVG,boundaries})',
)
const rings = atlasSVG
  .match(/id="shore" d="([^"]+)"/)[1]
  .split('Z')
  .filter(Boolean)
function affiliation(year, id) {
  return Object.keys(links[year]).find((group) => links[year][group].includes(id))
}
test('every island references an existing shoreline and has at most one explicit affiliation per date', () => {
  assert.deepEqual(Object.keys(links).sort(), Object.keys(boundaries).sort())
  for (const groups of Object.values(links)) {
    const ids = Object.values(groups).flat()
    assert.equal(ids.length, new Set(ids).size)
    assert.ok(ids.every((id) => rings[id]))
  }
})
test('Alaskan and Canadian islands have separate dated owners', () => {
  assert.equal(affiliation(1815, 3189), 'Alaska|Russian Empire')
  for (const id of [3189, 2931, 2930, 3187, 3556])
    assert.equal(affiliation(2010, id), 'Alaska|United States')
  for (const id of [3186, 2923, 3634]) assert.equal(affiliation(2010, id), 'Canada')
})
test('remote islands use local names, including when a governing territory changes', () => {
  assert.equal(affiliation(1878, 3212), 'Hawaii|Kingdom of Hawaii')
  assert.equal(affiliation(2010, 3212), 'Hawaii|United States')
  assert.equal(affiliation(2010, 1134), 'French Polynesia|France')
  assert.equal(affiliation(2010, 2986), 'Azores|Portugal')
  assert.equal(affiliation(2010, 2980), 'Canary Islands|Spain')
  assert.equal(affiliation(2010, 783), 'Bahamas')
  assert.equal(affiliation(2010, 2905), 'Tonga')
})
test('dated regions and colonies share a territory object and palette', () => {
  const france = Territory.forRegion('France', 1914)
  const colony = new Region({ name: 'French West Africa', borders: [], startTime: 1914 })
  assert.equal(colony.affiliation, france)
  assert.equal(france.colorAt(1914), france.color)
  assert.equal(
    Territory.forRegion('United States of America', 1878),
    Territory.forRegion('United States', 2010),
  )
})
test('Frisian and Danish islands match the mainland on both sides of the 1950 fade', () => {
  for (const [year, german] of [
    [1945, 'Germany (UK)'],
    [1960, 'West Germany'],
    [2010, 'Germany'],
  ]) {
    for (const id of [925, 2622, 2623, 2624, 2625]) assert.equal(affiliation(year, id), 'Netherlands')
    for (const id of [931, 1735, 1736, 1737, 1738, 1739, 1743, 1745, 2172, 2626, 2628, 3654])
      assert.equal(affiliation(year, id), german)
    for (const id of [932, 933, 1750, 2629]) assert.equal(affiliation(year, id), 'Denmark')
  }
})
