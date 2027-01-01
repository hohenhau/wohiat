// Offline adapter. Resolve the requested time slices before the paint loop.
// All descriptions and geometries are independent of camera and UI state.
const atlasData = {
  features,
  people,
  geography: { svg: atlasSVG, rivers: riverData, plates, iceFields, earthImage, worldDepth, northDepth },
  territories: territoryStore(
    Object.keys(boundaries)
      .map(Number)
      .sort((a, b) => a - b),
    snapshotRows,
    (date) => islandLinks[date] ?? {},
    (rows, date) => rhineRows(rows, date),
  ),
}
