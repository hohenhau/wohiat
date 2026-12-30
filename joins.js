// Fixed-point screen coordinates keep clipping error below a display pixel.
const units = 1024
function projectRings(geometry) {
  const rings = []
  trace.context({
    moveTo(x, y) {
      rings.push([])
      this.lineTo(x, y)
    },
    lineTo(x, y) {
      rings.at(-1).push({ X: Math.round(x * units), Y: Math.round(y * units) })
    },
    closePath() {},
  })(geometry)
  return rings
}
// A bend is eligible only when two distinct regions trace exactly the same
// two edges. Extra neighbours indicate a junction, which must stay fixed.
function sharedBends(entries, scale) {
  const nodes = new Map()
  const key = (p) => p.X + ',' + p.Y
  for (const entry of entries) {
    if (entry.culture) continue
    for (const ring of entry.rings) {
      const n = ring.length
      for (let i = 0; i < n; i++) {
        const a = ring[(i + n - 1) % n],
          b = ring[i],
          c = ring[(i + 1) % n],
          id = key(b)
        const node = nodes.get(id)
        if (node === null) continue
        if (node) {
          node.shared =
            !node.seen &&
            node.entry !== entry &&
            ((node.a === key(a) && node.c === key(c)) || (node.a === key(c) && node.c === key(a)))
          node.seen = true
          continue
        }
        nodes.set(id, null)
        const dx = a.X - b.X,
          dy = a.Y - b.Y,
          ex = c.X - b.X,
          ey = c.Y - b.Y
        const l = Math.hypot(dx, dy),
          r = Math.hypot(ex, ey)
        const cos = (dx * ex + dy * ey) / (l * r)
        // Leave sharp corners, long straight runs and subpixel detail alone.
        if (!(cos < -0.2 && cos > -0.9999) || Math.max(l, r) > scale * units * 1.35) continue
        const cut = Math.min(l * 0.38, r * 0.38, units * 16, scale * units * 0.12)
        if (cut >= units * 0.6) nodes.set(id, { entry, a: key(a), c: key(c), cut })
      }
    }
  }
  const bends = new Map()
  for (const [id, node] of nodes) if (node?.shared) bends.set(id, node.cut)
  return bends
}
function ringPath(rings, bends) {
  const path = new Path2D()
  for (const ring of rings) {
    const n = ring.length
    if (!n) continue
    if (!bends?.size) {
      path.moveTo(ring[0].X / units, ring[0].Y / units)
      for (let i = 1; i < n; i++) path.lineTo(ring[i].X / units, ring[i].Y / units)
      path.closePath()
      continue
    }
    const toward = (b, a, cut) => {
      const t = cut / Math.hypot(a.X - b.X, a.Y - b.Y)
      return [(b.X + (a.X - b.X) * t) / units, (b.Y + (a.Y - b.Y) * t) / units]
    }
    for (let i = 0; i < n; i++) {
      const b = ring[i],
        cut = bends?.get(b.X + ',' + b.Y)
      const start = cut ? toward(b, ring[(i + n - 1) % n], cut) : [b.X / units, b.Y / units]
      if (i === 0) path.moveTo(...start)
      else path.lineTo(...start)
      if (cut) path.quadraticCurveTo(b.X / units, b.Y / units, ...toward(b, ring[(i + 1) % n], cut))
    }
    path.closePath()
  }
  return path
}
function combine(subject, clip, operation, even = false) {
  const C = ClipperLib,
    engine = new C.Clipper(),
    output = []
  engine.AddPaths(subject, C.PolyType.ptSubject, true)
  engine.AddPaths(clip, C.PolyType.ptClip, true)
  const fill = even ? C.PolyFillType.pftEvenOdd : C.PolyFillType.pftNonZero
  engine.Execute(C.ClipType['ct' + operation], output, fill, fill)
  return output
}
function grow(rings, distance) {
  if (!rings.length) return []
  const C = ClipperLib,
    offset = new C.ClipperOffset(2, units * 0.15),
    output = []
  offset.AddPaths(rings, C.JoinType.jtRound, C.EndType.etClosedPolygon)
  offset.Execute(output, distance * units)
  return output
}
// Only trim a thin intersection when both sides have substantial
// independent territory. Preserve enclaves, broad overlaps and fading layers.
function trimSlivers(zone, settled, limit) {
  if (zone.alpha < 1) return
  const area = (rings) => Math.abs(rings.reduce((sum, r) => sum + ClipperLib.Clipper.Area(r), 0))
  const bounds = ClipperLib.Clipper.GetBounds(zone.shape)
  for (const other of settled) {
    const b = other.bounds
    if (
      b.right <= bounds.left ||
      b.left >= bounds.right ||
      b.bottom <= bounds.top ||
      b.top >= bounds.bottom
    )
      continue
    const overlap = combine(zone.shape, other.shape, 'Intersection')
    if (!overlap.length || area(overlap) > 0.1 * Math.min(area(zone.shape), area(other.shape))) continue
    if (grow(overlap, -limit / 4).length) continue
    zone.shape = combine(zone.shape, other.shape, 'Difference')
    zone.rings = zone.shape
  }
  settled.push({ shape: zone.shape, bounds })
}
function joinGaps(entries, land, limit) {
  const zones = entries.filter((a) => !a.culture && a.alpha > 0.1 && a.rings.length)
  if (!zones.length || !land.length) return
  // Normalize holes separately so overlaps between polities stay occupied.
  const occupied = [],
    settled = []
  for (const zone of zones) {
    zone.shape = combine(zone.rings, [], 'Union', true)
    if (zone.shape.length) trimSlivers(zone, settled, limit)
    occupied.push(...zone.shape)
  }
  const free = combine(land, occupied, 'Difference')
  if (!free.length) return
  // Opening preserves broad empty regions. Only narrow remnants are eligible.
  const core = grow(free, -limit / 2)
  let gaps = combine(free, grow(core, limit / 2), 'Difference')
  if (!gaps.length) return
  // Most inland areas cannot touch a coastal gap. Reject them before
  // offsetting or intersecting polygons with the full shoreline.
  const gapBounds = gaps.map((g) => ClipperLib.Clipper.GetBounds([g]))
  const padding = limit * units
  // Prefer stronger holdings during a fade. Never paint a disconnected island.
  for (const zone of zones.sort((a, b) => b.alpha - a.alpha)) {
    if (!gaps.length) break
    if (!zone.shape.length) continue
    const box = ClipperLib.Clipper.GetBounds(zone.shape)
    if (
      !gapBounds.some(
        (b) =>
          b.right >= box.left - padding &&
          b.left <= box.right + padding &&
          b.bottom >= box.top - padding &&
          b.top <= box.bottom + padding,
      )
    )
      continue
    const dry = combine(zone.shape, land, 'Intersection')
    if (!dry.length) continue
    const near = combine(gaps, grow(dry, limit), 'Intersection')
    if (!near.length) continue
    const contact = grow(dry, 0.03)
    const patches = near.filter(
      (ring) =>
        ClipperLib.Clipper.Area(ring) > 0 &&
        ring.some((pt) =>
          contact.reduce(
            (inside, polygon) =>
              ClipperLib.Clipper.PointInPolygon(pt, polygon) !== 0 ? !inside : inside,
            false,
          ),
        ),
    )
    if (!patches.length) continue
    const patch = combine(patches, near, 'Intersection')
    gaps = combine(gaps, patch, 'Difference')
    zone.rings = combine(zone.shape, grow(patch, 0.01), 'Union')
  }
}
