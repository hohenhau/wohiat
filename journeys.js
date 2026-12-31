// Intermediate waypoints guide curves around coasts. Only the stops in
// features.js are dated observations. A mode switch is a port or crossing.
const itineraries = {
  'Charles Darwin': {
    1825: [['land', [-2.61, 53.35], [-2.58, 54.1], [-2.9, 54.9]]],
    1828: [['land', [-2.1, 55.55], [-1.65, 54.85], [-1.1, 53.8], [-0.65, 52.8]]],
    1831: [['land', [-0.7, 51.9], [-2.15, 51.4], [-3.4, 50.83]]],
    1832: [
      [
        'sea',
        [-4.5, 49.8],
        [-9, 47],
        [-14.8, 39],
        [-18.7, 30],
        [-20, 24],
        [-21.9, 16.3],
        [-22.3, 15.2],
        [-23.34, 14.74],
        [-28, 7],
        [-34, -2],
        [-34, -9],
        [-36.9, -12.4],
        [-38.28, -13.21],
        [-38.4, -17],
        [-40, -21.5],
        [-42, -23.4],
        [-43.1, -23.1],
        [-43.122, -22.96],
        [-43.16, -22.918285],
      ],
      ['land'],
    ],
    1834: [
      ['land', [-43.16, -22.918285]],
      [
        'sea',
        [-43.13, -22.96],
        [-43, -23.6],
        [-46, -27],
        [-50, -33],
        [-54, -35.6],
        [-56.16, -35.13],
        [-56, -36.4],
        [-59, -40.2],
        [-62.8, -42.65],
        [-64, -47],
        [-64, -53],
        [-63.3, -55.4],
        [-67, -56.6],
        [-73, -56.5],
        [-77, -51],
        [-76, -44],
        [-75.3, -41.87],
        [-74.5, -37],
        [-72.8, -33.5],
      ],
    ],
    1835: [
      [
        'sea',
        [-72.5, -31],
        [-72.3, -23],
        [-75.5, -17],
        [-77.6, -14],
        [-77.32, -12.22],
        [-82, -7],
        [-89.9, -1.7],
        [-90.57, -0.89],
        [-90.537501, -0.685],
      ],
      ['land'],
    ],
    1836: [
      ['land', [-90.537501, -0.685]],
      [
        'sea',
        [-90.66, -1.36],
        [-93, -2],
        [-105, -6],
        [-128, -13],
        [-149.7, -17.35],
        [-165, -23],
        [179, -32],
        [174.3, -34.32],
        [170, -32],
        [159, -32],
        [151.5, -33.87],
        [151.8, -38],
        [148.9, -42],
        [147.8, -43.9],
        [145, -44.5],
        [136, -40],
        [125, -36],
        [118, -35.5],
        [112, -35],
        [108, -26],
        [96.83, -12.16],
        [78, -16],
        [58.4, -20.7],
        [57.5, -21.65],
        [45, -29],
        [29, -36],
        [20, -36],
        [17, -35],
        [16, -30],
        [-5.86, -16.06],
        [-14.48, -8.07],
        [-27, -10],
        [-37.35, -13.4],
        [-38.28, -13.21],
        [-37.2, -12.5],
        [-36, -10.8],
        [-34.6, -8],
        [-31, 5],
        [-26, 23],
        [-26.9, 38.3],
        [-18, 45],
        [-7, 49],
        [-5.07, 49.8],
        [-5.068987, 50.138146],
      ],
      ['land'],
    ],
    1837: [['land', [-5.1, 50.23], [-4.55, 50.52], [-3.3, 50.95], [-1.9, 51.1]]],
  },
  'Leonardo da Vinci': {
    1482: [['land', [11.1, 44.1], [10.45, 44.72], [9.65, 45.05]]],
    1500: [['land', [9.58, 45.05], [10.35, 44.66], [11, 44.2]]],
    1513: [['land', [11.55, 43.25], [12.1, 42.57]]],
    1516: [
      [
        'land',
        [11.9, 42.8],
        [11.3, 43.7],
        [10.15, 44.8],
        [8, 45.05],
        [6.85, 45.4],
        [4.83, 45.76],
        [3.1, 46.56],
      ],
    ],
  },
  'Albert Einstein': {
    1896: [['land', [9, 48.04], [8.6, 47.78]]],
    1902: [['land', [8.07, 47.33]]],
    1911: [['land', [8.43, 47.42], [9.11, 47.96], [11.55, 48.17], [12.5, 49.15]]],
    1914: [['land', [13.77, 51.04]]],
    1933: [
      ['land', [10, 52.2], [6.7, 51.3], [4.4, 50.9], [2.27599, 51.051331]],
      ['sea', [1.42, 51.1], [1.333494, 51.125221]],
      ['land', [0.1, 51.3], [-1.32288, 50.86216]],
      [
        'sea',
        [-1.26, 50.79],
        [-1.13, 50.77],
        [-0.8, 50.65],
        [-0.8, 50.45],
        [-2, 49.8],
        [-6, 49.3],
        [-20, 48],
        [-38, 46],
        [-55, 42.5],
        [-70, 39.6],
        [-73.85, 40.46],
        [-74.02, 40.53],
        [-74.04, 40.62],
        [-74.044819, 40.701321],
      ],
      ['land', [-74.22, 40.74], [-74.36, 40.59]],
    ],
  },
  'Alexander the Great': {
    '-334': [
      [
        'land',
        [22.9, 40.85],
        [23.8, 41.05],
        [24.8, 41.19],
        [25.85, 40.93],
        [26.9, 40.78],
        [26.93, 40.6],
        [26.7, 40.5],
        [26.46, 40.36],
        [26.410714, 40.224643],
      ],
      ['sea', [26.451538, 40.204231]],
      ['land', [26.57, 40.22]],
    ],
    '-331': [
      [
        'land',
        [27.4, 39.7],
        [27.5, 38.1],
        [28, 37.35],
        [30.9, 37.4],
        [33.5, 37.25],
        [35.8, 37.15],
        [36.55, 36.7],
        [36.25, 34.8],
        [35.6, 33],
        [35, 31.8],
        [34.3, 31.03],
        [32.5, 30.7],
        [31.2, 30.2],
      ],
    ],
    '-330': [
      [
        'land',
        [31.12, 30.4],
        [32.65, 30.7],
        [34.25, 31.1],
        [35.6, 33],
        [37.7, 36.5],
        [40.6, 36.6],
        [43.4, 36.53],
        [44.42, 32.54],
        [48.3, 32.2],
        [51.6, 30.6],
      ],
    ],
    '-326': [
      [
        'land',
        [54.2, 32.1],
        [51.5, 35.6],
        [56, 36.2],
        [62, 34.4],
        [65.7, 31.6],
        [69, 34.6],
        [67.6, 36.8],
        [68.9, 34.6],
        [71.7, 34],
      ],
    ],
    '-323': [
      ['land', [71.5, 30], [68.4, 26.35], [65, 26.3], [60, 26], [56.9, 28.5], [53, 30], [48.4, 32.1]],
    ],
  },
}
// Sample a cubic Hermite spline in unwrapped longitude. Bounded tangents
// keep a short port approach from overshooting after a long ocean passage.
function smoothLeg(points, minimumSteps = 16) {
  const p = []
  for (const [x, y] of points) {
    const prev = p.at(-1)
    const u = prev ? x + 360 * Math.round((prev[0] - x) / 360) : x
    if (!prev || prev[0] !== u || prev[1] !== y) p.push([u, y])
  }
  const line = []
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      before = p[i - 2] ?? a,
      after = p[i + 1] ?? b
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    const tangent = (l, r) => {
      const dx = r[0] - l[0],
        dy = r[1] - l[1],
        s = Math.min(0.5, length / (Math.hypot(dx, dy) || 1))
      return [dx * s, dy * s]
    }
    const u = tangent(before, b),
      v = tangent(a, after)
    const steps = Math.max(minimumSteps, Math.ceil(length * 5))
    for (let j = 0; j < steps; j++) {
      const t = j / steps,
        k = 1 - t
      const [x, y] = a.map(
        (x, d) =>
          x * k * k * (1 + 2 * t) + b[d] * t * t * (1 + 2 * k) + u[d] * t * k * k - v[d] * t * t * k,
      )
      line.push([x > 180 ? x - 360 : x < -180 ? x + 360 : x, y])
    }
  }
  if (line.length) line.push(points.at(-1))
  return line
}
function lifeLegs(f) {
  if (f.legs) return f.legs
  f.legs = []
  for (let i = 1; i < f.coordinates.length; i++) {
    const end = f.coordinates[i]
    let start = f.coordinates[i - 1].position
    const parts = itineraries[f.name]?.[end.startTime] ?? [['land']]
    parts.forEach(([mode, ...points], j) => {
      if (j === parts.length - 1) points.push(end.position)
      const coordinates = smoothLeg([start, ...points])
      if (coordinates.length)
        f.legs.push({ mode, index: i, geometry: { type: 'LineString', coordinates } })
      start = points.at(-1)
    })
  }
  return f.legs
}
function visibleLegs(f, year, selected = false) {
  if (!f.visible(year)) return []
  const index = f.coordinates.findLastIndex((p) => p.startTime <= year)
  const all = lifeLegs(f)
  // A final observation at the same address adds no journey.
  const previous = all.findLast((leg) => leg.index <= index)?.index
  const next = all.find((leg) => leg.index > index)?.index
  return all
    .filter((leg) => selected || leg.index === previous || leg.index === next)
    .map((leg) => ({ ...leg, future: leg.index > index }))
}

