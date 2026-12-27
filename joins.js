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
function ringPath(rings) {
  const path = new Path2D()
  for (const ring of rings) {
    if (!ring.length) continue
    path.moveTo(ring[0].X / units, ring[0].Y / units)
    for (let i = 1; i < ring.length; i++) path.lineTo(ring[i].X / units, ring[i].Y / units)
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
  // Prefer stronger holdings during a fade. Never paint a disconnected island.
  for (const zone of zones.sort((a, b) => b.alpha - a.alpha)) {
    if (!gaps.length) break
    const dry = combine(zone.shape, land, 'Intersection')
    if (!dry.length) continue
    const near = combine(gaps, grow(dry, limit), 'Intersection')
    if (!near.length) continue
    const contact = grow(dry, 0.03)
    const patches = near.filter(
      (ring) => ClipperLib.Clipper.Area(ring) > 0 && combine([ring], contact, 'Intersection').length,
    )
    if (!patches.length) continue
    const patch = combine(patches, near, 'Intersection')
    gaps = combine(gaps, patch, 'Difference')
    zone.rings = combine(zone.shape, grow(patch, 0.01), 'Union')
  }
}
