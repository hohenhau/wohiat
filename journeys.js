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
    const parts = f.journeys[end.startTime] ?? [['land']]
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
  const index = f.stopIndex(year)
  const all = lifeLegs(f)
  // A final observation at the same address adds no journey.
  const previous = all.findLast((leg) => leg.index <= index)?.index
  const next = all.find((leg) => leg.index > index)?.index
  return all
    .filter((leg) => selected || leg.index === previous || leg.index === next)
    .map((leg) => ({ ...leg, future: leg.index > index }))
}

// Sample the colour along the spline in travel order. Length is accumulated
// across transfers so a change of transport never resets the gradient.
const routeRuns = new WeakMap()
function coloredRuns(life) {
  if (routeRuns.has(life)) return routeRuns.get(life)
  const result = new Map()
  for (let i = 1; i < life.stops.length; i++) {
    const legs = lifeLegs(life).filter((leg) => leg.index === i)
    let total = 0
    const sections = legs.map(({ geometry }) => {
      const points = geometry.coordinates
      const distances = [total]
      for (let j = 1; j < points.length; j++) {
        total += d3.geoDistance(points[j - 1], points[j])
        distances.push(total)
      }
      return { geometry, points, distances }
    })
    for (const { geometry, points, distances } of sections) {
      const runs = []
      let first = 0
      for (let j = 1; j < points.length; j++) {
        if (j < points.length - 1 && distances[j] - distances[first] < total / 32) continue
        const progress = (distances[first] + distances[j]) / (2 * total || 1)
        runs.push({
          color: routeColor(life, i - 1 + progress),
          line: { type: 'LineString', coordinates: points.slice(first, j + 1) },
        })
        first = j
      }
      result.set(geometry, runs)
    }
  }
  routeRuns.set(life, result)
  return result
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
      if (!selected) {
        ctx.strokeStyle = color
        ctx.stroke(path)
        continue
      }
      let distance = 0
      for (const { line, color: shade } of coloredRuns(f).get(geometry)) {
        ctx.strokeStyle = shade
        ctx.lineDashOffset = distance
        ctx.stroke(projectedPath(line))
        if (future) distance += trace.measure(line)
      }
      ctx.lineDashOffset = 0
    }
    ctx.restore()
  }
  const current = f.stopIndex(year)
  f.stops.forEach(({ point }, i) => {
    if (i === current || (!selected && Math.abs(i - current) > 1)) return
    const [x, y, z] = project(point.position)
    if (z <= 0) return
    ctx.beginPath()
    ctx.arc(x, y, 3.5, 0, Math.PI * 2)
    const shade = selected ? routeColor(f, i) : color
    ctx.fillStyle = i < current ? shade : '#202031'
    ctx.strokeStyle = selected ? shade : '#f0e9ff'
    ctx.lineWidth = 1.3
    ctx.fill()
    ctx.stroke()
  })
  ctx.restore()
}
