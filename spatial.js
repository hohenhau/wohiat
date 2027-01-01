// A coarse, conservative prefilter for orthographic views. Exact clipping
// stays with the projector. A view near the horizon uses the whole snapshot.
function viewBounds(lon, lat, radius, halfWidth, halfHeight, padding) {
  const ratio = Math.hypot(halfWidth + padding, halfHeight + padding) / radius
  if (ratio >= 0.9) return null
  const degree = Math.PI / 180
  const angle = Math.asin(ratio) / degree
  const pole = Math.abs(lat) + angle >= 90
  const span = pole ? 180 : Math.asin(ratio / Math.cos(lat * degree)) / degree
  const wrap = (x) => (((x % 360) + 540) % 360) - 180
  return [
    [pole ? -180 : wrap(lon - span), Math.max(-90, lat - angle)],
    [pole ? 180 : wrap(lon + span), Math.min(90, lat + angle)],
  ]
}

class RegionGrid {
  constructor(records, bounds) {
    this.cells = new Map()
    for (const record of records) {
      this.visit(bounds(record), (id) => {
        if (!this.cells.has(id)) this.cells.set(id, [])
        this.cells.get(id).push(record)
      })
    }
  }
  visit([[west, south], [east, north]], fn) {
    if (west > east) {
      this.visit(
        [
          [west, south],
          [180, north],
        ],
        fn,
      )
      this.visit(
        [
          [-180, south],
          [east, north],
        ],
        fn,
      )
      return
    }
    const col = (x) => Math.min(35, Math.floor((x + 180) / 10))
    const row = (y) => Math.min(17, Math.floor((y + 90) / 10))
    for (let i = row(south); i <= row(north); i++)
      for (let j = col(west); j <= col(east); j++) fn(i * 36 + j)
  }
  query(bounds) {
    const matches = new Set()
    this.visit(bounds, (id) => {
      for (const record of this.cells.get(id) ?? []) matches.add(record)
    })
    return matches
  }
}