// Both route types use the same projected shoreline as the political layer.
// Even-odd inverse clipping also handles islands and holes at the horizon.
function clipSurface(ink, mode) {
  const exclude = (path) => {
    const inverse = new Path2D()
    inverse.rect(0, 0, innerWidth, innerHeight)
    inverse.addPath(path)
    ink.clip(inverse, 'evenodd')
  }
  if (mode === 'land') ink.clip(shorePath, 'evenodd')
  else exclude(shorePath)
  exclude(lakePath)
}
function drawLife(f, color) {
  const selected = selectedLife === f
  const legs = visibleLegs(f, year, selected)
  ctx.save()
  ctx.lineCap = ctx.lineJoin = 'round'
  for (const medium of ['land', 'sea']) {
    const links = legs.filter((leg) => leg.mode === medium)
    if (!links.length) continue
    ctx.save()
    clipSurface(ctx, medium)
    for (const { geometry, future } of links) {
      const path = projectedPath(geometry)
      ctx.setLineDash(future ? [0.1, 7] : [])
      ctx.strokeStyle = '#1b123de0'
      ctx.lineWidth = future ? 5 : 4.5
      ctx.stroke(path)
      ctx.lineWidth = future ? 3 : 2.5
      ctx.strokeStyle = color
      ctx.stroke(path)
    }
    ctx.restore()
  }
  const current = f.coordinates.findLastIndex((p) => p.startTime <= year)
  f.stops.forEach(({ point }, i) => {
    if (i === current || (!selected && Math.abs(i - current) > 1)) return
    const [x, y, z] = project(point.position)
    if (z <= 0) return
    ctx.beginPath()
    ctx.arc(x, y, 3.5, 0, Math.PI * 2)
    ctx.fillStyle = i < current ? color : '#202031'
    ctx.strokeStyle = '#f0e9ff'
    ctx.lineWidth = 1.3
    ctx.fill()
    ctx.stroke()
  })
  ctx.restore()
}
