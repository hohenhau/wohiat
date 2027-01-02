// The same shore ring is used for the physical map, fill and hit test.
// Cache projected paths for just the current view and nearby time frames.
const islandViews = new Map()
let islandHits = []
// A dated transfer supersedes a long map fade. Both frames consult
// the same timeline, using January 1 for the selected year.
const islandPeriods = new Map()
for (const { rings, periods } of islandHistory.transfers)
  for (const id of rings) islandPeriods.set(id, periods)
function islandPeriod(id, year) {
  return islandPeriods.get(id)?.find(([start, end]) => year >= start && year <= end)
}
function islandTransfer(id, year) {
  return islandPeriod(id, year)?.[2] ?? null
}
function islandView(date) {
  if (islandViews.has(date)) return islandViews.get(date)
  const groups = []
  for (const [key, ids] of Object.entries(atlasData.territories.readIslands(date))) {
    const estimated = key.endsWith('|~')
    const [name, owner = name] = key.replace(/\|~$/, '').split('|')
    const parts = new Map()
    for (const id of ids) {
      const polygon = projectedIslands.get(id)
      if (!polygon) continue
      const transfer = islandPeriods.has(id) ? id : null
      if (!parts.has(transfer)) parts.set(transfer, new Path2D())
      parts.get(transfer).addPath(polygon)
    }
    for (const [transfer, path] of parts) {
      const affiliation = Territory.forRegion(owner, date)
      const region = new Region({
        id: 'islands/' + date + '/' + key,
        name,
        affiliation,
        borders: [],
        startTime: date,
        endTime: date,
      })
      groups.push({ region, owner, estimated, transfer, path })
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
    const period = transfer === null ? null : islandPeriod(transfer, Math.round(shown))
    const override = period?.[2]
    const dependency = period?.[3]
    if (override) owner = override
    const parent = owners.get(polityKey(owner))
    const name = dependency?.label || override || region.name
    const affiliation = override ? Territory.forRegion(owner, snapshot) : region.affiliation
    const style = territoryStyle(name, shown, snapshot, owner)
    return {
      name,
      date: snapshot,
      colonyOf: dependency ? owner : (parent?.colonyOf ?? style.colonyOf),
      administrationPeriod: dependency ? [dependency.since, period[1]] : undefined,
      point: dependency?.point,
      territoryType: parent?.territoryType,
      evidence: parent?.evidence,
      affiliation,
      path,
      island: true,
      estimated: estimated && !override,
      displayName: name === owner && parent ? parent.displayName : style.displayName,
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
