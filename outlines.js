// Index short runs of each physical ring once. Each run includes its next
// endpoint, so a hidden run can be replaced by a single off-screen chord.
const outlineIndex = new WeakMap()
function indexOutline(shape) {
  if (outlineIndex.has(shape)) return outlineIndex.get(shape)
  const rings = shape.coordinates.map(([ring]) => {
    const xyz = new Float64Array(3 * ring.length)
    for (let i = 0; i < ring.length; i++) {
      const lambda = (ring[i][0] * Math.PI) / 180,
        phi = (ring[i][1] * Math.PI) / 180
      xyz[3 * i] = Math.cos(phi) * Math.cos(lambda)
      xyz[3 * i + 1] = Math.cos(phi) * Math.sin(lambda)
      xyz[3 * i + 2] = Math.sin(phi)
    }
    const runs = []
    for (let start = 0; start < ring.length - 1; start += 48) {
      const end = Math.min(start + 48, ring.length - 1)
      const x = xyz[start * 3],
        y = xyz[start * 3 + 1],
        z = xyz[start * 3 + 2]
      let radius2 = 0
      for (let j = start + 1; j <= end; j++) {
        const k = j * 3
        radius2 = Math.max(radius2, (x - xyz[k]) ** 2 + (y - xyz[k + 1]) ** 2 + (z - xyz[k + 2]) ** 2)
      }
      runs.push({ start, end, x, y, z, radius: Math.sqrt(radius2) })
    }
    let radius2 = 0,
      longest2 = 0
    for (let k = 3; k < xyz.length; k += 3) {
      radius2 = Math.max(
        radius2,
        (xyz[k] - xyz[0]) ** 2 + (xyz[k + 1] - xyz[1]) ** 2 + (xyz[k + 2] - xyz[2]) ** 2,
      )
      longest2 = Math.max(
        longest2,
        (xyz[k] - xyz[k - 3]) ** 2 + (xyz[k + 1] - xyz[k - 2]) ** 2 + (xyz[k + 2] - xyz[k - 1]) ** 2,
      )
    }
    return {
      ring,
      xyz,
      runs,
      longest2,
      bound: { x: xyz[0], y: xyz[1], z: xyz[2], radius: Math.sqrt(radius2) },
    }
  })
  outlineIndex.set(shape, rings)
  return rings
}

// Project each visible shore ring just once, including its exact horizon
// and viewport clipping. Island fills use the resulting paths directly.
function projectOutlines(shape, byId) {
  const lambda = (lon * Math.PI) / 180,
    phi = (lat * Math.PI) / 180
  const sl = Math.sin(lambda),
    cl = Math.cos(lambda),
    sp = Math.sin(phi),
    cp = Math.cos(phi)
  const width = (cx + 6) / r,
    height = (Math.max(cy, innerHeight - cy) + 6) / r
  function visible({ x, y, z, radius }) {
    if (radius >= 1) return true
    const front = x * cl + y * sl
    return (
      front * cp + z * sp >= -radius &&
      Math.abs(y * cl - x * sl) <= width + radius &&
      Math.abs(z * cp - front * sp) <= height + radius
    )
  }
  const whole = new Path2D()
  let path, started
  const stream = projection.stream({
    polygonStart() {},
    polygonEnd() {},
    lineStart() {
      started = false
    },
    point(x, y) {
      if (!started) {
        path.moveTo(x, y)
        started = true
      } else path.lineTo(x, y)
    },
    lineEnd() {
      path.closePath()
    },
  })
  const tolerance = (0.65 / r) ** 2
  const outlines = indexOutline(shape)
  for (let id = 0; id < outlines.length; id++) {
    const { ring, xyz, runs, bound, longest2 } = outlines[id]
    if (!visible(bound)) continue
    path = byId ? new Path2D() : whole
    // A small ring entirely in front of the horizon needs only a rotation.
    // Use D3 whenever a great-circle edge could bow by over a quarter pixel.
    const depth = (bound.x * cl + bound.y * sl) * cp + bound.z * sp
    if (depth > bound.radius && longest2 * r < 1.9 && bound.radius * r < 500) {
      for (let j = 0; j < xyz.length - 3; j += 3) {
        const x = cx + r * (xyz[j + 1] * cl - xyz[j] * sl)
        const y = cy - r * (xyz[j + 2] * cp - (xyz[j] * cl + xyz[j + 1] * sl) * sp)
        if (!j) path.moveTo(x, y)
        else path.lineTo(x, y)
      }
      path.closePath()
      if (byId) {
        byId.set(id, path)
        whole.addPath(path)
      }
      continue
    }
    started = false
    const points = []
    for (const run of runs) {
      const { start, end } = run
      points.push(ring[start])
      if (runs.length > 3 && !visible(run)) continue
      let last = start * 3
      for (let i = start + 1; i < end; i++) {
        const j = i * 3
        // Discard only subpixel detail, using a camera-independent
        // threshold at this scale. Keep small islands intact.
        if (
          ring.length > 12 &&
          (xyz[j] - xyz[last]) ** 2 +
            (xyz[j + 1] - xyz[last + 1]) ** 2 +
            (xyz[j + 2] - xyz[last + 2]) ** 2 <
            tolerance
        )
          continue
        points.push(ring[i])
        last = j
      }
    }
    // A reduced ring can wind the other way (e.g. a long, thin island).
    // D3 would fill the complement of the ring, covering the whole globe.
    points.push(ring[0])
    let draw = points
    if (points.length !== ring.length) {
      if (points.length < 4) draw = ring
      else if (d3.geoArea({ type: 'Polygon', coordinates: [points] }) > 2 * Math.PI) draw = ring
    }
    stream.polygonStart()
    stream.lineStart()
    for (let i = 0; i < draw.length - 1; i++) stream.point(...draw[i])
    stream.lineEnd()
    stream.polygonEnd()
    if (byId && started) {
      byId.set(id, path)
      whole.addPath(path)
    }
  }
  return whole
}
