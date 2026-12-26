class Feature extends Temporal {
  constructor(
    layer,
    kind,
    name,
    startTime,
    endTime,
    vertices,
    note = '',
    shape = 'point',
    movement = 'recorded',
  ) {
    super({ startTime, endTime })
    Object.assign(this, { layer, kind, name, note, shape, movement })
    this.coordinates = vertices.map(SpaceTimeCoordinate.from)
    if (shape === 'area') {
      this.region = new Region({
        id: name,
        name,
        borders: [Border.fromRing(name, this.coordinates.slice(1))],
      })
    }
    if (shape === 'route') {
      this.coordinates.forEach((point, i) => {
        const previous = this.coordinates[i - 1]
        if (
          point.startTime === undefined ||
          !point.interval(this) ||
          (previous && (previous.endTime ?? Infinity) >= point.startTime)
        )
          throw new RangeError('Route positions must have ordered, non-overlapping intervals')
      })
    }
  }
  visible(time) {
    return (
      super.visible(time) &&
      (this.shape === 'route'
        ? time >= this.coordinates[0].startTime
        : this.coordinates[0].visible(time, this))
    )
  }
  location(time) {
    if (!this.visible(time)) return null
    if (this.shape !== 'route') return { position: this.coordinates[0].position, status: 'recorded' }
    const i = this.coordinates.findLastIndex((p) => p.startTime <= time)
    const p = this.coordinates[i],
      next = this.coordinates[i + 1]
    if (p.visible(time, this)) return { position: p.position, status: 'recorded', point: p }
    if (this.movement === 'linear' && next) {
      // Interpolate across the shorter longitude arc and omit calendar year zero.
      const axis = (t) => (t > 0 ? t - 1 : t)
      const t = (axis(time) - axis(p.endTime)) / (axis(next.startTime) - axis(p.endTime))
      const dx = ((next.longitude - p.longitude + 540) % 360) - 180
      return {
        position: [
          ((p.longitude + t * dx + 540) % 360) - 180,
          p.latitude + t * (next.latitude - p.latitude),
        ],
        status: 'estimated',
      }
    }
    return { position: p.position, status: 'last known', point: p }
  }
  anchor(time) {
    return this.location(time)?.position
  }
  path(time) {
    if (!this.visible(time)) return []
    if (this.shape === 'area') return this.region.ringsAt(time, this)[0] ?? []
    const points = this.coordinates
      .filter((p) => (p.startTime ?? this.startTime) <= time)
      .map((p) => p.position)
    const loc = this.location(time)
    if (loc.status === 'estimated') points.push(loc.position)
    return points
  }
}
const cities = [
  ['Rome', 12.49, 41.9, -700],
  ['Alexandria', 29.92, 31.2, -331],
  ['Ctesiphon', 44.58, 33.09, -100, 750],
  ['Carthage', 10.32, 36.85, -800, 698],
  ['Athens', 23.73, 37.98, -2000],
  ['Meroë', 33.72, 16.94, -600, 350],
  ['Londinium', -0.1, 51.51, 50, 410],
  ['London', -0.1, 51.51, 900],
  ['Byzantium', 28.97, 41, -650, 329],
  ['Constantinople', 28.97, 41, 330, 1453],
  ['Istanbul', 28.97, 41, 1454],
  ['Persepolis', 52.89, 29.93, -510, -330],
  ['Jerusalem', 35.22, 31.78, -1500],
  ['Babylon', 44.42, 32.54, -1800, 50],
  ['Memphis', 31.25, 29.85, -2800, -1],
  ['Ur', 46.1, 30.96, -3500, -500],
  ['Mohenjo-daro', 68.14, 27.33, -2500, -1900],
  ['Petra', 35.44, 30.33, -300, 600],
  ['Luoyang', 112.45, 34.62, -700],
  ['Pataliputra', 85.14, 25.6, -450, 600],
  ['Teotihuacan', -98.84, 19.69, -50, 550],
  ['Kyoto', 135.76, 35.01, 794],
  ['Paris', 2.35, 48.85, 400],
  ['Baghdad', 44.37, 33.32, 762],
  ['Cairo', 31.24, 30.04, 970],
  ['Timbuktu', -3, 16.77, 1200],
  ['Cusco', -71.97, -13.52, 1200],
  ['Tenochtitlan', -99.13, 19.43, 1325, 1521],
  ['New York', -74, 40.71, 1664],
  ['Tokyo', 139.69, 35.68, 1868],
  ['Sydney', 151.21, -33.87, 1788],
]
const features = cities.map(
  ([n, x, y, a, b = null]) =>
    new Feature(
      'cities',
      'City',
      n,
      a,
      b,
      [[x, y]],
      'Dates indicate approximate atlas coverage for this place name.',
    ),
)
function event(name, year, x, y, note, radius = 0, end = year, layer = 'events') {
  const points = [[x, y]]
  if (radius)
    for (let i = 0; i < 48; i++) {
      const a = (i * Math.PI) / 24
      points.push([
        x + (radius * Math.cos(a)) / (111 * Math.cos((y * Math.PI) / 180)),
        y + (radius * Math.sin(a)) / 111,
      ])
    }
  features.push(
    new Feature(
      layer,
      layer === 'wars' ? 'Conflict' : 'Event',
      name,
      year,
      end,
      points,
      note,
      radius ? 'area' : 'point',
    ),
  )
}
event(
  'Assassination of Franz Ferdinand',
  1914,
  18.428,
  43.858,
  '28 June 1914 · Sarajevo. Archduke Franz Ferdinand and Sophie were killed near the Latin Bridge.',
)
event(
  'Battle of the Somme',
  1916,
  2.73,
  50.02,
  'July–November 1916 · A schematic 18 km area around the battlefield in northern France.',
  18,
  1916,
  'wars',
)
event(
  'Atomic bombing of Hiroshima',
  1945,
  132.454,
  34.395,
  '6 August 1945 · A 2 km circle for orientation only. It does not model damage or exposure.',
  2,
)
event('Eruption of Vesuvius', 79, 14.43, 40.82, 'The eruption buried Pompeii and Herculaneum.')
event('Assassination of Julius Caesar', -44, 12.477, 41.895, '15 March 44 BCE · Rome.')
event(
  'Battle of Actium',
  -31,
  20.72,
  38.94,
  'Naval battle off western Greece. Approximate location.',
  12,
  -31,
  'wars',
)
event(
  'First Dacian War',
  101,
  23.3,
  45.62,
  'A schematic area around the Dacian heartland.',
  115,
  102,
  'wars',
)
event(
  'Fall of Constantinople',
  1453,
  28.97,
  41,
  '29 May 1453 · Ottoman forces took the city.',
  7,
  1453,
  'wars',
)
// A residence is a relationship to a milestone, never a continuous position.
// Other visits and journeys may occur while the residence is active.
function person(kind, n, end, points, labels, residences = [], via = {}) {
  const life = new Feature(
    'people',
    kind,
    n,
    points[0][2],
    end,
    points,
    'Lines link selected milestones. Dashed links lead to later stops.',
    'route',
  )
  life.stops = life.coordinates.map((point, i) => ({ point, label: labels[i] }))
  // Within-year waypoints describe a link without claiming a year-long stay.
  life.track = life.stops.flatMap(({ point }) => [
    ...(via[point.startTime] ?? []).map(([x, y]) => SpaceTimeCoordinate.from([x, y, point.startTime])),
    point,
  ])
  life.residences = residences.map(({ index, endTime, place }) => {
    const stop = life.stops[index]
    return { stop, place, period: new Temporal({ startTime: stop.point.startTime, endTime }) }
  })
  features.push(life)
}
person(
  'Naturalist',
  'Charles Darwin',
  1882,
  [
    [-2.75, 52.71, 1809],
    [-3.19, 55.95, 1825],
    [0.12, 52.2, 1828],
    [-4.14, 50.37, 1831],
    [-43.17, -22.9, 1832],
    [-71.6, -33, 1834],
    [-90.5, -0.6, 1835],
    [-5.07, 50.15, 1836],
    [-0.12, 51.51, 1837],
    [0.05, 51.33, 1842],
    [0.05, 51.33, 1882],
  ],
  [
    'Born in Shrewsbury',
    'Edinburgh',
    'Cambridge',
    'Beagle departs Plymouth',
    'Rio de Janeiro',
    'Valparaíso',
    'Galápagos Islands',
    'Sydney to Falmouth',
    'London',
    'Moved to Down House',
    'Died at Down House',
  ],
  [{ index: 9, endTime: 1882, place: 'Down House' }],
  {
    1832: [
      [-23.51, 14.92],
      [-38.51, -12.97],
    ],
    1834: [
      [-56.16, -34.9],
      [-64.3, -42.5],
      [-68, -55.2],
      [-73.76, -41.87],
    ],
    1835: [[-77.15, -12.06]],
    1836: [
      [151.21, -33.87],
      [147.33, -42.88],
      [117.88, -35.03],
      [96.83, -12.16],
      [57.5, -20.16],
      [18.42, -33.92],
      [-5.72, -15.93],
      [-14.42, -7.93],
      [-38.51, -12.97],
      [-34.88, -8.05],
      [-27.22, 38.65],
    ],
  },
)
person(
  'Artist',
  'Leonardo da Vinci',
  1519,
  [
    [10.92, 43.78, 1452],
    [11.25, 43.77, 1472],
    [9.19, 45.46, 1482],
    [11.25, 43.77, 1500],
    [12.49, 41.9, 1513],
    [0.99, 47.41, 1516],
  ],
  ['Vinci', 'Florence', 'Milan', 'Florence', 'Rome', 'Amboise'],
)
person(
  'Physicist',
  'Albert Einstein',
  1955,
  [
    [9.99, 48.4, 1879],
    [8.54, 47.37, 1896],
    [7.45, 46.95, 1902],
    [14.43, 50.08, 1911],
    [13.4, 52.52, 1914],
    [-74.65, 40.35, 1933],
  ],
  ['Ulm', 'Zürich', 'Bern', 'Prague', 'Berlin', 'Princeton'],
)
person(
  'General',
  'Alexander the Great',
  -323,
  [
    [22.52, 40.76, -356],
    [26.68, 40.32, -334],
    [29.92, 31.2, -331],
    [52.89, 29.93, -330],
    [73.7, 32.8, -326],
    [44.42, 32.54, -323],
  ],
  ['Pella', 'Granicus', 'Alexandria', 'Persepolis', 'Hydaspes', 'Babylon'],
)
// Illustrative peak ice outlines for the recent geological view.
const iceFields = [
  [
    [-152, 62],
    [-140, 68],
    [-125, 70],
    [-99, 75],
    [-76, 81],
    [-62, 74],
    [-63, 63],
    [-53, 53],
    [-63, 45],
    [-74, 40.7],
    [-83, 40],
    [-90, 38],
    [-97, 43],
    [-111, 49],
    [-123, 47],
    [-132, 55],
  ],
  [
    [-10, 52],
    [-9, 59],
    [3, 63],
    [10, 71],
    [18, 79],
    [55, 79],
    [70, 72],
    [56, 65],
    [43, 61],
    [34, 56],
    [17, 52],
    [8, 54],
    [1, 58],
    [-2, 53],
  ],
  [
    [-75, -39],
    [-70, -43],
    [-68, -53],
    [-72, -55],
    [-76, -48],
  ],
]
