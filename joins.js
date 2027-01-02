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
        // Taper the curve as the projected angle and length change near
        // their limits. An abrupt cutoff makes corners pop during a drag.
        const taper = Math.min(1, (-0.2 - cos) / 0.15, (1.35 - Math.max(l, r) / (scale * units)) / 0.2)
        const cut = Math.min(l * 0.38, r * 0.38, units * 16, scale * units * 0.12)
        if (cut >= units * 0.6 && taper > 0)
          nodes.set(id, { entry, a: key(a), c: key(c), cut: taper * cut })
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
