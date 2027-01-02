// The same shore ring is used for the physical map, fill and hit test.
// Cache projected paths for just the current view and nearby time frames.
const islandViews = new Map()
let islandHits = []
// Limit projection work to islands within the visible spherical cap.
// A bounding radius keeps partially visible islands at the screen edges.
const islandBounds = new WeakMap()
function islandVisible(polygon, radius) {
  if (radius >= Math.PI / 2) return true
  let bound = islandBounds.get(polygon)
  if (!bound) {
    const ring = polygon[0],
      center = ring[0]
    let span = 0
    for (const p of ring) span = Math.max(span, d3.geoDistance(center, p))
    bound = { center, span }
    islandBounds.set(polygon, bound)
  }
  return d3.geoDistance([lon, lat], bound.center) <= radius + bound.span
}

// A dated transfer supersedes a long map fade. Both frames consult
// the same timeline, using January 1 for the selected year.
const islandPeriods = new Map()
for (const { rings, periods } of islandHistory.transfers)
  for (const id of rings) islandPeriods.set(id, periods)
function islandTransfer(id, year) {
  return islandPeriods.get(id)?.find(([start, end]) => year >= start && year <= end)?.[2] ?? null
}
function islandView(date) {
  if (islandViews.has(date)) return islandViews.get(date)
  const groups = []
  const radius = Math.asin(
    Math.min(1, (Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 4) / r),
  )
  for (const [key, ids] of Object.entries(atlasData.territories.readIslands(date))) {
    const estimated = key.endsWith('|~')
    const [name, owner = name] = key.replace(/\|~$/, '').split('|')
    const parts = new Map()
    for (const id of ids) {
      const polygon = physicalData.shore.coordinates[id]
      if (!islandVisible(polygon, radius)) continue
      const transfer = islandPeriods.has(id) ? id : null
      if (!parts.has(transfer)) parts.set(transfer, [])
      parts.get(transfer).push(polygon)
    }
    for (const [transfer, coordinates] of parts) {
      const rings = projectRings({ type: 'MultiPolygon', coordinates })
      if (!rings.length) continue
      const affiliation = Territory.forRegion(owner, date)
      const region = new Region({
        id: 'islands/' + date + '/' + key,
        name,
        affiliation,
        borders: [],
        startTime: date,
        endTime: date,
      })
      groups.push({ region, owner, estimated, transfer, path: ringPath(rings) })
    }
  }
  if (islandViews.size >= 3) islandViews.delete(islandViews.keys().next().value)
  islandViews.set(date, groups)
  return groups
}
function islandAreas(date, entries) {
  const [a, b] = adjacent(shown)
  const snapshot = date ?? (shown - a <= b - shown ? a : b)
  const owners = new Map()
  for (const entry of entries) if (entry.primary) owners.set(polityKey(entry.name), entry)
  return islandView(snapshot).map(({ region, path, owner, estimated, transfer }) => {
    const override = transfer !== null && islandTransfer(transfer, Math.round(shown))
    if (override) owner = override
    const parent = owners.get(polityKey(owner))
    const name = override || region.name
    const affiliation = override ? Territory.forRegion(owner, snapshot) : region.affiliation
    const style = territoryStyle(name, shown, snapshot, owner)
    return {
      name,
      date: snapshot,
      colonyOf: parent?.colonyOf ?? style.colonyOf,
      affiliation,
      path,
      island: true,
      estimated: estimated && !override,
      displayName: name === owner && parent ? parent.displayName : name,
      precision: parent?.precision ?? 3,
      alpha: parent?.alpha ?? 1,
      major: parent?.major,
      culture: parent?.culture,
      color: parent?.color ?? affiliation.colorAt(shown),
    }
  })
}
function paintIslands(islands) {
  if (!islands.length) return
  stage.save()
  // Replace existing partial coverage rather than doubling opacity.
  stage.globalAlpha = 1
  stage.globalCompositeOperation = 'destination-out'
  for (const area of islands) stage.fill(area.path, 'evenodd')
  stage.globalCompositeOperation = 'source-over'
  for (const area of islands) {
    stage.globalAlpha = territoryOpacity(area)
    stage.fillStyle = area.color
    stage.fill(area.path, 'evenodd')
  }
  stage.restore()
}
