// The same shore ring is used for the physical map, fill and hit test.
// Cache projected paths for just the current view and nearby time frames.
const islandViews = new Map()
let islandHits = []
function islandView(date) {
  if (islandViews.has(date)) return islandViews.get(date)
  const groups = []
  for (const [key, ids] of Object.entries(islandLinks[date] ?? {})) {
    const [name, owner = name] = key.split('|')
    const coordinates = ids.map((i) => physicalData.shore.coordinates[i])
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
    groups.push({ region, owner, path: ringPath(rings) })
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
  return islandView(snapshot).map(({ region, path, owner }) => {
    const parent = owners.get(polityKey(owner))
    const { name, affiliation } = region
    return {
      name,
      affiliation,
      path,
      island: true,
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
