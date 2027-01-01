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
    if (entry.culture || entry.independent) continue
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
function joinGaps(entries, land, limit, coastLimit = 0) {
  const zones = entries.filter((a) => !a.culture && !a.independent && a.alpha > 0.1 && a.rings.length)
  if (!zones.length || !land.length) return
  // Normalize holes separately so overlaps between polities stay occupied.
  const occupied = [],
    settled = []
  for (const zone of zones) {
    zone.shape = combine(zone.rings, [], 'Union', true)
    if (zone.shape.length) trimSlivers(zone, settled, limit)
    occupied.push(...zone.shape)
  }
  for (const entry of entries) {
    if (entry.independent && entry.rings.length)
      occupied.push(...combine(entry.rings, [], 'Union', true))
  }
  const free = combine(land, occupied, 'Difference')
  if (coastLimit) {
    attachCoasts(zones, free, coastLimit)
    return
  }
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

// Match an exposed land strip to the polygon whose edge bounds it. A nearby
// island across water has no shared edge and is deliberately left alone.
function attachCoasts(zones, free, limit) {
  const cell = Math.max(16, limit) * units
  const grid = new Map()
  const key = (x, y) => x * 65536 + y
  for (const zone of zones)
    for (const ring of zone.shape) {
      let a = ring.at(-1)
      for (const b of ring) {
        const dx = b.X - a.X,
          dy = b.Y - a.Y,
          length2 = dx * dx + dy * dy
        const edge = { zone, a, dx, dy, length2 }
        const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / cell)
        for (let i = 0; steps > 0 && i <= steps; i++) {
          const id = key(
            Math.floor((a.X + (dx * i) / steps) / cell),
            Math.floor((a.Y + (dy * i) / steps) / cell),
          )
          if (!grid.has(id)) grid.set(id, [])
          grid.get(id).push(edge)
        }
        a = b
      }
    }
  function nearest(x, y, radius, owner) {
    const u = Math.floor(x / cell),
      v = Math.floor(y / cell)
    let distance = radius * radius,
      match = null
    for (let i = u - 1; i <= u + 1; i++)
      for (let j = v - 1; j <= v + 1; j++) {
        const bucket = grid.get(key(i, j))
        if (!bucket) continue
        for (const edge of bucket) {
          if (owner && edge.zone !== owner) continue
          const { a, dx, dy, length2 } = edge
          const t = Math.max(0, Math.min(1, ((x - a.X) * dx + (y - a.Y) * dy) / length2))
          const d = (x - a.X - t * dx) ** 2 + (y - a.Y - t * dy) ** 2
          if (d < distance) {
            match = edge.zone
            distance = d
          }
        }
      }
    return match
  }

  const patches = new Map()
  function add(owner, rings) {
    if (!patches.has(owner)) patches.set(owner, [])
    patches.get(owner).push(...rings)
  }
  const holes = free.filter((r) => ClipperLib.Clipper.Area(r) < 0)
  for (const ring of free) {
    const area = ClipperLib.Clipper.Area(ring)
    if (area <= 0) continue
    const owners = new Set()
    let a = ring.at(-1),
      perimeter = 0
    for (const b of ring) {
      const length = Math.hypot(a.X - b.X, a.Y - b.Y)
      perimeter += length
      // Clipper can collapse collinear edges across a border junction.
      const samples = Math.ceil((2 * length) / cell)
      for (let j = 0; length > 2 && j < samples; j++) {
        const t = (j + 0.5) / samples
        const match = nearest(a.X + t * (b.X - a.X), a.Y + t * (b.Y - a.Y), 2)
        if (match) owners.add(match)
      }
      a = b
    }
    if (!owners.size || 2 * area > perimeter * limit * units) continue
    // Leave large unmapped interiors, lakes and enclaves intact.
    if (holes.some((h) => ClipperLib.Clipper.PointInPolygon(h[0], ring))) continue
    if (!ring.every((p) => nearest(p.X, p.Y, limit * units))) continue
    if (owners.size === 1) {
      const [owner] = owners
      if (ring.every((p) => nearest(p.X, p.Y, limit * units, owner))) add(owner, [ring])
      continue
    }
    // Advance only the owners that touch this strip, in small increments.
    // Keep each expansion inside the same connected piece of dry land.
    let rest = [ring]
    for (let i = 1; i <= 5 && rest.length; i++)
      for (const owner of owners) {
        const cover = grow(owner.shape, (i * limit) / 5)
        const part = combine(rest, cover, 'Intersection')
        if (part.length) {
          add(owner, part)
          rest = combine(rest, cover, 'Difference')
        }
        if (!rest.length) break
      }
  }
  for (const [zone, rings] of patches) zone.rings = combine(zone.shape, grow(rings, 0.01), 'Union')
}
