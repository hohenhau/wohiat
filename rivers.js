// The same undated BoundarySegment can also be used in a Border, reversed
// or forward. A dated polity never changes the underlying river's lifetime.
function riverSegment(id, points) {
  const coordinates = points.map((point) => {
    const key = point.join(',')
    if (!riverVertices.has(key)) riverVertices.set(key, Object.freeze(SpaceTimeCoordinate.from(point)))
    return riverVertices.get(key)
  })
  return new BoundarySegment({ id, type: 'river', coordinates })
}

// Interpolating cubic spline through each mapped vertex. Bound the tangent
// by the local chord so short bends do not overshoot into the next meander.
function riverSpline(points) {
  if (points.length < 2) return ''
  const pair = (x, y) => Math.round(x * 100) / 100 + ',' + Math.round(y * 100) / 100
  let d = 'M' + pair(...points[0])
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      prev = points[i - 2] || a,
      next = points[i + 1] || b
    const limit = Math.hypot(b[0] - a[0], b[1] - a[1]) / 3
    function control(p, from, to) {
      const x = to[0] - from[0],
        y = to[1] - from[1],
        t = Math.min(1 / 6, limit / (Math.hypot(x, y) || 1))
      return pair(p[0] + x * t, p[1] + y * t)
    }
    d += 'C' + control(a, prev, b) + ' ' + control(b, next, a) + ' ' + pair(...b)
  }
  return d
}
const riverLayer = document.querySelector('#rivers')
const rivers = atlasData.geography.rivers.map(([name, km, lines]) => {
  const sampled = lines.some((line) => waterways.curves.has(line))
  const coordinates = lines.map(
    (line) => waterways.curves.get(line) ?? (sampled ? smoothLeg(line, 6) : line),
  )
  const segments = coordinates.map((line, i) => riverSegment('river/' + name + '/' + i, line))
  const geometry = { type: 'MultiLineString', coordinates }
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.dataset.name = name
  riverLayer.append(path)
  // At world scale a single angular bound excludes rivers wholly behind the globe.
  const center = coordinates[0][0]
  let span = 0
  for (const line of coordinates)
    for (const point of line) span = Math.max(span, d3.geoDistance(center, point))
  return { name, km, segments, geometry, path, sampled, center, span }
})
const riverGrid = new RegionGrid(rivers, ({ geometry }) => d3.geoBounds(geometry))
let riverView
function drawRivers() {
  const visible = mode === 'human' && layers.rivers
  riverLayer.style.display = visible ? '' : 'none'
  if (!visible) return
  riverLayer.style.stroke = layers.satellite ? '#62c5fa' : '#187db9'
  if (riverView === viewKey) return
  riverView = viewKey
  const width = clamp(0.78 + 0.46 * Math.log2(Math.max(1, r / 300)), 0.78, 3.3)
  const bounds = viewBounds(lon, lat, r, cx, Math.max(cy, innerHeight - cy), 64)
  const nearby = bounds && riverGrid.query(bounds)
  const cameraPoint = [lon, lat]
  for (const river of rivers) {
    const { geometry, path, km, sampled } = river
    if (
      nearby ? !nearby.has(river) : d3.geoDistance(cameraPoint, river.center) > Math.PI / 2 + river.span
    ) {
      if (path.hasAttribute('d')) path.removeAttribute('d')
      continue
    }
    const lines = []
    // D3 splits lines at the horizon and viewport before spline fitting.
    trace.context({
      moveTo(x, y) {
        lines.push([[x, y]])
      },
      lineTo(x, y) {
        lines.at(-1).push([x, y])
      },
    })(geometry)
    // Already-sampled courses share the exact polyline used for map fills.
    // Preserve both endpoints of clipped lines. Fitting cubic commands to
    // subpixel meanders adds thousands of invisible controls at world scale.
    if (!sampled && r < 2000) {
      for (const line of lines) {
        let n = 1
        for (let i = 1; i < line.length; i++) {
          const [x, y] = line[i],
            last = line[n - 1]
          if (i === line.length - 1 || (x - last[0]) ** 2 + (y - last[1]) ** 2 >= 0.55 ** 2)
            line[n++] = line[i]
        }
        line.length = n
      }
    }
    const d = sampled
      ? lines.map((line) => 'M' + line.map(([x, y]) => x.toFixed(3) + ',' + y.toFixed(3)).join('L'))
      : lines.map(riverSpline)
    path.setAttribute('d', d.join(''))
    path.setAttribute('stroke-width', width * clamp(Math.sqrt(km / 2600), 0.8, 1.3))
  }
}
