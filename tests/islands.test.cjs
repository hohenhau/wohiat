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
test('Mediterranean islands stay covered on both sides of the 1782 fade', () => {
  for (const year of [1715, 1783]) {
    for (const id of [894, 898, 2989, 2990, 3204, 3205, 3206, 875, 2599, 906, 907, 908])
      assert.ok(affiliation(year, id), year + ' ring ' + id)
    for (const id of [894, 898, 2989]) assert.equal(affiliation(year, id), 'Spain')
  }
  assert.equal(affiliation(1783, 3205), 'Kingdom of Sardinia')
  assert.equal(affiliation(1783, 3206), 'France')
  assert.equal(affiliation(1783, 875), 'Malta|Order of St John')
})
test('date-specific transfers take precedence over a multi-decade fade', () => {
  const transfer = vm.runInNewContext(
    ['data/island-history', 'islands']
      .map((file) => fs.readFileSync(__dirname + '/../' + file + '.js', 'utf8'))
      .join('\n') + ';islandTransfer',
  )
  assert.equal(transfer(2990, 1782), 'United Kingdom')
  assert.equal(transfer(2990, 1783), 'Spain')
  assert.equal(transfer(3206, 1765), 'Corsican Republic')
  assert.equal(transfer(3206, 1782), 'France')
  assert.equal(transfer(3205, 1782), 'Kingdom of Sardinia')
  assert.equal(transfer(3205, 2010), null)
})
test('all dates use well-formed affiliation keys, including flagged estimates', () => {
  for (const groups of Object.values(links))
    for (const key of Object.keys(groups)) {
      const parts = key.replace(/\|~$/, '').split('|')
      assert.ok(parts.length <= 2 && parts.every((p) => p && p !== '~'), key)
    }
})
test('large western Mediterranean islands remain assigned across early modern and later maps', () => {
  for (const year of Object.keys(links)
    .map(Number)
    .filter((y) => y >= 1492))
    for (const id of [2989, 2990, 3204, 3205, 3206])
      assert.ok(affiliation(year, id), year + ' ring ' + id)
})
test('large Arctic islands and their islets inherit the appropriate dated affiliations', () => {
  for (const year of [1930, 1938, 1945, 1960, 1994, 2000, 2010]) {
    for (const id of [51, 53, 55, 3061, 3863, 3783, 3784])
      assert.equal(
        affiliation(year, id)?.replace(/\|~$/, ''),
        year < 1994 ? 'USSR' : 'Russia',
        year + ' ring ' + id,
      )
    if (year >= 1994) {
      for (const id of [3199, 3795]) assert.equal(affiliation(year, id), 'Canada')
      assert.equal(affiliation(year, 3216), 'Norway')
      // Divided islands must retain the individual political polygons.
      for (const id of [22, 33, 76, 2552, 3203]) assert.equal(affiliation(year, id), undefined)
    }
  }
})
test('Greenland uses the full shore in the postwar frame without combining divided islands', () => {
  assert.equal(affiliation(1920, 32), 'Greenland|Denmark')
  for (const id of [61, 62, 63, 64]) assert.equal(affiliation(1920, id), 'Greenland|Denmark|~')
  for (const id of [8, 12]) assert.equal(affiliation(1920, id), undefined)
})

test('Java is linked across the historical gap and the Amazon estuary estimate stays marked', () => {
  for (const date of [1800, 1815, 1878]) {
    assert.match(affiliation(date, 6), /^(Dutch East Indies|Netherlands Indies)$/)
    assert.match(affiliation(date, 7), /Brazil\|~$/)
  }
})
