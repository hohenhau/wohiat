const test = require('node:test'),
  assert = require('node:assert/strict')
const source = ['time', 'temporal', 'data/people', 'features']
  .map((n) => require('node:fs').readFileSync(__dirname + '/../' + n + '.js', 'utf8'))
  .join('\n')
const { Temporal, Feature, SpaceTimeCoordinate, BoundarySegment, Border, Region, features } =
  require('node:vm').runInNewContext(
    source + '\n;({Temporal,Feature,SpaceTimeCoordinate,BoundarySegment,Border,Region,features})',
  )
test('instant events, ongoing cities and inclusive conflict bounds', () => {
  const find = (n) => features.find((f) => f.name.includes(n))
  const event = find('Franz Ferdinand'),
    war = find('Dacian'),
    city = find('Rome')
  assert.equal(event.startTime, event.endTime)
  assert.ok(!event.visible(1913) && event.visible(1914) && !event.visible(1915))
  assert.equal(city.endTime, null)
  assert.ok(city.visible(2026))
  assert.ok(war.path(101).length && war.path(102).length && !war.path(103).length)
})
test('point, segment and border inherit within each region separately', () => {
  const shared = new BoundarySegment({
    id: 's',
    coordinates: [
      [0, 0],
      [1, 1],
    ],
  })
  const make = (reversed, startTime, endTime) =>
    new Region({
      startTime,
      endTime,
      borders: [
        new Border({
          segments: [
            { segment: shared, reversed },
            {
              segment: new BoundarySegment({
                coordinates: reversed
                  ? [
                      [0, 0],
                      [0, 1],
                      [1, 1],
                    ]
                  : [
                      [1, 1],
                      [1, 0],
                      [0, 0],
                    ],
              }),
            },
          ],
        }),
      ],
    })
  const a = make(false, 100, 150),
    b = make(true, 130, null)
  assert.equal(a.ringsAt(130)[0][0][0], 0)
  assert.equal(b.ringsAt(130)[0][0][0], 1)
  assert.ok(!a.ringsAt(151).length && b.ringsAt(151).length)
  assert.equal(shared.startTime, undefined)
  assert.equal(shared.coordinates[0].interval(a).endTime, 150)
})
test('child dates cannot extend parent lifetime or leave a broken ring', () => {
  const segment = new BoundarySegment({
    startTime: 5,
    endTime: 10,
    coordinates: [
      [0, 0],
      [1, 1, 7, 9],
      [0, 1],
      [0, 0],
    ],
  })
  const border = new Border({ segments: [{ segment }], startTime: 6, endTime: 8 })
  assert.equal(border.ringAt(6).length, 0)
  assert.equal(border.ringAt(7).length, 3)
  assert.equal(border.ringAt(9).length, 0)
  assert.throws(() => new Temporal({ startTime: 10, endTime: 3 }), /Invalid/)
  assert.throws(() => new SpaceTimeCoordinate({ longitude: 200, latitude: 0 }), /Invalid/)
})
test('residence, travel and gap behavior are distinct', () => {
  const route = (movement) =>
    new Feature(
      'people',
      'test',
      'Traveler',
      1900,
      1920,
      [
        [0, 0, 1900, 1905],
        [10, 10, 1915, 1920],
      ],
      '',
      'route',
      movement,
    )
  const trip = route('linear')
  assert.equal(trip.anchor(1905)[0], 0)
  assert.equal(trip.anchor(1910)[0], 5)
  assert.equal(trip.anchor(1915)[0], 10)
  assert.equal(trip.anchor(1921), undefined)
  assert.equal(route('recorded').location(1910).status, 'last known')
})
