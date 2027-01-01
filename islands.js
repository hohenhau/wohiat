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
const sardinianIslands = new Set([3205, 275, 2611, 2615, 2382, 2383])
const transferIds = new Set([2990, 3206, ...sardinianIslands])
function islandTransfer(id, year) {
  if (id === 2990 && year >= 1715 && year <= 1815) {
    if (year >= 1757 && year <= 1763) return 'France'
    if (year <= 1782 || (year >= 1799 && year <= 1802)) return 'United Kingdom'
    return 'Spain'
  }
  if (id === 3206 && year >= 1715 && year <= 1815) {
    if (year >= 1795 && year <= 1796) return 'United Kingdom'
    if (year >= 1770) return 'France'
    if (year >= 1756) return 'Corsican Republic'
    return 'Genoa'
  }
  if (sardinianIslands.has(id) && year >= 1721 && year <= 1860) return 'Kingdom of Sardinia'
  return null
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
      const transfer = transferIds.has(id) ? id : null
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
    const override = transfer && islandTransfer(transfer, Math.round(shown))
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
    stage.fillStyle = territoryFill(stage, area)
    stage.fill(area.path, 'evenodd')
  }
  stage.restore()
}
