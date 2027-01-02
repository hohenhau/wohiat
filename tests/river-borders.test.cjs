const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const { snapshotRows, coastRows, buildTerritories, topology, riverTopology, riverData } =
  vm.runInNewContext(
    [
      'temporal',
      'data/boundaries',
      'data/modern',
      'data/interwar',
      'data/sudan',
      'data/shorelines',
      'territories',
      'data/rivers',
      'data/river-borders',
      'journeys',
      'river-borders',
    ]
      .map((f) => fs.readFileSync(__dirname + '/../' + f + '.js', 'utf8'))
      .join('\n') +
      ';({snapshotRows,coastRows,buildTerritories,topology:riverTopology(riverData,riverBorderData),riverTopology,riverData})',
  )

test('every linked reach shares immutable samples with both banks in opposite directions', () => {
  const riverPoints = new Set([...topology.curves.values()].flat())
  for (const date of [1945, 1960, 1994, 2000, 2010, 2012]) {
    const source = coastRows(snapshotRows(date), date)
    const raw = JSON.stringify(source)
    const records = buildTerritories(topology.apply(source, date), date, topology.points)
    const germany = date === 1945 ? 'Germany (France)' : date === 1960 ? 'West Germany' : 'Germany'
    const pairs = [
      ['upper', 'France', germany],
      ['high', 'Switzerland', germany],
      ['alpineSouth', 'Switzerland', date >= 1994 ? 'Liechtenstein' : 'Austria'],
      ['alpineNorth', 'Switzerland', 'Austria'],
      ['ironGates', 'Romania', date >= 1994 ? 'Serbia' : 'Yugoslavia'],
      ['timok', 'Romania', 'Bulgaria'],
      ['silistra', 'Romania', 'Bulgaria'],
    ]
    if (date === 1945) pairs.push(['occupation', 'Germany (France)', 'Germany (USA)'])
    if (date >= 1994)
      for (const id of ['bigBend', 'laredo', 'falcon', 'gulf'])
        pairs.push([id, 'United States', 'Mexico'])
    for (const [id, left, right] of pairs) {
      const path = topology.paths.get(id)
      assert.ok(path.length > 10 && path.every((p) => Object.isFrozen(p) && riverPoints.has(p)))
      const directions = [left, right].map((name) => {
        const area = records.find((r) => r.name === name)
        const ring = area.parts.map((p) => p[0]).find((r) => r.includes(path[1]))
        const i = ring?.indexOf(path[0])
        const dir = [1, -1].find(
          (d) => ring && path.every((p, j) => ring[(i + j * d + ring.length) % ring.length] === p),
        )
        assert.ok(dir, [date, id, name].join(' '))
        return dir
      })
      assert.equal(directions[0], -directions[1])
    }
    assert.equal(JSON.stringify(source), raw)
  }
})
test('unlinked dates, missing banks and uncertain claims keep their original borders', () => {
  const past = snapshotRows(1938)
  assert.equal(topology.apply(past, 1938), past)
  const banks = snapshotRows(2010).filter((r) => ['United States', 'Mexico'].includes(r[0]))
  const single = banks.slice(0, 1)
  assert.equal(topology.apply(single, 2010), single)
  const contested = [banks[0], [...banks[1], { disputed: true }]]
  assert.equal(topology.apply(contested, 2010), contested)
  assert.equal(topology.apply(banks, 1960), banks)
})
test('invalid reach references cannot silently change a frontier', () => {
  const reaches = { absent: ['Danube', [0, 0], [1, 1]] }
  assert.throws(() => riverTopology(riverData, { reaches, arcs: {}, groups: [] }), /absent/)
})
